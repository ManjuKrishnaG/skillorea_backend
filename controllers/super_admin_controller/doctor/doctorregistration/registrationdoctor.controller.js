import Doctorregistration from "../../../../models/super_admin_models/doctor/doctorregister/doctorregistration.model.js";
import { createEmailOptions } from "../../../../utils/doctorMail.js";
import doctor_Register_Mail from "../../../../models/super_admin_models/doctor/doctorregister/doctorreg.mail.model.js";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import cron from "node-cron"
import DeclineReasonModel from "../../../../models/super_admin_models/doctor/decline/declineReasons.model.js";

import { v4 as uuidv4 } from "uuid";
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
dotenv.config();

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});


import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import path from "path";
import { log } from "console";
import { clientId, clientSecret, cognitoIdentityServiceProvider } from "../../../../config/cognito.js";
import { AdminDeleteUserCommand, ConfirmSignUpCommand, SignUpCommand } from "@aws-sdk/client-cognito-identity-provider";
import { sendEmail } from "../../../../utils/sendEmail.js";
import mongoose from "mongoose";
import { createCanvas } from "canvas";
import moment from "moment-timezone";
import { DoctorSlot } from "../../../../models/super_admin_models/doctor/doctorSlot.model.js";
import studentModel from "../../../../models/student_models/studentModel.js";
import { PublishCommand, SNSClient } from "@aws-sdk/client-sns";
import CreditPoints from "../../../../models/super_admin_models/doctor/studentCredit.model.js";
import { BookingHistoryModel } from "../../../../models/super_admin_models/doctor/doctorBookingHistory.js";
import Booking from "../../../../models/super_admin_models/vendor/club/bookingclub.model.js";

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const snsClient  = new SNSClient({
 region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.COGNITO_AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.COGNITO_AWS_SECRET_ACCESS_KEY,
  },
});

const sendSMS = async (phoneNumber, message) => {
  try {
    const params = {
      Message: message,
      PhoneNumber: phoneNumber, 
    };

    const command = new PublishCommand(params);
    const response = await snsClient.send(command);
  } catch (error) {
    console.error("Error sending SMS:", error);
  }
};


const generateBookingId = () => {
  const timestamp = Date.now().toString().slice(-6); // last 6 digits of timestamp
  const random = Math.floor(100000 + Math.random() * 900000); // 6-digit random number
  return `#${timestamp}${random}`;
};


const generateProfileImage = async (firstName) => {
  try {
    const imageRef = `${uuidv4()}.jpg`;

    // Create canvas
    const canvas = createCanvas(200, 200);
    const ctx = canvas.getContext("2d");

    // Random background color
    const colors = ['#4CAF50', '#2196F3', '#9C27B0', '#FF9800', '#E91E63'];
    ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw initials
    const initials = `${firstName?.[0]?.toUpperCase()}`
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 80px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(initials, canvas.width / 2, canvas.height / 2);

    // Convert to buffer
    const buffer = canvas.toBuffer("image/jpeg");

    // S3 upload params (same structure as file upload)
    const uploadParams = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: `profile/${imageRef}`, // Matches your file upload structure
      Body: buffer,
      ContentType: "image/jpeg",
    };

    await s3.send(new PutObjectCommand(uploadParams));

    return imageRef; // You can store this in DB

  } catch (error) {
    console.error("Error generating profile image:", error);
    throw error;
  }
};


const generatedoctorId = () => {
  const prefix = "SA-";
  const chars =
    "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let superadminId = prefix;
  for (let i = 0; i < 5; i++) {
    const randomChar = chars.charAt(Math.floor(Math.random() * chars.length));
    superadminId += randomChar;
  }
  return superadminId;
};

const generateSecretHash = (username, clientId, clientSecret) => {
  return crypto
    .createHmac("sha256", clientSecret)
    .update(username + clientId)
    .digest("base64");
}

// generate doctor slots automatically

const generateSlots = async (doctorId, fromTime, toTime) => {
  const startTime = moment(fromTime, "hh:mm a");
  const endTime = moment(toTime, "hh:mm a");

  const timeSlots = [];

  // Generate all time slots between start and end time
  let currentTime = startTime.clone();
  while (currentTime <= endTime) {
    timeSlots.push(currentTime.format("hh:mm a"));
    currentTime = currentTime.clone().add(30, "minutes");
  }

  const slots = [];

  // Create slots for the next 7 days
  for (let i = 0; i < 7; i++) {
    const date = moment().add(i, 'days').format('DD-MM-YYYY');
    timeSlots.forEach((time) => {
      slots.push({
        date,
        time,
        isBooked: false,
        type: null,
      });
    });
  }
  
  const existingSlot = await DoctorSlot.findOne({
    doctorId
  });

  if(existingSlot){
    existingSlot.slots = slots;
    await existingSlot.save();
    return existingSlot._id;
  }
  
  const doctorSlots = await DoctorSlot.create({
    doctorId,
    slots,
  });
  return doctorSlots._id;
};

export const rotateDoctorSlots = async () => {
  try {    
    // Get all doctor slots
    const allDoctorSlots = await DoctorSlot.find({});
    
    // Process each doctor's slots
    for (const doctorSlot of allDoctorSlots) {
      const { doctorId, slots } = doctorSlot;

      if (!slots || slots.length === 0) {
        continue;
      }

      // Find the unique time slots from existing data
      const uniqueTimes = [...new Set(slots.map(slot => slot.time))];

      // Get the new date to add (7 days from today)
      const newDate = moment().add(7, 'days').format('DD-MM-YYYY');

      // Create new slots for the new date
      const newSlots = uniqueTimes.map(time => ({
        date: newDate,
        time,
        isBooked: false,
        type: null
      }));

      // Add new slots to existing slots (no removal)
      doctorSlot.slots = [...slots, ...newSlots];

      // Save the updated doctor slot
      await doctorSlot.save();
    }

  } catch (error) {
    console.error('Error rotating doctor slots:', error);
  }
};


export const scheduleSlotsRotation = () => {
  cron.schedule('0 0 * * *', async () => {
    await rotateDoctorSlots();
  });
  
};


// POST METHOD FOR CREATE DOCTOR REGISTRATION



export const 
registerDoctor = async (req, res) => {

  try {
    const { doctor_name, email, mobile_number, password } = req.body;

    if (!doctor_name) {
      return res.status(400).json({ statusCode: 400, message: "Doctor name is required" });
    }

    if (!email) {
      return res.status(400).json({ statusCode: 400, message: "Email is required" });
    }

    if (!mobile_number) {
      return res.status(400).json({ statusCode: 400, message: "Mobile number is required" });
    }

    if (!password) {
      return res.status(400).json({ statusCode: 400, message: "Password is required" });
    }

    const existingEmail = await Doctorregistration.findOne({
      email
    })

    if (existingEmail) {
      return res.status(400).json({
        statusCode: 400,
        message: "Email already exists",
      })
    }

    const existingMobile = await Doctorregistration.findOne({
      mobile_number
    })

    if (existingMobile) {
      return res.status(400).json({
        statusCode: 400,
        message: "Mobile number already exists",
      })
    }

    let formattedDoctorName
    if(!doctor_name.trim().startsWith("Dr")){
      formattedDoctorName = `Dr. ${doctor_name}`

    } else {
      formattedDoctorName = doctor_name
    }

    let doctor_id = generatedoctorId();
    while (await Doctorregistration.findOne({ doctor_id })) {
      doctor_id = generatedoctorId();
    }

    const params = {
      ClientId: clientId,
      SecretHash: generateSecretHash(email, clientId, clientSecret),
      Username: email,
      Password: password,
      UserAttributes: [
        { Name: "email", Value: email },
        { Name: "phone_number", Value: `+91${mobile_number}` },
        { Name: "name", Value: formattedDoctorName },
      ]
    }

    const command = new SignUpCommand(params)
    const cognitoResponse = await cognitoIdentityServiceProvider.send(command)

    if (!cognitoResponse.UserSub) {
      return res.status(401).json({
        statusCode: 401,
        message: "Cognito did not return a UserSub.",
      })
    }

    // Hash passwords
    const bcryptSaltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS);
    const hashedPassword = password
      ? await bcrypt.hash(password, bcryptSaltRounds)
      : null;


    const imageRef = await generateProfileImage(doctor_name);


    const session = await mongoose.startSession()
    session.startTransaction()

    try {
      const newDoctor = new Doctorregistration({
        cognito_sub: cognitoResponse.UserSub,
        doctor_id,
        doctor_name : formattedDoctorName,
        email,
        approved_status: false,
        mobile_number,
        password: hashedPassword,
        profile_image: imageRef
      })

      await newDoctor.save();
      await session.commitTransaction()

      return res.status(201).json({
        statusCode: 201,
        doctor_email:email,
        message: "Doctor registered successfully"
      })
    } catch (dbError) {
      await session.abortTransaction()
      try {
        const deleteUserCommand = new AdminDeleteUserCommand({
          UserPoolId: process.env.COGNITO_USER_POOL_ID,
          Username: email
        })

        await cognitoIdentityServiceProvider.send(deleteUserCommand)
      } catch (error) {
        console.error('Failed to delete Cognito user after database failure:', cognitoError);
      }
      throw dbError
    } finally {
      session.endSession()
    }



  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: error.message,
      error: "An error occurred during registration",
    })
  }
}

export const confirmDoctorRegistration = async (req, res) => {
  try {
    const { email, confirmationCode } = req.body
    if (!email || !confirmationCode) {
      return res.status(400).json({ statusCode: 400, message: "Email and confirmation code are required" });
    }
    const params = {
      ClientId: clientId,
      SecretHash: generateSecretHash(email, clientId, clientSecret),
      Username: email,
      ConfirmationCode: confirmationCode
    };



    const command = new ConfirmSignUpCommand(params);
    const response = await cognitoIdentityServiceProvider.send(command);

    if (!response) {
      return res.status(400).json({ error: "Email not confirmed" });
    }

    // Updating emailVerified field in the database
    const doctor = await Doctorregistration.findOneAndUpdate(
      { email: email },
      { $set: { emailVerified: true } },
      { new: true }
    );

    if (!doctor) {
      return res.status(404).json({ error: "doctor not found" });
    }

    res.status(201).json({
      statusCode: 201,
      message: "Email confirmed successfully",
    });

  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      error: error.message
    })
  }
}


export const updateDoctorprofile = async (req, res) => {
  try {
    const {
      email, address, pincode, locality, landmark,
      city_id, city_name, state_id, state_name,
      country_id, country_name, clinic_name,
      doctor_qualification, doctor_experience,
      doctor_speciality, about,
      available_days
    } = req.body;

    if (!email) return res.status(400).json({ statusCode: 400, message: "Email is required" });
    if (!address) return res.status(400).json({ statusCode: 400, message: "Address is required" });
    if (!pincode) return res.status(400).json({ statusCode: 400, message: "Pincode is required" });
    if (!locality) return res.status(400).json({ statusCode: 400, message: "Locality is required" });
    if(!available_days) return res.status(400).json({ statusCode: 400, message: "Available days is required" });
    if (!mongoose.Types.ObjectId.isValid(locality)) {
      return res.status(400).json({ statusCode: 400, message: "Locality must be an Id" });
    }
    if(!landmark) return res.status(400).json({ statusCode: 400, message: "Landmark is required" });
    if(!about) return res.status(400).json({ statusCode: 400, message: "About is required" });
    if (!city_id) return res.status(400).json({ statusCode: 400, message: "City ID is required" });
    if (!city_name) return res.status(400).json({ statusCode: 400, message: "City name is required" });
    if (!state_id) return res.status(400).json({ statusCode: 400, message: "State ID is required" });
    if (!state_name) return res.status(400).json({ statusCode: 400, message: "State name is required" });
    if (!country_id) return res.status(400).json({ statusCode: 400, message: "Country ID is required" });
    if (!country_name) return res.status(400).json({ statusCode: 400, message: "Country name is required" });
    if (!clinic_name) return res.status(400).json({ statusCode: 400, message: "Clinic name is required" });
    if (!doctor_experience) return res.status(400).json({ statusCode: 400, message: "Doctor experience is required" });
    if (!doctor_qualification) return res.status(400).json({ statusCode: 400, message: "Doctor qualification is required" });
    if (!doctor_speciality) return res.status(400).json({ statusCode: 400, message: "Doctor speciality is required" });
    if (!mongoose.Types.ObjectId.isValid(doctor_speciality)) {
      return res.status(400).json({ statusCode: 400, message: "Doctor speciality must be an Id" });
    }

    let language = req.body.language;
    if (!language) return res.status(400).json({ statusCode: 400, message: "Language is required" });
    if (typeof language === 'string') language = JSON.parse(language);

    let availableTime = req.body.availableTime;
    if (!availableTime) return res.status(400).json({ statusCode: 400, message: "Available time is required" });
    if (typeof availableTime === 'string') availableTime = JSON.parse(availableTime);

    const doctorDetails = await Doctorregistration.findOne({ email }).select("-password");
    if (!doctorDetails) {
      return res.status(400).json({ statusCode: 400, message: "Doctor details not found" });
    }

     const parsedAvailableDays = Array.isArray(available_days)
      ? available_days
      : JSON.parse(available_days || "[]");
   

    // Now generate new slots
    let slot_id = await generateSlots(doctorDetails._id, availableTime.from, availableTime.to);

    const updateProfile = await Doctorregistration.findOneAndUpdate(
      { email },
      {
        $set: {
          address,
          pincode,
          locality,
          landmark: landmark?.landmark,
          city_id,
          city_name,
          state_id,
          state_name,
          country_id,
          country_name,
          clinic_name,
          doctor_qualification,
          doctor_experience,
          doctor_speciality,
          language,
          availableTime,
          slot: slot_id,
          about,
          landmark,
          available_days: parsedAvailableDays,
          profileUpdated : true
        }
      },
      {
        new: true,
        projection: { password: 0 }
      }
    );

    if (!updateProfile) {
      return res.status(400).json({ statusCode: 400, message: "Failed to update profile" });
    }

    return res.status(201).json({
      statusCode: 201,
      message: "Profile updated successfully",
      data: updateProfile
    });

  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: error.message
    });
  }
};


export const updateProfileImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        statusCode: 404,
        message: "No file uploaded"
      })
    }
    const doctor = await Doctorregistration.findOne({
      cognito_sub : req.userId
    }).select('-password')

    if(!doctor) {
      return res.status(400).json({
        success: false,
        statusCode: 404,
        message: "doctor not found"
      })
    }

     if (doctor.profile_image) {
          const deleteParams = {
            Bucket: process.env.S3_BUCKET_NAME,
            Key: `profile/${doctor.profile_image}`,
          };
          await s3.send(new DeleteObjectCommand(deleteParams));
        }
    
        const uniqueFilename = `${uuidv4()}${path.extname(req.file.originalname)}`;
            const uploadParams = {
              Bucket: process.env.S3_BUCKET_NAME,
              Key: `profile/${uniqueFilename}`,
              Body: req.file.buffer,
              ContentType: req.file.mimetype,
            };
          await s3.send(new PutObjectCommand(uploadParams));
        
          await doctor.updateOne({ profile_image: uniqueFilename });

          const profilePicUrl = `${process.env.PROFILE_IMAGE_BASE_URL}/${uniqueFilename}`;
      
          // Respond with success
          res.status(201).json({
            success: true,
            statusCode: 201,
            message: "Profile image updated successfully",
            data: { ...doctor.toObject(), profile_image: profilePicUrl },
          });

  } catch (error) {
    return res.status(500).json({
      success: false,
      statusCode: 500,
      message: error.message,
    });
  }
}


export const getDoctorprofile = async (req, res) => {
  try {
    const { speciality, date, location } = req.body;

    if (!speciality) return res.status(400).json({ statusCode: 400, message: "Speciality is required" });
    if (!mongoose.Types.ObjectId.isValid(speciality)) return res.status(400).json({ statusCode: 400, message: "Speciality must be a valid ID" });

    if (!date) return res.status(400).json({ statusCode: 400, message: "Date is required" });

    if (!location) return res.status(400).json({ statusCode: 400, message: "Location is required" });
    if (!mongoose.Types.ObjectId.isValid(location)) return res.status(400).json({ statusCode: 400, message: "Location must be a valid ID" });

    const formattedDate = moment(date, "DD-MM-YYYY").format("DD-MM-YYYY");

    const doctorDetails = await Doctorregistration.find({
      doctor_speciality: speciality,
      locality: location,
    })
      .select("-password")
      .populate('doctor_speciality', "name")
      .populate("locality", "locality_name city_id pincode");

    if (!doctorDetails.length) {
      return res.status(400).json({ statusCode: 400, message: "No doctors found" });
    }

    // 🔥 Fetch slot details for each doctor
    const doctorWithSlots = await Promise.all(
      doctorDetails.map(async (doctor) => {
        const slots = await DoctorSlot.aggregate([
          {
            $match: {
              doctorId: new mongoose.Types.ObjectId(doctor._id),
            },
          },
          {
            $project: {
              doctorId: 1,
              slots: {
                $filter: {
                  input: "$slots",
                  as: "slot",
                  cond: { $eq: ["$$slot.date", formattedDate] },
                },
              },
            },
          },
        ]);

        const slotData = slots.length > 0 ? slots[0].slots : [];
        const groupedSlots = {
          date: slotData.length > 0 ? slotData[0].date : "",
          slots: slotData.map((slot) => ({ time : slot.time, isBooked : slot.isBooked, type : slot.type})),
        };
        
        return {
          ...doctor.toObject(), // important to convert mongoose doc to plain JS object
          slots: groupedSlots
        };
      })
    );

    return res.status(201).json({
      statusCode: 201,
      message: "Doctor and slot details found",
      data: {
        doctorDetails : doctorWithSlots,
    }
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({
      statusCode: 500,
      message: error.message,
    });
  }
};

export const getSingleDoctor = async (req, res) => {
  try {
    const { doctorId, date } = req.body;

    if (!date) return res.status(400).json({ statusCode: 400, message: "Date is required" });
    if (!doctorId) return res.status(400).json({ statusCode: 400, message: "doctorId is required" });
    if (!mongoose.Types.ObjectId.isValid(doctorId)) return res.status(400).json({ statusCode: 400, message: "doctorId must be a valid ID" });

    const formattedDate = moment(date, "DD-MM-YYYY").format("DD-MM-YYYY");

    const doctorDetails = await Doctorregistration.findById(doctorId)
      .select("-password")
      .populate('doctor_speciality', "name")
      .populate("locality", "locality_name city_id pincode");

    if (!doctorDetails) {
      return res.status(404).json({ statusCode: 404, message: "No doctor found" });
    }

    const slotsAggregation = await DoctorSlot.aggregate([
      {
        $match: {
          doctorId: new mongoose.Types.ObjectId(doctorDetails._id),
        },
      },
      {
        $project: {
          doctorId: 1,
          slots: {
            $filter: {
              input: "$slots",
              as: "slot",
              cond: { $eq: ["$$slot.date", formattedDate] },
            },
          },
        },
      },
    ]);

    const slotData = slotsAggregation.length > 0 ? slotsAggregation[0].slots : [];

    const groupedSlots = {
      date: slotData.length > 0 ? slotData[0].date : "",
      slots: slotData.map((slot) => ({
        time: slot.time,
        isBooked: slot.isBooked,
        type: slot.type,
      })),
    };

    return res.status(200).json({
      statusCode: 201,
      message: "Doctor details found",
      data: {
        doctorDetails: {
          ...doctorDetails.toObject(), // convert mongoose doc to plain JS
          slots: groupedSlots,
        }
      }
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({
      statusCode: 500,
      message: error.message,
    });
  }
};

// Get slots by date


export const getSlotsByDate = async (req, res) => {
  try {
    const { doctorId, date } = req.body;



    if (!date) return res.status(400).json({ statusCode: 400, message: "Date is required" });
    if (!doctorId) return res.status(400).json({ statusCode: 400, message: "doctorId is required" });
    if (!mongoose.Types.ObjectId.isValid(doctorId)) return res.status(400).json({ statusCode: 400, message: "doctorId must be a valid ID" });

    const formattedDate = moment(date, "DD-MM-YYYY").format("DD-MM-YYYY");

    const doctorDetails = await Doctorregistration.findById(doctorId)
      .select("-password")
      .populate('doctor_speciality', "name")
      .populate("locality", "locality_name city_id pincode")
      .populate("slot");

    if (!doctorDetails) {
      return res.status(404).json({ statusCode: 404, message: "No doctor found" });
    }

    const slotsAggregation = await DoctorSlot.aggregate([
      {
        $match: {
          doctorId: new mongoose.Types.ObjectId(doctorDetails._id),
        },
      },
      {
        $project: {
          doctorId: 1,
          slots: {
            $filter: {
              input: "$slots",
              as: "slot",
              cond: { $eq: ["$$slot.date", formattedDate] },
            },
          },
        },
      },
    ]);

    const slotData = slotsAggregation.length > 0 ? slotsAggregation[0].slots : [];

    const groupedSlots = {
      date: slotData.length > 0 ? slotData[0].date : "",
      slots: slotData.map((slot) => ({
        time: slot.time,
        isBooked: slot.isBooked,
        slot_id : slot._id,
        slot_status : slot.status,
        type: slot.type,
        _id: slot._id
      })),
    };

    return res.status(200).json({
      statusCode: 201,
      message: "Doctor details found",
      data: {
        slotDetails: groupedSlots
      }
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({
      statusCode: 500,
      message: error.message,
    });
  }
};



export const bookDoctor = async (req, res) => {
  let session;
  try {
    session = await mongoose.startSession();
    session.startTransaction();

    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
    if (!token) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ statusCode: 400, error: 'Token not found' });
    }

    const sub = req.userId;
    const { doctorId, date, time, type, status, bookingId } = req.body;

    if (!date || !time) {
      await session.abortTransaction();
      return res.status(400).json({ statusCode: 400, message: "Date and Time are required" });
    }

    const student = await studentModel.findOne({ cognito_sub: sub });
    if (!student) {
      await session.abortTransaction();
      return res.status(404).json({ statusCode: 404, message: 'Student not found' });
    }

    const doctor_phone = await Doctorregistration.findById(doctorId).select("mobile_number");

    // check if credits available 
    const credits = await CreditPoints.findOne({ studentId: student._id });
    if (!credits) {
      const creditPoints = new CreditPoints({
        studentId: student._id,
        creditPoints: 15
      })
      await creditPoints.save();
    }

    if (credits.creditPoints < 1) {
      await session.abortTransaction();
      return res.status(400).json({ statusCode: 400, message: 'No credits available' });
    }

    const doctorSlot = await DoctorSlot.findOne({ doctorId: doctorId }).populate("doctorId", "doctorName speciality");
    if (!doctorSlot) {
      await session.abortTransaction();
      return res.status(404).json({ statusCode: 404, message: 'Doctor slot not found' });
    }

    const slot = doctorSlot.slots.find(
      (s) => s.date.trim() === date.trim() && s.time.trim() === time.trim()
    );
    if (!slot) {
      await session.abortTransaction();
      return res.status(404).json({ statusCode: 404, message: 'Slot not found' });
    }

    if (slot.isBooked) {
      await session.abortTransaction();
      return res.status(409).json({ statusCode: 404, message: "Slot already booked" });
    }    

    const booking_id = await generateBookingId();

    const updatedSlot = await DoctorSlot.findOneAndUpdate(
      { doctorId: doctorId, "slots._id": slot._id },
      {
        $set: {
          "slots.$.isBooked": true,
          "slots.$.type": type,
          "slots.$.bookedBy": student._id,
          "slots.$.status": 1
        }
      },
      { new: true, session }
    ).populate("doctorId", "doctorName speciality");

    const returnUpdatedSlot = updatedSlot?.slots?.find(s => s._id.toString() === slot._id.toString());
    if (!returnUpdatedSlot) {
      await session.abortTransaction();
      return res.status(400).json({ statusCode: 400, message: "Updated slot not found" });
    }

    if (Number(status) === 4) {
      if (!bookingId) {
        await session.abortTransaction();
        return res.status(400).json({ statusCode: 400, message: "bookingId is required to reschedule" });
      }

      await BookingHistoryModel.deleteOne(
        { userId: student._id, bookingId: bookingId },
        { session }
      );

      const bookingHistory = new BookingHistoryModel({
        userId: student._id,
        bookingStatus: 1,
        slotId: slot._id,
        type: type,
        bookingId: booking_id
      });

      await bookingHistory.save({ session });

      await session.commitTransaction();
      return res.status(200).json({
        statusCode: 201,
        message: 'Rescheduled slot booked successfully',
        data: returnUpdatedSlot
      });
    }

    // Always create new booking history (fixed)
    const bookingHistory = new BookingHistoryModel({
      userId: student._id,
      bookingStatus: 1,
      slotId: slot._id,
      type,
      bookingId: booking_id
    });

    await bookingHistory.save({ session });

    await session.commitTransaction();

      const userSMS = `📌 Your Skillorea Doctor booking session is Pending!Please wait for confirmation`;
    await sendSMS(`${student.student_mobile_number}`, userSMS);
    // ✅ Send SMS to Vendor
    if (doctor_phone) {
      const doctorSMS = `📅 New Booking is confirmed  for  ${date} at ${time}.\nBooking ID: ${booking_id}`;
      await sendSMS(`${doctor_phone.mobile_number}`, doctorSMS);
    }

    return res.status(200).json({
      statusCode: 201,
      message: 'Doctor slot booked successfully',
      data: {
        doctor: updatedSlot.doctorId,
        slot: returnUpdatedSlot
      }
    });

  } catch (error) {
    if (session) {
      await session.abortTransaction();
    }
    console.error('Error booking doctor:', error);
    return res.status(500).json({ statusCode: 500, error: error.message });
  } finally {
    if (session) {
      session.endSession();
    }
  }
};



  export const rejectSlot = async (req, res) => {
    const { status, bookingId , message} = req.body;

    if (!status || !bookingId) {
      return res.status(400).json({ statusCode: 400, message: "status and bookingId are required" });
    }

    let session;

    try {
      session = await mongoose.startSession();
      session.startTransaction();

      const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
      if (!token) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({ statusCode: 400, error: 'Token not found' });
      }

      const sub = req.userId;

      const student = await studentModel.findOne({ cognito_sub: sub });
      if (!student) {
        await session.abortTransaction();
        return res.status(404).json({ statusCode: 404, message: 'Student not found' });
      }
      if (Number(status) === 3) {
        const updatedSlot = await BookingHistoryModel.findOneAndUpdate({
          userId: student._id,
          bookingId: bookingId
        }, {
          $set: {
            bookingStatus: 3,
            message
          }
        }, {
          session
        });

        if (!updatedSlot) {
          await session.abortTransaction();
          return res.status(404).json({
            statusCode: 404,
            message: 'No matching booking found to update'
          });
        }
        


        await session.commitTransaction();
        return res.status(200).json({
          statusCode: 201,
          message: 'Slot rejected successfully',
          data: updatedSlot
        });
      }

      return res.status(400).json({ statusCode: 400, message: "Invalid status" });

    } catch (error) {
      if (session) {
        await session.abortTransaction();
      }
      return res.status(500).json({
        statusCode: 500,
        error: error.message
      });
    } finally {
      if (session) {
        session.endSession();
      }
    }
  };



// student history
export const studentBookedHistory = async (req, res) => {
  try {
    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];

    if (!token) {
      return res.status(400).json({ 
        statusCode: 400, 
        error: 'Token not found' 
      });
    }

    const sub = req.userId;
    const student = await studentModel.findOne({ cognito_sub: sub });

    if (!student) {
      return res.status(404).json({ 
        statusCode: 404, 
        message: 'Student not found' 
      });
    }
     const declineReason = await DeclineReasonModel.findOne(
      { category: "doctorOnCall" },
      { _id: 1 }
    ).lean()
    const bookings = await BookingHistoryModel.aggregate([
      { $match: { userId: student._id } },
    
      // 1. Join with doctorSlot
      {
        $lookup: {
          from: "doctorslots",  
          let: { slotId: "$slotId" },
          pipeline: [
            { 
              $match: { 
                $expr: { 
                  $in: ["$$slotId", {
                    $map: {
                      input: "$slots",
                      as: "slot",
                      in: "$$slot._id"
                    }
                  }]
                } 
              }
            },
            {
              $project: {
                doctorId: 1,
                date: 1,
                slots: {
                  $filter: {
                    input: "$slots",
                    as: "slot",
                    cond: { $eq: ["$$slot._id", "$$slotId"] }
                  }
                }
              }
            }
          ],
          as: "slotData"
        }
      },
      { $unwind: "$slotData" },
      { $unwind: "$slotData.slots" },
    
      // 2. Join with doctorRegistration
      {
        $lookup: {
          from: "doctorregistrations",
          localField: "slotData.doctorId",
          foreignField: "_id",
          as: "doctorDetails"
        }
      },
      { $unwind: "$doctorDetails" },
    
      // 3. Join with locality
      {
        $lookup: {
          from: "localities",
          localField: "doctorDetails.locality",
          foreignField: "_id",
          as: "localityDetails"
        }
      },
      { $unwind: { path: "$localityDetails", preserveNullAndEmptyArrays: true } },
    
      // 4. Join with specialities
      {
        $lookup: {
          from: "doctorspecialities",
          localField: "doctorDetails.doctor_speciality",
          foreignField: "_id",
          as: "specialityDetails"
        }
      },
    
      // 5. Project final output
      {
        $project: {
          _id: 1,
          bookingId: 1,
          bookingStatus: 1,
          type : 1,
          slotId: 1,
          
          date: "$slotData.slots.date",
          time: "$slotData.slots.time",
          isBooked: "$slotData.slots.isBooked",
          slotStatus: "$slotData.slots.status",
          doctorId: "$doctorDetails._id",
          doctor_name: "$doctorDetails.doctor_name",
          clinic_name: "$doctorDetails.clinic_name",
          doctor_profile_image: "$doctorDetails.profile_image",
          specialities: {
            $map: {
              input: "$specialityDetails",
              as: "spec",
              in: "$$spec.name"
            }
          },
          locality_name: "$localityDetails.locality_name",
          declineReasonId: declineReason?._id || null
        }
      }
    ]);
    
    

    if (!bookings || bookings.length === 0) {
      return res.status(404).json({ 
        statusCode: 404, 
        message: 'No bookings found' 
      });
    }

    return res.status(200).json({
      statusCode: 201,
      message: 'Student Booking History',
      data: {
        bookings: bookings
      }
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({ 
      statusCode: 500, 
      error: 'Internal Server Error',
      message: error.message
    });
  }
};




export const showCreditPoints = async (req, res) => {
  try {
    

    const sub = req.userId;

    const student = await studentModel.findOne({ cognito_sub: sub });

    if (!student) {
      return res.status(404).json({ statusCode: 404, message: 'Student not found' });
    }


    const existingCreditPoints = await CreditPoints.findOne({
      studentId: student._id
    })

    if(existingCreditPoints){
      return res.status(200).json({
        statusCode: 201,
        message: 'Exisiting Credit points found',
        data: existingCreditPoints
      });
    }

    const creditPoints = new CreditPoints({
      studentId: student._id,
      creditPoints: 20
    })
    
    await creditPoints.save();
    return res.status(200).json({
      statusCode: 201,
      message: 'Credit points found',
      data: creditPoints
    })  
  } catch (error) {
    return res.status(500).json({ statusCode: 500, error: error.message });
  }
} 

export const doctorApproved = async (req, res) => {
  try {
    const { email, approved_status } = req.body;

    if(!email || !approved_status){
      return res.status(400).json({ statusCode: 400, message: "Email and Approved status is required" });
    }
const trimmedEmail = email.trim();

    const updatedDoctor = await Doctorregistration.findOneAndUpdate(
      { email: trimmedEmail },
      { $set: { approved_status: approved_status } },
      { new: true }
    );
    

    if (!updatedDoctor) {
      return res.status(404).json({ statusCode : 404, message: "Doctor not found" });
    }

    // ✅ Send mail if approved
    if (approved_status === true || approved_status === "true") {
      const mailOptions = {
        from: 'yourappmail@gmail.com',
        to: email,
        subject: 'Doctor Profile Approved ✔️',
        html: `<p>Dear ${updatedDoctor.name},</p>
               <p>Congratulations! 🎉 Your doctor account has been approved on Skillorea.</p>
               <p>You can now access all features and start onboarding your activities.</p>
               <p>Regards,<br/>Skillorea Team</p>`
      };

      // send email
      await transporter.sendMail(mailOptions);
    }

    return res.status(201).json({
      statusCode: 201,
      message: "Doctor approval status updated successfully",
      vendor: updatedDoctor
    });

  } catch (error) {
    console.error("Error updating vendor approval status:", error);
    return res.status(500).json({statusCode:500, message: "Internal server error" });
  }
};




export const updateDoctorStatus = async (req, res) => {
  try {
    const { id } = req.body;
    const doctor = await Doctorregistration.findById(id);
    if (!doctor) {
      return res.status(404).json({ statusCode: 404, message: "Doctor not found" });
    }

    // Toggle isActive
    doctor.isActive = !doctor.isActive;
    await doctor.save();

    return res.status(200).json({
      statusCode: 201,
      message: `Doctor status updated to ${doctor.isActive ? 'Active' : 'Inactive'}`,
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({ statusCode: 500, message: error.message });
  }
};



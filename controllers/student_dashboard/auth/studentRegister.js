import Roles from "../../../models/roles_models/rolesModel.js";
import dotenv from "dotenv";
import Admin from "../../../models/admin_models/adminModel.js";
import Student from "../../../models/student_models/studentModel.js";
import StudentRegister from "../../../models/student_models/studentModel.js";
import SuperAdmin from "../../../models/super_admin_model.js";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { v4 as uuidv4 } from "uuid";
import { AdminCreateUserCommand, AdminDeleteUserCommand, AdminSetUserPasswordCommand, InitiateAuthCommand, SignUpCommand } from "@aws-sdk/client-cognito-identity-provider";
import { createCanvas } from 'canvas';
import fs from 'fs';
import path from 'path';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import Jimp from "jimp";
import { fileURLToPath } from "url";
import { dirname } from "path";
import mongoose from "mongoose";
import UniqueIdModel from "../../../models/student_models/UniqueIdModel.js";
import { studentClientId, studentClientSecret, studentCognitoIdentityServiceProvider, studentUserPoolId } from "../../../config/Cognito/student.js";
import schoolModel from "../../../models/school/schoolModel.js";
import parentModel from "../../../models/Parent/parentModel.js";
import rewardPoints from "../../../models/Test_Model/rewardPoints.js";
import StudentStream from "../../../models/student_models/student_Stream_Model.js";
import StudentGroup from "../../../models/student_models/student_Group_Model.js"
import RefferModel from "../../../models/student_models/refferAFriend_Model.js";
import studentModel from "../../../models/student_models/studentModel.js";
import moment from "moment-timezone";
import nodemailer from 'nodemailer';
import { send_referral_mail } from "../../../utils/referral_mail_template.js";


dotenv.config();

// SECRET HASH


const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});




const generateInitialImage = async (letter) => {
  try {
    const imageWidth = 200;
    const imageHeight = 200;
    const fontSize = Jimp.FONT_SANS_128_WHITE;
    const backgroundColor = 0x6e0064ff;

    // Create new blank image
    const image = new Jimp(imageWidth, imageHeight, backgroundColor);

    // Load font
    const font = await Jimp.loadFont(fontSize);

    // Write letter on image
    image.print(font, 50, 50, letter.toUpperCase());

    // Ensure uploads directory exists
    const uploadDir = path.join(__dirname, "uploads");
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    // Save image to server
    const fileName = `${letter.toUpperCase()}_${Date.now()}.png`;
    const filePath = path.join(uploadDir, fileName);

    await image.writeAsync(filePath);

    return fileName; // Return filename to store in DB
  } catch (error) {
    console.error("Error generating image:", error);
    throw new Error("Failed to generate profile image");
  }
};

dotenv.config();


// Helper to generate unique indentifier



// Example usage:
export const generateUniqueIdentifier = async () => {
  const now = new Date();
  const prefix = 'S';
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const year = String(now.getFullYear()).slice(-2);

  let counter = await UniqueIdModel.findOne({ name: 'Student' });

  if (!counter) {
    counter = await UniqueIdModel.create({ name: 'Student', sequence: 1000 });
  }

  counter.sequence += 1;
  await counter.save();

  const number = String(counter.sequence).padStart(4, '0');
  return `${prefix}${month}${year}${number}`;
};


// Helper functions
const generateSecretHash = (username, clientId, clientSecret) => {
  return crypto
    .createHmac("sha256", clientSecret)
    .update(username + clientId)
    .digest("base64");
};

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});


const generateProfileImage = async (firstName, lastName) => {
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
    const initials = `${firstName?.[0]?.toUpperCase() || ''}${lastName?.[0]?.toUpperCase() || ''}`;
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

// Passcode validation function
const validatePasscode = (passcode) => {
  const passcodePattern =
    /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+={}\[\]|\\:;,.<>?/-]).{8,}$/;
  return passcodePattern.test(passcode);
};

const generateStudentId = () => {
  const prefix = "ST-";
  const chars = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let studentId = prefix;
  for (let i = 0; i < 6; i++) {
    const randomChar = chars.charAt(Math.floor(Math.random() * chars.length));
    studentId += randomChar;
  }
  return studentId;
};


const validatePassword = (password) => {
  const passwordPattern = /^(?=(.*[A-Z]))(?=(.*[a-z]))(?=(.*\d))(?=(.*[!@#$%^&*()_+={}\[\]|\\:;,.<>?/-])).{8,15}$/;
  return passwordPattern.test(password);
};

const validateMobileNumber = (mobileNumber) => {
  const mobilePattern = /^[6789]\d{9}$/;
  return mobilePattern.test(mobileNumber);
};

const validateEmail = (email) => {

  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

  const allowedDomains = [
    "gmail.com", "outlook.com", "yahoo.com", "hotmail.com", "icloud.com",
    "aol.com", "protonmail.com", "zoho.com", "live.com", "edu.com",
    "gov.in", "ac.in", "*.ac.in"
  ];

  const normalizedEmail = email.trim().toLowerCase();

  if (!emailRegex.test(normalizedEmail)) {
    return { isValid: false, message: "Invalid email format. Please provide a valid email address." };
  }


  const domain = normalizedEmail.split("@")[1];

  const isDomainAllowed = allowedDomains.some((allowedDomain) => {

    if (allowedDomain.startsWith("*")) {
      return domain.endsWith(allowedDomain.slice(1));
    }
    return domain === allowedDomain;
  });

  if (!isDomainAllowed) {
    return { isValid: false, message: "Invalid Mail or Domain" };
  }

  return { isValid: true, normalizedEmail };
};



// Helper Function For Register

const createUser = async (email, password, phone, name) => {
    const params = {
        UserPoolId: studentUserPoolId,
        Username: email,
        MessageAction: 'SUPPRESS',
        TemporaryPassword: password,
        UserAttributes: [
            { Name: "email", Value: email },
            { Name: "phone_number", Value: phone },
            { Name: "name", Value: name },
            { Name: "email_verified", Value: "true" },
            { Name: "phone_number_verified", Value: "false" }
        ]
    };

    const command = new AdminCreateUserCommand(params);
    return await studentCognitoIdentityServiceProvider.send(command);
};

const initiatePhoneVerification = async (email) => {
    const params = {
        ClientId: studentClientId,
        AuthFlow: 'CUSTOM_AUTH',
        AuthParameters: {
            USERNAME: email,
            SECRET_HASH: generateSecretHash(email, studentClientId, studentClientSecret)
        },
        ClientMetadata: {
            'CHALLENGE_NAME': 'PHONE_VERIFICATION'
        }
    };

    const command = new InitiateAuthCommand(params);
    return await studentCognitoIdentityServiceProvider.send(command);
};

const setPermanentPassword = async (email, password) => {
    const params = {
        UserPoolId: studentUserPoolId,
        Username: email,
        Password: password,
        Permanent: true
    };

    const command = new AdminSetUserPasswordCommand(params);
    return await studentCognitoIdentityServiceProvider.send(command);
};

const deleteCognitoUser = async (username) => {
    const params = {
        UserPoolId: studentUserPoolId,
        Username: username
    };

    const command = new AdminDeleteUserCommand(params);
    return await studentCognitoIdentityServiceProvider.send(command);
};

export const student_register = async (req, res) => {
    const session = await mongoose.startSession();
    session.startTransaction();

    let cognitoUserCreated = false;
    let savedEmail = null;

    try {
        const {
            student_first_name,
            student_last_name,
            student_email,
            password,
            student_mobile_number,
            terms_and_conditions,
            country_code = "+91",
        } = req.body;

        // Validation
        const validationErrors = [];
        if (!student_first_name) validationErrors.push("Student First Name is required");
        
        if (!student_email) {
            validationErrors.push("Student Email is required");
        } else {
            const emailValidation = validateEmail(student_email);
            if (!emailValidation.isValid) {
                validationErrors.push(emailValidation.message);
            } else {
                savedEmail = emailValidation.normalizedEmail;
            }
        }

        if (!password) {
            validationErrors.push("Password is required");
        } else if (!validatePassword(password)) {
            validationErrors.push(
                "Password must be 8-15 characters with at least one uppercase, lowercase, number, and special character"
            );
        }

        if (!student_mobile_number) {
            validationErrors.push("Student Mobile Number is required");
        } else if (!validateMobileNumber(student_mobile_number)) {
            validationErrors.push(
                "Student Mobile Number must be exactly 10 digits starting with 6, 7, 8, or 9"
            );
        }

        if (!terms_and_conditions) {
            validationErrors.push("Please accept terms and conditions");
        }

        if (validationErrors.length > 0) {
            await session.abortTransaction();
            session.endSession();
            return res.status(400).json({
                status: "error",
                statusCode: 400,
                message: validationErrors[0],
                errors: validationErrors,
            });
        }

        const cleanMobileNumber = student_mobile_number.replace(/\D/g, "");
        const country_mobile_number = `${country_code}${cleanMobileNumber}`;

        const studentRole = await Roles.findOne({ role_name: "Student" });
        if (!studentRole) {
            await session.abortTransaction();
            session.endSession();
            return res.status(400).json({
                status: "error",
                statusCode: 400,
                message: "Role 'Student' not found",
            });
        }

        const role_id = studentRole._id;

        let student_id = generateStudentId();
        while (await StudentRegister.findOne({ student_id })) {
            student_id = generateStudentId();
        }

        const existingStudentMobile = await StudentRegister.findOne({
            $or: [
                { country_mobile_number: country_mobile_number },
                { student_mobile_number: cleanMobileNumber },
            ],
        });

        if (existingStudentMobile) {
            await session.abortTransaction();
            session.endSession();
            return res.status(400).json({
                status: "error",
                statusCode: 400,
                message: "Mobile number already exists",
            });
        }

        
        const currentDate = new Date();
        const trialEndDate = new Date(currentDate);
        trialEndDate.setDate(currentDate.getDate() + 90);

        // Calculate remaining time
        const timeRemaining = trialEndDate - currentDate;
        const days = Math.floor(timeRemaining / (1000 * 60 * 60 * 24));
        const hours = Math.floor((timeRemaining % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((timeRemaining % (1000 * 60 * 60)) / (1000 * 60));

        // Cognito operations
        const bcryptSaltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS);
        const hashedPassword = await bcrypt.hash(password, bcryptSaltRounds);
        const formattedName = student_first_name + student_last_name;
        const imageRef = await generateProfileImage(student_first_name, student_last_name);

        // Step 1: Create user in Cognito
        const signupResult = await createUser(savedEmail, password, country_mobile_number, formattedName);
        cognitoUserCreated = true;

        // Step 2: Extract UserSub from the result
        if (!signupResult.User || !signupResult.User.Attributes) {
            throw new Error("Cognito did not return user attributes.");
        }

        const cognitoUserSub = signupResult.User.Attributes.find(attr => attr.Name === 'sub')?.Value;
        
        if (!cognitoUserSub) {
            throw new Error("Cognito did not return a UserSub.");
        }

        // Step 3: Set permanent password
        await setPermanentPassword(savedEmail, password);
        const authResponse = await initiatePhoneVerification(savedEmail);

        // Create student record
        const skillOrea_id = await generateUniqueIdentifier(savedEmail);

        const newStudent = new StudentRegister({
            cognito_sub: cognitoUserSub,
            student_id,
            skillorea_rollno: skillOrea_id,
            student_first_name,
            student_last_name,
            student_email: savedEmail,
            password: hashedPassword,
            student_mobile_number: cleanMobileNumber,
            country_mobile_number,
            role_id,
            terms_and_conditions,
            student_profile_img: imageRef,
            trail_period: {
                start_date: currentDate,
                end_date: trialEndDate,
                remaining: { days, hours, minutes },
                last_three_days: false
            },
            subscription: {
                is_active: false,
                start_date: null,
                end_date: null,
                renewal_required: false
          },
          instructions: [{
            name: "test",
            listened: false
          }, {
            name: "reaChat",
            listened: false
          },
          {
            name: "yogaTest",
            listened: false
          },
          {
            name: "sdTest",
            listened: false
          }]
        });

        await newStudent.save({ session });
        await session.commitTransaction();
        session.endSession();

        const studentResponse = newStudent.toObject();
        delete studentResponse.password;
        delete studentResponse.__v;

        const formattedEndDate = trialEndDate.toLocaleString('en-US', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });

        return res.status(201).json({
            status: "success",
            statusCode: 201,
            cognitoSession: authResponse.Session,
            message: "Student registered successfully",
            data: {
                ...studentResponse,
                trail_period: {
                    start_date: currentDate,
                    end_date: trialEndDate,
                    formatted_end_date: formattedEndDate,
                    remaining: { days, hours, minutes },
                    last_three_days: false
                },
                subscription: {
                    is_active: false,
                    status: "inactive"
                }
            }
        });

    } catch (error) {
        await session.abortTransaction();
        session.endSession();

        if (cognitoUserCreated && savedEmail) {
            try {
                await deleteCognitoUser(savedEmail);
                console.log(`Rolled back Cognito user: ${savedEmail}`);
            } catch (cognitoDeleteError) {
                console.error("Error deleting Cognito user:", cognitoDeleteError);
            }
        }

        if (error.code === 11000) {
            return res.status(400).json({
                status: "error",
                statusCode: 400,
                message: "A student with this email or mobile number already exists",
            });
        }

        if (error.name === "UsernameExistsException" || error.message?.includes("UsernameExistsException")) {
            return res.status(400).json({
                status: "error",
                statusCode: 400,
                message: "Email already exists",
            });
        }

        console.error("Registration error:", error);
        return res.status(500).json({
            status: "error",
            statusCode: 500,
            message: "Internal server error during registration",
            error: error.message,
        });
    }
};


export const changeInstructionsDummy = async (req, res) => {
  try {
    const defaultInstructions = [
      { name: "test", listened: false },
      { name: "reaChat", listened: false },
      { name: "yogaTest", listened: false },
      { name: "sdTest", listened: false },
    ];

    const result = await studentModel.updateMany(
      { },
      { $set: { instructions: defaultInstructions } }
    );

    return res.status(201).json({
      statusCode : 201,
      message: "Instructions added to old students",
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};


export const student_profile_update = async (req, res) => {
  const token = req.cookies.auth_token || req.headers.authorization?.split(" ")[1];
  const sub = req.user?.sub;

  if (!token || !sub) {
    return res.status(401).json({ status: "error", statusCode: 401, message: "Unauthorized" });
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  let uploadKey = null;

  try {
    const student = await StudentRegister.findOne({ cognito_sub: sub }).session(session);
    if (!student) throw { statusCode: 404, message: "Student not found" };

    const body = typeof req.body.data === "string" ? JSON.parse(req.body.data) : req.body;
    const referralCode = body.referralCode;

    console.log(referralCode)

    const requiredFields = [
      "student_grade_id", "student_grade_name", "student_board_name", "student_board_id",
      "parent_email", "parent_mobile_number",
      "country_id", "country_name", "state_id", "state_name",
      "city_id", "city_name", "school_name", "school_type"
    ];

    if (body.student_grade_name === "11" || body.student_grade_name === "12") {
      requiredFields.push("stream_id", "group_id");
    }

    for (const field of requiredFields) {
      if (!body[field]) throw { statusCode: 400, message: `${field.replaceAll("_", " ")} is required` };
    }

    // if (body.medium !== "English Medium") {
    //   throw { statusCode: 400, message: "Only English Medium is allowed" };
    // }

    if (!["default", "custom"].includes(body.school_type)) {
      throw { statusCode: 400, message: 'Invalid school type. Allowed values are "default" or "custom"' };
    }

    let newSchool = null;
    if (body.school_type === "custom") {
      newSchool = await schoolModel.findOneAndUpdate(
        { school_name: body.school_name },
        {
          country_id: body.country_id,
          country_name: body.country_name,
          state_id: body.state_id,
          state_name: body.state_name,
          city_id: body.city_id,
          city_name: body.city_name,
          school_address: body.school_address || "",
          board_name: body.student_board_name || "",
          school_type: body.school_type,
        },
        { new: true, upsert: true, session }
      );
    }

    if (!validateEmail(body.parent_email).isValid) throw { statusCode: 400, message: "Invalid email" };
    if (!validateMobileNumber(body.parent_mobile_number)) throw { statusCode: 400, message: "Invalid mobile number" };

    if (body.student_grade_name === "11" || body.student_grade_name === "12") {
      const [streamExists, groupExists] = await Promise.all([
        StudentStream.findById(body.stream_id).session(session),
        StudentGroup.findById(body.group_id).session(session)
      ]);
      if (!streamExists) throw { statusCode: 400, message: "Invalid stream ID" };
      if (!groupExists) throw { statusCode: 400, message: "Invalid group ID" };
    }

    const updateData = {
      ...body,
      school_id: newSchool ? newSchool._id : body.school_id,
      student_other_details_status: true
    };

    if (req.file) {
      const uniqueFilename = `${uuidv4()}${path.extname(req.file.originalname)}`;
      uploadKey = `profile/${uniqueFilename}`;

      await s3.send(new PutObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME,
        Key: uploadKey,
        Body: req.file.buffer,
        ContentType: req.file.mimetype
      }));

      updateData.student_profile_img = uniqueFilename;

      if (student.student_profile_img) {
        await s3.send(new DeleteObjectCommand({
          Bucket: process.env.S3_BUCKET_NAME,
          Key: `profile/${student.student_profile_img}`
        }));
      }
    }

    const updated = await StudentRegister.findByIdAndUpdate(
      student._id,
      updateData,
      { new: true, session }
    );

    await parentModel.findOneAndUpdate(
      { email: body.parent_email },
      {
        $push: {
          linkedStudents: {
            studentId: updated._id,
            studentName: `${updated.student_first_name}  ${updated.student_last_name || ''}`,
            studentEmail: updated?.student_email,
            studentPhone: updated.student_mobile_number
          }
        }
      },
      { new: true, session }
    );

    const currentDate = moment().tz("Asia/Kolkata").format("YYYY-MM-DD");
    let referredStatus = false;
    let referredUserName = null;

    if (referralCode) {
      const correctCode = await RefferModel.findOne({ referralCode }).populate("userId", "student_first_name student_last_name student_email").session(session);
      if (correctCode.userId?.student_email && correctCode && correctCode.userId !== updated?._id && !correctCode.isReferred && !correctCode.referredUsers.includes(updated._id)) {
        await rewardPoints.findOneAndUpdate(
          { studentId: correctCode.userId },
          {
            $inc: { rewardPoints: 5000 },
            $push: {
              otherActivities: {
                activityName: "Refer A Friend",
                title: `Referred user ${updated.student_first_name} ${updated.student_last_name}`,
                date: currentDate,
                points: 5000
              }
            }
          },
          { new: true, upsert: true, session }
        );



        if (correctCode.userId?.student_email) {
          await send_referral_mail({
            to: `${correctCode.userId?.student_email}`,
            subject: `Congratulations! You’ve Successfully Referred a User 🎉`,
            html: `
    <p>Dear ${correctCode.userId?.student_first_name} ${correctCode.userId?.student_last_name},</p>
    
    <p>We’re excited to inform you that your referral has been successful! 🎉</p>
    
    <p>Thank you for referring a new user to Skillorea. Your effort in helping others discover our platform means a lot to us.</p>
    
    <p>Your inward unit registration has also been completed successfully.</p>
    
    <p>Keep referring and earn more rewards!</p>
    
    <p>Warm regards,<br>
    Team Skillorea</p>
  `,
          });
        }
       
        

        correctCode.referredUsers.push(updated._id);
        correctCode.isReferred = true;
        correctCode.obtainedRewardPoints += 5000;
        await correctCode.save({ session });

        referredStatus = true;
        referredUserName = `${correctCode.userId?.student_first_name} ${correctCode.userId?.student_last_name}`;
      }
    }

    await session.commitTransaction();
    session.endSession();

    const clean = updated.toObject();
    console.log("clean", clean)
    delete clean.password;
    delete clean.passcode;
    delete clean.__v;

    const reward = await rewardPoints.findOne({ studentId: clean._id });
  

    return res.status(200).json({
      status: "success",
      statusCode: 201,
      message: "Student profile updated",
      userDetails: {
        id: clean._id,
        skillOrea_id: clean.skillorea_rollno || null,
        role_id: clean?.role_id || null,
        role: clean.role_id?.role_name || 'Student',
        first_name: clean.student_first_name || null,
        last_name: clean.student_last_name || null,
        email: clean.student_email || null,
        phone_number: clean.student_mobile_number || null,
        role: clean.role_id?.role_name || "Student",
        profile_pic_url: clean.student_profile_img || null,
        student_grade_id: clean.student_grade_id || null,
        student_board_id: clean.student_board_id || null,
        school_name: clean.school_name || null,
        board_name: clean.student_board_name || null,
        grade_name: clean.student_grade_name || null,
        emailVerified: clean.emailVerified || null,
        mobileVerified: clean.mobileVerified || null,
        langCode: clean.langCode || null,
        langName: clean.langName || null,
        rewardPoints: reward ? reward.rewardPoints : 0,
        isProfileCompleted: clean.student_other_details_status,
        stream_id: clean.stream_id || null,
        group_id: clean.group_id || null,
        isReferred: referredStatus,
        referredBy: referredUserName,
        instructions : clean.instructions || [],
        subscription: clean?.subscription || {}
      }
      

    });

  } catch (error) {
    if (session.inTransaction()) await session.abortTransaction();
    session.endSession();

    if (uploadKey) {
      await s3.send(new DeleteObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME,
        Key: uploadKey
      }));
    }

    return res.status(error.statusCode || 500).json({
      status: "error",
      statusCode: error.statusCode || 500,
      message: error.message || "Internal server error",
    });
  }
};
 





// const deleteCognitoUser = async (username) => {
//   const adminParams = {
//     UserPoolId: studentUserPoolId,
//     Username: username
//   };

//   const command = new AdminDeleteUserCommand(adminParams);
//   return await studentCognitoIdentityServiceProvider.send(command);
// };




export const delete_cognito_user = async (req, res) => {
  const { username } = req.body

  if (!username) {
    return res.status(400).json({ status: "error", statusCode: 400, message: "username is required" })
  }

  try {
    const isStudentAvailable = await Student.findOne({
      student_email: username
    })



    if (isStudentAvailable) {
      await Student.findByIdAndDelete(isStudentAvailable._id)
    }


    try {
      const adminParams = {
        UserPoolId: studentUserPoolId,
        Username: username
      };


      const command = new AdminDeleteUserCommand(adminParams);
      await studentCognitoIdentityServiceProvider.send(command);
      return res.status(200).json({ status: "success", statusCode: 201, message: "Cognito user deleted successfully" })
    } catch (error) {
      return res.status(500).json({ status: "error", statusCode: 500, message: "Error deleting Cognito user", error: error.message })
    }
  } catch (error) {
    return res.status(500).json({ status: "error", statusCode: 500, message: "Error deleting Cognito user", error: error.message })
  }
};



// Create a new Stream
export const createStream = async (req, res) => {
  try {
    const { stream_name } = req.body;

    if (!stream_name) {
      return res.status(400).json({ message: "Stream name is required" });
    }

    const existing = await StudentStream.findOne({ stream_name });
    if (existing) {
      return res.status(400).json({ message: "Stream already exists" });
    }

    const newStream = new StudentStream({ stream_name });
    await newStream.save();

    res.status(201).json({ message: "Stream created", data: newStream });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// Create a new Group (linked to Stream)
export const createGroup = async (req, res) => {
  try {
    const { group_name, stream_id } = req.body;

    if (!group_name || !stream_id) {
      return res.status(400).json({ message: "Group name and stream_id are required" });
    }


    const newGroup = new StudentGroup({ group_name, stream_id });
    await newGroup.save();

    res.status(201).json({ message: "Group created", data: newGroup });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// Get all streams
export const getAllStreams = async (req, res) => {
  try {
    const streams = await StudentStream.find({});
    return res.json({ statusCode: 201, data: streams });
  } catch (err) {
    res.status(500).json({ message: "Error fetching streams" });
  }
};

// Get all groups with stream populated
export const getAllGroups = async (req, res) => {
  try {
    const stream_id = req.body.stream_id
    if (!stream_id) return res.status(400).json({
      statusCode: 400,
      message: "stream_id is required"
    })
    const groups = await StudentGroup.find({ stream_id: stream_id }).populate("stream_id", "stream_name");
    return res.json({ statusCode: 201, data: groups });
  } catch (err) {
    res.status(500).json({ message: "Error fetching groups" });
  }
};

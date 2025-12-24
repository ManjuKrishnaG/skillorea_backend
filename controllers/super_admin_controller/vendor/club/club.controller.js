import Vendorclub from "../../../../models/super_admin_models/vendor/club/club.model.js";
import Vendor from "../../../../models/super_admin_models/vendor/vendorRegistration/vendor.model.js"
import Student from "../../../../models/student_models/studentModel.js"
import Category from "../../../../models/super_admin_models/vendor/category.model.js";
import Booking from "../../../../models/super_admin_models/vendor/club/bookingclub.model.js";
import localityModel from "../../../../models/super_admin_models/vendor/vendorRegistration/locality.model.js";
import { sendEmail, sendEmailSES } from "../../../../utils/sendEmail.js";
import mainCategory from "../../../../models/super_admin_models/vendor/vendorcategory.model.js"
import Slot from "../../../../models/super_admin_models/vendor/club/slot.model.js"
import moment from 'moment';
import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";
import CreditPoints from "../../../../models/super_admin_models/doctor/studentCredit.model.js";
import cityModel from "../../../../models/CityModel.js"
import sendNotification from "../../../../config/notification.js"
import VendorMou from "../../../../models/super_admin_models/vendor/mou/mou.model.js";
import VendorBranch from "../../../../models/super_admin_models/vendor/vendorRegistration/branch.model.js"
import VendorClub from "../../../../models/super_admin_models/vendor/club/club.model.js"
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand
} from "@aws-sdk/client-s3";
import { SNSClient, PublishCommand } from "@aws-sdk/client-sns";
import cron from 'node-cron';

import path from "path";
import Locality from "../../../../models/super_admin_models/vendor/vendorRegistration/locality.model.js";
import CityModel from "../../../../models/CityModel.js";
import { error, log } from "console";
import RewardPoints from "../../../../models/Test_Model/rewardPoints.js";
import studentModel from "../../../../models/student_models/studentModel.js";
import GameSubCategory from "../../../../models/super_admin_models/vendor/category.model.js"
import { bookingSessionTemplate, UserBookingConfirmationTemplate, rescheduleBookingTemplate, bookingCancelTemplate } from "../../../../controllers/super_admin_controller/vendor/vendorRegistration/vendor.controller.js"


const snsClient = new SNSClient({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.COGNITO_AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.COGNITO_AWS_SECRET_ACCESS_KEY,
  },
});


import { TranslationServiceClient } from "@google-cloud/translate";
import branchModel from "../../../../models/super_admin_models/vendor/vendorRegistration/branch.model.js";
import vendorTransactions from "../../../../models/super_admin_models/vendor/mou/vendorTransaction.js";
import clubModel from "../../../../models/super_admin_models/vendor/club/club.model.js";


const credentials = JSON.parse(
  Buffer.from(process.env.GOOGLE_SERVICE_ACCOUNT_KEY_BASE64, "base64").toString("utf8")
);

// Create a TranslationServiceClient instance with explicit authentication
const translationClient = new TranslationServiceClient({ credentials });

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
  const number = Math.floor(1000000000 + Math.random() * 9000000000); // 10-digit number
  return `SOS${number}`;
};


const generateOtp = () => Math.floor(1000 + Math.random() * 9000).toString();



export const readGames = async (req, res) => {
  try {
    const { category_id } = req.body;
    const cog_sub = req.user?.sub;

    if (!category_id) {
      return res.status(404).json({ statusCode: 404, message: "category_id is required" });
    }

    const student = await Student.findOne({ cognito_sub: cog_sub });

    if (!student) {
      return res.status(404).json({ statusCode: 404, message: "Student not found" });
    }

    const langCode = student.langCode;
    const category = await Category.find({ category_id: category_id }).lean();

    let translatedCategory = category;

    if (langCode && langCode !== "en") {
      const textsToTranslate = [];
      const indexMap = [];

      category.forEach((item, idx) => {
        if (item.subcategory_name) {
          textsToTranslate.push(item.subcategory_name);
          indexMap.push({ idx, originalText: item.subcategory_name });
        }
      });

      if (textsToTranslate.length > 0) {
        try {
          const request = {
            parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
            contents: textsToTranslate,
            mimeType: "text/plain",
            sourceLanguageCode: "en",
            targetLanguageCode: langCode,
          };

          const [response] = await translationClient.translateText(request);
          const translatedTexts = response.translations.map(t => t.translatedText);

          translatedCategory = JSON.parse(JSON.stringify(category)); // deep copy

          translatedTexts.forEach((translatedText, idx) => {
            const { idx: i, originalText } = indexMap[idx];
            translatedCategory[i].subcategory_nameOriginal = originalText;
            translatedCategory[i].subcategory_name = translatedText;
          });
        } catch (err) {
          console.error("Translation failed:", err);
          translatedCategory = category; // fallback
        }
      }
    }

    if (translatedCategory.length > 0) {
      const formattedCategory = translatedCategory.map(item => {
        const { _id, ...rest } = item;
        return {
          ...rest,
          subcategory_id: _id
        };
      });

      res.send({
        statusCode: 201,
        message: "Data retrieved successfully",
        category: formattedCategory,
      });
    } else {
      res.send({ statusCode: 404, message: "No data found" });
    }

  } catch (error) {
    console.error("Error reading games:", error);
    res.send({ statusCode: 500, message: error.message });
  }
};


export const readGamesbyLocation = async (req, res) => {
  try {
    const { category_id, location_id } = req.body;
    const cog_sub = req.user?.sub;

    if (!category_id || !location_id) {
      return res.status(400).json({ statusCode: 400, message: "category_id and location_id are required" });
    }

    // 1️⃣ Get student info
    const student = await Student.findOne({ cognito_sub: cog_sub });
    if (!student) {
      return res.status(404).json({ statusCode: 404, message: "Student not found" });
    }
    const langCode = student.langCode;

    // 2️⃣ Get branches for the location
    const branches = await VendorBranch.find({ locality: location_id, status: 1 }).select("_id");
    // console.log("branches", branches);
    if (!branches.length) {
      return res.status(404).json({ statusCode: 404, message: "No branches found for the given location" });

    }

    const vendorIds = [...new Set(branches.map(b => b._id.toString()))];


    const vendorObjectIds = vendorIds.map(id => new mongoose.Types.ObjectId(id));

    const categoryObjectId = new mongoose.Types.ObjectId(category_id);
    const vendorClubs = await VendorClub.find({
      branch_id: { $in: vendorObjectIds },
      category_id: categoryObjectId
    }).select("subcategory_id");





    if (!vendorClubs.length) {
      return res.status(404).json({ statusCode: 404, message: "No vendor clubs found for this category" });
    }
    const subcategoryIds = [...new Set(vendorClubs.map(vc => vc.subcategory_id.toString()))];


    // 4️⃣ Fetch game subcategories
    let gameSubcategories = await GameSubCategory.find({ _id: { $in: subcategoryIds } }).lean();

    if (!gameSubcategories.length) {
      return res.status(404).json({ statusCode: 404, message: "No games found for the selected subcategories" });
    }

    // 5️⃣ Localization
    if (langCode && langCode !== "en") {
      const textsToTranslate = [];
      const indexMap = [];

      gameSubcategories.forEach((item, idx) => {
        if (item.subcategory_name) {
          textsToTranslate.push(item.subcategory_name);
          indexMap.push({ idx, originalText: item.subcategory_name });
        }
      });

      if (textsToTranslate.length > 0) {
        try {
          const request = {
            parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
            contents: textsToTranslate,
            mimeType: "text/plain",
            sourceLanguageCode: "en",
            targetLanguageCode: langCode,
          };

          const [response] = await translationClient.translateText(request);
          const translatedTexts = response.translations.map(t => t.translatedText);

          gameSubcategories = JSON.parse(JSON.stringify(gameSubcategories));
          translatedTexts.forEach((translatedText, idx) => {
            const { idx: i, originalText } = indexMap[idx];
            gameSubcategories[i].subcategory_nameOriginal = originalText;
            gameSubcategories[i].subcategory_name = translatedText;
          });
        } catch (err) {
          console.error("Translation failed:", err);
        }
      }
    }

    // 6️⃣ Format and return
    const formattedCategory = gameSubcategories.map(item => {
      const { _id, ...rest } = item;
      return {
        ...rest,
        subcategory_id: _id
      };
    });

    res.status(200).json({
      statusCode: 201,
      message: "Games retrieved successfully",
      category: formattedCategory,
    });

  } catch (error) {
    console.error("Error reading games:", error);
    res.status(500).json({ statusCode: 500, message: error.message });
  }
};

export const readGamesByVendor = async (req, res) => {
  try {
    const { vendor_id } = req.body;

    if (!vendor_id) {
      return res.status(404).json({
        statusCode: 404,
        message: "vendor_id is required",
      });
    }

    const category = await Vendorclub.find({ vendor_id })
      .populate({
        path: "subcategory_id",
        select: "subcategory_name",
      })
      .populate({
        path: "category_id",
        select: "category_name",
      })
      .populate({
        path: "branch_id",
        select:
          "address locality status branch_name available_days open_time close_time",
        populate: {
          path: "locality",
          select: "locality_name",
        },
      })
      .lean();

    // 🧠 Collect all academy_ids first
    const academyIds = category.map((item) => item._id);

    // 🔍 Fetch all bookings for those academies
    const bookings = await Booking.find({
      academy_id: { $in: academyIds },
    }).lean();

    // 🧩 Group bookings by academy_id
    const bookingStatusMap = {};
    for (const booking of bookings) {
      const id = booking.academy_id?.toString();
      if (!bookingStatusMap[id]) bookingStatusMap[id] = [];
      bookingStatusMap[id].push(booking.booking_status);
    }

    // 🧠 Determine final booking_status for each academy
    const finalStatus = {};
    for (const [academyId, statuses] of Object.entries(bookingStatusMap)) {
      if (statuses.includes(1)) {
        finalStatus[academyId] = 1; // If any 1 exists, take 1
      } else {
        // Else pick majority from remaining values
        const countMap = statuses.reduce((acc, s) => {
          acc[s] = (acc[s] || 0) + 1;
          return acc;
        }, {});
        const majorityStatus = Object.entries(countMap).sort(
          (a, b) => b[1] - a[1]
        )[0][0];
        finalStatus[academyId] = Number(majorityStatus);
      }
    }

    // 🏗️ Format the response
    const formattedData = category.map((item) => ({
      academy_id: item._id,
      category_id: item.category_id?._id,
      category_name: item.category_id?.category_name,
      subcategory_id: item.subcategory_id?._id,
      description: item.description || "",
      branchStatus: item.branch_id?.status,
      branchName: item.branch_id?.branch_name,
      subcategory_image: item.academy_image || "",
      subcategory_name: item.subcategory_id?.subcategory_name,
      location: item.branch_id?.locality?.locality_name || "",
      address: item.branch_id?.address || "",
      branchId: item.branch_id?._id || "",
      available_days: item.branch_id?.available_days || [],
      open_time: item.branch_id?.open_time || "",
      close_time: item.branch_id?.close_time || "",
      booking_status: finalStatus[item._id.toString()] || 0, // default 0 if no booking found
    }));

    return res.send({
      statusCode: 201,
      message: "Data retrieved successfully",
      data: formattedData,
    });
  } catch (error) {
    return res
      .status(500)
      .send({ statusCode: 500, message: error.message });
  }
};


// export const readGamesByVendor = async (req, res) => {
//   try {
//     const { vendor_id } = req.body;

//     if (!vendor_id) {
//       return res.status(404).json({ statusCode: 404, message: "vendor_id is required" });
//     }

//     const category = await Vendorclub.find({ vendor_id })
//       .populate({
//         path: "subcategory_id",
//         select: "subcategory_name"
//       })
//       .populate({
//         path: "category_id",
//         select: "category_name"
//       })
//       .populate({
//         path: "branch_id",
//         select: "address locality status branch_name available_days open_time close_time", 

//         populate: {
//           path: "locality",
//           select: "locality_name"
//         }
//       })
//       .lean();

//     const formattedData = category.map(item => ({
//       academy_id: item._id,
//       category_id: item.category_id?._id,
//       category_name: item.category_id?.category_name,
//       subcategory_id: item.subcategory_id?._id,
//       description: item.description || "",
//       branchStatus : item.branch_id?.status,
//       branchName : item.branch_id?.branch_name,
//       subcategory_image: item.academy_image || "",
//       subcategory_name: item.subcategory_id?.subcategory_name,
//       location: item.branch_id?.locality?.locality_name || "",
//       address: item.branch_id?.address || "",
//       branchId : item.branch_id?._id || "",
//       branchId: item.branch_id?._id || "", 
//       available_days: item.branch_id?.available_days || [],
//       open_time: item.branch_id?.open_time || "", 
//       close_time: item.branch_id?.close_time || "" 
//     }));

//     return res.send({
//       statusCode: 201,
//       message: "Data retrieved successfully",
//       data: formattedData
//     });

//   } catch (error) {
//     return res.status(500).send({ statusCode: 500, message: error.message });
//   }
// };



export const getLocationId = async (req, res) => {
  try {
    const { city_id } = req.body;

    if (!city_id) {
      return res.status(404).json({ message: "city_id is required", statusCode: 404 });
    }
    const cityId = await CityModel.findOne({ id: city_id }).select('_id');
    const location = await Locality.findOne({ city_id: cityId });

    if (location) {
      res.send({
        statusCode: 201,
        message: "Data retrieved successfully",
        cityId: cityId,
        location: location
      });
    } else {
      res.send({ statusCode: 404, message: "No data found" });
    }
  } catch (error) {
    res.send({ statusCode: 500, message: error.message });
  }
}

export const readGamesByLocality = async (req, res) => {
  try {
    const { location_id, category_id } = req.body;

    if (!location_id || !category_id) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "location_id and category_id are required",
      });
    }

    // Fetch games with locality and category details
    const categories = await Vendorclub.find({ locality: location_id, subcategory_id: category_id })
      .populate("locality", "locality_name") // Fetch locality_name from Locality collection
      .populate("subcategory_id", "subcategory_image")
      .populate("vendor_id", "academic_name")  // Alternative way

      .exec();

    if (categories.length > 0) {
      const formattedData = categories.map(({ subcategory_name, locality, club_amount, subcategory_id, vendor_id }) => ({
        subcategory_name,
        club_amount: club_amount ? `Rs.${parseFloat(club_amount).toFixed(2)}` : "Rs.0.00", // Handle null or undefined club_amount
        locality: locality ? locality.locality_name : "Unknown",
        subcategory_image: subcategory_id?.subcategory_image || "", // Get subcategory_image from the populated Category table
        vendor_id: vendor_id?._id || "", // Ensure vendor_id is not undefined
        academic_name: vendor_id?.academic_name || "", // Get academic_name from the populated Vendor table
      }));

      return res.status(200).json({
        status: "success",
        statusCode: 201,
        message: `Games retrieved successfully for locality`,
        data: formattedData,
      });
    } else {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "No games found for the given locality and category",
      });
    }
  } catch (error) {
    console.error("Error in readGamesByLocality:", error);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error",
      error: error.message || error,
    });
  }
};

export const createBooking = async (req, res) => {

  try {

    const {

      user_id,

      vendor_id,

      user_phone_number,

      academy_id,

      slot_time,

      booking_date,

      payment_status,
      slotId,

      locality_id,

      category_id,

      subcategory_id,

      booking_id: exbooking_id

    } = req.body;

    // 🔍 Check required fields
    if (!slotId) {
      console.log("slotId is missing");
      return res.status(404).json({
        statusCode: 404,
        message: "slotId is required"
      });
    }

    if (

      !user_id || !user_phone_number || !academy_id || !slotId ||

      !slot_time || !booking_date || !locality_id ||

      !category_id || !subcategory_id

    ) {

      return res.status(404).json({

        statusCode: 404,

        message: "All fields are required"

      });

    }

    // 💰 Validate payment

    if (Number(payment_status) !== 1) {

      return res.status(404).json({

        statusCode: 404,

        message: "Please complete your payment!"

      });

    }

    // 🗑️ Delete old booking if any

    if (exbooking_id) {

      await Booking.deleteOne({ booking_id: exbooking_id });

    }

    // 🔢 Generate new booking ID

    const booking_id = await generateBookingId();

    // 📦 Fetch required data

    const [localityData, subcategoryData, vendorClubData, studentData] =

      await Promise.all([

        localityModel.findOne({ _id: locality_id }, { locality_name: 1 }),

        Category.findOne({ _id: subcategory_id }, { subcategory_name: 1 }),

        Vendorclub.findOne({ _id: academy_id }, { vendor_id: 1 }),

        Student.findOne({ _id: user_id }, { student_email: 1, student_name: 1 }),

      ]);

    const locality_name = localityData?.locality_name || "Unknown Location";

    const subcategory_name = subcategoryData?.subcategory_name || "Unknown Category";

    const studentName = studentData?.student_name || "User";

    const userEmail = studentData?.student_email || null;

    let vendor_phone = null;

    let vendorEmail = null;

    let academyName = null;

    if (vendor_id) {

      const vendorData = await VendorMou.findOne(

        { _id: vendor_id },

        { mobile_number: 1, email: 1, academy_name: 1 }

      );

      vendor_phone = vendorData?.mobile_number || null;

      vendorEmail = vendorData?.email || null;

      academyName = vendorData?.academy_name || null;

    }

    // 💾 Save new booking (no slot_id)

    const newBooking = new Booking({

      booking_id,
      slotId,

      user_id,

      vendor_id,

      user_phone_number,

      academy_id,

      slot_time,

      booking_date,

      status: 1,

      payment_status,

      locality: locality_id,

      category_id,

      subcategory_id,

    });

    await newBooking.save();

    // 🕓 Parse slot time (not used further now, just keeping logic)

    const [bookingStart, bookingEnd] = slot_time.split(" - ").map(str => str.trim().replace(".", ":"));

    // 📲 Send SMS to user

    const userSMS = `📌 Your Skillorea ${subcategory_name} session is Pending! Please wait for confirmation.`;

    await sendSMS(`+91${user_phone_number}`, userSMS);

    // 📲 Send SMS to vendor

    if (vendor_phone) {

      const vendorSMS = `📅 New Booking: ${subcategory_name} received at ${academyName}, ${locality_name} on ${booking_date} at ${slot_time}.\nBooking ID: ${booking_id}`;

      await sendSMS(`+91${vendor_phone}`, vendorSMS);

    }

    // 📧 Send Email to Vendor

    if (vendorEmail) {

      await sendEmail({

        to: vendorEmail,

        subject: `📅 New Booking: ${subcategory_name} at ${academyName} - Skillorea`,

        html: `
<p>Dear Vendor,</p>
<p>You have received a new booking for your venue:</p>
<ul>
<li><strong>📍 Location:</strong> ${locality_name}</li>
<li><strong>📅 Date:</strong> ${booking_date}</li>
<li><strong>⏰ Time:</strong> ${slot_time}</li>
<li><strong>🔖 Booking ID:</strong> ${booking_id}</li>
</ul>
<p>Please confirm the booking as soon as possible.</p>
<p>Regards,<br>Skillorea Team</p>

        `,

      });

    }

    // 📧 Send Email to User

    if (userEmail) {

      await sendEmail({

        to: userEmail,

        subject: `📅 Booking Confirmation - ${subcategory_name} at ${academyName}`,

        html: `
<p>Dear ${studentName},</p>
<p>Thank you for booking a session on Skillorea!</p>
<p>Your booking details are as follows:</p>
<ul>
<li><strong>🏷️ Category:</strong> ${subcategory_name}</li>
<li><strong>📍 Venue:</strong> ${academyName}, ${locality_name}</li>
<li><strong>📅 Date:</strong> ${booking_date}</li>
<li><strong>⏰ Time:</strong> ${slot_time}</li>
<li><strong>🔖 Booking ID:</strong> ${booking_id}</li>
</ul>
<p>Please wait for vendor confirmation. You will be notified once it's approved.</p>
<p>Regards,<br>Skillorea Team</p>

        `,

      });

    }

    // 🔔 Notifications

    await sendNotification(

      user_id,

      "Student",

      "🎉 Bookings",

      "🎉 Your booking is sent to the vendor. Please wait!",

      `Your booking for ${subcategory_name} is being processed.`

    );

    await sendNotification(

      vendor_id,

      "Vendor",

      "🎉 Bookings",

      "🎉 New Booking Alert!",

      `Hello! You have received a new booking for ${subcategory_name}.`

    );

    res.status(201).json({

      statusCode: 201,

      message: "Thank you for booking! Your request is being processed. Please wait for confirmation.",

      booking: newBooking,

    });

  } catch (error) {

    res.status(500).json({

      statusCode: 500,

      message: "🚨 Server error",

      error: error.message,

    });

  }

};




export const readBookingDetailByUser = async (req, res) => {
  try {
    let { booking_id } = req.params;
    // Remove colon or any unwanted prefix characters
    booking_id = booking_id.replace(/^:/, "");

    const booking = await Booking.findOne({ booking_id })
      .populate("user_id", "student_name student_email")
      .populate("locality", "locality_name")
      .populate("subcategory_id", "subcategory_name");

    if (!booking) {
      return res.status(404).json({ statusCode: 404, message: "Booking not found" });
    }

    const vendor = await VendorMou.findOne({ _id: booking.vendor_id }).select("academy_name mobile_number address");

    const vendorClub = await Vendorclub.findOne({ _id: booking.academy_id });


    let clubImage = vendorClub.academy_image;


    res.status(201).json({
      statusCode: 201,
      data: {
        booking_id,
        name: booking.user_id.student_name,
        academic_name: vendor?.academy_name || "",
        academic_phone: vendor?.mobile_number || "",
        academy_image: clubImage,
        slot_time: booking.slot_time,
        booking_date: booking.booking_date,
        payment_status: booking.payment_status,
        address: vendor?.address || "",
        subcategory_name: booking.subcategory_id.subcategory_name,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message, statusCode: 500 });
  }
};



export const approvedBooking = async (req, res) => {
  try {
    const { booking_id, booking_status, cancel_reason } = req.body;

    if (!booking_id || booking_status === undefined) {
      return res.status(404).json({
        statusCode: 404,
        message: "booking_id and booking_status are required",
      });
    }

    // Update booking and fetch related data
    const updatedBooking = await Booking.findOneAndUpdate(
      { booking_id },
      { $set: { booking_status } },
      { new: true }
    )
      .populate({
        path: "subcategory_id",
        select: "subcategory_name category_id",
        populate: {
          path: "category_id",
          select: "category_name",
        },
      })
      .populate("user_id", "student_first_name student_last_name mobile_number student_email")
      .populate("vendor_id", "academy_name mobile_number email ");

    if (!updatedBooking) {
      return res.status(404).json({ statusCode: 404, message: "Booking not found" });
    }

    const {
      academy_id,
      booking_date,
      slot_time,
      user_id: user,
      vendor_id: vendor,
      subcategory_id: subcategory,
      user_phone_number,
    } = updatedBooking;


    const userId = user?._id;
    const studentName = [user?.student_first_name, user?.student_last_name]
      .filter(Boolean) // removes undefined / null / empty
      .join(" ");
    const userEmail = user?.student_email;
    const vendorPhone = vendor?.mobile_number;
    const vendorEmail = vendor?.email;
    const academicName = vendor?.academy_name;
    const subcategoryName = subcategory?.subcategory_name || "Activity";
    const vendorName = vendor?.signingAuthority_Name || "vendor";

    const slotTimes = slot_time?.split(" - ").map(s => s.trim().replace(".", ":"));
    const [startTime, endTime] = slotTimes;

    const vendorClub = await Vendorclub.findOne({ _id: academy_id });

    // ✅ Locality name via Vendorclub → Locality table
    let localityName = "Local Area";
    if (vendorClub?.locality_id) {
      const localityData = await Locality.findById(vendorClub.locality_id).select("locality_name");
      localityName = localityData?.locality_name || localityName;
    }

    const bookingStatus = Number(booking_status);

    if (bookingStatus === 1) {
      // ✅ Confirmed
      const reduceCredit = await CreditPoints.findOne({ studentId: userId });

      if (vendorClub && startTime && endTime) {
        const approvedCount = await Booking.countDocuments({
          academy_id,
          booking_date,
          slot_time,
          booking_status: 1,
        });

        const updateSlotData = {
          current_participants: approvedCount,
        };

        if (approvedCount >= vendorClub.max_participants) {
          updateSlotData.slot_status = 2;
        }

        await Slot.updateOne(
          { academy_id, date: booking_date, start_time: startTime, end_time: endTime },
          { $set: updateSlotData }
        );
      }

      if (reduceCredit?.creditPoints > 0) {
        reduceCredit.creditPoints -= 1;
        await reduceCredit.save();
      }

      await RewardPoints.findOneAndUpdate(
        { studentId: userId },
        {
          $inc: { rewardPoints: 25 },
          $push: {
            otherActivities: {
              activityName: "wellness",
              referenceId: booking_id,
              title: `Skillorea ${subcategoryName} Session`,
              date: booking_date,
              points: 25,
            },
          },
          $setOnInsert: { studentId: userId },
        },
        { upsert: true, new: true }
      );

      // OTP Generation + Save
      const otp = generateOtp();
      console.log(otp, "otp")
      await Booking.updateOne({ booking_id }, { $set: { otp } });

      const bookingLink = `https://www.Skillorea.test.ktig.info/booking/confirm/${booking_id}`;
      const userSMS = `📌 Your Skillorea ${subcategoryName} session is confirmed!\nBooking ID: ${booking_id} at ${academicName}, ${localityName} on ${booking_date} at ${slot_time}.\nDetails: ${bookingLink} and Your OTP is: ${otp}`;

      await sendBookingCommunication("confirmed", {
        userPhone: user_phone_number,
        vendorPhone,
        userEmail,
        vendorName,
        vendorEmail,
        studentName,
        subcategoryName,
        academicName,
        localityName,
        booking_date,
        slot_time,
        booking_id,
      });

      await sendNotification(
        userId,
        "Student",
        "🎉 Bookings",
        "Approved Bookings",
        `🎉 Your Booking is confirmed at ${academicName}, ${localityName} on ${booking_date} at ${slot_time}`
      );
    } else if (bookingStatus === 2) {
      // 🔁 Rescheduled
      await sendBookingCommunication("rescheduled", {
        userPhone: user_phone_number,
        userEmail,
        studentName,
        subcategoryName,
        academicName,
        booking_id,
        localityName
      });

      await sendNotification(
        userId,
        "Student",
        "🎉 Bookings",
        "Rescheduled Bookings",
        `🎉 Your Skillorea session has been marked for rescheduling`
      );
    } else if (bookingStatus === 3) {
      // ❌ Cancelled
      await sendBookingCommunication("cancelled", {
        userPhone: user_phone_number,
        userEmail,
        studentName,
        subcategoryName,
        academicName,
        booking_id,
        cancel_reason,
      });

      await sendNotification(
        userId,
        "Student",
        "🎉 Bookings",
        "Declined Bookings",
        `🎉 Your Skillorea session has been marked as Declined`
      );
    }

    return res.status(200).json({
      statusCode: 201,
      message: "Booking status updated successfully",
      data: updatedBooking,
    });
  } catch (error) {
    console.log("Error updating booking status:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Server error while updating booking status",
    });
  }
};

const sendBookingCommunication = async (type, data) => {
  const {
    userPhone, vendorPhone, userEmail, vendorEmail, vendorName,
    studentName, subcategoryName, academicName,
    localityName, booking_date, slot_time, booking_id, otp, cancel_reason
  } = data;

  const promises = [];

  const formatPhone = (phone) => phone?.startsWith('+91') ? phone : `+91${phone}`;
  const formattedUserPhone = formatPhone(userPhone);
  const formattedVendorPhone = formatPhone(vendorPhone);

  if (type === "confirmed") {
    const link = `https://www.Skillorea.test.ktig.info/booking/confirm/${booking_id}`;
    const userSMS = `📌 Your Skillorea ${subcategoryName} session is confirmed!\nBooking ID: ${booking_id} at ${academicName}, ${localityName} on ${booking_date} at ${slot_time}.\nDetails: ${link}`;
    const vendorSMS = `📅 New Booking: ${subcategoryName} confirmed at ${academicName}, ${localityName} on ${booking_date} at ${slot_time}.\nBooking ID: ${booking_id}`;

    if (userPhone) promises.push(sendSMS(formattedUserPhone, userSMS));
    if (vendorPhone) promises.push(sendSMS(formattedVendorPhone, vendorSMS));

    if (vendorEmail) {
      const vendorTemplateData = {
        name: vendorName,
        category: subcategoryName,
        venue: `${academicName}, ${localityName}`,
        date: booking_date,
        time: slot_time,
        bookingId: booking_id
      };

      promises.push(sendEmailSES({
        to: vendorEmail,
        subject: `📅 ${subcategoryName} Booking at ${academicName} - Skillorea`,
        html: bookingSessionTemplate(vendorTemplateData),
      }));
    }

    if (userEmail) {
      console.log("Sending email to user:", userEmail);
      const userTemplateData = {
        name: studentName,
        category: subcategoryName,
        venue: `${academicName}, ${localityName}`,
        date: booking_date,
        time: slot_time,
        bookingId: booking_id,
        link: link
      };

      promises.push(sendEmailSES({
        to: userEmail,
        subject: `📅 Skillorea - ${subcategoryName} Confirmation`,
        html: UserBookingConfirmationTemplate(userTemplateData),
      }));
    }

  } else if (type === "rescheduled") {
    const userSMS = `⏳ Your Skillorea session has been marked for rescheduling.\nBooking ID: ${booking_id}`;
    if (userPhone) promises.push(sendSMS(formattedUserPhone, userSMS));

    if (userEmail) {

      const rescheduleTemplateData = {
        name: studentName,
        session: subcategoryName,
        location: `${academicName}, ${localityName}`,
        bookingId: booking_id
      };


      promises.push(sendEmailSES({
        to: userEmail,
        subject: `⏳ Reschedule Your Skillorea Booking`,
        html: rescheduleBookingTemplate(rescheduleTemplateData),
      }));
    }

  } else if (type === "cancelled") {
    const userSMS = `❌ Your Skillorea booking (ID: ${booking_id}) at ${academicName} has been cancelled.`;
    if (userPhone) promises.push(sendSMS(formattedUserPhone, userSMS));

    if (userEmail) {
      const cancelTemplateData = {
        name: studentName,
        session: subcategoryName,
        location: `${academicName}, ${localityName}`,
        bookingId: booking_id,
        reason: cancel_reason || 'Not specified.'
      };

      promises.push(sendEmailSES({
        to: userEmail,
        subject: `❌ Your Skillorea Booking is Cancelled`,
        html: bookingCancelTemplate(cancelTemplateData),
      }));
    }
  }

  // ⏱️ Send all at once
  await Promise.all(promises);
};


// export const verifyBookingOtp = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const { booking_id, otp } = req.body;

//     if (!booking_id || !otp) {
//       return res.status(400).json({ statusCode: 400, message: "booking_id and otp are required" });
//     }

//     const booking = await Booking.findOne({ booking_id }).session(session);
//     if (!booking) {
//       return res.status(404).json({ statusCode: 404, message: "Booking not found" });
//     }

//     if (booking.otp !== otp) {
//       return res.status(400).json({ statusCode: 400, message: "Invalid OTP" });
//     }

//     // ✅ Update booking OTP status
//     booking.otp_verified = 2;
//     await booking.save({ session });

//     // ✅ Get academy details
//     const academy = await Vendorclub.findById(booking.academy_id).session(session);
//     if (!academy) {
//       throw new Error("Academy not found");

//     }

//     // ✅ Update VendorMou (+75)
//     const vendorMou = await VendorMou.findOneAndUpdate(
//       { _id: academy.vendor_id },
//       { $inc: { wallet_amount: 75 } }, // assumes you have total_amount in VendorMou schema
//       { new: true, session }
//     );
//     if (!vendorMou) {
//       throw new Error("VendorMou not found");
//     }

//     // ✅ Save VendorTransaction
//     const vendorTransaction = new vendorTransactions({
//       academy_id: academy._id,
//       branch_id: academy.branch_id,
//       vendor_mou_id: vendorMou._id,
//       category_id: academy.category_id,
//       subcategory_id: academy.subcategory_id,
//       location: booking.locality,
//       booking_id: booking._id,
//       amount: 75
//     });
//     await vendorTransaction.save({ session });

//     // ✅ Commit transaction
//     await session.commitTransaction();
//     session.endSession();

//     return res.status(201).json({
//       statusCode: 201,
//       message: "OTP verified & VendorMou updated successfully",
//       vendorTransaction
//     });
//   } catch (error) {
//     await session.abortTransaction();
//     session.endSession();
//     console.error("OTP verification transaction error:", error);
//     return res.status(501).json({ statusCode: 501, message: "Something went wrong" });
//   }
// };


export const verifyBookingOtp = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { booking_id, otp } = req.body;

    // 🧩 Validate input
    if (!booking_id || !otp) {
      return res
        .status(400)
        .json({ statusCode: 400, message: "booking_id and otp are required" });
    }

    // 🔍 Find booking
    const booking = await Booking.findOne({ booking_id }).session(session);
    if (!booking) {
      return res
        .status(404)
        .json({ statusCode: 404, message: "Booking not found" });
    }

    // ❌ Check OTP
    if (booking.otp !== otp) {
      return res
        .status(400)
        .json({ statusCode: 400, message: "Invalid OTP" });
    }

    // ✅ Update booking OTP status + revenue
    booking.otp_verified = 2;
    booking.revenue = 70; // store 70rs in booking table
    await booking.save({ session });

    // 🔍 Get academy details
    const academy = await Vendorclub.findById(booking.academy_id).session(session);
    if (!academy) {
      throw new Error("Academy not found");
    }

    // 🔍 Get vendor_mou reference (no wallet update)
    const vendorMou = await VendorMou.findById(academy.vendor_id).session(session);
    if (!vendorMou) {
      throw new Error("VendorMou not found");
    }

    // ✅ Save VendorTransaction (only log, not wallet update)
    const vendorTransaction = new vendorTransactions({
      academy_id: academy._id,
      branch_id: academy.branch_id,
      vendor_mou_id: vendorMou._id,
      category_id: academy.category_id,
      subcategory_id: academy.subcategory_id,
      location: booking.locality,
      booking_id: booking._id,
      amount: 100,
      type: "credit",
      description: "Booking OTP verified reward",
    });
    await vendorTransaction.save({ session });

    // ✅ Commit transaction
    await session.commitTransaction();
    session.endSession();

    return res.status(201).json({
      statusCode: 201,
      message:
        "OTP verified successfully — revenue (70rs) saved in booking & vendor transaction logged (+75rs)",
      data: {
        booking_id: booking.booking_id,
        revenue: booking.revenue,
        vendorTransaction,
      },
    });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    console.error("OTP verification transaction error:", error);

    return res
      .status(500)
      .json({ statusCode: 500, message: "Something went wrong while verifying OTP" });
  }
};

export const createSlot = async (req, res) => {
  try {
    const { vendor_id, subcategory_id, academy_id, start_time, end_time, start_date, end_date } = req.body;

    // Validate required fields
    if (!vendor_id) {
      return res.status(404).json({ statusCode: 404, message: 'vendor_id is required.' });
    }
    if (!start_time) {
      return res.status(404).json({ statusCode: 404, message: 'start_time is required.' });
    }
    if (!end_time) {
      return res.status(404).json({ statusCode: 404, message: 'end_time is required.' });
    }
    if (!start_date) {
      return res.status(404).json({ statusCode: 404, message: 'start_date is required.' });
    }
    if (!end_date) {
      return res.status(404).json({ statusCode: 404, message: 'end_date is required.' });
    }

    // Convert start_date and end_date to moment objects (parse date format 'DD-MM-YYYY')
    const startDate = moment(start_date, 'DD-MM-YYYY');
    const endDate = moment(end_date, 'DD-MM-YYYY');

    // Check if the start_date is after the end_date
    if (startDate.isAfter(endDate)) {
      return res.status(404).json({ statusCode: 404, message: 'start_date cannot be after end_date.' });
    }

    // Fetch all existing slots in the date range for this vendor and time
    const existingSlots = await Slot.find({
      vendor_id,
      subcategory_id,
      academy_id,
      start_time,
      end_time,
      date: { $gte: start_date, $lte: end_date }
    }).lean(); // Use .lean() to get plain JavaScript objects instead of Mongoose documents

    // Create a set of existing slot dates for quick lookup
    const existingSlotDates = new Set(existingSlots.map(slot => slot.date));

    // Array to store new bookings
    const newBookings = [];

    // Loop through all dates from start_date to end_date
    let currentDate = startDate.clone();
    while (currentDate.isSameOrBefore(endDate, 'day')) {
      const slotDate = currentDate.format('DD-MM-YYYY');  // Format as dd-mm-yyyy

      // Skip if the slot already exists for this date
      if (!existingSlotDates.has(slotDate)) {
        newBookings.push({
          vendor_id,
          subcategory_id,
          academy_id,
          start_time,
          end_time,
          date: slotDate // Save the date in dd-mm-yyyy format
        });
      }

      // Move to the next date
      currentDate.add(1, 'day');
    }

    // Check if no new slots were created
    if (newBookings.length === 0) {
      return res.status(401).json({
        statusCode: 401,
        message: 'No new slots created. All slots already exist for the specified date range and time.'
      });
    }

    // Insert new bookings in bulk
    await Slot.insertMany(newBookings);

    return res.status(201).json({
      statusCode: 201,
      message: `${newBookings.length} slot(s) inserted successfully for the date range.`,
      slotsCreated: newBookings.length
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({ statusCode: 500, message: 'Server error while inserting slot times' });
  }
};


export const createSlotNew = async (req, res) => {
  try {
    const {
      vendor_id,
      branch_id,
      subcategory_id,
      academy_id,
      start_time,
      end_time,
      start_date,
      end_date
    } = req.body;

    // Validate required fields
    if (!vendor_id) return res.status(404).json({ statusCode: 404, message: 'vendor_id is required.' });
    if (!branch_id) return res.status(404).json({ statusCode: 404, message: 'branch_id is required.' });
    if (!start_time) return res.status(404).json({ statusCode: 404, message: 'start_time is required.' });
    if (!end_time) return res.status(404).json({ statusCode: 404, message: 'end_time is required.' });
    if (!start_date) return res.status(404).json({ statusCode: 404, message: 'start_date is required.' });
    if (!end_date) return res.status(404).json({ statusCode: 404, message: 'end_date is required.' });

    let selected_days = req.body.selected_days;
    if (!selected_days) return res.status(400).json({ statusCode: 400, message: "Selected days is required" });
    if (typeof selected_days === "string") selected_days = JSON.parse(selected_days);

    // Fetch branch details
    const branch = await branchModel.findById(branch_id).lean();
    if (!branch) return res.status(404).json({ statusCode: 404, message: 'Branch not found.' });

    // ✨ New check: if branch is indefinitely closed
    if (branch.closure_type === 'indefinite') {
      return res.status(400).json({ statusCode: 400, message: 'Cannot create slots: Branch is indefinitely closed.' });
    }

    // Helper: convert "HH:MM AM/PM" → minutes
    const timeToMinutes = (timeStr) => {
      const [time, period] = timeStr.split(' ');
      const [hours, minutes] = time.split(':').map(Number);
      let totalMinutes = hours * 60 + minutes;
      if (period === 'PM' && hours !== 12) totalMinutes += 12 * 60;
      else if (period === 'AM' && hours === 12) totalMinutes = minutes;
      return totalMinutes;
    };

    const branchOpenTime = timeToMinutes(branch.open_time);
    const branchCloseTime = timeToMinutes(branch.close_time);
    const slotStartTime = timeToMinutes(start_time);
    const slotEndTime = timeToMinutes(end_time);

    if (slotEndTime - slotStartTime < 30) return res.status(400).json({ statusCode: 400, message: 'Slot duration must be at least 30 minutes.' });
    if (slotStartTime < branchOpenTime || slotStartTime >= branchCloseTime)
      return res.status(400).json({ statusCode: 400, message: `start_time must be between branch operating hours (${branch.open_time} - ${branch.close_time}).` });
    if (slotEndTime <= slotStartTime || slotEndTime > branchCloseTime)
      return res.status(400).json({ statusCode: 400, message: `end_time must be after start_time and within branch operating hours (${branch.open_time} - ${branch.close_time}).` });

    const validSelectedDays = selected_days.filter(day => branch.available_days?.includes(day.toUpperCase()));
    if (validSelectedDays.length === 0) return res.status(400).json({ statusCode: 400, message: 'None of the selected days are available for this branch.' });

    // Dates check
    const startDate = moment(start_date, 'DD-MM-YYYY');
    const endDate = moment(end_date, 'DD-MM-YYYY');
    if (startDate.isAfter(endDate)) return res.status(400).json({ statusCode: 400, message: 'start_date cannot be after end_date.' });

    const now = moment();
    const slotStartDateTime = moment(`${start_date} ${start_time}`, 'DD-MM-YYYY hh:mm A');
    const slotEndDateTime = moment(`${end_date} ${end_time}`, 'DD-MM-YYYY hh:mm A');
    if (slotEndDateTime.isBefore(now)) return res.status(400).json({ statusCode: 400, message: ' createCannot a slot in the past.' });
    if (slotStartDateTime.isBefore(now)) return res.status(400).json({ statusCode: 400, message: 'Slot start time cannot be in the past.' });

    // Collect all dates in range
    const datesToCheck = [];
    let currentDate = startDate.clone();
    while (currentDate.isSameOrBefore(endDate, 'day')) {
      const dateStr = currentDate.format('DD-MM-YYYY');

      // ✨ New check: skip branch closure dates
      if (branch.closure_type && branch.closure_start_date) {
        const closureStart = moment(branch.closure_start_date, 'DD-MM-YYYY');
        const closureEnd = branch.closure_end_date ? moment(branch.closure_end_date, 'DD-MM-YYYY') : closureStart;
        if (currentDate.isSameOrAfter(closureStart, 'day') && currentDate.isSameOrBefore(closureEnd, 'day')) {
          currentDate.add(1, 'day');
          continue; // Skip this date
        }
      }

      datesToCheck.push(dateStr);
      currentDate.add(1, 'day');
    }

    // Check if all requested dates fall within branch closure
    if (datesToCheck.length === 0) {
      return res.status(400).json({
        statusCode: 400,
        // message: 'Cannot create slots: All selected dates fall within branch closure dates.',
        message: 'Branch is deactivated now, so slot cannot be created.',
        closure_start_date: branch.closure_start_date,
        closure_end_date: branch.closure_end_date
      });
    }


    const existingSlots = await Slot.find({
      vendor_id,
      branch_id,
      subcategory_id,
      academy_id,
      date: { $in: datesToCheck }
    }).lean();

    const isOverlap = (s1, e1, s2, e2) => (s1 < e2 && s2 < e1);

    const blockingSlotKeys = new Set();
    existingSlots.forEach(slot => {
      if (slot.slot_status === "1" || slot.slot_status === "2") {
        const existingStart = timeToMinutes(slot.start_time);
        const existingEnd = timeToMinutes(slot.end_time);
        if (isOverlap(slotStartTime, slotEndTime, existingStart, existingEnd)) {
          blockingSlotKeys.add(`${slot.date}_${branch_id.toString()}`);
        }
      }
    });

    const newBookings = [];
    currentDate = startDate.clone();
    while (currentDate.isSameOrBefore(endDate, 'day')) {
      const dayOfWeek = currentDate.format('ddd').toUpperCase();
      const slotDate = currentDate.format('DD-MM-YYYY');

      // Skip closure dates
      if (branch.closure_type && branch.closure_start_date) {
        const closureStart = moment(branch.closure_start_date, 'DD-MM-YYYY');
        const closureEnd = branch.closure_end_date ? moment(branch.closure_end_date, 'DD-MM-YYYY') : closureStart;
        if (currentDate.isSameOrAfter(closureStart, 'day') && currentDate.isSameOrBefore(closureEnd, 'day')) {
          currentDate.add(1, 'day');
          continue;
        }
      }

      if (validSelectedDays.includes(dayOfWeek)) {
        const slotKey = `${slotDate}_${branch_id.toString()}`;
        if (!blockingSlotKeys.has(slotKey)) {
          newBookings.push({
            vendor_id,
            branch_id,
            subcategory_id,
            academy_id,
            start_time,
            end_time,
            date: slotDate
          });
        }
      }
      currentDate.add(1, 'day');
    }

    if (newBookings.length === 0) return res.status(409).json({ statusCode: 409, error: 'No new slots created. Either slots already exist or overlap with existing ones.', selected_days: validSelectedDays });

    await Slot.insertMany(newBookings);

    return res.status(201).json({
      statusCode: 201,
      message: `Successfully created ${newBookings.length} slots for selected days.`,
      created_slots: newBookings.length,
      selected_days: validSelectedDays
    });

  } catch (error) {
    console.error('Error in createSlotNew:', error);
    return res.status(500).json({ statusCode: 500, message: 'Server error while creating slots', error: error.message });
  }
};



export const getAvailableDates = async (req, res) => {
  try {
    const { vendor_id, subcategory_id, academy_id, student_id } = req.body;

    if (!vendor_id || !subcategory_id || !academy_id || !student_id) {
      return res.status(404).json({
        statusCode: 404,
        message:
          "vendor_id, subcategory_id, academy_id, and student_id are required.",
      });
    }

    // ✅ Step 1: Get academy details to find branch_id
    const academy = await clubModel.findById(academy_id).select("branch_id");
    if (!academy) {
      return res.status(404).json({
        statusCode: 404,
        message: "Academy not found",
      });
    }

    const matchQuery = {
      vendor_id: new mongoose.Types.ObjectId(vendor_id),
      subcategory_id: new mongoose.Types.ObjectId(subcategory_id),
      academy_id: new mongoose.Types.ObjectId(academy_id),
      branch_id: academy.branch_id,
      slot_status: { $in: ["1", "2"] },
    };

    const [availableDates, subcategory] = await Promise.all([
      Slot.aggregate([
        { $match: matchQuery },
        {
          $group: {
            _id: "$date",
            slots: {
              $push: {
                _id: "$_id",
                start_time: "$start_time",
                end_time: "$end_time",
                slot_status: "$slot_status",
              },
            },
          },
        },
        {
          $project: {
            _id: 0,
            date: "$_id",
            slots: {
              $map: {
                input: "$slots",
                as: "slot",
                in: {
                  slot_id: "$$slot._id",
                  slot: {
                    $concat: ["$$slot.start_time", " - ", "$$slot.end_time"],
                  },
                  slot_status: "$$slot.slot_status",
                },
              },
            },
          },
        },
        { $sort: { date: 1 } },
      ]),
      Category.findById(subcategory_id).select("banner_image"),
    ]);

    if (!availableDates.length) {
      return res.status(404).json({
        statusCode: 404,
        message:
          "No available dates found for the given vendor, category, and academy.",
      });
    }

    const now = moment();
    const todayStr = now.format("DD-MM-YYYY");

    // ✅ Step 2: Filter slots (today -> remove past slots) & add per-slot no_of_hours
    const filteredDates = availableDates
      .map((d) => {
        const updatedSlots = d.slots
          .filter((slot) => {
            if (d.date === todayStr) {
              const slotEnd = moment(slot.slot.split(" - ")[1], "hh:mm A");
              return slotEnd.isAfter(now); // only future slots for today
            }
            return true; // future dates keep all slots
          })
          .map((slot) => {
            const [start, end] = slot.slot.split(" - ");
            const startTime = moment(start, "hh:mm A");
            const endTime = moment(end, "hh:mm A");
            const durationMinutes = moment
              .duration(endTime.diff(startTime))
              .asMinutes();
            return {
              ...slot,
              no_of_hours: (durationMinutes / 60).toFixed(2),
            };
          });

        return { ...d, slots: updatedSlots };
      })
      .filter((d) => d.slots.length > 0);

    // ✅ Step 3: no_of_days static 1
    const noOfDays = 1;

    // ✅ Step 4: Get student credit points
    const studentCredits = await CreditPoints.findOne({ studentId: student_id });
    const credit_points = studentCredits?.creditPoints || 0;

    return res.status(200).json({
      statusCode: 201,
      message: "Available dates with time ranges fetched successfully.",
      banner_images: subcategory?.banner_image || [],
      no_of_days: noOfDays,
      credit_points,
      data: filteredDates,
    });
  } catch (error) {
    console.error("Error fetching available dates:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Server error while fetching available dates.",
      error: error.message,
    });
  }
};




export const deleteSlots = async (req, res) => {
  try {
    const { vendor_id, subcategory_id, academy_id, start_date, end_date, slot_time } = req.body;

    // ✅ Validations
    if (!vendor_id) return res.status(404).json({ statusCode: 404, message: "vendor_id is required." });
    if (!academy_id) return res.status(404).json({ statusCode: 404, message: "academy_id is required." });
    if (!subcategory_id) return res.status(404).json({ statusCode: 404, message: "subcategory_id is required." });
    if (!Array.isArray(slot_time) || slot_time.length === 0) {
      return res.status(404).json({ statusCode: 404, message: "slot_time array is required." });
    }
    if (!start_date) return res.status(404).json({ statusCode: 404, message: "start_date is required." });
    if (!end_date) return res.status(404).json({ statusCode: 404, message: "end_date is required." });

    // ✅ Convert dates
    const startDate = moment(start_date, "DD-MM-YYYY");
    const endDate = moment(end_date, "DD-MM-YYYY");

    if (startDate.isAfter(endDate)) {
      return res.status(404).json({ statusCode: 404, message: "start_date cannot be after end_date." });
    }

    // ✅ Split slot_time into start_time & end_time
    const slotConditions = slot_time.map(timeStr => {
      const [start_time, end_time] = timeStr.split(" - ").map(t => t.trim());
      return { start_time, end_time };
    });

    // ✅ Prepare date list
    const dateList = [];
    let currentDate = startDate.clone();
    while (currentDate.isSameOrBefore(endDate, "day")) {
      dateList.push(currentDate.format("DD-MM-YYYY"));
      currentDate.add(1, "day");
    }

    // ✅ Delete matching slots
    const deleteResult = await Slot.deleteMany({
      vendor_id,
      subcategory_id,
      academy_id,
      date: { $in: dateList },
      $or: slotConditions
    });

    return res.status(200).json({
      statusCode: 200,
      message: `${deleteResult.deletedCount} slot(s) deleted successfully.`,
    });

  } catch (error) {
    console.error("Error in deleteSlots:", error);
    return res.status(500).json({ statusCode: 500, message: "Server error while deleting slots" });
  }
};



export const getAvailableSlots = async (req, res) => {
  try {
    const { vendor_id, subcategory_id, academy_id, date } = req.body;

    if (!vendor_id || !subcategory_id || !date || !academy_id) {
      return res.status(404).json({
        statusCode: 404,
        message: 'vendor_id, subcategory_id, academy_id, and date are required.'
      });
    }

    const matchQuery = {
      vendor_id: new mongoose.Types.ObjectId(vendor_id),
      subcategory_id: new mongoose.Types.ObjectId(subcategory_id),
      academy_id: new mongoose.Types.ObjectId(academy_id),
      date: date
    };

    const availableDateSlots = await Slot.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: "$date",
          slots: {
            $push: {
              _id: "$_id",
              start_time: "$start_time",
              end_time: "$end_time",
              slot_status: "$slot_status"
            }
          }
        }
      },
      {
        $project: {
          _id: 0,
          date: "$_id",
          slots: {
            $map: {
              input: "$slots",
              as: "slot",
              in: {
                slot_id: "$$slot._id",
                slot: {
                  $concat: ["$$slot.start_time", " - ", "$$slot.end_time"]
                },
                slot_status: "$$slot.slot_status"
              }
            }
          }
        }
      }
    ]);

    return res.status(200).json({
      statusCode: 201,
      message: 'Available slots fetched successfully.',
      data: availableDateSlots.length > 0
        ? availableDateSlots[0]
        : { date, slots: [] }
    });

  } catch (err) {
    console.error('Error in getAvailableSlots:', err);
    return res.status(500).json({
      statusCode: 500,
      message: 'Server error while fetching slots.',
      error: err.message
    });
  }
};





export const updateSlotById = async (req, res) => {
  try {
    const { slot_id, start_time, end_time, slot_status } = req.body;

    if (!slot_id) {
      return res.status(404).json({ statusCode: 404, message: "Slot ID is required." });
    }

    // Find the existing slot first
    const existingSlot = await Slot.findById(slot_id);
    if (!existingSlot) {
      return res.status(404).json({ statusCode: 404, message: "Slot not found." });
    }

    // Convert slot_id to ObjectId
    let slotObjectId;
    try {
      slotObjectId = new mongoose.Types.ObjectId(slot_id);
    } catch (error) {
      return res.status(400).json({ statusCode: 400, message: "Invalid slot ID format." });
    }

    // 1️⃣ Block if active bookings exist
    const existingBooking = await Booking.findOne({
      slotId: slotObjectId,
      booking_status: { $in: [0, 1] }, // Active bookings
    });

    console.log("Existing Booking Check:", existingBooking);
    if (existingBooking) {
      return res.status(400).json({
        statusCode: 400,
        message: "Cannot update this slot. It has active bookings that need to be rescheduled or cancelled first.",
      });
    }

    // 2️⃣ Block if slot status is 2 or 3
    if ([2, 3].includes(existingSlot.slot_status)) {
      return res.status(400).json({
        statusCode: 400,
        message: `Cannot update this slot. Slot is not available for editing (current status: ${existingSlot.slot_status}).`,
      });
    }

    // Check if slot is in the future
    const slotDate = moment(existingSlot.date, "DD-MM-YYYY");
    const today = moment().startOf("day");
    if (slotDate.isBefore(today)) {
      return res.status(400).json({
        statusCode: 400,
        message: "Cannot update past slots. Only future slots can be updated.",
      });
    }

    // Check for today's slot
    if (slotDate.isSame(today, "day")) {
      const currentTime = moment();
      const slotStartTime = moment(existingSlot.start_time, ["h:mm A", "HH:mm"]);
      const todaySlotDateTime = moment().set({
        hour: slotStartTime.hour(),
        minute: slotStartTime.minute(),
        second: 0,
        millisecond: 0,
      });

      if (currentTime.isAfter(todaySlotDateTime)) {
        return res.status(400).json({
          statusCode: 400,
          message: "Cannot update slot. The slot time has already passed.",
        });
      }
    }

    // 3️⃣ Validate new start_time / end_time if provided
    let newStartTime = start_time || existingSlot.start_time;
    let newEndTime = end_time || existingSlot.end_time;

    if (start_time || end_time) {
      try {
        const startMoment = moment(newStartTime, ["h:mm A", "HH:mm"]);
        const endMoment = moment(newEndTime, ["h:mm A", "HH:mm"]);

        if (!startMoment.isValid() || !endMoment.isValid()) {
          return res.status(400).json({
            statusCode: 400,
            message: "Invalid time format. Use '10:00 AM' or '14:00'.",
          });
        }

        if (startMoment.isSameOrAfter(endMoment)) {
          return res.status(400).json({
            statusCode: 400,
            message: "Start time must be before end time.",
          });
        }

        const durationMinutes = endMoment.diff(startMoment, "minutes");
        if (durationMinutes < 30) {
          return res.status(400).json({
            statusCode: 400,
            message: "Slot duration must be at least 30 minutes.",
          });
        }
      } catch (error) {
        return res.status(400).json({
          statusCode: 400,
          message: "Invalid time format. Use '10:00 AM' or '14:00'.",
        });
      }

      // Check for overlapping slots
      const conflictingSlots = await Slot.find({
        _id: { $ne: slot_id },
        vendor_id: existingSlot.vendor_id,
        academy_id: existingSlot.academy_id,
        branch_id: existingSlot.branch_id,
        date: existingSlot.date,
        slot_status: { $in: ["1", "2"] },
      });

      const timesOverlap = (start1, end1, start2, end2) => {
        const to24 = (time) => moment(time, ["h:mm A", "HH:mm"]).format("HH:mm");
        const s1 = to24(start1), e1 = to24(end1);
        const s2 = to24(start2), e2 = to24(end2);
        return s1 < e2 && e1 > s2;
      };

      for (const slot of conflictingSlots) {
        if (timesOverlap(newStartTime, newEndTime, slot.start_time, slot.end_time)) {
          return res.status(400).json({
            statusCode: 400,
            message: `Time conflict detected. Slot overlaps with existing slot: ${slot.start_time} - ${slot.end_time}`,
          });
        }
      }
    }

    // Prepare update
    const updateFields = { updated_at: new Date() };
    if (start_time) updateFields.start_time = start_time;
    if (end_time) updateFields.end_time = end_time;
    if (slot_status) updateFields.slot_status = slot_status;

    const updatedSlot = await Slot.findByIdAndUpdate(slot_id, { $set: updateFields }, { new: true });

    return res.status(201).json({
      statusCode: 201,
      message: "Slot updated successfully.",
      data: updatedSlot,
    });
  } catch (error) {
    console.error("Error updating slot:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Server error while updating slot.",
      error: error.message,
    });
  }
};


export const getBookingsforuser = async (req, res) => {
  try {
    const { user_id, search, page, limit } = req.body;
    const filter = {};
    if (user_id) filter.user_id = user_id;

    const totalCount = await Booking.countDocuments(filter);

    const bookings = await Booking.find(filter)
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .sort({ _id: -1 });

    if (bookings.length === 0) {
      return res.status(404).json({ statusCode: 404, message: "No bookings found" });
    }

    // Extract IDs
    const userIds = [...new Set(bookings.map(b => b.user_id))];
    const vendorIds = [...new Set(bookings.map(b => b.vendor_id))];
    const subcategoryIds = [...new Set(bookings.map(b => b.subcategory_id))];
    const localityIds = [...new Set(bookings.map(b => b.locality))];

    // Students
    const students = await Student.find(
      { _id: { $in: userIds } },
      { _id: 1, student_name: 1 }
    );
    const userMap = students.reduce((acc, s) => {
      acc[s._id.toString()] = s.student_name || "Unknown";
      return acc;
    }, {});

    // Vendors
    const vendors = await VendorMou.find(
      { _id: { $in: vendorIds } },
      { _id: 1, academic_name: 1 }
    );
    const vendorMap = vendors.reduce((acc, v) => {
      acc[v._id.toString()] = v.academic_name || "Unknown";
      return acc;
    }, {});

    // Categories
    const categories = await Category.find(
      { _id: { $in: subcategoryIds } },
      { _id: 1, category_id: 1, subcategory_name: 1 }
    );

    const mainCategoryIds = [...new Set(categories.map(c => c.category_id?.toString()).filter(Boolean))];

    const mainCategories = await mainCategory.find(
      { _id: { $in: mainCategoryIds } },
      { _id: 1, category_name: 1 }
    );

    const mainCategoryMap = mainCategories.reduce((acc, cat) => {
      acc[cat._id.toString()] = cat.category_name || "Unknown";
      return acc;
    }, {});

    const categoryMap = categories.reduce((acc, subcat) => {
      const categoryId = subcat.category_id?.toString();
      acc[subcat._id.toString()] = {
        category_id: categoryId || null,
        category_name: mainCategoryMap[categoryId] || "Unknown",
        subcategory_name: subcat.subcategory_name || "Unknown",
      };
      return acc;
    }, {});

    // Localities
    const localities = await localityModel.find(
      { _id: { $in: localityIds } },
      { _id: 1, locality_name: 1, city_id: 1 }
    );
    const localityMap = {};
    const cityIds = [];

    localities.forEach(loc => {
      localityMap[loc._id.toString()] = {
        locality_name: loc.locality_name || "Unknown",
        city_id: loc.city_id?.toString() || null
      };
      if (loc.city_id) {
        cityIds.push(loc.city_id.toString());
      }
    });

    // Cities (IMPORTANT FIX HERE)
    const cities = await cityModel.find(
      { _id: { $in: cityIds } },
      { _id: 1, name: 1 } // your city name field is 'name'
    );

    const cityMap = cities.reduce((acc, city) => {
      acc[city._id.toString()] = city.name || "Coimbatore";
      return acc;
    }, {});

    // Final Bookings Mapping
    const formattedBookings = bookings.map((booking) => {
      const {
        _id, user_id, vendor_id, subcategory_id, locality, otp_verified, otp, ...rest
      } = booking._doc;

      let category = {
        category_id: null,
        category_name: "Unknown",
        subcategory_name: "Unknown",
      };

      if (subcategory_id && categoryMap[subcategory_id.toString()]) {
        category = categoryMap[subcategory_id.toString()];
      }

      const locData = localityMap[locality?.toString()] || {};
      const cityName = locData.city_id ? cityMap[locData.city_id] || "Coimbatore" : "Coimbatore";

      return {
        _id,
        student_name: userMap[user_id.toString()] || "Unknown",
        academy_name: vendorMap[vendor_id?.toString()] || "Unknown",
        category_id: category.category_id,
        category_name: category.category_name,
        subcategory_name: category.subcategory_name,
        locality_name: locData.locality_name || "Unknown",
        city_name: cityName,
        method: "UPI Payment",
        vendor_id,
        subcategory_id,
        locality,
        otp_verified,
        ...rest,
      };
    });

    // Apply search filter
    let finalBookings = formattedBookings;
    if (search) {
      const searchLower = search.toLowerCase();
      finalBookings = formattedBookings.filter((booking) =>
        booking.academy_name.toLowerCase().includes(searchLower) ||
        booking.locality_name.toLowerCase().includes(searchLower) ||
        booking.category_name.toLowerCase().includes(searchLower) ||
        booking.city_name.toLowerCase().includes(searchLower)
      );
    }

    res.status(200).json({
      statusCode: 201,
      page: parseInt(page),
      limit: parseInt(limit),
      totalRecords: totalCount,
      totalPages: Math.ceil(totalCount / limit),
      finalBookings,
    });

  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ statusCode: 500, message: "Server error", error: error.message });
  }
};

export const getBookingsForLoggedInUser = async (req, res) => {
  try {
    const { search, page = 1, limit = 10 } = req.body;

    const filter = {}; // superadmin → no filter

    // Total count
    const totalBookings = await Booking.countDocuments(filter);

    // Paginated bookings
    const bookings = await Booking.find(filter)
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .sort({ _id: -1 });

    if (bookings.length === 0) {
      return res.status(200).json({
        status: "success",
        statusCode: 200,
        totalBookings,
        totalPages: 0,
        currentPage: parseInt(page),
        pageSize: 0,
        message: "No bookings found",
        data: [],
      });
    }

    // Collect IDs
    const userIds = [...new Set(bookings.map((b) => b.user_id))];
    const vendorIds = [...new Set(bookings.map((b) => b.vendor_id))];
    const academyIds = [...new Set(bookings.map((b) => b.academy_id))];
    const subcategoryIds = [...new Set(bookings.map((b) => b.subcategory_id))];
    const localityIds = [...new Set(bookings.map((b) => b.locality))];

    // Users (students)
    const users = await Student.find(
      { _id: { $in: userIds } },
      { _id: 1, student_name: 1 }
    );
    const userMap = users.reduce((acc, u) => {
      acc[u._id.toString()] = u.student_name || "Unknown";
      return acc;
    }, {});

    // Vendors
    const vendors = await Vendor.find(
      { _id: { $in: vendorIds } },
      { _id: 1, academy_name: 1 }
    );
    const vendorMap = vendors.reduce((acc, v) => {
      acc[v._id.toString()] = v.academy_name || "Unknown";
      return acc;
    }, {});

    // Academies
    const academies = await Vendorclub.find(
      { _id: { $in: academyIds } },
      { _id: 1, description: 1 }
    );
    const academyMap = academies.reduce((acc, academy) => {
      acc[academy._id.toString()] = academy.description || "Unknown Academy";
      return acc;
    }, {});

    // Subcategories & Categories
    const categories = await Category.find(
      { _id: { $in: subcategoryIds } },
      { _id: 1, category_id: 1, subcategory_name: 1 }
    );

    const mainCategoryIds = [
      ...new Set(categories.map((c) => c.category_id?.toString()).filter(Boolean)),
    ];

    const mainCategories = await mainCategory.find(
      { _id: { $in: mainCategoryIds } },
      { _id: 1, category_name: 1 }
    );

    const mainCategoryMap = mainCategories.reduce((acc, cat) => {
      acc[cat._id.toString()] = cat.category_name || "Unknown";
      return acc;
    }, {});

    const categoryMap = categories.reduce((acc, subcat) => {
      const categoryId = subcat.category_id?.toString();
      acc[subcat._id.toString()] = {
        category_id: categoryId || null,
        category_name: mainCategoryMap[categoryId] || "Unknown",
        subcategory_name: subcat.subcategory_name || "Unknown",
      };
      return acc;
    }, {});

    // Localities + Cities
    const localities = await localityModel.find(
      { _id: { $in: localityIds } },
      { _id: 1, locality_name: 1, city_id: 1 }
    );

    const cityIds = [
      ...new Set(localities.map((loc) => loc.city_id?.toString()).filter(Boolean)),
    ];

    const cities = await cityModel.find(
      { _id: { $in: cityIds } },
      { _id: 1, name: 1 }
    );

    const cityMap = cities.reduce((acc, city) => {
      acc[city._id.toString()] = city.name || "Unknown";
      return acc;
    }, {});

    const localityMap = localities.reduce((acc, loc) => {
      acc[loc._id.toString()] = {
        locality_name: loc.locality_name || "Unknown",
        city_name: loc.city_id
          ? cityMap[loc.city_id.toString()] || "Unknown"
          : "Unknown",
      };
      return acc;
    }, {});

    // Format bookings
    let formattedBookings = bookings.map((booking) => {
      const {
        _id,
        vendor_id,
        academy_id,
        subcategory_id,
        locality,
        user_id,
        ...rest
      } = booking._doc;

      const category =
        subcategory_id && categoryMap[subcategory_id.toString()]
          ? categoryMap[subcategory_id.toString()]
          : {
            category_id: null,
            category_name: "Unknown",
            subcategory_name: "Unknown",
          };

      const locData = localityMap[locality?.toString()] || {
        locality_name: "Unknown",
        city_name: "Unknown",
      };

      return {
        _id, // Booking ID
        student_name: userMap[user_id?.toString()] || "Unknown",
        vendor_name: vendorMap[vendor_id?.toString()] || "Unknown",
        academy_name: academyMap[academy_id?.toString()] || "Unknown Academy",
        category_id: category.category_id,
        category_name: category.category_name,
        subcategory_name: category.subcategory_name,
        locality_name: locData.locality_name,
        city_name: locData.city_name,
        ...rest, // includes fields like date, slot, status
      };
    });

    // ✅ Search filter (Booking Id, Date, Slot, Academy Name, Location, Status)
    if (search) {

      const searchLower = search.toLowerCase();
      formattedBookings = formattedBookings.filter((booking) => {
        return (
          // Booking Id
          booking.booking_id?.toLowerCase().includes(searchLower) ||

          // Date (replace with actual field if different)
          (booking.booking_date &&
            booking.booking_date.toLowerCase().includes(searchLower)) ||

          // Slot (replace with actual slot field)
          (booking.slot_time &&
            booking.slot_time.toLowerCase().includes(searchLower)) ||

          // Academy Name
          (booking.academy_name &&
            booking.academy_name.toLowerCase().includes(searchLower)) ||

          // Location (locality + city)
          (booking.locality_name &&
            booking.locality_name.toLowerCase().includes(searchLower)) ||
          (booking.city_name &&
            booking.city_name.toLowerCase().includes(searchLower)) ||

          // Status
          (booking.status &&
            booking.status.toString().toLowerCase().includes(searchLower))
        );
      });
    }

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Bookings retrieved successfully",
      data: formattedBookings,
      pagination: {
        totalBookings: totalBookings,
        currentPage: page,
        totalPages: Math.ceil(totalBookings / limit),
        recordsPerPage: limit,
        hasNextPage: page * limit < totalBookings,
        hasPreviousPage: page > 1,
        ...(search && { searchQuery: search }),
      },
    });
  } catch (error) {
    console.error("Error in getAllBookings:", error);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error",
      error: error.message,
    });
  }
};


export const getBookingsforStudent = async (req, res) => {
  try {
    const { user_id, search, page, limit } = req.body;

    const student = await Student.findOne({ cognito_sub: req.user?.sub });
    const langCode = student?.langCode || "en";

    const filter = {};
    if (user_id) filter.user_id = user_id;

    const totalCount = await Booking.countDocuments(filter);

    const bookings = await Booking.find(filter)
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .sort({ _id: -1 });

    if (bookings.length === 0) {
      return res.status(404).json({
        statusCode: 404,
        message: "No bookings found"
      });
    }

    // Collect related IDs
    const userIds = [...new Set(bookings.map(b => b.user_id))];
    const vendorIds = [...new Set(bookings.map(b => b.vendor_id))];
    const subcategoryIds = [...new Set(bookings.map(b => b.subcategory_id))];
    const localityIds = [...new Set(bookings.map(b => b.locality))];

    // Fetch related data
    const students = await Student.find({ _id: { $in: userIds } }, { _id: 1, student_name: 1 });
    const vendors = await VendorMou.find({ _id: { $in: vendorIds } }, { _id: 1, academy_name: 1 });
    const categories = await Category.find({ _id: { $in: subcategoryIds } }, { _id: 1, category_id: 1, subcategory_name: 1 });
    const mainCategoryIds = [...new Set(categories.map(c => c.category_id?.toString()).filter(Boolean))];
    const mainCategories = await mainCategory.find({ _id: { $in: mainCategoryIds } }, { _id: 1, category_name: 1 });
    const localities = await localityModel.find({ _id: { $in: localityIds } }, { _id: 1, locality_name: 1, city_id: 1 });
    const cityIds = localities.map(loc => loc.city_id).filter(Boolean);
    const cities = await cityModel.find({ _id: { $in: cityIds } }, { _id: 1, name: 1 });

    // ✅ Get academy_id → branch_id mapping from Vendorclub
    const academyIds = [...new Set(bookings.map(b => b.academy_id))].filter(Boolean);
    const vendorClubs = await Vendorclub.find({ _id: { $in: academyIds } }, { _id: 1, branch_id: 1 });
    const branchIds = vendorClubs.map(vc => vc.branch_id).filter(Boolean);

    // ✅ Fetch branch details (latitude, longitude, address)
    const branches = await VendorBranch.find({ _id: { $in: branchIds } }, { _id: 1, latitude: 1, longitude: 1, address: 1 });

    // Build maps for quick lookup
    const userMap = Object.fromEntries(students.map(s => [s._id.toString(), s.student_name || "Unknown"]));
    const vendorMap = Object.fromEntries(vendors.map(v => [v._id.toString(), v.academy_name || "Unknown"]));
    const mainCategoryMap = Object.fromEntries(mainCategories.map(c => [c._id.toString(), c.category_name || "Unknown"]));

    const categoryMap = {};
    categories.forEach(subcat => {
      const categoryId = subcat.category_id?.toString();
      categoryMap[subcat._id.toString()] = {
        category_id: categoryId || null,
        category_name: mainCategoryMap[categoryId] || "Unknown",
        subcategory_name: subcat.subcategory_name || "Unknown"
      };
    });

    const cityMap = Object.fromEntries(cities.map(city => [city._id.toString(), city.name || "Coimbatore"]));
    const localityMap = {};
    localities.forEach(loc => {
      localityMap[loc._id.toString()] = {
        locality_name: loc.locality_name || "Unknown",
        city_id: loc.city_id?.toString() || null,
        city_name: cityMap[loc.city_id?.toString()] || "Coimbatore"
      };
    });

    const branchMap = {};
    branches.forEach(b => {
      branchMap[b._id.toString()] = {
        latitude: b.latitude || null,
        longitude: b.longitude || null,
        address: b.address || "Unknown"
      };
    });

    const academyBranchMap = Object.fromEntries(
      vendorClubs.map(vc => [vc._id.toString(), vc.branch_id?.toString()])
    );

    const textsToTranslate = [];
    const translationMap = [];

    const formattedBookings = bookings.map((booking, index) => {
      const {
        _id, user_id, vendor_id, subcategory_id, locality, otp_verified, otp, academy_id, ...rest
      } = booking._doc;

      const student_name = userMap[user_id?.toString()] || "Unknown";
      const academy_name = vendorMap[vendor_id?.toString()] || "Unknown";
      const category = categoryMap[subcategory_id?.toString()] || {
        category_id: null,
        category_name: "Unknown",
        subcategory_name: "Unknown"
      };
      const loc = localityMap[locality?.toString()] || {
        locality_name: "Unknown",
        city_name: "Coimbatore"
      };

      const branch_id = academyBranchMap[academy_id?.toString()];
      const branchInfo = branchMap[branch_id] || {
        latitude: null,
        longitude: null,
        address: "Unknown"
      };

      const method = "UPI Payment";

      [
        { field: "student_name", value: student_name },
        { field: "academy_name", value: academy_name },
        { field: "category_name", value: category.category_name },
        { field: "subcategory_name", value: category.subcategory_name },
        { field: "locality_name", value: loc.locality_name },
        { field: "city_name", value: loc.city_name },
        { field: "method", value: method },
        { field: "address", value: branchInfo.address }
      ].forEach(({ field, value }) => {
        translationMap.push({ index, field, original: value });
        textsToTranslate.push(value);
      });

      return {
        _id,
        vendor_id,
        subcategory_id,
        locality,
        otp_verified,
        otp, // ✅ Added OTP to response
        academy_id,
        ...rest,
        student_name,
        academy_name,
        category_id: category.category_id,
        category_name: category.category_name,
        subcategory_name: category.subcategory_name,
        locality_name: loc.locality_name,
        city_name: loc.city_name,
        method,
        latitude: branchInfo.latitude,
        longitude: branchInfo.longitude,
        address: branchInfo.address
      };
    });

    // ✅ Translation if needed
    if (textsToTranslate.length && langCode !== "en") {
      try {
        const [response] = await translationClient.translateText({
          parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
          contents: textsToTranslate,
          mimeType: "text/plain",
          sourceLanguageCode: "en",
          targetLanguageCode: langCode
        });
        const translatedTexts = response.translations.map(t => t.translatedText);
        translationMap.forEach(({ index, field }, i) => {
          formattedBookings[index][field] = translatedTexts[i];
        });
      } catch (err) {
        console.error("Translation error:", err);
      }
    }

    // ✅ Search filter
    let finalBookings = formattedBookings;
    if (search) {
      const q = search.toLowerCase();
      finalBookings = formattedBookings.filter(b =>
        b.academy_name.toLowerCase().includes(q) ||
        b.locality_name.toLowerCase().includes(q) ||
        b.category_name.toLowerCase().includes(q) ||
        b.city_name.toLowerCase().includes(q)
      );
    }

    res.status(200).json({
      statusCode: 201,
      page: parseInt(page),
      limit: parseInt(limit),
      totalRecords: totalCount,
      totalPages: Math.ceil(totalCount / limit),
      finalBookings
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ statusCode: 500, message: "Server error", error: error.message });
  }
};



// export const getBookingsforStudent = async (req, res) => {
//   try {
//     const { user_id, search, page, limit } = req.body;

//     const student = await Student.findOne({ cognito_sub: req.user?.sub });
//     const langCode = student?.langCode || "en";

//     const filter = {};
//     if (user_id) filter.user_id = user_id;

//     const totalCount = await Booking.countDocuments(filter);

//     const bookings = await Booking.find(filter)
//       .skip((page - 1) * limit)
//       .limit(parseInt(limit))
//       .sort({ _id: -1 });

//     if (bookings.length === 0) {
//       return res.status(404).json({ statusCode: 404, message: "No bookings found" });
//     }

//     const userIds = [...new Set(bookings.map(b => b.user_id))];
//     const vendorIds = [...new Set(bookings.map(b => b.vendor_id))];
//     const subcategoryIds = [...new Set(bookings.map(b => b.subcategory_id))];
//     const localityIds = [...new Set(bookings.map(b => b.locality))];

//     const students = await Student.find({ _id: { $in: userIds } }, { _id: 1, student_name: 1 });
//     const vendors = await VendorMou.find({ _id: { $in: vendorIds } }, { _id: 1, academy_name: 1 });
//     const categories = await Category.find({ _id: { $in: subcategoryIds } }, { _id: 1, category_id: 1, subcategory_name: 1 });
//     const mainCategoryIds = [...new Set(categories.map(c => c.category_id?.toString()).filter(Boolean))];
//     const mainCategories = await mainCategory.find({ _id: { $in: mainCategoryIds } }, { _id: 1, category_name: 1 });
//     const localities = await localityModel.find({ _id: { $in: localityIds } }, { _id: 1, locality_name: 1, city_id: 1 });
//     const cityIds = localities.map(loc => loc.city_id).filter(Boolean);
//     const cities = await cityModel.find({ _id: { $in: cityIds } }, { _id: 1, name: 1 });

//     const userMap = Object.fromEntries(students.map(s => [s._id.toString(), s.student_name || "Unknown"]));
//     const vendorMap = Object.fromEntries(vendors.map(v => [v._id.toString(), v.academy_name || "Unknown"]));
//     const mainCategoryMap = Object.fromEntries(mainCategories.map(c => [c._id.toString(), c.category_name || "Unknown"]));
//     const categoryMap = {};
//     categories.forEach(subcat => {
//       const categoryId = subcat.category_id?.toString();
//       categoryMap[subcat._id.toString()] = {
//         category_id: categoryId || null,
//         category_name: mainCategoryMap[categoryId] || "Unknown",
//         subcategory_name: subcat.subcategory_name || "Unknown"
//       };
//     });

//     const localityMap = {};
//     const cityMap = Object.fromEntries(cities.map(city => [city._id.toString(), city.name || "Coimbatore"]));
//     localities.forEach(loc => {
//       localityMap[loc._id.toString()] = {
//         locality_name: loc.locality_name || "Unknown",
//         city_id: loc.city_id?.toString() || null,
//         city_name: cityMap[loc.city_id?.toString()] || "Coimbatore"
//       };
//     });

//     const textsToTranslate = [];
//     const translationMap = [];

//     const formattedBookings = bookings.map((booking, index) => {
//       const {
//         _id, user_id, vendor_id, subcategory_id, locality, otp_verified, otp, ...rest
//       } = booking._doc;

//       const student_name = userMap[user_id?.toString()] || "Unknown";
//       const academy_name = vendorMap[vendor_id?.toString()] || "Unknown";
//       const category = categoryMap[subcategory_id?.toString()] || {
//         category_id: null,
//         category_name: "Unknown",
//         subcategory_name: "Unknown"
//       };
//       const loc = localityMap[locality?.toString()] || {
//         locality_name: "Unknown",
//         city_name: "Coimbatore"
//       };
//       const method = "UPI Payment";

//       [
//         { field: "student_name", value: student_name },
//         { field: "academy_name", value: academy_name },
//         { field: "category_name", value: category.category_name },
//         { field: "subcategory_name", value: category.subcategory_name },
//         { field: "locality_name", value: loc.locality_name },
//         { field: "city_name", value: loc.city_name },
//         { field: "method", value: method }
//       ].forEach(({ field, value }) => {
//         translationMap.push({ index, field, original: value });
//         textsToTranslate.push(value);
//       });

//       return {
//         _id,
//         vendor_id,
//         subcategory_id,
//         locality,
//         otp_verified,
//         ...rest,
//         student_name,
//         student_name_original: student_name,
//         academy_name,
//         academy_name_original: academy_name,
//         category_id: category.category_id,
//         category_name: category.category_name,
//         category_name_original: category.category_name,
//         subcategory_name: category.subcategory_name,
//         subcategory_name_original: category.subcategory_name,
//         locality_name: loc.locality_name,
//         locality_name_original: loc.locality_name,
//         city_name: loc.city_name,
//         city_name_original: loc.city_name,
//         method,
//         method_original: method
//       };
//     });

//     if (textsToTranslate.length && langCode !== "en") {
//       try {
//         const [response] = await translationClient.translateText({
//           parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
//           contents: textsToTranslate,
//           mimeType: "text/plain",
//           sourceLanguageCode: "en",
//           targetLanguageCode: langCode
//         });
//         const translatedTexts = response.translations.map(t => t.translatedText);

//         translationMap.forEach(({ index, field }, i) => {
//           formattedBookings[index][field] = translatedTexts[i];
//         });
//       } catch (err) {
//         console.error("Translation error:", err);
//       }
//     }

//     let finalBookings = formattedBookings;
//     if (search) {
//       const q = search.toLowerCase();
//       finalBookings = formattedBookings.filter(b =>
//         b.academy_name.toLowerCase().includes(q) ||
//         b.locality_name.toLowerCase().includes(q) ||
//         b.category_name.toLowerCase().includes(q) ||
//         b.city_name.toLowerCase().includes(q)
//       );
//     }

//     res.status(200).json({
//       statusCode: 201,
//       page: parseInt(page),
//       limit: parseInt(limit),
//       totalRecords: totalCount,
//       totalPages: Math.ceil(totalCount / limit),
//       finalBookings
//     });
//   } catch (error) {
//     console.error("❌ Error:", error);
//     res.status(500).json({ statusCode: 500, message: "Server error", error: error.message });
//   }
// };


export const getBookingsforAcademy = async (req, res) => {
  try {
    const { academy_id, page, limit, search } = req.body;

    if (!mongoose.Types.ObjectId.isValid(academy_id)) {
      return res.status(404).json({ statusCode: 404, message: "Invalid academy_id" });
    }

    // Get academy/club details
    const academy = await Vendorclub.findById(academy_id);
    if (!academy) {
      return res.status(404).json({ statusCode: 404, message: "Club not found" });
    }

    const { subcategory_id, vendor_id } = academy;

    if (!subcategory_id || !vendor_id) {
      return res.status(404).json({ statusCode: 404, message: "subcategory_id or vendor_id missing in academy" });
    }

    const filter = {
      subcategory_id,
      vendor_id
    };

    let bookings = [];
    let totalBookings = 0;

    const isPaginationEnabled = page && limit;
    const isSearchEnabled = search && search.trim() !== "";

    if (isPaginationEnabled) {
      const skip = (parseInt(page) - 1) * parseInt(limit);
      bookings = await Booking.find(filter).skip(skip).limit(parseInt(limit));
      totalBookings = await Booking.countDocuments(filter);
    } else {
      bookings = await Booking.find(filter);
      totalBookings = bookings.length;
    }

    if (bookings.length === 0) {
      return res.status(404).json({ statusCode: 404, message: "No bookings found for this club" });
    }

    // Get vendor name
    let vendor_name = null;
    const vendor = await VendorMou.findById(vendor_id);
    if (vendor) {
      vendor_name = vendor.academic_name;
    }

    // Unique user IDs
    const userIds = [...new Set(bookings.map((b) => b.user_id))];

    const users = await Student.find(
      {
        _id: { $in: userIds },
        ...(isSearchEnabled && { student_name: { $regex: search, $options: "i" } }),
      },
      { _id: 1, student_name: 1 }
    );

    const userMap = users.reduce((acc, user) => {
      acc[user._id.toString()] = user.student_name || "Unknown";
      return acc;
    }, {});

    const formattedBookings = bookings.map((booking) => {
      const { _id, user_id, ...rest } = booking._doc;
      return {
        ...rest,
        booking_date: booking.booking_date,
        vendor_name,
        student_name: userMap[user_id.toString()] || "Unknown",
      };
    });

    res.status(200).json({
      statusCode: 201,
      vendor_id,
      totalBookings,
      ...(isPaginationEnabled && {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalBookings / parseInt(limit)),
      }),
      formattedBookings,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ statusCode: 404, message: "Server error", error: error.message });
  }
};

export const getBookingforVendor = async (req, res) => {
  try {
    const { vendor_id, page, limit, search } = req.body;

    // Get vendor locality name
    const vendor = await VendorMou.findById(vendor_id);
    // const location_name = vendor?.locality?.locality_name || '';

    // Get bookings for vendor sorted by createdAt DESC
    let baseQuery = { vendor_id };

    let bookings = await Booking.find(baseQuery)
      .populate('user_id', 'student_first_name')
      .populate('vendor_id', 'academy_name')
      .populate({
        path: 'subcategory_id',
        select: 'subcategory_name category_id'
      })
      .sort({ _id: -1 });

    // Filter bookings based on search
    let filteredBookings = bookings;

    if (search) {
      const searchRegex = new RegExp(search, "i");

      filteredBookings = bookings.filter(booking => {
        const userName = booking.user_id?.student_name || "";
        const slotTime = booking.slot_time?.toString() || "";

        let bookingDate = "";
        if (booking.booking_date) {
          try {
            bookingDate = new Date(booking.booking_date).toISOString().split("T")[0];
          } catch (e) {
            bookingDate = "";
          }
        }

        return (
          userName.match(searchRegex) ||
          slotTime.match(searchRegex) ||
          bookingDate.match(searchRegex)
        );
      });
    }

    // Pagination
    let paginatedBookings = filteredBookings;
    let totalPages = 1;
    let currentPage = 1;

    if (page && limit) {
      const skip = (page - 1) * limit;
      paginatedBookings = filteredBookings.slice(skip, skip + limit);
      totalPages = Math.ceil(filteredBookings.length / limit);
      currentPage = parseInt(page);
    }

    // Extract category_ids
    const categoryIds = paginatedBookings
      .map(booking => booking.subcategory_id?.category_id)
      .filter(id => id);

    const uniqueCategoryIds = [...new Set(categoryIds.map(id => id.toString()))];

    // Get category names
    const categories = await mainCategory.find({
      _id: { $in: uniqueCategoryIds }
    }).select('category_name');

    const categoryMap = {};
    categories.forEach(cat => {
      categoryMap[cat._id.toString()] = cat.category_name;
    });

    // Final result with otp_verified added
    const result = paginatedBookings.map((booking) => {
      const categoryId = booking.subcategory_id?.category_id?.toString() || "";

      let status = "";
      switch (booking.booking_status) {
        case 0: status = "Pending"; break;
        case 1: status = "Approved"; break;
        case 2: status = "Rescheduled"; break;
        case 3: status = "Declined"; break;
        default: status = "Pending";
      }

      let paymentStatus = "";
      switch (booking.payment_status) {
        case 1: paymentStatus = "Paid"; break;
        case 0: paymentStatus = "Unpaid"; break;
        default: paymentStatus = "Unknown";
      }

      return {
        booking_id: booking.booking_id,
        user_name: booking.user_id?.student_first_name || "",
        academy_name: booking.vendor_id?.academy_name || "",
        slot_time: booking.slot_time,
        payment_status: paymentStatus,
        booking_date: booking.booking_date,
        subcategory_name: booking.subcategory_id?.subcategory_name || "",
        category_name: categoryMap[categoryId] || "",
        method: "UPI Payment",
        booking_status: status,
        otp_verified: booking.otp_verified || 2 // 👈 default to 2 (not verified) if undefined
      };
    });

    return res.status(200).json({
      statusCode: 201,
      message: "Data retrieved successfully",
      data: result,
      totalPages,
      currentPage,
      limit: limit,
      count: result.length
    });

  } catch (err) {
    console.error("Error fetching bookings for vendor:", err);
    return res.status(500).json({ statusCode: 404, message: "Something went wrong" });
  }
};

export const getClubDetails = async (req, res) => {
  try {
    const { vendor_id } = req.body;

    if (!vendor_id) {
      return res.status(404).json({ statusCode: 404, message: "vendor_id is required" });
    }
    const clubDetails = await Vendorclub.find({ vendor_id })
      .populate("subcategory_id", "subcategory_name")
      .populate("vendor_id", "academic_name mobile_number address");

    if (!clubDetails || clubDetails.length === 0) {
      return res.status(404).json({ statusCode: 404, message: "No club details found" });
    }

    return res.status(200).json({
      statusCode: 201,
      message: "Club details retrieved successfully",
      clubDetails: clubDetails.map(club => ({
        _id: club._id,
        subcategory_name: club.subcategory_id?.subcategory_name || "Unknown",
        locality_name: club.locality?.locality_name || "Unknown",
        academic_name: club.vendor_id?.academic_name || "Unknown",
        mobile_number: club.vendor_id?.mobile_number || "Unknown",
        address: club.vendor_id?.address || "Unknown",
      })),
    });
  } catch (error) {
    return res.status(500).json({ message: error.message, statusCode: 500, error: "Internal server error" });
  }
}

//DASHBOARD API

export const shopUpdate = async (req, res) => {
  try {
    const { vendor_id, shop_time } = req.body;

    // Convert 1 to true, 0 to false
    const booleanShopTime = shop_time == 1 ? true : false;

    const updatedVendor = await VendorMou.findByIdAndUpdate(
      vendor_id,
      { shop_time: booleanShopTime },
      { new: true }
    );

    if (!updatedVendor) {
      return res.status(404).json({ statusCode: 404, message: "Vendor not found." });
    }

    return res.status(200).json({
      statusCode: 201,
      message: "Shop time updated successfully."
    });
  } catch (error) {
    console.error("Error updating shop time:", error);
    return res.status(500).json({ statusCode: 404, message: "Something went wrong." });
  }
};

export const bookingcount = async (req, res) => {
  try {
    const { vendor_id } = req.body;

    if (!vendor_id) {
      return res.status(404).json({
        statusCode: 404,
        message: "vendor_id is required",
      });
    }

    // Total bookings count
    const totalBookingCount = await Booking.countDocuments({ vendor_id });

    // Only booking_status = 1 count
    const confirmedBookingCount = await Booking.countDocuments({
      vendor_id,
      booking_status: 1,
    });

    // Pending bookings count
    const pendingBookingCount = await Booking.countDocuments({
      vendor_id,
      booking_status: 0,
    });

    // ------------------------------
    // 🧾 REVENUE CALCULATION SECTION
    // ------------------------------

    // Get current month start and end
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const endOfMonth = new Date(startOfMonth);
    endOfMonth.setMonth(endOfMonth.getMonth() + 1);

    // All bookings for this vendor
    const allBookings = await Booking.find({ vendor_id });

    // Total Revenue (all bookings)
    const totalRevenue = allBookings.reduce(
      (sum, booking) => sum + (Number(booking.amount) || 0),
      0
    );

    // Current Month Revenue
    const monthlyBookings = await Booking.find({
      vendor_id,
      createdAt: { $gte: startOfMonth, $lt: endOfMonth },
    });

    const currentMonthRevenue = monthlyBookings.reduce(
      (sum, booking) => sum + (Number(booking.revenue) || 0),
      0
    );

    // Calculate percentage (current month revenue vs total revenue)
    const revenuePercentage =
      totalRevenue > 0 ? ((currentMonthRevenue / totalRevenue) * 100).toFixed(2) : 0;

    // Prepare response
    const bookingData = [
      { label: "Total Bookings", count: totalBookingCount },
      { label: "Approved Bookings", count: confirmedBookingCount },
      { label: "Pending Bookings", count: pendingBookingCount },
      {
        label: "Total Revenue",
        count: `₹${currentMonthRevenue.toFixed(2)}`,
      },
      { label: "Revenue Details", count: `${revenuePercentage} %` },
    ];

    return res.status(200).json({
      statusCode: 201,
      message: "Dashboard Data retrieved Successfully",
      data: bookingData,
    });
  } catch (error) {
    console.error("Error getting booking count:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Server Error",
      error: error.message,
    });
  }
};

export const vendorRevenue = async (req, res) => {
  try {
    const { vendor_id, period_type = 'daywise', start_date, end_date } = req.body;

    if (!vendor_id) {
      return res.status(400).json({
        success: false,
        message: 'Vendor ID is required',
        statusCode: 400,
        status: 'Bad Request'
      });
    }

    if (!mongoose.Types.ObjectId.isValid(vendor_id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid vendor ID format',
        statusCode: 400,
        status: 'Bad Request'
      });
    }

    let start, end, matchStage, groupStage, dateFormat, periodDescription;
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth(); // 0-11
    const currentDay = currentDate.getDate();

    // Set date range based on period type
    switch (period_type) {
      case 'daywise':
        // Current week from Monday to Sunday (only show current week)
        start = new Date(currentDate);
        const dayOfWeek = currentDate.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday

        if (dayOfWeek === 0) {
          start.setDate(currentDate.getDate() - 6);
        } else {
          start.setDate(currentDate.getDate() - (dayOfWeek - 1));
        }
        start.setHours(0, 0, 0, 0);

        end = new Date(start);
        end.setDate(start.getDate() + 6);
        end.setHours(23, 59, 59, 999);

        // If we're in the current week, only show up to today
        if (currentDate < end) {
          end = new Date(currentDate);
          end.setHours(23, 59, 59, 999);
        }

        dateFormat = "%Y-%m-%d";
        periodDescription = "This week (Monday to Sunday)";
        break;

      case 'weekwise':
        // Current month weeks (only show current month)
        start = new Date(currentYear, currentMonth, 1);
        start.setHours(0, 0, 0, 0);

        end = new Date(currentYear, currentMonth + 1, 0);
        end.setHours(23, 59, 59, 999);

        // If we're in the current month, only show up to today
        if (currentDate < end) {
          end = new Date(currentDate);
          end.setHours(23, 59, 59, 999);
        }

        dateFormat = "Week %U";
        periodDescription = `This month (${start.toLocaleDateString('en-IN')} to ${end.toLocaleDateString('en-IN')})`;
        break;

      case 'monthwise':
        // Current year months (only show current year)
        start = new Date(currentYear, 0, 1); // January 1st of current year
        start.setHours(0, 0, 0, 0);

        end = new Date(currentYear, 11, 31); // December 31st of current year
        end.setHours(23, 59, 59, 999);

        // If we're in the current year, only show up to today
        if (currentDate < end) {
          end = new Date(currentDate);
          end.setHours(23, 59, 59, 999);
        }

        dateFormat = "%Y-%m";
        periodDescription = `This year (${currentYear})`;
        break;

      case 'yearwise':
        // Only current year (don't show next year until it comes)
        start = new Date(currentYear, 0, 1); // Current year January 1st
        start.setHours(0, 0, 0, 0);

        end = new Date(currentYear, 11, 31); // Current year December 31st
        end.setHours(23, 59, 59, 999);

        // If we're in the current year, only show up to today
        if (currentDate < end) {
          end = new Date(currentDate);
          end.setHours(23, 59, 59, 999);
        }

        dateFormat = "%Y";
        periodDescription = `This year (${currentYear})`;
        break;

      case 'custom':
        if (!start_date || !end_date) {
          return res.status(400).json({
            success: false,
            message: 'Start date and end date are required for custom range',
            statusCode: 400,
            status: 'Bad Request'
          });
        }

        start = new Date(start_date);
        end = new Date(end_date);

        if (isNaN(start.getTime()) || isNaN(end.getTime())) {
          return res.status(400).json({
            success: false,
            message: 'Invalid date format. Use DD/MM/YYYY or YYYY-MM-DD',
            statusCode: 400,
            status: 'Bad Request'
          });
        }

        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);

        // For custom range, use daywise grouping
        dateFormat = "%Y-%m-%d";
        periodDescription = `Custom range (${start.toLocaleDateString('en-IN')} to ${end.toLocaleDateString('en-IN')})`;
        break;

      default:
        return res.status(400).json({
          success: false,
          message: 'Invalid period type. Use: daywise, weekwise, monthwise, yearwise, custom',
          statusCode: 400,
          status: 'Bad Request'
        });
    }

    // Build aggregation pipeline based on period type
    let aggregationPipeline = [
      {
        $match: {
          vendor_id: new mongoose.Types.ObjectId(vendor_id),
          createdAt: {
            $gte: start,
            $lte: end
          },
          status: 1,
          payment_status: 1
        }
      }
    ];

    // Group stage based on period type
    if (period_type === 'weekwise') {
      groupStage = {
        $group: {
          _id: {
            week: { $week: "$createdAt" },
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" }
          },
          booking_count: { $sum: 1 },
          total_revenue: { $sum: "$revenue" },
          start_date: { $min: "$createdAt" },
          end_date: { $max: "$createdAt" }
        }
      };
    } else {
      groupStage = {
        $group: {
          _id: {
            date: {
              $dateToString: {
                format: dateFormat,
                date: "$createdAt"
              }
            }
          },
          booking_count: { $sum: 1 },
          total_revenue: { $sum: "$revenue" },
          date: { $first: "$createdAt" }
        }
      };
    }

    aggregationPipeline.push(groupStage);

    // Project stage based on period type
    let projectStage;
    if (period_type === 'weekwise') {
      projectStage = {
        $project: {
          _id: 0,
          period: {
            $concat: [
              "W",
              { $toString: "$_id.week" }
            ]
          },
          week_number: "$_id.week",
          year: "$_id.year",
          month_number: "$_id.month",
          month: {
            $switch: {
              branches: [
                { case: { $eq: ["$_id.month", 1] }, then: "Jan" },
                { case: { $eq: ["$_id.month", 2] }, then: "Feb" },
                { case: { $eq: ["$_id.month", 3] }, then: "Mar" },
                { case: { $eq: ["$_id.month", 4] }, then: "Apr" },
                { case: { $eq: ["$_id.month", 5] }, then: "May" },
                { case: { $eq: ["$_id.month", 6] }, then: "Jun" },
                { case: { $eq: ["$_id.month", 7] }, then: "Jul" },
                { case: { $eq: ["$_id.month", 8] }, then: "Aug" },
                { case: { $eq: ["$_id.month", 9] }, then: "Sep" },
                { case: { $eq: ["$_id.month", 10] }, then: "Oct" },
                { case: { $eq: ["$_id.month", 11] }, then: "Nov" },
                { case: { $eq: ["$_id.month", 12] }, then: "Dec" }
              ],
              default: "Unknown"
            }
          },
          booking_count: 1,
          total_revenue: 1,
          week_range: {
            $concat: [
              { $dateToString: { format: "%d/%m/%Y", date: "$start_date" } },
              " to ",
              { $dateToString: { format: "%d/%m/%Y", date: "$end_date" } }
            ]
          }
        }
      };
    } else if (period_type === 'monthwise') {
      projectStage = {
        $project: {
          _id: 0,
          period: {
            $dateToString: {
              format: "%b",
              date: "$date"
            }
          },
          month_number: {
            $month: "$date"
          },
          year: {
            $year: "$date"
          },
          booking_count: 1,
          total_revenue: 1,
          formatted_date: {
            $dateToString: {
              format: "%b %Y",
              date: "$date"
            }
          }
        }
      };
    } else if (period_type === 'yearwise') {
      projectStage = {
        $project: {
          _id: 0,
          period: "$_id.date",
          booking_count: 1,
          total_revenue: 1
        }
      };
    } else {
      // daywise and custom
      projectStage = {
        $project: {
          _id: 0,
          date: "$_id.date",
          day_of_week: { $dayOfWeek: "$date" },
          booking_count: 1,
          total_revenue: 1,
          formatted_date: {
            $dateToString: {
              format: "%d/%m/%Y",
              date: "$date"
            }
          },
          day_name: {
            $switch: {
              branches: [
                { case: { $eq: [{ $dayOfWeek: "$date" }, 1] }, then: "Sunday" },
                { case: { $eq: [{ $dayOfWeek: "$date" }, 2] }, then: "Monday" },
                { case: { $eq: [{ $dayOfWeek: "$date" }, 3] }, then: "Tuesday" },
                { case: { $eq: [{ $dayOfWeek: "$date" }, 4] }, then: "Wednesday" },
                { case: { $eq: [{ $dayOfWeek: "$date" }, 5] }, then: "Thursday" },
                { case: { $eq: [{ $dayOfWeek: "$date" }, 6] }, then: "Friday" },
                { case: { $eq: [{ $dayOfWeek: "$date" }, 7] }, then: "Saturday" }
              ]
            }
          }
        }
      };
    }

    aggregationPipeline.push(projectStage);

    // Sort stage
    let sortStage;
    if (period_type === 'weekwise') {
      sortStage = { $sort: { year: 1, week_number: 1 } };
    } else if (period_type === 'monthwise') {
      sortStage = { $sort: { year: 1, month_number: 1 } };
    } else if (period_type === 'yearwise') {
      sortStage = { $sort: { period: 1 } };
    } else {
      sortStage = { $sort: { date: 1 } };
    }

    aggregationPipeline.push(sortStage);

    let revenueData = await Booking.aggregate(aggregationPipeline);

    // For weekwise, ensure we have all weeks in the current month
    if (period_type === 'weekwise') {
      revenueData = await ensureAllWeeksInMonth(revenueData, start, end);
    }

    // For monthwise, ensure we have all months in the current year
    if (period_type === 'monthwise') {
      revenueData = ensureAllMonthsInYear(revenueData, currentYear);
    }

    // For yearwise, ensure we have only current year
    if (period_type === 'yearwise') {
      revenueData = ensureCurrentYearOnly(revenueData, currentYear);
    }

    // For daywise, ensure we have all days in current week
    if (period_type === 'daywise') {
      revenueData = ensureAllDaysInWeek(revenueData, start, end);
    }

    // Get vendor info for response
    const vendor = await mongoose.model('vendor_mou').findById(vendor_id).select('name email');

    // Check if data was found
    if (!revenueData || revenueData.length === 0) {
      return res.status(404).json({
        success: true,
        message: 'No revenue data found for the specified criteria',
        statusCode: 404,
        status: 'Not Found',
        vendor: {
          id: vendor_id,
          name: vendor?.name || 'Unknown Vendor',
          email: vendor?.email || 'No email'
        },
        period: {
          type: period_type,
          start: start.toISOString().split('T')[0],
          end: end.toISOString().split('T')[0],
          range: `${start.toLocaleDateString('en-IN')} to ${end.toLocaleDateString('en-IN')}`,
          description: periodDescription
        },
        data: revenueData
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Vendor revenue data retrieved successfully',
      statusCode: 201,
      status: 'Success',
      vendor: {
        id: vendor_id,

      },
      period: {
        type: period_type,
        start: start.toISOString().split('T')[0],
        end: end.toISOString().split('T')[0],
        range: `${start.toLocaleDateString('en-IN')} to ${end.toLocaleDateString('en-IN')}`,
        description: periodDescription
      },
      data: revenueData
    });

  } catch (error) {
    console.error('Error fetching vendor revenue:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching vendor revenue data',
      statusCode: 500,
      status: 'Internal Server Error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Helper function to ensure only current year is shown
function ensureCurrentYearOnly(existingData, currentYear) {
  const existingYear = existingData.find(item => item.period === currentYear.toString());

  if (existingYear) {
    return [existingYear];
  } else {
    return [{
      period: currentYear.toString(),
      booking_count: 0,
      total_revenue: 0
    }];
  }
}

// Helper function to ensure all days in current week are represented
function ensureAllDaysInWeek(existingData, weekStart, weekEnd) {
  const allDays = [
    { day_name: "Monday", short_name: "Mon" },
    { day_name: "Tuesday", short_name: "Tue" },
    { day_name: "Wednesday", short_name: "Wed" },
    { day_name: "Thursday", short_name: "Thu" },
    { day_name: "Friday", short_name: "Fri" },
    { day_name: "Saturday", short_name: "Sat" },
    { day_name: "Sunday", short_name: "Sun" }
  ];

  const result = [];

  for (const day of allDays) {
    const existingDay = existingData.find(item =>
      item.day_name === day.day_name
    );

    if (existingDay) {
      result.push(existingDay);
    } else {
      // Create empty day data
      result.push({
        date: "",
        day_of_week: 0,
        booking_count: 0,
        total_revenue: 0,
        formatted_date: "",
        day_name: day.day_name,
        short_name: day.short_name
      });
    }
  }

  return result;
}

// Helper function to ensure all months in the current year are represented
function ensureAllMonthsInYear(existingData, currentYear) {
  const allMonths = [
    { month_number: 1, period: "Jan", formatted_date: "Jan " + currentYear },
    { month_number: 2, period: "Feb", formatted_date: "Feb " + currentYear },
    { month_number: 3, period: "Mar", formatted_date: "Mar " + currentYear },
    { month_number: 4, period: "Apr", formatted_date: "Apr " + currentYear },
    { month_number: 5, period: "May", formatted_date: "May " + currentYear },
    { month_number: 6, period: "Jun", formatted_date: "Jun " + currentYear },
    { month_number: 7, period: "Jul", formatted_date: "Jul " + currentYear },
    { month_number: 8, period: "Aug", formatted_date: "Aug " + currentYear },
    { month_number: 9, period: "Sep", formatted_date: "Sep " + currentYear },
    { month_number: 10, period: "Oct", formatted_date: "Oct " + currentYear },
    { month_number: 11, period: "Nov", formatted_date: "Nov " + currentYear },
    { month_number: 12, period: "Dec", formatted_date: "Dec " + currentYear }
  ];

  const result = [];

  for (const month of allMonths) {
    const existingMonth = existingData.find(item =>
      item.month_number === month.month_number &&
      item.year === currentYear
    );

    if (existingMonth) {
      result.push(existingMonth);
    } else {
      // Create empty month data
      result.push({
        period: month.period,
        month_number: month.month_number,
        year: currentYear,
        booking_count: 0,
        total_revenue: 0,
        formatted_date: month.formatted_date
      });
    }
  }

  return result.sort((a, b) => a.month_number - b.month_number);
}

// Helper function to ensure all weeks in the current month are represented
async function ensureAllWeeksInMonth(existingData, startDate, endDate) {
  const weeksInMonth = getWeeksInMonth(startDate, endDate);
  const result = [];

  for (const week of weeksInMonth) {
    const existingWeek = existingData.find(item =>
      item.week_number === week.weekNumber &&
      item.year === week.year
    );

    if (existingWeek) {
      result.push(existingWeek);
    } else {
      // Create empty week data
      result.push({
        period: `W${week.weekNumber}`,
        week_number: week.weekNumber,
        year: week.year,
        month_number: week.month,
        month: getMonthName(week.month),
        booking_count: 0,
        total_revenue: 0,
        week_range: week.weekRange
      });
    }
  }

  return result.sort((a, b) => a.week_number - b.week_number);
}

// Helper function to get all weeks in current month
function getWeeksInMonth(startDate, endDate) {
  const weeks = [];
  const current = new Date(startDate);
  const end = new Date(endDate);

  let firstDay = new Date(current.getFullYear(), current.getMonth(), 1);
  let weekStart = new Date(firstDay);

  const firstDayOfWeek = firstDay.getDay();
  if (firstDayOfWeek !== 1) {
    const daysToMonday = firstDayOfWeek === 0 ? 1 : 8 - firstDayOfWeek;
    weekStart.setDate(firstDay.getDate() + (firstDayOfWeek === 0 ? 1 : daysToMonday));
  }

  let weekNumber = 1;

  while (weekStart <= end) {
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);

    if (weekEnd > end) {
      weekEnd.setTime(end.getTime());
    }

    const weekRange = `${formatDate(weekStart)} to ${formatDate(weekEnd)}`;

    weeks.push({
      weekNumber: weekNumber,
      year: weekStart.getFullYear(),
      month: weekStart.getMonth() + 1,
      weekRange: weekRange
    });

    weekStart.setDate(weekStart.getDate() + 7);
    weekNumber++;
  }

  return weeks;
}

// Helper function to format date as DD/MM/YYYY
function formatDate(date) {
  const day = date.getDate().toString().padStart(2, '0');
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

// Helper function to get month name
function getMonthName(monthNumber) {
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
  ];
  return months[monthNumber - 1] || "Unknown";
}
export const getMonthlyBookingCount = async (req, res) => {
  try {
    const { year, vendor_id } = req.body;

    if (!year || !vendor_id) {
      return res.status(400).json({ message: "Year and vendor_id are required in request body" });
    }

    // 🔁 Convert string vendor_id to ObjectId
    const vendorObjectId = new mongoose.Types.ObjectId(vendor_id);

    const bookings = await Booking.aggregate([
      {
        $match: {
          booking_date: { $regex: `-${year}$` }, // Match dates like 31-07-2025
          vendor_id: vendorObjectId, // Match correct vendor
        },
      },
      {
        $project: {
          monthNumber: {
            $toInt: {
              $arrayElemAt: [
                { $split: ["$booking_date", "-"] },
                1, // Extract MM from "DD-MM-YYYY"
              ],
            },
          },
        },
      },
      {
        $group: {
          _id: "$monthNumber",
          count: { $sum: 1 },
        },
      },
    ]);

    // Month number to name mapping
    const monthMap = {
      1: "Jan", 2: "Feb", 3: "Mar", 4: "Apr",
      5: "May", 6: "Jun", 7: "Jul", 8: "Aug",
      9: "Sep", 10: "Oct", 11: "Nov", 12: "Dec",
    };

    // Initialize result with 0 for all months
    const result = {};
    Object.values(monthMap).forEach((name) => (result[name] = 0));

    // Fill in actual counts
    bookings.forEach((b) => {
      const monthName = monthMap[b._id];
      if (monthName) result[monthName] = b.count;
    });

    return res.status(200).json({
      statusCode: 201,
      message: `Month-wise booking count for vendor ${vendor_id} in ${year}`,
      data: result,
    });

  } catch (error) {
    console.error("getMonthlyBookingCount error:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};


export const bulkDeleteSlots = async (req, res) => {
  try {
    const { slot_ids } = req.body;

    if (!Array.isArray(slot_ids) || slot_ids.length === 0) {
      return res.status(400).json({
        statusCode: 400,
        message: "slot_ids array is required and cannot be empty",
      });
    }

    const objectIds = slot_ids.map(id => new mongoose.Types.ObjectId(id));


    const existing = await Slot.find({ _id: { $in: objectIds } });


    if (existing.length === 0) {
      return res.status(404).json({
        statusCode: 404,
        message: "No matching slots found to delete",
      });
    }

    const result = await Slot.deleteMany({ _id: { $in: objectIds } });

    return res.status(200).json({
      statusCode: 201,
      message: `${result.deletedCount} slots deleted successfully`,
    });

  } catch (error) {
    console.error("Error deleting slots:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Server error while deleting slots",
      error: error.message,
    });
  }
};


export const getBookingforVendorSlot = async (req, res) => {
  try {
    const { vendor_id, start_date, end_date } = req.body;

    // Get vendor locality name
    const vendor = await VendorMou.findById(vendor_id);

    // Base query - only vendor_id for now, we'll filter dates in JavaScript
    let baseQuery = {
      vendor_id,
      booking_status: { $in: [0, 1] } // Only get Pending (0) and Approved (1) bookings
    };

    let bookings = await Booking.find(baseQuery)
      .populate('user_id', 'student_first_name')
      .populate('vendor_id', 'academy_name')
      .populate({
        path: 'subcategory_id',
        select: 'subcategory_name category_id'
      })
      .sort({ _id: -1 });

    // Convert DD-MM-YYYY -> Date object
    const convertStringDateToDate = (dateStr) => {
      if (!dateStr) return null;
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        return new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
      }
      return null;
    };

    // Helper to check slot time vs current time
    function filterFutureSlots(slotTimeStr, currentTime) {
      if (!slotTimeStr) return true;

      let slotTimeInMinutes;
      let timeStr = slotTimeStr.toLowerCase();

      if (timeStr.includes(' - ')) {
        timeStr = timeStr.split(' - ')[0].trim();
      }

      if (timeStr.includes('am') || timeStr.includes('pm')) {
        const match = timeStr.match(/(\d{1,2}):(\d{2})\s*(am|pm)/);
        if (match) {
          let hours = parseInt(match[1]);
          const minutes = parseInt(match[2]);
          const period = match[3];

          if (period === 'pm' && hours !== 12) hours += 12;
          if (period === 'am' && hours === 12) hours = 0;

          slotTimeInMinutes = hours * 60 + minutes;
        }
      } else {
        const [hours, minutes] = timeStr.split(':').map(Number);
        slotTimeInMinutes = hours * 60 + (minutes || 0);
      }

      return slotTimeInMinutes > currentTime;
    }

    // Filter by date range since booking_date is stored as string in DD-MM-YYYY format
    if (start_date) {
      // Current time info
      const now = new Date();
      const currentTime = now.getHours() * 60 + now.getMinutes();
      const todayStr = `${String(now.getDate()).padStart(2, '0')}-${String(
        now.getMonth() + 1
      ).padStart(2, '0')}-${now.getFullYear()}`;

      // Normalize date range
      const startDateObj = start_date ? new Date(start_date) : null;
      const endDateObj = end_date ? new Date(end_date) : null;

      // SINGLE DATE FILTERING BLOCK - NO DUPLICATES
      bookings = bookings.filter((booking) => {
        const bookingDateObj = convertStringDateToDate(booking.booking_date);
        if (!bookingDateObj) return false;

        // -----------------------
        // Case 1: Only start_date provided - get all bookings from that date onwards
        // -----------------------
        if (startDateObj && !endDateObj) {
          // Include all bookings from start_date onwards
          if (bookingDateObj < startDateObj) {
            return false;
          }

          // If booking is for today, filter out past slots
          if (booking.booking_date === todayStr) {
            return filterFutureSlots(booking.slot_time, currentTime);
          }
          return true;
        }

        // -----------------------
        // Case 2: Both start_date and end_date provided
        // -----------------------
        if (startDateObj && endDateObj) {
          // Check if start_date and end_date are the same (single day)
          if (startDateObj.toDateString() === endDateObj.toDateString()) {
            // Single day - exact date match
            if (bookingDateObj.toDateString() !== startDateObj.toDateString()) {
              return false;
            }
          } else {
            // Date range - check if booking falls within range
            if (bookingDateObj < startDateObj || bookingDateObj > endDateObj) {
              return false;
            }
          }

          // If booking is for today, filter out past slots
          if (booking.booking_date === todayStr) {
            return filterFutureSlots(booking.slot_time, currentTime);
          }
          return true;
        }

        return true; // No date filters applied
      });
    }

    // Calculate booking status counts
    const pendingCount = bookings.filter(booking => booking.booking_status === 0).length;
    const approvedCount = bookings.filter(booking => booking.booking_status === 1).length;

    // Extract category_ids
    const categoryIds = bookings
      .map(booking => booking.subcategory_id?.category_id)
      .filter(id => id);

    const uniqueCategoryIds = [...new Set(categoryIds.map(id => id.toString()))];

    // Get category names
    const categories = await mainCategory.find({
      _id: { $in: uniqueCategoryIds }
    }).select('category_name');

    const categoryMap = {};
    categories.forEach(cat => {
      categoryMap[cat._id.toString()] = cat.category_name;
    });

    // Final result with otp_verified added
    const result = bookings.map((booking) => {
      const categoryId = booking.subcategory_id?.category_id?.toString() || "";

      let status = "";
      switch (booking.booking_status) {
        case 0: status = "Pending"; break;
        case 1: status = "Approved"; break;
        default: status = "Unknown";
      }

      let paymentStatus = "";
      switch (booking.payment_status) {
        case 1: paymentStatus = "Paid"; break;
        case 0: paymentStatus = "Unpaid"; break;
        default: paymentStatus = "Unknown";
      }

      return {
        booking_id: booking.booking_id,
        user_name: booking.user_id?.student_first_name || "",
        academy_name: booking.vendor_id?.academy_name || "",
        slot_time: booking.slot_time,
        payment_status: paymentStatus,
        booking_date: booking.booking_date,
        subcategory_name: booking.subcategory_id?.subcategory_name || "",
        category_name: categoryMap[categoryId] || "",
        method: "UPI Payment",
        booking_status: status,
        otp_verified: booking.otp_verified || 2
      };
    });

    return res.status(200).json({
      statusCode: 201,
      message: "Data retrieved successfully",
      data: result,
      count: result.length,
      booking_counts: {
        pending: pendingCount,
        approved: approvedCount,
        total: pendingCount + approvedCount
      },
      filters_applied: {
        start_date: start_date || null,
        end_date: end_date || null,
        current_time_filter: "Past slots for today excluded"
      }
    });

  } catch (err) {
    console.error("Error fetching bookings for vendor:", err);
    return res.status(500).json({ statusCode: 501, message: "Something went wrong" });
  }
};





// Updated Schema


export const shopUpdateNew = async (req, res) => {
  try {
    let { vendor_id, shop_time, start_date, end_date } = req.body;

    const booleanShopTime = shop_time == 1 ? true : false;
    let updateData = { shop_time: booleanShopTime };

    let closureType = null;
    let closureMessage = "";

    if (!booleanShopTime) {
      if (!start_date) {
        return res.status(400).json({
          statusCode: 400,
          message: "Start Date is required when closing the shop."
        });
      }

      const startMoment = moment(start_date, "DD-MM-YYYY");
      if (!startMoment.isValid()) {
        return res.status(400).json({
          statusCode: 400,
          message: "Invalid start_date format. Please use DD-MM-YYYY format."
        });
      }

      if (end_date) {
        const endMoment = moment(end_date, "DD-MM-YYYY");
        if (!endMoment.isValid()) {
          return res.status(400).json({
            statusCode: 400,
            message: "Invalid end_date format. Please use DD-MM-YYYY format."
          });
        }

        if (startMoment.isAfter(endMoment)) {
          return res.status(400).json({
            statusCode: 400,
            message: "start_date cannot be after end_date."
          });
        }

        if (startMoment.isSame(endMoment, "day")) {
          closureType = "single_day";
          closureMessage = `Shop closed for ${start_date}`;
        } else {
          closureType = "temporary";
          closureMessage = `Shop closed from ${start_date} to ${end_date}`;
        }

        updateData.closure_end_date = end_date;
      } else {
        closureType = "indefinite";
        closureMessage = `Shop closed indefinitely starting from ${start_date}`;
        updateData.closure_end_date = null;
      }

      updateData.closure_start_date = start_date;
      updateData.closure_type = closureType;

      // Save closure info now
      await VendorMou.findByIdAndUpdate(vendor_id, updateData);

    } else {
      // -------------------------------
      // SHOP REOPENING
      // -------------------------------
      const previousVendorData = await VendorMou.findById(vendor_id);

      if (!previousVendorData) {
        return res.status(404).json({ statusCode: 404, message: "Vendor not found." });
      }

      let slotsReEnabled = 0;

      if (previousVendorData.closure_type) {
        const convertStringDateToDate = (dateStr) => {
          if (!dateStr) return null;
          const [day, month, year] = dateStr.split("-");
          return new Date(`${year}-${month}-${day}`);
        };

        const currentDate = moment().format("DD-MM-YYYY");
        const currentDateObj = convertStringDateToDate(currentDate);

        if (
          previousVendorData.closure_type === "temporary" &&
          previousVendorData.closure_end_date
        ) {
          const originalEndDateObj = convertStringDateToDate(previousVendorData.closure_end_date);

          if (currentDateObj <= originalEndDateObj) {
            const slotsToReEnable = await Slot.find({
              vendor_id,
              slot_status: "2"
            });

            const filteredSlots = slotsToReEnable.filter(slot => {
              const slotDateObj = convertStringDateToDate(slot.date);
              return (
                slotDateObj &&
                slotDateObj >= currentDateObj &&
                slotDateObj <= originalEndDateObj
              );
            });

            if (filteredSlots.length > 0) {
              const slotIds = filteredSlots.map(slot => slot._id);
              const reEnableResult = await Slot.updateMany(
                { _id: { $in: slotIds } },
                { $set: { slot_status: "1" } }
              );
              slotsReEnabled = reEnableResult.modifiedCount;
            }
          }
        } else if (previousVendorData.closure_type === "indefinite") {
          const reEnableResult = await Slot.updateMany(
            { vendor_id, slot_status: "2" },
            { $set: { slot_status: "1" } }
          );
          slotsReEnabled = reEnableResult.modifiedCount;
        }

        // ✅ Clear closure info only after using it
        await VendorMou.findByIdAndUpdate(vendor_id, {
          shop_time: true,
          closure_start_date: null,
          closure_end_date: null,
          closure_type: null
        });

        return res.status(200).json({
          statusCode: 201,
          message: `Shop opened successfully. ${slotsReEnabled} slots have been re-enabled.`,
          slots_re_enabled: slotsReEnabled,
          closure_type: null
        });
      } else {
        // No closure info stored
        await VendorMou.findByIdAndUpdate(vendor_id, {
          shop_time: true
        });
        return res.status(200).json({
          statusCode: 201,
          message: "Shop opened successfully. No closure info found.",
          slots_re_enabled: 0,
          closure_type: null
        });
      }
    }

    // -------------------------------
    // SLOT MANAGEMENT FOR CLOSURE
    // -------------------------------
    let slotsUpdated = 0;
    if (!booleanShopTime) {
      if (closureType === "indefinite") {
        const slotsResult = await Slot.updateMany(
          {
            vendor_id,
            slot_status: { $ne: "2" },
            $expr: {
              $gte: [
                {
                  $dateFromString: {
                    dateString: {
                      $concat: [
                        { $substr: ["$date", 6, 4] }, "-",
                        { $substr: ["$date", 3, 2] }, "-",
                        { $substr: ["$date", 0, 2] }
                      ]
                    }
                  }
                },
                {
                  $dateFromString: {
                    dateString: {
                      $concat: [
                        { $substr: [start_date, 6, 4] }, "-",
                        { $substr: [start_date, 3, 2] }, "-",
                        { $substr: [start_date, 0, 2] }
                      ]
                    }
                  }
                }
              ]
            }
          },
          { $set: { slot_status: "2" } }
        );
        slotsUpdated = slotsResult.modifiedCount;
      } else {
        const convertStringDateToDate = (dateStr) => {
          if (!dateStr) return null;
          const [day, month, year] = dateStr.split("-");
          return new Date(`${year}-${month}-${day}`);
        };

        const startDateObj = convertStringDateToDate(start_date);
        const endDateObj = end_date ? convertStringDateToDate(end_date) : startDateObj;

        const slotsToDisable = await Slot.find({
          vendor_id,
          slot_status: { $ne: "2" }
        });

        const filteredSlots = slotsToDisable.filter(slot => {
          const slotDateObj = convertStringDateToDate(slot.date);
          return slotDateObj && slotDateObj >= startDateObj && slotDateObj <= endDateObj;
        });

        if (filteredSlots.length > 0) {
          const slotIds = filteredSlots.map(slot => slot._id);
          const slotsResult = await Slot.updateMany(
            { _id: { $in: slotIds } },
            { $set: { slot_status: "2" } }
          );
          slotsUpdated = slotsResult.modifiedCount;
        }
      }

      return res.status(200).json({
        statusCode: 201,
        message: `${closureMessage} ${slotsUpdated} slots have been disabled.`,
        closure_type: closureType,
        slots_disabled: slotsUpdated,
        closure_period: { start_date, end_date: end_date || null }
      });
    }
  } catch (error) {
    console.error("Error updating shop time:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Something went wrong.",
      error: error.message
    });
  }
};






// Helper function to get academy IDs associated with a branch

export const branchUpdateNew = async (req, res) => {
  try {
    let { branch_id, shop_time, start_date, end_date } = req.body;

    console.log("=== BRANCH UPDATE DEBUG START ===");
    console.log("Request body:", JSON.stringify(req.body, null, 2));

    // Validation
    if (!branch_id) {
      return res.status(400).json({
        statusCode: 400,
        message: "Branch ID is required."
      });
    }

    const booleanShopTime = shop_time == 1 ? true : false;
    let updateData = {};

    let closureType = null;
    let closureMessage = "";

    console.log("Shop time boolean:", booleanShopTime);

    if (!booleanShopTime) {
      // BRANCH CLOSURE - Modified version

      if (!start_date) {
        return res.status(400).json({
          statusCode: 400,
          message: "Start Date is required when closing the branch."
        });
      }

      console.log("Processing branch closure...");
      console.log("Original start_date:", start_date);
      console.log("Original end_date:", end_date);

      // FLEXIBLE DATE PARSING - Handle both YYYY-MM-DD and DD-MM-YYYY formats
      let startMoment;
      if (start_date.includes('-') && start_date.split('-')[0].length === 4) {
        // YYYY-MM-DD format
        startMoment = moment(start_date, "YYYY-MM-DD");
      } else {
        // DD-MM-YYYY format
        startMoment = moment(start_date, "DD-MM-YYYY");
      }

      if (!startMoment.isValid()) {
        return res.status(400).json({
          statusCode: 400,
          message: "Invalid start_date format. Please use YYYY-MM-DD or DD-MM-YYYY format."
        });
      }

      // Convert to DD-MM-YYYY format for database consistency
      const startDateFormatted = startMoment.format("DD-MM-YYYY");
      let endDateFormatted = null;

      console.log("Start date formatted:", startDateFormatted);

      if (end_date) {
        let endMoment;
        if (end_date.includes('-') && end_date.split('-')[0].length === 4) {
          // YYYY-MM-DD format
          endMoment = moment(end_date, "YYYY-MM-DD");
        } else {
          // DD-MM-YYYY format
          endMoment = moment(end_date, "DD-MM-YYYY");
        }

        if (!endMoment.isValid()) {
          return res.status(400).json({
            statusCode: 400,
            message: "Invalid end_date format. Please use YYYY-MM-DD or DD-MM-YYYY format."
          });
        }

        endDateFormatted = endMoment.format("DD-MM-YYYY");
        console.log("End date formatted:", endDateFormatted);

        if (startMoment.isAfter(endMoment)) {
          return res.status(400).json({
            statusCode: 400,
            message: "start_date cannot be after end_date."
          });
        }

        if (startMoment.isSame(endMoment, "day")) {
          closureType = "single_day";
          closureMessage = `Branch closed for ${startDateFormatted}`;
        } else {
          closureType = "temporary";
          closureMessage = `Branch closed from ${startDateFormatted} to ${endDateFormatted}`;
        }
        updateData.closure_end_date = endDateFormatted;
      } else {
        closureType = "indefinite";
        closureMessage = `Branch closed indefinitely starting from ${startDateFormatted}`;
        updateData.closure_end_date = null;
      }

      updateData.closure_start_date = startDateFormatted;
      updateData.closure_type = closureType;

      console.log("Closure type:", closureType);
      console.log("Update data:", updateData);

      // Save closure info
      await branchModel.findByIdAndUpdate(branch_id, updateData);
      console.log("Branch closure info saved to database");

      let slotsUpdated = 0;
      let bookingsRescheduled = 0;

      console.log(`\n=== Processing ${closureType} closure ===`);
      console.log(`From: ${startDateFormatted}`);
      console.log(`To: ${endDateFormatted || 'indefinite'}`);

      // COMMON DEBUG INFO
      console.log("\n=== BASIC DEBUG INFO ===");
      console.log("Branch ID:", branch_id);
      console.log("Branch ID type:", typeof branch_id);

      // Test if branch_id needs ObjectId conversion
      let branchObjectId;
      try {
        branchObjectId = mongoose.Types.ObjectId.isValid(branch_id) ?
          new mongoose.Types.ObjectId(branch_id) : branch_id;
        console.log("Branch ObjectId:", branchObjectId);
      } catch (error) {
        console.log("Error converting branch_id to ObjectId:", error.message);
        branchObjectId = branch_id; // Use as string if conversion fails
      }

      // Test basic queries first
      try {
        console.log("\n=== TESTING BASIC QUERIES ===");

        // Test slot query with both formats
        const testSlotsWithString = await Slot.find({ branch_id: branch_id }).limit(2);
        console.log(`Slots found with string branch_id: ${testSlotsWithString.length}`);
        if (testSlotsWithString.length > 0) {
          console.log("Sample slot (string query):", testSlotsWithString[0]);
        }

        const testSlotsWithObjectId = await Slot.find({ branch_id: branchObjectId }).limit(2);
        console.log(`Slots found with ObjectId branch_id: ${testSlotsWithObjectId.length}`);
        if (testSlotsWithObjectId.length > 0) {
          console.log("Sample slot (ObjectId query):", testSlotsWithObjectId[0]);
        }

        // Use the format that returns results
        const useObjectId = testSlotsWithObjectId.length > 0;
        const finalBranchId = useObjectId ? branchObjectId : branch_id;
        console.log(`Using ${useObjectId ? 'ObjectId' : 'string'} format for queries`);

        // Test academy IDs function
        console.log("\n=== TESTING ACADEMY IDS ===");
        const academyIds = await getAcademyIdsByBranch(branch_id);
        console.log("Academy IDs returned:", academyIds);
        console.log("Academy IDs type:", typeof academyIds);
        console.log("Academy IDs length:", academyIds?.length);

        if (academyIds && academyIds.length > 0) {
          // Test booking query
          const testBookings = await Booking.find({
            academy_id: { $in: academyIds }
          }).limit(2);
          console.log(`Bookings found for these academies: ${testBookings.length}`);
          if (testBookings.length > 0) {
            console.log("Sample booking:", testBookings[0]);
          }
        }

        // PROCESS CLOSURE BASED ON TYPE
        if (closureType === "indefinite") {
          console.log("\n=== INDEFINITE CLOSURE PROCESSING ===");

          // SLOTS UPDATE
          console.log("\n--- SLOTS UPDATE ---");
          const slotQuery = {
            branch_id: finalBranchId,
            slot_status: { $in: ["1", "2"] },
            date: { $gte: startDateFormatted }
          };

          console.log("Slot query:", JSON.stringify(slotQuery, null, 2));

          const slotsToUpdate = await Slot.find(slotQuery).lean();
          console.log(`Found ${slotsToUpdate.length} slots for indefinite closure`);

          if (slotsToUpdate.length > 0) {
            console.log("First 3 slots to update:");
            slotsToUpdate.slice(0, 3).forEach((slot, index) => {
              console.log(`${index + 1}:`, {
                id: slot._id,
                date: slot.date,
                status: slot.slot_status,
                time: `${slot.start_time} - ${slot.end_time}`
              });
            });

            const slotIds = slotsToUpdate.map(slot => slot._id);

            const slotsResult = await Slot.updateMany(
              { _id: { $in: slotIds } },
              { $set: { slot_status: "3" } } // Closed status
            );

            slotsUpdated = slotsResult.modifiedCount;
            console.log(`Slots update result:`, slotsResult);
            console.log(`Successfully updated ${slotsUpdated} slots to closed status`);
          } else {
            console.log("No slots found to update");
          }

          // BOOKINGS UPDATE
          console.log("\n--- BOOKINGS UPDATE ---");
          if (academyIds && academyIds.length > 0) {
            const bookingQuery = {
              academy_id: { $in: academyIds },
              booking_status: { $in: [0, 1] }, // Active/pending only
              booking_date: { $gte: startDateFormatted }
            };

            console.log("Booking query:", JSON.stringify(bookingQuery, null, 2));

            const bookingsToUpdate = await Booking.find(bookingQuery).lean();
            console.log(`Found ${bookingsToUpdate.length} bookings for indefinite closure`);

            if (bookingsToUpdate.length > 0) {
              console.log("First 3 bookings to update:");
              bookingsToUpdate.slice(0, 3).forEach((booking, index) => {
                console.log(`${index + 1}:`, {
                  id: booking._id,
                  booking_id: booking.booking_id,
                  date: booking.booking_date,
                  status: booking.booking_status,
                  user_phone: booking.user_phone_number
                });
              });

              const bookingIds = bookingsToUpdate.map(booking => booking._id);

              const bookingsResult = await Booking.updateMany(
                { _id: { $in: bookingIds } },
                { $set: { booking_status: 3 } } // Cancelled/rescheduled status
              );

              bookingsRescheduled = bookingsResult.modifiedCount;
              console.log(`Bookings update result:`, bookingsResult);
              console.log(`Successfully rescheduled ${bookingsRescheduled} bookings`);
            } else {
              console.log("No bookings found to reschedule");
            }
          } else {
            console.log("No academy IDs available for booking updates");
          }

        } else {
          // TEMPORARY/SINGLE DAY CLOSURE
          console.log("\n=== TEMPORARY CLOSURE PROCESSING ===");
          const endMoment = endDateFormatted ? moment(endDateFormatted, "DD-MM-YYYY") : startMoment;

          // SLOTS UPDATE
          console.log("\n--- SLOTS UPDATE ---");
          let slotQuery = {
            branch_id: finalBranchId,
            slot_status: { $in: ["1", "2"] }
          };

          // Apply date filter
          if (endDateFormatted && !startMoment.isSame(endMoment, "day")) {
            slotQuery.date = {
              $gte: startDateFormatted,
              $lte: endDateFormatted
            };
          } else {
            slotQuery.date = startDateFormatted;
          }

          console.log("Slot query:", JSON.stringify(slotQuery, null, 2));

          const slotsToUpdate = await Slot.find(slotQuery).lean();
          console.log(`Found ${slotsToUpdate.length} slots for temporary closure`);

          if (slotsToUpdate.length > 0) {
            console.log("First 3 slots to update:");
            slotsToUpdate.slice(0, 3).forEach((slot, index) => {
              console.log(`${index + 1}:`, {
                id: slot._id,
                date: slot.date,
                status: slot.slot_status,
                time: `${slot.start_time} - ${slot.end_time}`
              });
            });

            const slotIds = slotsToUpdate.map(slot => slot._id);

            const slotsResult = await Slot.updateMany(
              { _id: { $in: slotIds } },
              { $set: { slot_status: "4" } } // Closed status
            );

            slotsUpdated = slotsResult.modifiedCount;
            console.log(`Slots update result:`, slotsResult);
            console.log(`Successfully updated ${slotsUpdated} slots to closed status`);
          }

          // BOOKINGS UPDATE
          console.log("\n--- BOOKINGS UPDATE ---");
          if (academyIds && academyIds.length > 0) {
            let bookingQuery = {
              academy_id: { $in: academyIds },
              booking_status: { $in: [0, 1] }
            };

            // Apply date filter
            if (endDateFormatted && !startMoment.isSame(endMoment, "day")) {
              bookingQuery.booking_date = {
                $gte: startDateFormatted,
                $lte: endDateFormatted
              };
            } else {
              bookingQuery.booking_date = startDateFormatted;
            }

            console.log("Booking query:", JSON.stringify(bookingQuery, null, 2));

            const bookingsToUpdate = await Booking.find(bookingQuery).lean();
            console.log(`Found ${bookingsToUpdate.length} bookings for temporary closure`);

            if (bookingsToUpdate.length > 0) {
              console.log("First 3 bookings to update:");
              bookingsToUpdate.slice(0, 3).forEach((booking, index) => {
                console.log(`${index + 1}:`, {
                  id: booking._id,
                  booking_id: booking.booking_id,
                  date: booking.booking_date,
                  status: booking.booking_status,
                  user_phone: booking.user_phone_number
                });
              });

              const bookingIds = bookingsToUpdate.map(booking => booking._id);

              const bookingsResult = await Booking.updateMany(
                { _id: { $in: bookingIds } },
                { $set: { booking_status: 3 } } // Temporarily cancelled status
              );

              bookingsRescheduled = bookingsResult.modifiedCount;
              console.log(`Bookings update result:`, bookingsResult);
              console.log(`Successfully rescheduled ${bookingsRescheduled} bookings`);
            }
          }
        }

      } catch (queryError) {
        console.error("Error in query execution:", queryError);
        throw queryError;
      }

      console.log("\n=== FINAL RESULTS ===");
      console.log(`Slots updated: ${slotsUpdated}`);
      console.log(`Bookings rescheduled: ${bookingsRescheduled}`);

      // Send notifications asynchronously
      if (bookingsRescheduled > 0) {
        console.log("Sending reschedule notifications...");
        sendRescheduleNotificationsAsync(branch_id, closureMessage, closureType, startDateFormatted, endDateFormatted)
          .catch(error => console.error("Notification error:", error));
      }

      console.log("=== BRANCH UPDATE DEBUG END ===\n");

      return res.status(200).json({
        statusCode: 201,
        message: `${closureMessage}. ${slotsUpdated} slots disabled and ${bookingsRescheduled} bookings rescheduled.`,
        closure_type: closureType,
        slots_disabled: slotsUpdated,
        bookings_rescheduled: bookingsRescheduled,
        closure_period: { start_date: startDateFormatted, end_date: endDateFormatted || null }
      });

    } else {
      // BRANCH REOPENING
      console.log("\n=== BRANCH REOPENING ===");
      const previousBranchData = await branchModel.findById(branch_id);

      if (!previousBranchData) {
        return res.status(404).json({
          statusCode: 404,
          message: "Branch not found."
        });
      }

      console.log("Previous branch data:", {
        closure_type: previousBranchData.closure_type,
        closure_start_date: previousBranchData.closure_start_date,
        closure_end_date: previousBranchData.closure_end_date
      });

      if (!previousBranchData.closure_type) {
        return res.status(400).json({
          statusCode: 400,
          message: "Branch was not previously closed."
        });
      }

      // Only clear closure-related fields, do NOT touch slots or bookings
      await branchModel.findByIdAndUpdate(branch_id, {
        closure_start_date: null,
        closure_end_date: null,
        closure_type: null
      });

      console.log("Branch reopened successfully");
      console.log("=== BRANCH UPDATE DEBUG END ===\n");

      return res.status(200).json({
        statusCode: 201,
        message: `Branch opened successfully.`,
        closure_type: null,
        note: "Slots and bookings remain unchanged."
      });
    }

  } catch (error) {
    console.error("=== ERROR IN BRANCH UPDATE ===");
    console.error("Error updating branch status:", error);
    console.error("Stack trace:", error.stack);
    return res.status(500).json({
      statusCode: 500,
      message: "Something went wrong.",
      error: error.message
    });
  }
};

// Optimized async notification function
export const sendRescheduleNotificationsAsync = async (branch_id, closureMessage, closureType, start_date, end_date) => {
  console.log("startdate", start_date)
  console.log("enddate", end_date)
  console.log("closureType", closureType)
  try {
    console.log(`Starting async notifications for branch ${branch_id} closure: ${closureMessage}`);
    const academyIds = await getAcademyIdsByBranch(branch_id);
    console.log("academyIds", academyIds)


    let startMoment = moment(start_date, "DD-MM-YYYY");
    if (!startMoment.isValid()) throw new Error("Invalid start date");

    let bookingQuery = {
      academy_id: { $in: academyIds },
      booking_status: 4, // declined bookings
    };

    if (end_date) {
      let endMoment = moment(end_date, "DD-MM-YYYY");
      if (!endMoment.isValid()) throw new Error("Invalid end date");

      if (startMoment.isSame(endMoment, "day")) {
        // Same day
        bookingQuery.booking_date = startMoment.format("DD-MM-YYYY");
      } else {
        // Range
        bookingQuery.booking_date = {
          $gte: startMoment.format("DD-MM-YYYY"),
          $lte: endMoment.format("DD-MM-YYYY"),
        };
      }
    } else {
      // No end date → all bookings from start date onwards
      bookingQuery.booking_date = { $gte: startMoment.format("DD-MM-YYYY") };
    }

    const bookingsCursor = await Booking.find(bookingQuery)

      .populate("user_id", "student_first_name student_last_name student_email")
      .populate("vendor_id", "academy_name")
      .populate("subcategory_id", "subcategory_name")
      .cursor();

    console.log("bookngsssssssssssssssssssss", bookingsCursor)

    let processedCount = 0;
    const batchSize = 50; // Process in batches
    let batch = [];

    for (let booking = await bookingsCursor.next(); booking != null; booking = await bookingsCursor.next()) {
      batch.push(booking);
      if (batch.length >= batchSize) {
        await processBatchNotifications(batch, closureMessage);
        processedCount += batch.length;
        batch = [];

        // Small delay to prevent overwhelming external services
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    // Process remaining bookings
    if (batch.length > 0) {
      console.log(`Processing final batch of ${batch} bookings`);
      console.log("trwss", closureMessage);
      await processBatchNotifications(batch, closureMessage);
      processedCount += batch.length;
    }

    console.log(`Processed ${processedCount} reschedule notifications`);

  } catch (error) {
    console.error("Error in async notifications:", error);
  }
};

// Process notifications in batches
const processBatchNotifications = async (bookings, closureMessage) => {
  const notificationPromises = bookings.map(async (booking) => {
    try {
      const {
        booking_id,
        user_id: user,
        vendor_id: vendor,
        user_phone_number,
        subcategory_id: subcategory
      } = booking;

      const studentName = [user?.student_first_name, user?.student_last_name]
        .filter(Boolean)
        .join(" ");
      const userEmail = user?.student_email;
      const academicName = vendor?.academy_name;
      const subcategoryName = subcategory?.subcategory_name || "Activity";

      // Send both communication and notification concurrently
      await Promise.all([
        sendBookingCommunication("cancelled", {
          userPhone: user_phone_number,
          userEmail,
          studentName,
          subcategoryName,
          academicName,
          booking_id,
          closure_reason: closureMessage
        }),
        sendNotification(
          user._id,
          "Student",
          "🔄 Booking Declined",
          "Branch Closure",
          `Your Skillorea session has been declined due to branch closure. Reason: ${closureMessage}`
        )
      ]);

    } catch (error) {
      console.error(`Error processing notification for booking ${booking.booking_id}:`, error);
    }
  });

  // Wait for all notifications in this batch to complete
  await Promise.allSettled(notificationPromises);
};

const getAcademyIdsByBranch = async (branch_id) => {
  try {
    // You need to implement this based on your data structure
    // This could be from a Vendorclub collection or similar
    const academies = await Vendorclub.find({ branch_id }).select('_id');
    return academies.map(academy => academy._id);
  } catch (error) {
    console.error("Error fetching academy IDs:", error);
    return [];
  }
};

// Helper function to send reschedule notifications


const checkAndReopenShops = async () => {
  try {
    const today = moment().startOf("day").toDate();

    // Find branches that should be reopened today
    const branchesToReopen = await branchModel.find({
      closure_end_date: { $exists: true, $ne: null, $lte: today }
    });

    let reopenedCount = 0;

    for (const branch of branchesToReopen) {
      try {
        await branchModel.findByIdAndUpdate(branch._id, {
          $set: {
            closure_start_date: null,
            closure_end_date: null,
            closure_type: null
          }
        });

        reopenedCount++;
      } catch (error) {
        console.error(`Error reopening branch ${branch._id}:`, error);
      }
    }

    console.log(`✅ ${reopenedCount} branches reopened`);
  } catch (error) {
    console.error("Error in branch reopening cron job:", error);
  }
};


export const startShopReopeningCron = () => {
  // Run every day at 12:01 AM
  cron.schedule('1 0 * * *', checkAndReopenShops, {
    timezone: 'Asia/Kolkata' // Adjust timezone as needed
  });


  // Optional: Also run at server startup to catch any missed reopenings
  checkAndReopenShops();
};

// Alternative: More frequent checks (every hour)
const startFrequentShopReopeningCron = () => {
  // Run every hour at minute 0
  cron.schedule('0 * * * *', checkAndReopenShops, {
    timezone: 'Asia/Kolkata'
  });

  checkAndReopenShops();
};

export const getBookingStats = async (req, res) => {
  try {
    const now = new Date();
    console.log('Current date:', now);

    // Helper function to format date as DD-MM-YYYY (matching your database format)
    const formatDate = (date) => {
      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const year = date.getFullYear();
      return `${day}-${month}-${year}`;
    };

    // Today
    const todayString = formatDate(now);
    console.log('Today in DD-MM-YYYY:', todayString);

    // Current year range
    const startOfYear = new Date(now.getFullYear(), 0, 1); // Jan 1
    const endOfYear = new Date(now.getFullYear(), 11, 31); // Dec 31

    // Current month range
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1); // 1st of month
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0); // Last day of month

    // This week range (Sunday to Saturday)
    const startOfThisWeek = new Date(now);
    startOfThisWeek.setDate(now.getDate() - now.getDay()); // Sunday
    const endOfThisWeek = new Date(startOfThisWeek);
    endOfThisWeek.setDate(startOfThisWeek.getDate() + 6); // Saturday

    // Last week range
    const startOfLastWeek = new Date(startOfThisWeek);
    startOfLastWeek.setDate(startOfLastWeek.getDate() - 7);
    const endOfLastWeek = new Date(startOfLastWeek);
    endOfLastWeek.setDate(startOfLastWeek.getDate() + 6);

    // Format all dates in DD-MM-YYYY format
    const currentYearStartString = formatDate(startOfYear);
    const currentYearEndString = formatDate(endOfYear);

    const currentMonthStartString = formatDate(startOfMonth);
    const currentMonthEndString = formatDate(endOfMonth);

    const thisWeekStartString = formatDate(startOfThisWeek);
    const thisWeekEndString = formatDate(endOfThisWeek);

    const lastWeekStartString = formatDate(startOfLastWeek);
    const lastWeekEndString = formatDate(endOfLastWeek);

    console.log('=== DATE RANGES FOR QUERIES (DD-MM-YYYY) ===');
    console.log('Today:', todayString);
    console.log('Year range:', currentYearStartString, 'to', currentYearEndString);
    console.log('Month range:', currentMonthStartString, 'to', currentMonthEndString);
    console.log('This week:', thisWeekStartString, 'to', thisWeekEndString);
    console.log('Last week:', lastWeekStartString, 'to', lastWeekEndString);

    // Queries
    const totalCount = await Booking.countDocuments();
    console.log('Total bookings:', totalCount);

    // Today count
    const todayCount = await Booking.countDocuments({
      booking_date: todayString
    });
    console.log('Today count query:', { booking_date: todayString });
    console.log('Today count result:', todayCount);

    // IMPORTANT: For string comparison with DD-MM-YYYY format, we need to be careful
    // Since string comparison won't work correctly for dates in DD-MM-YYYY format
    // We'll use regex pattern matching for year, month, and week queries

    // Current year count - match all dates with 2025 as year
    const currentYearCount = await Booking.countDocuments({
      booking_date: { $regex: `-${now.getFullYear()}$` } // ends with -2025
    });
    console.log('Year count result:', currentYearCount);

    // Current month count - match pattern DD-10-2025
    const currentMonthPattern = `-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}$`;
    const currentMonthCount = await Booking.countDocuments({
      booking_date: { $regex: currentMonthPattern }
    });
    console.log('Month pattern:', currentMonthPattern);
    console.log('Month count result:', currentMonthCount);

    const currentMonthApprovedCount = await Booking.countDocuments({
      booking_date: { $regex: currentMonthPattern },
      booking_status: 1,
    });
    console.log('Month approved count result:', currentMonthApprovedCount);

    // For weekly counts, we need a different approach since string comparison doesn't work well with DD-MM-YYYY
    // We'll get all dates and filter in JavaScript (not ideal for large datasets, but works for now)
    const allBookings = await Booking.find().select('booking_date');

    // Helper function to parse DD-MM-YYYY string to Date object
    const parseBookingDate = (dateStr) => {
      const [day, month, year] = dateStr.split('-').map(Number);
      return new Date(year, month - 1, day);
    };

    // This week count
    const thisWeekCount = allBookings.filter(booking => {
      const bookingDate = parseBookingDate(booking.booking_date);
      return bookingDate >= startOfThisWeek && bookingDate <= endOfThisWeek;
    }).length;

    // Last week count
    const lastWeekCount = allBookings.filter(booking => {
      const bookingDate = parseBookingDate(booking.booking_date);
      return bookingDate >= startOfLastWeek && bookingDate <= endOfLastWeek;
    }).length;

    console.log('This week count result:', thisWeekCount);
    console.log('Last week count result:', lastWeekCount);

    let weekPercentage = 0;
    if (lastWeekCount > 0) {
      weekPercentage = ((thisWeekCount - lastWeekCount) / lastWeekCount) * 100;
    } else if (thisWeekCount > 0) {
      weekPercentage = 100;
    }

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Booking stats retrieved successfully",
      data: {
        totalCount,
        todayCount,
        currentYearCount,
        currentMonthCount,
        currentMonthApprovedCount,
        thisWeekCount,
        lastWeekCount,
        weekPercentage: Number(weekPercentage.toFixed(2)),
      },
    });
  } catch (error) {
    console.error("Error in getBookingStats:", error);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error",
      error: error.message,
    });
  }
};




export const deleteSlotsMultiple = async (req, res) => {
  try {
    let { slot_ids } = req.body;

    // 🔹 Validation
    if (!slot_ids || !Array.isArray(slot_ids) || slot_ids.length === 0) {
      return res.status(400).json({
        statusCode: 400,
        message: "slot_ids array is required and cannot be empty."
      });
    }

    // Convert IDs
    const slotObjectIds = slot_ids.map(id => new mongoose.Types.ObjectId(id));

    // Fetch all slots
    const slotsToDelete = await Slot.find({ _id: { $in: slotObjectIds } }).lean();

    if (slotsToDelete.length === 0) {
      return res.status(404).json({
        statusCode: 404,
        message: "No slots found with the provided IDs."
      });
    }

    if (slotsToDelete.length !== slot_ids.length) {
      return res.status(400).json({
        statusCode: 400,
        message: `Only ${slotsToDelete.length} out of ${slot_ids.length} slots found.`
      });
    }

    // 🔹 Extract reference values
    const reference = slotsToDelete[0];
    const { date: referenceDate, academy_id, branch_id } = reference;

    // ✅ Validate all slots belong to same date, academy, and branch
    const invalidSlots = slotsToDelete.filter(slot =>
      slot.date !== referenceDate ||
      slot.academy_id.toString() !== academy_id.toString() ||
      slot.branch_id.toString() !== branch_id.toString()
    );

    if (invalidSlots.length > 0) {
      return res.status(400).json({
        statusCode: 400,
        message: "All slots must belong to the same date, academy, and branch."
      });
    }

    // 🔹 Current time
    const now = moment();

    // ✅ Only keep future slots
    const futureSlots = slotsToDelete.filter(slot => {
      if (!slot.date || !slot.start_time) return false;
      let slotMoment;
      if (slot.start_time.includes("AM") || slot.start_time.includes("PM")) {
        slotMoment = moment(`${slot.date} ${slot.start_time}`, "DD-MM-YYYY hh:mm A");
      } else {
        slotMoment = moment(`${slot.date} ${slot.start_time}`, "DD-MM-YYYY HH:mm");
      }
      return slotMoment.isValid() && slotMoment.isAfter(now);
    });

    if (futureSlots.length === 0) {
      return res.status(400).json({
        statusCode: 400,
        message: "No future slots found. Past slots cannot be deleted."
      });
    }

    // ✅ Check for bookings
    const futureSlotIds = futureSlots.map(slot => slot._id);

    console.log("futureSlotIds", futureSlotIds)

    const existingBookings = await Booking.find({
      slotId: { $in: futureSlotIds },
      booking_status: { $in: [0, 1] } // active bookings
    }).lean();
    console.log("existingBookings", existingBookings)

    if (existingBookings.length > 0) {
      return res.status(400).json({
        statusCode: 400,
        message: `Cannot delete slots. ${existingBookings.length} bookings already exist for the selected slots.`,
        booked_slots: existingBookings.map(b => b.slot_id)
      });
    }

    // ✅ If no bookings, disable slots
    const updateResult = await Slot.updateMany(
      { _id: { $in: futureSlotIds } },
      { $set: { slot_status: "3" } }
    );

    return res.status(201).json({
      statusCode: 201,
      message: `Successfully disabled ${updateResult.modifiedCount} future slots for ${referenceDate}.`,
      slots_disabled: updateResult.modifiedCount,
      academy_id,
      branch_id,
      date: referenceDate
    });

  } catch (error) {
    console.error("Error deleting slots:", error);
    return res.status(501).json({
      statusCode: 501,
      message: "Something went wrong while deleting slots.",
      error: error.message
    });
  }
};






export const slotEdit = async (req, res) => {
  try {
    const { id, start_time, end_time } = req.body;

    // Validation
    if (!id) {
      return res.status(400).json({
        statusCode: 400,
        message: "Slot ID is required."
      });
    }

    if (!start_time || !end_time) {
      return res.status(400).json({
        statusCode: 400,
        message: "start_time and end_time are required."
      });
    }

    // Check if slot exists
    const existingSlot = await Slot.findById(id);
    if (!existingSlot) {
      return res.status(404).json({
        statusCode: 404,
        message: "Slot not found."
      });
    }

    // ✅ Check for any active bookings
    const slotObjectId = new mongoose.Types.ObjectId(id);
    const existingBooking = await Booking.findOne({
      slotId: slotObjectId,
      booking_status: { $in: [0, 1] } // Active bookings
    });

    if (existingBooking) {
      return res.status(400).json({
        statusCode: 400,
        message: "Cannot edit this slot. It has active bookings that need to be rescheduled or cancelled first."
      });
    }

    // Check if slot status is 2 (booked/unavailable)
    if (existingSlot.slot_status === "2") {
      return res.status(400).json({
        statusCode: 400,
        message: "Slot is not available for editing."
      });
    }

    const existingSlotDate = existingSlot.date;

    // Helper functions
    const convertTo24Hour = (time) => moment(time, ["h:mm A", "HH:mm"]).format("HH:mm");
    const timesOverlap = (start1, end1, start2, end2) => {
      const start1_24 = convertTo24Hour(start1);
      const end1_24 = convertTo24Hour(end1);
      const start2_24 = convertTo24Hour(start2);
      const end2_24 = convertTo24Hour(end2);
      return (start1_24 < end2_24) && (end1_24 > start2_24);
    };

    // Validate times
    const startMoment = moment(start_time, ["h:mm A", "HH:mm"]);
    const endMoment = moment(end_time, ["h:mm A", "HH:mm"]);

    if (!startMoment.isValid() || !endMoment.isValid()) {
      return res.status(400).json({
        statusCode: 400,
        message: "Invalid time format. Please use formats like '10:00 AM' or '14:00'."
      });
    }

    if (startMoment.isSameOrAfter(endMoment)) {
      return res.status(400).json({
        statusCode: 400,
        message: "Start time must be before end time."
      });
    }

    const durationMinutes = endMoment.diff(startMoment, "minutes");
    if (durationMinutes < 30) {
      return res.status(400).json({
        statusCode: 400,
        message: "Slot duration must be at least 30 minutes."
      });
    }

    // Branch checks
    const branchInfo = await branchModel.findById(existingSlot.branch_id);
    if (!branchInfo) {
      return res.status(404).json({
        statusCode: 404,
        message: "Associated branch not found."
      });
    }

    // Branch closure validation
    if (branchInfo.closure_type) {
      const slotDateMoment = moment(existingSlotDate, "DD-MM-YYYY");
      const closureStartMoment = moment(branchInfo.closure_start_date, "DD-MM-YYYY");

      if (branchInfo.closure_type === "indefinite" && slotDateMoment.isSameOrAfter(closureStartMoment, "day")) {
        return res.status(400).json({
          statusCode: 400,
          message: "Cannot edit slot. Branch is closed indefinitely from " + branchInfo.closure_start_date
        });
      }

      if (branchInfo.closure_type === "temporary" && branchInfo.closure_end_date) {
        const closureEndMoment = moment(branchInfo.closure_end_date, "DD-MM-YYYY");
        if (slotDateMoment.isBetween(closureStartMoment, closureEndMoment, "day", "[]")) {
          return res.status(400).json({
            statusCode: 400,
            message: `Cannot edit slot. Branch is closed from ${branchInfo.closure_start_date} to ${branchInfo.closure_end_date}`
          });
        }
      }
    }

    // Available days
    if (branchInfo.available_days && branchInfo.available_days.length > 0) {
      const slotDateMoment = moment(existingSlotDate, "DD-MM-YYYY");
      const dayOfWeek = slotDateMoment.format("ddd").toUpperCase();
      if (!branchInfo.available_days.includes(dayOfWeek)) {
        return res.status(400).json({
          statusCode: 400,
          message: `Branch is not available on ${dayOfWeek}. Available days: ${branchInfo.available_days.join(', ')}`
        });
      }
    }

    // Branch timings
    if (branchInfo.open_time && branchInfo.close_time) {
      const slotStart24 = convertTo24Hour(start_time);
      const slotEnd24 = convertTo24Hour(end_time);
      const branchOpen24 = convertTo24Hour(branchInfo.open_time);
      const branchClose24 = convertTo24Hour(branchInfo.close_time);

      if (slotStart24 < branchOpen24 || slotEnd24 > branchClose24) {
        return res.status(400).json({
          statusCode: 400,
          message: `Slot timing must be within branch operating hours: ${branchInfo.open_time} - ${branchInfo.close_time}`
        });
      }
    }

    // Check conflicts with other slots
    const conflictingSlots = await Slot.find({
      _id: { $ne: id },
      vendor_id: existingSlot.vendor_id,
      academy_id: existingSlot.academy_id,
      branch_id: existingSlot.branch_id,
      date: existingSlotDate,
      slot_status: { $in: ["1", "2"] }
    });

    for (const slot of conflictingSlots) {
      if (timesOverlap(start_time, end_time, slot.start_time, slot.end_time)) {
        return res.status(400).json({
          statusCode: 400,
          message: `Time conflict detected. Slot overlaps with existing slot: ${slot.start_time} - ${slot.end_time}`
        });
      }
    }

    // Update slot
    const updatedSlot = await Slot.findByIdAndUpdate(
      id,
      { start_time, end_time, updated_at: new Date() },
      { new: true }
    );

    return res.status(201).json({
      statusCode: 201,
      message: "Slot updated successfully.",
      data: updatedSlot
    });

  } catch (error) {
    console.error("Error updating slot:", error);
    return res.status(501).json({
      statusCode: 501,
      message: "Something went wrong.",
      error: error.message
    });
  }
};






export const cancelBooking = async (req, res) => {
  try {
    const { booking_id } = req.body;

    if (!booking_id) {
      return res.status(400).json({
        statusCode: 400,
        message: "booking_id is required",
      });
    }

    // 🔄 Update booking status to cancelled
    const updatedBooking = await Booking.findOneAndUpdate(
      { booking_id },
      { $set: { booking_status: 3 } },
      { new: true }
    )
      .populate("user_id", "student_first_name student_last_name mobile_number student_email")
      .populate("vendor_id", "academy_name mobile_number email");

    if (!updatedBooking) {
      return res.status(404).json({
        statusCode: 404,
        message: "Booking not found",
      });
    }

    const {
      user_id: user,
      vendor_id: vendor,
      booking_date,
      slot_time,
    } = updatedBooking;


    const userId = user?._id;
    const studentName = [user?.student_first_name, user?.student_last_name].filter(Boolean).join(" ");
    const userEmail = user?.student_email;
    const userPhone = user?.mobile_number || updatedBooking.user_phone_number;
    const academicName = vendor?.academy_name;

    // 📢 Send cancellation communication
    await sendBookingCommunication("cancelled", {
      userPhone,
      userEmail,
      studentName,
      academicName,
      booking_id,
      booking_date,
      slot_time,
    });

    // 🔔 Send notification
    await sendNotification(
      userId,
      "Student",
      "❌ Bookings",
      "Cancelled Bookings",
      `❌ Your booking at ${academicName} on ${booking_date} at ${slot_time} has been cancelled.`
    );

    return res.status(201).json({
      statusCode: 201,
      message: "Booking cancelled successfully",
      data: updatedBooking,
    });
  } catch (error) {
    console.error("Error cancelling booking:", error);
    return res.status(501).json({
      statusCode: 501,
      message: "Server error while cancelling booking",
      error: error.message || error,
    });
  }
};


export const getAvailableSlotsforVendor = async (req, res) => {
  try {
    const { vendor_id, subcategory_id, academy_id } = req.body;

    if (!vendor_id || !subcategory_id || !academy_id) {
      return res.status(404).json({
        statusCode: 404,
        message: "vendor_id, subcategory_id, and academy_id are required.",
      });
    }

    // ✅ Step 1: Get academy details to find branch_id
    const academy = await clubModel.findById(academy_id).select("branch_id");
    if (!academy) {
      return res.status(404).json({
        statusCode: 404,
        message: "Academy not found",
      });
    }

    const matchQuery = {
      vendor_id: new mongoose.Types.ObjectId(vendor_id),
      subcategory_id: new mongoose.Types.ObjectId(subcategory_id),
      academy_id: new mongoose.Types.ObjectId(academy_id),
      branch_id: academy.branch_id,
      slot_status: { $in: ["1", "2"] },
    };

    // ✅ Step 2: Fetch slots + subcategory banner
    const [availableDates, subcategory] = await Promise.all([
      Slot.aggregate([
        { $match: matchQuery },
        {
          $group: {
            _id: "$date",
            slots: {
              $push: {
                _id: "$_id",
                start_time: "$start_time",
                end_time: "$end_time",
                slot_status: "$slot_status",
              },
            },
          },
        },
        {
          $project: {
            _id: 0,
            date: "$_id",
            slots: {
              $map: {
                input: "$slots",
                as: "slot",
                in: {
                  slot_id: "$$slot._id",
                  slot: {
                    $concat: ["$$slot.start_time", " - ", "$$slot.end_time"],
                  },
                  slot_status: "$$slot.slot_status",
                },
              },
            },
          },
        },
        { $sort: { date: 1 } },
      ]),
      Category.findById(subcategory_id).select("banner_image"),
    ]);

    if (!availableDates.length) {
      return res.status(404).json({
        statusCode: 404,
        message:
          "No available dates found for the given vendor, category, and academy.",
      });
    }

    const now = moment();
    const todayStr = now.format("DD-MM-YYYY");

    // ✅ Step 3: Collect all slotIds to check booking status
    const allSlotIds = availableDates.flatMap((d) =>
      d.slots.map((s) => s.slot_id)
    );

    const bookings = await Booking.find({
      slotId: { $in: allSlotIds },
    }).select("slotId booking_status");

    const bookingStatusMap = {};
    bookings.forEach((b) => {
      bookingStatusMap[b.slotId.toString()] = b.booking_status;
    });

    // ✅ Step 4: Filter and map slots + include booking_status
    const filteredDates = availableDates
      .map((d) => {
        const updatedSlots = d.slots
          .filter((slot) => {
            if (d.date === todayStr) {
              const slotEnd = moment(slot.slot.split(" - ")[1], "hh:mm A");
              return slotEnd.isAfter(now);
            }
            return true;
          })
          .map((slot) => {
            const [start, end] = slot.slot.split(" - ");
            const startTime = moment(start, "hh:mm A");
            const endTime = moment(end, "hh:mm A");
            const durationMinutes = moment
              .duration(endTime.diff(startTime))
              .asMinutes();

            return {
              ...slot,
              no_of_hours: (durationMinutes / 60).toFixed(2),
              booking_status: bookingStatusMap[slot.slot_id.toString()] || 0, // default 0 if no booking found
            };
          });

        return { ...d, slots: updatedSlots };
      })
      .filter((d) => d.slots.length > 0);

    // ✅ Step 5: Static no_of_days
    const noOfDays = 1;

    return res.status(200).json({
      statusCode: 201,
      message: "Available dates with time ranges fetched successfully.",
      no_of_days: noOfDays,
      data: filteredDates,
    });
  } catch (error) {
    console.error("Error fetching available dates:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Server error while fetching available dates.",
      error: error.message,
    });
  }
};


// export const getAvailableSlotsforVendor= async (req, res) => {
//   try {
//     const { vendor_id, subcategory_id, academy_id } = req.body;

//     if (!vendor_id || !subcategory_id || !academy_id) {
//       return res.status(404).json({
//         statusCode: 404,
//         message: "vendor_id, subcategory_id, and academy_id are required.",
//       });
//     }

//     // ✅ Step 1: Get academy details to find branch_id
//     const academy = await clubModel.findById(academy_id).select("branch_id");
//     if (!academy) {
//       return res.status(404).json({
//         statusCode: 404,
//         message: "Academy not found",
//       });
//     }

//     const matchQuery = {
//       vendor_id: new mongoose.Types.ObjectId(vendor_id),
//       subcategory_id: new mongoose.Types.ObjectId(subcategory_id),
//       academy_id: new mongoose.Types.ObjectId(academy_id),
//       branch_id: academy.branch_id,
//       slot_status: { $in: ["1", "2"] },
//     };

//     const [availableDates, subcategory] = await Promise.all([
//       Slot.aggregate([
//         { $match: matchQuery },
//         {
//           $group: {
//             _id: "$date",
//             slots: {
//               $push: {
//                 _id: "$_id",
//                 start_time: "$start_time",
//                 end_time: "$end_time",
//                 slot_status: "$slot_status",
//               },
//             },
//           },
//         },
//         {
//           $project: {
//             _id: 0,
//             date: "$_id",
//             slots: {
//               $map: {
//                 input: "$slots",
//                 as: "slot",
//                 in: {
//                   slot_id: "$$slot._id",
//                   slot: {
//                     $concat: ["$$slot.start_time", " - ", "$$slot.end_time"],
//                   },
//                   slot_status: "$$slot.slot_status",
//                 },
//               },
//             },
//           },
//         },
//         { $sort: { date: 1 } },
//       ]),
//       Category.findById(subcategory_id).select("banner_image"),
//     ]);

//     if (!availableDates.length) {
//       return res.status(404).json({
//         statusCode: 404,
//         message:
//           "No available dates found for the given vendor, category, and academy.",
//       });
//     }

//     const now = moment();
//     const todayStr = now.format("DD-MM-YYYY");

//     // ✅ Step 2: Filter slots (today -> remove past slots) & add per-slot no_of_hours
//     const filteredDates = availableDates
//       .map((d) => {
//         const updatedSlots = d.slots
//           .filter((slot) => {
//             if (d.date === todayStr) {
//               const slotEnd = moment(slot.slot.split(" - ")[1], "hh:mm A");
//               return slotEnd.isAfter(now); // only future slots for today
//             }
//             return true; // future dates keep all slots
//           })
//           .map((slot) => {
//             const [start, end] = slot.slot.split(" - ");
//             const startTime = moment(start, "hh:mm A");
//             const endTime = moment(end, "hh:mm A");
//             const durationMinutes = moment
//               .duration(endTime.diff(startTime))
//               .asMinutes();
//             return {
//               ...slot,
//               no_of_hours: (durationMinutes / 60).toFixed(2),
//             };
//           });

//         return { ...d, slots: updatedSlots };
//       })
//       .filter((d) => d.slots.length > 0);

//     // ✅ Step 3: no_of_days static 1
//     const noOfDays = 1;

//     return res.status(200).json({
//       statusCode: 201,
//       message: "Available dates with time ranges fetched successfully.",
//       banner_images: subcategory?.banner_image || [],
//       no_of_days: noOfDays,
//       data: filteredDates,
//     });
//   } catch (error) {
//     console.error("Error fetching available dates:", error);
//     return res.status(500).json({
//       statusCode: 500,
//       message: "Server error while fetching available dates.",
//       error: error.message,
//     });
//   }
// };
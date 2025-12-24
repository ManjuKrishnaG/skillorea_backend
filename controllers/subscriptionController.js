import Subscription from "../models/SubscriptionModel/SubscriptionModel.js";
import cron from "node-cron";

// Validation Functions
const validateEmail = (email) => {
  const regex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return regex.test(email);
};

const validateMobile = (mobile) => {
  const regex = /^[6-9][0-9]{9}$/;
  return regex.test(mobile);
};

const validateIfsc = (ifsc) => {
  const regex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
  return regex.test(ifsc);
};

const validateBankAccountNumber = (bank_account_number) => {
  const regex = /^[0-9]{9,18}$/;
  return regex.test(bank_account_number);
};

const validatePan = (pan) => {
  const regex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
  return regex.test(pan);
};

const validateAadhaar = (aadhaar) => {
  const regex = /^[0-9]{12}$/;
  return regex.test(aadhaar);
};

const validateZipcode = (zipcode) => {
  const regex = /^[1-9][0-9]{5}$/;
  return regex.test(zipcode);
};

const validateText = (text) => {
  return text && text.trim().length > 0;
};

// Cron Job for Subscription Status Update
cron.schedule("* * * * *", async () => {
  try {
    // Find subscriptions that are active for more than 1 minute
    const subscriptions = await Subscription.find({
      status: "active",
      createdAt: { $lt: new Date(Date.now() - 1 * 60 * 1000) }, // 1 minute ago
    });

    subscriptions.forEach(async (subscription) => {
      // Update the status of these subscriptions to inactive
      subscription.status = "inactive";
      await subscription.save();
   
    });
  } catch (error) {
    console.error("Error while updating subscriptions:", error.message);
  }
});

// Create Subscription Function
export const createSubscription = async (req, res) => {
  try {
    const {
      name,
      email,
      student_mobile_number,
      parent_mobile_number,
      address,
      country,
      state,
      city,
      zipcode,
      bank_account_number,
      ifsc_code,
      branch_location,
      pan_number,
      aadhaar_number,
    } = req.body;

    const pan_image_front = req.uploadedFiles["pan_image_front"] || null;
    const pan_image_back = req.uploadedFiles["pan_image_back"] || null;
    const aadhaar_image_front =
      req.uploadedFiles["aadhaar_image_front"] || null;
    const aadhaar_image_back = req.uploadedFiles["aadhaar_image_back"] || null;

    if (
      !name ||
      !email ||
      !student_mobile_number ||
      !parent_mobile_number ||
      !address ||
      !country ||
      !state ||
      !city ||
      !zipcode ||
      !bank_account_number ||
      !ifsc_code ||
      !branch_location ||
      !pan_number ||
      !aadhaar_number ||
      !pan_image_front ||
      !pan_image_back ||
      !aadhaar_image_front ||
      !aadhaar_image_back
    ) {
      return res.status(400).json({
        error: "Validation Error",
        message: "All fields are required.",
      });
    }

    // Validation Checks
    if (!validateText(name)) {
      return res.status(400).json({
        error: "Invalid name",
        message: "Name is required and cannot be empty.",
      });
    }

    if (!validateEmail(email)) {
      return res.status(400).json({
        error: "Invalid email format",
        message: "Please provide a valid email address.",
      });
    }

    if (!validateMobile(student_mobile_number)) {
      return res.status(400).json({
        error: "Invalid student mobile number",
        message:
          "Student mobile number should be 10 digits, starting from 6-9.",
      });
    }

    if (!validateMobile(parent_mobile_number)) {
      return res.status(400).json({
        error: "Invalid parent mobile number",
        message: "Parent mobile number should be 10 digits, starting from 6-9.",
      });
    }

    if (!validateText(address)) {
      return res.status(400).json({
        error: "Invalid address",
        message: "Address is required and cannot be empty.",
      });
    }

    if (!validateText(country)) {
      return res.status(400).json({
        error: "Invalid country",
        message: "Country is required and cannot be empty.",
      });
    }

    if (!validateText(state)) {
      return res.status(400).json({
        error: "Invalid state",
        message: "State is required and cannot be empty.",
      });
    }

    if (!validateText(city)) {
      return res.status(400).json({
        error: "Invalid city",
        message: "City is required and cannot be empty.",
      });
    }

    if (!validateZipcode(zipcode)) {
      return res.status(400).json({
        error: "Invalid zipcode",
        message: "Zipcode should be a valid 6-digit number.",
      });
    }

    if (!validateBankAccountNumber(bank_account_number)) {
      return res.status(400).json({
        error: "Invalid bank account number",
        message: "Bank account number should contain between 9 and 18 digits.",
      });
    }

    if (!validateIfsc(ifsc_code)) {
      return res.status(400).json({
        error: "Invalid IFSC code",
        message: "IFSC code should be in valid format.",
      });
    }

    if (!validatePan(pan_number)) {
      return res.status(400).json({
        error: "Invalid PAN number",
        message: "PAN number should be in valid format (ABCDE1234F).",
      });
    }

    if (!validateAadhaar(aadhaar_number)) {
      return res.status(400).json({
        error: "Invalid Aadhaar number",
        message: "Aadhaar number should be a valid 12-digit number.",
      });
    }

    // Create Subscription
    const subscription = new Subscription({
      name,
      email,
      student_mobile_number,
      parent_mobile_number,
      address,
      country,
      state,
      city,
      zipcode,
      bank_account_number,
      ifsc_code,
      branch_location,
      pan_number,
      pan_image_front,
      pan_image_back,
      aadhaar_number,
      aadhaar_image_front,
      aadhaar_image_back,
      status: "active", // Set status as active initially
    });

    await subscription.save();

    res.status(201).json({
      message: "Subscription created successfully!",
      data: subscription,
    });
  } catch (error) {
    res.status(400).json({
      error: "Error creating subscription",
      details: error.message,
    });
  }
};

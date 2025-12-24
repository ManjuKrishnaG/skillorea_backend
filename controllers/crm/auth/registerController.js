import mongoose from "mongoose";
import registerModel from "../../../models/crm_models/auth/register.model.js";
import Admin from "../../../models/admin_models/adminModel.js";
import Student from "../../../models/student_models/studentModel.js";
import SuperAdmin from "../../../models/super_admin_model.js";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import dotenv from "dotenv";
import { sendEmail } from "../../../utils/sendEmail.js";
import path from "path";
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { SignUpCommand } from "@aws-sdk/client-cognito-identity-provider";
// import { clientId, clientSecret, cognitoIdentityServiceProvider } from "../../../config/cognito.js";\
import { clientId, clientSecret, cognitoIdentityServiceProvider } from "../../../config/cognito.js";
import { ConfirmSignUpCommand, ResendConfirmationCodeCommand, ForgotPasswordCommand, ConfirmForgotPasswordCommand } from "@aws-sdk/client-cognito-identity-provider";
import { InitiateAuthCommand } from "@aws-sdk/client-cognito-identity-provider";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import { generateResetPasswordEmail } from "../../../utils/ForgotMail.js";
import ActiveSessions from "../../../models/student_models/ActiveSessions.js";

dotenv.config();

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

// SECRET HASH
const generateSecretHash = (username, clientId, clientSecret) => {
  return crypto
    .createHmac("sha256", clientSecret)
    .update(username + clientId)
    .digest("base64");
}


/**
 * Controller for CRM user registration
 * Handles validation, Cognito registration, and database entry creation
 */


export const crm_register = async (req, res) => {

  try {
    const { name, email, password, mobile_number } = req.body;

    // Name Validation
    if (!name || name.length < 3 || !/^[a-zA-Z\s]+$/.test(name)) {

      return res.status(400).json({
        status: false,
        statusCode: 400,
        message: "Name must be at least 3 characters and contain only alphabets",
      });
    }

    // Email Validation
    // Simple email format validation
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        status: false,
        statusCode: 400,
        message: "Invalid email format. Please provide a valid email address.",
      });
    }

    // Normalize the email to lowercase
    const normalizedEmail = email.trim().toLowerCase();


    // Check for existing user with the same email
    const existingEmail = await registerModel.findOne({ email: normalizedEmail });
    if (existingEmail) {
      return res.status(400).json({ statusCode: 401, message: "Email already exists" });
    }


    // Password Validation
    if (!password || password.length < 5 ||
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password)) {
      return res.status(400).json({
        status: false,
        statusCode: 400,
        message: "Password must be at least 5 characters long and contain uppercase, lowercase, and a digit",
      });
    }

    // Mobile number validations
    if (!mobile_number) {

      return res.status(400).json({
        status: false,
        statusCode: 400,
        message: "Mobile number is required.",
      });
    } else if (!validateMobileNumber(mobile_number)) {

      return res.status(400).json({
        status: false,
        statusCode: 400,
        message: "Mobile Number must be exactly 10 digits Indian number starting with 6, 7, 8, or 9.",
      });
    }

    // 3. Check for existing mobile number
    const existingMobile = await registerModel.findOne({ mobile_number });
    if (existingMobile) {
      return res.status(400).json({ statusCode: 401, message: "Mobile number already exists" });
    }

    // Hash Password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Cognito Signup
    try {
      const params = {
        ClientId: clientId,
        SecretHash: generateSecretHash(email, clientId, clientSecret),
        Username: email,
        Password: password, // FIXED: Changed from lowercase 'password' to uppercase 'Password'
        UserAttributes: [
          { Name: "email", Value: email },
          { Name: "phone_number", Value: `+91${mobile_number}` },
          { Name: "name", Value: name },
        ],
      };

      const command = new SignUpCommand(params);
      const cognitoResponse = await cognitoIdentityServiceProvider.send(command);

      if (!cognitoResponse.UserSub) {
        throw new Error("Cognito did not return a UserSub.");
      }

      // Create and save user record
      const registerData = new registerModel({
        cognito_sub: cognitoResponse.UserSub,
        name: name,
        email: normalizedEmail, // Using the normalized email from validation
        password: hashedPassword,
        mobile_number,
      });

      const result = await registerData.save();

      return res.status(201).json({
        status: true,
        statusCode: 201,
        message: "Registration successful",
        data: {
          id: result._id,
          name: result.name,
          email: result.email,
          mobile_number: result.mobile_number,
        }
      });
    } catch (cognitoError) {
      return res.status(400).json({
        status: false,
        statusCode: 401,
        message: "Cognito registration failed",
        error: cognitoError.message
      });
    }
  } catch (error) {
    return res.status(500).json({
      status: false,
      statusCode: 500,
      message: "Registration failed",
      error: error.message,
    });
  }
};

/**
 * Validates a mobile number to ensure it's a valid Indian mobile number
 * @param {string} mobileNumber - The mobile number to validate
 * @returns {boolean} - Whether the mobile number is valid
 */
const validateMobileNumber = (mobileNumber) => {
  const mobilePattern = /^[6789]\d{9}$/;
  return mobilePattern.test(mobileNumber);
};

/**
 * Validates an email address format and domain
 * @param {string} email - The email to validate
 * @returns {Object} - Validation result with isValid flag and normalized email
 */
const validateEmail = (email) => {
  // Basic email regex pattern
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

  // List of allowed domains
  const allowedDomains = [
    "gmail.com", "outlook.com", "yahoo.com", "hotmail.com", "icloud.com",
    "aol.com", "protonmail.com", "zoho.com", "live.com", "edu.com",
    "gov.in", "ac.in", "*.ac.in" // Wildcard for subdomains of ac.in
  ];

  // Normalize the email to lowercase
  const normalizedEmail = email.trim().toLowerCase();

  // Validate the general email format
  if (!emailRegex.test(normalizedEmail)) {
    return { isValid: false, message: "Invalid email format. Please provide a valid email address." };
  }

  // Extract the domain from the email
  const domain = normalizedEmail.split("@")[1];

  // Check if the domain is allowed
  const isDomainAllowed = allowedDomains.some((allowedDomain) => {
    // Check for exact match or wildcard match (e.g., *.ac.in)
    if (allowedDomain.startsWith("*")) {
      return domain.endsWith(allowedDomain.slice(1)); // Check for wildcard subdomain
    }
    return domain === allowedDomain; // Exact match for allowed domain
  });

  if (!isDomainAllowed) {
    return { isValid: false, message: "Invalid Mail or Domain" };
  }

  return { isValid: true, normalizedEmail };
};


export const crm_confirm_registration = async (req, res) => {
  const { email, confirmationCode } = req.body;

  const params = {
    ClientId: clientId,
    SecretHash: generateSecretHash(email, clientId, clientSecret),
    Username: email,
    ConfirmationCode: confirmationCode,
  };

  try {
    const command = new ConfirmSignUpCommand(params);
    const response = await cognitoIdentityServiceProvider.send(command);

    if (!response) {
      return res.status(400).json({ error: "Email not confirmed" });
    }

    // Update and fetch the updated vendor in one shot
    const updateCrm = await registerModel.findOneAndUpdate(
      { email: email },
      { $set: { emailVerified: true } },
      { new: true } // returns the updated document
    );

    if (updateCrm) {

      res.status(201).json({
        statusCode: 201,
        message: "Register successfully! Please Wait For Confirmation",
      });
    } else {
      return res.status(404).json({ error: "Vendor not found" });
    }
  } catch (error) {
    console.error("Error confirming email:", error);
    res.status(400).json({ error: error.message });
  }
};



export const crmLogin = async (req, res) => {
  const { email, password } = req.body;

  try {
    let user = await registerModel.findOne({ email: email });

    if (!user) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Email not registered. Please register to continue.",
      });
    }

    // ✅ Check for approved status
    if (user.emailVerified !== true) {
      return res.status(423).json({
        status: "error",
        statusCode: 423,
        message: "Please Verify your emailId!.",
      });
    }


    // 🔐 Verify password
    const isPasswordMatch = await bcrypt.compare(password, user.password);
    if (!isPasswordMatch) {
      return res.status(401).json({
        statusCode: 401,
        status: "error",
        message: "Invalid credentials - Incorrect password",
      });
    }

    // 🧠 Prepare authentication params for Cognito
    const params = {
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: clientId,
      AuthParameters: {
        USERNAME: email,
        PASSWORD: password,
        SECRET_HASH: generateSecretHash(email, clientId, clientSecret),
      },
    };

    try {
      const command = new InitiateAuthCommand(params);
      const response = await cognitoIdentityServiceProvider.send(command);

      const decodedToken = jwt.decode(response.AuthenticationResult.AccessToken);
      const userId = decodedToken?.sub;

      if (!userId) {
        return res.status(400).json({ message: "User ID not found in token" });
      }

      // 🛠️ Save Cognito sub if not already present
      if (!user.cognito_sub) {
        user.cognito_sub = userId;
        await user.save();
      }

      // 🔁 Clear old sessions
      const existingSessions = await ActiveSessions.find({ userId });
      if (existingSessions.length > 0) {
        await ActiveSessions.deleteMany({ userId });
      }

      // ✨ Create new session
      const sessionId = uuidv4();
      const tokenExpiry = response.AuthenticationResult.ExpiresIn;

      const newSession = new ActiveSessions({
        userId,
        sessionId,
        accessToken: response.AuthenticationResult.AccessToken,
        refreshToken: response.AuthenticationResult.RefreshToken,
        tokenExpiry,
        lastActivity: new Date(),
        createdAt: new Date(),
      });

      await newSession.save();

      // 🍪 Set cookies
      res.cookie("auth_token", response.AuthenticationResult.AccessToken, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 12 * 60 * 60 * 1000,
        path: "/",
      });

      res.cookie("refreshToken", response.AuthenticationResult.RefreshToken, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 12 * 60 * 60 * 1000,
        path: "/",
      });

      // ✅ Final response
      return res.status(200).json({
        status: "success",
        statusCode: 201,
        message: "Login Successful",
        tokens: {
          idToken: response.AuthenticationResult.IdToken,
          accessToken: response.AuthenticationResult.AccessToken,
          refreshToken: response.AuthenticationResult.RefreshToken,
          expiresIn: tokenExpiry,
        },
        userDetails: {
          id: user._id,
          name: user.name,
          email: user.email,
        },
      });

    } catch (authError) {
      return res.status(401).json({
        statusCode: 401,
        status: "error",
        message: "Authentication failed",
        error: authError.message,
      });
    }
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "An unexpected error occurred",
      error: error.message,
    });
  }
};


export const getUserStatus = async (req, res) => {
  const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];

  const sub = req.user.sub

  if (!token) {
    return res.status(401).json({ statusCode: 404, message: "Access denied. No token provided." });
  }

  const crm = await registerModel.findOne({ cognito_sub: sub });
  if (!crm) {
    return res.status(404).json({ statusCode: 400, message: "Crm user not found" });
  }
  const crm_user_id = crm._id.toString()

  const session = await ActiveSessions.findOne({
    userId: registerModel.cognito_sub,
  });





  return res.status(201).json({
    statusCode: 201,
    message: "Access token fetched successfully",
    data: {
      userDetails: {
        crm_user_id: crm._id,
        crm_user_name: crm.name,
        crm_user_email: crm.email,
        crm_user_mobile_number: crm.mobile_number,
        crm_user_profile_image: crm.profile_image,
        crm_user_status: crm.status,
      },
    }
  })


}


export const forgotPasswordSendOtp = async (req, res) => {
  const { email } = req.body;
  try {
    const crm_user = await registerModel.findOne({ email: email })
    if (!crm_user) {
      return res.status(400).json({
        statusCode: 401,
        message: "No user details found"
      })
    }

    const command = new ForgotPasswordCommand({
      ClientId: clientId,
      Username: email,
      SecretHash: generateSecretHash(email, clientId, clientSecret)

    })

    const response = await cognitoIdentityServiceProvider.send(command)
    // console.log(response)
    if (response) {
      return res.status(201).json({
        statusCode: 201,
        message: "OTP sent successfully"
      })
    }

    return res.status(400).json({
      statusCode: 401,
      message: error.message
    })
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      error: error.message
    })
  }
}

export const confirmForgotPassword = async (req, res) => {
  const { otp, email, newPassword } = req.body
  try {
    if (!otp || !email || !newPassword) {
      return res.status(400).json({
        statusCode: 401,
        message: "OTP, email and new password are required"
      })
    }

    const crm_user = await registerModel.findOne({ email: email })
    if (!crm_user) {
      return res.status(400).json({
        statusCode: 400,
        message: "No student details found"
      })
    }
    const crm_user_old_password = await bcrypt.compare(newPassword, crm_user.password)
    if (crm_user_old_password) {
      return res.status(400).json({
        statusCode: 400,
        message: "New password cannot be same as old password"
      });
    }

    const validatePassword = (password) => {
      const passwordPattern = /^(?=(.*[A-Z]))(?=(.*[a-z]))(?=(.*\d))(?=(.*[!@#$%^&*()_+={}\[\]|\\:;,.<>?/-])).{8,15}$/;
      return passwordPattern.test(password);
    };

    if (!validatePassword(newPassword)) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message:
          "Password must be at least 8 characters long, contain an uppercase letter, a number, and a special character.",
      });
    }

    const params = {
      ClientId: clientId,
      SecretHash: generateSecretHash(email, clientId, clientSecret),
      Username: email,
      ConfirmationCode: otp,
      Password: newPassword
    }

    const command = new ConfirmForgotPasswordCommand(params)
    const cognitoResponse = await cognitoIdentityServiceProvider.send(command)
    const bcryptSaltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS);

    if (cognitoResponse) {
      // save new password
      const hashedPassword = await bcrypt.hash(newPassword, bcryptSaltRounds)
      crm_user.password = hashedPassword
      await crm_user.save()
      return res.status(201).json({
        statusCode: 201,
        message: "Password changed successfully"
      })
    }

    return res.status(400).json({
      statusCode: 401,
      message: error.message
    })

  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      error: error.message
    })
  }
}

export const crm_user_edit_pofile = async (req, res) => {
  try {
    const { crm_user_id } = req.body;
    const profile_image = req.files?.profile_image?.[0] || null;


    if (!crm_user_id) {
      return res.send({ statusCode: 401, message: "crm user id required" });
    }


    if (profile_image) {
      const uniqueFilename = `${uuidv4()}${path.extname(profile_image.originalname)}`;
      const uploadParams = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `wellnessandsports/superadmin-vendorclub-profileimage/${uniqueFilename}`,
        Body: profile_image.buffer,
        ContentType: profile_image.mimetype,
      };

      await s3.send(new PutObjectCommand(uploadParams));

      const profilePicUrl = `${process.env.WELLNESS_BASE_URL}/superadmin-vendorclub-profileimage/${uniqueFilename}`;
      await registerModel.findByIdAndUpdate(crm_user_id, { profile_image: profilePicUrl }, { new: true });

    }
    // Return response
    return res.send({
      statusCode: 201,
      message: "Profile Updated successfully"
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ statusCode: 500, message: error.message });
  }
};
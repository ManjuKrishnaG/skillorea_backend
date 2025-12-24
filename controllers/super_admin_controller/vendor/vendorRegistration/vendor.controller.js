import Vendor from "../../../../models/super_admin_models/vendor/vendorRegistration/vendor.model.js";
import Category from "../../../../models/super_admin_models/vendor/category.model.js";
import Vendorclub from "../../../../models/super_admin_models/vendor/club/club.model.js";
import mainCategory from "../../../../models/super_admin_models/vendor/vendorcategory.model.js"
import { AdminDeleteUserCommand, RespondToAuthChallengeCommand, AdminUpdateUserAttributesCommand, AdminSetUserPasswordCommand } from "@aws-sdk/client-cognito-identity-provider";
import Locality from "../../../../models/super_admin_models/vendor/vendorRegistration/locality.model.js"
import SuperAdmin from "../../../../models/super_admin_model.js"
import { sendEmail } from "../../../../utils/sendEmail.js";
import moment from "moment";
import { createCanvas } from 'canvas';
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { v4 as uuidv4 } from "uuid";
import jwkToPem from 'jwk-to-pem';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { SNSClient, PublishCommand } from "@aws-sdk/client-sns";
import path from "path";
import jwt from "jsonwebtoken";
import sharp from "sharp";
import localities from "../../../../models/super_admin_models/vendor/vendorRegistration/locality.model.js";
import VendorMou from "../../../../models/super_admin_models/vendor/mou/mou.model.js";
import District from "../../../../models/DistrictModel.js"
import CreditPoints from "../../../../models/super_admin_models/doctor/studentCredit.model.js";


import crypto from "crypto";
import { SignUpCommand } from "@aws-sdk/client-cognito-identity-provider";
import { ConfirmSignUpCommand, ResendConfirmationCodeCommand } from "@aws-sdk/client-cognito-identity-provider"
import { AdminListUserAuthEventsCommand, GetUserAttributeVerificationCodeCommand, GlobalSignOutCommand, InitiateAuthCommand, RevokeTokenCommand, UpdateUserAttributesCommand, VerifyUserAttributeCommand, ForgotPasswordCommand, ConfirmForgotPasswordCommand, AdminGetUserCommand, ListUsersCommand } from "@aws-sdk/client-cognito-identity-provider";
import ActiveSessions from "../../../../models/student_models/ActiveSessions.js";
import mongoose from "mongoose";

dotenv.config();
import axios from "axios";
import studentModel from "../../../../models/student_models/studentModel.js";
import branchModel from "../../../../models/super_admin_models/vendor/vendorRegistration/branch.model.js";
import { TranslationServiceClient } from "@google-cloud/translate";
import { vendorClientId, vendorClientSecret, vendorCognito_signing_url, vendorCognitoIdentityServiceProvider, vendorUserPoolId } from "../../../../config/Cognito/vendorSports.js";
import Slot from "../../../../models/super_admin_models/vendor/club/slot.model.js";
import Booking from "../../../../models/super_admin_models/vendor/club/bookingclub.model.js";




const credentials = JSON.parse(
  Buffer.from(process.env.GOOGLE_SERVICE_ACCOUNT_KEY_BASE64, "base64").toString("utf8")
);

// Create a TranslationServiceClient instance with explicit authentication
const translationClient = new TranslationServiceClient({ credentials });

const getDistanceFromGoogleAPI = async (userAddress, academyAddress) => {
  const GOOGLE_API_KEY = process.env.GOOGLE_DISTANCE_API_KEY;

  const origin = encodeURIComponent(userAddress);
  const destination = encodeURIComponent(academyAddress);

  const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${origin}&destinations=${destination}&mode=driving&units=metric&key=${GOOGLE_API_KEY}`;

  try {
    const response = await axios.get(url);
    const distanceData = response.data;
    if (
      distanceData.rows &&
      distanceData.rows[0].elements &&
      distanceData.rows[0].elements[0].status === "OK"
    ) {
      return distanceData.rows[0].elements[0].distance.text;
    } else {
      return null;
    }
  } catch (error) {
    console.error("Distance Matrix API error:", error.message);
    return null;
  }
};

// SECRET HASH
const generateSecretHash = (username, clientId, clientSecret) => {
  return crypto
    .createHmac("sha256", clientSecret)
    .update(username + clientId)
    .digest("base64");
}

const snsClient = new SNSClient({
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

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});


export const createVendor = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const {
      vendor_name,
      email,
      password,
      confirmPassword,
      mobile_number,
      academic_name,
      country_id,
      country_name,
      state_id,
      state_name,
      city_id,
      city_name,
      address,
      locality,
      pincode,
      service_options
    } = req.body;

    if (password !== confirmPassword) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ statusCode: 400, message: "Passwords do not match" });
    }

    const existingEmail = await Vendor.findOne({ email }).session(session);
    if (existingEmail) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ statusCode: 400, message: "Email already exists" });
    }

    const existingMobile = await Vendor.findOne({ mobile_number }).session(session);
    if (existingMobile) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ statusCode: 400, message: "Mobile number already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const params = {
      ClientId: vendorClientId,
      SecretHash: generateSecretHash(email, vendorClientId, vendorClientSecret),
      Username: email,
      Password: password,
      UserAttributes: [
        { Name: "email", Value: email },
        { Name: "phone_number", Value: `+91${mobile_number}` },
        { Name: "name", Value: vendor_name },
      ],
    };

    const command = new SignUpCommand(params);
    const cognitoResponse = await vendorCognitoIdentityServiceProvider.send(command);

    if (!cognitoResponse.UserSub) {
      throw new Error("Cognito did not return a UserSub.");
    }

    const imageRef = await generateProfileImage(vendor_name);

    const newVendor = new Vendor({
      cognito_sub: cognitoResponse.UserSub,
      vendor_name,
      email,
      password: hashedPassword,
      mobile_number,
      academic_name,
      country_id,
      country_name,
      state_id,
      state_name,
      city_id,
      city_name,
      address,
      locality,
      pincode,
      vendor_status: 1,
      profile_image: imageRef,
      service_options: service_options || 0
    });

    await newVendor.save({ session });

    await session.commitTransaction();
    session.endSession();

    return res.status(201).json({
      statusCode: 201,
      message: "Vendor registration completed successfully! We've sent an OTP to your mobile number. Kindly check your inbox.",
    });

  } catch (error) {
    await session.abortTransaction();
    session.endSession();

    if (req.body.email) {
      try {
        const deleteUserCommand = new AdminDeleteUserCommand({
          UserPoolId: vendorUserPoolId,
          Username: req.body.email,
        });
        await vendorCognitoIdentityServiceProvider.send(deleteUserCommand);
      } catch (cognitoError) {
        console.error("Failed to delete Cognito user after DB error:", cognitoError);
      }
    }

    if (error.name === "UsernameExistsException") {
      return res.status(400).json({
        statusCode: 400,
        message: "Email already exists - cognito",
        error: error.message
      });
    }

    if (error.code === 11000) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: error.message,
      });
    }

    return res.status(500).json({ statusCode: 500, message: error.message });
  }
};


export const forgotPasswordSendOtp = async (req, res) => {
  const { email } = req.body;
  try {
    // Find vendor and check if they're still using temporary password
    const vendor = await VendorMou.findOne({ email: email });

    if (!vendor) {
      return res.status(404).json({
        status: false,
        statusCode: 404,
        message: "No vendor details found"
      });
    }



    // Proceed with OTP sending if not using temporary password
    const command = new ForgotPasswordCommand({
      ClientId: vendorClientId,
      Username: email,
      SecretHash: generateSecretHash(email, vendorClientId, vendorClientSecret)
    });

    const response = await vendorCognitoIdentityServiceProvider.send(command);

    if (response) {
      return res.status(201).json({
        status: true,
        statusCode: 201,
        message: "OTP sent! Kindly check your email inbox"
      });
    }

    return res.status(400).json({
      status: false,
      statusCode: 400,
      message: "Failed to send OTP"
    });

  } catch (error) {
    console.error("Forgot password error:", error);
    return res.status(500).json({
      status: false,
      statusCode: 500,
      message: "Internal server error",
      error: error.message
    });
  }
};

export const confirmForgotPassword = async (req, res) => {
  const { otp, email, newPassword, confirmPassword } = req.body
  try {
    if (!otp || !email || !newPassword || !confirmPassword) {
      return res.status(404).json({
        statusCode: 404,
        message: "OTP, email and new password are required"
      })
    }

    if (newPassword.trim() !== confirmPassword.trim()) {
      return res.status(404).json({
        statusCode: 404,
        message: "New password and confirm password do not match"
      })
    }

    const vendor = await VendorMou.findOne({ email: email })
    if (!vendor) {
      return res.status(404).json({
        statusCode: 404,
        message: "No student details found"
      })
    }
    const vendorOldPassword = await bcrypt.compare(newPassword, vendor.password)
    if (vendorOldPassword) {
      return res.status(404).json({
        statusCode: 404,
        message: "New password cannot be same as old password"
      });
    }

    const validatePassword = (password) => {
      const passwordPattern = /^(?=(.*[A-Z]))(?=(.*[a-z]))(?=(.*\d))(?=(.*[!@#$%^&*()_+={}\[\]|\\:;,.<>?/-])).{8,15}$/;
      return passwordPattern.test(password);
    };

    if (!validatePassword(newPassword)) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message:
          "Password must be at least 8 characters long, contain an uppercase letter, a number, and a special character.",
      });
    }

    const params = {
      ClientId: vendorClientId,
      SecretHash: generateSecretHash(email, vendorClientId, vendorClientSecret),
      Username: email,
      ConfirmationCode: otp,
      Password: newPassword
    }

    const command = new ConfirmForgotPasswordCommand(params)
    const cognitoResponse = await vendorCognitoIdentityServiceProvider.send(command)
    const bcryptSaltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS);

    if (cognitoResponse) {
      // save new password
      const hashedPassword = await bcrypt.hash(newPassword, bcryptSaltRounds)
      vendor.password = hashedPassword,
        vendor.is_password_reset = true;
      await vendor.save()
      return res.status(201).json({
        statusCode: 201,
        message: "Your Password changed successfully"
      })
    }

    return res.status(404).json({
      statusCode: 404,
      message: error.message
    })

  } catch (error) {
    if (error.name === "CodeMismatchException") {
      return res.status(400).json({
        statusCode: 403,
        message: "Invalid verification code provided."
      });
    }

    if (error.name === "ExpiredCodeException") {
      return res.status(400).json({
        statusCode: 403,
        message: "The verification code has expired."
      });
    }

    if (error.name === "InvalidParameterException") {
      return res.status(400).json({
        statusCode: 403,
        message: "Invalid parameters. Please check the input values."
      });
    }
    return res.status(500).json({
      statusCode: 500,
      error: error.message
    })
  }
}


export const vendorProfile = async (req, res) => {
  try {
    const { vendor_id } = req.body;

    if (!vendor_id) {
      return res.send({ status: 404, message: "vendor_id required" });
    }

    // Fetch vendor basic info
    const vendorData = await VendorMou.findOne({ _id: vendor_id }).select('signingAuthority_Name email mobile_number academy_name vendor_status profile_image');

    if (!vendorData) {
      return res.send({ statusCode: 404, message: "Vendor not found" });
    }


    // Return response
    return res.send({
      statusCode: 201,
      message: "Data retrieved successfully",
      data: vendorData
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ statusCode: 500, message: error.message });
  }
};

export const vendorEditProfile = async (req, res) => {
  try {
    const { vendor_id } = req.body;
    const profile_image = req.files?.profile_image?.[0] || null;
    let profilePicUrl = null; // ✅ Declare it outside the if block

    if (!vendor_id) {
      return res.send({ status: 404, message: "vendor_id required" });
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

      profilePicUrl = `${process.env.WELLNESS_BASE_URL}/superadmin-vendorclub-profileimage/${uniqueFilename}`;
      await VendorMou.findByIdAndUpdate(vendor_id, { profile_image: profilePicUrl }, { new: true });
    }

    return res.send({
      statusCode: 201,
      message: "Profile Updated successfully",
      profilePicUrl: profilePicUrl, // ✅ always safe to return
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ statusCode: 500, message: error.message });
  }
};


export const vendorconfirmRegistration = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  const { email, confirmationCode } = req.body;

  if (!email || !confirmationCode) {
    return res.status(400).json({ statusCode: 400, error: "Email and confirmation code are required" });
  }

  const params = {
    ClientId: vendorClientId,
    SecretHash: generateSecretHash(email, vendorClientId, vendorClientSecret),
    Username: email,
    ConfirmationCode: confirmationCode,
  };

  try {
    const command = new ConfirmSignUpCommand(params);
    const response = await vendorCognitoIdentityServiceProvider.send(command);

    const userData = await vendorCognitoIdentityServiceProvider.send(
      new AdminGetUserCommand({
        UserPoolId: vendorUserPoolId,
        Username: email,
      })
    );

    const attributes = {};
    userData.UserAttributes.forEach(attr => {
      attributes[attr.Name] = attr.Value;
    });

    const isEmailVerified = attributes.email_verified === "true";
    const isPhoneVerified = attributes.phone_number_verified === "true";
    let update = { user_confirmation: true };
    if (isEmailVerified) update.emailVerified = true;
    if (isPhoneVerified) update.mobileVerified = true;

    const superAdmins = await SuperAdmin.find({}, 'email'); // Fetching email field only
    const emails = superAdmins.map((admin) => admin.email);

    // Update and fetch the updated vendor in one shot
    const updatedVendor = await VendorMou.findOneAndUpdate(
      { email: email },
      { $set: update },
      { new: true } // returns the updated document
    );


    if (updatedVendor) {

      await sendEmail({
        to: emails.join(),
        subject: `Please Verify the Vendor:`,
        html: `
          <p>Dear Admin,</p>
          <p>Please verify the below vendor:</p>
          <ul>
            <li>Vendor Name: ${updatedVendor.vendor_name}</li>
            <li>Email: ${updatedVendor.email}</li>
          </ul>
          <p>Regards,<br>
          Skillorea</p>
        `,
      });

      await sendEmail({
        to: `${email}`,
        subject: `Hello Vendor Your Registration Mail`,
        html: `
          <p>Dear ${updatedVendor.vendor_name},</p>
          <p>Your Registration is Successful! Please wait for confirmation within an hour.</p>
          <p>Regards,<br>
          Skillorea</p>
        `,
      });
      await session.commitTransaction();
      return res.status(201).json({
        statusCode: 201,
        message: "Register successfully! Please Wait For Confirmation",
      });
    } else {
      await session.commitTransaction();

      return res.status(404).json({ error: "Vendor not found" });
    }
  } catch (error) {
    if (error.name === 'InvalidParameterException' && error.message.includes("already confirmed")) {
    } else {
      await session.abortTransaction();
      return res.status(400).json({ error: error.message, statusCode: 400 });
    }
  }
};

export const vendorApproved = async (req, res) => {
  try {
    const { email, approved_status } = req.body;

    const updatedVendor = await VendorMou.findOneAndUpdate(
      { email },
      { $set: { approved_status } },
      { new: true }
    );

    if (!updatedVendor) {
      return res.status(404).json({
        statusCode: 404,
        message: "Vendor not found"
      });
    }

    const status = parseInt(approved_status);
    const vendorName = updatedVendor.vendor_name;
    const vendorEmail = updatedVendor.email;
    const service = updatedVendor.service_options;
    const phone_number = updatedVendor.mobile_number


    // ✅ Approved
    if (status === 2) {
      // Send email to vendor
      await sendEmail({
        to: vendorEmail,
        subject: "Vendor Approval - Skillorea",
        html: `
          <p>Dear ${vendorName},</p>
          <p>Congratulations! 🎉 Your vendor account has been <strong>approved</strong> on Skillorea.</p>
          <p>You can now access all features and start onboarding your activities.</p>
          <p>— Skillorea Team</p>
        `
      });

      const userSMS = `Dear ${vendorName}, \nCongratulations! 🎉 Your vendor account has been approved on Skillorea.\nYou can now access all features and start onboarding your activities.`;
      await sendSMS(`+91${phone_number}`, userSMS);


      // Notify internal team
      const internalEmails = ['rekhamurthy@cogniitec.com', 'kaaleeswaran@cogniitec.com'];

      await sendEmail({
        to: internalEmails.join(),
        subject: "New Vendor Interested in Your Service",
        html: `
          <p>Hello Team,</p>
          <p>A new vendor has selected your service:</p>
          <p><strong>Vendor Name:</strong> ${vendorName}</p>
          <p><strong>Email:</strong> ${vendorEmail}</p>
          <p><strong>Selected Service:</strong> ${service === 1 ? 'Application' :
            service === 2 ? 'Website' :
              service === 3 ? 'Digital Marketing' :
                'Unknown'
          }</p>
          <p>— Skillorea System</p>
        `
      });
    }

    // ❌ Declined
    if (status === 3) {
      await sendEmail({
        to: vendorEmail,
        subject: "Vendor Application Declined - Skillorea",
        html: `
          <p>Dear ${vendorName},</p>
          <p>We regret to inform you that your vendor application has been <strong>declined</strong> at this time.</p>
          <p>If you believe this was a mistake or would like more information, please contact support.</p>
          <p>— Skillorea Team</p>
        `
      });
    }

    return res.status(200).json({
      statusCode: 201,
      message: "Vendor approval status updated successfully",
      vendor: updatedVendor
    });

  } catch (error) {
    console.error("Error updating vendor approval status:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error"
    });
  }
};

export const vendorLogin = async (req, res) => {
  const { email, password } = req.body;

  try {
    let user = await Vendor.findOne({ email: email });

    if (!user) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Email not registered. Please register to continue.",
      });
    }

    // ✅ Check for approved status
    if (user.user_confirmation !== true) {
      return res.status(423).json({
        status: "error",
        statusCode: 423,
        message: "Please Verify Your Identity, to continue",
      });
    }

    // ✅ Check for approved status
    if (user.approved_status !== 2) {
      return res.status(403).json({
        status: "error",
        statusCode: 403,
        message: "Your account is pending admin approval. Please wait for Cofirmation.",
      });
    }

    // 🔐 Verify password
    const isPasswordMatch = await bcrypt.compare(password, user.password);
    if (!isPasswordMatch) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Invalid credentials - Incorrect password",
      });
    }

    // 🧠 Prepare authentication params for Cognito
    const params = {
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: vendorClientId,
      AuthParameters: {
        USERNAME: email,
        PASSWORD: password,
        SECRET_HASH: generateSecretHash(email, vendorClientId, vendorClientSecret),
      },
    };

    try {
      const command = new InitiateAuthCommand(params);
      const response = await vendorCognitoIdentityServiceProvider.send(command);

      const decodedToken = jwt.decode(response.AuthenticationResult.AccessToken);
      const userId = decodedToken?.sub;

      if (!userId) {
        return res.status(404).json({ statusCode: 404, message: "User ID not found in token" });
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


      console.log("new session Created", newSession)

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
        message: "Vendor Login Successful",
        tokens: {
          idToken: response.AuthenticationResult.IdToken,
          accessToken: response.AuthenticationResult.AccessToken,
          refreshToken: response.AuthenticationResult.RefreshToken,
          expiresIn: tokenExpiry,
        },
        userDetails: {
          vendor_id: user._id,
          vendor_name: user.vendor_name,
          email: user.email
        },
      });

    } catch (authError) {
      return res.status(404).json({
        statusCode: 404,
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

export const login_with_otp = async (req, res) => {
  const { phoneNumber } = req.body;

  if (!phoneNumber) {
    return res.status(400).json({
      statusCode: 400,
      message: "Phone number is required"
    });
  }

  const isExistingUser = await VendorMou.findOne({
    mobile_number: {
      $in: [phoneNumber, `+91${phoneNumber}`]
    }
  })

  if (!isExistingUser) {
    return res.status(404).json({
      statusCode: 404,
      message: "User not found. Please register first."
    })
  }

  try {

    const formattedPhone = phoneNumber.startsWith('+')
      ? phoneNumber
      : `+91${phoneNumber.replace(/^0+/, '')}`;


    const listUsersResponse = await vendorCognitoIdentityServiceProvider.send(
      new ListUsersCommand({
        UserPoolId: vendorUserPoolId,
        Filter: `phone_number = "${formattedPhone}"`
      })
    );

    if (
      !listUsersResponse.Users ||
      listUsersResponse.Users.length === 0
    ) {
      return res.status(404).json({
        statusCode: 404,
        message: "User not found. Please register first."
      });
    }

    const actualUsername = isExistingUser.cognito_sub

    // STEP 2: Confirm phone is verified
    const userData = await vendorCognitoIdentityServiceProvider.send(
      new AdminGetUserCommand({
        UserPoolId: vendorUserPoolId,
        Username: actualUsername
      })
    );


    const phoneVerified = userData.UserAttributes.find(
      attr => attr.Name === 'phone_number_verified' && attr.Value === 'true'
    );

    if (!phoneVerified) {
      return res.status(403).json({
        statusCode: 403,
        message: "Phone number not verified. Please complete verification first."
      });
    }

    // STEP 3: Initiate OTP login flow
    const response = await vendorCognitoIdentityServiceProvider.send(
      new InitiateAuthCommand({
        AuthFlow: "CUSTOM_AUTH",
        ClientId: vendorClientId,
        AuthParameters: {
          USERNAME: actualUsername,
          SECRET_HASH: generateSecretHash(actualUsername, vendorClientId, vendorClientSecret)
        }
      })
    );

    return res.status(200).json({
      statusCode: 201,
      message: "OTP sent Successfully! Kindly check your mobile.",
      session: response.Session,
      username: actualUsername
    });

  } catch (error) {
    console.error("OTP initiation error:", error);

    if (error.name === 'UserNotFoundException') {
      return res.status(404).json({
        statusCode: 404,
        message: "User not found. Please register first."
      });
    }

    return res.status(500).json({
      statusCode: 500,
      message: "Error initiating OTP flow",
      error: error.message
    });
  }
};

export const respond_to_otp = async (req, res) => {
  const { username, session, otp } = req.body;

  if (!username) {
    return res.status(404).json({
      statusCode: 404,
      message: "Username is required"
    })
  }
  if (!session) {
    return res.status(404).json({
      statusCode: 404,
      message: "Session is required"
    })
  }
  if (!otp) {
    return res.status(404).json({
      statusCode: 404,
      message: "OTP is required"
    })
  }
  if (typeof otp !== "string") {
    return res.status(404).json({
      statusCode: 404,
      message: "OTP must be a string"
    })
  }

  if (/^[0-9]{6}$/.test(otp) === false) {
    return res.status(404).json({
      statusCode: 404,
      message: "OTP must be 6 digits"
    })
  }

  // Find user
  let user = await VendorMou.findOne({ cognito_sub: username });
  if (!user) {
    return res.status(403).json({
      status: "error",
      statusCode: 403,
      message: "Invalid email"
    });
  }

  try {
    const params = {
      ClientId: vendorClientId,
      Session: session,
      ChallengeName: "CUSTOM_CHALLENGE",
      ChallengeResponses: {
        USERNAME: username,
        ANSWER: otp,
        SECRET_HASH: generateSecretHash(username, vendorClientId, vendorClientSecret),
      },
    };

    const command = new RespondToAuthChallengeCommand(params);
    const response = await vendorCognitoIdentityServiceProvider.send(command);


    if (!response.AuthenticationResult) {
      return res.status(403).json({
        statusCode: 403,
        message: "Incorrect OTP. Please try again.",
        session: response.Session || session
      });
    }


    const decodedToken = jwt.decode(response.AuthenticationResult.AccessToken);
    const userId = decodedToken?.sub;
    if (!userId) {
      return res.status(404).json({
        statusCode: 404,
        message: "User ID not found in token"
      });
    }


    await ActiveSessions.deleteMany({ userId });

    const sessionId = uuidv4();
    const tokenExpiry = response.AuthenticationResult.ExpiresIn;

    await new ActiveSessions({
      userId,
      sessionId,
      accessToken: response.AuthenticationResult.AccessToken,
      refreshToken: response.AuthenticationResult.RefreshToken,
      tokenExpiry,
      lastActivity: new Date(),
      createdAt: new Date()
    }).save();

    res.cookie("auth_token", response.AuthenticationResult.AccessToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      maxAge: 12 * 60 * 60 * 1000,
      path: '/'
    });

    res.cookie("refreshToken", response.AuthenticationResult.RefreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      maxAge: 30 * 24 * 60 * 60 * 1000,
      path: '/'
    });

    const commonResponse = {
      tokens: {
        idToken: response.AuthenticationResult.IdToken,
        accessToken: response.AuthenticationResult.AccessToken,
        refreshToken: response.AuthenticationResult.RefreshToken,
        expiresIn: tokenExpiry
      }
    };

    return res.status(200).json({
      status: "success",
      statusCode: 201,
      message: "Login Successful",
      ...commonResponse,
      userDetails: {
        vendor_id: user._id,
        vendor_name: user.vendor_name,
        academy_name: user.academy_name,
        email: user.email,
        mobile_number: user.mobile_number,
        profile_image: user.profile_image,
        shop_time: user.shop_time,
        address: user.address,
        is_password_reset: user.is_password_reset,
        role: "Vendor"
      }
    });

  } catch (error) {
    console.error('OTP verification error:', {
      name: error.name,
      message: error.message,
      code: error.code,
      statusCode: error.$metadata?.httpStatusCode
    });

    if (error.name === 'NotAuthorizedException') {
      if (error.message.includes('Incorrect username or password') ||
        error.message.includes('Invalid session provided') ||
        error.message.includes('Session does not exist')) {
        return res.status(400).json({
          statusCode: 400,
          message: "Incorrect OTP. Please try again."
        });
      } else if (error.message.includes('Invalid session') ||
        error.message.includes('Session expired')) {
        return res.status(401).json({
          statusCode: 401,
          message: "Session expired. Please request a new OTP."
        });
      }
    }

    if (error.name === 'ExpiredCodeException') {
      return res.status(401).json({
        statusCode: 401,
        message: "OTP has expired. Please request a new one."
      });
    }

    if (error.name === 'InvalidParameterException') {
      return res.status(400).json({
        statusCode: 400,
        message: "Invalid OTP format or session."
      });
    }


    return res.status(500).json({
      statusCode: 500,
      message: "An error occurred during OTP verification. Please try again.",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
}

export const updatePhoneNumber = async (req, res) => {
  try {
    const { new_phone_number } = req.body;
    const token = req.cookies.auth_token || req.headers.authorization?.split(" ")[1];
    const sub = req.user.sub;

    if (!token) {
      return res.status(401).json({
        statusCode: 401,
        message: "Unauthorized. No access token provided.",
      });
    }

    const vendor = await VendorMou.findOne({ cognito_sub: sub });

    if (!vendor || !vendor.mobile_number || !vendor.email) {
      return res.status(400).json({
        statusCode: 400,
        message: "Vendor record incomplete or not found.",
      });
    }

    if (vendor.mobile_number === new_phone_number) {
      return res.status(400).json({
        statusCode: 400,
        message: "Phone number already exists.",
      });
    }

    const formattedNewPhone = `+91${new_phone_number}`;

    if (vendor.mobile_number === formattedNewPhone) {
      return res.status(400).json({
        statusCode: 400,
        message: "Phone number already exists.",
      });
    }

    const command = new AdminUpdateUserAttributesCommand({
      UserPoolId: vendorUserPoolId,
      Username: vendor.email,
      UserAttributes: [
        {
          Name: "phone_number",
          Value: formattedNewPhone,
        },
        {
          Name: "phone_number_verified",
          Value: "false",
        },
      ],
    });

    const response = await vendorCognitoIdentityServiceProvider.send(command);

    if (response) {
      vendor.mobile_number = formattedNewPhone;
      await vendor.save();

      return res.status(200).json({
        statusCode: 201,
        message: "Phone number updated successfully.",
      });
    }

    return res.status(500).json({
      statusCode: 500,
      message: "Failed to update phone number.",
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      error: error.message,
    });
  }
};

export const createCategory = async (req, res) => {
  try {
    const { category_name } = req.body;
    const category_image = req.files?.category_image?.[0] || null;

    // Validate required fields
    if (!category_name) {
      return res.status(404).json({ statusCode: 404, message: "category_name is required." });
    }

    // Check if category already exists
    const existingCategory = await mainCategory.findOne({ category_name: category_name.trim() });
    if (existingCategory) {
      return res.status(409).json({ statusCode: 404, message: "Category already exists." });
    }

    // Create new category
    const newCategory = new mainCategory({ category_name });

    // Save to database
    const savedCategory = await newCategory.save();
    if (savedCategory) {
      if (category_image) {
        const uniqueFilename = `${uuidv4()}${path.extname(category_image.originalname)}`;
        const uploadParams = {
          Bucket: process.env.S3_BUCKET_NAME,
          Key: `wellnessandsports/superadmin-vendorclub-categoryimage/${uniqueFilename}`,
          Body: category_image.buffer,
          ContentType: category_image.mimetype,
        };

        await s3.send(new PutObjectCommand(uploadParams));

        const categoryPicUrl = `${process.env.WELLNESS_BASE_URL}/superadmin-vendorclub-categoryimage/${uniqueFilename}`;
        await mainCategory.findByIdAndUpdate(
          savedCategory._id,
          { category_image: categoryPicUrl },
          { new: true }
        );
      }

      return res.status(201).json({
        statusCode: 201,
        message: "Category created successfully",
      });
    } else {
      return res.status(500).json({
        statusCode: 500,
        message: "Error in adding category",
      });
    }
  } catch (error) {
    console.error("Error creating category:", error);
    return res.status(500).json({ statusCode: 500, message: "Internal Server Error" });
  }
};

export const listCategories = async (req, res) => {
  try {

    const categories = await mainCategory.find({}).lean();
    if (!categories || categories.length <= 0) {
      return res.status(400).json({
        statusCode: 400,
        message: "No main categories found!"
      })
    }


    return res.status(200).json({
      statusCode: 201,
      message: "Categories fetched successfully",
      data: categories,
    });

  } catch (error) {
    console.error("Error fetching categories:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Internal Server Error"
    });
  }
};

export const listCategoriesForStudent = async (req, res) => {
  try {
    // Fetch all main categories
    const categories = await mainCategory.find({}).lean();

    if (!categories || categories.length === 0) {
      return res.status(400).json({
        statusCode: 400,
        message: "No main categories found!",
      });
    }

    // Get student language
    const student = await studentModel.findOne({ cognito_sub: req.user?.sub });
    const langCode = student?.langCode || "en";

    // Step 1: Prepare contents and mapping
    const contents = [];
    const translationMap = [];

    categories.forEach((cat, index) => {
      if (cat.category_name) {
        contents.push(cat.category_name);
        translationMap.push({ index });
      }
    });

    // Step 2: Translate only if language is not English
    let translatedTexts = [...contents];
    if (contents.length && langCode !== "en") {
      try {
        const [response] = await translationClient.translateText({
          parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
          contents,
          mimeType: "text/plain",
          sourceLanguageCode: "en",
          targetLanguageCode: langCode,
        });
        translatedTexts = response.translations.map(t => t.translatedText);
      } catch (err) {
        console.error("Translation error:", err.message);
        translatedTexts = [...contents]; // fallback to original
      }
    }



    // Step 3: Replace translated category_name

    const categoryIds = categories.map(cat => cat._id);
    const vendorClubs = await Vendorclub.find({
      category_id: { $in: categoryIds }
    }).select("category_id");

    const availableCategoryIds = new Set(
      vendorClubs.map(vc => vc.category_id.toString())
    );


    const translatedCategories = categories.map((cat, i) => ({
      ...cat,
      category_name_original: cat.category_name,
      category_name: translatedTexts[i],
      isAvailable: availableCategoryIds.has(cat._id.toString())
    }));

    translationMap.forEach((item, idx) => {
      translatedCategories[item.index].category_name = translatedTexts[idx];
    });

    // Step 4: Return response
    return res.status(200).json({
      statusCode: 201,
      message: "Categories fetched successfully",
      data: translatedCategories,
    });

  } catch (error) {
    console.error("Error fetching categories:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Internal Server Error",
    });
  }
};

export const updateCategory = async (req, res) => {
  try {
    const { category_id, ...fieldsToUpdate } = req.body;
    const category_image = req.files?.category_image?.[0] || null;

    if (!category_id) {
      return res.status(404).json({ statusCode: 404, message: "category_id is required." });
    }

    // ✅ Handle image upload
    if (category_image) {
      const uniqueFilename = `${uuidv4()}${path.extname(category_image.originalname)}`;
      const uploadParams = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `wellnessandsports/superadmin-vendorclub-categoryimage/${uniqueFilename}`,
        Body: category_image.buffer,
        ContentType: category_image.mimetype,
      };

      await s3.send(new PutObjectCommand(uploadParams));

      const imageUrl = `${process.env.WELLNESS_BASE_URL}/superadmin-vendorclub-categoryimage/${uniqueFilename}`;
      fieldsToUpdate.category_image = imageUrl;
    }

    // ✅ Update category
    const updatedCategory = await mainCategory.findByIdAndUpdate(
      category_id,
      fieldsToUpdate,
      { new: true }
    );

    if (!updatedCategory) {
      return res.status(404).json({ statusCode: 404, message: "Category not found." });
    }

    res.status(200).json({
      statusCode: 201,
      message: "Category updated successfully.",
      data: updatedCategory,
    });

  } catch (error) {
    console.error("Error updating category:", error);
    res.status(500).json({ statusCode: 500, message: "Internal Server Error" });
  }
};

export const deleteCategory = async (req, res) => {
  try {
    const { category_id } = req.body;

    if (!category_id) {
      return res.status(404).json({ statusCode: 404, message: "category_id is required." });
    }

    const deletedCategory = await mainCategory.findByIdAndDelete(category_id);

    if (!deletedCategory) {
      return res.status(404).json({ statusCode: 404, message: "Category not found." });
    }

    res.status(200).json({
      statusCode: 201,
      message: "Category deleted successfully.",
      data: deletedCategory,
    });

  } catch (error) {
    console.error("Error deleting category:", error);
    res.status(500).json({ statusCode: 500, message: "Internal Server Error" });
  }
};




// SUBCATEGORY CRUD APIS
export const createSubCategory = async (req, res) => {
  try {
    const { category_id, subcategory_name } = req.body;
    const subcategory_image = req.files?.subcategory_image?.[0] || null;

    // Validate required fields-
    if (!category_id) {
      return res.status(404).json({ statusCode: 404, message: "category_name, subcategory_name, and subcategory_image are required." });
    }

    // Validate required fields
    if (!subcategory_name) {
      return res.status(404).json({ statusCode: 404, message: "category_name, subcategory_name, and subcategory_image are required." });
    }


    // Create new category
    const newCategory = new Category({
      category_id,
      subcategory_name
    });

    // Save to database
    const savedCategory = await newCategory.save();

    if (subcategory_image) {
      const uniqueFilename = `${uuidv4()}${path.extname(subcategory_image.originalname)}`;
      const uploadParams = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `wellnessandsports/superadmin-vendorclub-subcategoryimage/${uniqueFilename}`,
        Body: subcategory_image.buffer,
        ContentType: subcategory_image.mimetype,
      };

      await s3.send(new PutObjectCommand(uploadParams));

      const subcategoryPicUrl = `${process.env.WELLNESS_BASE_URL}/superadmin-vendorclub-subcategoryimage/${uniqueFilename}`;
      await Category.findByIdAndUpdate(savedCategory._id, { subcategory_image: subcategoryPicUrl }, { new: true });
    }

    const banner_images = req.files?.banner_image || [];

    if (banner_images.length > 0) {
      const bannerImageUrls = [];

      for (const image of banner_images) {
        const bannerFilename = `${uuidv4()}${path.extname(image.originalname)}`;
        const bannerUploadParams = {
          Bucket: process.env.S3_BUCKET_NAME,
          Key: `wellnessandsports/superadmin-vendorclub-subcategory-banner/${bannerFilename}`,
          Body: image.buffer,
          ContentType: image.mimetype,
        };

        await s3.send(new PutObjectCommand(bannerUploadParams));
        const url = `${process.env.WELLNESS_BASE_URL}/superadmin-vendorclub-subcategory-banner/${bannerFilename}`;
        bannerImageUrls.push(url);
      }

      // Save array of images to DB
      await Category.findByIdAndUpdate(
        savedCategory._id,
        { banner_image: bannerImageUrls },
        { new: true }
      );
    }


    res.status(201).json({ statusCode: 201, message: "Category created successfully" });
  } catch (error) {
    console.error("Error creating category:", error);
    res.status(500).json({ statusCode: 500, message: "Internal Server Error" });
  }
};

export const updateSubCategoryBanners = async (req, res) => {
  try {
    const { id } = req.params; // subcategory_id from params
    const { category_id, subcategory_name } = req.body;

    // Check if subcategory exists
    const existingSubCategory = await Category.findById(id);
    if (!existingSubCategory) {
      return res.status(404).json({
        statusCode: 404,
        message: "Subcategory not found",
      });
    }

    let updateFields = {};

    // ✅ Update text fields
    if (category_id) updateFields.category_id = category_id;
    if (subcategory_name) updateFields.subcategory_name = subcategory_name;

    // ✅ Update subcategory_image if provided
    const subcategory_image = req.files?.subcategory_image?.[0] || null;
    if (subcategory_image) {
      const uniqueFilename = `${uuidv4()}${path.extname(
        subcategory_image.originalname
      )}`;
      const uploadParams = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `wellnessandsports/superadmin-vendorclub-subcategoryimage/${uniqueFilename}`,
        Body: subcategory_image.buffer,
        ContentType: subcategory_image.mimetype,
      };

      await s3.send(new PutObjectCommand(uploadParams));

      const subcategoryPicUrl = `${process.env.WELLNESS_BASE_URL}/superadmin-vendorclub-subcategoryimage/${uniqueFilename}`;
      updateFields.subcategory_image = subcategoryPicUrl;
    }

    // ✅ Update banner_images if provided
    const banner_images = req.files?.banner_image || [];
    if (banner_images.length > 0) {
      const bannerImageUrls = [];

      for (const image of banner_images) {
        const bannerFilename = `${uuidv4()}${path.extname(
          image.originalname
        )}`;
        const bannerUploadParams = {
          Bucket: process.env.S3_BUCKET_NAME,
          Key: `wellnessandsports/superadmin-vendorclub-subcategory-banner/${bannerFilename}`,
          Body: image.buffer,
          ContentType: image.mimetype,
        };

        await s3.send(new PutObjectCommand(bannerUploadParams));
        const url = `${process.env.WELLNESS_BASE_URL}/superadmin-vendorclub-subcategory-banner/${bannerFilename}`;
        bannerImageUrls.push(url);
      }

      updateFields.banner_image = bannerImageUrls;
    }

    // ✅ Perform update
    const updatedSubCategory = await Category.findByIdAndUpdate(id, updateFields, {
      new: true,
    });

    return res.status(200).json({
      statusCode: 200,
      message: "Subcategory updated successfully",
      data: updatedSubCategory,
    });
  } catch (error) {
    console.error("Error updating subcategory:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

export const getsubCategories = async (req, res) => {
  try {
    const { category_id } = req.body;

    if (!category_id) {
      return res.status(404).json({ statusCode: 404, message: "category_id required" });
    }

    const categories = await Category.find({ category_id })
      .populate({
        path: 'category_id',
        select: 'category_name -_id'
      });

    const formatted = categories.map(cat => ({
      _id: cat._id,
      category_name: cat.category_id?.category_name || null,
      subcategory_name: cat.subcategory_name,
      subcategory_image: cat.subcategory_image,
      banner_image: cat.banner_image,
      createdAt: cat.createdAt,
      updatedAt: cat.updatedAt
    }));

    return res.status(200).json({ statusCode: 201, data: formatted });
  } catch (error) {
    console.error("Error fetching categories:", error);
    return res.status(500).json({ statusCode: 500, message: "Internal Server Error" });
  }
};

export const getsubCategoriesList = async (req, res) => {
  try {
    let { page, limit, search } = req.body; // ✅ GET params

    page = parseInt(page) || 1;
    limit = parseInt(limit) || 10;

    const skip = (page - 1) * limit;

    let filter = {};

    if (search) {
      // 🔎 Check if search matches category_name
      const matchingCategories = await mainCategory.find({
        category_name: { $regex: search, $options: "i" },
      }).select("_id");

      if (matchingCategories.length > 0) {
        // ✅ If category found → only filter by category_id
        const categoryIds = matchingCategories.map((cat) => cat._id);
        filter.category_id = { $in: categoryIds };
      } else {
        // ✅ Else → fallback to subcategory search
        filter.subcategory_name = { $regex: search, $options: "i" };
      }
    }

    // 🗂 Fetch with pagination + populate
    const categories = await Category.find(filter)
      .populate({
        path: "category_id",
        select: "category_name",
      })
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    // 📊 Count for pagination
    const totalSubCategories = await Category.countDocuments(filter);

    // 📝 Format response
    const formatted = categories.map((cat) => ({
      _id: cat._id,
      category_name: cat.category_id?.category_name || null,
      subcategory_name: cat.subcategory_name,
      subcategory_image: cat.subcategory_image,
      banner_image: cat.banner_image,
      createdAt: cat.createdAt,
      updatedAt: cat.updatedAt,
    }));

    return res.status(200).json({
      status: "success",
      statusCode: 200,
      totalSubCategories,
      totalPages: Math.ceil(totalSubCategories / limit),
      currentPage: page,
      pageSize: formatted.length,
      message: "Subcategories retrieved successfully",
      data: formatted,
    });
  } catch (error) {
    console.error("Error fetching subcategories:", error);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Server error",
    });
  }
};

// export const getsubCategoriesList = async (req, res) => {
//   try {
//     let { page, limit, search } = req.body;

//     // 🧮 Pagination setup
//     page = Math.max(1, parseInt(page)) || 1;
//     limit = Math.max(1, parseInt(limit)) || 10;
//     const skip = (page - 1) * limit;

//     // 🔍 Search Filter
//     let filter = {};

//     if (search && search.trim()) {
//       const regex = new RegExp(search, "i");

//       // Search by main category name
//       const matchingMainCategories = await mainCategory.find({
//         category_name: regex,
//       }).select("_id");

//       if (matchingMainCategories.length > 0) {
//         // ✅ Found in main categories
//         const mainCategoryIds = matchingMainCategories.map((cat) => cat._id);
//         filter.category_id = { $in: mainCategoryIds };
//       } else {
//         // ✅ Search in subcategory name
//         filter.subcategory_name = regex;
//       }
//     }

//     // 📦 Fetch subcategories with pagination
//     const subcategories = await Category.find(filter)
//       .populate({
//         path: "category_id",
//         select: "category_name",
//       })
//       .skip(skip)
//       .limit(limit)
//       .sort({ createdAt: -1 });

//     // 📊 Count total
//     const totalRecords = await Category.countDocuments(filter);

//     // 🧱 Format data
//     const formattedList = subcategories.map((item) => ({
//       _id: item._id,
//       category_name: item.category_id?.category_name || null,
//       subcategory_name: item.subcategory_name,
//       subcategory_image: item.subcategory_image,
//       banner_image: item.banner_image,
//       createdAt: item.createdAt,
//       updatedAt: item.updatedAt,
//     }));

//     // 📄 Pagination meta
//     const pagination = {
//       totalRecords,
//       currentPage: page,
//       totalPages: Math.ceil(totalRecords / limit),
//       recordsPerPage: limit,
//       hasNextPage: page * limit < totalRecords,
//       hasPreviousPage: page > 1,
//     };

//     // ✅ Final response
//     return res.status(200).json({
//       statusCode: 201,
//       status: true,
//       message: "Subcategory list fetched successfully",
//       data: formattedList,
//       pagination,
//       ...(search && { searchQuery: search }),
//     });

//   } catch (error) {
//     console.error("Error in getsubCategoriesList:", error);
//     return res.status(500).json({
//       statusCode: 500,
//       status: false,
//       message: "Internal server error",
//       error: error.message,
//     });
//   }
// };


export const updateSubCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { category_id, subcategory_name } = req.body;
    const subcategory_image = req.files?.subcategory_image?.[0] || null;

    const updateData = {
      ...(category_id && { category_id }),
      ...(subcategory_name && { subcategory_name }),
    };

    if (subcategory_image) {
      const uniqueFilename = `${uuidv4()}${path.extname(subcategory_image.originalname)}`;
      const uploadParams = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `wellnessandsports/superadmin-vendorclub-subcategoryimage/${uniqueFilename}`,
        Body: subcategory_image.buffer,
        ContentType: subcategory_image.mimetype,
      };

      await s3.send(new PutObjectCommand(uploadParams));
      const subcategoryPicUrl = `${process.env.WELLNESS_BASE_URL}/superadmin-vendorclub-subcategoryimage/${uniqueFilename}`;
      updateData.subcategory_image = subcategoryPicUrl;
    }

    const updated = await Category.findByIdAndUpdate(id, updateData, { new: true });

    if (!updated) {
      return res.status(404).json({ statusCode: 404, message: "Subcategory not found" });
    }

    res.status(200).json({ statusCode: 201, message: "Subcategory updated successfully", data: updated });
  } catch (error) {
    console.error("Error updating subcategory:", error);
    res.status(500).json({ statusCode: 500, message: "Internal Server Error" });
  }
};

export const deleteSubCategory = async (req, res) => {
  try {
    const { id } = req.body;

    const deleted = await Category.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({ statusCode: 404, message: "Subcategory not found" });
    }

    res.status(200).json({ statusCode: 201, message: "Subcategory deleted successfully" });
  } catch (error) {
    console.error("Error deleting subcategory:", error);
    res.status(500).json({ statusCode: 500, message: "Internal Server Error" });
  }
};

// ACADEMIC CRUD APIS

export const createAcademicDetails = async (req, res) => {
  try {
    const {
      vendor_id,
      branch_id,
      category_id,
      subcategory_id,
      description,
      amenities,
      no_of_participants
    } = req.body;

    const academic_image = req.files?.academy_image?.[0]; // single image
    const academic_sub_images = req.files?.academy_sub_images || []; // multiple images

    // Basic validation
    if (!vendor_id) return res.status(404).json({ statusCode: 404, message: "vendor_id is required" });
    if (!branch_id) return res.status(404).json({ statusCode: 404, message: "branch_id is required" });
    if (!category_id) return res.status(404).json({ statusCode: 404, message: "category_id is required" });
    if (!subcategory_id) return res.status(404).json({ statusCode: 404, message: "subcategory_id is required" });
    if (!description) return res.status(404).json({ statusCode: 404, message: "description is required" });
    if (!amenities) return res.status(404).json({ statusCode: 404, message: "amenities is required" });
    if (!academic_image) return res.status(404).json({ statusCode: 404, message: "academic_image is required" });
    if (
      !Array.isArray(academic_sub_images) ||
      academic_sub_images.length !== 5 ||
      !academic_sub_images.every(item => typeof item === "object" && item !== null)
    ) {
      return res.status(404).json({
        statusCode: 404,
        message: "Must add 5 images"
      });
    }

    if (!no_of_participants) return res.status(404).json({ statusCode: 404, message: "no_of_participants is required" });

    // ✅ Parse amenities from JSON string (because Postman form-data sends them as strings)
    const parsedAmenities = Array.isArray(amenities)
      ? amenities
      : JSON.parse(amenities || "[]");

    // Upload to S3
    const s3 = new S3Client({ region: process.env.AWS_REGION });
    let academicImageUrl = null;
    const academicSubImageUrls = [];

    // 📤 Upload academic_image
    if (academic_image) {
      const uniqueFilename = `${uuidv4()}.jpeg`;
      const resizedBuffer = await sharp(academic_image.buffer)
        .resize(1920, 1080, { fit: sharp.fit.cover, position: sharp.strategy.entropy })
        .toFormat("jpeg", { quality: 80 })
        .toBuffer();

      await s3.send(new PutObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `wellnessandsports/vendorclub-academy-images/${uniqueFilename}`,
        Body: resizedBuffer,
        ContentType: "image/jpeg",
      }));

      academicImageUrl = `${process.env.WELLNESS_BASE_URL}/vendorclub-academy-images/${uniqueFilename}`;
    }

    // 📤 Upload academic_sub_images
    for (const image of academic_sub_images) {
      const uniqueFilename = `${uuidv4()}.jpeg`;
      const resizedBuffer = await sharp(image.buffer)
        .resize(1920, 1080, { fit: sharp.fit.cover, position: sharp.strategy.entropy })
        .toFormat("jpeg", { quality: 80 })
        .toBuffer();

      await s3.send(new PutObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `wellnessandsports/vendorclub-academy-images/${uniqueFilename}`,
        Body: resizedBuffer,
        ContentType: "image/jpeg",
      }));

      academicSubImageUrls.push(`${process.env.WELLNESS_BASE_URL}/vendorclub-academy-images/${uniqueFilename}`);
    }

    // 📦 Save to DB
    const newClub = new Vendorclub({
      vendor_id,
      branch_id, // ✅ Added branch_id to DB save
      category_id,
      subcategory_id,
      description,
      max_participants: no_of_participants,
      amenities: parsedAmenities,
      academy_image: academicImageUrl,
      academy_sub_images: academicSubImageUrls,

    });

    await newClub.save();

    return res.status(201).json({
      message: "Category details created successfully",
      statusCode: 201,
    });

  } catch (error) {
    console.error("Error in createAcademicDetails:", error.message, error.stack);
    return res.status(500).json({ statusCode: 500, message: error.message });
  }
};

export const readAcademyDetails = async (req, res) => {
  try {
    const { vendor_id, category_id, subcategory_id, academy_id } = req.body;

    if (!vendor_id) {
      return res.status(404).json({
        statusCode: 404,
        message: "vendor_id is required"
      });
    }

    const categoryData = await Vendorclub.findOne({
      vendor_id,
      category_id,
      subcategory_id,
      _id: academy_id
    })

    const vendor = await VendorMou.findOne({ _id: vendor_id })

    if (!vendor) {
      return res.status(404).json({
        statusCode: 404,
        message: "Vendor not found"
      });
    }

    // Fetch city_id from locality if available
    let city_id = null;
    if (categoryData?.locality) {
      const localityData = await Locality.findOne({ _id: categoryData.locality });
      city_id = localityData?.city_id || null;
    }

    const response = {
      statusCode: categoryData ? 201 : 404,
      message: categoryData ? "Data retrieved successfully" : "No data found",
      data: {
        academy_name: vendor.academy_name,
        address: categoryData?.address || null,
        academy_sub_images: categoryData?.academy_sub_images || [],
        academy_image: categoryData?.academy_image || null,
        amenities: categoryData?.amenities,
        available_days: categoryData?.available_days || [],
        academy_id: categoryData?._id || null,
        locality: categoryData?.locality || null,
        locality_name: categoryData?.locality?.locality_name || null,
        city_id: city_id,
        open_time: categoryData?.start_time && categoryData?.end_time
          ? `${categoryData.start_time} - ${categoryData.end_time}`
          : null,
        startTime: categoryData?.start_time || null,
        endTime: categoryData?.end_time || null,
        description: categoryData?.description || null,
        shop_time: vendor.shop_time,
        academy_amount: categoryData?.club_amount
          ? `Rs.${parseFloat(categoryData.club_amount).toFixed(2)}`
          : "Rs.0.00",
        max_participants: categoryData?.max_participants || ""
      }
    };

    res.status(response.statusCode).json(response);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      statusCode: 500,
      message: "Internal Server Error"
    });
  }
};

export const readAcademyDetailsForStudents = async (req, res) => {
  try {
    const { vendor_id, category_id, subcategory_id, academy_id } = req.body;

    if (!vendor_id) {
      return res.status(404).json({
        statusCode: 404,
        message: "vendor_id is required",
      });
    }

    // 🔹 Vendorclub data
    const categoryData = await Vendorclub.findOne({
      vendor_id,
      category_id,
      subcategory_id,
      _id: academy_id,
    });

    if (!categoryData) {
      return res.status(404).json({
        statusCode: 404,
        message: "Academy not found",
      });
    }

    // 🔹 Vendor data
    const vendor = await VendorMou.findOne({ _id: vendor_id });
    if (!vendor) {
      return res.status(404).json({
        statusCode: 404,
        message: "Vendor not found",
      });
    }

    // 🔹 Branch + Locality details
    let city_id = null;
    let localityName = null;
    let localityId = null;
    let startTime = null;
    let endTime = null;
    let open_time = null;
    let branchAddress = null;

    if (categoryData?.branch_id) {
      const branchData = await branchModel.findOne({ _id: categoryData.branch_id });
      if (branchData) {
        startTime = branchData?.open_time || null;
        endTime = branchData?.close_time || null;
        open_time =
          branchData?.open_time && branchData?.close_time
            ? `${branchData.open_time} - ${branchData.close_time}`
            : null;

        branchAddress = branchData?.address || null;

        if (branchData?.locality) {
          const localityData = await Locality.findOne({ _id: branchData.locality });
          city_id = localityData?.city_id || null;
          localityName = localityData?.locality_name || null;
          localityId = localityData?._id || null;
        }
      }
    }

    // 🔹 Get student language
    const student = await studentModel.findOne({ cognito_sub: req.user?.sub });
    const langCode = student?.langCode || "en";

    // 🔹 Collect contents for translation
    const contents = [];
    const translationMap = [];

    if (vendor.academic_name) {
      contents.push(vendor.academic_name);
      translationMap.push({ key: "academy_name", original: vendor.academic_name });
    }
    if (categoryData?.description) {
      contents.push(categoryData.description);
      translationMap.push({ key: "description", original: categoryData.description });
    }
    if (branchAddress) {
      contents.push(branchAddress);
      translationMap.push({ key: "address", original: branchAddress });
    }
    if (Array.isArray(categoryData?.amenities)) {
      categoryData.amenities.forEach((item) => {
        contents.push(item);
        translationMap.push({ key: "amenities", original: item });
      });
    }
    if (localityName) {
      contents.push(localityName);
      translationMap.push({ key: "locality_name", original: localityName });
    }

    // 🔹 Translate if needed
    let translatedTexts = [...contents];
    if (contents.length && langCode !== "en") {
      try {
        const [response] = await translationClient.translateText({
          parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
          contents,
          mimeType: "text/plain",
          sourceLanguageCode: "en",
          targetLanguageCode: langCode,
        });
        translatedTexts = response.translations.map((t) => t.translatedText);
      } catch (err) {
        console.error("Translation error:", err.message);
      }
    }

    // 🔹 Map translations
    const translatedData = {
      academy_name: vendor.academy_name,
      // academy_name_original: vendor.academic_name,
      description: categoryData?.description || null,
      description_original: categoryData?.description || null,
      address: branchAddress || null,
      address_original: branchAddress || null,
      amenities: [],
      amenities_original: categoryData?.amenities || [],
      locality_name: localityName,
      locality_name_original: localityName,
    };

    let amenityIndex = 0;
    translationMap.forEach((item, idx) => {
      const translated = translatedTexts[idx];
      switch (item.key) {
        case "academy_name":
          translatedData.academy_name = translated;
          break;
        case "description":
          translatedData.description = translated;
          break;
        case "address":
          translatedData.address = translated;
          break;
        case "amenities":
          translatedData.amenities[amenityIndex++] = translated;
          break;
        case "locality_name":
          translatedData.locality_name = translated;
          break;
      }
    });

    // 🔹 Final Response
    return res.status(201).json({
      statusCode: 201,
      message: "Data retrieved successfully",
      data: {
        ...translatedData,
        academy_sub_images: categoryData?.academy_sub_images || [],
        academy_image: categoryData?.academy_image || null,
        available_days: categoryData?.available_days || [],
        academy_id: categoryData?._id || null,
        locality: localityId || null,
        city_id,
        open_time,
        startTime,
        endTime,
        shop_time: vendor.shop_time,
        academy_amount: categoryData?.club_amount
          ? `Rs.${parseFloat(categoryData.club_amount).toFixed(2)}`
          : "Rs.0.00",
        max_participants: categoryData?.max_participants || ""
      },
    });
  } catch (error) {
    console.error("Error:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Internal Server Error",
    });
  }
};



export const readAcademyDetailsForStudentsWithSlot = async (req, res) => {
  try {
    const { vendor_id, category_id, subcategory_id, academy_id } = req.body;

    if (!vendor_id) {
      return res.status(404).json({
        statusCode: 404,
        message: "vendor_id is required",
      });
    }

    // 🔹 Vendorclub data
    const categoryData = await Vendorclub.findOne({
      vendor_id,
      category_id,
      subcategory_id,
      _id: academy_id,
    });

    if (!categoryData) {
      return res.status(404).json({
        statusCode: 404,
        message: "Academy not found",
      });
    }

    // 🔹 Vendor data
    const vendor = await VendorMou.findOne({ _id: vendor_id });
    if (!vendor) {
      return res.status(404).json({
        statusCode: 404,
        message: "Vendor not found",
      });
    }

    // 🔹 Branch + Locality details
    let city_id = null;
    let localityName = null;
    let localityId = null;
    let startTime = null;
    let endTime = null;
    let open_time = null;
    let branchAddress = null;
    let pincode = null;
    let available_days = [];

    if (categoryData?.branch_id) {
      const branchData = await branchModel.findOne({ _id: categoryData.branch_id }).lean();
      if (branchData) {
        startTime = branchData?.open_time || null;
        endTime = branchData?.close_time || null;
        open_time =
          branchData?.open_time && branchData?.close_time
            ? `${branchData.open_time} - ${branchData.close_time}`
            : null;

        branchAddress = branchData?.address || null;
        pincode = branchData?.pincode || null;
        available_days = branchData?.available_days || [];
        var latitude = branchData?.latitude || null;
        var longitude = branchData?.longitude || null;
        if (branchData?.locality) {
          const localityData = await Locality.findOne({ _id: branchData.locality });
          city_id = localityData?.city_id || null;
          localityName = localityData?.locality_name || null;
          localityId = localityData?._id || null;
        }
      }
    }

    // 🔹 Get available slots count
    let availableSlots = 0;
    try {
      availableSlots = await Slot.countDocuments({
        vendor_id: new mongoose.Types.ObjectId(vendor_id),
        subcategory_id: new mongoose.Types.ObjectId(subcategory_id),
        academy_id: new mongoose.Types.ObjectId(academy_id),
        slot_status: "1"
      });
    } catch (slotError) {
      console.error("Error fetching available slots:", slotError.message);
    }

    // 🔹 Get student language
    const student = await studentModel.findOne({ cognito_sub: req.user?.sub });
    const langCode = student?.langCode || "en";

    // 🔹 Collect contents for translation
    const contents = [];
    const translationMap = [];

    if (vendor.academic_name) {
      contents.push(vendor.academic_name);
      translationMap.push({ key: "academy_name", original: vendor.academic_name });
    }
    if (categoryData?.description) {
      contents.push(categoryData.description);
      translationMap.push({ key: "description", original: categoryData.description });
    }
    if (branchAddress) {
      contents.push(branchAddress);
      translationMap.push({ key: "address", original: branchAddress });
    }
    if (pincode) {
      contents.push(pincode);
      translationMap.push({ key: "pincode", original: pincode });
    }
    if (Array.isArray(categoryData?.amenities)) {
      categoryData.amenities.forEach((item) => {
        contents.push(item);
        translationMap.push({ key: "amenities", original: item });
      });
    }
    if (localityName) {
      contents.push(localityName);
      translationMap.push({ key: "locality_name", original: localityName });
    }

    // 🔹 Default translatedData
    let translatedData = {
      academy_name: vendor.academic_name || null,
      description: categoryData?.description || null,
      description_original: categoryData?.description || null,
      address: branchAddress || null,
      address_original: branchAddress || null,
      pincode: pincode || null,
      amenities: [],
      amenities_original: categoryData?.amenities || [],
      locality_name: localityName || null,
      locality_name_original: localityName || null,
    };

    // 🔹 Translate if needed
    let translatedTexts = [...contents];
    if (contents.length && langCode !== "en") {
      try {
        const [response] = await translationClient.translateText({
          parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
          contents,
          mimeType: "text/plain",
          sourceLanguageCode: "en",
          targetLanguageCode: langCode,
        });
        translatedTexts = response.translations.map((t) => t.translatedText);
      } catch (err) {
        console.error("Translation error:", err.message);
      }
    }

    // 🔹 Map translations
    let amenityIndex = 0;
    translationMap.forEach((item, idx) => {
      const translated = translatedTexts[idx];
      switch (item.key) {
        case "academy_name":
          translatedData.academy_name = translated;
          break;
        case "description":
          translatedData.description = translated;
          break;
        case "address":
          translatedData.address = translated;
          break;
        case "amenities":
          translatedData.amenities[amenityIndex++] = translated;
          break;
        case "locality_name":
          translatedData.locality_name = translated;
          break;
      }
    });

    // 🔹 Final Response
    return res.status(201).json({
      statusCode: 201,
      message: "Data retrieved successfully",
      data: {
        ...translatedData,
        academy_sub_images: categoryData?.academy_sub_images || [],
        academy_image: categoryData?.academy_image || null,
        available_days: available_days || [],
        academy_id: categoryData?._id || null,
        locality: localityId || null,
        city_id,
        open_time,
        startTime,
        endTime,
        shop_time: vendor.shop_time,
        academy_amount: categoryData?.club_amount
          ? `Rs.${parseFloat(categoryData.club_amount).toFixed(2)}`
          : "Rs.0.00",
        max_participants: categoryData?.max_participants || "",
        // 🔹 Available slots count
        available_slots: availableSlots,
        latitude,
        longitude,
      },
    });
  } catch (error) {
    console.error("Error:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Internal Server Error",
    });
  }
};





export const updateAcademicDetails = async (req, res) => {
  try {
    const {
      academy_id,
      vendor_id,
      branch_id,
      category_id,
      subcategory_id,
      description,
      amenities,
      available_days,
      no_of_participants
    } = req.body;

    const academic_image = req.files?.academy_image?.[0]; // single image
    const academic_sub_images = req.files?.academy_sub_images || []; // multiple images

    // ✅ Basic validation
    if (!academy_id) {
      return res.status(404).json({ statusCode: 404, message: "academy_id is required" });
    }

    const existingClub = await Vendorclub.findById(academy_id);
    if (!existingClub) {
      return res.status(404).json({ statusCode: 404, message: "Academic details not found" });
    }

    // ✅ If branch_id is changing, check for future bookings
    if (branch_id && branch_id.toString() !== existingClub.branch_id.toString()) {
      const now = moment();

      // 🔹 Fetch all active bookings for this academy
      const bookings = await Booking.find({
        academy_id,
        booking_status: { $in: [0, 1] }, // pending or confirmed
      }).lean();

      // 🔹 Filter only future bookings
      const futureBookings = bookings.filter((booking) => {
        const slotStart = booking.slot_time.split(" - ")[0];
        const bookingMoment = moment(
          `${booking.booking_date} ${slotStart}`,
          "DD-MM-YYYY hh:mm A"
        );
        return bookingMoment.isAfter(now);
      });

      if (futureBookings.length > 0) {
        return res.status(400).json({
          statusCode: 400,
          message: `Cannot update branch. This academy has ${futureBookings.length} active future bookings. Please reschedule or delete them first.`,
        });
      }
    }

    // ✅ Parse arrays
    const parsedAvailableDays = available_days
      ? Array.isArray(available_days)
        ? available_days
        : JSON.parse(available_days || "[]")
      : existingClub.available_days;

    const parsedAmenities = amenities
      ? Array.isArray(amenities)
        ? amenities
        : JSON.parse(amenities || "[]")
      : existingClub.amenities;

    const s3 = new S3Client({ region: process.env.AWS_REGION });

    // ✅ Upload new main image if provided
    let academicImageUrl = existingClub.academy_image;
    if (academic_image) {
      const uniqueFilename = `${uuidv4()}.jpeg`;
      const resizedBuffer = await sharp(academic_image.buffer)
        .resize(1920, 1080, { fit: sharp.fit.cover, position: sharp.strategy.entropy })
        .toFormat("jpeg", { quality: 80 })
        .toBuffer();

      await s3.send(new PutObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `wellnessandsports/vendorclub-academy-images/${uniqueFilename}`,
        Body: resizedBuffer,
        ContentType: "image/jpeg",
      }));

      academicImageUrl = `${process.env.WELLNESS_BASE_URL}/vendorclub-academy-images/${uniqueFilename}`;
    }

    // ✅ Handle sub images
    let academicSubImageUrls = existingClub.academy_sub_images;
    if (req.body.existing_images) {
      try {
        const parsedExisting = Array.isArray(req.body.existing_images)
          ? req.body.existing_images
          : JSON.parse(req.body.existing_images);

        academicSubImageUrls = parsedExisting; // keep only these
      } catch (err) {
        console.error("Error parsing existing_images:", err.message);
      }
    }

    if (academic_sub_images.length > 0) {
      const uploadedUrls = [];

      for (const image of academic_sub_images) {
        const uniqueFilename = `${uuidv4()}.jpeg`;
        const resizedBuffer = await sharp(image.buffer)
          .resize(1920, 1080, { fit: sharp.fit.cover, position: sharp.strategy.entropy })
          .toFormat("jpeg", { quality: 80 })
          .toBuffer();

        await s3.send(new PutObjectCommand({
          Bucket: process.env.S3_BUCKET_NAME,
          Key: `wellnessandsports/vendorclub-academy-images/${uniqueFilename}`,
          Body: resizedBuffer,
          ContentType: "image/jpeg",
        }));

        uploadedUrls.push(`${process.env.WELLNESS_BASE_URL}/vendorclub-academy-images/${uniqueFilename}`);
      }

      academicSubImageUrls = [...academicSubImageUrls, ...uploadedUrls];
    }

    // ✅ Update DB
    await Vendorclub.findByIdAndUpdate(
      academy_id,
      {
        vendor_id: vendor_id || existingClub.vendor_id,
        branch_id: branch_id || existingClub.branch_id,
        category_id: category_id || existingClub.category_id,
        subcategory_id: subcategory_id || existingClub.subcategory_id,
        description: description || existingClub.description,
        available_days: parsedAvailableDays,
        max_participants: no_of_participants || existingClub.max_participants,
        amenities: parsedAmenities,
        academy_image: academicImageUrl,
        academy_sub_images: academicSubImageUrls
      },
      { new: true }
    );

    return res.status(201).json({
      statusCode: 201,
      message: "Academic details updated successfully"
    });

  } catch (error) {
    console.error("Error in updateAcademicDetails:", error.message, error.stack);
    return res.status(501).json({ statusCode: 501, message: error.message });
  }
};





export const deleteAcademicDetails = async (req, res) => {
  try {
    const { academy_id } = req.body;

    if (!academy_id) {
      return res.status(400).json({
        statusCode: 400,
        message: "academy_id is required to delete the record."
      });
    }

    // ✅ Check if academy exists
    const academy = await Vendorclub.findById(academy_id);
    if (!academy) {
      return res.status(404).json({
        statusCode: 404,
        message: "No academy found with the given ID."
      });
    }

    const now = moment();

    // ✅ Fetch active bookings for this academy
    const bookings = await Booking.find({
      academy_id,
      booking_status: { $in: [0, 1] }, // pending or confirmed
    }).lean();

    console.log("Total bookings found:", bookings.length);

    // ✅ Filter only future bookings
    const futureBookings = bookings.filter((booking) => {
      // booking_date is in DD-MM-YYYY, slot_time is in "hh:mm A - hh:mm A"
      const slotStart = booking.slot_time.split(" - ")[0];
      const bookingMoment = moment(
        `${booking.booking_date} ${slotStart}`,
        "DD-MM-YYYY hh:mm A"
      );
      return bookingMoment.isAfter(now);
    });

    console.log("Future bookings found:", futureBookings.length);

    if (futureBookings.length > 0) {
      return res.status(400).json({
        statusCode: 400,
        message:
          "Cannot delete academy. There are active future bookings associated with this academy.",
        activeBookings: futureBookings.length,
      });
    }

    // ✅ If no future bookings, proceed with deletion
    await Vendorclub.findByIdAndDelete(academy_id);

    return res.status(201).json({
      statusCode: 201,
      message: "Academic details deleted successfully.",
    });

  } catch (error) {
    console.error("Error in deleteAcademicDetails:", error.message, error.stack);
    return res.status(501).json({
      statusCode: 501,
      message: "Internal server error."
    });
  }
};


export const readGamesByLocality = async (req, res) => {
  try {
    const { location_id, category_id, subcategory_id } = req.body;
    const cog_sub = req.user?.sub;

    if (!location_id || !category_id || !subcategory_id) {
      return res.status(404).json({
        message: "location_id, category_id, and subcategory_id are required"
      });
    }

    const student = await studentModel.findOne({ cognito_sub: cog_sub });

    if (!student) {
      return res.status(404).json({ statusCode: 404, message: "Student not found" });
    }

    const langCode = student.langCode;

    // 🟡 1. Get all branches with given location_id
    const branches = await branchModel.find({ locality: location_id }).select("_id");
    if (!branches.length) {
      return res.status(404).json({ statusCode: 204, message: "No branches found for this location", data: [] });
    }
    const branchIds = branches.map(b => b._id);

    // 🟡 2. Get vendorClubs matching those branches
    const vendorClubs = await Vendorclub.find({
      branch_id: { $in: branchIds },
      category_id,
      subcategory_id
    });

    const userLocation = await localities.findById(location_id);

    if (!vendorClubs.length) {
      return res.status(404).json({ statusCode: 204, message: "No clubs found for this location", data: [] });
    }

    const vendorIds = vendorClubs.map(vc => vc.vendor_id);
    const vendors = await VendorMou.find({ _id: { $in: vendorIds } }).lean();

    // 🟡 Prepare translation if needed
    let translatedVendorNames = vendors;
    if (langCode && langCode !== "en") {
      const textsToTranslate = [];
      const indexMap = [];

      vendors.forEach((vendor, idx) => {
        if (vendor.academy_name) {
          textsToTranslate.push(vendor.academy_name);
          indexMap.push({ idx, originalText: vendor.academy_name });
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

          translatedVendorNames = JSON.parse(JSON.stringify(vendors)); // deep clone

          translatedTexts.forEach((translatedText, i) => {
            const { idx, originalText } = indexMap[i];
            translatedVendorNames[idx].academic_nameOriginal = originalText;
            translatedVendorNames[idx].academy_name = translatedText;
          });
        } catch (err) {
          console.error("Translation error:", err);
          translatedVendorNames = vendors; // fallback
        }
      }
    }

    // 📦 Prepare final result
    const results = await Promise.all(
      vendorClubs.map(async club => {
        const vendor = translatedVendorNames.find(v => v._id.toString() === club.vendor_id.toString());
        const distance = await getDistanceFromGoogleAPI(userLocation.locality_name, club.address);

        return {
          academy_id: club._id,
          vendor_id: club.vendor_id,
          academy_name: vendor?.academy_name || null,
          academy_nameOriginal: vendor?.academic_nameOriginal || null,
          category_id: club.category_id,
          subcategory_id: club.subcategory_id,
          academy_image: club.academy_image || null,
          distance: distance || "Unknown"
        };
      })
    );

    res.status(200).json({
      statusCode: 201,
      message: "Data retrieved successfully.",
      data: results
    });

  } catch (error) {
    console.error("Error in readGamesByLocality:", error);
    res.status(500).json({ statusCode: 500, message: "Internal Server Error" });
  }
};



export const readGamesByLocalitySlot = async (req, res) => {
  try {
    const { location_id, latitude, longitude, category_id, subcategory_id } = req.body;
    const cog_sub = req.user?.sub;

    // 🧩 Validate Inputs
    if ((!location_id && (!latitude || !longitude)) || !category_id || !subcategory_id) {
      return res.status(404).json({
        message: "Either location_id or latitude/longitude, and category_id, subcategory_id are required",
      });
    }

    // 🧩 Student Check
    const student = await studentModel.findOne({ cognito_sub: cog_sub });
    if (!student)
      return res.status(404).json({ statusCode: 404, message: "Student not found" });

    const langCode = student.langCode;


    let branchFilter = { status: 1 }
    if (location_id) branchFilter.locality = location_id;

    const branches = await branchModel.find(branchFilter).select("_id address latitude longitude locality");


    if (!branches.length) {
      return res.status(404).json({
        statusCode: 404,
        message: "No branches found",
        data: [],
      });
    }

    const branchIds = branches.map((b) => b._id);
    const branchMap = {};
    branches.forEach((b) => (branchMap[b._id.toString()] = b));

    // 🧩 Get Vendor Clubs for category/subcategory
    const vendorClubs = await Vendorclub.find({
      branch_id: { $in: branchIds },
      category_id,
      subcategory_id,
    });

    if (!vendorClubs.length) {
      return res.status(404).json({
        statusCode: 404,
        message: "No clubs found",
        data: [],
      });
    }

    // 🧩 Vendor info (fetch only existing vendors)
    const vendorIds = vendorClubs.map(vc => vc.vendor_id);

    const vendors = await VendorMou.find({ _id: { $in: vendorIds } })
      .select("_id academy_name shop_time")
      .lean();

    // 🧩 Filter out clubs with no matching vendor
    const vendorIdsInMou = vendors.map(v => v._id.toString());
    const validVendorClubs = vendorClubs.filter(vc =>
      vendorIdsInMou.includes(vc.vendor_id.toString())
    );

    if (!validVendorClubs.length) {
      return res.status(404).json({
        statusCode: 404,
        message: "No valid vendor clubs found",
        data: [],
      });
    }

    // 🧩 Slot counts
    const academyIds = validVendorClubs.map((vc) => vc._id);
    const slotCounts = await Promise.all(
      academyIds.map(async (academyId) => {
        const count = await Slot.countDocuments({ academy_id: academyId, slot_status: "1" });
        return { academy_id: academyId, slot_count: count };
      })
    );
    const slotCountMap = {};
    slotCounts.forEach(({ academy_id, slot_count }) => {
      slotCountMap[academy_id.toString()] = slot_count;
    });

    // 🧩 Translate vendor names if language != en
    let translatedVendorNames = vendors;
    if (langCode && langCode !== "en") {
      const textsToTranslate = [];
      const indexMap = [];

      vendors.forEach((vendor, idx) => {
        if (vendor.academy_name) {
          textsToTranslate.push(vendor.academy_name);
          indexMap.push({ idx, originalText: vendor.academy_name });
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
          const translatedTexts = response.translations.map((t) => t.translatedText);

          translatedVendorNames = JSON.parse(JSON.stringify(vendors));
          translatedTexts.forEach((translatedText, i) => {
            const { idx, originalText } = indexMap[i];
            translatedVendorNames[idx].academy_nameOriginal = originalText;
            translatedVendorNames[idx].academy_name = translatedText;
          });
        } catch (err) {
          console.error("Translation error:", err);
          translatedVendorNames = vendors;
        }
      }
    }

    // 🧩 Prepare final results
    const results = await Promise.all(
      validVendorClubs.map(async (club) => {
        const vendor = translatedVendorNames.find(
          (v) => v._id.toString() === club.vendor_id.toString()
        );
        const branch = branchMap[club.branch_id.toString()];

        let distance = "Unknown";

        if (latitude && longitude && branch?.latitude && branch?.longitude) {
          // Use Haversine formula if user provided coordinates
          distance = getDistanceFromLatLon(latitude, longitude, branch.latitude, branch.longitude).toFixed(2);
        } else if (location_id) {
          // Fallback to locality + city
          const userLocation = await localities.findById(location_id).lean();
          const city = await District.findById(userLocation.city_id).lean();
          const fromAddressParts = [];
          if (userLocation.locality_name) fromAddressParts.push(userLocation.locality_name);
          if (city?.name) fromAddressParts.push(city.name);
          const fromAddress = fromAddressParts.join(", ");
          const toAddress = branch?.address || "Unknown branch";

          distance = await getDistanceFromGoogleAPI(fromAddress, toAddress);
        }

        const slotCount = slotCountMap[club._id.toString()] || 0;

        return {
          academy_id: club._id,
          vendor_id: club.vendor_id,
          academy_name: vendor?.academy_name || null,
          academy_nameOriginal: vendor?.academy_nameOriginal || null,
          category_id: club.category_id,
          subcategory_id: club.subcategory_id,
          academy_image: club.academy_image || null,
          branch_address: branch?.address || null,
          distance,
          slot_count: slotCount,
          shop_time: vendor?.shop_time || null,
        };
      })
    );

    // 🧩 Response
    res.status(200).json({
      statusCode: 201,
      message: "Data retrieved successfully.",
      data: results,
    });
  } catch (error) {
    console.error("Error in readGamesByLocalitySlot:", error);
    res.status(500).json({
      statusCode: 500,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};


// export const readGamesByLocalitySlot = async (req, res) => {
//   try {
//     const { location_id, latitude, longitude, category_id, subcategory_id } = req.body;
//     const cog_sub = req.user?.sub;

//     // 🧩 Validate Inputs
//     if ((!location_id && (!latitude || !longitude)) || !category_id || !subcategory_id) {
//       return res.status(404).json({
//         message: "Either location_id or latitude/longitude, and category_id, subcategory_id are required",
//       });
//     }

//     // 🧩 Student Check
//     const student = await studentModel.findOne({ cognito_sub: cog_sub });
//     if (!student)
//       return res.status(404).json({ statusCode: 404, message: "Student not found" });

//     const langCode = student.langCode;

//     // 🧩 Get Branches for the locality (or nearby if coordinates given)
//     let branchFilter = {};
//     if (location_id) branchFilter.locality = location_id;
//     const branches = await branchModel.find(branchFilter).select("_id address latitude longitude locality");

//     if (!branches.length) {
//       return res.status(404).json({
//         statusCode: 404,
//         message: "No branches found",
//         data: [],
//       });
//     }

//     const branchIds = branches.map((b) => b._id);
//     const branchMap = {};
//     branches.forEach((b) => (branchMap[b._id.toString()] = b));

//     // 🧩 Get Vendor Clubs for category/subcategory
//     const vendorClubs = await Vendorclub.find({
//       branch_id: { $in: branchIds },
//       category_id,
//       subcategory_id,
//     });

//     if (!vendorClubs.length) {
//       return res.status(404).json({
//         statusCode: 404,
//         message: "No clubs found",
//         data: [],
//       });
//     }

//     // 🧩 Vendor info
//     const vendorIds = vendorClubs.map((vc) => vc.vendor_id);
//     const vendors = await VendorMou.find({ _id: { $in: vendorIds } })
//       .select("_id academy_name shop_time") // 👈 include shop_time
//       .lean();

//     // 🧩 Slot counts
//     const academyIds = vendorClubs.map((vc) => vc._id);
//     const slotCounts = await Promise.all(
//       academyIds.map(async (academyId) => {
//         const count = await Slot.countDocuments({ academy_id: academyId, slot_status: "1" });
//         return { academy_id: academyId, slot_count: count };
//       })
//     );
//     const slotCountMap = {};
//     slotCounts.forEach(({ academy_id, slot_count }) => {
//       slotCountMap[academy_id.toString()] = slot_count;
//     });

//     // 🧩 Translate vendor names if language != en
//     let translatedVendorNames = vendors;
//     if (langCode && langCode !== "en") {
//       const textsToTranslate = [];
//       const indexMap = [];

//       vendors.forEach((vendor, idx) => {
//         if (vendor.academy_name) {
//           textsToTranslate.push(vendor.academy_name);
//           indexMap.push({ idx, originalText: vendor.academy_name });
//         }
//       });

//       if (textsToTranslate.length > 0) {
//         try {
//           const request = {
//             parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
//             contents: textsToTranslate,
//             mimeType: "text/plain",
//             sourceLanguageCode: "en",
//             targetLanguageCode: langCode,
//           };
//           const [response] = await translationClient.translateText(request);
//           const translatedTexts = response.translations.map((t) => t.translatedText);

//           translatedVendorNames = JSON.parse(JSON.stringify(vendors));
//           translatedTexts.forEach((translatedText, i) => {
//             const { idx, originalText } = indexMap[i];
//             translatedVendorNames[idx].academy_nameOriginal = originalText;
//             translatedVendorNames[idx].academy_name = translatedText;
//           });
//         } catch (err) {
//           console.error("Translation error:", err);
//           translatedVendorNames = vendors;
//         }
//       }
//     }

//     // 🧩 Prepare final results
//     const results = await Promise.all(
//       vendorClubs.map(async (club) => {
//         const vendor = translatedVendorNames.find(
//           (v) => v._id.toString() === club.vendor_id.toString()
//         );
//         const branch = branchMap[club.branch_id.toString()];

//         let distance = "Unknown";

//         if (latitude && longitude && branch?.latitude && branch?.longitude) {
//           // Use Haversine formula if user provided coordinates
//           distance = getDistanceFromLatLon(latitude, longitude, branch.latitude, branch.longitude).toFixed(2);
//         } else if (location_id) {
//           // Fallback to locality + city
//           const userLocation = await localities.findById(location_id).lean();
//           const city = await District.findById(userLocation.city_id).lean();
//           const fromAddressParts = [];
//           if (userLocation.locality_name) fromAddressParts.push(userLocation.locality_name);
//           if (city?.name) fromAddressParts.push(city.name);
//           const fromAddress = fromAddressParts.join(", ");
//           const toAddress = branch?.address || "Unknown branch";
//           distance = await getDistanceFromGoogleAPI(fromAddress, toAddress);
//         }

//         const slotCount = slotCountMap[club._id.toString()] || 0;

//         return {
//           academy_id: club._id,
//           vendor_id: club.vendor_id,
//           academy_name: vendor?.academy_name || null,
//           academy_nameOriginal: vendor?.academy_nameOriginal || null,
//           category_id: club.category_id,
//           subcategory_id: club.subcategory_id,
//           academy_image: club.academy_image || null,
//           branch_address: branch?.address || null,
//           distance,
//           slot_count: slotCount,
//           shop_time: vendor?.shop_time || null, 
//         };
//       })
//     );

//     // 🧩 Response
//     res.status(200).json({
//       statusCode: 201,
//       message: "Data retrieved successfully.",
//       data: results,
//     });
//   } catch (error) {
//     console.error("Error in readGamesByLocalitySlot:", error);
//     res.status(500).json({
//       statusCode: 500,
//       message: "Internal Server Error",
//       error: error.message,
//     });
//   }
// };




// Utility to calculate distance in km
function getDistanceFromLatLon(lat1, lon1, lat2, lon2) {
  const R = 6371; // Radius of earth in km
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) *
    Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // Distance in km
}

function deg2rad(deg) {
  return deg * (Math.PI / 180);
}




// export const readGamesByLocality = async (req, res) => {
//   try {
//     const { location_id, category_id, subcategory_id } = req.body;
//     const cog_sub = req.user?.sub;

//     if (!location_id || !category_id || !subcategory_id) {
//       return res.status(404).json({
//         message: "location_id, category_id, and subcategory_id are required"
//       });
//     }

//     const student = await studentModel.findOne({ cognito_sub: cog_sub });

//     if (!student) {
//       return res.status(404).json({ statusCode: 404, message: "Student not found" });
//     }

//     const langCode = student.langCode;

//     const vendorClubs = await Vendorclub.find({
//       locality: location_id,
//       category_id,
//       subcategory_id
//     });

//     const userLocation = await localities.findById(location_id);

//     if (!vendorClubs || vendorClubs.length === 0) {
//       return res.status(404).json({ statusCode: 204, message: "No clubs found for this location", data: [] });
//     }

//     const vendorIds = vendorClubs.map(vc => vc.vendor_id);
//     const vendors = await VendorMou.find({ _id: { $in: vendorIds } }).lean();

//     // 🟡 Prepare translation if needed
//     let translatedVendorNames = vendors;
//     if (langCode && langCode !== "en") {
//       const textsToTranslate = [];
//       const indexMap = [];

//       vendors.forEach((vendor, idx) => {
//         if (vendor.academy_name) {
//           textsToTranslate.push(vendor.academy_name);
//           indexMap.push({ idx, originalText: vendor.academy_name });
//         }
//       });

//       if (textsToTranslate.length > 0) {
//         try {
//           const request = {
//             parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
//             contents: textsToTranslate,
//             mimeType: "text/plain",
//             sourceLanguageCode: "en",
//             targetLanguageCode: langCode,
//           };

//           const [response] = await translationClient.translateText(request);
//           const translatedTexts = response.translations.map(t => t.translatedText);

//           translatedVendorNames = JSON.parse(JSON.stringify(vendors)); // deep clone

//           translatedTexts.forEach((translatedText, i) => {
//             const { idx, originalText } = indexMap[i];
//             translatedVendorNames[idx].academic_nameOriginal = originalText;
//             translatedVendorNames[idx].academy_name = translatedText;
//           });
//         } catch (err) {
//           console.error("Translation error:", err);
//           translatedVendorNames = vendors; // fallback
//         }
//       }
//     }

//     // 📦 Prepare final result
//     const results = await Promise.all(
//       vendorClubs.map(async club => {
//         const vendor = translatedVendorNames.find(v => v._id.toString() === club.vendor_id.toString());
//         const distance = await getDistanceFromGoogleAPI(userLocation.locality_name, club.address);

//         return {
//           academy_id: club._id,
//           vendor_id: club.vendor_id,
//           academy_name: vendor?.academy_name || null,
//           academy_nameOriginal: vendor?.academic_nameOriginal || null,
//           category_id: club.category_id,
//           subcategory_id: club.subcategory_id,
//           academy_image: club.academy_image || null,
//           distance: distance || "Unknown"
//         };
//       })
//     );

//     res.status(200).json({
//       statusCode: 201,
//       message: "Data retrieved successfully.",
//       data: results
//     });

//   } catch (error) {
//     console.error("Error in readGamesByLocality:", error);
//     res.status(500).json({ statusCode: 500, message: "Internal Server Error" });
//   }
// };


export const readGamesByLocalityVendor = async (req, res) => {
  try {
    const { location_id, category_id, subcategory_id } = req.body;

    if (!location_id || !category_id || !subcategory_id) {
      return res.status(404).json({
        message: "location_id, category_id, and subcategory_id are required"
      });
    }

    // Step 1: Get branches in this locality
    const branches = await branchModel.find({ locality: location_id }).select("_id").lean();
    if (!branches.length) {
      return res.status(404).json({
        statusCode: 204,
        message: "No branches found for this locality",
        data: []
      });
    }

    const branchIds = branches.map(b => b._id);

    // Step 2: Find vendor clubs linked to these branches
    const vendorClubs = await Vendorclub.find({
      branch_id: { $in: branchIds },
      category_id,
      subcategory_id
    }).lean();

    if (!vendorClubs.length) {
      return res.status(404).json({
        statusCode: 204,
        message: "No clubs found for this location",
        data: []
      });
    }

    // Step 3: Fetch vendors
    const vendorIds = vendorClubs.map(vc => vc.vendor_id);
    const vendors = await VendorMou.find({ _id: { $in: vendorIds } }).lean();

    // Step 4: Fetch locality details for distance calculation
    const userLocation = await localities.findById(location_id).lean();

    // Step 5: Prepare final result
    const results = await Promise.all(
      vendorClubs.map(async club => {
        const vendor = vendors.find(v => v._id.toString() === club.vendor_id.toString());
        const distance = await getDistanceFromGoogleAPI(userLocation.locality_name, club.address);

        return {
          academy_id: club._id,
          vendor_id: club.vendor_id,
          academy_name: vendor?.academy_name || null,
          category_id: club.category_id,
          subcategory_id: club.subcategory_id,
          academy_image: club.academy_image || null,
          distance: distance || "Unknown"
        };
      })
    );

    res.status(200).json({
      statusCode: 201,
      message: "Data retrieved successfully.",
      data: results
    });

  } catch (error) {
    console.error("Error in readGamesByLocality:", error);
    res.status(500).json({
      statusCode: 500,
      message: "Internal Server Error"
    });
  }
};

// export const readGamesByLocalityVendor = async (req, res) => {
//   try {
//     const { location_id, category_id, subcategory_id } = req.body;

//     if (!location_id || !category_id || !subcategory_id) {
//       return res.status(404).json({
//         message: "location_id, category_id, and subcategory_id are required"
//       });
//     }

//     const vendorClubs = await Vendorclub.find({
//       locality: location_id,
//       category_id,
//       subcategory_id
//     });

//     const userLocation = await localities.findById(location_id);

//     if (!vendorClubs || vendorClubs.length === 0) {
//       return res.status(404).json({
//         statusCode: 204,
//         message: "No clubs found for this location",
//         data: []
//       });
//     }

//     const vendorIds = vendorClubs.map(vc => vc.vendor_id);
//     const vendors = await VendorMou.find({ _id: { $in: vendorIds } }).lean();

//     const results = await Promise.all(
//       vendorClubs.map(async club => {
//         const vendor = vendors.find(v => v._id.toString() === club.vendor_id.toString());
//         const distance = await getDistanceFromGoogleAPI(userLocation.locality_name, club.address);

//         return {
//           academy_id: club._id,
//           vendor_id: club.vendor_id,
//           academy_name: vendor?.academy_name || null,
//           category_id: club.category_id,
//           subcategory_id: club.subcategory_id,
//           academy_image: club.academy_image || null,
//           distance: distance || "Unknown"
//         };
//       })
//     );

//     res.status(200).json({
//       statusCode: 201,
//       message: "Data retrieved successfully.",
//       data: results
//     });

//   } catch (error) {
//     console.error("Error in readGamesByLocality:", error);
//     res.status(500).json({
//       statusCode: 500,
//       message: "Internal Server Error"
//     });
//   }
// };
















export const getUserStatus = async (req, res) => {
  const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];

  const sub = req.user.sub

  if (!token) {
    return res.status(404).json({ statusCode: 404, message: "Access denied. No token provided." });
  }

  const vendor = await VendorMou.findOne({ cognito_sub: sub });
  if (!vendor) {
    return res.status(404).json({ statusCode: 404, message: "Vendor not found" });
  }
  const vendor_id = vendor._id.toString()
  const session = await ActiveSessions.findOne({
    userId: vendor.cognito_sub,
  })



  const clubDetails = await Vendorclub.find({ vendor_id })
    .populate("subcategory_id", "subcategory_name")
    .populate("vendor_id", "signingAuthority_Name academy_name email mobile_number address shop_time profile_image is_password_reset");



  return res.status(201).json({
    statusCode: 201,
    message: "Access token fetched successfully",
    data: {
      userDetails: {
        vendor_id: vendor._id,
        vendor_name: vendor.signingAuthority_Name,
        shop_time: vendor.shop_time,
        profile_image: vendor.profile_image,
        academy_name: vendor.academy_name,
        email: vendor.email,
        mobile_number: vendor.mobile_number,
        is_password_reset: vendor.is_password_reset,
        role: "Vendor"

      },
      clubDetails: clubDetails?.map(club => ({
        _id: club._id,

      })),
    }
  })
}




export const delete_cognito_user_vendor = async (req, res) => {
  const { username } = req.body

  if (!username) {
    return res.status(400).json({ status: "error", statusCode: 400, message: "username is required" })
  }

  try {
    const isVendorAvailable = await VendorMou.findOne({
      email: username
    })



    if (isVendorAvailable) {
      await VendorMou.findByIdAndDelete(isVendorAvailable._id)
    }


    try {
      const adminParams = {
        UserPoolId: vendorUserPoolId,
        Username: username
      };


      const command = new AdminDeleteUserCommand(adminParams);
      await vendorCognitoIdentityServiceProvider.send(command);
      return res.status(200).json({ status: "success", statusCode: 201, message: "Cognito user deleted successfully" })
    } catch (error) {
      return res.status(500).json({ status: "error", statusCode: 500, message: "Error deleting Cognito user", error: error.message })
    }
  } catch (error) {
    return res.status(500).json({ status: "error", statusCode: 500, message: "Error deleting Cognito user", error: error.message })
  }
};










//you have to work rekha

// Get All Vendors
export const getVendors = async (req, res) => {
  try {
    const vendors = await VendorMou.find();
    res.status(201).json(vendors);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get allv vendors
export const getAllVendors = async (req, res) => {
  try {
    const { page, limit, search } = req.body;

    // Create regex for case-insensitive search
    const searchRegex = new RegExp(search, "i");

    // Build query
    const query = {
      vendor_status: { $ne: "3" },
      ...(search && {
        $or: [
          { email: { $regex: searchRegex } },
          { academic_name: { $regex: searchRegex } },
        ],
      }),
    };;

    // Count total vendors matching search
    const totalVendors = await VendorMou.countDocuments(query);

    // Fetch paginated vendors
    const vendors = await VendorMou.find(query)
      .skip((page - 1) * limit)
      .limit(limit);

    // If no vendors found
    if (!vendors || vendors.length === 0) {
      return res.status(404).json({
        statusCode: 404,
        message: "No vendors found",
      });
    }

    return res.status(200).json({
      statusCode: 201,
      data: vendors,
      total: totalVendors,
      page: parseInt(page),
      totalPages: Math.ceil(totalVendors / limit),
      message: "Vendors fetched successfully",
    });
  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      message: error.message,
    });
  }
};


// Get Vendor by ID
export const getVendorById = async (req, res) => {
  try {
    const vendor = await VendorMou.findById(req.params.id);
    if (!vendor) return res.status(404).json({ message: "Vendor not found" });
    res.status(200).json(vendor);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Update Vendor with Confirm Password Check
export const updateVendor = async (req, res) => {
  try {
    const { password, confirmPassword, ...updateData } = req.body;

    // If password is provided, check confirm password
    if (password) {
      if (password !== confirmPassword) {
        return res.status(404).json({ message: "Passwords do not match" });
      }
      updateData.password = await bcrypt.hash(password, 10);
    }

    const updatedVendor = await VendorMou.findByIdAndUpdate(req.params.id, updateData, { new: true });

    if (!updatedVendor) return res.status(404).json({ message: "Vendor not found" });

    res.status(200).json({ message: "Vendor updated successfully", vendor: updatedVendor });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Delete Vendor
export const deleteVendor = async (req, res) => {
  const { id } = req.body
  try {
    const deletedVendor = await VendorMou.findById(id);
    deletedVendor.vendor_status = '3';
    await deletedVendor.save()
    if (!deletedVendor) return res.status(404).json({ message: "Vendor not found" });

    res.status(200).json({ message: "Vendor deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


export const timeSlotDetails = async (req, res) => {
  try {
    const { vendor_id, subcategory_id, category_id } = req.body;

    if (!vendor_id || !subcategory_id || !category_id) {
      return res.status(404).json({ message: "vendor_id, subcategory_id, and category_id are required" });
    }

    const categoryData = await Vendorclub.findOne({
      vendor_id,
      subcategory_id,
      category_id
    });

    const parseJSONField = (field) => {
      try {
        if (Array.isArray(field) && field.length > 0) {
          return JSON.parse(field[0]);
        }
        return [];
      } catch (err) {
        return [];
      }
    };

    const formatOpenTime = (start, end) => {
      if (start && end) {
        return `${start} - ${end}`;
      }
      return null;
    };

    const response = {
      statusCode: categoryData ? 201 : 404,
      message: categoryData ? "Data retrieved successfully" : "No data found",
      available_days: parseJSONField(categoryData?.available_days),
      available_dates: parseJSONField(categoryData?.available_dates),
      available_time: parseJSONField(categoryData?.available_time),
      amenities: parseJSONField(categoryData?.amenities),
      open_time: formatOpenTime(categoryData?.start_time, categoryData?.end_time)
    };

    res.status(response.statusCode).json({ data: response });

  } catch (error) {
    console.error(error);
    res.status(500).json({ statusCode: 500, message: "Internal Server Error" });
  }
};


const generateProfileImage = async (firstName) => {
  try {
    const canvas = createCanvas(200, 200);
    const ctx = canvas.getContext("2d");

    // Background color
    const colors = ['#4CAF50', '#2196F3', '#9C27B0', '#FF9800', '#E91E63'];
    ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw initials
    const initials = `${firstName?.[0]?.toUpperCase() || "U"}`;
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 80px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(initials, canvas.width / 2, canvas.height / 2);

    // Convert canvas to buffer
    const buffer = canvas.toBuffer("image/jpeg");

    // Unique filename
    const uniqueFilename = `${uuidv4()}.jpg`;

    // Upload to S3
    const uploadParams = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: `wellnessandsports/superadmin-vendorclub-profileimage/${uniqueFilename}`,
      Body: buffer,
      ContentType: "image/jpeg",
    };

    await s3.send(new PutObjectCommand(uploadParams));

    // Return the full image URL
    const profilePicUrl = `${process.env.WELLNESS_BASE_URL}/superadmin-vendorclub-profileimage/${uniqueFilename}`;
    return profilePicUrl;

  } catch (error) {
    console.error("Error generating profile image:", error);
    throw error;
  }
};



export const logout_vendor = async (req, res) => {
  try {

    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];

    const sub = req.user?.sub
    console.log("sub", sub)
    if (!sub) {
      return res.status(401).json({
        statusCode: 401,
        status: "error",
        forceLogout: true,
        message: "Token is required to log out.",
      });
    }


    // Find and delete session
    const session = await ActiveSessions.findOne({ userId: sub });
    // if (!session) {
    //   return res.status(401).json({
    //     statusCode: 401,
    //     status: "error",
    //     forceLogout: true,
    //     message: "Session expired or invalid",
    //   });
    // }

    console.log("session", session)

    try {
      const command = new GlobalSignOutCommand({ AccessToken: token });
      await vendorCognitoIdentityServiceProvider.send(command);
    } catch (error) {
      console.error("GlobalSignOutCommand Error:", error);
    }

    // Revoke refresh token
    if (session?.refreshToken) {
      try {
        const revokeCommand = new RevokeTokenCommand({
          Token: session.refreshToken,
          ClientId: vendorClientId,
          ClientSecret: vendorClientSecret,
        });
        await vendorCognitoIdentityServiceProvider.send(revokeCommand);
      } catch (error) {
        console.error("Token Revoke Error:", error);
      }
    } else {
      console.warn("⚠️ No refreshToken found for user session");
    }

    // Delete session
    await ActiveSessions.deleteOne({ userId: sub });



    // Clear cookies
    res.clearCookie("auth_token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      path: "/"
    });

    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      path: "/"
    });


    return res.status(201).json({
      statusCode: 201,
      status: "success",
      message: "Logout successful",
    });

  } catch (error) {
    console.log("Logout Error:", error);


    res.status(500).json({
      statusCode: 500,
      status: "error",
      message: error.message,
    });
  }
}

export const sendOTPToPhone = async (req, res) => {
  try {
    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
    const sub = req.user.sub
    if (!token) {
      throw new Error("No access token found. User is not logged in.");
    }

    const vendorDetails = await VendorMou.findOne({ cognito_sub: sub })
    const vendor_phone_number = vendorDetails.mobile_number
    if (!vendor_phone_number) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Phone number is required"
      })
    }

    const command = new GetUserAttributeVerificationCodeCommand({
      AccessToken: token,
      AttributeName: "phone_number"
    })

    const response = await vendorCognitoIdentityServiceProvider.send(command)
    if (response) {
      return res.status(201).json({
        statusCode: 201,
        message: "OTP sent successfully"
      })
    }
    return res.status(400).json({
      statusCode: 400,
      message: error.message
    })
  }
  catch (error) {
    return res.status(500).json({
      statusCode: 500,
      error: error.message
    })
  }
}

export const verify_mobile_number = async (req, res) => {
  const { otp } = req.body
  try {
    if (!otp) {
      return res.status(400).json({
        statusCode: 400,
        message: "OTP is required"
      })
    }
    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
    const sub = req.user.sub
    if (!token) {
      throw new Error("No access token found. User is not logged in.");
    }

    const vendorDetails = await VendorMou.findOne({ cognito_sub: sub })
    if (!vendorDetails) {
      return res.status(400).json({
        statusCode: 400,
        message: "No vendor details found"
      })
    }

    if (vendorDetails.mobileVerified === true) {
      return res.status(400).json({
        statusCode: 400,
        message: "Mobile number is already verified"
      });
    }


    const command = new VerifyUserAttributeCommand({
      AccessToken: token,
      AttributeName: "phone_number",
      Code: otp
    });


    const response = await vendorCognitoIdentityServiceProvider.send(command);


    vendorDetails.mobileVerified = true;
    await vendorDetails.save();

    return res.status(200).json({
      statusCode: 201,
      message: "Phone number verified successfully and updated in database",
    });




  } catch (error) {
    if (error.message.includes("Invalid verification code provided, please try again.")) {
      return res.status(400).json({
        statusCode: 400,
        message: "Invalid verification code provided",
        error: error.message
      })
    }
    return res.status(500).json({
      statusCode: 500,
      error: error.message
    });
  }
}


// EMail verify

export const sendOTPToEmail = async (req, res) => {
  try {
    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
    const sub = req.user.sub;

    if (!token) {
      throw new Error("No access token found. User is not logged in.");
    }

    const vendorDetails = await VendorMou.findOne({ cognito_sub: sub });
    const vendor_email = vendorDetails?.email;

    if (!vendor_email) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Email is required",
      });
    }

    const command = new GetUserAttributeVerificationCodeCommand({
      AccessToken: token,
      AttributeName: "email",
    });

    const response = await vendorCognitoIdentityServiceProvider.send(command);

    if (response) {
      return res.status(201).json({
        statusCode: 201,
        message: "Email verification code sent successfully",
      });
    }

    return res.status(400).json({
      statusCode: 400,
      message: "Failed to send verification code",
    });

  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      error: error.message,
    });
  }
};


export const verify_email_address = async (req, res) => {
  const { otp } = req.body;

  try {
    if (!otp) {
      return res.status(400).json({
        statusCode: 400,
        message: "OTP is required",
      });
    }

    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
    const sub = req.user.sub;

    if (!token) {
      throw new Error("No access token found. User is not logged in.");
    }

    const vendorDetails = await VendorMou.findOne({ cognito_sub: sub });

    if (!vendorDetails) {
      return res.status(400).json({
        statusCode: 400,
        message: "No vendor details found",
      });
    }

    if (vendorDetails.emailVerified === true) {
      return res.status(400).json({
        statusCode: 400,
        message: "Email is already verified",
      });
    }

    const command = new VerifyUserAttributeCommand({
      AccessToken: token,
      AttributeName: "email",
      Code: otp,
    });

    const response = await vendorCognitoIdentityServiceProvider.send(command);

    vendorDetails.emailVerified = true;
    await vendorDetails.save();

    return res.status(200).json({
      statusCode: 201,
      message: "Email verified successfully and updated in database",
    });

  } catch (error) {
    if (error.message.includes("Invalid verification code provided")) {
      return res.status(400).json({
        statusCode: 400,
        message: "Invalid verification code provided",
      });
    }

    return res.status(500).json({
      statusCode: 500,
      error: error.message,
    });
  }
};


export const vendorResendConfirmationCode = async (req, res) => {
  const { email } = req.body

  const existingVendor = await VendorMou.findOne({
    email: email
  })

  if (!existingVendor) {
    return res.status(400).json({
      statusCode: 400,
      message: "No vendor available"
    })
  }

  const params = {
    ClientId: vendorClientId,
    SecretHash: generateSecretHash(email, vendorClientId, vendorClientSecret),
    Username: email,
  }

  try {
    const command = new ResendConfirmationCodeCommand(params)
    const response = await vendorCognitoIdentityServiceProvider.send(command)
    return res.status(200).json({ statusCode: 201, message: "Confirmation code resent successfully.", data: response })
  } catch (error) {
    return res.status(500).json({ statusCode: 500, error: error.message })
  }
}
export const changeVendorPassword = async (req, res) => {
  const { email, newPassword, confirmPassword } = req.body;

  try {
    // Validation
    if (!email || !newPassword || !confirmPassword) {
      return res.status(400).json({
        status: false,
        statusCode: 400,
        message: "Email, new password, and confirm password are required",
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        status: false,
        statusCode: 400,
        message: "New password and confirm password do not match",
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        status: false,
        statusCode: 400,
        message: "Password must be at least 8 characters long",
      });
    }

    // Find vendor
    const vendor = await VendorMou.findOne({ email });
    if (!vendor) {
      return res.status(404).json({
        status: false,
        statusCode: 404,
        message: "Vendor not found",
      });
    }


    // Check if new password is same as current password
    const isSamePassword = await bcrypt.compare(newPassword, vendor.password);
    if (isSamePassword) {
      return res.status(400).json({
        status: false,
        statusCode: 400,
        message: "New password must be different from current password",
      });
    }

    try {
      // Update password in Cognito
      const params = {
        Password: newPassword,
        UserPoolId: vendorUserPoolId,
        Username: email,
        Permanent: true,
      };

      const command = new AdminSetUserPasswordCommand(params);
      await vendorCognitoIdentityServiceProvider.send(command);
    } catch (cognitoError) {
      console.error("Cognito password update error:", cognitoError);
      return res.status(500).json({
        status: false,
        statusCode: 500,
        message: "Failed to update password in authentication system",
        error: cognitoError.message,
      });
    }

    // Hash new password
    const hashedNewPassword = await bcrypt.hash(newPassword, 10);

    // Determine if this is the first password change
    const isFirstPasswordChange = vendor.isTempPassword || !vendor.firstPasswordChangeCompleted;

    // Update vendor record with all password-related flags
    vendor.password = hashedNewPassword;
    vendor.isTempPassword = false; // No longer temporary
    vendor.hasChangedPassword = true; // User has changed password
    vendor.firstPasswordChangeCompleted = true; // First password change is completed
    vendor.passwordChangedAt = new Date(); // Update timestamp
    vendor.is_password_reset = true;

    await vendor.save();

    // Invalidate all existing sessions to force re-login with new password
    await ActiveSessions.deleteMany({ userId: vendor.cognito_sub });

    // Send different responses based on whether this was first password change
    if (isFirstPasswordChange) {
      // First password change completed
      return res.status(201).json({
        status: true,
        statusCode: 201,
        message: "Password changed successfully! Your account setup is now complete. Please login again with your new password.",
        passwordChangeType: "FIRST_TIME",
        accountStatus: "FULLY_ACTIVATED",
        flags: {
          isTempPassword: false,
          hasChangedPassword: true,
          firstPasswordChangeCompleted: true,
          canAccessFullFeatures: true
        },
        requiresReLogin: true,
        nextAction: "LOGIN_WITH_NEW_PASSWORD"
      });
    } else {
      // Subsequent password change
      return res.status(201).json({
        status: true,
        statusCode: 201,
        message: "Password changed successfully. Please login again with your new password.",
        passwordChangeType: "REGULAR_CHANGE",
        accountStatus: "ACTIVE",
        flags: {
          isTempPassword: false,
          hasChangedPassword: true,
          firstPasswordChangeCompleted: true,
          canAccessFullFeatures: true
        },
        requiresReLogin: true,
        nextAction: "LOGIN_WITH_NEW_PASSWORD"
      });
    }

  } catch (error) {
    console.error("Password change error:", error);
    return res.status(500).json({
      status: false,
      statusCode: 500,
      message: "Internal server error during password change",
      error: error.message,
    });
  }
};

// Additional helper function to check vendor account status
export const getVendorAccountStatus = async (req, res) => {
  const { email } = req.params;

  try {
    const vendor = await VendorMou.findOne({ email }).select(
      'email signingAuthority_Name isTempPassword hasChangedPassword firstPasswordChangeCompleted passwordChangedAt'
    );

    if (!vendor) {
      return res.status(404).json({
        status: false,
        statusCode: 404,
        message: "Vendor not found",
      });
    }

    return res.status(201).json({
      status: true,
      statusCode: 201,
      data: {
        email: vendor.email,
        vendorName: vendor.signingAuthority_Name,
        accountStatus: {
          isTempPassword: vendor.isTempPassword,
          hasChangedPassword: vendor.hasChangedPassword,
          firstPasswordChangeCompleted: vendor.firstPasswordChangeCompleted,
          canAccessFullFeatures: vendor.firstPasswordChangeCompleted && vendor.hasChangedPassword,
          passwordLastChanged: vendor.passwordChangedAt,
          requiresPasswordChange: vendor.isTempPassword || !vendor.firstPasswordChangeCompleted
        }
      }
    });

  } catch (error) {
    return res.status(500).json({
      status: false,
      statusCode: 500,
      message: "Error retrieving account status",
      error: error.message,
    });
  }
};


// export const vendor_mail_template = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   const { mail_template_type } = req.body;

//   if (!mail_template_type) {
//     return res.status(400).json({ statusCode: 400, error: "type required" });
//   }

//   // const params = {
//   //   ClientId: vendorClientId,
//   //   SecretHash: generateSecretHash(email, vendorClientId, vendorClientSecret),
//   //   Username: email,
//   //   ConfirmationCode: confirmationCode,
//   // };

//   try { 




//     if (mail_template_type === 1) {

//       await sendEmail({
//         to: 'vigneshmurugan.dev@gmail.com',
//         subject: `Vendor Mail Template 1 :`,
//         html: `
//           <p>Dear Admin,</p>
//           <p>Please verify the below vendor:</p>
//           <ul>
//             <li>Vendor Name: ${updatedVendor.vendor_name}</li>
//             <li>Email: ${updatedVendor.email}</li>
//           </ul>
//           <p>Regards,<br>
//           Skillorea</p>
//         `,
//       });

//       // await sendEmail({
//       //   to: `${email}`,
//       //   subject: `Hello Vendor Your Registration Mail`,
//       //   html: `
//       //     <p>Dear ${updatedVendor.vendor_name},</p>
//       //     <p>Your Registration is Successful! Please wait for confirmation within an hour.</p>
//       //     <p>Regards,<br>
//       //     Skillorea</p>
//       //   `,
//       // });

//       await session.commitTransaction();
//       return res.status(201).json({
//         statusCode: 201,
//         message: "Register successfully! Please Wait For Confirmation",
//       });
//     }

//     else {
//       await session.commitTransaction();

//       return res.status(404).json({ error: "mail not found" });
//     }
//   } catch (error) {
//     if (error.name === 'InvalidParameterException' && error.message.includes("already confirmed")) {
//     } else {
//       await session.abortTransaction();
//       return res.status(400).json({ error: error.message, statusCode: 400 });
//     }
//   }
// };


// Template 1: Booking Session Details
const bookingSessionTemplate = (data) => `
  <!DOCTYPE html>
  <html lang="en">
  <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Booking session details - Skillorea</title>
      <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { 
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; 
              background-color: #f5f5f5; 
              line-height: 1.4;
          }
          .container { 
              max-width: 500px; 
              margin: 0 auto; 
              background: white; 
              border-radius: 8px;
              box-shadow: 0 2px 8px rgba(0,0,0,0.1);
          }
          .content { 
              padding: 30px; 
          }
          .logo { 
              margin-bottom: 25px; 
          }
          .logo img { 
              height: 40px; 
              width: auto;
          }
          .greeting { 
              font-size: 20px; 
              color: #070759; 
              font-weight: 600; 
              margin-bottom: 20px; 
          }
          .thank-message { 
              color: #333; 
              font-size: 14px; 
              margin-bottom: 20px; 
          }
          .details-intro { 
              color: #333; 
              font-size: 14px; 
              margin-bottom: 20px; 
          }
          .details-list { 
              margin-bottom: 25px; 
          }
          .detail-item { 
              display: flex; 
              margin-bottom: 8px; 
              font-size: 14px;
          }
          .detail-label { 
              color: #666; 
              min-width: 80px; 
              display: flex;
              align-items: center;
          }
          .detail-separator { 
              margin: 0 10px; 
              color: #666; 
          }
          .detail-value { 
              color: #333; 
              font-weight: 500; 
          }
          .wait-message { 
              color: #333; 
              font-size: 14px; 
              margin-bottom: 30px; 
          }
          .footer { 
              background: #070759; 
              color: white; 
              padding: 25px 30px; 
              text-align: center; 
              border-radius: 0 0 8px 8px;
          }
          .footer-message { 
              font-size: 16px; 
              font-weight: 600; 
              margin-bottom: 15px; 
          }
          .footer-regards { 
              font-size: 14px; 
              margin-bottom: 20px; 
          }
          .footer-team { 
              font-size: 13px; 
              opacity: 0.9; 
              margin-bottom: 20px;
          }
        .social-links { 
              display: flex; 
              justify-content: center; 
              gap: 15px; 
          }
          .social-icon { 
              width: 32px; 
              height: 32px; 
              background: rgba(255,255,255,0.2); 
              border-radius: 50%; 
              display: flex; 
              align-items: center; 
              justify-content: center; 
              color: white; 
              text-decoration: none; 
              font-size: 14px;
              transition: background-color 0.3s;
          }
          .social-icon:hover { 
              background: rgba(255,255,255,0.3); 
          }

      </style>
  </head>
  <body>
      <div class="container">
          <div class="content">
              <div class="logo">
                  <img src="https://skillorea.test.ktig.info/assets/new_logo-BSk9fRNf.png" alt="Skillorea" />
              </div>
              
              <div class="greeting">Dear ${data.name || 'Diya'},</div>
              
              <div class="thank-message">
                  Thank you for booking a session on Skillorea!
              </div>
              
              <div class="details-intro">
                  Your booking details are as follows:
              </div>
              
              <div class="details-list">
                  <div class="detail-item">
                      <span class="detail-label">Category</span>
                      <span class="detail-separator">:</span>
                      <span class="detail-value">${data.category || 'Cricket'}</span>
                  </div>
                  <div class="detail-item">
                      <span class="detail-label">Venue</span>
                      <span class="detail-separator">:</span>
                      <span class="detail-value">${data.venue || 'Skillorea, ATT Colony'}</span>
                  </div>
                  <div class="detail-item">
                      <span class="detail-label">Date</span>
                      <span class="detail-separator">:</span>
                      <span class="detail-value">${data.date || '08-08-2025'}</span>
                  </div>
                  <div class="detail-item">
                      <span class="detail-label">Time</span>
                      <span class="detail-separator">:</span>
                      <span class="detail-value">${data.time || '12:00 PM - 01:00 PM'}</span>
                  </div>
                  <div class="detail-item">
                      <span class="detail-label">Booking ID</span>
                      <span class="detail-separator">:</span>
                      <span class="detail-value">${data.bookingId || 'SOS37328959252'}</span>
                  </div>
              </div>
              
              <div class="wait-message">
                  Please wait for vendor confirmation. You will be notified once it's approved.
              </div>
          </div>
          
          <div class="footer">
              <div class="footer-message">
                  Ready to shine? Let's begin your success story!
              </div>
              <div class="footer-regards">
                  Best Regards,
              </div>
              <div class="footer-team">
                  The Skillorea Team
              </div>
              <div class="">
                      <a href="https://www.instagram.com/skill_orea/" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/instagram.png" alt="Instagram" width="30">
                      </a>
                      <a href="https://www.facebook.com/skillorea" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/facebook.png" alt="Facebook" width="30">
                      </a>
                      <a href="https://x.com/skillorea" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/x.png" alt="Twitter" width="30">
                      </a>
                      <a href="https://www.linkedin.com/company/skillorea/?viewAsMember=true" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/linkedin.png" alt="LinkedIn" width="30">
                      </a>
                      <a href="https://www.youtube.com/@Skillorea" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/youtube-play.png" alt="YouTube" width="30">
                      </a>
              </div>
          </div>
      </div>
  </body>
  </html>
`;

const UserBookingConfirmationTemplate = (data) => `

<!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>Booking Confirmation - Skillorea</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5; line-height: 1.4; }
        .container { max-width: 500px; margin: 20px auto; background: white; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
        .content { padding: 30px; }
        .logo { margin-bottom: 25px; }
        .logo img { height: 40px; width: auto; }
        .greeting { font-size: 20px; color: #070759; font-weight: 600; margin-bottom: 20px; }
        .message { color: #333; font-size: 14px; margin-bottom: 20px; }
        .details-intro { color: #333; font-size: 14px; margin-bottom: 20px; }
        .details-list { margin-bottom: 25px; }
        .detail-item { display: flex; margin-bottom: 8px; font-size: 14px; }
        .detail-label { color: #666; min-width: 80px; display: flex; align-items: center; }
        .detail-separator { margin: 0 10px; color: #666; }
        .detail-value { color: #333; font-weight: 500; }
        .footer { background: #070759; color: white; padding: 25px 30px; text-align: center; border-radius: 0 0 8px 8px; }
        .footer-message { font-size: 16px; font-weight: 600; margin-bottom: 15px; }
        .footer-regards { font-size: 14px; margin-bottom: 20px; }
        .footer-team { font-size: 13px; opacity: 0.9; margin-bottom: 20px; }
        .link { color: #070759; text-decoration: underline; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="content">
          <div class="logo">
            <img src="https://skillorea.test.ktig.info/assets/new_logo-BSk9fRNf.png" alt="Skillorea" />
          </div>
          <div class="greeting">Dear ${data.name || 'Student'},</div>
          <div class="message">
            Your <strong>${data.category}</strong> booking at <strong>${data.venue}</strong> on <strong>${data.date}</strong> during <strong>${data.time}</strong> is confirmed.
          </div>
          <div class="details-intro">
            Booking details:
          </div>
          <div class="details-list">
            <div class="detail-item">
              <span class="detail-label">Link</span>
              <span class="detail-separator">:</span>
              <span class="detail-value"><a href="${data.link}" class="link">${data.link}</a></span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Booking ID</span>
              <span class="detail-separator">:</span>
              <span class="detail-value">${data.bookingId}</span>
            </div>
          </div>
          <div class="message">
            We look forward to your participation!
          </div>
        </div>
        <div class="footer">
          <div class="footer-message">
            Ready to shine? Let's begin your success story!
          </div>
          <div class="footer-regards">
            Best Regards,
          </div>
          <div class="footer-team">
            The Skillorea Team
          </div>
        </div>
      </div>
    </body>
    </html>
`;

// Template 2: Vendor Onboarding
const vendorOnboardingTemplate = (data) => `
  <!DOCTYPE html>
  <html lang="en">
  <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Vendor Onboarding - Skillorea</title>
      <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { 
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; 
              background-color: #f5f5f5; 
              line-height: 1.4;
          }
          .container { 
              max-width: 500px; 
              margin: 0 auto; 
              background: white; 
              border-radius: 8px;
              box-shadow: 0 2px 8px rgba(0,0,0,0.1);
          }
          .content { 
              padding: 30px; 
          }
          .logo { 
              margin-bottom: 25px; 
          }
          .logo img { 
              height: 40px; 
              width: auto;
          }
          .greeting { 
              font-size: 20px; 
              color: #070759; 
              font-weight: 600; 
              margin-bottom: 20px; 
          }
          .message { 
              color: #333; 
              font-size: 14px; 
              margin-bottom: 20px; 
          }
          .credentials-intro { 
              color: #333; 
              font-size: 14px; 
              margin-bottom: 15px; 
          }
          .credentials-list { 
              margin-bottom: 20px; 
          }
          .credential-item { 
              display: flex; 
              margin-bottom: 8px; 
              font-size: 14px;
          }
          .credential-label { 
              color: #666; 
              min-width: 120px; 
              display: flex;
              align-items: center;
          }
          .credential-separator { 
              margin: 0 10px; 
              color: #666; 
          }
          .credential-value { 
              color: #333; 
              font-weight: 500; 
          }
          .safe-message { 
              color: #333; 
              font-size: 14px; 
              margin-bottom: 30px; 
          }
          .footer { 
              background: #070759; 
              color: white; 
              padding: 25px 30px; 
              text-align: center; 
              border-radius: 0 0 8px 8px;
          }
          .footer-message { 
              font-size: 16px; 
              font-weight: 600; 
              margin-bottom: 15px; 
          }
          .footer-regards { 
              font-size: 14px; 
              margin-bottom: 20px; 
          }
          .footer-team { 
              font-size: 13px; 
              opacity: 0.9; 
              margin-bottom: 20px;
          }
        .social-links { 
  display: flex !important; 
  justify-content: center !important; 
  gap: 15px !important; 
}

.social-icon { 
  width: 32px !important; 
  height: 32px !important; 
  background: rgba(255,255,255,0.2) !important; 
  border-radius: 50% !important; 
  display: flex !important; 
  align-items: center !important; 
  justify-content: center !important; 
  color: white !important; 
  text-decoration: none !important; 
  font-size: 14px !important;
  transition: background-color 0.3s !important;
}

.social-icon:hover { 
  background: rgba(255,255,255,0.3) !important; 
}

      </style>
  </head>
  <body>
      <div class="container">
          <div class="content">
              <div class="logo">
                  <img src="https://skillorea.test.ktig.info/assets/new_logo-BSk9fRNf.png" alt="Skillorea" />
              </div>
              
              <div class="greeting">Dear ${data.name || 'Diya'},</div>
              
              <div class="message">
                  Your vendor account has been created. Below are your credentials:
              </div>
              
              <div class="credentials-list">
                  <div class="credential-item">
                      <span class="credential-label">Email</span>
                      <span class="credential-separator">:</span>
                      <span class="credential-value">${data.email || 'kooleescognittec@gmail.com'}</span>
                  </div>
                  <div class="credential-item">
                      <span class="credential-label">Password</span>
                      <span class="credential-separator">:</span>
                      <span class="credential-value">${data.password || 'SOTes@950#'}</span>
                  </div>
                  <div class="credential-item">
                      <span class="credential-label">Vendor Login Link</span>
                      <span class="credential-separator">:</span>
                      <span class="credential-value">${data.loginUrl || 'https://www.skillorevendorsports.test.ktig.info'}</span>
                  </div>
              </div>
              
              <div class="safe-message">
                  Please keep this information safe.
              </div>
          </div>
          
          <div class="footer">
              <div class="footer-message">
                  Ready to shine? Let's begin your success story!
              </div>
              <div class="footer-regards">
                  Best Regards,
              </div>
              <div class="footer-team">
                  The Skillorea Team
              </div>
              <div class="">
                  <a href="https://www.instagram.com/skill_orea/" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/instagram.png" alt="Instagram" width="30">
                      </a>
                      <a href="https://www.facebook.com/skillorea" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/facebook.png" alt="Facebook" width="30">
                      </a>
                      <a href="https://x.com/skillorea" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/x.png" alt="Twitter" width="30">
                      </a>
                      <a href="https://www.linkedin.com/company/skillorea/?viewAsMember=true" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/linkedin.png" alt="LinkedIn" width="30">
                      </a>
                      <a href="https://www.youtube.com/@Skillorea" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/youtube-play.png" alt="YouTube" width="30">
                      </a>
              </div>
          </div>
      </div>
  </body>
  </html>
`;

// Template 3: Booking Cancel
const bookingCancelTemplate = (data) => `
  <!DOCTYPE html>
  <html lang="en">
  <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Booking Cancel - Skillorea</title>
      <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { 
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; 
              background-color: #f5f5f5; 
              line-height: 1.4;
          }
          .container { 
              max-width: 500px; 
              margin: 0 auto; 
              background: white; 
              border-radius: 8px;
              box-shadow: 0 2px 8px rgba(0,0,0,0.1);
          }
          .content { 
              padding: 30px; 
          }
          .logo { 
              margin-bottom: 25px; 
          }
          .logo img { 
              height: 40px; 
              width: auto;
          }
          .greeting { 
              font-size: 20px; 
              color: #070759; 
              font-weight: 600; 
              margin-bottom: 20px; 
          }
          .message { 
              color: #333; 
              font-size: 14px; 
              margin-bottom: 25px; 
          }
          .details-list { 
              margin-bottom: 30px; 
          }
          .detail-item { 
              display: flex; 
              margin-bottom: 8px; 
              font-size: 14px;
          }
          .detail-label { 
              color: #666; 
              min-width: 80px; 
              display: flex;
              align-items: center;
          }
          .detail-separator { 
              margin: 0 10px; 
              color: #666; 
          }
          .detail-value { 
              color: #333; 
              font-weight: 500; 
          }
          .footer { 
              background: #070759; 
              color: white; 
              padding: 25px 30px; 
              text-align: center; 
              border-radius: 0 0 8px 8px;
          }
          .footer-message { 
              font-size: 16px; 
              font-weight: 600; 
              margin-bottom: 15px; 
          }
          .footer-regards { 
              font-size: 14px; 
              margin-bottom: 20px; 
          }
          .footer-team { 
              font-size: 13px; 
              opacity: 0.9; 
              margin-bottom: 20px;
          }
          .social-links { 
              display: flex; 
              justify-content: center; 
              gap: 15px; 
          }
          .social-icon { 
              width: 32px; 
              height: 32px; 
              background: rgba(255,255,255,0.2); 
              border-radius: 50%; 
              display: flex; 
              align-items: center; 
              justify-content: center; 
              color: white; 
              text-decoration: none; 
              font-size: 14px;
              transition: background-color 0.3s;
          }
          .social-icon:hover { 
              background: rgba(255,255,255,0.3); 
          }
      </style>
  </head>
  <body>
      <div class="container">
          <div class="content">
              <div class="logo">
                  <img src="https://skillorea.test.ktig.info/assets/new_logo-BSk9fRNf.png" alt="Skillorea" />
              </div>
              
              <div class="greeting">Dear ${data.name || 'Diya'},</div>
              
              <div class="message">
                  We regret to inform you that your ${data.session || 'Table Tennis'} session at ${data.location || 'undefined'} has been cancelled.
              </div>
              
              <div class="details-list">
                  <div class="detail-item">
                      <span class="detail-label">Reason</span>
                      <span class="detail-separator">:</span>
                      <span class="detail-value">${data.reason || 'I have a personal emergency and cannot make it to the appointment.'}</span>
                  </div>
                  <div class="detail-item">
                      <span class="detail-label">Booking ID</span>
                      <span class="detail-separator">:</span>
                      <span class="detail-value">${data.bookingId || 'SOS37328959252'}</span>
                  </div>
              </div>
          </div>
          
          <div class="footer">
              <div class="footer-message">
                  Ready to shine? Let's begin your success story!
              </div>
              <div class="footer-regards">
                  Best Regards,
              </div>
              <div class="footer-team">
                  The Skillorea Team
              </div>
              <div class="">
                   <a href="https://www.instagram.com/skill_orea/" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/instagram.png" alt="Instagram" width="30">
                      </a>
                      <a href="https://www.facebook.com/skillorea" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/facebook.png" alt="Facebook" width="30">
                      </a>
                      <a href="https://x.com/skillorea" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/x.png" alt="Twitter" width="30">
                      </a>
                      <a href="https://www.linkedin.com/company/skillorea/?viewAsMember=true" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/linkedin.png" alt="LinkedIn" width="30">
                      </a>
                      <a href="https://www.youtube.com/@Skillorea" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/youtube-play.png" alt="YouTube" width="30">
                      </a>
              </div>
          </div>
      </div>
  </body>
  </html>
`;

// Template 4: Reschedule Booking
const rescheduleBookingTemplate = (data) => `
  <!DOCTYPE html>
  <html lang="en">
  <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Reschedule Booking - Skillorea</title>
      <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { 
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; 
              background-color: #f5f5f5; 
              line-height: 1.4;
          }
          .container { 
              max-width: 500px; 
              margin: 0 auto; 
              background: white; 
              border-radius: 8px;
              box-shadow: 0 2px 8px rgba(0,0,0,0.1);
          }
          .content { 
              padding: 30px; 
          }
          .logo { 
              margin-bottom: 25px; 
          }
          .logo img { 
              height: 40px; 
              width: auto;
          }
          .greeting { 
              font-size: 20px; 
              color: #070759; 
              font-weight: 600; 
              margin-bottom: 20px; 
          }
          .message { 
              color: #333; 
              font-size: 14px; 
              margin-bottom: 20px; 
          }
          .instruction { 
              color: #333; 
              font-size: 14px; 
              margin-bottom: 25px; 
          }
          .details-list { 
              margin-bottom: 30px; 
          }
          .detail-item { 
              display: flex; 
              margin-bottom: 8px; 
              font-size: 14px;
          }
          .detail-label { 
              color: #666; 
              min-width: 80px; 
              display: flex;
              align-items: center;
          }
          .detail-separator { 
              margin: 0 10px; 
              color: #666; 
          }
          .detail-value { 
              color: #333; 
              font-weight: 500; 
          }
          .footer { 
              background: #070759; 
              color: white; 
              padding: 25px 30px; 
              text-align: center; 
              border-radius: 0 0 8px 8px;
          }
          .footer-message { 
              font-size: 16px; 
              font-weight: 600; 
              margin-bottom: 15px; 
          }
          .footer-regards { 
              font-size: 14px; 
              margin-bottom: 20px; 
          }
          .footer-team { 
              font-size: 13px; 
              opacity: 0.9; 
              margin-bottom: 20px;
          }
          .social-links { 
              display: flex; 
              justify-content: center; 
              gap: 15px; 
          }
          .social-icon { 
              width: 32px; 
              height: 32px; 
              background: rgba(255,255,255,0.2); 
              border-radius: 50%; 
              display: flex; 
              align-items: center; 
              justify-content: center; 
              color: white; 
              text-decoration: none; 
              font-size: 14px;
              transition: background-color 0.3s;
          }
          .social-icon:hover { 
              background: rgba(255,255,255,0.3); 
          }
      </style>
  </head>
  <body>
      <div class="container">
          <div class="content">
              <div class="logo">
                  <img src="https://skillorea.test.ktig.info/assets/new_logo-BSk9fRNf.png" alt="Skillorea" />
              </div>
              
              <div class="greeting">Dear ${data.name || 'Diya'},</div>
              
              <div class="message">
                  Your ${data.session || 'Table Tennis'} session at ${data.location || 'undefined'} needs rescheduling.
              </div>
              
              <div class="instruction">
                  Please choose a new time.
              </div>
              
              <div class="details-list">
                  <div class="detail-item">
                      <span class="detail-label">Booking ID</span>
                      <span class="detail-separator">:</span>
                      <span class="detail-value">${data.bookingId || 'SOS37328959252'}</span>
                  </div>
              </div>
          </div>
          
          <div class="footer">
              <div class="footer-message">
                  Ready to shine? Let's begin your success story!
              </div>
              <div class="footer-regards">
                  Best Regards,
              </div>
              <div class="footer-team">
                  The Skillorea Team
              </div>
              <div class="">
                   <a href="https://www.instagram.com/skill_orea/" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/instagram.png" alt="Instagram" width="30">
                      </a>
                      <a href="https://www.facebook.com/skillorea" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/facebook.png" alt="Facebook" width="30">
                      </a>
                      <a href="https://x.com/skillorea" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/x.png" alt="Twitter" width="30">
                      </a>
                      <a href="https://www.linkedin.com/company/skillorea/?viewAsMember=true" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/linkedin.png" alt="LinkedIn" width="30">
                      </a>
                      <a href="https://www.youtube.com/@Skillorea" target="_blank" style="text-decoration: none; margin: 0 5px;">
                        <img src="https://img.icons8.com/ios-filled/50/ffffff/youtube-play.png" alt="YouTube" width="30">
                      </a>
              </div>
          </div>
      </div>
  </body>
  </html>
`;

// Email Templates Configuration
// Email Templates Configuration - Exact Match
const EXACT_EMAIL_TEMPLATES = {
  1: {
    template: bookingSessionTemplate,
    subject: 'Booking session details - Skillorea',
    description: 'Booking confirmation with session details'
  },
  2: {
    template: vendorOnboardingTemplate,
    subject: 'Vendor Onboarding - Skillorea',
    description: 'Vendor account created with credentials'
  },
  3: {
    template: bookingCancelTemplate,
    subject: 'Booking Cancel - Skillorea',
    description: 'Booking cancellation notification'
  },
  4: {
    template: rescheduleBookingTemplate,
    subject: 'Reschedule Booking - Skillorea',
    description: 'Booking reschedule request'
  }
};

// Main vendor mail template function
// Updated vendor mail template function with exact designs
export const vendor_mail_template = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { mail_template_type, vendor_data = {}, user_data = {} } = req.body;

    // Validation
    if (!mail_template_type) {
      await session.abortTransaction();
      return res.status(400).json({
        statusCode: 400,
        error: "mail_template_type required"
      });
    }

    if (![1, 2, 3, 4].includes(mail_template_type)) {
      await session.abortTransaction();
      return res.status(400).json({
        statusCode: 400,
        error: "Invalid template type. Use 1, 2, 3, or 4"
      });
    }

    const templateConfig = EXACT_EMAIL_TEMPLATES[mail_template_type];
    const emailData = { ...vendor_data, ...user_data };
    const emailHtml = templateConfig.template(emailData);

    // Send email based on template type
    if (emailData.email) {
      await sendEmail({
        to: emailData.email,
        subject: templateConfig.subject,
        html: emailHtml
      });
    }

    // Always send to admin for tracking
    await sendEmail({
      to: 'vigneshmurugan.dev@gmail.com',
      subject: `Admin: ${templateConfig.subject}`,
      html: emailHtml
    });

    await session.commitTransaction();
    return res.status(201).json({
      statusCode: 201,
      message: `${templateConfig.description} sent successfully!`,
      template_type: mail_template_type,
      sent_at: new Date().toISOString()
    });

  } catch (error) {
    await session.abortTransaction();
    console.error('Email sending error:', error);
    return res.status(500).json({
      statusCode: 500,
      error: 'Failed to send email',
      details: error.message
    });
  } finally {
    session.endSession();
  }
};

// Export templates for individual use
export {
  bookingSessionTemplate,
  UserBookingConfirmationTemplate,
  vendorOnboardingTemplate,
  bookingCancelTemplate,
  rescheduleBookingTemplate,
  EXACT_EMAIL_TEMPLATES
};

// Usage examples:

/* 
// Type 1: Vendor Registration Confirmation
POST /api/vendor-mail-template
{
  "mail_template_type": 1,
  "vendor_data": {
    "vendor_name": "John Sports Academy",
    "email": "john@example.com",
    "phone": "+91 9876543210"
  }
}

// Type 2: Vendor Approval
POST /api/vendor-mail-template
{
  "mail_template_type": 2,
  "vendor_data": {
    "vendor_name": "John Sports Academy",
    "email": "john@example.com",
    "loginUrl": "https://vendor.skillorea.com"
  }
}

// Type 3: Vendor Rejection
POST /api/vendor-mail-template
{
  "mail_template_type": 3,
  "vendor_data": {
    "vendor_name": "John Sports Academy",
    "email": "john@example.com",
    "reason": "Insufficient documentation provided",
    "applicationId": "SK2024001"
  }
}

// Type 4: Admin Notification
POST /api/vendor-mail-template
{
  "mail_template_type": 4,
  "vendor_data": {
    "vendor_name": "John Sports Academy",
    "email": "john@example.com",
    "phone": "+91 9876543210",
    "business_type": "Sports Training",
    "location": "Chennai, Tamil Nadu"
  }
}
*/

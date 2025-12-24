import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import SuperAdmin from "../models/super_admin_model.js";
import Roles from "../models/roles_models/rolesModel.js";
import mongoose from "mongoose"
import crypto from "crypto";
import { AdminGetUserCommand, GlobalSignOutCommand, RevokeTokenCommand, SignUpCommand } from "@aws-sdk/client-cognito-identity-provider";
import { ConfirmSignUpCommand } from "@aws-sdk/client-cognito-identity-provider"
import Student from '../models/student_models/studentModel.js'
import { superAdminClientId, superAdminClientSecret, superAdminCognito_signing_url, superAdminCognitoIdentityServiceProvider, superAdminUserPoolId } from "../config/Cognito/superAdmin.js";
import axios from "axios";
import jwt from "jsonwebtoken";
import jwkToPem from 'jwk-to-pem';
import fetch from 'node-fetch';
import { v4 as uuidv4 } from "uuid";
import { S3Client, PutObjectCommand,DeleteObjectCommand } from "@aws-sdk/client-s3";
import path from "path";


dotenv.config();

// SECRET HASH
const generateSecretHash = ( username, clientId, clientSecret ) => {
  return crypto
  . createHmac("sha256", clientSecret)
    .update(username + clientId)
    .digest("base64");
}

// Generate a unique Super Admin ID
const generateSuperadminId = () => {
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


const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});


// Register a new Super Admin user
const generateAndUploadAvatar = async (name) => {
  try {
    // Generate initials from name
    const initials = name
      .split(" ")
      .slice(0, 2)
      .map((word) => word[0].toUpperCase())
      .join("");

    // Fallback to first two letters if initials can't be generated
    const avatarText = initials.length >= 2 ? initials : name.substring(0, 2).toUpperCase();

    // Generate avatar URL
    const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(
      avatarText
    )}&background=random&size=256&bold=true&color=fff&length=${avatarText.length}`;

    // Fetch the avatar image
    const response = await fetch(avatarUrl);
    if (!response.ok) {
      throw new Error("Failed to fetch avatar image");
    }

    const buffer = await response.buffer();
    const fileName = `profile/${uuidv4()}.png`;

    // Upload to S3
    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME,
        Key: fileName,
        Body: buffer,
        ContentType: "image/png"
      })
    );

    return `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${fileName}`;
  } catch (error) {
    console.error("Avatar generation error:", error);
    throw error;
  }
};

export const registerSuperAdmin = async (req, res) => {
  const {
    user_name,
    email,
    mobile_number,
    gender,
    password,
    confirm_password,
  } = req.body;

  try {
    // Validate input fields
    if (!user_name || !email || !mobile_number || !gender || !password || !confirm_password) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "All fields are required.",
      });
    }

    // Validate email format
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Invalid email format.",
      });
    }

    // Check if email is already in use
    const existingUser = await SuperAdmin.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Email is already in use.",
      });
    }

    // Validate mobile number (Indian format)
    const mobileNumberRegex = /^[7-9][0-9]{9}$/;
    if (!mobileNumberRegex.test(mobile_number)) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Invalid mobile number format. Please provide a valid 10-digit Indian mobile number.",
      });
    }

    // Check if passwords match
    if (password !== confirm_password) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Passwords do not match.",
      });
    }

    // Validate password strength
    const passwordStrengthRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (!passwordStrengthRegex.test(password)) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message:
          "Password must be at least 8 characters long, contain at least one uppercase letter, one number, and one special character.",
      });
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash(password, parseInt(process.env.BCRYPT_SALT_ROUNDS));

    // Generate unique superadmin ID
    let superadmin_id = generateSuperadminId();
    while (await SuperAdmin.findOne({ superadmin_id })) {
      superadmin_id = generateSuperadminId();
    }

    // Find the "Super Admin" role
    const superAdminRole = await Roles.findOne({ role_name: "Super Admin" });
    if (!superAdminRole) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Role 'Super Admin' not found.",
      });
    }

    // Generate and upload profile image
    const profile_image = await generateAndUploadAvatar(user_name);

    // Cognito Signup
    const params = {
      ClientId: superAdminClientId,
      SecretHash: generateSecretHash(email, superAdminClientId, superAdminClientSecret),
      Username: email,
      Password: password,
      UserAttributes: [
        { Name: "email", Value: email },
        { Name: "phone_number", Value: `+91${mobile_number}` }, // Ensure proper format
        { Name: "name", Value: user_name },
        { Name: "picture", Value: profile_image }, // Add profile image to Cognito attributes
      ],
    };

    const command = new SignUpCommand(params);
    const cognitoResponse = await superAdminCognitoIdentityServiceProvider.send(command);

    if (!cognitoResponse.UserSub) {
      throw new Error("Cognito did not return a UserSub.");
    }

    // Create and save the new Super Admin
    const newSuperAdmin = new SuperAdmin({
      cognito_sub: cognitoResponse.UserSub,
      superadmin_id,
      superadminname: user_name,
      email,
      mobile_number,
      gender,
      password: hashedPassword,
      role_id: superAdminRole._id,
      user_confirmation: true,
      profile_image // Add profile image URL to the SuperAdmin document
    });

    await newSuperAdmin.save();

    // Prepare response data
    const superAdminResponse = newSuperAdmin.toObject();
    delete superAdminResponse.password;
    delete superAdminResponse.__v;

    // Respond with success
    res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "SuperAdmin registered successfully",
      superAdmin: superAdminResponse,
    });

  } catch (error) {
    console.error("Error registering Super Admin:", error);
    res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error",
      error: error.message
    });
  }
};



// SuperAdminConfirmRegistrationValidationApi

export const superAdminconfirmRegistration = async (req, res) => {
    const { email, confirmationCode } = req.body;
    const params = {
        ClientId: superAdminClientId,
        SecretHash: generateSecretHash(email, superAdminClientId, superAdminClientSecret),
        Username: email,
        ConfirmationCode: confirmationCode
    };

    try {
        const command = new ConfirmSignUpCommand(params);
        const response = await superAdminCognitoIdentityServiceProvider.send(command);

        if (!response) {
            return res.status(400).json({ error: "Email not confirmed" });
        }

        const userData = await superAdminCognitoIdentityServiceProvider.send(
      new AdminGetUserCommand({
        UserPoolId: superAdminUserPoolId,
        Username: email,
      })
    );

     const attributes = {};
    userData.UserAttributes.forEach(attr => {
      attributes[attr.Name] = attr.Value;
    });

     const isEmailVerified = attributes.email_verified === "true";
    const isPhoneVerified = attributes.phone_number_verified === "true";

    // Step 3: Update DB
    let update = { user_confirmation: true };
    if (isEmailVerified) update.emailVerified = true;
    if (isPhoneVerified) update.mobileVerified = true;

    let user = await SuperAdmin.findOneAndUpdate(
      { email : email},
      {$set : update},
      {new : true}
    )
        if (!user) {
      return res.status(404).json({ statusCode: 403, error: "User not found in Super Admin records" });
    }
        // Updating emailVerified field in the database
    const superAdmin = user.toObject();
    delete superAdmin.password
        res.status(201).json({ 
            statusCode: 201, 
            message: "Email confirmed successfully", 
            data: superAdmin 
        });

    } catch (error) {
        console.error("Error confirming email:", error);
        res.status(400).json({ error: error.message });
    }
};


  export const superadmin_getProfile = async (req, res) => {
    try {
        const superadmin_id = req.body.superadmin_id; 

        // Validate if superadmin_id is provided
        if (!superadmin_id) {
            return res.status(400).json({
                status: "error",
                message: "Super Admin ID is required",
                statusCode: 400,
            });
        }

        // Validate if it's a valid ObjectId before querying
        if (!mongoose.Types.ObjectId.isValid(superadmin_id)) {
            return res.status(400).json({
                status: "error",
                message: "Invalid Super Admin ID format",
                statusCode: 400,
            });
        }

        // Fetch SuperAdmin data
        const superAdmin = await SuperAdmin.findById(superadmin_id);

        if (!superAdmin) {
            return res.status(404).json({
                status: "error",
                message: "Super Admin not found",
                statusCode: 404,
            });
        }

        const data = {
          email:superAdmin.email,
          superadminname:superAdmin.superadminname,
          mobile_number:superAdmin.mobile_number

        }

        res.status(200).json({
            status: "success",
            message: "Super Admin profile fetched successfully",
            statusCode: 201,
            superadmin_data: data,
        });

    } catch (error) {
        console.error("Error fetching Super Admin profile:", error);
        res.status(500).json({
            status: "error",
            message: "Error fetching profile",
            statusCode: 500,
        });
    }
};


export const listDeleteRequests = async (req, res) => {
  try {
    const students = await Student.find({ delete_requested: true })
      .select('student_name student_last_name student_email student_mobile_number parent_mobile_number');

    const result = students.map((student) => ({
      id: student._id,
      name: `${student.student_name || ''} ${student.student_last_name || ''}`.trim(),
      email: student.student_email,
      studentPhone: student.student_mobile_number,
      parentPhone: student.parent_mobile_number,
    }));

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Students awaiting delete approval.",
      data: result,
    });
  } catch (error) {
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error.",
      error: error.message, 
    });
  }
};



export const updateStudentDeleteStatus = async (req, res) => {
  try {
    const { studentId } = req.body;

    if (!studentId) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Student ID is required.",
      });
    }

    const student = await Student.findByIdAndUpdate(
      studentId,
      { status: 3, updated_at: new Date() },
      { new: true }
    );

    if (!student) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Student not found.",
      });
    }

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Delete request marked as pending approval.",
      data: student,
    });
  } catch (error) {
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error.",
      error: error.message, 
    });
  }
};


  
  
export const superAdmin_logout = async (req, res) => {
  try {
    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];

    if (!token) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        forceLogout: true,
        message: "Token is required to log out.",
      });
    }

    // Verify token
    const decoded = jwt.decode(token, { complete: true });
    if (!decoded || !decoded.header || !decoded.header.kid) {
      return res.status(401).json({ message: "Invalid token format" });
    }

    const response = await axios.get(`${superAdminCognito_signing_url}/.well-known/jwks.json`);
    const keys = response.data.keys;
    const key = keys.find((k) => k.kid === decoded.header.kid);

    if (!key) {
      return res.status(401).json({ statusCode : 401, forceLogout: true, message: "Invalid token signature" });
    }


    // Convert JWK to PEM and verify token
    const pem = jwkToPem(key);
    const verified = jwt.verify(token, pem, { algorithms: ["RS256"] });

    // Find and delete session
   


    // try {
    //   const command = new GlobalSignOutCommand({ AccessToken: token });
    //   await superAdminCognitoIdentityServiceProvider.send(command);
    // } catch (error) {
    //   console.error("GlobalSignOutCommand Error:", error);
    // }

    // Clear cookies
    res.clearCookie("auth_token", {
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
    console.error("Logout Error:", error);
    res.status(500).json({
      statusCode: 500,
      status: "error",
      message: error.message,
    });
  }
};


export const updateSuperAdminProfileImage = async (req, res) => {
  try {
    // Validate file exists and ID is provided
    if (!req.file) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "No file uploaded",
      });
    }

    if (!req.body.id) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "SuperAdmin ID is required",
      });
    }

    // Find superadmin
    const superAdmin = await SuperAdmin.findById(req.body.id).select("-password");
    if (!superAdmin) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        message: "SuperAdmin not found",
      });
    }

    // Delete old image if exists
    if (superAdmin.profile_image) {
      try {
        const urlParts = superAdmin.profile_image.split('/');
        const key = `profile/${urlParts[urlParts.length - 1]}`;
        
        await s3.send(new DeleteObjectCommand({
          Bucket: process.env.S3_BUCKET_NAME,
          Key: key,
        }));
      } catch (deleteError) {
        // Continue with upload even if deletion fails
      }
    }

    // Process new image
    const fileExtension = path.extname(req.file.originalname);
    const uniqueFilename = `${uuidv4()}${fileExtension}`;
    const s3Key = `profile/${uniqueFilename}`;

    // Upload to S3
    await s3.send(new PutObjectCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: s3Key,
      Body: req.file.buffer,
      ContentType: req.file.mimetype,
    }));

    // Generate URL
    const profilePicUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${s3Key}`;

    // Update database
    superAdmin.profile_image = profilePicUrl;
    await superAdmin.save();

    // Prepare response
    const responseData = {
      _id: superAdmin._id,
      superadminname: superAdmin.superadminname,
      email: superAdmin.email,
      profile_image: profilePicUrl,
      updatedAt: superAdmin.updatedAt
    };

    return res.status(201).json({
      success: true,
      statusCode: 201,
      message: "Profile image updated successfully",
      data: responseData,
    });

  } catch (error) {
    console.error("Profile image update error:", error);
    return res.status(500).json({
      success: false,
      statusCode: 500,
      message: "Failed to update profile image",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};
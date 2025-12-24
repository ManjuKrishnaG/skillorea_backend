import TeacherRegister from "../../models/TeacherModel/teacherRegisterModel.js";
import fetch from "node-fetch";
import crypto from "crypto";
import {
  AdminCreateUserCommand,
  ForgotPasswordCommand,
  ConfirmForgotPasswordCommand,
  InitiateAuthCommand,
  RespondToAuthChallengeCommand,
  AdminDeleteUserCommand,
} from "@aws-sdk/client-cognito-identity-provider";
import rolesModel from "../../models/roles_models/rolesModel.js";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { v4 as uuidv4 } from "uuid";
import { teacherClientId, teacherClientSecret, teacherCognitoIdentityServiceProvider, teacherUserPoolId } from "../../config/Cognito/teacher.js";
import jwt from "jsonwebtoken";



const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const generateAndUploadAvatar = async (name, session) => {
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");

  const avatarText = initials.length >= 2 ? initials : name.substring(0, 2).toUpperCase();

  const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    avatarText
  )}&background=random&size=128&bold=true&color=fff&length=${avatarText.length}`;

  const response = await fetch(avatarUrl);
  if (!response.ok) {
    throw new Error("Failed to fetch avatar.");
  }

  const buffer = await response.buffer();
  const fileName = `profile/${uuidv4()}.png`;

  await s3.send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: fileName,
      Body: buffer,
      ContentType: "image/png",
    })
  );


  const s3Url = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${fileName}`;
  return s3Url;
};

// Generate Cognito SecretHash
function generateSecretHash(username, clientId, clientSecret) {
  return crypto
    .createHmac("SHA256", clientSecret)
    .update(username + clientId)
    .digest("base64");
}


function generateTempPassword() {
  // Base64 random + required chars for complexity
  return crypto.randomBytes(9).toString("base64").slice(0, 6) + "A@1";
}


// Function to delete a Cognito user
const deleteCognitoUser = async (username) => {
  const adminParams = {
    UserPoolId: teacherUserPoolId,
    Username: username
  };

  const command = new AdminDeleteUserCommand(adminParams);
  return await teacherCognitoIdentityServiceProvider.send(command);
};
export const registerTeacher = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  let cognito_sub = null;
  let teacher_email = null;

  try {
    // Early validation of req.body
    if (!req.body || typeof req.body !== "object") {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Invalid request body",
      });
    }

    const {
      teacher_name,
      gender,
      dateOfBirth,
      dateOfJoining,
      department,
      designation,
      address,
      teacher_mobile,
      teacher_email: email,
      // We won't use the role from request body since we're setting default
    } = req.body;

    teacher_email = email;

    // Validate required fields
    if (!teacher_email) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Teacher email is required",
      });
    }

    if (!teacher_name) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Teacher name is required",
      });
    }

    // Get the default Teacher role by name
    const teacherRole = await rolesModel.findOne({ role_name: "Teacher" }).session(session);
    
    if (!teacherRole) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Default Teacher role not found in the system.",
      });
    }

    // Check if teacher already exists
    const existingTeacher = await TeacherRegister.findOne({ teacher_email }).session(session);
    if (existingTeacher) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Teacher already exists with this email",
      });
    }

    // Generate temporary password
    const temporaryPassword = generateTempPassword();
    const bcryptSaltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS) || 10;
    const hashedPassword = temporaryPassword
      ? await bcrypt.hash(temporaryPassword, bcryptSaltRounds)
      : null;

    // Prepare the create user command for Cognito
    const createUserCommand = new AdminCreateUserCommand({
      UserPoolId: teacherUserPoolId,
      Username: teacher_email,
      TemporaryPassword: temporaryPassword,
      UserAttributes: [
        { Name: "email", Value: teacher_email },
        { Name: "email_verified", Value: "true" },
        { Name: "name", Value: teacher_name },
      ],
      DesiredDeliveryMediums: ["EMAIL"],
    });

    // Send command to Cognito
    const data = await teacherCognitoIdentityServiceProvider.send(createUserCommand);

    // Extract the Cognito sub attribute (user ID)
    const subAttr = data.User.Attributes.find((attr) => attr.Name === "sub");
    cognito_sub = subAttr ? subAttr.Value : null;
    if (!cognito_sub) {
      throw new Error("Failed to retrieve Cognito sub attribute");
    }

    // Generate and upload avatar
    const profileImage = await generateAndUploadAvatar(teacher_name, session);

    // Save teacher in your DB
    const newTeacher = new TeacherRegister({
      teacher_name,
      gender,
      dateOfBirth,
      dateOfJoining,
      department,
      designation,
      address,
      teacher_mobile,
      teacher_email,
      cognito_sub,
      role: teacherRole._id, // Using the default Teacher role
      tempPassword: hashedPassword,
      profileImage,
    });

    await newTeacher.save({ session });

    // Commit the transaction
    await session.commitTransaction();
    session.endSession();

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Teacher registered successfully. Temporary password sent via email.",
      teacher: {
        _id: newTeacher._id,
        teacher_name: newTeacher.teacher_name,
        teacher_email: newTeacher.teacher_email,
        profileImage: newTeacher.profileImage,
      },
    });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();

    // Rollback Cognito user if created
    if (cognito_sub && teacher_email) {
      try {
        await deleteCognitoUser(teacher_email);
      } catch (cognitoDeleteError) {
        console.error("Error deleting Cognito user during rollback:", cognitoDeleteError);
      }
    }

    // Handle specific errors
    if (error.name === "UsernameExistsException") {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Email already exists in Cognito",
        error: "Failed to register teacher",
      });
    }
    if (error.code === 11000) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "A teacher with this email or mobile number already exists",
      });
    }

    console.error("Error in registerTeacher:", error.message);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error during registration",
      error: error.message,
    });
  }
};



export const get_current_user = async (req, res) => {
  try {
     const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({
        statusCode: 401,
        forceLogout: true,
        message: "No access token found. User is not logged in."
      });
    }

    const sub = req.user.sub;
    if (!sub) {
      console.log("No sub provided in getUserStatus");
      return res.status(401).json({
        statusCode: 401,
        forceLogout: true,  
        message: "Invalid user identification"
      });
    }

    const teacher = await TeacherRegister.findOne({ cognito_sub : sub }).select("-password -tempPassword").populate("role", "role_name")
    if(!teacher){
      return res.status(400).json({
        statusCode : 400,
        message : "No teacher found!"
      })
    }

    const userObj = teacher.toObject()
    const roleName = teacher.role?.role_name

    return res.status(201).json({
      statusCode : 201,
      message : "Profile retrieved successfully",
        userDetails: {
          ...userObj,
          role : roleName
        }
    })
  } catch (error) {
    return res.status(500).json({
      statusCode : 500,
      message : "Internal server error",
      error : process.env.NODE_ENV === "development" ? error.message : ""
    })
  }
}

export const tempConfirmLoginTeacher = async (req, res) => {
  const { email, password, confirmPassword, session } = req.body;
  if (!email || !password) {
    return res.status(400).json({ statusCoode: 403, message: "Email and password are required" });
  }

  if (!session) {
    return res.status(400).json({ statusCoode: 403, message: "Session is required" });
  }

  if (password !== confirmPassword) {
    return res.status(400).json({ statusCoode: 403, message: "Passwords do not match" });
  }


  try {
    const user = await TeacherRegister.findOne({ teacher_email: email });

    if (!user) {
      return res.status(404).json({ statusCode: 400, message: "Teacher not found" });
    }
    const bcryptSaltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS) || 10;
    const hashedPassword = password ? await bcrypt.hash(password, bcryptSaltRounds) : null;


    const command = new RespondToAuthChallengeCommand({
      ChallengeName: "NEW_PASSWORD_REQUIRED",
      ClientId: teacherClientId,
      ChallengeResponses: {
        USERNAME: email,
        NEW_PASSWORD: password,
        SECRET_HASH: generateSecretHash(email, teacherClientId, teacherClientSecret),
        "userAttributes.phone_number": `+91${user?.teacher_mobile}`,  // ✅ Correct way to pass required attributes
      },
      Session: session
    });




    const response = await teacherCognitoIdentityServiceProvider.send(command)

    user.password = hashedPassword;
    await user.save()

    const tokenExpiry = response.AuthenticationResult.ExpiresIn;

    res.cookie("auth_token", response.AuthenticationResult.AccessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: 12 * 60 * 60 * 1000,
      path: '/'
    });

    res.cookie("refreshToken", response.AuthenticationResult.RefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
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

    const roleName = user.role.role_name;


    return res.status(200).json({
      statusCode: 201,
      message: "Temp password changed and logged In successfully",
      ...commonResponse,
      userDetails: {
        id: user._id,
        name: user.teacher_name,
        role: roleName,
        email: user.teacher_email,
        phone_number: user.teacher_mobile
      }
    })
  } catch (error) {
    return res.status(500).json({ statusCode: 500, message: error.message, error: "An unexpected error occurred" });
  }
}



export const sendPasswordResetCode = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Valid email is required" });
    }

    const user = await TeacherRegister.findOne({ teacher_email: email });

    if (!user) {
      return res.status(404).json({ statusCode: 404, message: "User not found" });
    }

    // is profile activate with main password
    if (!user.password) {
      return res.status(400).json({ statusCode: 400, message: "Profile is not activate with main password" });
    }

    const command = new ForgotPasswordCommand({
      ClientId: teacherClientId,
      Username: email,
      SecretHash: generateSecretHash(email, teacherClientId, teacherClientSecret)
    })

    const response = await teacherCognitoIdentityServiceProvider.send(command)
    if (response) {
      return res.status(201).json({
        statusCode: 201,
        message: "OTP sent successfully"
      });
    }
    return res.status(400).json({
      statusCode: 400,
      message: "Failed to send OTP"
    });


  } catch (error) {

    if (
      error.name === "LimitExceededException" ||
      error.message?.includes("Attempt limit exceeded")
    ) {
      return res.status(403).json({
        statusCode: 403,
        message: "Attempt limit exceeded. Please try again after some time.",
      });
    }
    return res.status(500).json({
      statusCode: 500,
      error: error.message
    });
  }
};

// ✅ Confirm Reset (Enter code + new password)
export const confirmPasswordReset = async (req, res) => {
  try {
    const { email, code, newPassword, confirmPassword } = req.body;

    if (!email || !code || !newPassword || !confirmPassword) {
      return res.status(400).json({ statusCode: 403, message: "All fields are required" });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ stautsCode: 403, message: "Passwords do not match" });
    }

    let user = await TeacherRegister.findOne({ teacher_email: email });

    if (!user) {
      return res.status(404).json({ statusCode: 404, message: "User not found" });
    }
    const isSamePassword = await bcrypt.compare(newPassword, user.password);
    if (isSamePassword) {
      return res.status(400).json({
        statusCode: 400,
        message: "New password cannot be same as old password"
      });
    }

    const validatePassword = (password) => {
      const passwordPattern = /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[!@#$%^&*()_+={}\[\]|\\:;,.<>?/-]).{8,15}$/;
      return passwordPattern.test(password);
    };

    if (!validatePassword(newPassword)) {
      return res.status(400).json({
        statusCode: 400,
        message: "Password must be 8–15 characters long, include uppercase, lowercase, number, and special character."
      });
    }

    // Confirm password via Cognito
    const params = {
      ClientId: teacherClientId,
      SecretHash: generateSecretHash(email, teacherClientId, teacherClientSecret),
      Username: email,
      ConfirmationCode: code,
      Password: newPassword
    };

    const command = new ConfirmForgotPasswordCommand(params);
    const response = await teacherCognitoIdentityServiceProvider.send(command);

    if (response) {
      const hashedPassword = await bcrypt.hash(newPassword, parseInt(process.env.BCRYPT_SALT_ROUNDS));

      // Update password in the appropriate collection
      user.password = hashedPassword;
      await user.save();

      return res.status(201).json({
        statusCode: 201,
        message: "Password changed successfully"
      });
    }
    return res.status(400).json({
      statusCode: 400,
      message: "Failed to reset password"
    });
  } catch (error) {

    if (
      error.name === "CodeMismatchException" ||
      error.message?.includes("Invalid verification code")
    ) {
      return res.status(403).json({
        statusCode: 403,
        message: "Invalid verification code provided, please try again.",
      });
    }

    res.status(500).json({ statusCode: 500, message: error.message });
  }
};

// Soft delete a teacher
export const softDeleteTeacher = async (req, res) => {
  try {
    const { teacherId } = req.body;


    if (!teacherId || typeof teacherId !== "string" || !mongoose.Types.ObjectId.isValid(teacherId)) {

      return res.status(400).json({
        success: false,
        msg: "Invalid teacher ID",
        status: 400,
        debug: { teacherId, isValidObjectId: mongoose.Types.ObjectId.isValid(teacherId) }
      });
    }


    const teacher = await TeacherRegister.findByIdAndUpdate(
      teacherId,
      { status: 3 },
      { new: true, runValidators: true }
    );

    if (!teacher) {
     
      return res.status(404).json({
        success: false,
        msg: "Teacher not found",
        status: 404
      });
    }

    res.status(201).json({
      success: true,
      msg: "Teacher soft deleted successfully",
      status: 201,
      data: {
        _id: teacher._id,
        teacher_name: teacher.teacher_name,
        status: teacher.status
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      msg: "Error soft deleting teacher",
      status: 500,
      error: error.message
    });
  }
};


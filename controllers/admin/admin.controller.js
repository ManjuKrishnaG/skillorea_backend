import Admin from "../../models/admin_models/adminModel.js"
import rolesModel from "../../models/roles_models/rolesModel.js";
import bcrypt  from "bcryptjs";
import dotenv from "dotenv";
import mongoose from "mongoose"; 
import jwt from "jsonwebtoken"
import crypto from "crypto";
import { adminClientId, adminClientSecret,adminUserPoolId , adminCognitoIdentityServiceProvider } from "../../config/Cognito/admin.js";
import { AdminCreateUserCommand,InitiateAuthCommand , AdminDeleteUserCommand,RespondToAuthChallengeCommand ,GlobalSignOutCommand,ForgotPasswordCommand,ConfirmForgotPasswordCommand,RevokeTokenCommand} from '@aws-sdk/client-cognito-identity-provider';
import { v4 as uuidv4 } from 'uuid';
import { S3Client, PutObjectCommand, DeleteObjectCommand ,HeadBucketCommand} from "@aws-sdk/client-s3";
import fetch from 'node-fetch';
import ActiveSession from "../../models/student_models/ActiveSessions.js";
import path from "path";



dotenv.config();

const generateSecretHash = ( username, clientId, clientSecret ) => {
  return crypto
  . createHmac("sha256", clientSecret)
    .update(username + clientId)
    .digest("base64");
}

function generateTempPassword() {
  // Base64 random + required chars for complexity
  return crypto.randomBytes(9).toString("base64").slice(0, 6) + "A@1";
}



const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
});

const generateAndUploadAvatar = async (name, session) => {
  try {

    const initials = name
      .split(" ")
      .slice(0, 2)
      .map((word) => word[0].toUpperCase())
      .join("");

    const avatarText = initials.length >= 2 ? initials : name.substring(0, 2).toUpperCase();

  
    const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(
      avatarText
    )}&background=random&size=256&bold=true&color=fff&length=${avatarText.length}`;

  
    const response = await fetch(avatarUrl);
    if (!response.ok) {
      throw new Error("Failed to fetch avatar image");
    }

    const buffer = await response.buffer();
    const fileName = `profile/${uuidv4()}.png`;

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
const deleteAdminCognitoUser = async (email) => {
  try {
    const deleteUserCommand = new AdminDeleteUserCommand({
      UserPoolId: adminUserPoolId,
      Username: email,
    });
    await adminCognitoIdentityServiceProvider.send(deleteUserCommand);
    console.log(`Successfully deleted Cognito user: ${email}`);
  } catch (error) {
    console.error(`Failed to delete Cognito user ${email}:`, error);
    throw error;
  }
};

// Admin Registration
// This function creates a new admin user in the system and Cognito, handling all necessary validations
export const createAdmin = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  let cognito_sub = null;
  let admin_email = null;

  try {
  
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
      adminname,
      email,
      phone_number,
      country_id,
      country_name,
      state_id,
      state_name,
      city_id,
      city_name,
      address,
      pincode,
    } = req.body;

    admin_email = email;

    if (!admin_email) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Admin email is required",
      });
    }

    if (!adminname) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Admin name is required",
      });
    }

    if (!phone_number) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Phone number is required",
      });
    }

    if (!/^[6-9][0-9]{9}$/.test(phone_number)) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Please enter a valid Indian mobile number (10 digits starting with 6-9)",
      });
    }
    const formattedPhoneNumber = `+91${phone_number}`;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(admin_email)) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Please enter a valid email address",
      });
    }

    const adminRole = await rolesModel.findOne({ role_name: "Admin" }).session(session);
    
    if (!adminRole) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Default Admin role not found in the system.",
      });
    }
    const existingAdminByEmail = await Admin.findOne({ email: admin_email }).session(session);
    if (existingAdminByEmail) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Admin already exists with this email",
      });
    }

    const existingAdminByPhone = await Admin.findOne({ phone_number }).session(session);
    if (existingAdminByPhone) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Admin already exists with this phone number",
      });
    }

    const adminCount = await Admin.countDocuments().session(session);
    const admin_id = `ADM${String(adminCount + 1).padStart(4, '0')}`;

    const temporaryPassword = generateTempPassword();
    const bcryptSaltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS) || 10;
    const hashedPassword = temporaryPassword
      ? await bcrypt.hash(temporaryPassword, bcryptSaltRounds)
      : null;


    const createUserCommand = new AdminCreateUserCommand({
      UserPoolId: adminUserPoolId, 
      Username: admin_email,
      TemporaryPassword: temporaryPassword,
      UserAttributes: [
        { Name: "email", Value: admin_email },
        { Name: "email_verified", Value: "true" },
        { Name: "name", Value: adminname },
        { Name: "phone_number", Value: formattedPhoneNumber }, 
      ],
      DesiredDeliveryMediums: ["EMAIL"],
    });

    const data = await adminCognitoIdentityServiceProvider.send(createUserCommand);

    const subAttr = data.User.Attributes.find((attr) => attr.Name === "sub");
    cognito_sub = subAttr ? subAttr.Value : null;
    if (!cognito_sub) {
      throw new Error("Failed to retrieve Cognito sub attribute");
    }

    const profileImage = await generateAndUploadAvatar(adminname, session);

    const newAdmin = new Admin({
      cognito_sub,
      admin_id,
      adminname,
      email: admin_email,
      phone_number,
      country_id,
      country_name,
      state_id,
      state_name,
      city_id,
      city_name,
      address,
      pincode,
      password: hashedPassword,
      role_id: adminRole._id, 
      status: "1",
      emailVerified: true,
      mobileVerified: false,
      user_confirmation: false,
      temporary_password: true,
      profileImage,
    });

    await newAdmin.save({ session });

    await session.commitTransaction();
    session.endSession();

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Admin registered successfully. Temporary password sent via email.",
      admin: {
        _id: newAdmin._id,
        admin_id: newAdmin.admin_id,
        adminname: newAdmin.adminname,
        email: newAdmin.email,
        profileImage: newAdmin.profileImage,
        phone_number: newAdmin.phone_number,
        status: newAdmin.status,
      },
    });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();

    if (cognito_sub && admin_email) {
      try {
        await deleteAdminCognitoUser(admin_email);
      } catch (cognitoDeleteError) {
        console.error("Error deleting Cognito user during rollback:", cognitoDeleteError);
      }
    }
    if (error.name === "UsernameExistsException") {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Email already exists in Cognito",
        error: "Failed to register admin",
      });
    }
    if (error.code === 11000) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "An admin with this email or phone number already exists",
      });
    }

    console.error("Error in registerAdmin:", error.message);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error during registration",
      error: error.message,
    });
  }
};

// Admin Login
// This function handles admin login, including temporary password handling and session management
export const tempLoginAdmin = async (req, res) => {
  const { email, tempPassword } = req.body;

  try {

    if (!email || !tempPassword) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Email and temporary password are required"
      });
    }

    const admin = await Admin.findOne({ email: email.toLowerCase() }).select('+password +loginAttempts');
    if (!admin) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Admin account not found"
      });
    }

    
    if (admin.loginAttempts >= 5) {
      return res.status(429).json({
        status: "error",
        statusCode: 429,
        message: "Too many failed attempts. Account temporarily locked."
      });
    }

    if (!admin.temporary_password) {
      return res.status(403).json({
        status: "error",
        statusCode: 403,
        message: "Please use regular login"
      });
    }

    const secretHash = crypto.createHmac('SHA256', adminClientSecret)
                           .update(email + adminClientId)
                           .digest('base64');

    const command = new InitiateAuthCommand({
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: adminClientId,
      AuthParameters: {
        USERNAME: email,
        PASSWORD: tempPassword,
        SECRET_HASH: secretHash
      }
    });

  
    let cognitoResponse;
    try {
      cognitoResponse = await adminCognitoIdentityServiceProvider.send(command);
    } catch (cognitoError) {

      admin.loginAttempts += 1;
      await admin.save();

      if (cognitoError.name === "NotAuthorizedException") {
        return res.status(401).json({
          status: "error",
          statusCode: 401,
          message: "Invalid temporary credentials"
        });
      }
      throw cognitoError;
    }


    const isPasswordValid = await bcrypt.compare(tempPassword, admin.password);
    if (!isPasswordValid) {
 
      return res.status(401).json({
        status: "error",
        statusCode: 401,
        message: "Password mismatch between database and Cognito"
      });
    }
    admin.loginAttempts = 0;
    admin.last_login = new Date();
    await admin.save();

    if (cognitoResponse.ChallengeName === 'NEW_PASSWORD_REQUIRED') {
      return res.status(201).json({
        status: "success",
        statusCode: 201,
        message: "New password required",
        data: {
          challenge: "NEW_PASSWORD_REQUIRED",
          session: cognitoResponse.Session,
          userAttributes: cognitoResponse.ChallengeParameters?.userAttributes 
            ? JSON.parse(cognitoResponse.ChallengeParameters.userAttributes)
            : null,
          requiresPasswordChange: true
        }
      });
    }

    if (!cognitoResponse.AuthenticationResult) {
      throw new Error("Unexpected Cognito response");
    }

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      data: {
        accessToken: cognitoResponse.AuthenticationResult.AccessToken,
        refreshToken: cognitoResponse.AuthenticationResult.RefreshToken,
        expiresIn: cognitoResponse.AuthenticationResult.ExpiresIn,
        admin: admin.toJSON()
      }
    });

  } catch (error) {
    console.error("Authentication error:", error);
    
    if (error.name === "UserNotConfirmedException") {
      return res.status(403).json({
        status: "error",
        statusCode: 403,
        message: "Account not confirmed",
        details: "Please verify your email address"
      });
    }
    
    if (error.name === "UserNotFoundException") {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Account not found in Cognito"
      });
    }
    
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Authentication process failed",
      details: process.env.NODE_ENV === "development" ? error.message : undefined
    });
  }
};

// Temporary Password Confirmation
// This function confirms the temporary password and allows the admin to set a new password
export const tempConfirmLoginAdmin = async (req, res) => {
  const { email, password, confirmPassword, session } = req.body;
  

  if (!email || !password) {
    return res.status(400).json({ 
      statusCode: 400, 
      message: "Email and password are required" 
    });
  }

  if (!session) {
    return res.status(400).json({ 
      statusCode: 400, 
      message: "Session is required" 
    });
  }

  if (password !== confirmPassword) {
    return res.status(400).json({ 
      statusCode: 400, 
      message: "Passwords do not match" 
    });
  }

  try {

    const admin = await Admin.findOne({ email: email.toLowerCase() });

    if (!admin) {
      return res.status(404).json({ 
        statusCode: 404, 
        message: "Admin not found" 
      });
    }

    const bcryptSaltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS) || 10;
    const hashedPassword = await bcrypt.hash(password, bcryptSaltRounds);

    const command = new RespondToAuthChallengeCommand({
      ChallengeName: "NEW_PASSWORD_REQUIRED",
      ClientId: adminClientId,
      ChallengeResponses: {
        USERNAME: email,
        NEW_PASSWORD: password,
        SECRET_HASH: generateSecretHash(email, adminClientId, adminClientSecret),
      },
      Session: session
    });

    const response = await adminCognitoIdentityServiceProvider.send(command);

   
    admin.password = hashedPassword;
    admin.temporary_password = false;
    admin.last_password_change = new Date();
    await admin.save();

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

    return res.status(201).json({
      statusCode: 201,
      message: "Temporary password changed and logged in successfully",
      ...commonResponse,
      adminDetails: {
        id: admin._id,
        name: admin.adminname,
        role: admin.role_id,
        email: admin.email,
        phone_number: admin.phone_number,
        admin_id: admin.admin_id
      }
    });

  } catch (error) {
    

    if (error.name === 'NotAuthorizedException') {
      if (error.message.includes('session is expired')) {
        return res.status(401).json({ 
          statusCode: 401, 
          message: "Session has expired. Please log in again to set your new password.",
          errorCode: "SESSION_EXPIRED",
          requiresNewLogin: true
        });
      } else if (error.message.includes('Invalid session')) {
        return res.status(401).json({ 
          statusCode: 401, 
          message: "Invalid session. Please log in again to set your new password.",
          errorCode: "INVALID_SESSION",
          requiresNewLogin: true
        });
      }
    }
    
    if (error.name === 'InvalidPasswordException') {
      return res.status(400).json({ 
        statusCode: 400, 
        message: "Password does not meet requirements. Please ensure it has at least 8 characters with uppercase, lowercase, numbers, and special characters.",
        errorCode: "INVALID_PASSWORD"
      });
    }
    
    return res.status(500).json({ 
      statusCode: 500, 
      message: "An unexpected error occurred during password confirmation",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Admin Login
// This function handles admin login, including session management and token generation
export const adminLogin = async (req, res) => {
    const { email, password } = req.body;

    try {

        const admin = await Admin.findOne({ email })
            .select('+password')
            .populate('role_id', 'role_name');
        
        if (!admin) {
            return res.status(401).json({ 
                status: "error", 
                statusCode: 401, 
                message: "Invalid email" 
            });
        }

        const isPasswordMatch = await bcrypt.compare(password, admin.password);
        if (!isPasswordMatch) {
            return res.status(401).json({ 
                status: "error", 
                statusCode: 401, 
                message: "Invalid password" 
            });
        }
        const params = {
            AuthFlow: "USER_PASSWORD_AUTH",
            ClientId: adminClientId,
            AuthParameters: {
                USERNAME: email,
                PASSWORD: password,
                SECRET_HASH: generateSecretHash(email, adminClientId, adminClientSecret)
            }
        };

        const command = new InitiateAuthCommand(params);
        const response = await adminCognitoIdentityServiceProvider.send(command);

        const decodedToken = jwt.decode(response.AuthenticationResult.AccessToken);
        const userId = decodedToken?.sub;
        if (!userId) {
            return res.status(400).json({ 
                statusCode: 400, 
                message: "User ID not found" 
            });
        }

        const sessionId = crypto.randomUUID();
        const newSession = new ActiveSession({
            userId: userId,
            sessionId: sessionId,
            accessToken: response.AuthenticationResult.AccessToken,
            refreshToken: response.AuthenticationResult.RefreshToken,
            tokenExpiry: new Date(Date.now() + response.AuthenticationResult.ExpiresIn * 1000),
            lastActivity: new Date()
        });
        await newSession.save();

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

        const result = {
            tokens: {
                idToken: response.AuthenticationResult.IdToken,
                accessToken: response.AuthenticationResult.AccessToken,
                refreshToken: response.AuthenticationResult.RefreshToken,
                expiresIn: response.AuthenticationResult.ExpiresIn
            },
            adminDetails: {
                id: admin._id,
                name: admin.adminname,
                role: admin.role_id?.role_name,
                email: admin.email,
                phone_number: admin.phone_number,
                cognito_sub: admin.cognito_sub,
                profileImage: admin.profileImage,
                sessionId: sessionId 
            }
        };

        return res.status(201).json({
            status: "success",
            statusCode: 201,
            message: "Login successful",
            ...result
        });

    } catch (error) {
        console.error('Login error:', error);
        
        if (error.name === 'NotAuthorizedException') {
            return res.status(401).json({
                status: "error",
                statusCode: 401,
                message: "Incorrect username or password"
            });
        }
        
        if (error.name === 'UserNotConfirmedException') {
            return res.status(403).json({
                status: "error",
                statusCode: 403,
                message: "User not confirmed. Please verify your email."
            });
        }

        return res.status(500).json({
            status: "error",
            statusCode: 500,
            message: "An unexpected error occurred during login",
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Admin Logout
// This function handles admin logout, including session termination and token revocation
export const adminLogout = async (req, res) => {
    try {
        const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
        
        if (!token) {
            return res.status(400).json({
                status: "error",
                statusCode: 400,
                forceLogout: true,
                message: "Authentication token is required"
            });
        }

        const decoded = jwt.decode(token);
        if (!decoded?.sub) {
            return res.status(401).json({
                status: "error",
                statusCode: 401,
                forceLogout: true,
                message: "Invalid token format"
            });
        }

        const session = await ActiveSession.findOne({ 
            userId: decoded.sub, 
            accessToken: token 
        });

        if (!session) {

            res.clearCookie('auth_token');
            res.clearCookie('refreshToken');
            return res.status(401).json({
                status: "error",
                statusCode: 401,
                forceLogout: true,
                message: "Session already expired or invalid"
            });
        }

        try {
            const signOutCommand = new GlobalSignOutCommand({
                AccessToken: token
            });
            await adminCognitoIdentityServiceProvider.send(signOutCommand);
        } catch (error) {
            console.error("Cognito GlobalSignOut error:", error);
       
        }

        if (session.refreshToken) {
            try {
                const revokeCommand = new RevokeTokenCommand({
                    Token: session.refreshToken,
                    ClientId: process.env.ADMIN_COGNITO_CLIENT_ID,
                    ClientSecret: process.env.ADMIN_COGNITO_CLIENT_SECRET
                });
                await adminCognitoIdentityServiceProvider.send(revokeCommand);
            } catch (error) {
                console.error("Refresh token revocation error:", error);
            }
        }

       
        await ActiveSession.deleteOne({ sessionId: session.sessionId });

  
        res.clearCookie('auth_token', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
            path: '/'
        });

        res.clearCookie('refreshToken', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
            path: '/'
        });

        return res.status(201).json({
            status: "success",
            statusCode: 201,
            message: "Logout successful",
            userId: decoded.sub,
            sessionId: session.sessionId
        });

    } catch (error) {
        console.error('Admin logout error:', error);
        
  
        res.clearCookie('auth_token');
        res.clearCookie('refreshToken');
        
        return res.status(500).json({
            status: "error",
            statusCode: 500,
            forceLogout: true,
            message: "An unexpected error occurred during logout",
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Send Password Reset Code
// This function sends a password reset code to the admin's email, allowing them to reset their password
export const sendPasswordResetCode = async (req, res) => {
  try {
    const { email } = req.body;


    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ 
        status: "error",
        statusCode: 400, 
        message: "Valid email is required" 
      });
    }

    const user = await Admin.findOne({ email: email }).select('+password');

    if (!user) {
      return res.status(404).json({ 
        status: "error",
        statusCode: 404, 
        message: "Admin not found" 
      });
    }


    if (!user.password || user.temporary_password) {
      return res.status(400).json({ 
        status: "error",
        statusCode: 400, 
        message: "Please complete your initial password setup before resetting" 
      });
    }

 
    const secretHash = generateSecretHash(email, adminClientId, adminClientSecret);

    const command = new ForgotPasswordCommand({
      ClientId: adminClientId, 
      Username: email,
      SecretHash: secretHash
    });

 
    const response = await adminCognitoIdentityServiceProvider.send(command);

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "OTP sent successfully",
      deliveryDetails: response.CodeDeliveryDetails
    });

  } catch (error) {
  


    if (error.name === "LimitExceededException") {
      return res.status(429).json({
        status: "error",
        statusCode: 429,
        message: "Too many attempts. Please try again later."
      });
    }

    if (error.name === "UserNotFoundException") {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Admin not found in Cognito"
      });
    }

    if (error.name === "InvalidParameterException") {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Invalid email format"
      });
    }

  
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Failed to send password reset code",
      error: process.env.NODE_ENV === "development" ? error.message : undefined
    });
  }
};

// Confirm Password Reset
// This function confirms the password reset by validating the code and setting a new password
export const confirmPasswordReset = async (req, res) => {
  try {
    const { email, code, newPassword, confirmPassword } = req.body;


    if (!email || !code || !newPassword || !confirmPassword) {
      return res.status(400).json({ 
        status: "error",
        statusCode: 400, 
        message: "All fields are required" 
      });
    }

    const stringCode = String(code);

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ 
        status: "error",
        statusCode: 400, 
        message: "Passwords do not match" 
      });
    }

    const admin = await Admin.findOne({ email: email.toLowerCase() }).select('+password');
    
    if (!admin) {
      return res.status(404).json({ 
        status: "error",
        statusCode: 404, 
        message: "Admin not found" 
      });
    }

    
    const validatePassword = (password) => {
      const passwordPattern = /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[!@#$%^&*()_+={}\[\]|\\:;,.<>?/-]).{8,15}$/;
      return passwordPattern.test(password);
    };

    if (!validatePassword(newPassword)) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Password must be 8–15 characters long, include uppercase, lowercase, number, and special character."
      });
    }

    const params = {
      ClientId: adminClientId,
      SecretHash: generateSecretHash(email, adminClientId, adminClientSecret),
      Username: email,
      ConfirmationCode: stringCode, 
      Password: newPassword
    };

    const command = new ConfirmForgotPasswordCommand(params);
    const response = await adminCognitoIdentityServiceProvider.send(command);


    const hashedPassword = await bcrypt.hash(newPassword, parseInt(process.env.BCRYPT_SALT_ROUNDS));
    
    admin.password = hashedPassword;
    admin.temporary_password = false;
    admin.last_password_change = new Date();
    await admin.save();

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Password changed successfully"
    });

  } catch (error) {
    console.error("Password reset confirmation error:", error);

  
    if (error.name === "CodeMismatchException") {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Invalid verification code provided, please try again."
      });
    }

    if (error.name === "ExpiredCodeException") {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Verification code has expired, please request a new one."
      });
    }

    if (error.name === "LimitExceededException") {
      return res.status(429).json({
        status: "error",
        statusCode: 429,
        message: "Too many attempts. Please try again later."
      });
    }

   
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Failed to confirm password reset",
      error: process.env.NODE_ENV === "development" ? error.message : undefined
    });
  }
};

// Get Single Admin
// This function retrieves a single admin's details by their ID, including their role name
export const getSingleAdmin = async (req, res) => {
  try {
    const id = req.body.admin_id;
    const admin = await Admin.findById(id).populate("role_id", "role_name"); 

    if (!admin) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        message: "Admin not found",
      });
    }
    const updatedAdmin = {
      ...admin._doc,
      role_id: admin.role_id?.role_name || "Unknown Role" 
    };

    res.status(201).json({
      success: true,
      statusCode: 201,
      message: "Admin retrieved successfully",
      data: updatedAdmin,
    });

  } catch (error) {
    console.error("Error retrieving admin:", error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      message: error.message,
    });
  }
};

// Get Admin Data
// This function retrieves a paginated list of admins, optionally filtered by search terms
export const getAdminData = async (req, res) => {
  try {
    let { page , limit , search = "" } = req.query; 
    page = parseInt(page);
    limit = parseInt(limit);

    const skip = (page - 1) * limit;


    const searchFilter = search
      ? {
          $or: [
            { name: { $regex: search, $options: "i" } }, 
            { email: { $regex: search, $options: "i" } },
          ],
        }
      : {};

    
    const query = { 
      status: { $in: [1, 2] }, 
      ...searchFilter 
    };

    const admins = await Admin.find(query)
      .populate("role_id", "role_name")
      .skip(skip)
      .limit(limit);

    if (admins.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No admins found",
      });
    }


    const updatedAdmins = admins.map((admin) => ({
      ...admin._doc,
      role_id: admin.role_id?.role_name || "Unknown Role", 
    }));

    const totalAdmins = await Admin.countDocuments(query);

    res.status(201).json({
      success: true,
      statusCode: 201,
      message: "Admins retrieved successfully",
      data: updatedAdmins,
      pagination: {
        totalRecords: totalAdmins,
        totalPages: Math.ceil(totalAdmins / limit),
        currentPage: page,
        limit: limit,
      },
    });

  } catch (error) {
    console.error("Error retrieving admins:", error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      message: error.message,
    });
  }
};

// Edit Admin Data
export const editAdminData = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  
  try {
    const { id } = req.body; 
    const { address, status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Invalid ID format"
      });
    }

    if (!address && !status) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "At least one field (address or status) is required for update"
      });
    }

    if (address && typeof address !== 'string') {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Address must be a string"
      });
    }


    const allowedStatuses = ["1", "2"]; 
    if (status && !allowedStatuses.includes(status)) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: `Invalid status. Allowed values: ${allowedStatuses.join(', ')}`
      });
    }

    const admin = await Admin.findById(id).session(session);
    if (!admin) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Admin not found"
      });
    }


    const updateData = {};
    if (address) updateData.address = address;
    if (status) updateData.status = status;


    const updatedAdmin = await Admin.findByIdAndUpdate(
      id,
      updateData,
      { new: true, session }
    ).select('-password -__v');

    await session.commitTransaction();
    session.endSession();

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Admin details updated successfully",
      admin: updatedAdmin
    });

  } catch (error) {
    await session.abortTransaction();
    session.endSession();

    console.error("Error updating admin details:", error);
    
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Validation failed",
        errors: error.errors
      });
    }

    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error",
      error: error.message
    });
  }
};


// Edit Admin Status
// This function toggles the status of an admin between active (1) and inactive (2
export const editAdminStatus = async (req, res) => {
  try {
    const { _id, status } = req.body; 

    if (!_id) {
      return res.status(401).json({
        success: false,
        statusCode: 401,
        message: "Admin ID is required",
      });
    }

    const admin = await Admin.findById(_id);
    if (!admin) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        message: "Admin not found",
      });
    }


    const newStatus = admin.status === "1" ? "2" : "1";

    const updatedAdmin = await Admin.findByIdAndUpdate(
      _id,
      { $set: { status: newStatus } },
      { new: true }
    );

    res.status(201).json({
      success: true,
      statusCode: 201,
      message: "Admin status updated",
      data: updatedAdmin,
    });

  } catch (error) {
    console.error("Error updating Admin status:", error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// Delete Admin
// This function deletes an admin by ID or updates their status to inactive (2) or deleted (3)
export const deleteAdmin = async (req, res) => {
  try {
    const id = req.params.id;

    if (!id) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "Admin ID is required",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "Invalid admin ID",
      });
    }

    const { status } = req.body;
    let message;

    let admin;
    if (status) {
      admin = await Admin.findByIdAndUpdate(id, { status }, { new: true });
      message="status updated successfully"
    } else {
      admin = await Admin.findByIdAndUpdate(id, { status: 3 }, { new: true });
      message = "Deleted Successfully"
    }

    if (!admin) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        message: "Admin not found",
      });
    }

    return res.status(201).json({
      success: true,
      statusCode: 201,
      message: message
  
    });

  } catch (error) {
    console.error("Error updating admin status:", error);
    return res.status(500).json({
      success: false,
      statusCode: 500,
      message: error.message,
    });
  }
};
export const updateAdminProfileImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "No file uploaded",
      });
    }

    // Extract admin ID from verified token
    const adminId = req.user.sub;

    // Find admin excluding sensitive fields
    const admin = await Admin.findOne({ cognito_sub: adminId }).select("-password");

    if (!admin) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        message: "Admin not found",
      });
    }

    // Verify bucket exists and we have permissions
    try {
      await s3.send(new HeadBucketCommand({ 
        Bucket: process.env.S3_BUCKET_NAME 
      }));
    } catch (err) {
      console.error("Bucket access error:", err);
      let message = "S3 access error";
      let statusCode = 500;
      
      if (err.name === 'AccessDenied' || err.$metadata?.httpStatusCode === 403) {
        message = "AWS S3 access denied. Check IAM permissions.";
        statusCode = 403;
      } else if (err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404) {
        message = "S3 bucket does not exist";
        statusCode = 404;
      }
      
      return res.status(statusCode).json({
        success: false,
        statusCode,
        message,
        error: process.env.NODE_ENV === "development" ? {
          name: err.name,
          message: err.message,
          stack: err.stack,
          metadata: err.$metadata
        } : undefined
      });
    }

    // Delete old image if exists
    if (admin.profileImage) {
      const deleteParams = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `admin-profile/${admin.profileImage}`,
      };
      
      try {
        await s3.send(new DeleteObjectCommand(deleteParams));
      } catch (deleteError) {
        console.error("Delete error (non-fatal):", deleteError);
        // Continue with upload even if deletion fails
      }
    }

    // Prepare new image upload
    const fileExtension = path.extname(req.file.originalname);
    const uniqueFilename = `${uuidv4()}${fileExtension}`;
    
    const uploadParams = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: `profile/${uniqueFilename}`,
      Body: req.file.buffer,
      ContentType: req.file.mimetype,
    };

    // Upload new image
    try {
      await s3.send(new PutObjectCommand(uploadParams));
    } catch (uploadError) {
      console.error("Upload error:", uploadError);
      
      let message = "File upload failed";
      let statusCode = 500;
      
      if (uploadError.name === 'AccessDenied' || uploadError.$metadata?.httpStatusCode === 403) {
        message = "Upload permission denied. Check IAM PutObject permissions.";
        statusCode = 403;
      }
      
      return res.status(statusCode).json({
        success: false,
        statusCode,
        message,
        error: process.env.NODE_ENV === "development" ? {
          name: uploadError.name,
          message: uploadError.message,
          stack: uploadError.stack,
          metadata: uploadError.$metadata
        } : undefined
      });
    }

    // Update database record
    admin.profileImage = uniqueFilename;
    await admin.save();

    // Return success response
    return res.status(200).json({
      success: true,
      statusCode: 200,
      message: "Profile image updated successfully",
      data: {
        ...admin.toObject(),
        profileImageUrl: `${process.env.PROFILE_IMAGE_BASE_URL}/admin-profile/${uniqueFilename}`
      }
    });

  } catch (error) {
    console.error("Unexpected error:", error);
    return res.status(500).json({
      success: false,
      statusCode: 500,
      message: "Internal server error",
      error: process.env.NODE_ENV === "development" ? {
        name: error.name,
        message: error.message,
        stack: error.stack
      } : undefined
    });
  }
};
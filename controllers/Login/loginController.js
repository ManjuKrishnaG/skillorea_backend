import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Student from "../../models/student_models/studentModel.js";
import SuperAdmin from "../../models/super_admin_model.js";
import Admin from "../../models/admin_models/adminModel.js";
import moment from "moment-timezone";
import {  AdminGetUserCommand, AdminResetUserPasswordCommand, AdminUpdateUserAttributesCommand, ConfirmForgotPasswordCommand, ForgotPasswordCommand, GetUserAttributeVerificationCodeCommand, GlobalSignOutCommand, InitiateAuthCommand, ListUsersCommand, RespondToAuthChallengeCommand, RevokeTokenCommand, VerifyUserAttributeCommand } from "@aws-sdk/client-cognito-identity-provider";
import crypto from "crypto";
import ActiveSessions from "../../models/student_models/ActiveSessions.js";
import { v4 as uuidv4 } from "uuid";
import axios from "axios";
import jwkToPem from 'jwk-to-pem';
import { error } from "console";
import LoginActivity from "../../models/login_activity/loginactivityModel.js";
import rewardPoints from "../../models/Test_Model/rewardPoints.js";
import userActivityModel from "../../models/login_activity/userActivityModel.js";
import { studentClientId, studentClientSecret, studentCognito_signing_url, studentCognitoIdentityServiceProvider, studentUserPoolId } from "../../config/Cognito/student.js";
import { superAdminClientId, superAdminClientSecret, superAdminCognitoIdentityServiceProvider, superAdminUserPoolId } from "../../config/Cognito/superAdmin.js";
import { adminClientId, adminClientSecret, adminCognitoIdentityServiceProvider, adminUserPoolId } from "../../config/Cognito/admin.js";



// Format date as "15 Jan 2025"
function formatDisplayDate(date) {
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}


const validateMobileNumber = (mobileNumber) => {
  const mobilePattern = /^[6789]\d{9}$/;
  return mobilePattern.test(mobileNumber);
};




// Format time as "4:23:45 PM" 
function formatDisplayTime(date) {
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });
}


const generateSecretHash = (username, clientId, clientSecret) => {

  return crypto
    .createHmac("sha256", clientSecret)
    .update(username + clientId)
    .digest("base64");
}


export const logLoginSessionActivity = async (userId) => {
  const studentId= await Student.findOne({ cognito_sub: userId }).select('_id');
  const now = new Date();
  const dateStr = now.toISOString().split("T")[0];
  let log = await userActivityModel.findOne({ userId: studentId._id });

  if (!log) {
    log = new userActivityModel({
      userId: studentId._id,
      dates: { [dateStr]: [{ startTime: now, endTime: now }] },
    });
  } else {
    const sessions = log.dates.get(dateStr) || [];
    // Always push a new login session without affecting heartbeat
    sessions.push({ startTime: now, endTime: now });
    log.dates.set(dateStr, sessions);
  }

  await log.save();
};

// Login Controller
export const skillOrea_Login = async (req, res) => {
  const { email, password } = req.body;
  try {
    let user =
      (await Student.findOne({ student_email: email }).populate("role_id", "role_name")) ||
      (await Admin.findOne({ email }).populate("role_id", "role_name")) ||
      (await SuperAdmin.findOne({ email }).populate("role_id", "role_name"));
    if (!user) {
      return res.status(404).json({ status: "error", statusCode: 404, message: "User Not Found" });
    }

    const isPasswordMatch = await bcrypt.compare(password, user.password);
    if (!isPasswordMatch) {
      return res.status(403).json({ status: "error", statusCode: 403, message: "Incorrect password" });
    }

  if (user.role_id.role_name === "Student" && user.user_confirmation === false) {
  return res.status(401).json({
    status: "error",
    statusCode: 401,
    message: `${user.role_id?.role_name || "user"} is not confirmed.`,
    studentDetails: {
      email: user?.student_email,
      phone_number: user?.student_mobile_number
    }
  });
}

if (user.role_id.role_name === "Admin" && user.user_confirmation === false) {
  return res.status(401).json({
    status: "error",
    statusCode: 401,
    message: `${user.role_id?.role_name || "user"} is not confirmed.`,
    userDetails: {
      email: user?.email,
      phone_number: user?.phone_number
    }
  });
}

if (user.role_id.role_name === "Super Admin" && user.user_confirmation === false) {
  return res.status(401).json({
    status: "error",
    statusCode: 401,
    message: `${user.role_id?.role_name || "user"} is not confirmed.`,
    userDetails: {
      email: user?.email,
      phone_number: user?.mobile_number
    }
  });
}


    if (user.role_id.role_name === "Student" && (user.status === 2 || user.status === 3)) {
      return res.status(403).json({
        status: "error",
        statusCode: 403,
        message: "Your account is inactive or blocked. Please contact support.",
      
      });
    } 

    const roleName = user.role_id.role_name;

      


    // Common function to format date and time
    const formatDate = (date) => {
      if (!date) return null;
      const d = new Date(date);
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      return `${day}:${month}:${year}`;
    };

    const formatTime = (date) => {
      if (!date) return null;
      const d = new Date(date);
      const hours = String(d.getHours()).padStart(2, '0');
      const minutes = String(d.getMinutes()).padStart(2, '0');
      const seconds = String(d.getSeconds()).padStart(2, '0');
      return `${hours}:${minutes}:${seconds}`;
    };

    if(roleName === "Student"){

      // Check for Subscription
      const hasActiveSubscription = user.subscription?.is_active
      console.log("user", user)
      // if(!hasActiveSubscription){
      //   return res.status(400).json({
      //     statusCode : 400,
      //     message : "User not subscribed",
      //     webUrl : "https://www.skillorea.com/pricing"
      //   })
      // }
      const params = {
        AuthFlow: "USER_PASSWORD_AUTH",
        ClientId: studentClientId,
        AuthParameters: {
          USERNAME: email,
          PASSWORD: password,
          SECRET_HASH: generateSecretHash(email, studentClientId, studentClientSecret)
        }
      };

      const command = new InitiateAuthCommand(params);
      const response = await studentCognitoIdentityServiceProvider.send(command);

      const decodedToken = jwt.decode(response.AuthenticationResult.AccessToken);
      const userId = decodedToken?.sub;
      if (!userId) return res.status(400).json({ statusCode: 401, message: "User ID not found" });

      await ActiveSessions.deleteMany({ userId });

      const incompleteActivities = await LoginActivity.find({
        studentId: user._id,
        logout_time: { $exists: false }
      });

      for (const activity of incompleteActivities) {
        const logoutTime = new Date();
        activity.logout_time = formatDisplayTime(logoutTime);
        activity.logout_time_rtc = logoutTime;
        await activity.save();
      }

      await logLoginSessionActivity(user.cognito_sub);
      const reward = await rewardPoints.findOne({ StudentId: user._id });

      const sessionId = uuidv4();
      const tokenExpiry = response.AuthenticationResult?.ExpiresIn;
     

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
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
        maxAge: 12 * 60 * 60 * 1000,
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
      let profileImageUrl = null
         if (user.student_profile_img) {
        // Case when full URL is already stored
        profileImageUrl = user.student_profile_img.startsWith("http")
          ? user.student_profile_img
          : `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/profile/${user.student_profile_img}`;
      } else if (user.student_profile_img_ref) {
        // Fallback to reference key
        profileImageUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/profile/${user.student_profile_img_ref}.png`;
      }


      return res.status(200).json({
        status: "success",
        statusCode: 201,
        message: "Login Successful",
        ...commonResponse,
        forceNotSubscribed : hasActiveSubscription ? false : true,
        userDetails: {
          id: user?._id,
          _id: user?._id,
        skillOrea_id: user?.skillorea_rollno || null,
        first_name: user?.student_first_name || null,
        last_name : user?.student_last_name || null,
        email: user?.student_email || null,
        phone_number: user?.student_mobile_number || null,
        student_mobile_number : user?.student_mobile_number || null,
        role: roleName || null,
        role_id : user?.role_id?._id || null,
        student_profile_img : profileImageUrl || null,
        student_school_name: user?.school_name || null,
        profile_pic_url: user?.student_profile_img || null,
         student_stream_id : user?.stream_id || null,
          student_group_id : user?.group_id || null,
        student_grade_name: user?.student_grade_name,
        student_grade_id: user?.student_grade_id || null,
        student_board_name : user?.student_board_name || null,
        student_board_id: user?.student_board_id || null,
        school_name : user?.school_name || null,
        board_name : user?.student_board_name || null,
        grade_name : user?.student_grade_name || null,
          emailVerified: user?.emailVerified || null,
          mobileVerified: user?.mobileVerified || null,
          isProfileCompleted: user?.student_other_details_status || false,
          langCode: user?.langCode || null,
          langName: user?.langName || null,
          rewardPoints: reward ? reward.rewardPoints : 0,
          register_date: formatDate(user?.created_at),
          register_time: formatTime(user?.created_at),
          instructions: user?.instructions || [],
          subscription: user?.subscription || {},
          activeSubscription : hasActiveSubscription || false,
          webUrl : `https://www.skillorea.com/pricingDetails?sessionId=${sessionId}`,
          sessionId : sessionId || "",
        }
      });
    }

    if (roleName === "Super Admin") {
      const params = {
        AuthFlow: "USER_PASSWORD_AUTH",
        ClientId: superAdminClientId,
        AuthParameters: {
          USERNAME: email,
          PASSWORD: password,
          SECRET_HASH: generateSecretHash(email, superAdminClientId, superAdminClientSecret)
        }
      };

      const command = new InitiateAuthCommand(params);
      const response = await superAdminCognitoIdentityServiceProvider.send(command);

      const decodedToken = jwt.decode(response.AuthenticationResult.AccessToken);
      const userId = decodedToken?.sub;
      if (!userId) return res.status(400).json({ statusCode: 401, message: "User ID not found" });

      const tokenExpiry = response.AuthenticationResult?.ExpiresIn;

      res.cookie("auth_token", response.AuthenticationResult.AccessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
        maxAge: 12 * 60 * 60 * 1000,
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
        status: "success",
        statusCode: 201,
        message: "Super Admin Login successful",
        ...commonResponse,
        userDetails: {
          id: user._id,
          name: user.superadminname,
          role: roleName,
          role_id : user.role_id?._id || null,
          email: user.email,
          mobile_number: user.mobile_number,
          gender: user.gender,
          register_date: formatDate(user.created_at),
          register_time: formatTime(user.created_at)
        },
      });
    }

    if (roleName === "Admin") {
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
      if (!userId) return res.status(400).json({ statusCode: 401, message: "User ID not found" });

      const tokenExpiry = response.AuthenticationResult?.ExpiresIn;

      res.cookie("auth_token", response.AuthenticationResult.AccessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
        maxAge: 12 * 60 * 60 * 1000,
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
        status: "success",
        statusCode: 201,
        message: "Admin Login successful",
        ...commonResponse,
        userDetails: {
          id: user._id,
          name: user.adminname || user.superadminname,
          role: roleName,
          email: user.email,
          mobile_number: user.mobile_number,
          gender: user.gender,
          register_date: formatDate(user.created_at),
          register_time: formatTime(user.created_at)
        },
      });
    }

  } catch (error) {
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "An unexpected error occurred",
      error: error.message
    });
  }
};

export const loginSkilloreaWeb = async (req, res) => {
  const { email, password } = req.body;
  try {
    let user = await Student.findOne({
      student_email: email
    }).populate("role_id", "role_name");

    if (!user) {
      return res.status(400).json({
        statusCode: 400,
        message: "User not found"
      });
    }

    const isPasswordMatch = await bcrypt.compare(password, user.password);
    if (!isPasswordMatch) {
      return res.status(403).json({
        status: "error",
        statusCode: 403,
        message: "Incorrect password"
      });
    }

    const roleName = user.role_id?.role_name;

    if (!roleName) {
      return res.status(400).json({
        statusCode: 400,
        message: "No role associated with this account",
      });
    }

    if (user.role_id.role_name === "Student" && user.user_confirmation === false) {
      return res.status(401).json({
        status: "error",
        statusCode: 401,
        message: `${user.role_id?.role_name || "user"} is not confirmed.`,
        studentDetails: {
          email: user?.student_email,
          phone_number: user?.student_mobile_number
        }
      });
    }

    // Helper functions for date/time formatting
    const formatDate = (date) => {
      if (!date) return null;
      const d = new Date(date);
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      return `${day}:${month}:${year}`;
    };

    const formatTime = (date) => {
      if (!date) return null;
      const d = new Date(date);
      const hours = String(d.getHours()).padStart(2, '0');
      const minutes = String(d.getMinutes()).padStart(2, '0');
      const seconds = String(d.getSeconds()).padStart(2, '0');
      return `${hours}:${minutes}:${seconds}`;
    };

    // 🧠 Cognito Login
    const params = {
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: studentClientId,
      AuthParameters: {
        USERNAME: email,
        PASSWORD: password,
        SECRET_HASH: generateSecretHash(email, studentClientId, studentClientSecret)
      }
    };

    const command = new InitiateAuthCommand(params);
    const response = await studentCognitoIdentityServiceProvider.send(command);

    const decodedToken = jwt.decode(response.AuthenticationResult.AccessToken);
    const userId = decodedToken?.sub;

    if (!userId) {
      return res.status(400).json({
        statusCode: 401,
        message: "User ID not found"
      });
    }

    // 🧹 Remove all previous sessions before creating a new one
    await ActiveSessions.deleteMany({ userId });

    const reward = await rewardPoints.findOne({ StudentId: user._id });

    const sessionId = uuidv4();
    const tokenExpiry = response.AuthenticationResult?.ExpiresIn;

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
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: 12 * 60 * 60 * 1000,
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

    let profileImageUrl = null;
    if (user.student_profile_img) {
      profileImageUrl = user.student_profile_img.startsWith("http")
        ? user.student_profile_img
        : `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/profile/${user.student_profile_img}`;
    } else if (user.student_profile_img_ref) {
      profileImageUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/profile/${user.student_profile_img_ref}.png`;
    }

    return res.status(200).json({
      status: "success",
      statusCode: 201,
      message: "Login Successful",
      ...commonResponse,
      userDetails: {
        id: user?._id,
        _id: user?._id,
        skillOrea_id: user?.skillorea_rollno || null,
        first_name: user?.student_first_name || null,
        last_name: user?.student_last_name || null,
        email: user?.student_email || null,
        phone_number: user?.student_mobile_number || null,
        student_mobile_number: user?.student_mobile_number || null,
        role: roleName || null,
        role_id: user?.role_id?._id || null,
        student_profile_img: profileImageUrl || null,
        student_school_name: user?.school_name || null,
        profile_pic_url: user?.student_profile_img || null,
        student_stream_id: user?.stream_id || null,
        student_group_id: user?.group_id || null,
        student_grade_name: user?.student_grade_name,
        student_grade_id: user?.student_grade_id || null,
        student_board_name: user?.student_board_name || null,
        student_board_id: user?.student_board_id || null,
        school_name: user?.school_name || null,
        board_name: user?.student_board_name || null,
        grade_name: user?.student_grade_name || null,
        emailVerified: user?.emailVerified || null,
        mobileVerified: user?.mobileVerified || null,
        isProfileCompleted: user?.student_other_details_status || false,
        langCode: user?.langCode || null,
        langName: user?.langName || null,
        rewardPoints: reward ? reward.rewardPoints : 0,
        register_date: formatDate(user?.created_at),
        register_time: formatTime(user?.created_at),
        instructions: user?.instructions || [],
        subscription: user?.subscription || {}
      }
    });

  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
      error: process.env.NODE_ENV === "development" ? error.message : error.message
    });
  }
};


export const saveCookies = async (req, res) => {
  const { sessionId } = req.query

  if(!sessionId) return res.status(400).json({
    statusCode : 400,
    message : "No session ID us found"
  })

  try {
    
  const activeSession = await ActiveSessions.findOne({
    sessionId : sessionId
  })

  if(!activeSession){
    return res.status(400).json({
      statusCode : 400,
      message : "No active session found"
    })
  }

  res.cookie("auth_token", activeSession.accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
        maxAge: 12 * 60 * 60 * 1000,
        path: '/'
      });


      return res.status(201).json({
        statusCode : 201,
        message : "Auth tokens saved successfully!"
      })
  } catch (error) {
    return res.status(500).json({
      statusCode : 500,
      message : "Internal server error",
      error : error.message
    })
  }

}




// Logout Controller
export const skillOrea_Logout = async (req, res) => {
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

    const response = await axios.get(`${studentCognito_signing_url}/.well-known/jwks.json`);
    const keys = response.data.keys;
    const key = keys.find((k) => k.kid === decoded.header.kid);

    if (!key) {
      return res.status(401).json({ statusCode : 401, forceLogout: true, message: "Invalid token signature" });
    }


    // Convert JWK to PEM and verify token
    const pem = jwkToPem(key);
    const verified = jwt.verify(token, pem, { algorithms: ["RS256"] });

    // Find and delete session
    const session = await ActiveSessions.findOne({ userId: verified.sub });
    if (!session) {
      return res.status(401).json({
        statusCode: 401,
        status: "error",
        forceLogout: true,
        message: "Session expired or invalid",
      });
    }


    try {
      const command = new GlobalSignOutCommand({ AccessToken: token });
      await studentCognitoIdentityServiceProvider.send(command);
    } catch (error) {
      console.error("GlobalSignOutCommand Error:", error);
    }

    // Revoke refresh token
    if ( session.refreshToken) {
      try {
        const revokeCommand = new RevokeTokenCommand({
          Token: session.refreshToken,
        ClientId: studentClientId,
        ClientSecret: studentClientSecret,
        });
      await studentCognitoIdentityServiceProvider.send(revokeCommand);
      } catch (error) {
        console.error("Token Revoke Error:", error);
      }
    } else {
      console.warn("⚠️ No refreshToken found for user session");
    }

    // Delete session
    await ActiveSessions.deleteOne({ userId: verified.sub });

    // Update login activity for students
    const student = await Student.findOne({ cognito_sub: verified.sub });

    if (student) {
      const logoutNow = new Date();
      const dateStr = logoutNow.toISOString().split("T")[0];
      const userLog = await userActivityModel.findOne({ userId: student._id });

      if (userLog) {
        const sessions = userLog.dates.get(dateStr) || [];

        if (sessions.length > 0) {
          const lastSession = sessions[sessions.length - 1];
          lastSession.endTime = logoutNow;
          userLog.dates.set(dateStr, sessions);
          await userLog.save();
        }
      }
    }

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
    console.error("Logout Error:", error);
    res.status(500).json({
      statusCode: 500,
      status: "error",
      message: error.message,
    });
  }
};


export const updateRefreshToken = async (req, res) => {
  try {
    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(400).json({ statusCode: 400, error: 'Token not found' });
    }

    // Find the original user session to get the associated email/username
    const activeSession = await ActiveSessions.findOne({ accessToken: token });
    if (!activeSession) {
      return res.status(404).json({ statusCode: 400, error: 'Session not found' });
    }

    // Find the user associated with this session
    const user = await Student.findOne({ cognito_sub: activeSession.userId }) ||
      await Admin.findOne({ cognito_sub: activeSession.userId }) ||
      await SuperAdmin.findOne({ cognito_sub: activeSession.userId });

    if (!user) {
      return res.status(404).json({ statusCode : 404, error: 'User not found' });
    }

    const username = user.cognito_sub

    const params = {
      AuthFlow: "REFRESH_TOKEN_AUTH",
      ClientId: studentClientId,
      AuthParameters: {
        REFRESH_TOKEN: activeSession.refreshToken,
        SECRET_HASH: generateSecretHash(username, studentClientId, studentClientSecret)
      }
    };




    // Proceed with the refresh token flow
    const command = new InitiateAuthCommand(params);
    const response = await studentCognitoIdentityServiceProvider.send(command);
    const session = await ActiveSessions.findOneAndUpdate({ userId: user.cognito_sub }, {
      accessToken: response.AuthenticationResult.AccessToken,
    }, { new: true });

    res.cookie('auth_token', response.AuthenticationResult.AccessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: 12 * 60 * 60 * 1000
    });
    if (response.AuthenticationResult.RefreshToken) {
      res.cookie('refreshToken', response.AuthenticationResult.RefreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
        maxAge: 30 * 24 * 60 * 60 * 1000,
        
      });
    }
    return res.status(201).json({
      statusCode: 201,
      message: "Token refreshed successfully",
      tokens: {
        accessToken: session.accessToken,
      }
    })
  } catch (error) {
    return res.status(500).json({ statusCode : 500, message : "Internal server error", error: error.message });
  }
}


export const getUserStatusWeb = async (req, res) => {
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

    // Check student
    const student = await Student.findOne({ cognito_sub: sub })
      .populate("student_grade_name")
      .populate("role_id", "role_name");

    if (student) {
      let profileImageUrl = null;

      if (student.student_profile_img) {
        // Case when full URL is already stored
        profileImageUrl = student.student_profile_img.startsWith("http")
          ? student.student_profile_img
          : `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/profile/${student.student_profile_img}`;
      } else if (student.student_profile_img_ref) {
        // Fallback to reference key
        profileImageUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/profile/${student.student_profile_img_ref}.png`;
      }
       const reward = await rewardPoints.findOne({ StudentId: student._id });

      return res.status(200).json({
        statusCode: 201,
        message: "Student profile retrieved successfully",
        userDetails: {
          _id: student._id,
          id: student._id,

          skillOrea_id : student.skillorea_rollno || null,
          role: student.role_id?.role_name || 'student',
          role_id : student?.role_id?._id || null,
          first_name: student?.student_first_name || null,
          last_name : student?.student_last_name || null,
          email: student.student_email,
          student_stream_id : student.stream_id || null,
          student_group_id : student.group_id || null,
          student_grade_id: student.student_grade_id,
          student_grade_name: student.student_grade_name,
          student_school_name: student.school_name,
          student_board_id: student.student_board_id,
          student_board_name: student.student_board_name,
          student_mobile_number: student.student_mobile_number,
          student_profile_img: profileImageUrl,
          student_school_name : student.school_name || null,
          verified: student.emailVerified,
          langCode: student.langCode,
          langName: student.langName,
          isProfileCompleted:student.student_other_details_status,
          rewardPoints: reward ? reward.rewardPoints : 0,
          instructions : student?.instructions || [],
          subscription : student?.subscription || {}
        }
      });
    }

    // Check super admin
    const superAdmin = await SuperAdmin.findOne({ cognito_sub: sub })
      .populate("role_id", "role_name");

    if (superAdmin) {
      return res.status(200).json({
        statusCode: 201,
        message: "Super admin profile retrieved successfully",
        userDetails: {
          id: superAdmin._id,
          role: superAdmin.role_id?.role_name || 'super_admin',
          role_id : superAdmin.role_id?._id || null,
          name: superAdmin.superadminname,
          email: superAdmin.email,
          mobile: superAdmin.mobile_number,
          profile_image: superAdmin?.profile_image || null,
          // Add other super admin-specific fields as needed
        }
      });
    }

    // Check parent
    const parent = await Admin.findOne({ cognito_sub: sub })
      .populate("role_id", "role_name");

    if (parent) {
      let profileImageUrl = null;



      return res.status(201).json({
        statusCode: 201,
        message: "Parent retrieved successfully",
        userDetails: {
          _id: parent._id,
          role: parent.role_id?.role_name || 'Parent',
          name: parent.adminname,
          email: parent.email,
          mobile: parent.phone_number,
       
        
        }
      });
    }

    // If no user type found
    return res.status(404).json({
      statusCode: 404,
      forceLogout  : true,
      message: "User not found in any role category"
    });

  } catch (error) {
    console.error("Error in getUserStatus:", error);
    return res.status(500).json({
      statusCode: 500,
      forceLogout : true,
      message: "Internal server error",
      error: error.message
    });
  }
};


export const getUserStatus = async (req, res) => {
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

    // Check student
    const student = await Student.findOne({ cognito_sub: sub })
      .populate("student_grade_name")
      .populate("role_id", "role_name");

    if (student) {
      let profileImageUrl = null;

      if (student.student_profile_img) {
        // Case when full URL is already stored
        profileImageUrl = student.student_profile_img.startsWith("http")
          ? student.student_profile_img
          : `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/profile/${student.student_profile_img}`;
      } else if (student.student_profile_img_ref) {
        // Fallback to reference key
        profileImageUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/profile/${student.student_profile_img_ref}.png`;
      }
       const reward = await rewardPoints.findOne({ StudentId: student._id });

      return res.status(200).json({
        statusCode: 201,
        message: "Student profile retrieved successfully",
        userDetails: {
          _id: student._id,
          id: student._id,

          skillOrea_id : student.skillorea_rollno || null,
          role: student.role_id?.role_name || 'student',
          role_id : student?.role_id?._id || null,
          first_name: student?.student_first_name || null,
          last_name : student?.student_last_name || null,
          email: student.student_email,
          student_stream_id : student.stream_id || null,
          student_group_id : student.group_id || null,
          student_grade_id: student.student_grade_id,
          student_grade_name: student.student_grade_name,
          student_school_name: student.school_name,
          student_board_id: student.student_board_id,
          student_board_name: student.student_board_name,
          student_mobile_number: student.student_mobile_number,
          student_profile_img: profileImageUrl,
          student_school_name : student.school_name || null,
          verified: student.emailVerified,
          langCode: student.langCode,
          langName: student.langName,
          isProfileCompleted:student.student_other_details_status,
          rewardPoints: reward ? reward.rewardPoints : 0,
          instructions : student?.instructions || [],
          subscription : student?.subscription || {}
        }
      });
    }

    // Check super admin
    const superAdmin = await SuperAdmin.findOne({ cognito_sub: sub })
      .populate("role_id", "role_name");

    if (superAdmin) {
      return res.status(200).json({
        statusCode: 201,
        message: "Super admin profile retrieved successfully",
        userDetails: {
          id: superAdmin._id,
          role: superAdmin.role_id?.role_name || 'super_admin',
          role_id : superAdmin.role_id?._id || null,
          name: superAdmin.superadminname,
          email: superAdmin.email,
          mobile: superAdmin.mobile_number,
          profile_image: superAdmin?.profile_image || null,
          // Add other super admin-specific fields as needed
        }
      });
    }

    // Check parent
    const parent = await Admin.findOne({ cognito_sub: sub })
      .populate("role_id", "role_name");

    if (parent) {
      let profileImageUrl = null;



      return res.status(201).json({
        statusCode: 201,
        message: "Parent retrieved successfully",
        userDetails: {
          _id: parent._id,
          role: parent.role_id?.role_name || 'Parent',
          name: parent.adminname,
          email: parent.email,
          mobile: parent.phone_number,
       
        
        }
      });
    }

    // If no user type found
    return res.status(404).json({
      statusCode: 404,
      forceLogout  : true,
      message: "User not found in any role category"
    });

  } catch (error) {
    console.error("Error in getUserStatus:", error);
    return res.status(500).json({
      statusCode: 500,
      forceLogout : true,
      message: "Internal server error",
      error: error.message
    });
  }
};






export const sendOTPToPhone = async (req, res) => {
  try {
    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
    const sub = req.user.sub
    if (!token) {
      throw new Error("No access token found. User is not logged in.");
    }

    const student = await Student.findOne({ cognito_sub: sub }).populate("student_grade_name").populate("role_id", "role_name")
    const student_phone_number = student.student_mobile_number
    if (!student_phone_number) {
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

    const response = await studentCognitoIdentityServiceProvider.send(command)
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

    const student = await Student.findOne({ cognito_sub: sub })
    if (!student) {
      return res.status(400).json({
        statusCode: 400,
        message: "No student details found"
      })
    }

    if (student.mobileVerified === true) {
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

    
    const response = await studentCognitoIdentityServiceProvider.send(command);
   

    student.mobileVerified = true;
    await student.save();

    return res.status(200).json({
      statusCode: 201,
      message: "Phone number verified successfully and updated in database",
    });




  } catch (error) {
    if(error.message.includes("Invalid verification code provided, please try again.")) {
      return res.status(400).json({
        statusCode: 400,
        message: "Invalid verification code provided"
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

    const student = await Student.findOne({ cognito_sub: sub });
    const student_email = student?.student_email;

    if (!student_email) {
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

    const response = await studentCognitoIdentityServiceProvider.send(command);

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

    const student = await Student.findOne({ cognito_sub: sub });

    if (!student) {
      return res.status(400).json({
        statusCode: 400,
        message: "No student details found",
      });
    }

    if (student.emailVerified === true) {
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

    const response = await studentCognitoIdentityServiceProvider.send(command);

    student.emailVerified = true;
    await student.save();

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

export const updatePhoneNumber = async (req, res) => {
  try {
    const { new_phone_number } = req.body;
    const { sub } = req.user;
    const token = req.cookies.auth_token || req.headers.authorization?.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        statusCode: 401,
        message: "Unauthorized. No access token provided.",
      });
    }

    if (!new_phone_number || !validateMobileNumber(new_phone_number)) {
      return res.status(400).json({
        statusCode: 400,
        message: "Phone number is required and must be a valid 10-digit number.",
      });
    }

    const student = await Student.findOne({ cognito_sub: sub });
    if (!student?.student_mobile_number || !student?.student_email) {
      return res.status(404).json({
        statusCode: 404,
        message: "Student record not found or incomplete.",
      });
    }

    const formattedNewPhone = `+91${new_phone_number}`;

    if (student.student_mobile_number === new_phone_number || 
        student.student_mobile_number === formattedNewPhone) {
      return res.status(400).json({
        statusCode: 400,
        message: "New phone number cannot be the same as your current number.",
      });
    }

    const existingUserInDB = await Student.findOne({
      student_mobile_number: { $in: [new_phone_number, formattedNewPhone] }
    });

    if (existingUserInDB) {
      return res.status(400).json({
        statusCode: 400,
        message: "This mobile number is already registered with another account.",
      });
    }

    const listUsersCommand = new ListUsersCommand({
      UserPoolId: studentUserPoolId,
      Filter: `phone_number = "${formattedNewPhone}"`
    });

    const cognitoUsers = await studentCognitoIdentityServiceProvider.send(listUsersCommand);
    if (cognitoUsers.Users?.length > 0) {
      return res.status(400).json({
        statusCode: 400,
        message: "This mobile number is already registered with another account.",
      });
    }

    const updateCommand = new AdminUpdateUserAttributesCommand({
      UserPoolId: studentUserPoolId,
      Username: student.student_email,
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

    await studentCognitoIdentityServiceProvider.send(updateCommand);

    student.student_mobile_number = new_phone_number;
    await student.save();

    return res.status(200).json({
      statusCode: 200,
      message: "Phone number updated successfully. Please verify your new number.",
    });

  } catch (error) {
    console.error("Error updating phone number:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        statusCode: 409,
        message: "This mobile number is already registered with another account.",
      });
    }

    if (error.name === "UserNotFoundException") {
      return res.status(404).json({
        statusCode: 404,
        message: "User not found in authentication system.",
      });
    }

    if (error.name === "InvalidParameterException") {
      return res.status(400).json({
        statusCode: 400,
        message: "Invalid phone number format.",
      });
    }

    return res.status(500).json({
      statusCode: 500,
      message: "An error occurred while updating the phone number. Please try again.",
      ...(process.env.NODE_ENV === "development" && { error: error.message }),
    });
  }
};

function calculateDuration(startDate, endDate) {
  const diffMs = endDate - startDate;
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);

  return `${hours}hour ${minutes}minute ${seconds}second`;
}






// Protected Routes
export const checkRole = async (allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        message: "User not authenticated"
      })
    }
    if (allowedRoles.includes(req.user.role)) {
      next()
    } else {
      res.status(403).json({
        message: "Access Denied. Insufficent permissions"
      })
    }
  }
}





export const getStudentLoginActivities = async (req, res) => {
  try {
    const token = req.cookies.auth_token || req.headers.authorization?.split(" ")[1];
    const sub = req.user?.sub;

    if (!token || !sub) {
      return res.status(401).json({
        statusCode: 401,
        status: 'error',
        message: 'Authentication required'
      });
    }

    const student = await Student.findOne({ cognito_sub: sub });
    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        status: 'error',
        message: 'Student not found'
      });
    }

    const activities = await LoginActivity.find({
      email: student.student_email
    }).sort({ date: -1, login_time_rtc: 1 });

    const formattedActivities = activities.map(activity => ({
      student_id: student._id,
      date: activity.date,
      login_time: moment(activity.login_time_rtc).tz("Asia/Kolkata").format("HH:mm:ss"),
      logout_time: moment(activity.logout_time_rtc).tz("Asia/Kolkata").format("HH:mm:ss"),
      duration: activity.duration
    }));

    res.status(201).json({
      statusCode: 201,
      status: 'success',
      message: 'Student login activities fetched successfully',
      data: formattedActivities
    });

  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      status: 'error',
      message: 'Failed to fetch student login activities',
      error: error.message
    });
  }
};



export const forgotPasswordSendOtp = async (req, res) => {
  const { student_email } = req.body;

  try {

    if(!student_email){
      return res.status(400).json({
        statusCode : 400,
        message : "student_email is required"
      })
    }
    // Check in Student table
    let user = await Student.findOne({student_email : student_email});

    // If not found in Student, check in SuperAdmin
    // if (!user) {
    //   user = await SuperAdmin.findOne({ email: email });
    // }

    if (!user) {
      return res.status(400).json({
        statusCode: 400,
        message: "No user details found"
      });
    }

    if(!user.user_confirmation){
      return res.status(400).json({
        statusCode : 400,
        message : "Student not verified"
      })
    }

    const command = new ForgotPasswordCommand({
      ClientId: studentClientId,
      Username: student_email,
      SecretHash: generateSecretHash(student_email, studentClientId, studentClientSecret)
    });

    const response = await studentCognitoIdentityServiceProvider.send(command);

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
    return res.status(500).json({
      statusCode: 500,
      error: error.message
    });
  }
};

export const confirmForgotPassword = async (req, res) => {
  const { otp, email, newPassword, confirmPassword } = req.body;

  try {
    if (!otp || !email || !newPassword || !confirmPassword) {
      return res.status(400).json({
        statusCode: 400,
        message: "OTP, email and new password are required"
      });
    }

    if (newPassword.trim() !== confirmPassword.trim()) {
      return res.status(400).json({
        statusCode: 400,
        message: "New password and confirm password do not match"
      });
    }

    // Check in Student or SuperAdmin collection
    let user = await Student.findOne({ student_email: email });
    // let userType = "student";

    // if (!user) {
    //   user = await SuperAdmin.findOne({ email });
    //   userType = "superadmin";
    // }

    if (!user) {
      return res.status(400).json({
        statusCode: 400,
        message: "No user details found"
      });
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
      ClientId: studentClientId,
      SecretHash: generateSecretHash(email, studentClientId, studentClientSecret),
      Username: email,
      ConfirmationCode: otp,
      Password: newPassword
    };

    const command = new ConfirmForgotPasswordCommand(params);
    const cognitoResponse = await studentCognitoIdentityServiceProvider.send(command);

    if (cognitoResponse) {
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
    });
  }
};



const initiateForgotPasswordOTP = async (email) => {
    
    const params = {
        ClientId: studentClientId,
        AuthFlow: 'CUSTOM_AUTH',
        AuthParameters: {
            USERNAME: email,
            SECRET_HASH: generateSecretHash(email, studentClientId, studentClientSecret)
        },
        ClientMetadata: {
            'CHALLENGE_NAME': 'FORGOT_PASSWORD'
        }
    };

    const command = new InitiateAuthCommand(params);
    return await studentCognitoIdentityServiceProvider.send(command);
};


const verifyForgotPasswordOtp = async (email, otp, session) => {
    
    const params = {
        ClientId: studentClientId,
        ChallengeName: 'CUSTOM_CHALLENGE',
        Session: session,
        ChallengeResponses: {
            USERNAME: email,
            ANSWER: otp,
            SECRET_HASH: generateSecretHash(email, studentClientId, studentClientSecret)
        },
        ClientMetadata: {
            'CHALLENGE_NAME': 'FORGOT_PASSWORD'
        }
    };

    const command = new RespondToAuthChallengeCommand(params);
    return await studentCognitoIdentityServiceProvider.send(command);
};

const resetPasswordHandler = async (username, newPassword) => {
    
    const params = {
        UserPoolId: studentUserPoolId,
        Username: username,
        Password: newPassword,
        Permanent: true
    };

    const command = new AdminResetUserPasswordCommand(params);
    return await studentCognitoIdentityServiceProvider.send(command);
};



export const initiateForgotPassword = async (req, res) => {
  try {
    const { student_email } = req.body
     if(!student_email){
      return res.status(400).json({
        statusCode : 400,
        message : "student_email is required"
      })
    }
    // Check in Student table
    let user = await Student.findOne({student_email : student_email});

    // If not found in Student, check in SuperAdmin
    // if (!user) {
    //   user = await SuperAdmin.findOne({ email: email });
    // }

    if (!user) {
      return res.status(400).json({
        statusCode: 400,
        message: "No user details found"
      });
    }

    if(!user.user_confirmation){
      return res.status(400).json({
        statusCode : 400,
        message : "Student not verified"
      })
    }

    
    const authResponse = await initiateForgotPasswordOTP(student_email);
       return res.status(201).json({
            statusCode: 201,
            session: authResponse.Session,
            challengeName: authResponse.ChallengeName,
            message: "Password reset OTP sent to your registered email/phone"
        });

  } catch (error) {
    return res.status(500).json({
      error : error.message
    })
  }
}

export const verifyForgotPassword = async (req, res) => {
  const { email, otp, session } = req.body;

  

    try {
         let user = await Student.findOne({ student_email: email });
   

    if (!user) {
      return res.status(400).json({
        statusCode: 400,
        message: "No user details found"
      });
    }

   

    const verificationResult = await verifyForgotPasswordOtp(email, otp, session);

    console.log("verificationResult", verificationResult)
      if (verificationResult.AuthenticationResult) {
            // If newPassword is provided, reset it immediately
            // if (newPassword) {
            //     await resetPasswordHandler(email, newPassword);
            //     return res.json({
            //         success: true,
            //         message: "Password reset successfully. You can now login with your new password."
            //     });
            // }
            
            return res.status(201).json({
                success: true,
                message: "OTP verified successfully."
            });
        }

        return res.status(201).json({
          message : "No OTP"
        })



    } catch (error) {
        return res.status(500).json({
          error : error.message
        })
    }
   


}


export const resetPassword = async (req, res) => {
  try {
        const { email, newPassword } = req.body;
    let user = await Student.findOne({ student_email: email });

        if (!email || !newPassword) {
            return res.status(400).json({
                success: false,
                error: "Email and new password are required"
            });
        }

        const cognitoResponse = await resetPasswordHandler(email, newPassword);
         if (cognitoResponse) {
      const hashedPassword = await bcrypt.hash(newPassword, parseInt(process.env.BCRYPT_SALT_ROUNDS));

      // Update password in the appropriate collection
      user.password = hashedPassword;
      await user.save();

      return res.status(201).json({
        statusCode: 201,
        message: "Password changed successfully"
      });
    }
        return res.json({
            success: true,
            message: "Password reset successfully. You can now login with your new password."
        });
        
    } catch (error) {
        // ... error handling
        return res.status(500).json({
          statusCode : 500,
          error : error.message
        })
    }
}
// Login with mobile OTP

// Helper function

// Helper to handle Cognito OTP flow
const initiateCognitoOtp = async ({ username, role, userPoolId, clientId, clientSecret, provider }) => {

  console.log("email", username)
  const response = await provider.send(
    new InitiateAuthCommand({
      AuthFlow: "CUSTOM_AUTH",
      ClientId: clientId,
      AuthParameters: {
        USERNAME: username,
        SECRET_HASH: generateSecretHash(username, clientId, clientSecret)
      }
    })
  );

  console.log("response", response)

  return { session: response.Session, username: username };
};



export const login_with_otp = async (req, res) => {
  const { phoneNumber } = req.body;

  if (!phoneNumber) {
    return res.status(400).json({
      statusCode: 400,
      message: "Phone number is required"
    });
  }

  try {
    const formattedPhone = phoneNumber.startsWith('+')
      ? phoneNumber
      : `+91${phoneNumber.replace(/^0+/, '')}`;

    // Search users in parallel
    const [student, admin, superAdmin] = await Promise.all([
      Student.findOne({ student_mobile_number: { $in: [phoneNumber, `+91${phoneNumber}`] } }).populate("role_id", "role_name"),
      Admin.findOne({ phone_number: { $in: [phoneNumber, `+91${phoneNumber}`] } }).populate("role_id", "role_name"),
      SuperAdmin.findOne({ mobile_number: { $in: [phoneNumber, `+91${phoneNumber}`] } }).populate("role_id", "role_name"),
    ]);

    const user = student || admin || superAdmin;
    if (!user) {
      return res.status(404).json({
        statusCode: 404,
        message: "User not found. Please register first."
      });
    }

    const role = user.role_id?.role_name;
    if (!role) {
      return res.status(400).json({
        statusCode: 400,
        message: "User role not assigned."
      });
    }

    const roleMap = {
      Student: {
        userPoolId: studentUserPoolId,
        clientId: studentClientId,
        clientSecret: studentClientSecret,
        provider: studentCognitoIdentityServiceProvider
      },
      Admin: {
        userPoolId: adminUserPoolId,
        clientId: adminClientId,
        clientSecret: adminClientSecret,
        provider: adminCognitoIdentityServiceProvider
      },
      "Super Admin": {
        userPoolId: superAdminUserPoolId,
        clientId: superAdminClientId,
        clientSecret: superAdminClientSecret,
        provider: superAdminCognitoIdentityServiceProvider
      }
    };

    const creds = roleMap[role];
    if (!creds) {
      return res.status(403).json({
        statusCode: 403,
        message: "Invalid role or configuration missing."
      });
    }
    let correctUserName 
    console.log("user role", role)
    if(role === "Student"){
      correctUserName = user.student_email
    }else if(role === "Super Admin") {
      correctUserName = user.email
    }else if(role === "Admin") {
      correctUserName = user.email
    }
    const { session, username } = await initiateCognitoOtp({
      username : correctUserName,
      role,
      ...creds
    });

    return res.status(200).json({
      statusCode: 201,
      message: "OTP sent successfully",
      cognitoSession : session,
      username
    });

  } catch (error) {
    console.error("OTP initiation error:", error);

    const message = error.message || "Error initiating OTP flow";
    const status = message.includes("not verified") ? 403 : message.includes("not found") ? 404 : 500;

    return res.status(status).json({
      statusCode: status,
      message
    });
  }
};


// verify challenge 

// Helper function

const verifyOtp = async (username, otp, session, attributes) => {
  try {
    const params = {
      ClientId: attributes.clientId,
      Session: session,
      ChallengeName: "CUSTOM_CHALLENGE",
      ChallengeResponses: {
        USERNAME: username,
        ANSWER: otp,
        SECRET_HASH: generateSecretHash(username, attributes.clientId, attributes.clientSecret),
      },
    };

    const command = new RespondToAuthChallengeCommand(params);
    const response = await attributes.serviceProvider.send(command);

    // No authentication yet → still in challenge
    if (!response?.AuthenticationResult) {
      // Since we no longer auto-resend OTP, treat any challenge continuation as incorrect OTP
      return {
        isError: true,
        errorType: "OtpIncorrect",
        message: "Incorrect OTP. Please try again.",
        isExpired: false,
        session: response?.Session
      };
    }

    // Successfully authenticated
    const decodedToken = jwt.decode(response.AuthenticationResult.AccessToken);
    const userId = decodedToken?.sub;
    if (!userId) {
      return {
        isError: true,
        errorType: "MissingUserId",
        message: "User ID not found in token"
      };
    }

    return { isError: false, userId, response };

  } catch (error) {
    console.log("Error in verifyOtp:", error);
    
    // Handle NotAuthorizedException - this covers multiple scenarios
    if (error.name === "NotAuthorizedException") {
      const errorMessage = error.message.toLowerCase();
      
      // Check for different types of NotAuthorizedException
      if (errorMessage.includes("incorrect username or password")) {
        // This usually means the session has expired or become invalid
        return {
          isError: true,
          errorType: "OtpExpired",
          message: "OTP has expired. Please request a new OTP.",
          isExpired: true
        };
      }
      
      if (errorMessage.includes("invalid session") || errorMessage.includes("session")) {
        return {
          isError: true,
          errorType: "OtpExpired", 
          message: "OTP session has expired. Please request a new OTP.",
          isExpired: true
        };
      }
      
      // Generic NotAuthorizedException (could be too many attempts, etc.)
      return {
        isError: true,
        errorType: "AuthenticationFailed",
        message: "Authentication failed. Please request a new OTP.",
        isExpired: true // Treat as expired since user needs to restart
      };
    }
    
    // Handle other specific Cognito errors
    if (error.name === "ExpiredCodeException") {
      return {
        isError: true,
        errorType: "OtpExpired",
        message: "OTP has expired. Please request a new OTP.",
        isExpired: true
      };
    }
    
    if (error.name === "CodeMismatchException") {
      return {
        isError: true,
        errorType: "OtpIncorrect",
        message: "Incorrect OTP. Please try again.",
        isExpired: false
      };
    }
    
    // Generic error handling
    return {
      isError: true,
      errorType: error.name || "UnknownError",
      message: error.message || "An error occurred during OTP verification"
    };
  }
};

export const respond_to_otp = async (req, res) => {
  const { username, session, otp } = req.body;

  if (!username || !session || !otp) {
    return res.status(400).json({
      statusCode: 400,
      message: "Username, session, and OTP are required",
    });
  }

  if (typeof otp !== "string" || !/^[0-9]{6}$/.test(otp)) {
    return res.status(400).json({
      statusCode: 400,
      message: "OTP must be a 6-digit string",
    });
  }

  const user =
    (await Student.findOne({ student_email: username }).populate("role_id", "role_name")) ||
    (await Admin.findOne({ email: username }).populate("role_id", "role_name")) ||
    (await SuperAdmin.findOne({ email: username }).populate("role_id", "role_name"));

  if (!user) {
    return res.status(403).json({
      statusCode: 403,
      message: "Invalid user",
    });
  }

  const roleName = user.role_id?.role_name;
  
  if (!roleName) {
    return res.status(400).json({
      statusCode: 400,
      message: "No role associated with this account",
    });
  }

  const roleMap = {
    Student: {
      clientId: studentClientId,
      clientSecret: studentClientSecret,
      serviceProvider: studentCognitoIdentityServiceProvider,
    },
    Admin: {
      clientId: adminClientId,
      clientSecret: adminClientSecret,
      serviceProvider: adminCognitoIdentityServiceProvider,
    },
    "Super Admin": {
      clientId: superAdminClientId,
      clientSecret: superAdminClientSecret,
      serviceProvider: superAdminCognitoIdentityServiceProvider,
    },
  };

  const attributes = roleMap[roleName];
  if (!attributes) {
    return res.status(400).json({
      statusCode: 400,
      message: "Cognito configuration not found for role",
    });
  }

  try {
    const result = await verifyOtp(username, otp, session, attributes);

    if (result.isError) {
      let statusCode = 403; // Default for incorrect OTP

      // Map error types to appropriate status codes
      if (result.errorType === "OtpExpired" || result.errorType === "AuthenticationFailed") {
        statusCode = 400; // Bad request - need to restart flow
      } else if (result.errorType === "MissingUserId") {
        statusCode = 500; // Internal server error
      }

      return res.status(statusCode).json({
        statusCode,
        message: result.message,
        isExpired: result.isExpired ?? false,
        cognitoSession: result.session || null
      });
    }

    const { userId, response } = result;
    await ActiveSessions.deleteMany({ userId });

    const incompleteActivities = await LoginActivity.find({
      studentId: user._id,
      logout_time: { $exists: false },
    });

    for (const activity of incompleteActivities) {
      const logoutTime = new Date();
      activity.logout_time = formatDisplayTime(logoutTime);
      activity.logout_time_rtc = logoutTime;
      await activity.save();
    }

    let profileImageUrl = null;
    let hasActiveSubscription = false
    if (roleName === "Student") {
      hasActiveSubscription = user.subscription?.is_active
      console.log("user", user)
      // if (!hasActiveSubscription) {
      //   return res.status(400).json({
      //     statusCode: 400,
      //     message: "User not subscribed",
      //     webUrl : "https://www.skillorea.com/pricingDetails"
      //   })
      // }

      const now = new Date();
      await new LoginActivity({
        studentId: user._id,
        email: user.student_email,
        date: formatDisplayDate(now),
        day: now.getDate(),
        month: now.getMonth() + 1,
        year: now.getFullYear(),
        login_time: formatDisplayTime(now),
        login_time_rtc: now,
        monthly_working_hours: [],
        yearly_working_hours: [],
      }).save();

      if (user.student_profile_img) {
        profileImageUrl = user.student_profile_img.startsWith("http")
          ? user.student_profile_img
          : `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/profile/${user.student_profile_img}`;
      } else if (user.student_profile_img_ref) {
        profileImageUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/profile/${user.student_profile_img_ref}.png`;
      }
    }

    const formatDate = (date) => {
      if (!date) return null;
      const d = new Date(date);
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      return `${day}:${month}:${year}`;
    };

    const formatTime = (date) => {
      if (!date) return null;
      const d = new Date(date);
      const hours = String(d.getHours()).padStart(2, '0');
      const minutes = String(d.getMinutes()).padStart(2, '0');
      const seconds = String(d.getSeconds()).padStart(2, '0');
      return `${hours}:${minutes}:${seconds}`;
    };

    const sessionId = uuidv4();
    const tokenExpiry = response.AuthenticationResult.ExpiresIn;

    await new ActiveSessions({
      userId,
      sessionId,
      accessToken: response.AuthenticationResult.AccessToken,
      refreshToken: response.AuthenticationResult.RefreshToken,
      tokenExpiry,
      lastActivity: new Date(),
      createdAt: new Date(),
    }).save();

    // Set cookies
    res.cookie("auth_token", response.AuthenticationResult.AccessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      maxAge: 12 * 60 * 60 * 1000,
      path: "/",
    });

    res.cookie("refreshToken", response.AuthenticationResult.RefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      maxAge: 30 * 24 * 60 * 60 * 1000,
      path: "/",
    });

    const commonResponse = {
      tokens: {
        idToken: response.AuthenticationResult.IdToken,
        accessToken: response.AuthenticationResult.AccessToken,
        refreshToken: response.AuthenticationResult.RefreshToken,
        expiresIn: tokenExpiry,
      },
    };

  
    

    if (roleName === "Super Admin") {
      return res.status(201).json({
        status: "success",
        statusCode: 201,
        message: "Super Admin login successful",
        ...commonResponse,
        userDetails: {
          id: user._id,
          name: user.superadminname,
          role: roleName,
          email: user.email,
          mobile_number: user.mobile_number,
          gender: user.gender,
        },
      });
    }

    if (roleName === "Admin") {
      return res.status(201).json({
        status: "success",
        statusCode: 201,
        message: "Admin login successful",
        ...commonResponse,
        userDetails: {
          id: user._id,
          role: roleName,
          name: user.adminname,
          email: user.email,
          phone_number: user.phone_number,
        },
      });
    }

    const reward = await rewardPoints.findOne({ StudentId: user._id });
    return res.status(200).json({
      status: "success",
      statusCode: 201,
      message: "Student login successful",
      ...commonResponse,
      userDetails: {
        id: user._id,
        _id: user?._id,
        skillOrea_id: user.skillorea_rollno || null,
        first_name: user?.student_first_name || null,
        last_name: user?.student_last_name || null,
        email: user.student_email || null,
        phone_number: user.student_mobile_number || null,
        student_mobile_number: user?.student_mobile_number || null,
        student_school_name: user?.school_name || null,
        student_profile_img: profileImageUrl || null,
        role: roleName || null,
        role_id : user?.role_id?._id || null,
        profile_pic_url: user.student_profile_img || null,
        student_stream_id: user?.stream_id || null,
        student_group_id: user?.group_id || null,
        student_grade_id: user.student_grade_id || null,
        student_board_id: user.student_board_id || null,
        school_name: user.school_name || null,
        student_board_name: user?.student_board_name || null,
        student_grade_name: user?.student_grade_name,
        board_name: user.student_board_name || null,
        grade_name: user.student_grade_name || null,
        emailVerified: user.emailVerified || null,
        mobileVerified: user.mobileVerified || null,
        isProfileCompleted: user?.student_other_details_status || false,
        langCode: user.langCode || null,
        langName: user.langName || null,
        rewardPoints: reward ? reward.rewardPoints : 0,
        register_date: formatDate(user?.created_at),
        register_time: formatTime(user?.created_at),
        instructions: user?.instructions || [],
        subscription: user?.subscription || {},
        activeSubscription: hasActiveSubscription || false,
        webUrl: `https://www.skillorea.com/pricingDetails?sessionId=${sessionId}`,
        sessionId: sessionId || ""
      }
    });

  } catch (error) {
    console.log("Error in respond_to_otp catch block:", error);
    
    const message = error.message || "Authentication failed";
    const code = error.name || error.code;

    // Handle specific Cognito errors in catch block as fallback
    if (code === "NotAuthorizedException") {
      const errorMessage = error.message?.toLowerCase() || "";
      
      if (errorMessage.includes("incorrect username or password")) {
        return res.status(400).json({
          statusCode: 400,
          message: "OTP has expired. Please request a new OTP.",
          isExpired: true
        });
      }
      
      return res.status(400).json({
        statusCode: 400,
        message: "Authentication failed. Please request a new OTP.",
        isExpired: true
      });
    }

    if (code === "ExpiredCodeException") {
      return res.status(400).json({
        statusCode: 400,
        message: "OTP has expired. Please request a new OTP.",
        isExpired: true
      });
    }

    if (code === "CodeMismatchException") {
      return res.status(403).json({
        statusCode: 403,
        message: "Incorrect OTP. Please try again.",
        isExpired: false
      });
    }

    if (code === "InvalidParameterException") {
      return res.status(400).json({
        statusCode: 400,
        message: "Invalid request parameters.",
      });
    }

    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error occurred",
      error: error.message,
    });
  }
};



export const getStudentStatisticsOptimized = async () => {
  try {
    const boards = ['CBSE', 'STATE BOARD', 'MATRICULATION', 'IGCSE', 'ICSE', 'NIOS', 'IB'];

    // Get total count (all students with status: 1)
    const totalStudents = await Student.countDocuments({ status: 1 });

    // Single aggregation query for board statistics
    const allBoardStats = await Student.aggregate([
     
      {
        $match: {
          delete_requested: { $ne: true },
          student_board_name: { $exists: true, $ne: null, $ne: "" }
        }
      },
      {
        $addFields: {
          normalizedBoard: {
            $switch: {
              branches: [
                { case: { $regexMatch: { input: '$student_board_name', regex: /cbse/i } }, then: 'CBSE' },
                { case: { $regexMatch: { input: '$student_board_name', regex: /state board/i } }, then: 'STATE BOARD' },
                { case: { $regexMatch: { input: '$student_board_name', regex: /matriculation/i } }, then: 'MATRICULATION' },
                { case: { $regexMatch: { input: '$student_board_name', regex: /igcse/i } }, then: 'IGCSE' },
                { case: { $regexMatch: { input: '$student_board_name', regex: /igse/i } }, then: 'IGSE' },
                { case: { $regexMatch: { input: '$student_board_name', regex: /nios/i } }, then: 'NIOS' },
                { case: { $regexMatch: { input: '$student_board_name', regex: /ib/i } }, then: 'IB' }
              ],
              default: 'OTHER'
            }
          }
        }
      },
      {
        $match: {
          normalizedBoard: { $in: boards }
        }
      },
      {
        $group: {
          _id: '$normalizedBoard',
          totalCount: { $sum: 1 }
        }
      }
    ]);

    // Active live students

    const now = new Date();
    const THRESHOLD_MINUTES = 5;
    const cutoffTime = new Date(now.getTime() - THRESHOLD_MINUTES * 60000);

    const liveStudentsAgg = await userActivityModel.aggregate([
      { $unwind: "$dates" },
      {
        $project: {
          userId: 1,
          sessions: { $objectToArray: "$dates" }
        }
      },
      { $unwind: "$sessions" },
      {
        $unwind: "$sessions.v" 
      },
      {
        $group: {
          _id: "$userId",
          lastEndTime: { $max: "$sessions.v.endTime" } // get latest endTime per user
        }
      },
      {
        $match: {
          lastEndTime: { $gte: cutoffTime } // within last 32 minutes
        }
      },
      { $count: "liveCount" }
    ]);

    const liveCount = liveStudentsAgg.length > 0 ? liveStudentsAgg[0].liveCount : 0;


    // Format the result
    const statistics = {
      totalStudents,
      liveStudents: liveCount,
      studentsWithBoardData: allBoardStats.reduce((sum, board) => sum + board.totalCount, 0),
      studentsWithoutBoardData: totalStudents - allBoardStats.reduce((sum, board) => sum + board.totalCount, 0),
      boardWiseStats: {}
    };

    // Initialize all boards with zero counts
    boards.forEach(board => {
      statistics.boardWiseStats[board] = { totalCount: 0 };
    });

    // Fill in actual data
    allBoardStats.forEach(boardStat => {
      const board = boardStat._id;
      statistics.boardWiseStats[board] = {
        totalCount: boardStat.totalCount
      };
    });

    return statistics;
  } catch (error) {
    console.error('Error fetching student statistics:', error);
    return {
      totalStudents: 0,
      studentsWithBoardData: 0,
      studentsWithoutBoardData: 0,
      boardWiseStats: {}
    };
  }
};



export const getStudentStatisticsController = async (req, res) => {
  try {
    // Call your existing function
    const statistics = await getStudentStatisticsOptimized();
    
    // Check if the function returned valid data
    if (statistics && statistics.totalStudents !== undefined) {
      return res.status(201).json({
        statusCode:201,
        success: true,
        message: 'Student statistics retrieved successfully',
        data: statistics
      });
    } else {
      return res.status(501).json({
        statusCode:501,
        success: false,
        message: 'Failed to retrieve student statistics',
        data: null
      });
    }
    
  } catch (error) {
    console.error('Error in getStudentStatisticsController:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching student statistics',
      error: error.message
    });
  }
};

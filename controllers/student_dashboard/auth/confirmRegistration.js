import { AdminConfirmSignUpCommand, AdminGetUserCommand, AdminUpdateUserAttributesCommand, ConfirmSignUpCommand, InitiateAuthCommand, ResendConfirmationCodeCommand, RespondToAuthChallengeCommand } from "@aws-sdk/client-cognito-identity-provider"
import crypto from "crypto";
import StudentModel from "../../../models/student_models/studentModel.js";
import { createEmailOptions } from "../../../utils/StudentMail.js";
import { sendCustomEmail, sendEmail } from "../../../utils/sendEmail.js";
import student_Register_Mail from "../../../models/student_Register_Mail_Model/student_Register_Mail_Model.js";
import mongoose from "mongoose";
import { studentClientId, studentClientSecret, studentCognitoIdentityServiceProvider, studentUserPoolId } from "../../../config/Cognito/student.js";
import { v4 as uuidv4 } from "uuid";
import ActiveSessions from "../../../models/student_models/ActiveSessions.js";
import jwt from "jsonwebtoken"
import LoginActivity from "../../../models/login_activity/loginactivityModel.js";
import { logLoginSessionActivity } from "../../Login/loginController.js";
import studentModel from "../../../models/student_models/studentModel.js";
import rewardPoints from "../../../models/Test_Model/rewardPoints.js";

const generateSecretHash = (username, clientId, clientSecret) => {
    return crypto
        .createHmac("sha256", clientSecret)
        .update(username + clientId)
        .digest("base64");
}


const verifyPhoneOtp = async (email, otp, session) => {
  try {
    const params = {
      ClientId: studentClientId,
      ChallengeName: "CUSTOM_CHALLENGE",
      Session: session,
      ChallengeResponses: {
        USERNAME: email,
        ANSWER: otp,
        SECRET_HASH: generateSecretHash(email, studentClientId, studentClientSecret)
      }
    };

    const command = new RespondToAuthChallengeCommand(params);
    const response = await studentCognitoIdentityServiceProvider.send(command);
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
    console.log("response", response)
    return { isError: false,  response };

  } catch (error) {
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
          message: "OTP has expired. Please request a new OTP.",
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


// Format time as "4:23:45 PM" 
function formatDisplayTime(date) {
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });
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



export const confirmRegistration = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  const { email, confirmationCode, cognitoSession } = req.body;

  if (!email || !confirmationCode || !cognitoSession) {
    return res.status(400).json({
      statusCode: 400,
      error: "Email, confirmation code, and session are required"
    });
  }

  const normalizedEmail = email.toLowerCase();

  try {
    // Step 1: Confirm Cognito User (ignore if already confirmed)
    try {
      const confirmParams = {
        UserPoolId: studentUserPoolId,
        Username: normalizedEmail
      };
      const confirmCommand = new AdminConfirmSignUpCommand(confirmParams);
      await studentCognitoIdentityServiceProvider.send(confirmCommand);
      
    } catch (err) {
      console.log("User already confirmed or not needed:", err.name);
    }

    // Step 2: Verify phone OTP
    const verificationResult = await verifyPhoneOtp(
      normalizedEmail,
      confirmationCode,
      cognitoSession
    );
     
    if (verificationResult.isError) {
      let statusCode = 403; // Default for incorrect OTP

      // Map error types to appropriate status codes
      if (verificationResult.errorType === "OtpExpired" || verificationResult.errorType === "AuthenticationFailed") {
        statusCode = 400; // Bad request - need to restart flow
      } else if (verificationResult.errorType === "MissingUserId") {
        statusCode = 500; // Internal server error
      }
       await session.abortTransaction();
      return res.status(statusCode).json({
        statusCode,
        message: verificationResult.message,
        isExpired: verificationResult.isExpired ?? false,
        cognitoSession: verificationResult.session || null
      });
    }
    // if (!verificationResult?.AuthenticationResult) {
    //         const isNewOtpFlag = verificationResult.ChallengeParameters?.isNewOTP;

    //   console.log("verification.challengeParaments", verificationResult.ChallengeParameters)
    //   if(isNewOtpFlag === "true"){
    //     console.log("came 2")
    //     await session.abortTransaction();
    //   return res.status(403).json({
    //     statusCode: 403,
    //     message: "OTP Expired, New OTP has sent",
    //     isExpired : true,
    //     cognitoSession: verificationResult?.Session
    //   });
    //   }else if(isNewOtpFlag === "false"){
    //     await session.abortTransaction();
    //   return res.status(403).json({
    //     statusCode: 403,
    //     message: "Incorrect OTP",
    //     isExpired : false,
    //     cognitoSession: verificationResult?.Session
    //   });
    //   }
      
    // }

    // Step 3: Mark phone number as verified in Cognito
    try {
      const updateCommand = new AdminUpdateUserAttributesCommand({
        UserPoolId: studentUserPoolId,
        Username: normalizedEmail,
        UserAttributes: [{ Name: "phone_number_verified", Value: "true" }]
      });
      await studentCognitoIdentityServiceProvider.send(updateCommand);
    } catch (err) {
      console.error("Error updating phone verification:", err);
    }

    // Step 4: Decode token to get userId
    const decodedToken = jwt.decode(verificationResult.response?.AuthenticationResult?.AccessToken);
    const userId = decodedToken?.sub;
    if (!userId) {
      await session.abortTransaction();
      return res.status(400).json({
        statusCode: 401,
        message: "User ID not found"
      });
    }

    // Step 5: Update student record
    const student = await StudentModel.findOne({
      student_email: normalizedEmail
    }).populate("student_grade_name").populate("role_id", "role_name").session(session)

    if (!student) {
      await session.abortTransaction();
      return res.status(404).json({
        statusCode: 403,
        error: "User not found in Student records"
      });
    }

    const roleName = student.role_id.role_name;

    student.user_confirmation = true;
    student.mobileVerified = true;
    await student.save();

    // Step 6: Clear existing active sessions & close incomplete activities
    // await ActiveSessions.deleteMany({ userId }).session(session)
    // const incompleteActivities = await LoginActivity.find({
    //   studentId: student._id,
    //   logout_time: { $exists: false }
    // })

    // for (const activity of incompleteActivities) {
    //   const logoutTime = new Date();
    //   activity.logout_time = formatDisplayTime(logoutTime);
    //   activity.logout_time_rtc = logoutTime;
    //   await activity.save();
    // }

    // // Step 7: Log new login activity
    // await logLoginSessionActivity(userId);

    // Step 8: Reward points fetch
    const reward = await rewardPoints.findOne({ StudentId: student._id });

    // Step 9: Create new session
    // const sessionId = uuidv4();
    // const tokenExpiry = verificationResult.response?.AuthenticationResult?.ExpiresIn;
    // await new ActiveSessions({
    //   userId,
    //   sessionId,
    //   accessToken: verificationResult.response?.AuthenticationResult?.AccessToken,
    //   refreshToken: verificationResult.response?.AuthenticationResult?.RefreshToken,
    //   tokenExpiry,
    //   lastActivity: new Date(),
    //   createdAt: new Date()
    // }).save();

    // // Step 10: Set cookies
    // res.cookie("auth_token", verificationResult.response?.AuthenticationResult?.AccessToken, {
    //   httpOnly: true,
    //   secure: process.env.NODE_ENV === "production",
    //   sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    //   maxAge: 12 * 60 * 60 * 1000,
    //   path: "/"
    // });

    // Step 11: Prepare profile image URL
    let profileImageUrl = null;
    if (student.student_profile_img) {
      profileImageUrl = student.student_profile_img.startsWith("http")
        ? student.student_profile_img
        : `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/profile/${student.student_profile_img}`;
    } else if (student.student_profile_img_ref) {
      profileImageUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/profile/${student.student_profile_img_ref}.png`;
    }

    // Step 12: Send confirmation mail
    const formattedName = `${student.student_first_name} ${student.student_last_name || ""}`;
    const emailTenplate = createEmailOptions(
      formattedName,
      normalizedEmail,
      student.student_grade_name
    );
    
    await sendCustomEmail(emailTenplate);

    await new student_Register_Mail({
      student_id: student._id,
      student_name: formattedName,
      student_email: normalizedEmail
    }).save({ session });

    // Commit transaction
    await session.commitTransaction();

    // Step 13: Send final response
    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "User confirmed",
      // tokens: {
      //   idToken: verificationResult.response?.AuthenticationResult?.IdToken,
      //   accessToken: verificationResult.response?.AuthenticationResult?.AccessToken,
      //   refreshToken: verificationResult.response?.AuthenticationResult?.RefreshToken,
      //   expiresIn: tokenExpiry
      // },
      userDetails: {
        _id : student._id,
        id: student._id,
        skillOrea_id: student.skillorea_rollno || null,
        first_name: student.student_first_name || null,
        last_name: student.student_last_name || null,
        email: student.student_email || null,
        phone_number: student.student_mobile_number || null,
        student_mobile_number : student.student_mobile_number || null,
        role: roleName || null,
        student_profile_img: profileImageUrl,
        student_school_name: student.school_name || null,
        student_grade_name: student.student_grade_name,
        student_grade_id: student.student_grade_id || null,
        student_board_name: student.student_board_name || null,
        student_board_id: student.student_board_id || null,
        emailVerified: student.emailVerified || null,
        mobileVerified: student.mobileVerified || null,
        isProfileCompleted: student.student_other_details_status || false,
        langCode: student.langCode || null,
        langName: student.langName || null,
        rewardPoints: reward ? reward.rewardPoints : 0,
        register_date: formatDate(student.created_at),
        register_time: formatTime(student.created_at),
        instructions: student?.instructions || [],
        subscription: student?.subscription || {}
      }
    });
  } catch (error) {
    await session.abortTransaction();
    if (error.name === 'InvalidParameterException' && error.message.includes("already confirmed")) {

    // Recovery: Mark user confirmed if already exists
    try {
      const user = await StudentModel.findOneAndUpdate(
        { student_email: normalizedEmail },
        { $set: { user_confirmation: true } },
        { new: true }
      );

      if (user) {
        return res.status(201).json({
          statusCode: 201,
          message: "Student already confirmed - records updated",
          email: normalizedEmail
        });
      }
      return res.status(404).json({ statusCode: 404, error: "User not found" });
    } catch (dbError) {
      return res.status(400).json({ error: dbError.message, statusCode: 400 });
    }
  }

  return res.status(500).json({
    statusCode : 500,
    message : "Internal server error",
    error : error.message
  })
  } finally {
    session.endSession();
  }
};


export const resendConfirmationCode = async (req, res) => {
    const { email } = req.body

   

    try {
       const authResponse = await initiatePhoneVerification(email);
        
        return res.status(201).json({
            statusCode : 201,
            cognitoSession: authResponse.Session,
            message: "OTP sent successfully"
        });
    } catch (error) {
        return res.status(500).json({ statusCode : 500, error: error.message })
    }
}
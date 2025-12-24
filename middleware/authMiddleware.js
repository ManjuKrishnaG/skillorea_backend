import jwt from "jsonwebtoken";
import axios from "axios";
import jwkToPem from "jwk-to-pem";
import moment from "moment-timezone";
import {
  GetUserCommand,
  GlobalSignOutCommand,
  RevokeTokenCommand,
} from "@aws-sdk/client-cognito-identity-provider";

import ActiveSessions from "../models/student_models/ActiveSessions.js";
import Student from "../models/student_models/studentModel.js";
import LoginActivity from "../models/login_activity/loginactivityModel.js";
import userActivityModel from "../models/login_activity/userActivityModel.js";

import {
  studentClientId,
  studentClientSecret,
  studentCognito_signing_url,
  studentCognitoIdentityServiceProvider,
} from "../config/Cognito/student.js";

// ---------------------------------------------------------
// 🔹 Log user session activity
// ---------------------------------------------------------
export const logLoginSessionActivity = async (userId) => {
  const studentDoc = await Student.findOne({ cognito_sub: userId }).select("_id");
  if (!studentDoc) return;

  const now = new Date();
  const dateStr = now.toISOString().split("T")[0];

  let log = await userActivityModel.findOne({ userId: studentDoc._id });
  if (!log) {
    log = new userActivityModel({
      userId: studentDoc._id,
      dates: { [dateStr]: [{ startTime: now, endTime: now }] },
    });
  } else {
    const sessions = log.dates.get(dateStr) || [];
    sessions.push({ startTime: now, endTime: now });
    log.dates.set(dateStr, sessions);
  }

  await log.save();
};

// ---------------------------------------------------------
// 🔹 Format Time Helper
// ---------------------------------------------------------
function formatDisplayTime(date) {
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

// ---------------------------------------------------------
// 🔹 Token Verification Middleware
// ---------------------------------------------------------
export const verifyToken = async (req, res, next) => {
  const token = req.cookies.auth_token || req.headers.authorization?.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      statusCode: 401,
      forceLogout: true,
      message: "Access denied. No token provided.",
    });
  }

  try {
    // Step 1: Verify token validity in Cognito
    const command = new GetUserCommand({ AccessToken: token });
    try {
      await studentCognitoIdentityServiceProvider.send(command);
    } catch (error) {
      return res.status(401).json({
        message: error.message,
        forceLogout: true,
        statusCode: 401,
      });
    }

    // Step 2: Decode JWT and verify signature
    const decoded = jwt.decode(token, { complete: true });
    if (!decoded?.header?.kid) {
      return res.status(401).json({
        message: "Invalid token format",
        forceLogout: true,
        statusCode: 401,
      });
    }

    const response = await axios.get(`${studentCognito_signing_url}/.well-known/jwks.json`);
    const key = response.data.keys.find((k) => k.kid === decoded.header.kid);

    if (!key) {
      return res.status(401).json({
        statusCode: 401,
        message: "Invalid token signature",
        forceLogout: true,
      });
    }

    const pem = jwkToPem(key);
    const verified = jwt.verify(token, pem, {
      algorithms: ["RS256"],
      issuer: studentCognito_signing_url,
      maxAge: "12h",
    });

    const userId = verified.sub;

    // Step 3: Find student
    const student = await Student.findOne({ cognito_sub: userId });
    if (!student) {
      return res.status(401).json({
        statusCode: 401,
        message: "User not found",
        forceLogout: true,
      });
    }

    // Step 4: Validate session
    const session = await ActiveSessions.findOne({ userId, accessToken: token });
    if (!session) {
      return res.status(401).json({
        statusCode: 401,
        message: "Session expired or invalid",
        forceLogout: true,
      });
    }

    // Step 5: Check if user is blocked/inactive
    if (student.status === 2 || student.status === 3) {
      await ActiveSessions.deleteOne({ sessionId: session.sessionId });
      return res.status(401).json({
        statusCode: 401,
        message: `Session ended due to ${
          student.status === 2 ? "temporary inactivity" : "long-term inactivity"
        }`,
        forceLogout: true,
      });
    }

    // Step 6: Subscription validation (handles expired / not subscribed)
    const subscription = student.subscription;
    const now = moment.tz("Asia/Kolkata");

    if (!subscription || !subscription.is_active || !subscription.end_date) {
      await handleLogoutCleanup(student, session, token);
      return res.status(402).json({
        statusCode: 402,
        message: "User not subscribed",
        forceNotSubscribed: true,
      });
    }

    const expiryDate = moment.tz(subscription.end_date, "Asia/Kolkata");
    if (now.isAfter(expiryDate)) {
      student.subscription.is_active = false;
      await student.save();

      await handleLogoutCleanup(student, session, token);
      return res.status(402).json({
        statusCode: 402,
        message: "User subscription expired",
        forceSubscriptionLogout: true,
      });
    }

    // Step 7: Update session heartbeat
    session.lastActivity = new Date();
    await session.save();

    req.sessionId = session.sessionId;
    req.user = verified;
    req.userId = verified.sub;

    next();
  } catch (error) {
    console.error("verifyToken Error:", error.message);

    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        statusCode: 401,
        message: "Token expired. Please log in again.",
        forceLogout: true,
      });
    }

    if (error.message.includes("connect ETIMEDOUT")) {
      return res.status(500).json({
        message: "Network error. Please try again later.",
        networkError: true,
        statusCode: 500,
      });
    }

    return res.status(401).json({
      message: error.message,
      forceLogout: true,
      statusCode: 401,
    });
  }
};

// ---------------------------------------------------------
// 🔹 Handle Logout Cleanup (used for expired or unsubscribed users)
// ---------------------------------------------------------
const handleLogoutCleanup = async (student, session, token) => {
  const userId = student.cognito_sub;

  // Global Sign Out
  try {
    await studentCognitoIdentityServiceProvider.send(new GlobalSignOutCommand({ AccessToken: token }));
  } catch (err) {
    console.error("GlobalSignOutCommand Error:", err.message);
  }

  // Revoke Refresh Token
  if (session?.refreshToken) {
    try {
      await studentCognitoIdentityServiceProvider.send(
        new RevokeTokenCommand({
          Token: session.refreshToken,
          ClientId: studentClientId,
          ClientSecret: studentClientSecret,
        })
      );
    } catch (err) {
      console.error("Token Revoke Error:", err.message);
    }
  }

  // Delete all active sessions
  await ActiveSessions.deleteMany({ userId });

  // Mark incomplete login activities as logged out
  const incompleteActivities = await LoginActivity.find({
    studentId: student._id,
    logout_time: { $exists: false },
  });

  const logoutTime = new Date();
  for (const activity of incompleteActivities) {
    activity.logout_time = formatDisplayTime(logoutTime);
    activity.logout_time_rtc = logoutTime;
    await activity.save();
  }

  await logLoginSessionActivity(student.cognito_sub);
};

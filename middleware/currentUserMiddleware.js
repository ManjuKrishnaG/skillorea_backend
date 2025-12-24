import jwt from 'jsonwebtoken';
import axios from 'axios';
import jwkToPem from 'jwk-to-pem';
import Student from '../models/student_models/studentModel.js';
import Admin from '../models/admin_models/adminModel.js';
import ActiveSessions from '../models/student_models/ActiveSessions.js';
import SuperAdmin from '../models/super_admin_model.js';
import moment from 'moment-timezone';
import { GlobalSignOutCommand, RevokeTokenCommand } from '@aws-sdk/client-cognito-identity-provider';
import { studentCognitoIdentityServiceProvider } from '../config/Cognito/student.js';
import LoginActivity from '../models/login_activity/loginactivityModel.js';
import userActivityModel from '../models/login_activity/userActivityModel.js';

export const currentUser = async (req, res, next) => {
  const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      statusCode: 401,
      forceLogout: true,
      message: 'Access denied. No token provided.'
    });
  }

  try {
    // Decode token header to get `kid`
    const decoded = jwt.decode(token, { complete: true });
    if (!decoded || !decoded.header || !decoded.header.kid || !decoded.payload.iss) {
      return res.status(401).json({
        message: 'Invalid token format',
        forceLogout: true,
        statusCode: 401
      });
    }

    const { kid } = decoded.header;
    const { iss } = decoded.payload;

    // Fetch JWKS keys from token issuer
    const jwksUrl = `${iss}/.well-known/jwks.json`;
    const { data } = await axios.get(jwksUrl);
    const key = data.keys.find(k => k.kid === kid);

    if (!key) {
      return res.status(401).json({
        message: 'Token key not found',
        forceLogout: true,
        statusCode: 401
      });
    }

    // Convert JWK to PEM and verify token
    const pem = jwkToPem(key);
    const verified = jwt.verify(token, pem, {
      algorithms: ['RS256'],
      issuer: iss,
      maxAge: '12h'
    });

    const userId = verified.sub;

    // Search in all user collections
    const student = await Student.findOne({ cognito_sub: userId });
    const admin = !student && await Admin.findOne({ cognito_sub: userId });
    const superadmin = !student && !admin && await SuperAdmin.findOne({ cognito_sub: userId });

    if (!student && !admin && !superadmin) {
      return res.status(404).json({
        message: 'User not found in any roles',
        forceLogout: true,
        statusCode: 404
      });
    }

    req.user = verified;
    req.userId = userId;

    // Optional: Add which type of user it is
    if (student) {
      req.userType = 'student';

      // Validate session
      const session = await ActiveSessions.findOne({ userId, accessToken: token });
      if (!session) {
        return res.status(401).json({
          statusCode: 401,
          message: "Session expired or invalid",
          forceLogout: true
        });
      }

      // Check student status
      if (student.status === 2 || student.status === 3) {
        await ActiveSessions.deleteOne({ sessionId: session.sessionId });
        return res.status(401).json({
          statusCode: 401,
          message: `Session expired due to ${student.status === 2 ? 'inactivity' : 'long-term inactivity'}`,
          forceLogout: true
        });
      }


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

      session.lastActivity = new Date();
      await session.save();
      req.sessionId = session.sessionId;
    } else if (admin) {
      req.userType = 'admin';
    } else if (superadmin) {
      req.userType = 'superadmin';
    }

    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        message: 'Token expired. Please log in again.',
        forceLogout: true,
        statusCode: 401
      });
    }

    if (error.message.includes("connect ETIMEDOUT")) {
      return res.status(500).json({
        message: "Network error. Please try again later.",
        networkError: true,
        statusCode: 500
      });
    }

    console.error("Token verification failed:", error);
    return res.status(401).json({
      message: error.message,
      forceLogout: true,
      statusCode: 401
    });
  }
};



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

function formatDisplayTime(date) {
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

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
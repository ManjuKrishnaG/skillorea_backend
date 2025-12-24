import jwt from 'jsonwebtoken';
import ActiveSessions from '../models/student_models/ActiveSessions.js';
import Student from '../models/student_models/studentModel.js';
import axios from 'axios';
import jwkToPem from 'jwk-to-pem';
import { GetUserCommand } from '@aws-sdk/client-cognito-identity-provider';
import { studentCognito_signing_url, studentCognitoIdentityServiceProvider } from '../config/Cognito/student.js';

export const studentSignVerify = async (req, res, next) => {
  const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ statusCode: 401, forceLogout : true, message: 'Access denied. No token provided.' });
  }
  try {
    const command = new GetUserCommand({
      AccessToken: token
    });
    

    try {
      await studentCognitoIdentityServiceProvider.send(command);
    } catch (error) {
      return res.status(401).json({
        message: error.message,
        forceLogout: true,
        statusCode: 401
      });
    }

    const decoded = jwt.decode(token, { complete: true });

    if (!decoded || !decoded.header || !decoded.header.kid) {
      return res.status(401).json({ message: 'Invalid token format', forceLogout: true, statusCode: 401 });
    }
    const response = await axios.get(`${studentCognito_signing_url}/.well-known/jwks.json`);
    const keys = response.data.keys;
    const key = keys.find(k => k.kid === decoded.header.kid);
    if (!key) {
      console.log('Key not found for token signature verification');
      return res.status(401).json({
        statusCode: 401,
        message: 'Invalid token signature',
        forceLogout: true,
        statusCode: 401
      });
    }

    const pem = jwkToPem(key);

    const verified = jwt.verify(token, pem, { algorithms: ['RS256'], issuer: `${studentCognito_signing_url}`, maxAge: '12h' });

    const userId = verified.sub;

    const student = await Student.findOne({
      cognito_sub: userId
    })


    if(!student){
      console.log('User not found');
      return res.status(401).json({
        statusCode: 401,
        status: "error",
        message: "User not found",
        forceLogout: true
      });
    }
    
      const session = await ActiveSessions.findOne({
        userId: userId,
        accessToken: token
      });

      if (!session) {
        console.log('Session not found for user');
        return res.status(401).json({
          statusCode: 401,
          status: "error",
          message: "Session expired or invalid",
          forceLogout: true
        });
      }

      // Check student status

      if (student.status === 2 || student.status === 3) {
        await ActiveSessions.deleteOne({ sessionId: session.sessionId });
        return res.status(401).json({
          statusCode: 401,
          status: "error",
          message: `Session expired due to ${student.status === 2 ? 'inactivity' : 'long-term inactivity'}`,
          forceLogout: true
        });
      }

      session.lastActivity = new Date();
      await session.save();
      req.sessionId = session?.sessionId;

    
    req.user = verified;
    req.userId = verified.sub
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      console.log('Token expired');
      return res.status(401).json({ statusCode: 401, forceLogout: true, message: 'Token expired. Please log in again.', forceLogout: true });
    }
    console.log('Token verification failed:', error.message);
    if(error.message.includes("connect ETIMEDOUT")){
      return res.status(500).json({ message : "Network error. Please try again later.", networkError: true, statusCode: 500 });
    }
    return res.status(401).json({ message: error.message, forceLogout: true, statusCode: 401 });
  }
};
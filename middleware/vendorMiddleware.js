import jwt from 'jsonwebtoken';
import ActiveSessions from '../models/student_models/ActiveSessions.js';
import axios from 'axios';
import jwkToPem from 'jwk-to-pem';
import { GetUserCommand } from '@aws-sdk/client-cognito-identity-provider';
import { vendorCognito_signing_url, vendorCognitoIdentityServiceProvider } from '../config/Cognito/vendorSports.js';

export const vendorMiddleware = async (req, res, next) => {
  const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ statusCode: 401, forceLogout : true, message: 'Access denied. No token provided.' });
  }
  try {
    const command = new GetUserCommand({
      AccessToken: token
    })

    try {
      await vendorCognitoIdentityServiceProvider.send(command);
    } catch (error) {
      return res.status(401).json({
        message: error.message,
        forceLogout: true,
        statusCode : 401
      });
    }


    const decoded = jwt.decode(token, { complete: true });
    if (!decoded || !decoded.header || !decoded.header.kid) {
      return res.status(401).json({ message: 'Invalid token format' });
    }
    const response = await axios.get(`${vendorCognito_signing_url}/.well-known/jwks.json`);
    const keys = response.data.keys
    const key = keys.find(k => k.kid === decoded.header.kid);
    if (!key) {
      return res.status(401).json({
        message: 'Invalid token signature',
        forceLogout: true,
        statusCode : 401
      });
    }

    const pem = jwkToPem(key);


    const verified = jwt.verify(token, pem, { algorithms: ['RS256'], issuer: `${vendorCognito_signing_url}`, maxAge: '12h' });

    const userId = verified.sub;

    req.user = verified;

    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ statusCode: 401, forceLogout : true, message: 'Token expired. Please log in again.' });
    }
    return res.status(401).json({ statusCode : 401, forceLogout : true, message: error.message });
  }
};









import jwt from 'jsonwebtoken';
import axios from 'axios';
import jwkToPem from 'jwk-to-pem';
import { cognito_signing_url, cognitoIdentityServiceProvider } from '../config/cognito.js';
import { GetUserCommand } from '@aws-sdk/client-cognito-identity-provider';
import SuperAdmin from '../models/super_admin_model.js';

export const commonAuthMiddleware = async (req, res, next) => {
    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
    if (!token) {
        return res.status(401).json({ statusCode: 401, forceLogout: true, message: 'Access denied. No token provided.' });
    }

    try {
        const command = new GetUserCommand({
            AccessToken: token
        });

        try {
            await cognitoIdentityServiceProvider.send(command);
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
        const response = await axios.get(`${cognito_signing_url}/.well-known/jwks.json`);
        const keys = response.data.keys;
        const key = keys.find(k => k.kid === decoded.header.kid);
        if (!key) {
            return res.status(401).json({
                statusCode: 401,
                message: 'Invalid token signature',
                forceLogout: true,
                statusCode: 401
            });
        }

        const pem = jwkToPem(key);

        const verified = jwt.verify(token, pem, { algorithms: ['RS256'], issuer: `${cognito_signing_url}`, maxAge: '12h' });

        const userId = verified.sub;



        req.user = verified;
        req.userId = verified.sub
        next();
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ statusCode: 401, forceLogout: true, message: 'Token expired. Please log in again.', forceLogout: true });
        }
        return res.status(401).json({ message: error.message, forceLogout: true, statusCode: 401 });
    }
};
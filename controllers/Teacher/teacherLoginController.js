import { InitiateAuthCommand } from "@aws-sdk/client-cognito-identity-provider";
import TeacherRegister from "../../models/TeacherModel/teacherRegisterModel.js";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { teacherClientId, teacherClientSecret, teacherCognitoIdentityServiceProvider } from "../../config/Cognito/teacher.js";


const generateSecretHash = (username, clientId, clientSecret) => {

    return crypto
        .createHmac("sha256", clientSecret)
        .update(username + clientId)
        .digest("base64");
}

export const login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }
  try {
    const user = await TeacherRegister.findOne({ teacher_email: email }).populate("role", "role_name")

    if (!user) {
      return res.status(404).json({ statusCode: 404, message: "Teacher not found" });
    }
   
let isTempPass = false;
let isPass = false;

if (user.tempPassword) {
  isTempPass = await bcrypt.compare(password, user.tempPassword);
}
if (user.password) {
  isPass = await bcrypt.compare(password, user.password);
}

    if (!isTempPass && !isPass) {
      return res.status(401).json({ statusCode: 401, message: "Incorrect Password" });
    }

    if (isTempPass) {

      const command = new InitiateAuthCommand({
        AuthFlow: "USER_PASSWORD_AUTH",
        ClientId: teacherClientId,

        AuthParameters: {
          USERNAME: email,
          PASSWORD: password,
          SECRET_HASH: generateSecretHash(email, teacherClientId, teacherClientSecret)
        }
      })



      const response = await teacherCognitoIdentityServiceProvider.send(command)

      return res.status(203).json({
        statusCode: 203,
        message: "Temp password verified successfully",
        data: response,
        isTemp : true
      })
    } else if (isPass) {
      const params = {
        AuthFlow: "USER_PASSWORD_AUTH",
        ClientId: teacherClientId,
        AuthParameters: {
          USERNAME: email,
          PASSWORD: password,
          SECRET_HASH: generateSecretHash(email, teacherClientId, teacherClientSecret)
        }
      }
      const command = new InitiateAuthCommand(params)
      const response = await teacherCognitoIdentityServiceProvider.send(command);

      const decodedToken = jwt.decode(response.AuthenticationResult.AccessToken);
      const userId = decodedToken?.sub;
      if (!userId) return res.status(400).json({ statusCode: 401, message: "User ID not found" });

      const userObj = user.toObject()
      delete userObj.password
      delete userObj.tempPassword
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

      return res.status(201).json({
        status: "success",
        statusCode: 201,
        message: "Login successful",
        isTemp : false,
        ...commonResponse,
        userDetails: {
          ...userObj,
          role : roleName
        }
      });

    }


  } catch (error) {
    return res.status(500).json({ statusCode: 500, message: error.message });
  }
}
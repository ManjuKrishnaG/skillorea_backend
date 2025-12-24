import { ConfirmForgotPasswordCommand, ForgotPasswordCommand, GlobalSignOutCommand, InitiateAuthCommand, RevokeTokenCommand } from "@aws-sdk/client-cognito-identity-provider";
import Doctorregistration from "../../../../models/super_admin_models/doctor/doctorregister/doctorregistration.model.js";
import crypto from "crypto";
import {
  clientId,
  clientSecret,
  cognito_signing_url,
  cognitoIdentityServiceProvider,
} from "../../../../config/cognito.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import ActiveSessions from "../../../../models/student_models/ActiveSessions.js";
import doctor_Register_Mail from "../../../../models/super_admin_models/doctor/doctorregister/doctorreg.mail.model.js";
import axios from "axios";
import cookie from 'cookie'
import jwkToPem from 'jwk-to-pem';
import Localities from "../../../../models/super_admin_models/vendor/vendorRegistration/locality.model.js"
import Specialties from "../../../../models/super_admin_models/doctor/speciality.model.js"

const generateSecretHash = (username, clientId, clientSecret) => {
  return crypto
    .createHmac("sha256", clientSecret)
    .update(username + clientId)
    .digest("base64");
};

export const LoginDoctor = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res
        .status(400)
        .json({ statusCode: 400, message: "Email and password are required" });
    }

    const doctor = await Doctorregistration.findOne({
      email,
    });

    if (!doctor) {
      return res
        .status(400)
        .json({ statusCode: 400, message: "Invalid email Id" });
    }

    const isPasswordMatch = await bcrypt.compare(password, doctor.password);
    if (!isPasswordMatch) {
      return res
        .status(400)
        .json({ statusCode: 400, message: "Invalid password" });
    }
    if (doctor.approved_status !== true) {
      return res.status(403).json({
        status: "error",
        statusCode: 403,
        message: "Your account is pending admin approval. Please wait for verification.",
      });
    }

    const params = {
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: clientId,
      AuthParameters: {
        USERNAME: email,
        PASSWORD: password,
        SECRET_HASH: generateSecretHash(email, clientId, clientSecret),
      },
    };

    try {
      const command = new InitiateAuthCommand(params);
      const response = await cognitoIdentityServiceProvider.send(command);
      const decodedToken = jwt.decode(
        response.AuthenticationResult.AccessToken
      );
      const userId = decodedToken?.sub;

      if (!userId) {
        return res.status(400).json({
          statusCode: 400,
          message: "User Id not found",
        });
      }

      if (!doctor.cognito_sub) {
        doctor.cognito_sub = userId;
        await doctor.save();
      }

      const tokenExpiry = response.AuthenticationResult.ExpiresIn;

      res.cookie("auth_token", response.AuthenticationResult.AccessToken, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 12 * 60 * 60 * 1000,
        path: "/",
      });

      res.cookie("refresh_token", response.AuthenticationResult.RefreshToken, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
        path: "/",
      });

      // Prepare common response data
      const commonResponse = {
        tokens: {
          accessToken: response.AuthenticationResult.AccessToken,
          refreshToken: response.AuthenticationResult.RefreshToken,
          expiresIn: tokenExpiry,
        },
      };

      return res.status(200).json({
        message: "Login successful",
        statusCode: 201,
        ...commonResponse,
        doctorDetails: {
          id: doctor._id,
          name: doctor.doctor_name,
          email: doctor.email,
          mobile_number: doctor.mobile_number,
          isActive: doctor.isActive,
        },
      });
    } catch (authError) {
      return res.status(401).json({
        statusCode: 401,
        error: authError.message,
        message: "Authentication failed",
      });
    }
  } catch (error) {
    res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "An unexpected error occurred",
      error: error.message,
    });
  }
};

export const updateRefreshToken = async (req, res) => {
  try {
    const token =
      req.cookies.auth_token || req.headers.authorization?.split(" ")[1];
    if (!token) {
      return res
        .status(400)
        .json({ statusCode: 400, error: "Token not found" });
    }

    const sub = req.userId;
    // Find the user associated with this session
    const doctor = await Doctorregistration.findOne({ cognito_sub: sub });
    if (!doctor) {
      return res.status(404).json({ error: "doctor not found" });
    }

    const params = {
      AuthFlow: "REFRESH_TOKEN_AUTH",
      ClientId: clientId,
      AuthParameters: {
        REFRESH_TOKEN: activeSession.refreshToken,
        SECRET_HASH: generateSecretHash(sub, clientId, clientSecret),
      },
    };

    // Proceed with the refresh token flow
    const command = new InitiateAuthCommand(params);
    const response = await cognitoIdentityServiceProvider.send(command);

    res.cookie("auth_token", response.AuthenticationResult.AccessToken, {
      httpOnly: true,
      secure: true,
      maxAge: 12 * 60 * 60 * 1000,
      sameSite: "none",
    });
    if (response.AuthenticationResult.RefreshToken) {
      res.cookie("refreshToken", response.AuthenticationResult.RefreshToken, {
        httpOnly: true,
        secure: true,
        maxAge: 30 * 24 * 60 * 60 * 1000,
        sameSite: "none",
      });
    }
    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Login successful",
      tokens: {
        accessToken: session.accessToken,
      },
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

export const getDoctorStatus = async (req, res) => {
  const token =
    req.cookies.auth_token || req.headers.authorization?.split(" ")[1];

  const sub = req.user.sub;


  if (!token) {
    return res
      .status(401)
      .json({ statusCode: 404, message: "Access denied. No token provided." });
  }

  const doctor = await Doctorregistration.findOne({ cognito_sub: sub });
  if (!doctor) {
    return res
      .status(404)
      .json({ statusCode: 400, message: "Doctor not found" });
  }
  const doctor_id = doctor._id;

  const locality = await Localities.findById(doctor.locality);
  
const specialty = await Specialties.findById(doctor.doctor_speciality);
  const session = await ActiveSessions.findOne({
    userId: doctor.cognito_sub,
  });

  const result = {
  ...doctor.toObject(),
  locality: locality,
  doctor_speciality: specialty
};
  
  


  return res.status(201).json({
    statusCode: 201,
    message: "Access token fetched successfully",
    doctorDetails:result
  });
};

export const doctor_temp = async (req, res) => {
  try {
    const id = "6808387786be16c4c67fef24";
    const doctor = await Doctorregistration.findById(id);

    if (!doctor) {
      return res
        .status(404)
        .json({ statusCode: 404, message: "Doctor not found" });
    }

    // Extract the required fields
    const { mobile_number, email, doctor_name } = doctor;

    return res.status(200).json({
      statusCode: 201,
      data: {
        name: doctor_name,
        mobile: mobile_number,
        email: email,
      },
    });
  } catch (error) {
    console.error("Error fetching doctor details:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
    });
  }
};




export const doctor_Logout = async (req, res) => {
  try {
    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];

    if (!token) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Token is required to log out.",
      });
    }

    // Verify token
    const decoded = jwt.decode(token, { complete: true });
    if (!decoded || !decoded.header || !decoded.header.kid) {
      return res.status(401).json({ message: "Invalid token format" });
    }

    const response = await axios.get(`${cognito_signing_url}/.well-known/jwks.json`);
    const keys = response.data.keys;
    const key = keys.find((k) => k.kid === decoded.header.kid);

    if (!key) {
      return res.status(401).json({ message: "Invalid token signature" });
    }

    const pem = jwkToPem(key);
    const verified = jwt.verify(token, pem, { algorithms: ["RS256"] });

    // Cognito global sign out
    try {
      const command = new GlobalSignOutCommand({ AccessToken: token });
      await cognitoIdentityServiceProvider.send(command);
    } catch (error) {
      console.error("GlobalSignOutCommand Error:", error);
    }

    // Clear cookies
    res.setHeader("Set-Cookie", [
      cookie.serialize("auth_token", "", {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        path: "/",
        expires: new Date(0),
      }),
      cookie.serialize("refresh_token", "", {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        path: "/",
        expires: new Date(0),
      }),
    ]);

    return res.status(200).json({
      statusCode: 200,
      status: "success",
      message: "Logout successful",
    });

  } catch (error) {
    console.error("Logout Error:", error);
    res.status(500).json({
      statusCode: 500,
      status: "error",
      message: "Logout failed. Please try again.",
    });
  }
};


// forgot password

export const forgotDoctorPasswordSendOtp = async (req, res) => {
  const { email } = req.body;
  try {
    const doctor = await Doctorregistration.findOne({ email: email })
    if (!doctor) {
      return res.status(400).json({
        statusCode: 400,
        message: "No doctor details found"
      })
    }

    const command = new ForgotPasswordCommand({
      ClientId: clientId,
      Username: email,
      SecretHash: generateSecretHash(email, clientId, clientSecret)

    })

    const response = await cognitoIdentityServiceProvider.send(command)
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
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      error: error.message
    })
  }
}

export const doctorConfirmForgotPassword = async (req, res) => {
  const { otp, email, newPassword, confirmPassword } = req.body
  try {
    if (!otp || !email || !newPassword || !confirmPassword) {
      return res.status(400).json({
        statusCode: 400,
        message: "OTP, email and new password are required"
      })
    }

    if(newPassword.trim() !== confirmPassword.trim()) {
      return res.status(400).json({
        statusCode: 400,
        message: "New password and confirm password do not match"
      })
    }

    const doctor = await Doctorregistration.findOne({ email: email })
    if (!doctor) {
      return res.status(400).json({
        statusCode: 400,
        message: "No doctor details found"
      })
    }
    const doctorOldPassword = await bcrypt.compare(newPassword, doctor.password)
    if (doctorOldPassword) {
      return res.status(400).json({
        statusCode: 400,
        message: "New password cannot be same as old password"
      });
    }

    const validatePassword = (password) => {
      const passwordPattern = /^(?=(.*[A-Z]))(?=(.*[a-z]))(?=(.*\d))(?=(.*[!@#$%^&*()_+={}\[\]|\\:;,.<>?/-])).{8,15}$/;
      return passwordPattern.test(password);
    };

    if (!validatePassword(newPassword)) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message:
          "Password must be at least 8 characters long, contain an uppercase letter, a number, and a special character.",
      });
    }

    const params = {
      ClientId: clientId,
      SecretHash: generateSecretHash(email, clientId, clientSecret),
      Username: email,
      ConfirmationCode: otp,
      Password: newPassword
    }

    const command = new ConfirmForgotPasswordCommand(params)
    const cognitoResponse = await cognitoIdentityServiceProvider.send(command)
    const bcryptSaltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS);

    if (cognitoResponse) {
      // save new password
      const hashedPassword = await bcrypt.hash(newPassword, bcryptSaltRounds)
      doctor.password = hashedPassword
      await doctor.save()
      return res.status(201).json({
        statusCode: 201,
        message: "Password changed successfully"
      })
    }

    return res.status(400).json({
      statusCode: 400,
      message: error.message
    })

  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      error: error.message
    })
  }
}
import { AdminConfirmSignUpCommand, AdminCreateUserCommand, AdminGetUserCommand, AdminSetUserPasswordCommand, AdminUpdateUserAttributesCommand, ChangePasswordCommand, InitiateAuthCommand, RespondToAuthChallengeCommand, SignUpCommand } from "@aws-sdk/client-cognito-identity-provider";
import { studentClientId, studentClientSecret, studentCognitoIdentityServiceProvider, studentUserPoolId } from "../../../config/Cognito/student.js";
import crypto from 'crypto'
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import s3 from "../../../config/s3.js";

const generateSecretHash = (username, clientId, clientSecret) => {
  return crypto
    .createHmac("sha256", clientSecret)
    .update(username + clientId)
    .digest("base64");
};
const createUser = async (email, password, phone, name) => {
     const params = {
        ClientId: studentClientId,
        SecretHash: generateSecretHash(email, studentClientId, studentClientSecret),
        Username: email,
        Password: password,
        UserAttributes: [
            { Name: "email", Value: email },
            { Name: "phone_number", Value: `+91${phone}` },
            { Name: "name", Value: name },
        ]
    };

    const command = new SignUpCommand(params);
    return await studentCognitoIdentityServiceProvider.send(command);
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






export const signup = async (req, res) => {
    try {
        const { email, password, phone, name } = req.body;
        
        // Create user
        const signupResult = await createUser(email, password, phone, name);
        
         if (!signupResult.UserSub) {
            throw new Error("User creation failed");    
        }

        // Initiate phone verification
        const authResponse = await initiatePhoneVerification(email);
        
        return res.json({
            success: true,
            session: authResponse.Session,
            challengeName: authResponse.ChallengeName,
            message: "OTP sent to your phone"
        });
        
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};







const verifyPhoneOtp = async (email, otp, session) => {
    const params = {
        ClientId: studentClientId,
        ChallengeName: 'CUSTOM_CHALLENGE',
        Session: session,
        ChallengeResponses: {
            USERNAME: email,
            ANSWER: otp,
            SECRET_HASH: generateSecretHash(email, studentClientId, studentClientSecret)
        }
    };

    const command = new RespondToAuthChallengeCommand(params);
    return await studentCognitoIdentityServiceProvider.send(command);
};

// Enhanced verify OTP function with phone number verification
export const verifyOtp = async (req, res) => {
    try {
        const { email, otp, session } = req.body;

        try {
            const confirmParams = {
                UserPoolId: studentUserPoolId,
                Username: email
            };

            const confirmCommand = new AdminConfirmSignUpCommand(confirmParams);
            await studentCognitoIdentityServiceProvider.send(confirmCommand);
            console.log('User confirmed successfully');
        } catch (confirmError) {
            console.log('User already confirmed or confirmation not needed:', confirmError.name);
        }

        const verificationResult = await verifyPhoneOtp(email, otp, session);
        console.log("response", verificationResult)
        if (verificationResult.AuthenticationResult) {
            try {
                const updatePhoneParams = {
                    UserPoolId: studentUserPoolId,
                    Username: email,
                    UserAttributes: [
                        {
                            Name: 'phone_number_verified',
                            Value: 'true'
                        }
                    ]
                };

                const updateCommand = new AdminUpdateUserAttributesCommand(updatePhoneParams);
                await studentCognitoIdentityServiceProvider.send(updateCommand);
                console.log('Phone number verified successfully');

            } catch (updateError) {
                console.error('Error updating phone verification status:', updateError);
            }

            return res.json({
                success: true,
                message: "Phone number verified successfully and user confirmed",
                authResult: verificationResult.AuthenticationResult,
                tokens: {
                    accessToken: verificationResult.AuthenticationResult.AccessToken,
                    idToken: verificationResult.AuthenticationResult.IdToken,
                    refreshToken: verificationResult.AuthenticationResult.RefreshToken
                }
            });

        } else if (!verificationResult.AuthenticationResult) {
            console.log("came")
            return res.json({
                status: "error",
                reason: "Incorrect OTP. Please try again.",
                session: verificationResult?.Session
            });
        } else {
            return res.status(400).json({
                success: false,
                error: "Invalid OTP or OTP expired"
            });
        }

    } catch (error) {
        console.error('OTP Verification Error:', error);

        if (error.name === 'NotAuthorizedException') {
            return res.status(400).json({
                success: false,
                error: "Invalid OTP or OTP expired"
            });
        } else if (error.name === 'CodeMismatchException') {
            return res.status(400).json({
                success: false,
                error: "Incorrect OTP"
            });
        } else if (error.name === 'ExpiredCodeException') {
            return res.status(400).json({
                success: false,
                error: "OTP has expired"
            });
        } else if (error.name === 'UserNotConfirmedException') {
            return res.status(400).json({
                success: false,
                error: "User account not confirmed"
            });
        } else {
            return res.status(400).json({
                success: false,
                error: error.message
            });
        }
    }
};



export const resendOtp = async (req, res) => {
    try {
        const { email } = req.body;
        
        // Restart the phone verification flow to send new OTP
        const authResponse = await initiatePhoneVerification(email);
        
        return res.json({
            success: true,
            session: authResponse.Session,
            challengeName: authResponse.ChallengeName,
            message: "New OTP sent to your phone"
        });
        
    } catch (error) {
        console.error('Resend OTP Error:', error);
        
        // Handle specific error cases
        if (error.name === 'UserNotFoundException') {
            return res.status(400).json({ 
                success: false,
                error: "User not found. Please signup first." 
            });
        } else if (error.name === 'LimitExceededException') {
            return res.status(400).json({ 
                success: false,
                error: "Too many attempts. Please try again later." 
            });
        } else {
            return res.status(400).json({ 
                success: false,
                error: error.message 
            });
        }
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
            'CHALLENGE_NAME': 'FORGOT_PASSWORD' // This triggers forgot password in your Lambda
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
            'CHALLENGE_NAME': 'FORGOT_PASSWORD' // Keep passing this
        }
    };

    const command = new RespondToAuthChallengeCommand(params);
    return await studentCognitoIdentityServiceProvider.send(command);
};



const changeUserPassword = async (accessToken, oldPassword, newPassword) => {
    const params = {
        AccessToken: accessToken,
        PreviousPassword: oldPassword, // Not validated in forgot password flow
        ProposedPassword: newPassword
    };

    const command = new ChangePasswordCommand(params);
    return await studentCognitoIdentityServiceProvider.send(command);
};


export const initiateForgotPassword = async (req, res) => {
    try {
        const { email } = req.body;
        
        // Check if email is provided
        if (!email) {
            return res.status(400).json({
                success: false,
                error: "Email is required"
            });
        }

        // Initiate forgot password OTP
        const authResponse = await initiateForgotPasswordOTP(email);
        
        return res.json({
            success: true,
            session: authResponse.Session,
            challengeName: authResponse.ChallengeName,
            message: "Password reset OTP sent to your phone"
        });
        
    } catch (error) {
        console.error('Initiate Forgot Password Error:', error);
        
        if (error.name === 'UserNotFoundException') {
            return res.status(400).json({ 
                success: false,
                error: "User not found with this email" 
            });
        } else if (error.name === 'LimitExceededException') {
            return res.status(400).json({ 
                success: false,
                error: "Too many attempts. Please try again later." 
            });
        } else {
            return res.status(400).json({ 
                success: false,
                error: error.message 
            });
        }
    }
};


export const verifyForgotPasswordOTP = async (req, res) => {
    try {
        const { email, otp, session } = req.body;

        // Validate input
        if (!email || !otp || !session) {
            return res.status(400).json({
                success: false,
                error: "Email, OTP, and session are required"
            });
        }

        const verificationResult = await verifyForgotPasswordOtp(email, otp, session);
        console.log("Forgot password OTP verification response:", verificationResult);
        
        if (verificationResult.AuthenticationResult) {
            // OTP verified successfully, return access token for password change
            return res.json({
                success: true,
                message: "OTP verified successfully. You can now reset your password.",
                accessToken: verificationResult.AuthenticationResult.AccessToken,
                // Don't return all tokens, just access token needed for password change
                tokens: {
                    accessToken: verificationResult.AuthenticationResult.AccessToken
                }
            });

        } else if (verificationResult.ChallengeName) {
            // Wrong OTP, but can retry
            return res.json({
                success: false,
                canRetry: true,
                message: "Incorrect OTP. Please try again.",
                session: verificationResult.Session
            });
        } else {
            return res.status(400).json({
                success: false,
                error: "Invalid OTP or OTP expired"
            });
        }

    } catch (error) {
        console.error('Forgot Password OTP Verification Error:', error);

        if (error.name === 'NotAuthorizedException') {
            return res.status(400).json({
                success: false,
                error: "Too many failed attempts or invalid OTP"
            });
        } else if (error.name === 'CodeMismatchException') {
            return res.status(400).json({
                success: false,
                error: "Incorrect OTP"
            });
        } else if (error.name === 'ExpiredCodeException') {
            return res.status(400).json({
                success: false,
                error: "OTP has expired"
            });
        } else {
            return res.status(400).json({
                success: false,
                error: error.message
            });
        }
    }
};

export const resetPassword = async (req, res) => {
    try {
        const { accessToken, newPassword , oldPassword} = req.body;

        // Validate input
        if (!accessToken || !newPassword) {
            return res.status(400).json({
                success: false,
                error: "Access token and new password are required"
            });
        }

        // Change the password
        const response =  await changeUserPassword(accessToken,oldPassword, newPassword);
        console.log("response", response)
        return res.json({
            success: true,
            message: "Password reset successfully. You can now login with your new password."
        });
        
    } catch (error) {
        console.error('Reset Password Error:', error);
        
        if (error.name === 'InvalidParameterException') {
            return res.status(400).json({
                success: false,
                error: "Invalid password format. Password must meet requirements."
            });
        } else if (error.name === 'NotAuthorizedException') {
            return res.status(400).json({
                success: false,
                error: "Access token expired or invalid"
            });
        } else if (error.name === 'LimitExceededException') {
            return res.status(400).json({
                success: false,
                error: "Too many password reset attempts"
            });
        } else {
            return res.status(400).json({
                success: false,
                error: error.message
            });
        }
    }
};

export const resendForgotPasswordOTP = async (req, res) => {
    try {
        const { email } = req.body;
        
        if (!email) {
            return res.status(400).json({
                success: false,
                error: "Email is required"
            });
        }
        
        // Restart the forgot password flow to send new OTP
        const authResponse = await initiateForgotPasswordOTP(email);
        
        return res.json({
            success: true,
            session: authResponse.Session,
            challengeName: authResponse.ChallengeName,
            message: "New password reset OTP sent to your phone"
        });
        
    } catch (error) {
        console.error('Resend Forgot Password OTP Error:', error);
        
        if (error.name === 'UserNotFoundException') {
            return res.status(400).json({ 
                success: false,
                error: "User not found with this email" 
            });
        } else if (error.name === 'LimitExceededException') {
            return res.status(400).json({ 
                success: false,
                error: "Too many attempts. Please try again later." 
            });
        } else {
            return res.status(400).json({ 
                success: false,
                error: error.message 
            });
        }
    }
};

export const sampleLogin = async (req, res) => {
    const { email, password } = req.body;

    try {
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

      return res.status(200).json({
        data : response
      })
    } catch (error) {
        return res.status(500).json({
            error : error.message
        })
    }
    
}



export const loginWithMobile = async (req, res) => {
    const { phone, userName } = req.body

    try {
        const params = {
            AuthFlow: "CUSTOM_AUTH",
            ClientId: studentClientId,
            AuthParameters: {
                USERNAME: userName,
                SECRET_HASH: generateSecretHash(userName, studentClientId, studentClientSecret)
            }

        }

        const command = new InitiateAuthCommand(params)
        const response = await studentCognitoIdentityServiceProvider.send(command)
        return res.status(200).json({
            data: response
        })

    } catch (error) {
        console.log("Message")
        return res.status(500).json({
            message : error.message
        })
    }
}


export const verifyOTPLogin = async (req, res) => {
    const { session, username, otp } = req.body

    try {
        const params = {
            ClientId: studentClientId,
    Session: session,
    ChallengeName: "CUSTOM_CHALLENGE",
    ChallengeResponses: {
      USERNAME: username,
      ANSWER: otp,
      SECRET_HASH: generateSecretHash(username, studentClientId, studentClientSecret),
    },
        }

          const command = new RespondToAuthChallengeCommand(params);
  const response = await studentCognitoIdentityServiceProvider.send(command);

        
if (!response.AuthenticationResult) {
  return res.status(400).json({
    status: "error",
    reason: "Incorrect OTP. Please try again.",
    session: response?.Session
  });
}

    return res.status(200).json({
        data : response
    })

    } catch (error) {
        return res.status(500).json({
            message : error.message
        })
    }
}



export const signedUrl = async (req, res) => {
     try {
    const { key } = req.query; // S3 object key (e.g., "subjectquestionanswer/4da273da-...pdf")
    
    const command = new GetObjectCommand({
      Bucket: 'studysmartdocuments',
      Key: key,
    });

    const url = await getSignedUrl(s3, command, { expiresIn: 3600 }); // 1-hour expiry
    res.json({ url });
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate URL' });
  }
}
import crypto from "crypto";
import {
  SignUpCommand,
  ConfirmSignUpCommand,
  ResendConfirmationCodeCommand,
  InitiateAuthCommand,
  GlobalSignOutCommand,
  ForgotPasswordCommand,
  ConfirmForgotPasswordCommand,
  AdminDeleteUserCommand,
} from "@aws-sdk/client-cognito-identity-provider";
import { AdminGetUserCommand } from "@aws-sdk/client-cognito-identity-provider";
import Parent from "../../models/Parent/parentModel.js";
import Student from "../../models/student_models/studentModel.js";
import Roles from "../../models/roles_models/rolesModel.js";
import { v4 as uuidv4 } from "uuid";
import fetch from "node-fetch";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import axios from "axios";
import jwkToPem from "jwk-to-pem";
import {
  parentClientId,
  parentClientSecret,
  parentCognito_signing_url,
  parentCognitoIdentityServiceProvider,
} from "../../config/Cognito/parent.js";
import Subject from "../../models/subject_model.js";
import { subject_img } from "../../config/staticPaths.js";
import SubjectChapter from "../../models/syllabusuploadmodel.js";
import {
  subject_syllbus_pdf,
  question_answerFiles,
} from "../../config/staticPaths.js";
import TestResponse from "../../models/Test_Model/StudentTestResponse.js";
import QuestionCollection from "../../models/Test_Model/Test_Model.js";

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const generateAndUploadAvatar = async (name) => {
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");

  const avatarText =
    initials.length >= 2 ? initials : name.substring(0, 2).toUpperCase();

  const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    avatarText
  )}&background=random&size=128&bold=true&color=fff&length=${avatarText.length
    }`;

  const response = await fetch(avatarUrl);
  if (!response.ok) {
    throw new Error("Failed to fetch avatar.");
  }

  const buffer = await response.buffer();
  const fileName = `profile/${uuidv4()}.png`;

  await s3.send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: fileName,
      Body: buffer,
      ContentType: "image/png",
    })
  );

  return `https://${process.env.S3_BUCKET_NAME}.s3.amazonaws.com/${fileName}`;
};

const generateSecretHash = (username, clientId, clientSecret) =>
  crypto
    .createHmac("sha256", clientSecret)
    .update(username + clientId)
    .digest("base64");

export const registerParent = async (req, res) => {
  const { name, email, mobile, password } = req.body;

  const allowedDomains = [
    "gmail.com",
    "outlook.com",
    "yahoo.com",
    "aol.com",
    "zoho.com",
    "live.com",
    "edu.com",
    "gov.in",
    "ac.in",
    "*.ac.in",
  ];

  // Validate name
  if (!name || name.trim().length < 3 || name.trim().length > 30) {
    return res.status(400).json({
      status: "error",
      statusCode: 400,
      message: "Name must be between 3 and 30 characters.",
    });
  }

  if (!/^[A-Za-z\s]+$/.test(name.trim())) {
    return res.status(400).json({
      status: "error",
      statusCode: 400,
      message: "Name can only contain letters and spaces.",
    });
  }

  // Validate email
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({
      status: "error",
      statusCode: 400,
      message: "A valid email is required.",
    });
  }

  const emailDomain = email.split("@")[1].toLowerCase();
  const isValidDomain = allowedDomains.some((domain) => {
    if (domain === "*.ac.in") {
      return (
        emailDomain.endsWith(".ac.in") && emailDomain.split(".").length === 3
      );
    }
    return domain.toLowerCase() === emailDomain;
  });

  if (!isValidDomain) {
    return res.status(400).json({
      status: "error",
      statusCode: 400,
      message: `Email domain must be one of: ${allowedDomains.join(", ")}.`,
    });
  }

  // Validate password
  if (
    !password ||
    !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).{8,}$/.test(password)
  ) {
    return res.status(400).json({
      status: "error",
      statusCode: 400,
      message:
        "Password must contain at least one uppercase, one lowercase, one number, and one special character.",
    });
  }

  // Validate mobile
  if (!mobile || !/^\d{10}$/.test(mobile)) {
    return res.status(400).json({
      status: "error",
      statusCode: 400,
      message: "Mobile number must be a valid 10-digit number.",
    });
  }

  // Pre-transaction checks
  const [existingParent, matchedStudent, existingMobile, parentRole] =
    await Promise.all([
      Parent.findOne({ email }),
      Student.findOne({ parent_email: email }),
      Parent.findOne({ mobile }),
      Roles.findOne({ role_name: "Parent" }),
    ]);

  // Check if email is registered but not confirmed
  if (existingParent && !existingParent.confirmed) {
    return res.status(409).json({
      status: "error",
      statusCode: 409,
      message:
        "This email is already registered but not confirmed. Please confirm the OTP sent to your email to complete registration and log in.",
    });
  }

  // Check if email is already registered and confirmed
  if (existingParent && existingParent.confirmed) {
    return res.status(400).json({
      status: "error",
      statusCode: 400,
      message:
        "Email already registered as a parent. Please log in or use a different email.",
    });
  }

  if (!matchedStudent) {
    return res.status(400).json({
      status: "error",
      statusCode: 400,
      message:
        "No student found with this email. Parent registration is allowed only if email is associated with a student.",
    });
  }

  if (existingMobile) {
    return res.status(400).json({
      status: "error",
      statusCode: 400,
      message: "Mobile number already in use.",
    });
  }

  if (!parentRole) {
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Parent role not found in database.",
    });
  }

  // Check if email exists in Cognito
  try {
    await parentCognitoIdentityServiceProvider.send(
      new AdminGetUserCommand({
        UserPoolId: process.env.PARENT_COGNITO_USER_POOL_ID,
        Username: email,
      })
    );
    return res.status(400).json({
      status: "error",
      statusCode: 400,
      message:
        "This email is already registered in Cognito. Please confirm the OTP or log in.",
    });
  } catch (error) {
    if (error.name !== "UserNotFoundException") {
      console.error("Cognito email check error:", error);
      return res.status(500).json({
        status: "error",
        statusCode: 500,
        message: "Failed to verify email availability in Cognito.",
      });
    }
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const linkedStudents = await Student.find({
        parent_email: email,
      }).session(session);

      // const clientId = process.env.PARENT_COGNITO_CLIENT_ID;
      // const clientSecret = process.env.PARENT_COGNITO_CLIENT_SECRET;
      const secretHash = generateSecretHash(
        email,
        parentClientId,
        parentClientSecret
      );

      // Register user in Cognito
      const cognitoResponse = await parentCognitoIdentityServiceProvider.send(
        new SignUpCommand({
          ClientId: parentClientId,
          Username: email,
          Password: password,
          SecretHash: secretHash,
          UserAttributes: [
            { Name: "email", Value: email },
            { Name: "phone_number", Value: `+91${mobile}` },
            { Name: "name", Value: name },
          ],
        })
      );

      // Extract cognito_sub from Cognito response
      const cognitoSub = cognitoResponse.UserSub;

      // Create new parent document
      const newParent = new Parent({
        name,
        email,
        mobile,
        cognito_sub: cognitoSub, // Saved from cognitoResponse.UserSub
        role: parentRole._id,
        confirmed: false,
        lastOtpSentAt: Date.now(),
        linkedStudents: linkedStudents.map((student) => ({
          studentId: student._id,
          studentName: `${student.student_first_name}  ${student.student_last_name || ""
            }`,
          studentEmail: student.student_email,
          studentPhone: student.student_mobile_number,
        })),
      });

      await newParent.save({ session });

      // Update linked students with parent_id
      if (linkedStudents.length > 0) {
        await Student.updateMany(
          { _id: { $in: linkedStudents.map((s) => s._id) } },
          { $set: { parent_id: newParent._id } },
          { session }
        );
      }

      return res.status(201).json({
        status: "success",
        statusCode: 201,
        message:
          "OTP sent to your email. Use /confirm to verify and complete registration.",
        email,
        linkedStudentsCount: linkedStudents.length,
      });
    });
  } catch (error) {
    console.error("Registration error:", error);

    // Cleanup Cognito user on failure
    if (error.cognitoUser) {
      try {
        await deleteCognitoUser(error.cognitoUser);
      } catch (cleanupError) {
        console.error("Cognito cleanup error:", cleanupError);
      }
    }

    const statusCode = error.name === "ValidationError" ? 400 : 500;

    return res.status(statusCode).json({
      status: "error",
      statusCode,
      message: "Registration failed",
      error: error.message,
    });
  } finally {
    await session.endSession().catch((err) => {
      console.error("Session end error:", err);
    });
  }
};

export const confirmParent = async (req, res) => {
  try {
    const { email, code } = req.body;

    const secretHash = generateSecretHash(
      email,
      parentClientId,
      parentClientSecret
    );
    await parentCognitoIdentityServiceProvider.send(
      new ConfirmSignUpCommand({
        ClientId: parentClientId,
        Username: email,
        ConfirmationCode: code,
        SecretHash: secretHash,
      })
    );

    const parent = await Parent.findOne({ email });
    if (!parent) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Parent record not found.",
      });
    }

    if (parent.confirmed) {
      return res.status(201).json({
        status: "success",
        statusCode: 201,
        message: "Already confirmed.",
        parent: parent.toObject(),
      });
    }

    if (!parent.role) {
      const parentRole = await Roles.findOne({ role_name: "Parent" });
      if (!parentRole) {
        return res.status(500).json({
          status: "error",
          statusCode: 500,
          message: "Parent role not found.",
        });
      }
      parent.role = parentRole._id;
    }

    if (!parent.profileImage) {
      const avatarKey = await generateAndUploadAvatar(parent.name);
      parent.profileImage = avatarKey;
    }

    parent.confirmed = true;
    await parent.save();

    const sanitizedParent = {
      _id: parent._id,
      name: parent.name,
      email: parent.email,
      mobile: parent.mobile,
      role: parent.role,
      confirmed: parent.confirmed,
      profileImage: parent.profileImage,
      linkedStudents: parent.linkedStudents.map((student) => ({
        studentId: student.studentId,
        studentName: student.studentName,
        studentEmail: student.studentEmail,
        studentPhone: student.studentPhone,
      })),
    };

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Email confirmed, registration complete.",
      parent: sanitizedParent,
    });
  } catch (error) {
    return res.status(400).json({
      status: "error",
      statusCode: 400,
      message: "Confirmation failed.",
      error: error.message,
    });
  }
};

export const resendParentOTP = async (req, res) => {
  try {
    const { email } = req.body;
    const parent = await Parent.findOne({ email });

    if (!parent) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "No pending registration for this email.",
      });
    }

    if (parent.confirmed) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        mmessage: "Email is already confirmed.",
      });
    }

    const now = Date.now();
    const sinceLast = now - new Date(parent.lastOtpSentAt).getTime();
    if (sinceLast < 60_000) {
      const waitSecs = Math.ceil((60_000 - sinceLast) / 1000);
      return res.status(429).json({
        status: "error",
        statusCode: 429,
        message: `Please wait ${waitSecs}s before requesting a new OTP.`,
      });
    }

    const secretHash = generateSecretHash(
      email,
      parentClientId,
      parentClientSecret
    );
    await parentCognitoIdentityServiceProvider.send(
      new ResendConfirmationCodeCommand({
        ClientId: parentClientId,
        Username: email,
        SecretHash: secretHash,
      })
    );

    parent.lastOtpSentAt = now;
    await parent.save();

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "OTP resent to your email.",
    });
  } catch (error) {
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Could not resend OTP.",
      error: error.message,
    });
  }
};

export const forgotParentPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Email is required.",
      });
    }

    const parent = await Parent.findOne({ email });
    if (!parent) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "No user found with this email.",
      });
    }

    const secretHash = generateSecretHash(
      email,
      parentClientId,
      parentClientSecret
    );
    await parentCognitoIdentityServiceProvider.send(
      new ForgotPasswordCommand({
        ClientId: parentClientId,
        Username: email,
        SecretHash: secretHash,
      })
    );

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Password reset code sent to your email.",
    });
  } catch (error) {
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Error initiating password reset.",
      error: error.message,
    });
  }
};

export const resetParentPassword = async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;

    const pwdRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).{8,}$/;
    if (!newPassword || !pwdRegex.test(newPassword)) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message:
          "Password must be at least 8 characters and include uppercase, lowercase, number & special character.",
      });
    }

    const secretHash = generateSecretHash(
      email,
      parentClientId,
      parentClientSecret
    );
    await parentCognitoIdentityServiceProvider.send(
      new ConfirmForgotPasswordCommand({
        ClientId: parentClientId,
        Username: email,
        ConfirmationCode: code,
        Password: newPassword,
        SecretHash: secretHash,
      })
    );

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Password has been successfully reset.",
    });
  } catch (error) {
    return res.status(400).json({
      status: "error",
      statusCode: 400,
      message: "Password reset failed.",
      error: error.message,
    });
  }
};

export const loginParent = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Email and password are required.",
      });
    }

    const secretHash = generateSecretHash(
      email,
      parentClientId,
      parentClientSecret
    );

    const authCommand = new InitiateAuthCommand({
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: parentClientId,
      AuthParameters: {
        USERNAME: email,
        PASSWORD: password,
        SECRET_HASH: secretHash,
      },
    });

    const response = await parentCognitoIdentityServiceProvider.send(
      authCommand
    );

    const { IdToken, AccessToken, RefreshToken } =
      response.AuthenticationResult;

    const parent = await Parent.findOne({ email }).populate(
      "linkedStudents.studentId"
    );

    if (!parent) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Parent record not found in database.",
      });
    }

    const studentDetails = parent.linkedStudents.map((student) => ({
      ...student.studentId?._doc,
      isCurrent: student.selected || false,
    }));

    res.cookie("auth_token", AccessToken, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      maxAge: 12 * 60 * 60 * 1000,
      path: "/",
    });

    res.cookie("refreshToken", RefreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      maxAge: 12 * 60 * 60 * 1000,
      path: "/",
    });

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Login successful.",
      parent: {
        parentId: parent._id,
        parentName: parent.name,
        role_id: parent.role,
        email: parent.email,
        mobile: parent.mobile,
        profileImage: parent.profileImage,
        confirmed: parent.confirmed,
        students: studentDetails,
      },
      tokens: {
        idToken: IdToken,
        accessToken: AccessToken,
        refreshToken: RefreshToken,
      },
    });
  } catch (error) {
    const message =
      error.name === "NotAuthorizedException"
        ? "Invalid credentials."
        : error.name === "UserNotConfirmedException"
          ? "Please confirm your email before logging in."
          : "Login failed.";

    return res.status(401).json({
      status: "error",
      statusCode: 401,
      message,
      error: error.message,
    });
  }
};

export const logoutParent = async (req, res) => {
  try {
    const token =
      req.cookies.auth_token || req.headers.authorization?.split(" ")[1];

    if (!token) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Token is required to log out.",
      });
    }

    const decoded = jwt.decode(token, { complete: true });
    if (!decoded || !decoded.header || !decoded.header.kid) {
      return res.status(401).json({ message: "Invalid token format" });
    }

    const response = await axios.get(
      `${parentCognito_signing_url}/.well-known/jwks.json`
    );
    const keys = response.data.keys;
    const key = keys.find((k) => k.kid === decoded.header.kid);

    if (!key) {
      return res.status(401).json({ message: "Invalid token signature" });
    }

    const pem = jwkToPem(key);
    const verified = jwt.verify(token, pem, { algorithms: ["RS256"] });

    // Perform global sign-out
    try {
      const command = new GlobalSignOutCommand({ AccessToken: token });
      await parentCognitoIdentityServiceProvider.send(command);
    } catch (error) { }

    // Clear cookies
    res.clearCookie("auth_token", {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      path: "/",
    });

    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      path: "/",
    });

    return res.status(201).json({
      statusCode: 201,
      status: "success",
      message: "Logout successful",
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      status: "error",
      message: error.message,
    });
  }
};

export const getCurrentParentStatus = async (req, res) => {
  const token =
    req.cookies.auth_token || req.headers.authorization?.split(" ")[1];
  const sub = req.user.sub;

  if (!token) {
    return res.status(404).json({
      statusCode: 404,
      forceLogout: true,
      message: "Access denied. No token provided.",
    });
  }

  try {
    const parent = await Parent.findOne({ cognito_sub: sub }).populate(
      "linkedStudents.studentId"
    );

    if (!parent) {
      return res.status(404).json({
        statusCode: 404,
        message: "Parent not found",
      });
    }

    const studentDetails = parent.linkedStudents.map((student) => ({
      ...student.studentId?._doc,
      isCurrent: student.selected || false,
    }));

    return res.status(201).json({
      statusCode: 201,
      message: "Access token fetched successfully",
      parent: {
        parentId: parent._id,
        parentName: parent.name,
        role_id: parent.role,
        email: parent.email,
        mobile: parent.mobile,
        profileImage: parent.profileImage,
        confirmed: parent.confirmed,
        students: studentDetails,
      },
    });
  } catch (error) {
    console.error("Error fetching parent status:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Server error",
    });
  }
};

export const selectedStudent = async (req, res) => {
  const { studentId } = req.body;

  if (!studentId) {
    return res.status(400).json({
      statusCode: 400,
      message: "Student Id is required",
    });
  }

  try {
    // 🔍 Find the parent that has this student
    const parent = await Parent.findOne({
      "linkedStudents.studentId": studentId,
    });

    if (!parent) {
      return res.status(404).json({
        statusCode: 404,
        message: "No parent attached with this student",
      });
    }

    console.log(parent.linkedStudents);
    parent.linkedStudents.forEach((linkedStudent) => {
      linkedStudent.selected = linkedStudent.studentId.toString() === studentId;
    });

    await parent.save();

    const selectedStudent = parent.linkedStudents.find(
      (ls) => ls.selected === true
    );

    return res.status(200).json({
      statusCode: 201,
      message: "Student selected successfully",
      selectedStudent,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
      error: error.message,
    });
  }
};

export const getSubjects = async (req, res) => {
  try {
    const { student_id } = req.body;

    if (!student_id) {
      return res.status(400).json({
        message: "student_id is required.",
        status: "error",
        statusCode: 400,
      });
    }

    const student = await Student.findById(student_id);

    if (!student) {
      return res.status(404).json({
        message: "Student not found.",
        status: "error",
        statusCode: 404,
      });
    }

    const boardId = student.student_board_id;
    const gradeId = student.student_grade_id;

    if (!boardId || !gradeId) {
      return res.status(400).json({
        message: "Student must have boardId and gradeId.",
        status: "error",
        statusCode: 400,
      });
    }

    const filter = {
      studentBoarded: boardId,
      studentGrade: gradeId,
      status: 1,
    };

    const subjects = await Subject.find(filter)
      .populate("studentBoarded", "board_name description")
      .populate("studentGrade", "grade_name description");

    if (!subjects || subjects.length === 0) {
      return res.status(404).json({
        message: "No subjects found for the given board and grade.",
        status: "error",
        statusCode: 404,
      });
    }

    const subjectOrder = [
      "தமிழ்",
      "Tamil",
      "English",
      "Maths",
      "Mathematics",
      "Hindi",
      "Science",
      "Biology",
      "Physics",
      "Chemistry",
      "Social Science",
      "History",
      "Geography",
      "Civics",
      "Computer Science",
      "Basic Computer Skills",
      "Bhoti Language",
      "Bodh Darshan",
      "Core English",
    ];

    const knownSubjects = [];
    const unknownSubjects = [];

    subjects.forEach((subject) => {
      if (subjectOrder.includes(subject.title)) {
        knownSubjects.push(subject);
      } else {
        unknownSubjects.push(subject);
      }
    });

    const sortedKnownSubjects = knownSubjects.sort(
      (a, b) => subjectOrder.indexOf(a.title) - subjectOrder.indexOf(b.title)
    );

    const finalSubjects = [...sortedKnownSubjects, ...unknownSubjects];

    const subjectsWithFileNames = finalSubjects.map((subject) => {
      const subjectObj = subject.toObject();
      return {
        ...subjectObj,
        fileUploadImg: subject.fileUploadImg
          ? `${subject_img.path}${subject.fileUploadImg}`
          : null,
        titleOriginal: subjectObj.title,
      };
    });

    return res.status(201).json({
      data: subjectsWithFileNames,
      message: "Subjects fetched successfully.",
      status: "success",
      statusCode: 201,
    });
  } catch (error) {
    return res.status(500).json({
      error: error.message,
      message: "Error fetching subjects.",
      status: "error",
      statusCode: 500,
    });
  }
};

export const getFilteredSubjectChapters = async (req, res) => {
  try {
    const { subjectId, studentId } = req.body;

    if (!studentId || !subjectId) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "subjectId and studentId are required.",
      });
    }

    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Student not found",
      });
    }

    const boardId = student.student_board_id;
    const gradeId = student.student_grade_id;

    const subject = await Subject.findById(subjectId).select("title").lean();
    const subjectNameOriginal = subject?.title || "Unknown";
    const subjectNameTranslated = subjectNameOriginal;

    const chapters = await SubjectChapter.find({
      board: boardId,
      grade: gradeId,
      subjectName: subjectId,
    })
      .populate({
        path: "subjectName",
        model: "Subject",
        select: "title",
      })
      .sort({ chapterNumber: 1 })
      .lean();

    if (!chapters || chapters.length === 0) {
      return res.status(404).json({
        status: "fail",
        statusCode: 404,
        message: "No chapters found for the provided filters.",
      });
    }

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const updatedChapters = chapters.map((chapter) => ({
      ...chapter,
      subjectName: subjectNameTranslated,
      subjectNameOriginal,
      testId: chapter.test || null,
      chapterNameOriginal: chapter.chapterName,
      subtitles: chapter.subtitles.map((sub) => ({
        sub_title: sub.sub_title,
        sub_heading: sub.sub_heading,
        sub_headingOriginal: sub.sub_heading,
        fileUrl: `${subject_syllbus_pdf.path}${sub.file}`,
        videoLink: sub.videoLink || null,
      })),
      question_answerFiles: chapter.question_answerFiles,
    }));

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Chapters retrieved successfully.",
      subjectName: subjectNameTranslated,
      subjectNameOriginal,
      data: updatedChapters,
      // remainingAttempts: isAttemptAvailable.attempts,
    });
  } catch (error) {
    return res.status(500).json({
      status: "fail",
      statusCode: 500,
      message: error.message,
    });
  }
};



export const get_student_test_response = async (req, res) => {
  let { studentId, page, limit, search } = req.body

  try {
    const cognito_sub = req.user?.sub;
    if (!cognito_sub) {
      return res.status(401).json({
        statusCode: 401,
        forceLogout: true,
        message: "cognito_sub not found",
      });
    }

    if (!studentId) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "studentId is required.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(studentId)) {
  return res.status(400).json({
    status: "error",
    statusCode: 400,
    message: "Invalid studentId format.",
  });
}



    limit = parseInt(limit) || 10;
    page = parseInt(page) || 1;
  
    const student = await Student.findById(studentId)
      .populate("student_grade_name")
      .populate("role_id", "role_name");

    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Student not found",
      });
    }

    const query = { studentId: student._id };

    if (search && search.trim() !== "") {
      const [matchingSubjects, matchingChapters] = await Promise.all([
        Subject.find({ title: { $regex: search, $options: "i" } }).select("_id"),
        SubjectChapter.find({ chapterName: { $regex: search, $options: "i" } }).select("_id"),
      ]);

      const chapterIds = matchingChapters?.map((ch) => ch._id);
      const subjectIds = matchingSubjects?.map((sub) => sub._id);

      query.$or = [];
      if (chapterIds?.length > 0) {
        query.$or.push({ chapterId: { $in: chapterIds } });
      }
      if (subjectIds?.length > 0) {
        query.$or.push({ subjectId: { $in: subjectIds } });
      }

      if (query.$or && query.$or.length === 0) {
        return res.status(201).json({
          statusCode: 201,
          success: true,
          message: "No matching test responses found",
          data: [],
          total: 0,
          page,
          limit,
          totalPages: 0,
          studentDetails: {
            name: student.student_name, // Changed from student.name to student.student_name
            grade: student.student_grade_name?.grade_name,
            role: student.role_id?.role_name,
          },
        });
      }
    }

    const totalResponses = await TestResponse.countDocuments(query);

    const testResponses = await TestResponse.find(query)
      .skip((page - 1) * limit)
      .limit(limit)
      .sort({ submissionTime: -1 })
      .lean();

    if (!testResponses.length) {
      return res.status(201).json({
        statusCode: 201,
        success: true,
        message: "No test responses found",
        data: [],
        total: 0,
        page,
        limit,
        totalPages: 0,
        studentDetails: {
          name: student.student_name,
          grade: student.student_grade_name?.grade_name,
          role: student.role_id?.role_name,
        },
      });
    }

    // Rest of your existing code for processing responses...
    const subjectIds = [...new Set(testResponses.map((test) => test.subjectId))];
    const chapterIds = [
      ...new Set(testResponses.flatMap((test) => (test.chapterId ? [test.chapterId] : []))),
    ];

    const [subjects, chapters] = await Promise.all([
      Subject.find({ _id: { $in: subjectIds } }).lean(),
      SubjectChapter.find(
        { _id: { $in: chapterIds } },
        { _id: 1, chapterNumber: 1, chapterName: 1 }
      ).lean(),
    ]);

    const subjectsWithFullPaths = subjects.map((subject) => ({
      ...subject,
      fileUploadImg: subject.fileUploadImg
        ? `${subject_img.path}${subject.fileUploadImg}`
        : null,
    }));

    const subjectMap = new Map(
      subjectsWithFullPaths.map((sub) => [sub._id.toString(), sub])
    );
    const chapterMap = new Map(
      chapters.map((chap) => [chap._id.toString(), chap])
    );

    const allQuestionIds = testResponses.flatMap((test) =>
      test.results.map((result) => result.questionId)
    );

    const questionDocs = await QuestionCollection.aggregate([
      { $unwind: "$questions" },
      { $match: { "questions._id": { $in: allQuestionIds } } },
      {
        $project: {
          _id: 0,
          questionId: "$questions._id",
          question: "$questions.question",
          correctAnswer: "$questions.correctAnswer",
          mark: "$questions.mark",
        },
      },
    ]);

    const questionsMap = new Map(
      questionDocs.map((q) => [q.questionId.toString(), q])
    );

    const enrichedResponses = testResponses.map((test) => {
      const enrichedResults = test.results.map((result) => {
        const questionInfo = questionsMap.get(result.questionId.toString());
        return {
          ...result,
          question: questionInfo?.question,
          correctAnswer: questionInfo?.correctAnswer,
          mark: questionInfo?.mark,
        };
      });

      const subjectIdStr = test.subjectId?.toString();
      const subjectData = subjectMap.get(subjectIdStr);
      const chapterIdStr = test.chapterId?.toString();
      const chapterData = chapterMap.get(chapterIdStr)

      return {
        ...test,
        subjectId: subjectData
          ? {
            _id: subjectData._id || null,
            title: subjectData.title || null,
            fileUploadImg: subjectData.fileUploadImg || null,
          }
          : {
            _id: test.subjectId ? test.subjectId._id || null : null,
            title: test.subjectId ? test.subjectId.title || null : null,
          },
        chapterId: chapterData
          ? {
            _id: chapterData._id || null,
            chapterName: chapterData.chapterName || null,
            // fileUploadImg: chapterData.fileUploadImg,
          }
          : {
            _id: test.chapterId ? test.chapterId._id || null : null,
            chapterName: test.chapterId ? test.chapterId.chapterName || null : null,
          },
        results: enrichedResults,
      };
    });

    const totalPages = Math.ceil(totalResponses / limit)

    return res.status(201).json({
      statusCode: 201,
      success: true,
      message: "Test responses retrieved successfully",
      data: enrichedResponses,
      total: totalResponses,
      totalPages,
      page,
      limit,
      studentDetails: {
        name: student.student_name,
        grade: student.student_grade_name?.grade_name,
        role: student.role_id?.role_name,
      },
    });
  } catch (error) {
    console.error("Error in getStudentResponse:", error);
    return res.status(500).json({
      statusCode: 500,
      success: false,
      message: "Internal server error",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
}

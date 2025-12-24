import mongoose from "mongoose";
import rolesModel from "../../../models/roles_models/rolesModel.js";
import crypto from "crypto"
import bcrypt from "bcryptjs"
import { AdminCreateUserCommand, AdminDeleteUserCommand } from "@aws-sdk/client-cognito-identity-provider";
import { superTeacherCognitoIdentityServiceProvider, superTeacherUserPoolId } from "../../../config/Cognito/coordinator.js";
import s3 from "../../../config/s3.js";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import CoordinatorModel from "../../../models/super_admin_models/sharedModels/coordinatorModel.js";
import { v4 as uuidv4 } from "uuid";
import TeacherRegister from "../../../models/super_admin_models/sharedModels/teacherModel.js";

function generateTempPassword() {
  const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const lowercase = "abcdefghijklmnopqrstuvwxyz";
  const numbers = "0123456789";
  const special = "!@#$%^&*()_+[]{}|<>?";

  // Ensure at least one of each
  let password =
    uppercase[Math.floor(Math.random() * uppercase.length)] +
    lowercase[Math.floor(Math.random() * lowercase.length)] +
    numbers[Math.floor(Math.random() * numbers.length)] +
    special[Math.floor(Math.random() * special.length)];

  // Fill remaining characters randomly
  const allChars = uppercase + lowercase + numbers + special;
  for (let i = password.length; i < 8; i++) {
    password += allChars[Math.floor(Math.random() * allChars.length)];
  }

  // Shuffle to avoid predictable order
  return password
    .split("")
    .sort(() => 0.5 - Math.random())
    .join("");
}



const generateAndUploadAvatar = async (name, session) => {
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");

  const avatarText = initials.length >= 2 ? initials : name.substring(0, 2).toUpperCase();

  const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    avatarText
  )}&background=random&size=128&bold=true&color=fff&length=${avatarText.length}`;

  const response = await fetch(avatarUrl);
  if (!response.ok) {
    throw new Error("Failed to fetch avatar.");
  }

  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const fileName = `${uuidv4()}.png`;

  await s3.send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: `coordinatorProfile/${fileName}`,
      Body: buffer,
      ContentType: "image/png",
    })
  );


  // const s3Url = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${fileName}`;
  return fileName;
};



const deleteSuperTeacher = async (username) => {
  const adminParams = {
    UserPoolId: superTeacherUserPoolId,
    Username: username
  };

  const command = new AdminDeleteUserCommand(adminParams);
  return await superTeacherCognitoIdentityServiceProvider.send(command);
};




export const registerCoordinator = async (req, res) => {
  const session = await mongoose.startSession()
  session.startTransaction()

  let cognito_sub = null;
  let teacher_email = null;

  try {
    if (!req.body || typeof req.body !== "object") {
      await session.abortTransaction()
      session.endSession()
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Invalid request body",
      });
    }

    const {
      teacher_name,
      gender,
      teacher_mobile,
      email,
      boardId,
      address
    } = req.body

    teacher_email = email

    if (!teacher_email) {
      await session.abortTransaction()
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Teacher email is required",
      });
    }

    if (!teacher_name) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Teacher name is required",
      });
    }

    if (!boardId || !mongoose.Types.ObjectId.isValid(boardId)) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Send valid board Id",
      });
    }


    const teacherRole = await rolesModel.findOne({ role_name: "Academic Coordinator" }).session(session);



    if (!teacherRole) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Academic Coordinator role not found in the system.",
      });
    }





    const existingTeacher = await CoordinatorModel.findOne({ teacher_email }).session(session);
    if (existingTeacher) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "TeachAcademic coordinator already exists with this email",
      });
    }

    const existingNormalTeacher = await TeacherRegister.findOne({ teacher_email }).session(session);
    if (existingNormalTeacher) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Teacher already exists with this email",
      });
    }


    // Generate temporary password
    const temporaryPassword = generateTempPassword();
    console.log("temp password", temporaryPassword)
    const bcryptSaltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS) || 10;
    const hashedPassword = temporaryPassword
      ? await bcrypt.hash(temporaryPassword, bcryptSaltRounds)
      : null;


    // Prepare the create user command for Cognito
    const createUserCommand = new AdminCreateUserCommand({
      UserPoolId: superTeacherUserPoolId,
      Username: teacher_email,
      TemporaryPassword: temporaryPassword,
      UserAttributes: [
        { Name: "email", Value: teacher_email },
        { Name: "email_verified", Value: "true" },
        { Name: "name", Value: teacher_name },
      ],
      DesiredDeliveryMediums: ["EMAIL"],
    });


    const data = await superTeacherCognitoIdentityServiceProvider.send(createUserCommand);

    const subAttr = data.User.Attributes.find((attr) => attr.Name === "sub");
    cognito_sub = subAttr ? subAttr.Value : null;
    if (!cognito_sub) {
      throw new Error("Failed to retrieve Cognito sub attribute");
    }

    // Generate and upload avatar
    const profileImage = await generateAndUploadAvatar(teacher_name, session);

    const superTeacher = new CoordinatorModel({
      cognito_sub,
      teacher_name,
      gender,
      teacher_mobile,
      teacher_email,
      role: teacherRole._id,
      tempPassword: hashedPassword,
      profileImage,
      board : boardId,
      address
    })

    await superTeacher.save({ session })

    await session.commitTransaction();
    session.endSession()

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Academic coordinator registered successfully. Temporary password sent via email.",
      teacher: {
        _id: superTeacher?._id,
        teacher_name: superTeacher?.teacher_name,
        teacher_email: superTeacher?.teacher_email,
        profileImage: superTeacher?.profileImage,
      }
    })




  } catch (error) {
    await session.abortTransaction()
    session.endSession()

    if (cognito_sub && teacher_email) {
      try {
        await deleteSuperTeacher(teacher_email)
      } catch (cognitoDeleteError) {
        console.error("Error deleting Cognito user during rollback:", cognitoDeleteError)
      }
    }

    if (error.name === "UsernameExistsException") {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Email already exists in Cognito",
        error: "Failed to register teacher",
      });
    }
    if (error.code === 11000) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "A teacher with this email or mobile number already exists",
      });
    }
    console.log("error", error)
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error during registration",
      error: error.message,
    });
  }
}


export const getAllAC = async (req, res) => {
  try {
    const { page = 1, limit = 10, search = "" } = req.query;


    const searchFilter = {
      $or: [
        { teacher_name: { $regex: search, $options: "i" } },
        { gender: { $regex: search, $options: "i" } },
        { teacher_mobile: { $regex: search, $options: "i" } },
        { address: { $regex: search, $options: "i" } },
        { teacher_email: { $regex: search, $options: "i" } },
        { "board.board_name": { $regex: search, $options: "i" } }
      ]
    };

    const skip = (page - 1) * limit;


    const pipeline = [
      {
        $lookup: {
          from: "student_boards",
          localField: "board",
          foreignField: "_id",
          as: "board",
          pipeline: [{
            $project: {
              _id: 1,
              board_name: 1
            }
          }
          ]
        },
      },
      { $unwind: { path: "$board", preserveNullAndEmptyArrays: true } }, // This prevents filtering out docs with no board match
      {
        $match: search ? searchFilter : {}
      },
      {
        $project: {
          password: 0,
          tempPassword: 0,
          __v: 0
        }
      },
      {
        $skip: skip
      },
      {
        $limit: Number(limit)
      }
    ];

    const ac = await CoordinatorModel.aggregate(pipeline);


    if (!ac.length) {
      return res.status(400).json({
        statusCode: 400,
        message: "No Academic Coordinator Found",
        data: []
      })
    }
    const totalPipeline = [
      {
        $lookup: {
          from: "student_boards",
          localField: "board",
          foreignField: "_id",
          as: "board",
        }
      },
      { $unwind: "$board" },
      { $match: search ? searchFilter : {} },

      { $count: "total" }
    ]

    const totalResult = await CoordinatorModel.aggregate(totalPipeline);
    const total = totalResult[0]?.total || 0;


    return res.status(201).json({
      statusCode: 201,
      message: "Academic Coordinator details fetched successfully",
      data: ac,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.log(error.message)
    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
      error: process.env.NODE_ENV === "development" ? error.message : ""
    })
  }

}
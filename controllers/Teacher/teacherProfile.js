import TeacherRegister from "../../models/TeacherModel/teacherRegisterModel.js";
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { v4 as uuidv4 } from 'uuid';



// Get Teacher Profile
export const getTeacherProfile = async (req, res) => {
  try {
   
    const cognitoSub = req.userId;

    if (!cognitoSub || typeof cognitoSub !== "string") {
      return res.status(400).json({
        success: false,
        msg: "Invalid user ID",
        status: 400,
        debug: { cognitoSub }
      });
    }

 
    const teacher = await TeacherRegister.findOne({ cognito_sub: cognitoSub, status: { $ne: 3 } })
      .populate({
        path: "role",
        select: "name",
        model: "Roles"
      })
      .select("teacher_name gender dateOfBirth dateOfJoining department designation address teacher_mobile teacher_email role status profileImage");


    if (!teacher) {
   
      return res.status(404).json({
        success: false,
        msg: "Teacher not found or is soft-deleted",
        status: 404
      });
    }

    const formattedTeacher = {
      _id: teacher._id,
      teacher_name: teacher.teacher_name,
      gender: teacher.gender || null,
      dateOfBirth: teacher.dateOfBirth ? teacher.dateOfBirth.toISOString().split("T")[0] : null,
      dateOfJoining: teacher.dateOfJoining ? teacher.dateOfJoining.toISOString().split("T")[0] : null,
      department: teacher.department,
      designation: teacher.designation,
      address: teacher.address,
      teacher_mobile: teacher.teacher_mobile,
      teacher_email: teacher.teacher_email,
      status: teacher.status,
      profileImage: teacher.profileImage || null
    };

    res.status(201).json({
      success: true,
      msg: "Teacher profile fetched successfully",
      status: 201,
      data: formattedTeacher
    });
  } catch (error) {

    res.status(500).json({
      success: false,
      msg: "Error fetching teacher profile",
      status: 500,
      error: error.message
    });
  }
};

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

export const TeacherProfileImage = async (req, res) => {
  try {

    const cognitoSub = req.userId;
    if (!cognitoSub || typeof cognitoSub !== 'string') {
      return res.status(400).json({
        success: false,
        msg: 'Invalid user ID',
        status: 400,
        debug: { cognitoSub },
      });
    }

  
    if (!req.file) {
      return res.status(400).json({
        success: false,
        msg: 'No file uploaded',
        status: 400,
        debug: { body: req.body, file: req.file },
      });
    }


    const teacher = await TeacherRegister.findOne({ cognito_sub: cognitoSub, status: { $ne: 3 } })
      .populate({
        path: 'role',
        select: 'name',
        model: 'Roles',
      })
      .select('teacher_name gender dateOfBirth dateOfJoining department designation address teacher_mobile teacher_email role status profileImage');

    if (!teacher) {
      return res.status(404).json({
        success: false,
        msg: 'Teacher not found or is soft-deleted',
        status: 404,
      });
    }

  
    const buffer = req.file.buffer;
    const fileName = `profile/${uuidv4()}.png`;

    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME,
        Key: fileName,
        Body: buffer,
        ContentType: 'image/png',
      })
    );

    // Generate S3 URL
    const s3Url = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${fileName}`;

  
    teacher.profileImage = s3Url;
    await teacher.save();

  
    res.status(201).json({
      success: true,
      msg: 'Profile image updated successfully',
      status: 201,
      data: {
        profileImage: s3Url,
        teacher_name: teacher.teacher_name,
        teacher_email: teacher.teacher_email,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      msg: 'Server error while updating profile image',
      status: 500,
      debug: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};
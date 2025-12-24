import Student from "../models/student_models/studentModel.js";
import { v4 as uuidv4 } from "uuid";
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import path from "path";
import { profile } from "../config/staticPaths.js";

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

// Upload Profile Image
export const uploadStudentProfileImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "No file uploaded",
      });
    }

    const uniqueFilename = `${uuidv4()}${path.extname(req.file.originalname)}`;
    const params = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: `profile/${uniqueFilename}`,
      Body: req.file.buffer,
      ContentType: req.file.mimetype,
    };

    await s3.send(new PutObjectCommand(params));

    const student = await Student.findByIdAndUpdate(
      req.params.id,
      { student_profile_img: uniqueFilename },
      { new: true }
    );

    if (!student) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        message: "Student not found",
      });
    }

    res.status(201).json({
      success: true,
      statusCode: 201,
      message: "Profile image uploaded successfully",
      data: student,
    });
  } catch (error) {
    console.error("Error uploading profile image:", error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      message: error.message,
    });
  }
};



// Get Profile Image
export const getStudentProfileImage = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);

    if (!student) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        message: "Student not found",
      });
    }

    res.status(201).json({
      success: true,
      statusCode: 201,
      message: "Profile image retrieved successfully",
      data: student.student_profile_img,
    });
  } catch (error) {
    console.error("Error retrieving profile image:", error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      message: error.message,
    });
  }
};

// Update Profile Image

export const updateStudentProfileImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "No file uploaded",
      });
    }

    const student = await Student.findById(req.params.id).select("-password -passcode");

    if (!student) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        message: "Student not found",
      });
    }

    // Ensure required fields are present before updating
    if (!student.student_last_name) {
      student.student_last_name = "Unknown"; // Assign a default value if missing
      try {
        await student.save(); // Save the student with the new field
      } catch (saveError) {
        return res.status(400).json({
          success: false,
          statusCode: 400,
          message: "Failed to save student last name: " + saveError.message,
        });
      }
    }

    // If the student has an existing profile image, delete it from S3
    if (student.student_profile_img) {
      const deleteParams = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `profile/${student.student_profile_img}`,
      };
      await s3.send(new DeleteObjectCommand(deleteParams));
    }

    // Generate a unique filename and upload the new image to S3
    const uniqueFilename = `${uuidv4()}${path.extname(req.file.originalname)}`;
    const uploadParams = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: `profile/${uniqueFilename}`,
      Body: req.file.buffer,
      ContentType: req.file.mimetype,
    };
    await s3.send(new PutObjectCommand(uploadParams));

    // Update only the profile image field in the database
    await student.updateOne({ student_profile_img: uniqueFilename });

    const profilePicUrl = `${process.env.PROFILE_IMAGE_BASE_URL}/${uniqueFilename}`;

    // Respond with success
    res.status(201).json({
      success: true,
      statusCode: 201,
      message: "Profile image updated successfully",
      data: { ...student.toObject(), profile_pic_url: profilePicUrl },
    });
  } catch (error) {
    console.error("Error updating profile image:", error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      message: error.message,
    });
  }
};



// Delete Profile Image
export const deleteStudentProfileImage = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);

    if (!student) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        message: "Student not found",
      });
    }

    if (student.student_profile_img) {
      const deleteParams = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `profile/${student.student_profile_img}`,
      };
      await s3.send(new DeleteObjectCommand(deleteParams));
    }

    student.student_profile_img = null;
    await student.save();

    res.status(201).json({
      success: true,
      statusCode: 201,
      message: "Profile image deleted successfully",
      data: student,
    });
  } catch (error) {
    console.error("Error deleting profile image:", error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      message: error.message,
    });
  }
};

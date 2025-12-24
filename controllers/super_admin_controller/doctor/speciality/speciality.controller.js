import Speciality from "../../../../models/super_admin_models/doctor/speciality.model.js";
import moment from 'moment';
import mongoose from "mongoose"; 
import { v4 as uuidv4 } from "uuid";

import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import path from "path";
import { log } from "console";


const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});


// POST METHOD FOR CREATING SPECIALITY

export const createSpeciality = async (req, res) => {
  try {
    const { 
      name
    } = req.body;

    const speciality_icon = req.files?.speciality_icon || []; // Array of images

    // Validation Checks
    if (!name) return res.status(400).json({ message: "name is required" });
    
    // Create new Speciality
    const newSpeciality = new Speciality({ 
      name
    });

    const savedSpeciality = await newSpeciality.save();
    if (!savedSpeciality) return res.status(400).json({ message: "Error in Speciality" });

    const s3 = new S3Client({ region: process.env.AWS_REGION });
    let specialityPicUrls = [];

    // Upload multiple Category Images if provided
    for (const image of speciality_icon) {
      const uniqueFilename = `${uuidv4()}${path.extname(image.originalname)}`;
      const uploadParams = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `oncall/superadmin-doctor-specialityicons/${uniqueFilename}`,
        Body: image.buffer,
        ContentType: image.mimetype,
      };
      await s3.send(new PutObjectCommand(uploadParams));
      specialityPicUrls.push(`${process.env.DOCTOR_ON_CALL}/superadmin-doctor-specialityicons/${uniqueFilename}`);
    }
    if (specialityPicUrls.length > 0) {
      await Speciality.findByIdAndUpdate(savedSpeciality._id, { speciality_icon: String(specialityPicUrls) }, { new: true });
    }

    return res.status(201).json({
      message: "Speciality created successfully.",
      statusCode: 201
    });

  } catch (error) {
    console.error("Error in Speciality:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

// GET METHOD FOR FETCHING ALL SPECIALITY

export const getAllspeciality = async (req, res) => {
    try {
        // Fetch audio files based on skill_id
        const getAllspeciality = await Speciality.find();

        if (getAllspeciality.length > 0) {
            return res.status(200).json({
                statusCode: 201,
                success: "Speciality data retrieved successfully",
                getAllspeciality
            });
        } else {
            return res.status(404).json({ statusCode: 404, error: "No Speciality data found " });
        }

    } catch (error) {
        return res.status(500).json({ 
            statusCode: 500,
            error: "Failed to fetch audio",
            details: error.message
        });
    }
};

// DELETE METHOD SPECIALITY

export const deleteSpeciality = async (req, res) => {
  const { speciality_id } = req.body;

  try {
    const speciality = await Speciality.findById(speciality_id);

    if (!speciality) {
      return res.status(404).json({
        statusCode: 404,
        message: "Speciality not found!",
      });
    }

    if (speciality.speciality_status === 3) {
      return res.status(200).json({
        statusCode: 201,
        message: "Speciality is already deleted!",
        data: speciality,
      });
    }

    const updatedSpeciality = await Speciality.findByIdAndUpdate(
      speciality_id,
      { speciality_status: 3 },
      { new: true }
    );

    res.status(200).json({
      statusCode: 201,
      message: "Speciality deleted successfully!",
      data: updatedSpeciality,
    });
  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      error: "Failed to update Speciality status",
      details: error.message,
    });
  }
};

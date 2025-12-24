import general_knowledgeModel from "../../../../models/super_admin_models/careerGrowth/generalKnowledge/general_knowledge.model.js";
import mongoose from "mongoose"; 
import { v4 as uuidv4 } from "uuid";

import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand 
} from "@aws-sdk/client-s3";
import path from "path";
import studentModel from "../../../../models/student_models/studentModel.js";

import { TranslationServiceClient } from "@google-cloud/translate";


const credentials = JSON.parse(
  Buffer.from(process.env.GOOGLE_SERVICE_ACCOUNT_KEY_BASE64, "base64").toString("utf8")
);
 
  // Create a TranslationServiceClient instance with explicit authentication
  const translationClient = new TranslationServiceClient({ credentials });


const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

export const gkCreate = async (req, res) => {
  try {
    const { gk_title, skill_type, status, objectives, skills_gain, description_title, description } = req.body;

    // Validation
    if (!gk_title) {
      return res.status(400).json({ statusCode: 400, message: "gk_title is required" });
    }

    if (!skill_type) {
      return res.status(400).json({ statusCode: 400, message: "skill_type is required" });
    }

    if (!status) {
      return res.status(400).json({ statusCode: 400, message: "status is required" });
    }

    // Check if files were uploaded
    if (!req.files || !req.files["cover_image"]) {
      return res.status(400).json({ statusCode: 400, message: "cover_image is required" });
    }

    const s3 = new S3Client({ region: process.env.AWS_REGION });
    let coverImageUrl = null;
    let descriptionImageUrl = null;

    // Upload cover image
    const coverImageFile = req.files["cover_image"][0];
    const coverImageName = `${uuidv4()}${path.extname(coverImageFile.originalname)}`;

    const coverUploadParams = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: `careergrowth/general_knowledge/${coverImageName}`,
      Body: coverImageFile.buffer,
      ContentType: coverImageFile.mimetype,
    };

    await s3.send(new PutObjectCommand(coverUploadParams));
    coverImageUrl = `${process.env.CAREER_GROWTH_BASE_URL}/general_knowledge/${coverImageName}`;

    // Upload description image if provided
    if (req.files["description_image"]) {
      const descriptionImageFile = req.files["description_image"][0];
      const descriptionImageName = `${uuidv4()}${path.extname(descriptionImageFile.originalname)}`;

      const descUploadParams = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `careergrowth/general_knowledge/${descriptionImageName}`,
        Body: descriptionImageFile.buffer,
        ContentType: descriptionImageFile.mimetype,
      };

      await s3.send(new PutObjectCommand(descUploadParams));
      descriptionImageUrl = `${process.env.CAREER_GROWTH_BASE_URL}/general_knowledge/${descriptionImageName}`;
    }

    // Parse array fields if they exist
    let objectivesArray = [];
    let skillsGainArray = [];
    
    try {
      objectivesArray = objectives ? JSON.parse(objectives) : [];
      skillsGainArray = skills_gain ? JSON.parse(skills_gain) : [];
    } catch (parseError) {
      console.error("Error parsing JSON fields:", parseError);
      
    }

    // Create new GK entry
    const newGK = new general_knowledgeModel({
      gk_title,
      cover_image: coverImageUrl,
      description_image: descriptionImageUrl,
      skill_type,
      status,
      objectives: objectivesArray,
      skills_gain: skillsGainArray,
      description_title: description_title || "",
      description: description || ""
    });

    const savedGk = await newGK.save();
    
    if (savedGk) {
      res.status(201).json({ 
        statusCode: 201, 
        message: "GK added successfully", 
        General_Knowledge: savedGk 
      });
    } else {
      console.error("Save operation returned falsy value");
      res.status(400).json({ 
        statusCode: 400, 
        message: "Error Adding GK - Save operation failed" 
      });
    }
  } catch (error) {
    console.error("Error in gkCreate:", error);
    res.status(500).json({ 
      statusCode: 500, 
      error: "Failed to add GK", 
      details: error.message 
    });
  }
};

export const getAllGk = async (req, res) => {
  try {
    let { search, page, limit } = req.body;

    const cognito_sub = req.user?.sub;
    if (!cognito_sub) {
      return res.status(400).json({
        statusCode: 400,
        message: "cognito_sub not found",
      });
    }

    const student = await studentModel.findOne({ cognito_sub });
    const langCode = student?.langCode || "en";


    page = parseInt(page);
    limit = parseInt(limit);

    const baseFilter = { status: 1 };

    if (search && search.trim()) {
      baseFilter.$or = [
        { skill_type: { $regex: search, $options: "i" } },
        { gk_title: { $regex: search, $options: "i" } },
      ];
    }

    const totalResults = await general_knowledgeModel.countDocuments(baseFilter);
    const totalPages = Math.ceil(totalResults / limit);
    const skip = (page - 1) * limit;

    if (skip >= totalResults) {
      return res.status(404).json({
        statusCode: 404,
        message: "No general knowledge data found on this page.",
        currentPage: page,
        totalPages,
        totalResults,
        data: [],
      });
    }

    const getAllGk = await general_knowledgeModel.find(baseFilter)
      .skip(skip)
      .limit(limit)
      .lean();

    const originalTitles = getAllGk.map((item) => item.gk_title || "Untitled");
    let translatedTitles = [...originalTitles];

    // Perform translation only if language is not English
    if (langCode !== "en" && originalTitles.length > 0) {
      try {
        const request = {
          parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
          contents: originalTitles,
          mimeType: "text/plain",
          sourceLanguageCode: "en",
          targetLanguageCode: langCode,
        };

        const [response] = await translationClient.translateText(request);
        translatedTitles = response.translations.map((t) => t.translatedText);
      } catch (translationError) {
        console.error("Translation error:", translationError.message);
      }
    }

    // Merge original and translated titles
    const translatedData = getAllGk.map((item, index) => ({
      ...item,
      gk_title_original: originalTitles[index],
      gk_title: translatedTitles[index],
    }));

    return res.status(200).json({
      statusCode: 201,
      message: "General knowledge data retrieved successfully",
      currentPage: page,
      totalPages,
      totalResults,
      limit,
      data: translatedData,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      error: "Failed to fetch general knowledge data",
      details: error.message,
    });
  }
};

export const editGkSuperadmin = async (req, res) => {
  try {
    // Get ID from body (since your code uses req.body.id)
    const { id } = req.body;

    if (!id) {
      return res.status(400).json({
        statusCode: 400,
        message: "ID is required to update the record",
      });
    }

    // Build update object dynamically
    const updateFields = {};
    const allowedFields = [
      "gk_title",
      "cover_image",
      "description_image",
      "skill_type",
      "status",
      "objectives",
      "skills_gain",
      "description_title",
      "description",
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updateFields[field] = req.body[field];
      }
    });

    const updatedGk = await general_knowledgeModel.findByIdAndUpdate(
      id,
      updateFields,
      { new: true, runValidators: true }
    );

    if (!updatedGk) {
      return res.status(404).json({
        statusCode: 404,
        message: "General knowledge record not found",
      });
    }

    return res.status(201).json({
      statusCode: 201,
      message: "General knowledge record updated successfully",
      data: updatedGk,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      error: "Failed to update general knowledge record",
      details: error.message,
    });
  }
};


export const getAllGkSuperadmin = async (req, res) => {
  try {
    let { search, page, limit } = req.body;

    // Default language code
    const langCode = "en"; // Default to English

    page = parseInt(page);
    limit = parseInt(limit);

    // Exclude records where status = 3
    const baseFilter = { status: { $ne: 3 } };

    // Apply search filter
    if (search && search.trim()) {
      baseFilter.$or = [
        { skill_type: { $regex: search, $options: "i" } },
        { gk_title: { $regex: search, $options: "i" } },
      ];
    }

    // Count total results
    const totalResults = await general_knowledgeModel.countDocuments(baseFilter);
    const totalPages = Math.ceil(totalResults / limit);
    const skip = (page - 1) * limit;

    // If page is out of range
    if (skip >= totalResults) {
      return res.status(404).json({
        statusCode: 404,
        message: "No general knowledge data found on this page.",
        currentPage: page,
        totalPages,
        totalResults,
        data: [],
      });
    }

    // Fetch paginated results
    const getAllGk = await general_knowledgeModel.find(baseFilter)
      .skip(skip)
      .limit(limit)
      .lean();

    const originalTitles = getAllGk.map((item) => item.gk_title || "Untitled");
    let translatedTitles = [...originalTitles];

    // Perform translation only if language is not English
    if (langCode !== "en" && originalTitles.length > 0) {
      try {
        const request = {
          parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
          contents: originalTitles,
          mimeType: "text/plain",
          sourceLanguageCode: "en",
          targetLanguageCode: langCode,
        };

        const [response] = await translationClient.translateText(request);
        translatedTitles = response.translations.map((t) => t.translatedText);
      } catch (translationError) {
        console.error("Translation error:", translationError.message);
      }
    }

    // Merge original and translated titles
    const translatedData = getAllGk.map((item, index) => ({
      ...item,
      gk_title_original: originalTitles[index],
      gk_title: translatedTitles[index],
    }));

    return res.status(200).json({
      statusCode: 201,
      message: "General knowledge data retrieved successfully",
      currentPage: page,
      totalPages,
      totalResults,
      limit,
      data: translatedData,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      error: "Failed to fetch general knowledge data",
      details: error.message,
    });
  }
};




export const gkSoftDelete = async (req, res) => {
  try {
    const { gk_delete_id } = req.body;

    if (!gk_delete_id) {
      return res.status(400).json({
        statusCode: 400,
        message: "gk_delete_id is required",
      });
    }

    const deletedGK = await general_knowledgeModel.findByIdAndUpdate(
      gk_delete_id,
      { status: 3 },
      { new: true }
    );

    if (!deletedGK) {
      return res.status(404).json({
        statusCode: 404,
        message: "General Knowledge not found",
      });
    }

    res.status(200).json({
      statusCode: 201,
      message: "deleted successfully",
      General_Knowledge: deletedGK,
    });

  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      message: "Something went wrong during soft delete",
      error: error.message,
    });
  }
};

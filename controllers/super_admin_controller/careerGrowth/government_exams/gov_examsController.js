import Governmentexams from "../../../../models/super_admin_models/careerGrowth/government_exams/gov_examsModel.js";
import { v4 as uuidv4 } from "uuid";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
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

// Create Government Exams - POST API

export const createGovexams = async (req, res) => {
  try {
    const {
      skill_type,
      topic_title,
      objectives,
      skills_gain,
      description_title,
      description,
      status = 1,
    } = req.body;

    // Validate required fields
    if (!skill_type) {
      return res.status(400).json({ statusCode: 400, message: "skill_type is required" });
    }

    if (!topic_title) {
      return res.status(400).json({ statusCode: 400, message: "topic_title is required" });
    }

    let coverImageUrl = null;
    let descriptionImageUrl = null;

    try {
      const s3 = new S3Client({ region: process.env.AWS_REGION });

      // Handle cover_image upload
      if (req.files && req.files["cover_image"] && req.files["cover_image"][0]) {
        const coverImageFile = req.files["cover_image"][0];
        const coverImageName = `${uuidv4()}${path.extname(coverImageFile.originalname)}`;

        const uploadParams = {
          Bucket: process.env.S3_BUCKET_NAME,
          Key: `careergrowth/government-exams/${coverImageName}`,
          Body: coverImageFile.buffer,
          ContentType: coverImageFile.mimetype,
        };

        await s3.send(new PutObjectCommand(uploadParams));
        coverImageUrl = `${process.env.CAREER_GROWTH_BASE_URL}/government-exams/${coverImageName}`;
      }

      // Handle description_image upload
      if (req.files && req.files["description_image"] && req.files["description_image"][0]) {
        const descriptionImageFile = req.files["description_image"][0];
        const descriptionImageName = `${uuidv4()}${path.extname(descriptionImageFile.originalname)}`;

        const uploadParams = {
          Bucket: process.env.S3_BUCKET_NAME,
          Key: `careergrowth/government-exams/${descriptionImageName}`,
          Body: descriptionImageFile.buffer,
          ContentType: descriptionImageFile.mimetype,
        };

        await s3.send(new PutObjectCommand(uploadParams));
        descriptionImageUrl = `${process.env.CAREER_GROWTH_BASE_URL}/government-exams/${descriptionImageName}`;
      }
    } catch (error) {
      console.error("S3 Upload Error:", error);
      return res.status(500).json({ error: "Failed to upload image(s)", details: error.message });
    }

    // Create new Government Exams entry
    const newGov = new Governmentexams({
      skill_type,
      topic_title,
      cover_image: coverImageUrl,
      description_image: descriptionImageUrl,
      objectives,
      skills_gain,
      description_title,
      description,
      status: [1, 2, 3].includes(Number(status)) ? Number(status) : 1,
    });

    const savedGov = await newGov.save();

    if (savedGov) {
      return res.status(201).json({
        status: "success",
        statusCode: 201,
        message: "Government Exams added successfully",
        gov_exams: savedGov,
      });
    } else {
      return res.status(400).json({ status: "error", statusCode: 400, message: "Error Adding Government Exam" });
    }
  } catch (error) {
    console.error("Error Adding Government Exam:", error);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Failed to add Government Exam",
      details: error.message,
    });
  }
};


// Get All Government Exams - GET Method  


export const getAllgovexams = async (req, res) => {
  try {
    let { search = '', page, limit } = req.body;

    page = parseInt(page);
    limit = parseInt(limit);

    const cognito_sub = req.user?.sub;
    if (!cognito_sub) {
      return res.status(400).json({
        statusCode: 400,
        message: "cognito_sub not found",
      });
    }

    const student = await studentModel.findOne({ cognito_sub });
    const langCode = student?.langCode || "en";

    // Filter: Always filter by status [1, 2]
    const baseFilter = {
      status: { $in: [1, 2] },
    };

    if (search && search.trim()) {
      baseFilter.$or = [
        { skill_type: { $regex: search, $options: 'i' } },
        { topic_title: { $regex: search, $options: 'i' } },
      ];
    }

    const totalgovimages = await Governmentexams.countDocuments(baseFilter);
    const totalPages = Math.ceil(totalgovimages / limit);
    const skip = (page - 1) * limit;

    if (skip >= totalgovimages) {
      return res.status(404).json({
        statusCode: 404,
        message: "No government exams found on this page.",
        currentPage: page,
        totalPages,
        totalgovimages,
        govexams_list: [],
      });
    }

    const govexams = await Governmentexams.find(baseFilter).skip(skip).limit(limit).lean();

    const originalTitles = govexams.map((item) => item.topic_title || "Untitled");
    let translatedTitles = [...originalTitles];

    // Translate only if language is not English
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

    const translatedData = govexams.map((item, index) => ({
      ...item,
      topic_title_original: originalTitles[index],
      topic_title: translatedTitles[index],
    }));

    res.status(200).json({
      statusCode: 201,
      message: "Government Exams fetched successfully!",
      currentPage: page,
      totalPages,
      totalgovimages,
      govexams_list: translatedData,
    });
  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      error: "Failed to fetch govexams",
      details: error.message,
    });
  }
};



export const superAdmingetAllgovexams = async (req, res) => {
  try {
    let { search = '', page, limit, langCode = "en" } = req.body;

    page = parseInt(page);
    limit = parseInt(limit);

    // Filter: Always filter by status [1, 2]
    const baseFilter = {
      status: { $in: [1, 2] },
    };

    if (search && search.trim()) {
      baseFilter.$or = [
        { skill_type: { $regex: search, $options: 'i' } },
        { topic_title: { $regex: search, $options: 'i' } },
      ];
    }

    const totalgovimages = await Governmentexams.countDocuments(baseFilter);
    const totalPages = Math.ceil(totalgovimages / limit);
    const skip = (page - 1) * limit;

    if (skip >= totalgovimages) {
      return res.status(404).json({
        statusCode: 404,
        message: "No government exams found on this page.",
        currentPage: page,
        totalPages,
        totalgovimages,
        govexams_list: [],
      });
    }

    const govexams = await Governmentexams.find(baseFilter).skip(skip).limit(limit).lean();

    const originalTitles = govexams.map((item) => item.topic_title || "Untitled");
    let translatedTitles = [...originalTitles];

    // Translate only if language is not English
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

    const translatedData = govexams.map((item, index) => ({
      ...item,
      topic_title_original: originalTitles[index],
      topic_title: translatedTitles[index],
    }));

    res.status(200).json({
      statusCode: 201,
      message: "Government Exams fetched successfully!",
      currentPage: page,
      totalPages,
      totalgovimages,
      govexams_list: translatedData,
    });
  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      error: "Failed to fetch govexams",
      details: error.message,
    });
  }
};



export const editGovernmentExam = async (req, res) => {
  try {
    const { id } = req.body;

    const {
      skill_type,
      cover_image,
      topic_title,
      description_image,
      objectives,
      skills_gain,
      description_title,
      description,
      status
    } = req.body;

    // Check if exam exists
    const exam = await Governmentexams.findById(id);
    if (!exam) {
      return res.status(404).json({
        statusCode: 404,
        message: "Government exam not found",
      });
    }

    // Update fields
    exam.skill_type = skill_type ?? exam.skill_type;
    exam.cover_image = cover_image ?? exam.cover_image;
    exam.topic_title = topic_title ?? exam.topic_title;
    exam.description_image = description_image ?? exam.description_image;
    exam.objectives = objectives ?? exam.objectives;
    exam.skills_gain = skills_gain ?? exam.skills_gain;
    exam.description_title = description_title ?? exam.description_title;
    exam.description = description ?? exam.description;
    exam.status = status ?? exam.status;

    // Save updated exam
    const updatedExam = await exam.save();

    res.status(201).json({
      statusCode: 201,
      message: "Government exam updated successfully",
      data: updatedExam,
    });
  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      message: "Error updating government exam",
      error: error.message,
    });
  }
};



// Delete Government Exams by ID

export const delete_Gov_exams = async (req, res) => {
  try {
      const { gov_exams_delete_id } = req.body;

      if (!gov_exams_delete_id) {
          return res.status(400).json({
              status: "error",
              statusCode: 400,
              message: "Gov Exams ID (gov_exams_delete_id) is required",
          });
      }

      const govern_exams = await Governmentexams.findById(gov_exams_delete_id);

      if (!govern_exams) {
          return res.status(404).json({
              status: "error",
              statusCode: 404,
              message: "Gov Exams not found",
          });
      }

      // Update status to 3 instead of deleting
      govern_exams.status = 3;
      await govern_exams.save(); // ✅ Mongoose automatically updates `updatedAt`

      res.status(201).json({
          status: "success",
          statusCode: 201,
          message: "Gov Exams data deleted successfully",
          delete_video: { 
              id: govern_exams._id,
              skill_type: govern_exams.skill_type,
              cover_image: govern_exams.cover_image, // ✅ Fix duplicate key "title"
              topic_title: govern_exams.topic_title, // ✅ Fix duplicate key "title"
              status: govern_exams.status,
              updatedAt: govern_exams.updatedAt.toISOString(), // ✅ `updatedAt` will be correct
          }
      });
  } catch (error) {
      console.error("Error updating Gov Exams status:", error);
      res.status(500).json({
          status: "error",
          statusCode: 500,
          message: "Server error",
      });
  }
};




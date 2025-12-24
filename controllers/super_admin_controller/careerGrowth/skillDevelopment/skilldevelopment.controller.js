import SkillDevelopment from "../../../../models/super_admin_models/careerGrowth/skillDevelopment/skill_development.model.js";
import SkillDevelopmentDetail from "../../../../models/super_admin_models/careerGrowth/skillDevelopment/inner_skill.model.js";
import Audio from "../../../../models/super_admin_models/careerGrowth/skillDevelopment/audio.model.js";
import Pdf from "../../../../models/super_admin_models/careerGrowth/skillDevelopment/pdf.model.js";
import pdfprogressModel from "../../../../models/super_admin_models/careerGrowth/skillDevelopment/pdfprogress.model.js";
import audio_ProgressModel from "../../../../models/super_admin_models/careerGrowth/skillDevelopment/audioprogress.model.js";
import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";
import fs from "fs";
import { TranslationServiceClient } from "@google-cloud/translate";
import SkillDevelopmentVideo from '../../../../models/super_admin_models/careerGrowth/skillDevelopment/videoModel.js';
import ffmpeg from 'fluent-ffmpeg';
import { unlink } from 'fs/promises';
import ytdl from 'ytdl-core';
import videoprogressModel from "../../../../models/super_admin_models/careerGrowth/skillDevelopment/videoprogress.model.js"
import SkillDevelopmentSubtitle from "../../../../models/super_admin_models/careerGrowth/skillDevelopment/videoDetail.model.js"
import { getVideoDurationInSeconds } from 'get-video-duration';



function formatDuration(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}m ${secs}s`;
}



const credentials = JSON.parse(
  Buffer.from(process.env.GOOGLE_SERVICE_ACCOUNT_KEY_BASE64, "base64").toString("utf8")
);

// Create a TranslationServiceClient instance with explicit authentication
const translationClient = new TranslationServiceClient({ credentials });


import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import path from "path";
import SkillDevelopmentTestResponse from "../../../../models/super_admin_models/careerGrowth/skillDevelopment/skillDevelopment_test_responseModel.js";
import skillDevelopmentQuestionCollection from "../../../../models/super_admin_models/careerGrowth/skillDevelopment/skillDevelopment_test_model.js";
import studentModel from "../../../../models/student_models/studentModel.js";
import skillDevelopmentHistory from "../../../../models/super_admin_models/careerGrowth/skillDevelopmentHistory.js";
import PdfProgress from "../../../../models/super_admin_models/careerGrowth/skillDevelopment/pdfprogress.model.js";

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

export const createBlogSkill = async (req, res) => {
  try {
    const {
      topic_title,
      duration,
      skill_type,
      skill_order,
      book_order,
      status,
    } = req.body;

    if (!topic_title) {
      return res.send({ statusCode: 400, message: "topic_title is required" });
    }

    if (!duration) {
      return res.send({ statusCode: 400, message: "duration is required" });
    }

    if (!skill_type) {
      return res.send({ statusCode: 400, message: "skill_type is required" });
    }

    if (!skill_order) {
      return res.send({ statusCode: 400, message: "skill_order is required" });
    }

    if (!book_order) {
      return res.send({ statusCode: 400, message: "book_order is required" });
    }

    if (!status) {
      return res.send({ statusCode: 400, message: "status is required" });
    }

    let coverImageUrl = null;

    // Check if cover_image is uploaded
    if (req.files && req.files["cover_image"]) {
      const coverImageFile = req.files["cover_image"][0];
      const coverImageName = `${uuidv4()}${path.extname(
        coverImageFile.originalname
      )}`;

      const uploadParams = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `careergrowth/skill_development/cover-images/${coverImageName}`,
        Body: coverImageFile.buffer,
        ContentType: coverImageFile.mimetype,
      };

      try {
        await s3.send(new PutObjectCommand(uploadParams));
        coverImageUrl = `${process.env.CAREER_GROWTH_BASE_URL}/skill_development/cover-images/${coverImageName}`;
      } catch (error) {
        return res.status(500).json({ error: "Failed to upload cover image" });
      }
    }

    // Create new skill entry
    const newSkill = new SkillDevelopment({
      cover_image: coverImageUrl,
      topic_title,
      duration,
      skill_type,
      skill_order,
      book_order,
      status,
    });

    const savedSkill = await newSkill.save();
    if (savedSkill) {
      res
        .status(201)
        .json({ message: "Skill added successfully", skill: savedSkill });
    } else {
      res.status(400).json({ message: "Error Adding Skill" });
    }
  } catch (error) {
    res
      .status(500)
      .json({ error: "Failed to add skill", details: error.message });
  }
};

export const updateSkill = async (req, res) => {
  try {
    const skillId = req.params.id;
    const { topic_title, duration, skill_type, skill_order } = req.body;

    // Find existing skill
    const existingSkill = await SkillDevelopment.findById(skillId);
    if (!existingSkill) {
      return res
        .status(404)
        .json({ statusCode: 404, message: "Skill not found" });
    }

    let coverImageUrl = existingSkill.cover_image;

    const s3 = new S3Client({ region: process.env.AWS_REGION });

    // Check if a new cover_image is uploaded
    if (req.files && req.files["cover_image"]) {
      const coverImageFile = req.files["cover_image"][0];
      const coverImageName = `${uuidv4()}${path.extname(
        coverImageFile.originalname
      )}`;

      const uploadParams = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `careergrowth/skill_development/cover-images/${coverImageName}`,
        Body: coverImageFile.buffer,
        ContentType: coverImageFile.mimetype,
      };

      await s3.send(new PutObjectCommand(uploadParams));
      coverImageUrl = `${process.env.CAREER_GROWTH_BASE_URL}/skill_development/cover-images/${coverImageName}`;
    }

    // Update skill entry
    const updatedSkill = await SkillDevelopment.findByIdAndUpdate(
      skillId,
      {
        cover_image: coverImageUrl,
        duration,
        skill_type,
        skill_order,
      },
      { new: true } // Return the updated document
    );

    res
      .status(200)
      .json({ message: "Skill updated successfully", skill: updatedSkill });
  } catch (error) {
    res
      .status(500)
      .json({ error: "Failed to update skill", details: error.message });
  }
};

export const updateSkillImageOnly = async (req, res) => {
  try {
    const skillId = req.params.id;

    // 1. Validate Skill exists
    const existingSkill = await SkillDevelopment.findById(skillId);
    if (!existingSkill) {
      return res.status(404).json({
        statusCode: 404,
        message: "Skill not found",
      });
    }

    // 2. Validate image in form-data
    if (!req.files || !req.files["cover_image"]) {
      return res.status(400).json({
        statusCode: 400,
        message: "Image file is required",
      });
    }

    const coverImageFile = req.files["cover_image"][0];

    // 3. Upload to S3
    const s3 = new S3Client({ region: process.env.AWS_REGION });
    const imageFileName = `${uuidv4()}${path.extname(coverImageFile.originalname)}`;

    const uploadParams = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: `careergrowth/skill_development/cover-images/${imageFileName}`,
      Body: coverImageFile.buffer,
      ContentType: coverImageFile.mimetype,
    };

    await s3.send(new PutObjectCommand(uploadParams));

    const coverImageUrl = `${process.env.CAREER_GROWTH_BASE_URL}/skill_development/cover-images/${imageFileName}`;

    // 4. Update only image
    const updatedSkill = await SkillDevelopment.findByIdAndUpdate(
      skillId,
      { cover_image: coverImageUrl },
      { new: true }
    );

    return res.status(200).json({
      statusCode: 200,
      message: "Cover image updated successfully",
      skill: updatedSkill,
    });
  } catch (error) {
    console.error("Image update failed:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Failed to update cover image",
      error: error.message,
    });
  }
};
export const createinnerSkill = async (req, res) => {
  try {
    const {
      skill_id,
      description_title,
      description,
      objectives,
      skills_gain,
    } = req.body;

    // Validation checks
    if (!skill_id)
      return res.status(400).json({ message: "skill_id is required" });
    if (!description_title)
      return res.status(400).json({ message: "description_title is required" });
    if (!description)
      return res.status(400).json({ message: "description is required" });
    if (!objectives)
      return res.status(400).json({ message: "objectives is required" });
    if (!skills_gain)
      return res.status(400).json({ message: "skills_gain is required" });

    let innerImageUrl = null;
    let courseDetails_pdfurl= null
    let transcriptImageUrl = null;

    // Upload inner_image if available
    if (req.files?.inner_image) {
      const innerImageFile = req.files.inner_image[0];
      const innerImageName = `${uuidv4()}${path.extname(
        innerImageFile.originalname
      )}`;

      await s3.send(
        new PutObjectCommand({
          Bucket: process.env.S3_BUCKET_NAME,
          Key: `careergrowth/skill_development/inner-images/${innerImageName}`,
          Body: innerImageFile.buffer,
          ContentType: innerImageFile.mimetype,
        })
      );

      innerImageUrl = `${process.env.CAREER_GROWTH_BASE_URL}/skill_development/inner-images/${innerImageName}`;
    }


if (req.files?.course_details_pdf?.[0]) {
  const courseDetailsPdfFile = req.files.course_details_pdf[0];
  const courseDetailsPdfName = `${uuidv4()}${path.extname(courseDetailsPdfFile.originalname)}`;

  await s3.send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: `careergrowth/skill_development/course-details-pdf/${courseDetailsPdfName}`,
      Body: courseDetailsPdfFile.buffer,
      ContentType: courseDetailsPdfFile.mimetype,
    })
  );

  courseDetails_pdfurl = `${process.env.CAREER_GROWTH_BASE_URL}/skill_development/course-details-pdf/${courseDetailsPdfName}`;

}


    // Upload transcript_image if available

    // Function to clean array data
    const parseArray = (data) => {
      if (!data) return [];

      if (Array.isArray(data)) {
        return data.map((item) => item.replace(/^"|"$/g, "").trim());
      }

      if (typeof data === "string") {
        try {
          const parsed = JSON.parse(data);
          if (Array.isArray(parsed)) {
            return parsed.map((item) => item.replace(/^"|"$/g, "").trim());
          }
        } catch (error) {
          return data
            .replace(/^\[|\]$/g, "") // Remove surrounding brackets
            .split(",")
            .map((item) => item.replace(/^"|"$/g, "").trim()); // Remove extra quotes & trim
        }
      }

      return [];
    };

    const cleanedObjectives = parseArray(objectives);
    const cleanedSkillsGain = parseArray(skills_gain);

    // Create new skill entry
    const newSkill = new SkillDevelopmentDetail({
      skill_id,
      inner_image: innerImageUrl,
      description_title,
      description,
      objectives: cleanedObjectives,
      skills_gain: cleanedSkillsGain,
      courseDetails_pdfurl
    });

    const savedSkill = await newSkill.save();
    res
      .status(201)
      .json({ statusCode : 201, message: "Skill added successfully", skill: savedSkill });
  } catch (error) {
    res
      .status(500)
      .json({ statusCode : 500, error: "Failed to add skill", details: error.message });
  }
};

export const updateInnerSkill = async (req, res) => {
  try {
    const { id } = req.params;
    const { description_title, description, objectives, skills_gain } =
      req.body; // Extract fields

    // Find the existing skill
    const skill = await SkillDevelopmentDetail.findOne({ skill_id: id });
    if (!skill) {
      return res.status(404).json({
        statusCode: 404,
        error: "Skill not found",
      });
    }

    let innerImageUrl = null;

    if (req.files?.inner_image) {
      const innerImageFile = req.files.inner_image[0];
      const innerImageName = `${uuidv4()}${path.extname(
        innerImageFile.originalname
      )}`;

      await s3.send(
        new PutObjectCommand({
          Bucket: process.env.S3_BUCKET_NAME,
          Key: `careergrowth/skill_development/inner-images/${innerImageName}`,
          Body: innerImageFile.buffer,
          ContentType: innerImageFile.mimetype,
        })
      );

      innerImageUrl = `${process.env.CAREER_GROWTH_BASE_URL}/skill_development/inner-images/${innerImageName}`;
    }

    // Function to clean & format array fields
    const parseArray = (data) => {
      if (!data) return [];

      if (Array.isArray(data)) {
        return data.map((item) => item.replace(/^"|"$/g, "").trim());
      }

      if (typeof data === "string") {
        try {
          const parsed = JSON.parse(data);
          if (Array.isArray(parsed)) {
            return parsed.map((item) => item.replace(/^"|"$/g, "").trim());
          }
        } catch (error) {
          return data
            .replace(/^\[|\]$/g, "") // Remove surrounding brackets
            .split(/\n|\r\n|,/g) // Split on newlines or commas
            .map((item) => item.replace(/^"|"$/g, "").trim()) // Remove extra quotes & trim
            .filter((item) => item.length > 0); // Remove empty items
        }
      }

      return [];
    };

    const cleanedObjectives = parseArray(objectives);
    const cleanedSkillsGain = parseArray(skills_gain);

    // Convert objectives & skills_gain before saving
    const updatedSkill = await SkillDevelopmentDetail.findOneAndUpdate(
      { skill_id: id },
      {
        inner_image: innerImageUrl,
        description_title,
        description: description.replace(/\n/g, " "),
        objectives: cleanedObjectives,
        skills_gain: cleanedSkillsGain,
      },
      { new: true } // Return updated document
    );

    return res.status(200).json({
      statusCode: 201,
      success: "Skill updated successfully",
      skill: updatedSkill,
    });
  } catch (error) {
    res.status(500).json({
      error: "Failed to update skill",
      details: error.message,
    });
  }
};

export const updateInnerSkillImage = async (req, res) => {
  try {
    const { id } = req.params;

    // Find the existing skill
    const skill = await SkillDevelopmentDetail.findOne({ skill_id: id });
    if (!skill) {
      return res.status(404).json({
        statusCode: 404,
        error: "Skill not found",
      });
    }

    const updateFields = {};

    // Upload inner_image if present
    if (req.files?.inner_image) {
      const innerImageFile = req.files.inner_image[0];
      const innerImageName = `${uuidv4()}${path.extname(
        innerImageFile.originalname
      )}`;

      await s3.send(
        new PutObjectCommand({
          Bucket: process.env.S3_BUCKET_NAME,
          Key: `careergrowth/skill_development/inner-images/${innerImageName}`,
          Body: innerImageFile.buffer,
          ContentType: innerImageFile.mimetype,
        })
      );

      updateFields.inner_image = `${process.env.CAREER_GROWTH_BASE_URL}/skill_development/inner-images/${innerImageName}`;
    }

    // Upload transcript_image if present
    if (req.files?.transcript_image) {
      const transcriptImageFile = req.files.transcript_image[0];
      const transcriptImageName = `${uuidv4()}${path.extname(
        transcriptImageFile.originalname
      )}`;

      await s3.send(
        new PutObjectCommand({
          Bucket: process.env.S3_BUCKET_NAME,
          Key: `careergrowth/skill_development/transcript-images/${transcriptImageName}`,
          Body: transcriptImageFile.buffer,
          ContentType: transcriptImageFile.mimetype,
        })
      );

      updateFields.transcript_image = `${process.env.CAREER_GROWTH_BASE_URL}/skill_development/transcript-images/${transcriptImageName}`;
    }

    if (Object.keys(updateFields).length === 0) {
      return res.status(400).json({
        statusCode: 400,
        error: "No image files provided",
      });
    }

    // Update the document with whichever images were uploaded
    const updatedSkill = await SkillDevelopmentDetail.findOneAndUpdate(
      { skill_id: id },
      updateFields,
      { new: true }
    );

    return res.status(200).json({
      statusCode: 201,
      success: "Image(s) updated successfully",
      skill: updatedSkill,
    });
  } catch (error) {
    res.status(500).json({
      error: "Failed to update images",
      details: error.message,
    });
  }
};

export const getInnerSkill = async (req, res) => {
  try {
    const cognito_sub = req.user?.sub;

    if (!cognito_sub) {
      return res.status(400).json({
        statusCode: 400,
        success: false,
        message: "cognito_sub not found",
      });
    }

    const student = await studentModel.findOne({ cognito_sub });

    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        success: false,
        message: "Student not found",
      });
    }

    const skill = await SkillDevelopmentDetail.findOne({
      skill_id: req.params.id,
    });

    if (!skill) {
      return res.status(404).json({
        statusCode: 404,
        error: "Skill not found",
      });
    }

    const audioCount = await Audio.countDocuments({ skill_id: req.params.id });
    const pdfCount = await Pdf.countDocuments({ skill_id: req.params.id });
    const videoCount = await SkillDevelopmentVideo.countDocuments({ skill_id: req.params.id });

    const cleanArray = (data) => {
      if (!data) return [];
      if (typeof data === "object" && !Array.isArray(data)) {
        return Object.values(data);
      }
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch {
          data = data.split(",");
        }
      }
      if (Array.isArray(data)) {
        return data.map((item) =>
          item.toString().replace(/^\"|\"$/g, "").trim()
        );
      }
      return [];
    };

    // Check if student has ANY active/enrolled course (not completed)
    const activeEnrollment = await skillDevelopmentHistory.findOne({
      studentId: student._id,
      status: { $in: ['enrolled', 'active'] } // Exclude 'completed'
    }).populate('skillId', "topic_title skill_type duration");

    // Check the specific course being requested
    const currentCourseRecord = await skillDevelopmentHistory.findOne({
      studentId: student._id,
      skillId: req.params.id,
      status: { $in: ['enrolled', 'active', 'completed'] }
    }).populate('skillId', "topic_title skill_type duration");

    // Initialize flags
    let isStudentEnrolled = false;
    let isCourseCompleted = false;
    let enrollmentRecord = null;

    // Determine enrollment status for the current course
    if (currentCourseRecord) {
      isStudentEnrolled = true;
      enrollmentRecord = currentCourseRecord;
      
      if (currentCourseRecord.status === 'completed') {
        isCourseCompleted = true;
      }
    }

    // Test Certificate
    const certificateStatus = await SkillDevelopmentTestResponse.findOne({
      studentId: student._id,
      skillId: req.params.id
    });

    let isCertified = false;
    if (certificateStatus) {
      isCertified = certificateStatus.isCompleted;
    }

    const objectivesOriginal = cleanArray(skill.objectives);
    const skillsGainOriginal = cleanArray(skill.skills_gain);
    const descriptionTitleOriginal = skill.description_title || "";
    const descriptionOriginal = skill.description || "";

    // Defaults (in case no translation needed)
    let description_title = descriptionTitleOriginal;
    let description = descriptionOriginal;
    let objectives = [...objectivesOriginal];
    let skills_gain = [...skillsGainOriginal];
    let courseDetails_pdfurl = skill.courseDetails_pdfurl || "";

    if (student.langCode && student.langCode !== "en") {
      const textsToTranslate = [
        descriptionTitleOriginal,
        descriptionOriginal,
        ...objectivesOriginal,
        ...skillsGainOriginal,
      ];

      try {
        const request = {
          parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
          contents: textsToTranslate,
          mimeType: "text/plain",
          sourceLanguageCode: "en",
          targetLanguageCode: student.langCode,
        };

        const [response] = await translationClient.translateText(request);
        const translated = response.translations.map((t) => t.translatedText);

        description_title = translated[0];
        description = translated[1];
        objectives = translated.slice(2, 2 + objectivesOriginal.length);
        skills_gain = translated.slice(2 + objectivesOriginal.length);
      } catch (err) {
        console.error("Translation error (getInnerSkill):", err.message);
      }
    }

    return res.status(200).json({
      statusCode: 201,
      message: "Skill data retrieved successfully",
      skill: {
        ...skill._doc,
        description_title,
        description,
        objectives,
        skills_gain,
        courseDetails_pdfurl,
        // original values
        description_title_original: descriptionTitleOriginal,
        description_original: descriptionOriginal,
        objectives_original: objectivesOriginal,
        skills_gain_original: skillsGainOriginal,
        // Updated enrollment flags
        isStudentEnrolled,
        isCourseCompleted,
        isCertified,
        enrolledCourseDetails: enrollmentRecord || {}, // Details of current course enrollment
        activeEnrollment: activeEnrollment || null, // Details of any active course (if different)
      },
      audioCount,
      pdfCount,
      videoCount
    });
  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      message: "Failed to fetch skill",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};


export const getSkill = async (req, res) => {
  try {
    const skill = await SkillDevelopment.findById(req.params.id);
    if (skill) {
      return res
        .status(200)
        .json({
          statusCode: 201,
          success: "Skill data retrieved Successfully",
          skill,
        });
    } else {
      return res
        .status(404)
        .json({ statusCode: 404, error: "Skill not found" });
    }

    res.status(200).json(skill);
  } catch (error) {
    res
      .status(500)
      .json({ error: "Failed to fetch skill", details: error.message });
  }
};

export const removeSkill = async (req, res) => {
  try {
    const skill = await SkillDevelopment.findByIdAndDelete(req.params.id);
    if (skill) {
      res
        .status(200)
        .json({ statusCode: 201, message: "Skill deleted successfully" });
    } else {
      res.status(404).json({ statusCode: 400, error: "Skill not found" });
    }
  } catch (error) {
    res
      .status(500)
      .json({ error: "Failed to delete skill", details: error.message });
  }
};

export const getAllSkill = async (req, res) => {
  try {
    const cognito_sub = req.user?.sub;
    if (!cognito_sub) {
      return res.status(400).json({
        statusCode: 400,
        success: false,
        message: "cognito_sub not found",
      });
    }

    const student = await studentModel
      .findOne({ cognito_sub })
      .populate("student_grade_name")
      .populate("role_id", "role_name");

    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        success: false,
        message: "Student not found",
      });
    }

    // Extract filters from request body
    const { skill_type, skill_title, topic_title } = req.body;

    // Build filter query
    const filterQuery = {};

    if (skill_type) filterQuery.skill_type = skill_type;
    if (topic_title) filterQuery.topic_title = { $regex: topic_title, $options: "i" };

    // Fetch all skills with filters
    const skills = await SkillDevelopment.find(filterQuery)
      .sort({ skill_order: 1 })
      .lean();

    if (!skills.length) {
      return res.status(404).json({
        statusCode: 404,
        success: false,
        message: "No skills found",
      });
    }

    // Group skills by skill_type and sort by book_order
    const groupedSkills = skills.reduce((acc, skill) => {
      const key = skill.skill_type.replace(/\s+/g, "_").toLowerCase(); // Normalize key
      if (!acc[key]) acc[key] = [];
      acc[key].push(skill);
      return acc;
    }, {});

    Object.keys(groupedSkills).forEach((key) => {
      groupedSkills[key].sort((a, b) => a.book_order - b.book_order);
    });

    // Translation logic (same as before)
    let translatedSkills = groupedSkills;

    if (student.langCode && student.langCode !== "en") {
      const textsToTranslate = [];
      const textIndexMap = new Map();

      Object.keys(groupedSkills).forEach((skillType) => {
        groupedSkills[skillType].forEach((skill, skillIndex) => {
          ["skill_title", "skill_description", "skill_type", "duration", "topic_title"].forEach(field => {
            if (skill[field]) {
              const idx = textsToTranslate.length;
              textsToTranslate.push(skill[field]);
              textIndexMap.set(idx, { field, skillType, skillIndex, originalText: skill[field] });
            }
          });
        });
      });

      if (textsToTranslate.length > 0) {
        try {
          const request = {
            parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
            contents: textsToTranslate,
            mimeType: "text/plain",
            sourceLanguageCode: "en",
            targetLanguageCode: student.langCode,
          };
          const [response] = await translationClient.translateText(request);
          const translatedTexts = response.translations.map(t => t.translatedText);

          translatedSkills = JSON.parse(JSON.stringify(groupedSkills));
          translatedTexts.forEach((translated, index) => {
            const mapping = textIndexMap.get(index);
            if (mapping) {
              translatedSkills[mapping.skillType][mapping.skillIndex][mapping.field] = translated;
              translatedSkills[mapping.skillType][mapping.skillIndex][`${mapping.field}Original`] = mapping.originalText;
            }
          });
        } catch (err) {
          console.error("Translation error:", err);
          translatedSkills = groupedSkills;
        }
      }
    }

    return res.status(201).json({
      statusCode: 201,
      success: true,
      message: "Skills data retrieved successfully",
      skills: translatedSkills,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      success: false,
      message: "Internal server error",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};


export const audiocreate = async (req, res) => {
  try {
    const { audio_title, skill_id } = req.body;

    if (!audio_title) {
      return res
        .status(400)
        .json({ statusCode: 400, message: "audio_title is required" });
    }
    if (!skill_id) {
      return res
        .status(400)
        .json({ statusCode: 400, message: "skill_id is required" });
    }

    // AWS S3 Configuration
    const s3 = new S3Client({ region: process.env.AWS_REGION });

    // Check if files exist
    if (!req.files || req.files.length === 0) {
      return res
        .status(400)
        .json({ statusCode: 400, message: "No files were uploaded" });
    }

    // Get audio file (first file with fieldname 'audio')
    const audioFile = req.files.find((file) => file.fieldname === "audio");
    if (!audioFile) {
      return res
        .status(400)
        .json({ statusCode: 400, message: "Audio file is required" });
    }

    const audioFileName = `${uuidv4()}${path.extname(audioFile.originalname)}`;

    // Upload audio file to S3
    const uploadParams = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: `careergrowth/skill_development/audio/${audioFileName}`,
      Body: audioFile.buffer,
      ContentType: audioFile.mimetype,
    };

    await s3.send(new PutObjectCommand(uploadParams));

    // Construct audio URL
    const audioUrl = `${process.env.CAREER_GROWTH_BASE_URL}/skill_development/audio/${audioFileName}`;

    let transcriptImageUrl = null;

    // Upload transcript image if provided
    const transcriptImageFile = req.files.find(
      (file) => file.fieldname === "transcript_image"
    );
    if (transcriptImageFile) {
      const transcriptImageName = `${uuidv4()}${path.extname(
        transcriptImageFile.originalname
      )}`;

      await s3.send(
        new PutObjectCommand({
          Bucket: process.env.S3_BUCKET_NAME,
          Key: `careergrowth/skill_development/transcript-images/${transcriptImageName}`,
          Body: transcriptImageFile.buffer,
          ContentType: transcriptImageFile.mimetype,
        })
      );

      transcriptImageUrl = `${process.env.CAREER_GROWTH_BASE_URL}/skill_development/transcript-images/${transcriptImageName}`;
    }

    // Save to MongoDB
    const newAudio = new Audio({
      audio_title,
      skill_id,
      audio: audioUrl,
      transcript_image: transcriptImageUrl,
    });

    const saveAudio = await newAudio.save();

    return res.status(201).json({
      statusCode: 201,
      message: "Audio uploaded successfully!",
      data: saveAudio,
    });
  } catch (error) {
    console.error("Error uploading file:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Failed to upload audio",
      error: error.message,
    });
  }
};

export const getSingleAudio = async (req, res) => {
  try {
    const audio = await Audio.findById(req.params.id);
    if (audio) {
      return res
        .status(200)
        .json({
          statusCode: 201,
          success: "Skill data retrieved Successfully",
          audio: audio.audio,
        });
    } else {
      return res
        .status(404)
        .json({ statusCode: 404, error: "Skill not found" });
    }
  } catch (error) {
    res
      .status(500)
      .json({ error: "Failed to fetch skill", details: error.message });
  }
};

export const getAllAudio = async (req, res) => {
  try {
    const { student_id, skill_id } = req.body;

    if (!student_id || !skill_id) {
      return res.status(400).json({
        statusCode: 400,
        message: "student_id and skill_id are required",
      });
    }

    const student = await studentModel.findById(student_id);
    const langCode = student?.langCode || "en";

    const allAudio = await Audio.find({ skill_id });
    const transcript = await SkillDevelopmentDetail.findOne({ skill_id });
    const image = transcript?.transcript_image || null;

    if (!allAudio.length) {
      return res.status(404).json({
        statusCode: 404,
        error: "No audio found for this skill_id",
      });
    }

    // Prepare for translation
    const originalTitles = allAudio.map(a => a.audio_title || "Untitled");
    let translatedTitles = [...originalTitles];

    if (langCode !== "en" && originalTitles.length) {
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
      } catch (err) {
        console.error("Translation failed:", err.message);
        // Use original titles if translation fails
      }
    }

    const heardAudios = await audio_ProgressModel.find({
      student_id,
      skill_id,
      hear_status: 1,
    });

    const heardAudioIds = new Set(
      heardAudios.map((audio) => audio.audio_id.toString())
    );

    // Final audio formatting
    const updatedAudio = allAudio.map((audio, index) => {
      return {
        ...audio.toObject(),
        hear_status: heardAudioIds.has(audio._id.toString()) ? 1 : 0,
        audio_title_original: originalTitles[index],
        audio_title: translatedTitles[index],
      };
    });

    const testResponse = await SkillDevelopmentTestResponse.findOne({
      studentId: student_id,
      skillId: skill_id,
    });

    const hasQuestions = await skillDevelopmentQuestionCollection
      .findOne({ skillId: skill_id })
      .populate("skillId", "topic_title");

    const showAssessment =
      updatedAudio.every((audio) => audio.hear_status === 1) &&
      hasQuestions &&
      (!testResponse || testResponse.isCompleted === false)
        ? true
        : false;

    const isAssesmentCompleted = testResponse?.isCompleted || false;

    return res.status(200).json({
      statusCode: 201,
      success: "Audio data retrieved successfully",
      audio: updatedAudio,
      skillTitle: hasQuestions?.skillId?.topic_title || "",
      showAssessment,
      transcript_image: image,
      isAssesmentCompleted,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      error: "Failed to fetch audio",
      details: error.message,
    });
  }
};


export const updateAudio = async (req, res) => {
  try {
    const audio_title = req.body;

    // Validate `audio_id`
    if (!audio_title) {
      return res
        .status(400)
        .json({ statusCode: 400, message: "Valid audio_id is required" });
    }

    // Find existing audio record
    const existingAudio = await Audio.findById(req.params.id);
    if (!existingAudio) {
      return res
        .status(404)
        .json({ statusCode: 404, message: "Audio not found" });
    }

    const s3 = new S3Client({ region: process.env.AWS_REGION });
    let audioUrl = existingAudio.audio;

    // If a new audio file is uploaded
    if (req.file) {
      const audioFile = req.file;
      const audioFileName = `${uuidv4()}${path.extname(
        audioFile.originalname
      )}`;

      // Delete old file from S3 if exists
      if (existingAudio.audio) {
        const oldFileKey = existingAudio.audio.split(
          "careergrowth/skill_development/audio/"
        )[1];
        if (oldFileKey) {
          await s3.send(
            new DeleteObjectCommand({
              Bucket: process.env.S3_BUCKET_NAME,
              Key: `careergrowth/skill_development/audio/${oldFileKey}`,
            })
          );
        }
      }

      // Upload new file to S3
      const uploadParams = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `careergrowth/skill_development/audio/${audioFileName}`,
        Body: audioFile.buffer,
        ContentType: audioFile.mimetype,
      };

      await s3.send(new PutObjectCommand(uploadParams));
      audioUrl = `${process.env.PROFILE_IMAGE_BASE_URL}/careergrowth/skill_development/audio/${audioFileName}`;
    }

    // Update audio record
    existingAudio.audio_title = audio_title || existingAudio.audio_title; // Keep existing title if not provided
    existingAudio.audio = audioUrl;

    const updatedAudio = await existingAudio.save();
    res
      .status(200)
      .json({ message: "Audio updated successfully!", audio: updatedAudio });
  } catch (error) {
    res
      .status(500)
      .json({ error: "Failed to update audio", details: error.message });
  }
};

export const removeAudio = async (req, res) => {
  try {
    const skill = await Audio.findByIdAndDelete(req.params.id);
    if (skill) {
      res
        .status(200)
        .json({ statusCode: 201, message: "Audio deleted successfully" });
    } else {
      res.status(404).json({ statusCode: 400, error: "Audio not found" });
    }
  } catch (error) {
    res
      .status(500)
      .json({ error: "Failed to delete Audio", details: error.message });
  }
};

export const pdfcreate = async (req, res) => {
  try {
    const { skill_id, week_number, week_title, pdf_name, skillvideoDescription } = req.body;

    // Validation
    if (!pdf_name) {
      return res.status(400).json({ 
        statusCode: 400, 
        message: "PDF Name is required" 
      });
    }

    if (!skill_id) {
      return res.status(400).json({ 
        statusCode: 400, 
        message: "Skill ID is required" 
      });
    }

    if (!week_number) {
      return res.status(400).json({ 
        statusCode: 400, 
        message: "Week number is required" 
      });
    }

    if (!week_title) {
      return res.status(400).json({ 
        statusCode: 400, 
        message: "Week title is required" 
      });
    }

    if (!req.files || !req.files.pdf_file) {
      return res.status(400).json({ 
        message: "PDF file is required" 
      });
    }

    if (!req.files.video_file) {
      return res.status(400).json({ 
        message: "Video file is required" 
      });
    }

    // S3 Upload Configuration
    const s3 = new S3Client({ region: process.env.AWS_REGION });

    // Upload PDF to S3
    let pdf_url = null;
    const pdfFile = req.files.pdf_file[0];
    const pdfFileName = `${uuidv4()}${path.extname(pdfFile.originalname)}`;

    const pdfUploadParams = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: `careergrowth/skill_development/pdf/${pdfFileName}`,
      Body: pdfFile.buffer,
      ContentType: pdfFile.mimetype,
    };

    await s3.send(new PutObjectCommand(pdfUploadParams));
    pdf_url = `${process.env.CAREER_GROWTH_BASE_URL}/skill_development/pdf/${pdfFileName}`;

    // Upload Video to S3
    let skillvideo = null;
    const videoFile = req.files.video_file[0];
    const videoFileName = `${uuidv4()}${path.extname(videoFile.originalname)}`;

    const videoUploadParams = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: `careergrowth/skill_development/videos/${videoFileName}`,
      Body: videoFile.buffer,
      ContentType: videoFile.mimetype,
    };

    await s3.send(new PutObjectCommand(videoUploadParams));
    skillvideo = `${process.env.CAREER_GROWTH_BASE_URL}/skill_development/videos/${videoFileName}`;

    // Find existing document
    const existingPdfDoc = await Pdf.findOne({ skill_id: skill_id });
    let updatedPdf;

    if (existingPdfDoc) {
      // Check for week conflicts
      const existingWeekWithDifferentTitle = existingPdfDoc.courseContent.find(
        content => content.weekNumber === parseInt(week_number) && 
                  content.weekTitle !== week_title
      );

      if (existingWeekWithDifferentTitle) {
        return res.status(409).json({
          statusCode: 409,
          message: `Week ${week_number} already exists with a different title: "${existingWeekWithDifferentTitle.weekTitle}". Cannot create week ${week_number} with title: "${week_title}"`,
          existingWeekTitle: existingWeekWithDifferentTitle.weekTitle,
          requestedWeekTitle: week_title,
          weekNumber: week_number
        });
      }

      // Check if this exact week exists
      const existingCourseContent = existingPdfDoc.courseContent.find(
        content => content.weekNumber === parseInt(week_number) && 
                  content.weekTitle === week_title
      );

      if (existingCourseContent) {
        // SCENARIO 1: Add PDF to existing week
        const maxPdfOrder = existingCourseContent.pdf.length > 0 
          ? Math.max(...existingCourseContent.pdf.map(p => p.order || 0))
          : -1;
        
        const newPdfOrder = maxPdfOrder + 1;

        const newPdfItem = {
          pdf_name: pdf_name,
          pdf_url: pdf_url,
          skillvideo: skillvideo,
          skillvideoDescription: skillvideoDescription || "",
          order: newPdfOrder,
          status: 1
        };

        // Using ArrayFilters to target exact array element
        updatedPdf = await Pdf.findOneAndUpdate(
          { skill_id: skill_id },
          {
            $push: {
              "courseContent.$[elem].pdf": newPdfItem
            }
          },
          {
            arrayFilters: [{ 
              "elem.weekNumber": parseInt(week_number),
              "elem.weekTitle": week_title
            }],
            new: true
          }
        );

      } else {
        // SCENARIO 2: Create new week in existing document
        const maxCourseOrder = existingPdfDoc.courseContent.length > 0
          ? Math.max(...existingPdfDoc.courseContent.map(c => c.order || 0))
          : -1;
        
        const newCourseOrder = maxCourseOrder + 1;

        const newPdfItem = {
          pdf_name: pdf_name,
          pdf_url: pdf_url,
          skillvideo: skillvideo,
          skillvideoDescription: skillvideoDescription || "",
          order: 0,
          status: 1
        };

        updatedPdf = await Pdf.findOneAndUpdate(
          { skill_id: skill_id },
          {
            $push: {
              courseContent: {
                weekNumber: parseInt(week_number),
                weekTitle: week_title,
                pdf: [newPdfItem],
                order: newCourseOrder
              }
            }
          },
          { new: true }
        );

      }

    } else {
      // SCENARIO 3: Create new document
      const newPdfItem = {
        pdf_name: pdf_name,
        pdf_url: pdf_url,
        skillvideo: skillvideo,
        skillvideoDescription: skillvideoDescription || "",
        order: 0,
        status: 1
      };

      const newPdfDoc = new Pdf({
        skill_id: skill_id,
        courseContent: [{
          weekNumber: parseInt(week_number),
          weekTitle: week_title,
          pdf: [newPdfItem],
          order: 0
        }]
      });
      
      updatedPdf = await newPdfDoc.save();
    }

    if (updatedPdf) {
      const currentWeek = updatedPdf.courseContent.find(
        c => c.weekNumber === parseInt(week_number) && c.weekTitle === week_title
      );

      res.status(201).json({ 
        statusCode: 201, 
        message: "PDF and Video uploaded successfully!",
        data: {
          skill_id: updatedPdf.skill_id,
          weekNumber: parseInt(week_number),
          weekTitle: week_title,
          pdfName: pdf_name,
          pdfUrl: pdf_url,
          videoUrl: skillvideo,
          videoDescription: skillvideoDescription,
          totalWeeks: updatedPdf.courseContent.length,
          currentWeekPdfCount: currentWeek?.pdf.length || 0,
          pdfOrder: currentWeek?.pdf.find(p => p.pdf_name === pdf_name)?.order
        }
      });
    } else {
      res.status(400).json({ message: "Error in PDF and Video upload!" });
    }

  } catch (error) {
    console.error('PDF and Video upload error:', error);
    res.status(500).json({ 
      error: "Failed to upload PDF and Video", 
      details: error.message 
    });
  }
};


export const updatePdfItem = async (req, res) => {
  try {
    const { 
      skill_id, 
      week_number, 
      pdf_item_id, 
      week_title, // Added week_title update
      pdf_name, 
      skillvideoDescription,
      order,
      status 
    } = req.body;

    // Validation
    if (!skill_id) {
      return res.status(400).json({ 
        statusCode: 400, 
        message: "Skill ID is required" 
      });
    }

    if (!week_number) {
      return res.status(400).json({ 
        statusCode: 400, 
        message: "Week number is required" 
      });
    }

    if (!pdf_item_id) {
      return res.status(400).json({ 
        statusCode: 400, 
        message: "PDF Item ID is required" 
      });
    }

    // Find the existing document to get current data
    const existingPdfDoc = await Pdf.findOne({ skill_id: skill_id });
    
    if (!existingPdfDoc) {
      return res.status(404).json({ 
        statusCode: 404, 
        message: "Skill document not found" 
      });
    }

    // Find the specific week
    const weekIndex = existingPdfDoc.courseContent.findIndex(
      content => content.weekNumber === parseInt(week_number)
    );

    if (weekIndex === -1) {
      return res.status(404).json({ 
        statusCode: 404, 
        message: `Week ${week_number} not found` 
      });
    }

    // Find the specific PDF item
    const pdfItemIndex = existingPdfDoc.courseContent[weekIndex].pdf.findIndex(
      item => item._id.toString() === pdf_item_id
    );

    if (pdfItemIndex === -1) {
      return res.status(404).json({ 
        statusCode: 404, 
        message: "PDF item not found" 
      });
    }

    // Get current PDF item data
    const currentPdfItem = existingPdfDoc.courseContent[weekIndex].pdf[pdfItemIndex];
    const currentWeek = existingPdfDoc.courseContent[weekIndex];

    // Prepare update operations array
    const updateOperations = [];

    // Update week title if provided
    if (week_title && week_title !== currentWeek.weekTitle) {
      updateOperations.push({
        updateOne: {
          filter: { 
            _id: existingPdfDoc._id,
            "courseContent.weekNumber": parseInt(week_number)
          },
          update: {
            $set: {
              "courseContent.$.weekTitle": week_title
            }
          }
        }
      });
    }

    // Prepare PDF item update data
    const updateData = {
      pdf_name: pdf_name || currentPdfItem.pdf_name,
      skillvideoDescription: skillvideoDescription !== undefined ? skillvideoDescription : currentPdfItem.skillvideoDescription,
      order: order !== undefined ? parseInt(order) : currentPdfItem.order,
      status: status !== undefined ? parseInt(status) : currentPdfItem.status,
      pdf_url: currentPdfItem.pdf_url,
      skillvideo: currentPdfItem.skillvideo
    };

    // Handle file uploads if provided
    const s3 = new S3Client({ region: process.env.AWS_REGION });

    if (req.files && req.files.pdf_file) {
      const pdfFile = req.files.pdf_file[0];
      const pdfFileName = `${uuidv4()}${path.extname(pdfFile.originalname)}`;

      const pdfUploadParams = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `careergrowth/skill_development/pdf/${pdfFileName}`,
        Body: pdfFile.buffer,
        ContentType: pdfFile.mimetype,
      };

      await s3.send(new PutObjectCommand(pdfUploadParams));
      updateData.pdf_url = `${process.env.CAREER_GROWTH_BASE_URL}/skill_development/pdf/${pdfFileName}`;
    }

    if (req.files && req.files.video_file) {
      const videoFile = req.files.video_file[0];
      const videoFileName = `${uuidv4()}${path.extname(videoFile.originalname)}`;

      const videoUploadParams = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `careergrowth/skill_development/videos/${videoFileName}`,
        Body: videoFile.buffer,
        ContentType: videoFile.mimetype,
      };

      await s3.send(new PutObjectCommand(videoUploadParams));
      updateData.skillvideo = `${process.env.CAREER_GROWTH_BASE_URL}/skill_development/videos/${videoFileName}`;
    }

    // Add PDF item update to operations
    updateOperations.push({
      updateOne: {
        filter: { 
          _id: existingPdfDoc._id,
          "courseContent.weekNumber": parseInt(week_number),
          "courseContent.pdf._id": new mongoose.Types.ObjectId(pdf_item_id)
        },
        update: {
          $set: {
            "courseContent.$[week].pdf.$[pdfItem]": updateData
          }
        },
        arrayFilters: [
          { "week.weekNumber": parseInt(week_number) },
          { "pdfItem._id": new mongoose.Types.ObjectId(pdf_item_id) }
        ]
      }
    });

    // Execute all update operations
    const result = await Pdf.bulkWrite(updateOperations);

    if (result.modifiedCount > 0) {
      // Fetch the updated document
      const updatedPdf = await Pdf.findOne({ skill_id: skill_id });
      
      const updatedWeek = updatedPdf.courseContent.find(
        week => week.weekNumber === parseInt(week_number)
      );
      const updatedPdfItem = updatedWeek.pdf.find(
        item => item._id.toString() === pdf_item_id
      );

      res.status(201).json({ 
        statusCode: 201, 
        message: "PDF item updated successfully!",
        data: {
          skill_id: updatedPdf.skill_id,
          weekNumber: updatedWeek.weekNumber,
          weekTitle: updatedWeek.weekTitle,
          pdfItem: updatedPdfItem
        }
      });
    } else {
      res.status(400).json({ 
        statusCode: 400, 
        message: "No changes made to PDF item" 
      });
    }

  } catch (error) {
    console.error('PDF update error:', error);
    res.status(500).json({ 
      statusCode: 500,
      error: "Failed to update PDF item", 
      details: error.message 
    });
  }
};

export const getOrderStatistics = async (skill_id) => {
  try {
    const pdfDoc = await Pdf.findOne({ skill_id: skill_id });
    
    if (!pdfDoc) {
      return { message: "No document found for this skill" };
    }

    const statistics = {
      totalCourseContents: pdfDoc.courseContent.length,
      courseContents: pdfDoc.courseContent.map(content => ({
        weekNumber: content.weekNumber,
        weekTitle: content.weekTitle,
        courseOrder: content.order,
        totalPdfs: content.pdf.length,
        pdfOrders: content.pdf.map(pdf => ({
          pdfName: pdf.pdf_name,
          order: pdf.order
        }))
      }))
    };

    return statistics;
  } catch (error) {
    console.error('Error getting order statistics:', error);
    return { error: error.message };
  }
};

export const reorderCourseContents = async (skill_id) => {
  try {
    const pdfDoc = await Pdf.findOne({ skill_id: skill_id });
    
    if (!pdfDoc) {
      return { message: "No document found for this skill" };
    }

    // Sort course contents by week number and update orders
    pdfDoc.courseContent.sort((a, b) => a.weekNumber - b.weekNumber);
    
    pdfDoc.courseContent.forEach((content, index) => {
      content.order = index;
      
      // Also reorder PDFs within each course content by their current order
      content.pdf.sort((a, b) => (a.order || 0) - (b.order || 0));
      content.pdf.forEach((pdf, pdfIndex) => {
        pdf.order = pdfIndex;
      });
    });

    const updatedDoc = await pdfDoc.save();
    return updatedDoc;
  } catch (error) {
    console.error('Error reordering course contents:', error);
    return { error: error.message };
  }
};

export const getSinglePdf = async (req, res) => {
  try {
    const readPdf = await Pdf.findById(req.params.id);
    if (readPdf) {
      return res
        .status(200)
        .json({
          statusCode: 201,
          success: "pdf data retrieved Successfully",
          pdf: readPdf,
        });
    } else {
      return res.status(404).json({ statusCode: 404, error: "pdf not found" });
    }
  } catch (error) {
    res
      .status(500)
      .json({ error: "Failed to fetch skill", details: error.message });
  }
};

export const getAllPdf = async (req, res) => {
  try {
    const { student_id, skill_id } = req.body;

    if (!student_id || !skill_id) {
      return res.status(400).json({
        statusCode: 400,
        message: "student_id and skill_id are required",
      });
    }

    const student = await studentModel.findById(student_id);
    const langCode = student?.langCode || "en";

    const Allpdf = await Pdf.find({ skill_id });

    if (!Allpdf.length) {
      return res.status(404).json({
        statusCode: 404,
        error: "No PDFs found for this skill",
      });
    }

    // 🚀 GET OR CREATE COURSE ENROLLMENT TRACKING WITH PDF-LEVEL ACCESS
    let courseEnrollment = await skillDevelopmentHistory.findOne({
      studentId: student_id,
      skillId: skill_id
    });

    // If not enrolled, create enrollment and set up PDF-level access
    if (!courseEnrollment) {
      const currentDate = new Date();
      
      // Create PDF access tracking for all PDFs in sequential order
      const pdfAccess = [];
      let globalOrder = 1;

      // Create a flat array of all PDFs with their metadata, sorted by week and order
      const allPdfItems = [];
      
      Allpdf.forEach(pdfDoc => {
        pdfDoc.courseContent.forEach(week => {
          week.pdf.forEach(pdfItem => {
            allPdfItems.push({
              pdfId: pdfDoc._id,
              weekNumber: week.weekNumber,
              pdfItemId: pdfItem._id,
              pdfOrder: pdfItem.order || 0
            });
          });
        });
      });

      // Sort by week number first, then by pdf order within week
      allPdfItems.sort((a, b) => {
        if (a.weekNumber !== b.weekNumber) {
          return a.weekNumber - b.weekNumber;
        }
        return a.pdfOrder - b.pdfOrder;
      });

      // Create pdfAccess array with sequential global ordering
      allPdfItems.forEach((item) => {
        pdfAccess.push({
          pdfId: item.pdfId,
          weekNumber: item.weekNumber,
          pdfItemId: item.pdfItemId,
          pdfOrder: globalOrder,
          isUnlocked: globalOrder === 1, // Only first PDF is unlocked initially
          unlockedAt: globalOrder === 1 ? currentDate : null
        });
        globalOrder++;
      });

      courseEnrollment = new skillDevelopmentHistory({
        studentId: student_id,
        skillId: skill_id,
        enrollment: currentDate,
        courseStartDate: currentDate,
        status: 'enrolled',
        pdfAccess: pdfAccess
      });

      await courseEnrollment.save();
    }

    // Get user's PDF progress FIRST to determine what should be unlocked
    const userProgress = await PdfProgress.find({
      student_id,
      skill_id,
      pdf_id: { $in: Allpdf.map(pdf => pdf._id) }
    });

    // Create a map for quick lookup of user progress
    const progressMap = new Map();
    const readPdfItemIds = new Set(); // Track all read PDF items
    
    userProgress.forEach(progress => {
      const pdfId = progress.pdf_id.toString();
      const weekProgressMap = new Map();
      
      progress.progress.forEach(weekProg => {
        const pdfReadMap = new Map();
        weekProg.pdfs.forEach(pdfItem => {
          const isRead = pdfItem.read === true;
          pdfReadMap.set(pdfItem.pdf_item_id.toString(), isRead);
          
          // If this PDF item is read, add it to our global read set
          if (isRead) {
            readPdfItemIds.add(pdfItem.pdf_item_id.toString());
          }
        });
        weekProgressMap.set(weekProg.weekNumber, {
          completed: weekProg.completed,
          pdfs: pdfReadMap
        });
      });
      
      progressMap.set(pdfId, weekProgressMap);
    });

    // 🔧 FIX: UPDATE PDF ACCESS BASED ON ACTUAL PROGRESS
    // Sort pdfAccess by pdfOrder to process sequentially
    courseEnrollment.pdfAccess.sort((a, b) => a.pdfOrder - b.pdfOrder);
    
    let shouldSaveCourseEnrollment = false;
    
    // Check each PDF in order and unlock if previous one is read
    for (let i = 0; i < courseEnrollment.pdfAccess.length; i++) {
      const currentPdf = courseEnrollment.pdfAccess[i];
      
      // First PDF should always be unlocked
      if (i === 0) {
        if (!currentPdf.isUnlocked) {
          currentPdf.isUnlocked = true;
          currentPdf.unlockedAt = new Date();
          shouldSaveCourseEnrollment = true;
        }
      } else {
        // For subsequent PDFs, check if previous PDF is read
        const previousPdf = courseEnrollment.pdfAccess[i - 1];
        const isPreviousPdfRead = readPdfItemIds.has(previousPdf.pdfItemId.toString());
        
        // Unlock current PDF if previous is read and current is locked
        if (isPreviousPdfRead && !currentPdf.isUnlocked) {
          currentPdf.isUnlocked = true;
          currentPdf.unlockedAt = new Date();
          shouldSaveCourseEnrollment = true;
        }
        
        // Lock current PDF if previous is not read and current is unlocked (edge case)
        if (!isPreviousPdfRead && currentPdf.isUnlocked && i > 0) {
          // Don't lock if it's already been read
          if (!readPdfItemIds.has(currentPdf.pdfItemId.toString())) {
            currentPdf.isUnlocked = false;
            currentPdf.unlockedAt = null;
            shouldSaveCourseEnrollment = true;
          }
        }
      }
    }
    
    // Save courseEnrollment if any changes were made
    if (shouldSaveCourseEnrollment) {
      await courseEnrollment.save();
    }

    // Create unlock map for quick lookup (use updated data)
    const pdfUnlockMap = new Map();
    courseEnrollment.pdfAccess.forEach(pdfAccess => {
      const key = `${pdfAccess.pdfId}_${pdfAccess.pdfItemId}`;
      pdfUnlockMap.set(key, {
        isUnlocked: pdfAccess.isUnlocked,
        pdfOrder: pdfAccess.pdfOrder,
        unlockedAt: pdfAccess.unlockedAt
      });
    });

    // Prepare titles for translation
    const titlesToTranslate = [];
    const titleMappings = [];

    Allpdf.forEach((pdfDoc, pdfIndex) => {
      if (pdfDoc.pdf_title) {
        titlesToTranslate.push(pdfDoc.pdf_title);
        titleMappings.push({ type: 'pdf_title', pdfIndex });
      }

      pdfDoc.courseContent.forEach((week, weekIndex) => {
        if (week.weekTitle) {
          titlesToTranslate.push(week.weekTitle);
          titleMappings.push({ type: 'week_title', pdfIndex, weekIndex });
        }

        week.pdf.forEach((pdfItem, itemIndex) => {
          if (pdfItem.pdf_name) {
            titlesToTranslate.push(pdfItem.pdf_name);
            titleMappings.push({ type: 'pdf_name', pdfIndex, weekIndex, itemIndex });
          }
        });
      });
    });

    let translatedTexts = [...titlesToTranslate];

    // Translate if needed
    if (langCode !== "en" && titlesToTranslate.length > 0) {
      try {
        const request = {
          parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
          contents: titlesToTranslate,
          mimeType: "text/plain",
          sourceLanguageCode: "en",
          targetLanguageCode: langCode,
        };

        const [response] = await translationClient.translateText(request);
        translatedTexts = response.translations.map((t) => t.translatedText);
      } catch (err) {
        console.error("Translation Failed:", err.message);
      }
    }

    // 🔒 APPLY PDF-LEVEL LOCKING AND TRANSLATIONS
    const updatedPdfs = Allpdf.map((pdfDoc) => {
      const pdfObj = pdfDoc.toObject();
      const pdfId = pdfDoc._id.toString();
      const userPdfProgress = progressMap.get(pdfId) || new Map();

      let totalPdfItems = 0;
      let readPdfItems = 0;

      const updatedCourseContent = pdfObj.courseContent.map((week) => {
        const weekProgress = userPdfProgress.get(week.weekNumber) || { completed: false, pdfs: new Map() };
        
        const updatedPdfItems = week.pdf.map((pdfItem) => {
          const isRead = weekProgress.pdfs.get(pdfItem._id.toString()) || false;
          totalPdfItems++;
          if (isRead) readPdfItems++;

          // 🔑 GET PDF-LEVEL UNLOCK STATUS
          const unlockKey = `${pdfId}_${pdfItem._id}`;
          const unlockInfo = pdfUnlockMap.get(unlockKey) || {
            isUnlocked: false,
            pdfOrder: 999,
            unlockedAt: null
          };

          return {
            ...pdfItem,
            read_status: isRead ? 1 : 0,
            read: isRead,
            // 🔒 ADD PDF-LEVEL LOCKING
            is_locked: !unlockInfo.isUnlocked,
            pdf_order: unlockInfo.pdfOrder,
            unlocked_at: unlockInfo.unlockedAt
          };
        });

        const allPdfsInWeekRead = updatedPdfItems.every(item => item.read_status === 1);
        const weekCompleted = updatedPdfItems.length > 0 ? allPdfsInWeekRead : false;

        return {
          ...week,
          pdf: updatedPdfItems,
          week_completed: weekCompleted
        };
      });

      const overallReadStatus = totalPdfItems > 0 && readPdfItems === totalPdfItems ? 1 : 0;

      return {
        ...pdfObj,
        courseContent: updatedCourseContent,
        read_status: overallReadStatus,
        total_pdf_items: totalPdfItems,
        read_pdf_items: readPdfItems,
        completion_percentage: totalPdfItems > 0 ? Math.round((readPdfItems / totalPdfItems) * 100) : 0
      };
    });

    // Apply translations
    let translationIndex = 0;
    titleMappings.forEach((mapping) => {
      const { type, pdfIndex, weekIndex, itemIndex } = mapping;
      
      if (type === 'pdf_title') {
        updatedPdfs[pdfIndex].pdf_title_original = titlesToTranslate[translationIndex];
        updatedPdfs[pdfIndex].pdf_title = translatedTexts[translationIndex];
      } else if (type === 'week_title') {
        updatedPdfs[pdfIndex].courseContent[weekIndex].weekTitle_original = titlesToTranslate[translationIndex];
        updatedPdfs[pdfIndex].courseContent[weekIndex].weekTitle = translatedTexts[translationIndex];
      } else if (type === 'pdf_name') {
        updatedPdfs[pdfIndex].courseContent[weekIndex].pdf[itemIndex].pdf_name_original = titlesToTranslate[translationIndex];
        updatedPdfs[pdfIndex].courseContent[weekIndex].pdf[itemIndex].pdf_name = translatedTexts[translationIndex];
      }
      
      translationIndex++;
    });

    // Check assessment availability
    let testResponse = await SkillDevelopmentTestResponse.findOne({
      studentId: student_id,
      skillId: skill_id,
    });

    testResponse = testResponse ? testResponse.toObject() : false;

    const hasQuestions = await skillDevelopmentQuestionCollection
      .findOne({ skillId: skill_id })
      .populate("skillId", "topic_title");

    const allPdfsRead = updatedPdfs.every((pdf) => pdf.read_status === 1);
    
    const showAssessment = allPdfsRead && hasQuestions && (!testResponse || testResponse.isCompleted === false);
    const isAssessmentCompleted = testResponse?.isCompleted || false;

    // Translate skill title if needed
    let skillTitle = hasQuestions?.skillId?.topic_title || "";
    let skillTitleOriginal = skillTitle;

    if (langCode !== "en" && skillTitle) {
      try {
        const skillTitleRequest = {
          parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
          contents: [skillTitle],
          mimeType: "text/plain",
          sourceLanguageCode: "en",
          targetLanguageCode: langCode,
        };

        const [skillTitleResponse] = await translationClient.translateText(skillTitleRequest);
        skillTitle = skillTitleResponse.translations[0]?.translatedText || skillTitle;
      } catch (err) {
        console.error("Skill Title Translation Failed:", err.message);
      }
    }

    // Calculate overall progress statistics
    const totalItems = updatedPdfs.reduce((sum, pdf) => sum + pdf.total_pdf_items, 0);
    const readItems = updatedPdfs.reduce((sum, pdf) => sum + pdf.read_pdf_items, 0);
    const overallCompletionPercentage = totalItems > 0 ? Math.round((readItems / totalItems) * 100) : 0;

    // Format userProgress for frontend response
    const formattedUserProgress = userProgress.map(progress => ({
      pdf_id: progress.pdf_id,
      student_id: progress.student_id,
      skill_id: progress.skill_id,
      progress: progress.progress,
      createdAt: progress.createdAt,
      updatedAt: progress.updatedAt
    }));

    // 📊 CALCULATE PDF-LEVEL PROGRESS INFO
    const totalPdfs = courseEnrollment.pdfAccess.length;
    const unlockedPdfs = courseEnrollment.pdfAccess.filter(pdf => pdf.isUnlocked).length;
    const nextLockedPdfOrder = courseEnrollment.pdfAccess.find(pdf => !pdf.isUnlocked)?.pdfOrder || null;

    return res.status(201).json({
      statusCode: 201,
      message: "Skill data retrieved successfully",
      data: {
        pdfs: updatedPdfs,
        skillTitle,
        skillTitleOriginal,
        showAssessment,
        isAssessmentCompleted,
        // userProgress: formattedUserProgress,
        // 🕐 ADD PDF-LEVEL ENROLLMENT TRACKING INFO
        enrollment_info: {
          course_start_date: courseEnrollment.courseStartDate,
          enrollment_date: courseEnrollment.enrollment,
          status: courseEnrollment.status,
          total_pdfs: totalPdfs,
          unlocked_pdfs: unlockedPdfs,
          next_locked_pdf_order: nextLockedPdfOrder
        },
        progress: {
          totalItems,
          readItems,
          completionPercentage: overallCompletionPercentage,
          allPdfsCompleted: allPdfsRead
        },
        language: langCode
      }
    });
  } catch (error) {
    console.error("Error in getAllPdf:", error);
    res.status(500).json({
      statusCode: 500,
      error: "Failed to fetch skill data",
      details: error.message,
    });
  }
};


export const updatePdf = async (req, res) => {
  try {
    const { pdf_title } = req.body;

    if (!pdf_title) {
      return res
        .status(400)
        .json({ statusCode: 400, message: "pdf_title is required" });
    }

    const existingPdf = await Pdf.findById(req.params.id);
    if (!existingPdf) {
      return res
        .status(404)
        .json({ statusCode: 404, message: "PDF not found" });
    }

    let pdf_url = existingPdf.pdf_url;
    const s3 = new S3Client({ region: process.env.AWS_REGION });

    if (req.file) {
      const pdfFile = req.file;
      const pdfFileName = `${uuidv4()}${path.extname(pdfFile.originalname)}`;

      const uploadParams = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `careergrowth/skill_development/pdf/${pdfFileName}`,
        Body: pdfFile.buffer,
        ContentType: pdfFile.mimetype,
      };

      await s3.send(new PutObjectCommand(uploadParams));
      pdf_url = `${process.env.PROFILE_IMAGE_BASE_URL}/careergrowth/skill_development/pdf/${pdfFileName}`;
    }

    existingPdf.pdf_title = pdf_title || existingPdf.pdf_title;
    existingPdf.pdf_url = pdf_url;
    await existingPdf.save();

    res
      .status(200)
      .json({ statusCode: 201, message: "PDF updated successfully!" });
  } catch (error) {
    res
      .status(500)
      .json({ error: "Failed to update PDF", details: error.message });
  }
};

export const removePdf = async (req, res) => {
  try {
    const pdf = await Pdf.findByIdAndDelete(req.params.id);
    if (pdf) {
      res
        .status(200)
        .json({ statusCode: 201, message: "pdf deleted successfully" });
    } else {
      res.status(404).json({ statusCode: 400, error: "pdf not found" });
    }
  } catch (error) {
    res
      .status(500)
      .json({ error: "Failed to delete pdf", details: error.message });
  }
};

export const markPdfAsRead = async (req, res) => {
  try {
    // pdf_id is PDF collection id, pdf_item_id is individual PDF item within a week
    const { skill_id, pdf_id, pdf_item_id } = req.body;

    const weekNumber = parseInt(req.body.weekNumber, 10);

    if (!skill_id || !pdf_id || !weekNumber || !pdf_item_id) {
      return res.status(400).json({
        statusCode: 400,
        message: "skill_id, pdf_id, weekNumber and pdf_item_id are required"
      });
    }

    const sub = req.user?.sub;

    if (!sub) {
      return res.status(401).json({
        statusCode: 401,
        forceLogout: true,
        message: "No sub provided, unauthorized"
      });
    }

    const student = await studentModel.findOne({ cognito_sub: sub });
    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        message: "No Student details found"
      });
    }
    const student_id = student._id;

    // Validate that the PDF document and week exist
    const pdfDoc = await Pdf.findById(pdf_id);
    if (!pdfDoc) {
      return res.status(404).json({
        statusCode: 404,
        message: "PDF document not found"
      });
    }

    // Find the specific week
    const weekData = pdfDoc.courseContent.find(week => week.weekNumber === weekNumber);
    if (!weekData) {
      return res.status(404).json({
        statusCode: 404,
        message: `Week ${weekNumber} not found in PDF document`
      });
    }

    // Validate that the pdf_item_id exists in this week
    const pdfItemExists = weekData.pdf.some(item => item._id.toString() === pdf_item_id);
    if (!pdfItemExists) {
      return res.status(404).json({
        statusCode: 404,
        message: "PDF item not found in the specified week"
      });
    }

    // 🔒 CHECK IF PDF IS UNLOCKED
    let courseEnrollment = await skillDevelopmentHistory.findOne({
      studentId: student_id,
      skillId: skill_id
    });

    if (!courseEnrollment) {
      return res.status(404).json({
        statusCode: 404,
        message: "Course enrollment not found"
      });
    }

    // Find the PDF access record
    const pdfAccessRecord = courseEnrollment.pdfAccess.find(
      access => access.pdfId.toString() === pdf_id && access.pdfItemId.toString() === pdf_item_id
    );

    if (!pdfAccessRecord) {
      return res.status(404).json({
        statusCode: 404,
        message: "PDF access record not found"
      });
    }

    if (!pdfAccessRecord.isUnlocked) {
      return res.status(403).json({
        statusCode: 403,
        message: "This PDF is locked. Complete the previous PDF to unlock it."
      });
    }

    // 🔧 BETTER FIX: Use Mongoose's $push and findOneAndUpdate for atomic operations
    const updateQuery = {
      student_id,
      skill_id,
      pdf_id
    };

    // Try to find existing progress for this specific PDF item
    const existingProgress = await PdfProgress.findOne({
      ...updateQuery,
      'progress.weekNumber': weekNumber,
      'progress.pdfs.pdf_item_id': pdf_item_id
    });

    if (existingProgress) {
      // PDF item already exists, just update it
      await PdfProgress.updateOne(
        {
          ...updateQuery,
          'progress.weekNumber': weekNumber,
          'progress.pdfs.pdf_item_id': pdf_item_id
        },
        {
          $set: {
            'progress.$.pdfs.$[elem].read': true,
            'progress.$.pdfs.$[elem].readAt': new Date()
          }
        },
        {
          arrayFilters: [{ 'elem.pdf_item_id': pdf_item_id }]
        }
      );
    } else {
      // Check if week exists
      const weekExists = await PdfProgress.findOne({
        ...updateQuery,
        'progress.weekNumber': weekNumber
      });

      if (weekExists) {
        // Week exists, add PDF item to it
        await PdfProgress.updateOne(
          {
            ...updateQuery,
            'progress.weekNumber': weekNumber
          },
          {
            $push: {
              'progress.$.pdfs': {
                pdf_item_id: new mongoose.Types.ObjectId(pdf_item_id),
                read: true,
                readAt: new Date()
              }
            }
          }
        );
      } else {
        // Week doesn't exist, create it with the PDF item
        await PdfProgress.updateOne(
          updateQuery,
          {
            $push: {
              progress: {
                weekNumber,
                completed: false,
                pdfs: [{
                  pdf_item_id: new mongoose.Types.ObjectId(pdf_item_id),
                  read: true,
                  readAt: new Date()
                }]
              }
            }
          },
          { upsert: true }
        );
      }
    }

    // Now get the updated document to work with
    let userProgress = await PdfProgress.findOne(updateQuery);

    // Find the week progress for completion check
    const weekProgress = userProgress.progress.find(
      (w) => w.weekNumber === weekNumber
    );
    
    // Get all PDF item IDs for this week from the original document
    const allPdfItemIdsInWeek = weekData.pdf.map(item => item._id.toString());
    
    // Check if all PDFs in this week are marked as read
    const readPdfItems = weekProgress?.pdfs.filter(p => p.read === true) || [];
    const readPdfItemIds = readPdfItems.map(p => p.pdf_item_id.toString());
    
    // Week is completed only if ALL PDF items in the week are marked as read
    const allPdfItemsRead = allPdfItemIdsInWeek.every(itemId => 
      readPdfItemIds.includes(itemId)
    );
    
    // Update week completion status
    if (weekProgress && weekProgress.completed !== allPdfItemsRead) {
      await PdfProgress.updateOne(
        {
          student_id,
          skill_id,
          pdf_id,
          'progress.weekNumber': weekNumber
        },
        {
          $set: {
            'progress.$.completed': allPdfItemsRead
          }
        }
      );
      
      // Update the local object for response
      weekProgress.completed = allPdfItemsRead;
    }

    // 🔓 UNLOCK NEXT PDF IF THIS ONE WASN'T READ BEFORE
    // Check if this PDF was already read by looking in the current database state
    const wasAlreadyRead = readPdfItemIds.includes(pdf_item_id);
    
    if (!wasAlreadyRead) {
      const currentPdfOrder = pdfAccessRecord.pdfOrder;
      const nextPdfOrder = currentPdfOrder + 1;
      
      // Find the next PDF to unlock
      const nextPdfIndex = courseEnrollment.pdfAccess.findIndex(
        access => access.pdfOrder === nextPdfOrder
      );
      
      if (nextPdfIndex !== -1 && !courseEnrollment.pdfAccess[nextPdfIndex].isUnlocked) {
        courseEnrollment.pdfAccess[nextPdfIndex].isUnlocked = true;
        courseEnrollment.pdfAccess[nextPdfIndex].unlockedAt = new Date();
      }
    }

    // Update skill history status
    if (courseEnrollment.status === 'enrolled') {
      courseEnrollment.status = 'active';
    }
    courseEnrollment.lastAccessedDate = new Date();
    
    // 🔧 FIX: Check skill completion AFTER saving progress
    const isSkillCompleted = await checkSkillCompletion(student_id, skill_id);
    
    if (isSkillCompleted && courseEnrollment.status !== 'completed') {
      courseEnrollment.status = 'completed';
    }
    
    // Save the course enrollment with updated status
    await courseEnrollment.save();

    // 🔧 FIX: Calculate progress using in-memory data (no database refresh needed)
    const allWeeksInPdf = pdfDoc.courseContent;
    let totalPdfItemsInDocument = 0;
    let readPdfItemsInDocument = 0;

    allWeeksInPdf.forEach(week => {
      totalPdfItemsInDocument += week.pdf.length;
      
      // Use the current userProgress (in memory) which has the latest changes
      const weekProgressData = userProgress.progress.find(w => w.weekNumber === week.weekNumber);
      if (weekProgressData) {
        const readItemsInWeek = weekProgressData.pdfs.filter(p => p.read === true).length;
        readPdfItemsInDocument += readItemsInWeek;
      }
    });

    const documentCompletionPercentage = totalPdfItemsInDocument > 0 
      ? Math.round((readPdfItemsInDocument / totalPdfItemsInDocument) * 100) 
      : 0;

    const isDocumentCompleted = documentCompletionPercentage === 100;

    // Get the updated PDF item progress using in-memory data
    const finalPdfItemProgress = weekProgress.pdfs.find(
      (p) => p.pdf_item_id.toString() === pdf_item_id.toString()
    );

    // Calculate next unlocked PDF info
    const totalPdfs = courseEnrollment.pdfAccess.length;
    const unlockedPdfs = courseEnrollment.pdfAccess.filter(pdf => pdf.isUnlocked).length;
    const nextLockedPdf = courseEnrollment.pdfAccess.find(pdf => !pdf.isUnlocked);

    res.status(201).json({
      statusCode: 201,
      message: "PDF marked as read successfully",
      data: {
        weekNumber,
        weekCompleted: weekProgress.completed,
        documentProgress: {
          totalItems: totalPdfItemsInDocument,
          readItems: readPdfItemsInDocument,
          completionPercentage: documentCompletionPercentage,
          isCompleted: isDocumentCompleted
        },
        skillProgress: {
          isSkillCompleted: isSkillCompleted,
          skillStatus: courseEnrollment.status,
          totalPdfs: totalPdfs,
          unlockedPdfs: unlockedPdfs,
          nextLockedPdfOrder: nextLockedPdf?.pdfOrder || null
        },
        pdfItem: {
          pdf_item_id,
          read: finalPdfItemProgress?.read ?? true,
          readAt: finalPdfItemProgress?.readAt ?? new Date()
        },
        weekProgress: {
          totalPdfItemsInWeek: allPdfItemIdsInWeek.length,
          readPdfItemsInWeek: readPdfItemIds.length,
          weekCompletionPercentage: Math.round((readPdfItemIds.length / allPdfItemIdsInWeek.length) * 100)
        }
      }
    });
  } catch (error) {
    console.error("Error in markPdfAsRead:", error);
    res.status(500).json({
      statusCode: 500,
      error: "Failed to mark PDF as read",
      details: error.message
    });
  }
};

// Helper function to check if the entire skill is completed
const checkSkillCompletion = async (student_id, skill_id) => {
  try {
    // Get all PDF documents for this skill
    const allPdfDocuments = await Pdf.find({ skill_id }).select('courseContent');
    
    if (allPdfDocuments.length === 0) {
      return false; // No PDFs means skill can't be completed
    }

    // Calculate total PDF items across all documents
    let totalPdfItemsInSkill = 0;
    const allPdfItemsInSkill = [];

    allPdfDocuments.forEach(pdfDoc => {
      pdfDoc.courseContent.forEach(week => {
        week.pdf.forEach(pdfItem => {
          totalPdfItemsInSkill++;
          allPdfItemsInSkill.push({
            pdf_id: pdfDoc._id,
            weekNumber: week.weekNumber,
            pdf_item_id: pdfItem._id.toString()
          });
        });
      });
    });

    // Get all user progress for this skill
    const allUserProgress = await PdfProgress.find({
      student_id,
      skill_id
    });

    // Count how many PDF items are marked as read
    let readPdfItemsInSkill = 0;

    allPdfItemsInSkill.forEach(skillPdfItem => {
      // Find the progress document for this PDF
      const progressDoc = allUserProgress.find(
        up => up.pdf_id.toString() === skillPdfItem.pdf_id.toString()
      );
      
      if (progressDoc) {
        // Find the week progress
        const weekProgress = progressDoc.progress.find(
          wp => wp.weekNumber === skillPdfItem.weekNumber
        );
        
        if (weekProgress) {
          // Check if this specific PDF item is marked as read
          const pdfItemProgress = weekProgress.pdfs.find(
            p => p.pdf_item_id.toString() === skillPdfItem.pdf_item_id
          );
          
          if (pdfItemProgress && pdfItemProgress.read === true) {
            readPdfItemsInSkill++;
          }
        }
      }
    });

    // Skill is completed if ALL PDF items across ALL documents are read
    const isCompleted = totalPdfItemsInSkill > 0 && readPdfItemsInSkill === totalPdfItemsInSkill;
    
  

    return isCompleted;

  } catch (error) {
    console.error("Error checking skill completion:", error);
    return false;
  }
};

export const markAudioAsHeard = async (req, res) => {
  try {
    const { student_id, skill_id, audio_id } = req.body;

    if (!student_id || !skill_id || !audio_id) {
      return res
        .status(400)
        .json({
          statusCode: 400,
          message: "student_id, skill_id, and audio_id are required",
        });
    }

    // Check if this audio is already marked as heard
    const existingProgress = await audio_ProgressModel.findOne({
      student_id,
      skill_id,
      audio_id,
    });

    if (existingProgress) {
      // If it's already marked as heard, update the timestamp
      existingProgress.hear_status = 1;
      existingProgress.updatedAt = new Date();
      await existingProgress.save();

      return res.status(200).json({
        statusCode: 201,
        message: "Audio status updated successfully",
        progress: existingProgress,
      });
    }

    // If it's not already marked, create a new progress entry
    const newProgress = new audio_ProgressModel({
      student_id,
      skill_id,
      audio_id,
      hear_status: 1,
    });

    await newProgress.save();

     const existingHistory = await skillDevelopmentHistory.findOne({
      studentId: student_id,
      skillId: skill_id
    })

    if (!existingHistory) {
      const AddToHistory = new skillDevelopmentHistory({
        studentId: student_id,
        skillId: skill_id
      })

      await AddToHistory.save()
    }

    return res.status(201).json({
      statusCode: 201,
      message: "Audio marked as heard successfully",
      progress: newProgress,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      error: "Failed to mark audio as heard",
      details: error.message,
    });
  }
};

export const courseStatus = async (req, res) => {
  try {
    const sub = req.user.sub;

    if (!sub) {
      return res.status(401).json({
        statusCode: 400,
        forceLogout: true,
        message: "No sub provided, unAuthorized",
      });
    }

    const student = await studentModel.findOne({ cognito_sub: sub });
    if (!student) {
      return res.status(400).json({
        statusCode: 400,
        message: "No Student details found",
      });
    }

    const studentId = student._id;
    const studentSkills = await skillDevelopmentHistory.find({ studentId });
    
    if (studentSkills.length === 0) {
      let message = "No course started yet";

      if (student.langCode && student.langCode !== "en") {
        try {
          const request = {
            parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
            contents: [message],
            mimeType: "text/plain",
            sourceLanguageCode: "en",
            targetLanguageCode: student.langCode,
          };

          const [response] = await translationClient.translateText(request);
          message = response.translations[0].translatedText || message;
        } catch (err) {
          console.error("Translation error (course message):", err.message);
        }
      }

      return res.status(400).json({
        statusCode: 400,
        message: message
      });
    }

    const skillIds = studentSkills.map(record => record.skillId);
    const translationTexts = [];
    const translationMap = [];

    // Extract filters from both request body and query parameters
    // Priority: Body > Query Params
    const { 
      courseCompleted, 
      skillName, 
      dateFilter,
      startDate,
      endDate,
      progressType
    } = {
      ...req.query,  // First take from query params
      ...req.body    // Then override with body (body has higher priority)
    };

    // Convert string booleans to actual booleans for query params
    const getBooleanValue = (value) => {
      if (value === 'true') return true;
      if (value === 'false') return false;
      return value;
    };

    const processedCourseCompleted = getBooleanValue(courseCompleted);

    // Date filtering function
    const getDateRange = (filterType, customStart, customEnd) => {
      const now = new Date();
      let start, end;

      switch (filterType) {
        case 'today':
          start = new Date(now.setHours(0, 0, 0, 0));
          end = new Date(now.setHours(23, 59, 59, 999));
          break;
        case 'week':
          start = new Date(now.setDate(now.getDate() - now.getDay()));
          start.setHours(0, 0, 0, 0);
          end = new Date(now.setDate(now.getDate() - now.getDay() + 6));
          end.setHours(23, 59, 59, 999);
          break;
        case 'month':
          start = new Date(now.getFullYear(), now.getMonth(), 1);
          end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
          end.setHours(23, 59, 59, 999);
          break;
        case 'year':
          start = new Date(now.getFullYear(), 0, 1);
          end = new Date(now.getFullYear(), 11, 31);
          end.setHours(23, 59, 59, 999);
          break;
        case 'custom':
          if (customStart && customEnd) {
            start = new Date(customStart);
            end = new Date(customEnd);
            end.setHours(23, 59, 59, 999);
          }
          break;
        default:
          return null;
      }
      return { start, end };
    };

    const progressData = await Promise.all(skillIds.map(async (skillId, index) => {
      if (!mongoose.Types.ObjectId.isValid(skillId)) return null;

      const skill = await SkillDevelopment.findById(skillId).select("topic_title createdAt");
      if (!skill) return null;

      const skillNameOriginal = skill.topic_title || "Unknown Skill";
      translationTexts.push(skillNameOriginal);
      translationMap.push({ index });

      const pdfProgress = await calculatePdfProgress(studentId, skillId);

      const testResponse = await SkillDevelopmentTestResponse.findOne({
        studentId,
        skillId,
      });

      // Get course activity history for date filtering
      const courseHistory = await skillDevelopmentHistory.findOne({
        studentId,
        skillId
      });

      return {
        skillId,
        skillName: skillNameOriginal,
        skillNameOriginal,
        pdfProgress,
        totalProgress: pdfProgress.completedPercentage,
        courseCompleted: testResponse?.isCompleted === true,
        lastAccessed: courseHistory?.updatedAt || courseHistory?.createdAt || skill.createdAt,
        createdAt: skill.createdAt
      };
    }));

    let filteredData = progressData.filter(Boolean);

    // Apply course completion filter
    if (processedCourseCompleted !== undefined) {
      filteredData = filteredData.filter(item => item.courseCompleted === processedCourseCompleted);
    }

    // Apply progress type filter
    if (progressType) {
      switch (progressType) {
        case 'completed':
          filteredData = filteredData.filter(item => item.courseCompleted === true);
          break;
        case 'in-progress':
          filteredData = filteredData.filter(item => 
            item.courseCompleted === false && item.totalProgress > 0
          );
          break;
        case 'not-started':
          filteredData = filteredData.filter(item => item.totalProgress === 0);
          break;
        // 'all' - no filtering needed
      }
    }

    // Apply skill name search filter
    if (skillName) {
      const nameLower = skillName.toLowerCase();
      filteredData = filteredData.filter(item =>
        item.skillNameOriginal.toLowerCase().includes(nameLower)
      );
    }

    // Apply date filter
    if (dateFilter) {
      const dateRange = getDateRange(dateFilter, startDate, endDate);
      if (dateRange) {
        filteredData = filteredData.filter(item => {
          const itemDate = new Date(item.lastAccessed);
          return itemDate >= dateRange.start && itemDate <= dateRange.end;
        });
      }
    }

    // Translation (if not English)
    if (student.langCode && student.langCode !== "en" && translationTexts.length) {
      try {
        const request = {
          parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
          contents: translationTexts,
          mimeType: "text/plain",
          sourceLanguageCode: "en",
          targetLanguageCode: student.langCode,
        };

        const [response] = await translationClient.translateText(request);
        const translatedTexts = response.translations.map(t => t.translatedText);

        translatedTexts.forEach((translated, i) => {
          const index = translationMap[i].index;
          if (filteredData[index]) {
            filteredData[index].skillName = translated;
          }
        });
      } catch (err) {
        console.error("Translation error:", err.message);
      }
    }

    return res.status(201).json({
      statusCode: 201 ,
      message: "Progress fetched successfully",
      data: filteredData,
      filtersApplied: {
        dateFilter: dateFilter || null,
        skillName: skillName || null,
        courseCompleted: processedCourseCompleted,
        progressType: progressType || null,
        totalResults: filteredData.length,
        source: req.body && Object.keys(req.body).length > 0 ? 'body' : 'query'
      }
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      statusCode: 500,
      msg: "Server error",
      error: error.message || error,
    });
  }
};


// Helper function to calculate PDF progress based on new schema
const calculatePdfProgress = async (studentId, skillId) => {
  try {
    // Get all PDF documents for this skill with their course content
    const pdfDocuments = await Pdf.find({ skill_id: skillId }).select('courseContent');
    
  
    if (pdfDocuments.length === 0) {
      return {
        totalPdfs: 0,
        completedPdfs: 0,
        remainingPdfs: 0,
        completedPercentage: 0,
        remainingPercentage: 0,
        weeklyProgress: []
      };
    }

    // Calculate total PDF items from all documents and organize by week
    let totalPdfItems = 0;
    const weekStructure = new Map(); // Map to store week data

    // Process all PDF documents to get the complete week structure
    pdfDocuments.forEach((pdfDoc, docIndex) => {
      
      if (pdfDoc.courseContent && Array.isArray(pdfDoc.courseContent)) {
        pdfDoc.courseContent.forEach((week, weekIndex) => {
          
          const weekNum = week.weekNumber || (weekIndex + 1); // fallback to index + 1 if weekNumber is missing
          
          if (!weekStructure.has(weekNum)) {
            weekStructure.set(weekNum, {
              weekNumber: weekNum,
              weekTitle: week.weekTitle || `Week ${weekNum}`,
              totalPdfs: 0,
              pdfItems: []
            });
          }
          
          const weekData = weekStructure.get(weekNum);
          
          if (week.pdf && Array.isArray(week.pdf)) {
            week.pdf.forEach((pdfItem, pdfIndex) => {
              weekData.totalPdfs += 1;
              totalPdfItems += 1;
              weekData.pdfItems.push({
                pdf_item_id: pdfItem._id,
                pdf_name: pdfItem.pdf_name,
                order: pdfItem.order || pdfIndex
              });
            });
          } else {
            console.log(`    No PDFs found in week ${weekNum}`);
          }
        });
      } else {
        console.log(`  No courseContent found in PDF document ${docIndex + 1}`);
      }
    });


    // Get user's progress for all PDFs in this skill
    const userPdfProgresses = await PdfProgress.find({
      student_id: studentId,
      skill_id: skillId
    });


    let completedPdfItems = 0;
    const weeklyProgress = [];

    // Process each week and calculate progress
    Array.from(weekStructure.values()).sort((a, b) => a.weekNumber - b.weekNumber).forEach(week => {
      let weekCompletedPdfs = 0;
      let weekTotalPdfs = week.totalPdfs;


      // Check progress for each PDF item in this week
      week.pdfItems.forEach(pdfItem => {
        // Look for user progress for this specific PDF item across all PDF documents
        let isRead = false;
        
        userPdfProgresses.forEach(progress => {
          const weekProgress = progress.progress.find(wp => wp.weekNumber === week.weekNumber);
          if (weekProgress) {
            const pdfItemProgress = weekProgress.pdfs.find(p => 
              p.pdf_item_id.toString() === pdfItem.pdf_item_id.toString()
            );
            if (pdfItemProgress && pdfItemProgress.read) {
              isRead = true;
            }
          }
        });

        if (isRead) {
          weekCompletedPdfs += 1;
          completedPdfItems += 1;
        }
      });

      // Check if entire week is completed
      const isWeekCompleted = weekTotalPdfs > 0 && weekCompletedPdfs === weekTotalPdfs;
      
      const weekData = {
        weekNumber: week.weekNumber,
        weekTitle: week.weekTitle,
        completed: isWeekCompleted,
        totalPdfs: weekTotalPdfs,
        completedPdfs: weekCompletedPdfs,
        completedPercentage: weekTotalPdfs > 0 ? Math.round((weekCompletedPdfs / weekTotalPdfs) * 10000) / 100 : 0,
        remainingPdfs: weekTotalPdfs - weekCompletedPdfs,
        isWeekCompleted: isWeekCompleted
      };
      
      weeklyProgress.push(weekData);
    });

    // Calculate overall percentages
    const completedPercentage = totalPdfItems > 0 ? Math.round((completedPdfItems / totalPdfItems) * 10000) / 100 : 0;
    const remainingPercentage = 100 - completedPercentage;

    return {
      totalPdfs: totalPdfItems,
      completedPdfs: completedPdfItems,
      remainingPdfs: totalPdfItems - completedPdfItems,
      completedPercentage,
      remainingPercentage,
      weeklyProgress
    };

  } catch (error) {
    console.error("Error calculating PDF progress:", error);
    return {
      totalPdfs: 0,
      completedPdfs: 0,
      remainingPdfs: 0,
      completedPercentage: 0,
      remainingPercentage: 0,
      weeklyProgress: []
    };
  }
};

// Alternative helper function for more detailed week-by-week progress
const calculateDetailedPdfProgress = async (studentId, skillId) => {
  try {
    // Get all PDFs for this skill grouped by week
    const allPdfs = await Pdf.find({ skill_id: skillId }).select('_id week_number');
    
    if (allPdfs.length === 0) {
      return {
        totalPdfs: 0,
        completedPdfs: 0,
        remainingPdfs: 0,
        completedPercentage: 0,
        remainingPercentage: 0,
        weeklyBreakdown: []
      };
    }

    // Group PDFs by week
    const pdfsByWeek = allPdfs.reduce((acc, pdf) => {
      const week = pdf.week_number || 1;
      if (!acc[week]) acc[week] = [];
      acc[week].push(pdf._id);
      return acc;
    }, {});

    // Get user progress for this skill
    const userProgresses = await PdfProgress.find({
      student_id: studentId,
      skill_id: skillId
    });

    let totalItems = 0;
    let completedItems = 0;
    const weeklyBreakdown = [];

    // Process each week
    for (const [weekNumber, pdfIds] of Object.entries(pdfsByWeek)) {
      const week = parseInt(weekNumber);
      let weekCompleted = 0;
      let weekTotal = 0;

      // Find progress for PDFs in this week
      for (const pdfId of pdfIds) {
        const pdfProgress = userProgresses.find(up => up.pdf_id.toString() === pdfId.toString());
        
        if (pdfProgress) {
          const weekProgress = pdfProgress.progress.find(wp => wp.weekNumber === week);
          if (weekProgress) {
            weekTotal += weekProgress.pdfs.length;
            weekCompleted += weekProgress.pdfs.filter(pdf => pdf.read).length;
          }
        }
      }

      totalItems += weekTotal;
      completedItems += weekCompleted;

      weeklyBreakdown.push({
        weekNumber: week,
        totalPdfs: weekTotal,
        completedPdfs: weekCompleted,
        completedPercentage: weekTotal > 0 ? Math.round((weekCompleted / weekTotal) * 10000) / 100 : 0,
        isWeekCompleted: weekTotal > 0 && weekCompleted === weekTotal
      });
    }

    // Sort weeks by number
    weeklyBreakdown.sort((a, b) => a.weekNumber - b.weekNumber);

    const completedPercentage = totalItems > 0 ? Math.round((completedItems / totalItems) * 10000) / 100 : 0;

    return {
      totalPdfs: totalItems,
      completedPdfs: completedItems,
      remainingPdfs: totalItems - completedItems,
      completedPercentage,
      remainingPercentage: 100 - completedPercentage,
      weeklyBreakdown
    };

  } catch (error) {
    console.error("Error calculating detailed PDF progress:", error);
    return {
      totalPdfs: 0,
      completedPdfs: 0,
      remainingPdfs: 0,
      completedPercentage: 0,
      remainingPercentage: 0,
      weeklyBreakdown: []
    };
  }
};
export const getAudioCompletionPercentageforParent = async (req, res) => {
  try {
    const { studentId } = req.body;

    if (!studentId) {
      return res.status(400).json({
        statusCode: 400,
        message: "Student ID is required.",
      });
    }

    const student = await studentModel.findById(studentId);
    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        message: "No Student details found.",
      });
    }

    const studentSkills = await skillDevelopmentHistory.find({ studentId });

    if (studentSkills.length === 0) {
      return res.status(400).json({
        statusCode: 400,
        message: "No course started yet",
      });
    }

    const skillIds = studentSkills.map(record => record.skillId);

    const progressData = await Promise.all(skillIds.map(async (skillId) => {
      if (!mongoose.Types.ObjectId.isValid(skillId)) return null;

      const skill = await SkillDevelopment.findById(skillId).select("topic_title");
      if (!skill) return null;

      const skillName = skill.topic_title || "Unknown Skill";

      const totalAudios = await Audio.countDocuments({ skill_id: skillId });
      const completedAudios = await audio_ProgressModel.countDocuments({
        student_id: studentId,
        skill_id: skillId,
        hear_status: 1,
      });

      const totalPdfs = await Pdf.countDocuments({ skill_id: skillId });
      const completedPdfs = await pdfprogressModel.countDocuments({
        student_id: studentId,
        skill_id: skillId,
        read_status: "1",
      });

      const testResponse = await SkillDevelopmentTestResponse.findOne({
        studentId,
        skillId,
      });

      return {
        skillId,
        skillName,
        audioProgress: {
          totalAudios,
          completedAudios,
          remainingAudios: totalAudios - completedAudios,
          completedPercentage: totalAudios > 0
            ? Math.round((completedAudios / totalAudios) * 10000) / 100
            : 0,
        },
        pdfProgress: {
          totalPdfs,
          completedPdfs,
          remainingPdfs: totalPdfs - completedPdfs,
          completedPercentage: totalPdfs > 0
            ? Math.round((completedPdfs / totalPdfs) * 10000) / 100
            : 0,
        },
        totalProgress: Math.round(Math.max(
          totalAudios > 0 ? (completedAudios / totalAudios) * 100 : 0,
          totalPdfs > 0 ? (completedPdfs / totalPdfs) * 100 : 0
        ) * 100) / 100,
        courseCompleted: testResponse?.isCompleted === true,
      };
    }));

    const filteredData = progressData.filter(Boolean);

    return res.status(200).json({
      status: true,
      statusCode: 201,
      msg: "Progress fetched successfully",
      data: filteredData,
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      status: false,
      statusCode: 500,
      msg: "Server error",
      error: error.message || error,
    });
  }
};

export const createVideoCollection = async (req, res) => {
  try {
    const { skill_id, week_number, week_title, video_name } = req.body;

    // Validation
    if (!video_name) {
      return res.status(400).json({ 
        statusCode: 400, 
        message: "Video Name is required" 
      });
    }

    if (!skill_id) {
      return res.status(400).json({ 
        statusCode: 400, 
        message: "Skill ID is required" 
      });
    }

    if (!week_number) {
      return res.status(400).json({ 
        statusCode: 400, 
        message: "Week number is required" 
      });
    }

    if (!week_title) {
      return res.status(400).json({ 
        statusCode: 400, 
        message: "Week title is required" 
      });
    }

    // Video description validation removed

    if (!req.file) {
      return res.status(400).json({ 
        statusCode: 400,
        message: "Video file is required" 
      });
    }

    // S3 Upload for Video
    let video_url = null;
    const s3 = new S3Client({ region: process.env.AWS_REGION });
    const videoFile = req.file;
    const videoFileName = `${uuidv4()}${path.extname(videoFile.originalname)}`;

    const uploadParams = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: `careergrowth/skill_development/videos/${videoFileName}`,
      Body: videoFile.buffer,
      ContentType: videoFile.mimetype,
    };

    await s3.send(new PutObjectCommand(uploadParams));
    video_url = `${process.env.CAREER_GROWTH_BASE_URL}/skill_development/videos/${videoFileName}`;

    // Find existing document
    const existingVideoDoc = await SkillDevelopmentVideo.findOne({ skill_id: skill_id });
    let updatedVideo;

    if (existingVideoDoc) {
      // Check for week conflicts
      const existingWeekWithDifferentTitle = existingVideoDoc.courseContent.find(
        content => content.weekNumber === parseInt(week_number) && 
                  content.weekTitle !== week_title
      );

      if (existingWeekWithDifferentTitle) {
        return res.status(409).json({
          statusCode: 409,
          message: `Week ${week_number} already exists with a different title: "${existingWeekWithDifferentTitle.weekTitle}". Cannot create week ${week_number} with title: "${week_title}"`,
          existingWeekTitle: existingWeekWithDifferentTitle.weekTitle,
          requestedWeekTitle: week_title,
          weekNumber: week_number
        });
      }

      // Check if this exact week exists
      const existingCourseContent = existingVideoDoc.courseContent.find(
        content => content.weekNumber === parseInt(week_number) && 
                  content.weekTitle === week_title
      );

      if (existingCourseContent) {
        // SCENARIO 1: Add Video to existing week
        const maxVideoOrder = existingCourseContent.video.length > 0 
          ? Math.max(...existingCourseContent.video.map(v => v.order || 0))
          : -1;
        
        const newVideoOrder = maxVideoOrder + 1;

        const newVideoItem = {
          video_name: video_name,
          video_url: video_url,
          video_description: "", // Empty string since field is removed
          order: newVideoOrder,
          status: 1
        };

        updatedVideo = await SkillDevelopmentVideo.findOneAndUpdate(
          { skill_id: skill_id },
          {
            $push: {
              "courseContent.$[elem].video": newVideoItem
            }
          },
          {
            arrayFilters: [{ 
              "elem.weekNumber": parseInt(week_number),
              "elem.weekTitle": week_title
            }],
            new: true
          }
        );

      } else {
        // SCENARIO 2: Create new week in existing document
        const maxCourseOrder = existingVideoDoc.courseContent.length > 0
          ? Math.max(...existingVideoDoc.courseContent.map(c => c.order || 0))
          : -1;
        
        const newCourseOrder = maxCourseOrder + 1;

        const newVideoItem = {
          video_name: video_name,
          video_url: video_url,
          video_description: "", 
          order: 0,
          status: 1
        };

        updatedVideo = await SkillDevelopmentVideo.findOneAndUpdate(
          { skill_id: skill_id },
          {
            $push: {
              courseContent: {
                weekNumber: parseInt(week_number),
                weekTitle: week_title,
                video: [newVideoItem],
                order: newCourseOrder
              }
            }
          },
          { new: true }
        );
      }

    } else {
     
      const newVideoItem = {
        video_name: video_name,
        video_url: video_url,
        video_description: "",
        order: 0,
        status: 1
      };

      const newVideoDoc = new SkillDevelopmentVideo({
        skill_id: skill_id,
        courseContent: [{
          weekNumber: parseInt(week_number),
          weekTitle: week_title,
          video: [newVideoItem],
          order: 0
        }]
      });
      
      updatedVideo = await newVideoDoc.save();
    }

    if (updatedVideo) {
      const currentWeek = updatedVideo.courseContent.find(
        c => c.weekNumber === parseInt(week_number) && c.weekTitle === week_title
      );

      res.status(201).json({ 
        statusCode: 201, 
        message: "Video uploaded successfully!",
        data: {
          skill_id: updatedVideo.skill_id,
          weekNumber: parseInt(week_number),
          weekTitle: week_title,
          videoName: video_name,
          videoUrl: video_url,
          totalWeeks: updatedVideo.courseContent.length,
          currentWeekVideoCount: currentWeek?.video.length || 0,
          videoOrder: currentWeek?.video.find(v => v.video_name === video_name)?.order
        }
      });
    } else {
      res.status(400).json({ message: "Error in video upload!" });
    }

  } catch (error) {
    console.error('Video upload error:', error);
    res.status(500).json({ 
      statusCode: 500,
      error: "Failed to upload video", 
      details: error.message 
    });
  }
};

export const addVideosInCollection = async (req, res) => {
  try {
    const { title_id, subtitle_name, description, video_order } = req.body;
 
    if (!req.file) {
      return res.status(400).json({
        statusCode: 400,
        message: "Video file is required",
      });
    }

    const file = req.file;

    const videoFileName = `${uuidv4()}${path.extname(file.originalname)}`;
    const uploadParams = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: `careergrowth/skill_development/videos/${videoFileName}`,
      Body: file.buffer,
      ContentType: file.mimetype,
    };

    await s3.send(new PutObjectCommand(uploadParams));

    const videoUrl = `${process.env.CAREER_GROWTH_BASE_URL}/skill_development/videos/${videoFileName}`;

    // Save the buffer to a temp file to get its duration
    const tempPath = `./tmp/${videoFileName}`;
    fs.writeFileSync(tempPath, file.buffer);
    
  

    const durationSeconds = await getVideoDurationInSeconds(tempPath);
    fs.unlinkSync(tempPath); // Clean up

    const minutes = Math.floor(durationSeconds / 60);
    const seconds = Math.round(durationSeconds % 60);
    const formattedDuration = `${minutes}m ${seconds}s`;

    const newSubtitle = await SkillDevelopmentSubtitle.create({
      title_id,
      subtitle_name,
      subtitleVideoUrl: videoUrl,
      description,
      duration_seconds: Math.round(durationSeconds),
      duration_formatted: formattedDuration,
      percentage: 100,
      video_order,
    });

    return res.status(201).json({
      statusCode: 201,
      success: true,
      message: "Video added to collection",
      data: newSubtitle,
    });
  } catch (error) {
    console.error("Error adding video to collection:", error);
    res.status(500).json({
      statusCode: 500,
      message: "Failed to add video",
      error: error.message,
    });
  }
};
export const getVideosBySkillId = async (req, res) => {
  try {
    const { student_id, skill_id } = req.body;

    if (!student_id || !skill_id) {
      return res.status(400).json({
        statusCode: 400,
        message: "student_id and skill_id are required",
      });
    }

    const student = await studentModel.findById(student_id);
    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        message: "Student not found",
      });
    }

    const langCode = student?.langCode || "en";

    // Fetch video data
    const videoData = await SkillDevelopmentVideo.findOne({ skill_id })
      .sort({ 'courseContent.order': 1, 'courseContent.video.order': 1 });

    if (!videoData) {
      return res.status(404).json({
        statusCode: 404,
        message: "No videos found for this skill",
      });
    }

    // Get video progress
    const progressData = await videoprogressModel.find({ student_id, skill_id });
    const progressMap = new Map();
    const watchedVideoItemIds = new Set();

    progressData.forEach(progress => {
      const isWatched = parseInt(progress.watch_status) === 1;
      progressMap.set(progress.video_id.toString(), {
        watch_status: parseInt(progress.watch_status) || 0,
        watched_seconds: progress.watched_seconds || 0,
        duration_seconds: progress.duration_seconds || 0,
        percentage_watched: progress.percentage_watched || 0,
      });
      
      if (isWatched) {
        watchedVideoItemIds.add(progress.video_id.toString());
      }
    });

    // 🚀 SIMPLIFIED APPROACH - Remove complex enrollment logic for now
    // Create a simple sequential unlocking system without database storage
    const allVideoItems = [];
    
    // Create a flat array of all videos with their metadata, sorted by week and order
    videoData.courseContent.forEach(week => {
      week.video.forEach(videoItem => {
        allVideoItems.push({
          videoId: videoData._id,
          weekNumber: week.weekNumber,
          videoItemId: videoItem._id,
          videoOrder: videoItem.order || 0,
          videoItem: videoItem
        });
      });
    });

    // Sort by week number first, then by video order within week
    allVideoItems.sort((a, b) => {
      if (a.weekNumber !== b.weekNumber) {
        return a.weekNumber - b.weekNumber;
      }
      return a.videoOrder - b.videoOrder;
    });

    // Create simple unlock tracking without database
    const videoUnlockMap = new Map();
    let globalOrder = 1;

    allVideoItems.forEach((item, index) => {
      const isFirstVideo = index === 0;
      const isUnlocked = isFirstVideo || 
        (index > 0 && watchedVideoItemIds.has(allVideoItems[index - 1].videoItemId.toString()));

      videoUnlockMap.set(item.videoItemId.toString(), {
        isUnlocked: isUnlocked,
        videoOrder: globalOrder,
        unlockedAt: isUnlocked ? new Date() : null
      });
      
      globalOrder++;
    });

    // Prepare titles for translation
    const titlesToTranslate = [];
    const titleMappings = [];

    // Add week titles and video names for translation
    videoData.courseContent.forEach((week, weekIndex) => {
      if (week.weekTitle) {
        titlesToTranslate.push(week.weekTitle);
        titleMappings.push({ type: 'week_title', weekIndex });
      }

      week.video.forEach((videoItem, itemIndex) => {
        if (videoItem.video_name) {
          titlesToTranslate.push(videoItem.video_name);
          titleMappings.push({ type: 'video_name', weekIndex, itemIndex });
        }
      });
    });

    let translatedTexts = [...titlesToTranslate];

    // Translate if needed
    if (langCode !== "en" && titlesToTranslate.length > 0) {
      try {
        const request = {
          parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
          contents: titlesToTranslate,
          mimeType: "text/plain",
          sourceLanguageCode: "en",
          targetLanguageCode: langCode,
        };

        const [response] = await translationClient.translateText(request);
        translatedTexts = response.translations.map((t) => t.translatedText);
      } catch (err) {
        console.error("Translation Failed:", err.message);
      }
    }

    // 🔒 APPLY VIDEO-LEVEL LOCKING AND TRANSLATIONS
    const finalData = [];
    let totalVideoItems = 0;
    let watchedVideoItems = 0;
    let unlockedVideos = 0;

    // Process each week in courseContent
    videoData.courseContent.forEach((week, weekIndex) => {
      const weekVideos = [];
      let weekWatchedVideos = 0;

      week.video.forEach((video) => {
        const progress = progressMap.get(video._id.toString()) || {
          watch_status: 0,
          watched_seconds: 0,
          duration_seconds: 0,
          percentage_watched: 0,
        };

        // 🔑 GET VIDEO-LEVEL UNLOCK STATUS
        const unlockInfo = videoUnlockMap.get(video._id.toString()) || {
          isUnlocked: false,
          videoOrder: 999,
          unlockedAt: null
        };

        const isWatched = parseInt(progress.watch_status) === 1;
        totalVideoItems++;
        if (isWatched) watchedVideoItems++;
        if (isWatched) weekWatchedVideos++;
        if (unlockInfo.isUnlocked) unlockedVideos++;

        weekVideos.push({
          _id: video._id,
          video_name_original: video.video_name,
          video_name: video.video_name, // Will be updated with translation below
          video_url: video.video_url,
          video_description: video.video_description || "",
          order: video.order || 0,
          status: video.status || 1,
          watch_status: parseInt(progress.watch_status) || 0,
          watched_seconds: progress.watched_seconds || 0,
          duration_seconds: progress.duration_seconds || 0,
          percentage_watched: progress.percentage_watched || 0,
          // 🔒 ADD VIDEO-LEVEL LOCKING
          is_locked: !unlockInfo.isUnlocked,
          video_order: unlockInfo.videoOrder,
          unlocked_at: unlockInfo.unlockedAt
        });
      });

      const weekCompleted = weekVideos.length > 0 && weekWatchedVideos === weekVideos.length;

      finalData.push({
        week_id: week._id,
        weekNumber: week.weekNumber,
        weekTitle_original: week.weekTitle,
        weekTitle: week.weekTitle, // Will be updated with translation below
        order: week.order || 0,
        videos: weekVideos,
        totalVideos: weekVideos.length,
        watchedVideos: weekWatchedVideos,
        week_completed: weekCompleted
      });
    });

    // Apply translations
    let translationIndex = 0;
    titleMappings.forEach((mapping) => {
      const { type, weekIndex, itemIndex } = mapping;
      
      if (type === 'week_title') {
        finalData[weekIndex].weekTitle_original = titlesToTranslate[translationIndex];
        finalData[weekIndex].weekTitle = translatedTexts[translationIndex];
      } else if (type === 'video_name') {
        finalData[weekIndex].videos[itemIndex].video_name_original = titlesToTranslate[translationIndex];
        finalData[weekIndex].videos[itemIndex].video_name = translatedTexts[translationIndex];
      }
      
      translationIndex++;
    });

    // Check assessment availability
    const testResponse = await SkillDevelopmentTestResponse.findOne({
      studentId: student_id,
      skillId: skill_id,
    });

    const hasQuestions = await skillDevelopmentQuestionCollection
      .findOne({ skillId: skill_id })
      .populate("skillId", "topic_title");

    const allVideosWatched = totalVideoItems > 0 && watchedVideoItems === totalVideoItems;
    
    const showAssessment = allVideosWatched && hasQuestions && (!testResponse || testResponse.isCompleted === false);
    const isAssessmentCompleted = testResponse?.isCompleted || false;

    // Translate skill title if needed
    let skillTitle = hasQuestions?.skillId?.topic_title || "";
    let skillTitleOriginal = skillTitle;

    if (langCode !== "en" && skillTitle) {
      try {
        const skillTitleRequest = {
          parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
          contents: [skillTitle],
          mimeType: "text/plain",
          sourceLanguageCode: "en",
          targetLanguageCode: langCode,
        };

        const [skillTitleResponse] = await translationClient.translateText(skillTitleRequest);
        skillTitle = skillTitleResponse.translations[0]?.translatedText || skillTitle;
      } catch (err) {
        console.error("Skill Title Translation Failed:", err.message);
      }
    }

    // Calculate overall progress statistics
    const overallCompletionPercentage = totalVideoItems > 0 ? Math.round((watchedVideoItems / totalVideoItems) * 100) : 0;

    // Find next locked video order
    const nextLockedVideo = allVideoItems.find(item => 
      !videoUnlockMap.get(item.videoItemId.toString())?.isUnlocked
    );
    const nextLockedVideoOrder = nextLockedVideo ? videoUnlockMap.get(nextLockedVideo.videoItemId.toString())?.videoOrder : null;

    return res.status(201).json({
      statusCode: 201,
      message: "Video data retrieved successfully",
      data: {
        videos: finalData,
        skillTitle,
        skillTitleOriginal,
        showAssessment,
        isAssessmentCompleted,
        // 🕐 ADD SIMPLE ENROLLMENT TRACKING INFO
        enrollment_info: {
          course_start_date: new Date(),
          enrollment_date: new Date(),
          status: 'enrolled',
          total_videos: totalVideoItems,
          unlocked_videos: unlockedVideos,
          next_locked_video_order: nextLockedVideoOrder
        },
        progress: {
          totalItems: totalVideoItems,
          watchedItems: watchedVideoItems,
          completionPercentage: overallCompletionPercentage,
          allVideosCompleted: allVideosWatched
        },
        language: langCode
      }
    });
  } catch (error) {
    console.error("Error fetching videos:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Failed to fetch video data",
      success: false,
      error: error.message,
    });
  }
};






export const updateVideoCollection = async (req, res) => {
  try {
    let { title, description, subtitleVideos, skill_id } = req.body;

    // Validate skill_id
    if (!mongoose.Types.ObjectId.isValid(skill_id)) {
      return res.status(400).json({
        statusCode: 400,
        statusMsg: "Invalid ID",
        success: false,
        message: "Invalid skill_id",
      });
    }

    const existing = await SkillDevelopmentVideo.findOne({ skill_id });
    if (!existing) {
      return res.status(404).json({
        statusCode: 404,
        statusMsg: "Not Found",
        success: false,
        message: "Video collection not found for the given skill_id",
      });
    }

    if (typeof subtitleVideos === "string") {
      subtitleVideos = JSON.parse(subtitleVideos);
    }

    let newVideos = [];

    if (subtitleVideos && subtitleVideos.length) {
      newVideos = await Promise.all(
        subtitleVideos.map(async (subVideo, index) => {
          if (!subVideo.subtitleTitle) {
            throw new Error(`Subtitle at index ${index} missing subtitleTitle`);
          }

          let finalVideoUrl = subVideo.subtitleVideoUrl;

          // File upload handling
          const fileFieldName = `subtitleVideos[${index}].subtitleVideoUrl`;
          const file = req.files?.find((f) => f.fieldname === fileFieldName);

          if (file) {
            const videoFileName = `${uuidv4()}${path.extname(file.originalname)}`;
            const uploadParams = {
              Bucket: process.env.S3_BUCKET_NAME,
              Key: `careergrowth/skill_development/videos/${videoFileName}`,
              Body: file.buffer,
              ContentType: file.mimetype,
            };
            await s3.send(new PutObjectCommand(uploadParams));
            finalVideoUrl = `${process.env.CAREER_GROWTH_BASE_URL}/skill_development/videos/${videoFileName}`;
          }

          return {
            subtitleTitle: subVideo.subtitleTitle,
            description: subVideo.description || "",
            subtitleVideoUrl: finalVideoUrl,
            status: 1,
            duration_seconds: subVideo.duration_seconds || 0,
            duration_formatted: subVideo.duration_formatted || "0m 0s",
          };
        })
      );
    }

    // Update fields
    existing.title = title || existing.title;
    existing.description = description || existing.description;

    // ✅ Append new videos instead of replacing
    existing.subtitleVideos = [...existing.subtitleVideos, ...newVideos];

    // Optionally update skill details from SkillDevelopment collection
    const skill = await SkillDevelopment.findById(skill_id);
    if (skill) {
      existing.skill_name = skill.topic_title;
      existing.skill_type = skill.skill_type;
      existing.skill_order = skill.skill_order;
    }

    await existing.save();

    return res.status(200).json({
      statusCode: 201,
      statusMsg: "Updated successfully",
      success: true,
      message: "Video collection updated with new subtitle videos",
      data: existing,
    });
  } catch (err) {
    console.error("Error updating video collection:", err);
    return res.status(500).json({
      statusCode: 500,
      statusMsg: "Internal server error",
      success: false,
      message: err.message || "Failed to update video collection",
    });
  }
};

export const updateVideoCollectionBySkillAndTitle = async (req, res) => {
  try {
    let { title, description, subtitleVideos, skill_id } = req.body;

    if (!title || !skill_id || !mongoose.Types.ObjectId.isValid(skill_id)) {
      return res.status(400).json({
        statusCode: 400,
        statusMsg: "Invalid Input",
        success: false,
        message: "Valid skill_id and title are required",
      });
    }

    const existing = await SkillDevelopmentVideo.findOne({ skill_id });
    if (!existing) {
      return res.status(404).json({
        statusCode: 404,
        statusMsg: "Not Found",
        success: false,
        message: "Video collection not found for provided skill_id and title",
      });
    }

    if (typeof subtitleVideos === "string") {
      subtitleVideos = JSON.parse(subtitleVideos);
    }

    const processedNewVideos = await Promise.all(
      (subtitleVideos || []).map(async (subVideo, index) => {
        if (!subVideo.subtitleTitle) {
          throw new Error(`Subtitle at index ${index} missing subtitleTitle`);
        }

        let finalVideoUrl = subVideo.subtitleVideoUrl;

        const fileFieldName = `subtitleVideos[${index}].subtitleVideoUrl`;
        const file = req.files?.find((f) => f.fieldname === fileFieldName);

        if (file) {
          const videoFileName = `${uuidv4()}${path.extname(file.originalname)}`;
          const uploadParams = {
            Bucket: process.env.S3_BUCKET_NAME,
            Key: `careergrowth/skill_development/videos/${videoFileName}`,
            Body: file.buffer,
            ContentType: file.mimetype,
          };
          await s3.send(new PutObjectCommand(uploadParams));
          finalVideoUrl = `${process.env.CAREER_GROWTH_BASE_URL}/skill_development/videos/${videoFileName}`;
        }

        return {
          subtitleTitle: subVideo.subtitleTitle,
          description: subVideo.description || "",
          subtitleVideoUrl: finalVideoUrl,
          status: 1,
          duration_seconds: subVideo.duration_seconds || 0,
          duration_formatted: subVideo.duration_formatted || "0m 0s",
        };
      })
    );

    // 🧠 Append new subtitles to existing ones
    existing.subtitleVideos = [...existing.subtitleVideos, ...processedNewVideos];

    // 🧼 Optional: update description
    if (description) existing.description = description;

    await existing.save();

    return res.status(200).json({
      statusCode: 200,
      statusMsg: "Updated successfully",
      success: true,
      message: "Video subtitles appended successfully",
      data: existing,
    });

  } catch (err) {
    console.error("Error updating video collection:", err);
    return res.status(500).json({
      statusCode: 500,
      statusMsg: "Internal server error",
      success: false,
      message: err.message || "Failed to update video collection",
    });
  }
};

export const markVideoAsWatch = async (req, res) => {
  try {
    const { student_id, skill_id, video_id } = req.body;

    if (!student_id || !skill_id || !video_id) {
      return res.status(400).json({
        statusCode: 400,
        message: "student_id, skill_id, and video_id are required",
      });
    }

    // Save video watch progress
    const newProgress = new videoprogressModel({
      student_id,
      skill_id,
      video_id,
      watch_status: 1,
    });
    await newProgress.save();

    // Ensure entry exists in skill development history
    const existingHistory = await skillDevelopmentHistory.findOne({
      studentId: student_id,
      skillId: skill_id,
    });

    if (!existingHistory) {
      const AddToHistory = new skillDevelopmentHistory({
        studentId: student_id,
        skillId: skill_id,
      });
      await AddToHistory.save();
    }

    return res.status(201).json({
      statusCode: 201,
      message: "Video marked as watched successfully",
    });
  } catch (error) {
    console.error("Error marking video as watched:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Failed to mark video as watched",
      details: error.message,
    });
  }
};

export const updateWatchProgress = async (req, res) => {
  try {
    const {
      student_id,
      skill_id,
      video_id,
      current_position,
      watched_seconds = 0
    } = req.body;

    if (!student_id || !skill_id || !video_id) {
      return res.status(400).json({
        statusCode: 400,
        message: "student_id, skill_id, and video_id are required",
      });
    }

    // 🧠 Get subtitle video for actual duration
    const subtitle = await SkillDevelopmentSubtitle.findOne({ _id: video_id });
    if (!subtitle || !subtitle.duration_formatted) {
      return res.status(404).json({
        statusCode: 404,
        message: "Subtitle video not found or missing duration_formatted",
      });
    }

    // 🧠 Convert "2m 30s" to total seconds
    const convertToSeconds = (formatted) => {
      const regex = /(?:(\d+)m)?\s*(?:(\d+)s)?/;
      const match = formatted.match(regex);
      const minutes = parseInt(match[1] || "0", 10);
      const seconds = parseInt(match[2] || "0", 10);
      return (minutes * 60) + seconds;
    };

    const actualDuration = convertToSeconds(subtitle.duration_formatted);

    // 🧠 Calculate watched %
    const percentage_watched = Math.min(
      Math.round((current_position / actualDuration) * 100),
      100
    );

    let watch_status = 0; // not watched
    if (percentage_watched >= 100) {
      watch_status = 1; // completed
    } else if (percentage_watched > 0) {
      watch_status = 2; // in progress
    }

    // 🧠 Save/update progress
    await videoprogressModel.findOneAndUpdate(
      { student_id, skill_id, video_id },
      {
        student_id,
        skill_id,
        video_id,
        watched_seconds : current_position,
        duration_seconds: actualDuration,
        percentage_watched,
        watch_status,
      },
      { upsert: true, new: true }
    );

    return res.status(200).json({
      statusCode: 201,
      message: "Watch progress updated",
      data: {
        watched_seconds : current_position,
        duration_seconds: actualDuration,
        percentage_watched,
        watch_status,
      },
    });
  } catch (error) {
    console.error("Error updating watch progress:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Failed to update progress",
      details: error.message,
    });
  }
};



export const updateVideoStatus = async (req, res) => {
  try {
    const { skill_id, student_id, video_id, status } = req.body;

    // Validate required fields
    if (!skill_id || !student_id || !video_id || status === undefined || status === null) {
      return res.status(400).json({
        statusCode: 400,
        statusMsg: 'Validation error',
        success: false,
        message: 'skill_id, student_id, video_id, and status are required'
      });
    }

    // Validate ObjectId formats
    if (!mongoose.Types.ObjectId.isValid(skill_id)) {
      return res.status(400).json({
        statusCode: 400,
        statusMsg: 'Invalid skill ID format',
        success: false,
        message: 'Invalid skill_id format'
      });
    }

    if (!mongoose.Types.ObjectId.isValid(student_id)) {
      return res.status(400).json({
        statusCode: 400,
        statusMsg: 'Invalid student ID format',
        success: false,
        message: 'Invalid student_id format'
      });
    }

    if (!mongoose.Types.ObjectId.isValid(video_id)) {
      return res.status(400).json({
        statusCode: 400,
        statusMsg: 'Invalid video ID format',
        success: false,
        message: 'Invalid video_id format'
      });
    }


    if (![1, 2].includes(status)) {
      return res.status(400).json({
        statusCode: 400,
        statusMsg: 'Invalid status value',
        success: false,
        message: 'Status must be 1 or 2'
      });
    }

    // Find the video collection
    const videoCollection = await SkillDevelopmentVideo.findOne({
      _id: video_id,
      skill_id: skill_id
    });

    if (!videoCollection) {
      return res.status(404).json({
        statusCode: 404,
        statusMsg: 'Video not found',
        success: false,
        message: 'Video collection not found with the provided video_id and skill_id'
      });
    }

    // Update the main video collection status
    const updatedVideoCollection = await SkillDevelopmentVideo.findByIdAndUpdate(
      video_id,
      { 
        status: status,
        updatedAt: new Date()
      },
      { new: true, runValidators: true }
    );

 

    res.status(201).json({
      statusCode: 201,
      statusMsg: 'Video status updated successfully',
      success: true,
      message: `Video status updated to ${status}`,
      data: {
        video_id: updatedVideoCollection._id,
        skill_id: updatedVideoCollection.skill_id,
        student_id: student_id,
        title: updatedVideoCollection.title,
        previous_status: videoCollection.status,
        current_status: updatedVideoCollection.status,
        updated_at: updatedVideoCollection.updatedAt
      }
    });

  } catch (err) {


    if (err instanceof mongoose.Error.ValidationError) {
      const errors = Object.values(err.errors).map(el => el.message);
      return res.status(400).json({
        statusCode: 400,
        statusMsg: 'Validation error',
        success: false,
        message: errors.join(', ')
      });
    }

    if (err instanceof mongoose.Error.CastError) {
      return res.status(400).json({
        statusCode: 400,
        statusMsg: 'Invalid ID format',
        success: false,
        message: 'Invalid ObjectId format'
      });
    }

    res.status(500).json({
      statusCode: 500,
      statusMsg: 'Internal server error',
      success: false,
      message: err.message || 'Server error updating video status'
    });
  }
};


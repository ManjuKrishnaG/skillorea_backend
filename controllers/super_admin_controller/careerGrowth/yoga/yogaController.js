import Yogavideo from "../../../../models/super_admin_models/careerGrowth/yoga/yogaModel.js";
import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import fs from "fs";
import path from "path";
import axios from "axios";
import YogaTestResponseModel from "../../../../models/super_admin_models/careerGrowth/yoga/yoga_testResponse.js";
import studentModel from "../../../../models/student_models/studentModel.js";
import { TranslationServiceClient } from "@google-cloud/translate";
import FormData from "form-data";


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

const AI_CAPTIONS_CONFIG = {
  baseUrl: process.env.AI_CAPTION_SERVICE_URL,
  retries: 2
}




const generateTranscription = async (videoUrl, retryCount = 0) => {
  try {
    // const formData = new FormData();
    // formData.append("link", videoUrl);

    const response = await axios.post(
      `${process.env.AI_CAPTION_SERVICE_URL}/transcribe?url=${videoUrl}`,
      // formData,
      {
        headers: {
          // ...formData.getHeaders(),
          Accept: "text/plain, application/json",
        },
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
        timeout: 120000,
      }
    );

    console.log("ai response", response)
    if (response.data) {
      return {
        success: true,
        data: response.data?.transcription_segments || [],
        total_duration: response.data?.total_duration?.replace(/[\[\]]/g, "") || "",

        message: "Transcription successful",
      };
    } else {
      return {
        success: false,
        message: "Transcription failed",
      };
    }
  } catch (error) {
    console.error("❌ AI Transcription Error:", {
      message: error.message,
      status: error.response?.status,
      data: error.response?.data,
      code: error.code,
    });

    // const shouldRetry =
    //   retryCount < 3 &&
    //   ["ECONNREFUSED", "TIMEOUT", "ECONNRESET", "ETIMEDOUT"].includes(error.code) ||
    //   (error.response?.status >= 500 && error.response?.status < 600);

    // if (shouldRetry) {
    //   const delay = 1000 * Math.pow(2, retryCount);
    //   await new Promise((resolve) => setTimeout(resolve, delay));
    //   return generateTranscription(videoUrl, retryCount + 1);
    // }

    return {
      success: false,
      message: "AI service is currently unavailable. Please try again later.",
      error: error.message,
      status: error.response?.status || 0,
      rawError: error.response?.data || error.message,
    };
  }
};

export const yogavideocreate = async (req, res) => {
  try {
    const { yoga_video_title, description } = req.body;

    if (!yoga_video_title) {
      return res.status(400).json({
        statusCode: 400,
        message: "yoga_video_title is required",
      });
    }

    if (!req.files || !req.files.yoga_video || !req.files.thumbnail) {
      return res.status(400).json({
        statusCode: 400,
        message: "Both video and thumbnail are required",
      });
    }

    const videoFile = req.files.yoga_video[0];
    const thumbnailFile = req.files.thumbnail[0];

    const videoFileName = `${uuidv4()}${path.extname(videoFile.originalname)}`;
    const thumbnailFileName = `${uuidv4()}${path.extname(thumbnailFile.originalname)}`;

    const videoUploadParams = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: `careergrowth/yoga/${videoFileName}`,
      Body: videoFile.buffer,
      ContentType: videoFile.mimetype,
    };
    await s3.send(new PutObjectCommand(videoUploadParams));

    const videoUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/careergrowth/yoga/${videoFileName}`;

    const thumbnailUploadParams = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: `careergrowth/yoga/${thumbnailFileName}`,
      Body: thumbnailFile.buffer,
      ContentType: thumbnailFile.mimetype,
    };
    await s3.send(new PutObjectCommand(thumbnailUploadParams));

    const thumbnailUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/careergrowth/yoga/${thumbnailFileName}`;

    // Transcription
    const transcriptionResult = await generateTranscription(videoUrl);
    let parsedTranscription = [];
    if (transcriptionResult.success && transcriptionResult.data) {
      try {


        for (const segment of transcriptionResult.data) {
          if (segment.start_time && segment.end_time) {
            const startTime = segment.start_time.replace(/[\[\]]/g, ""); // remove [ ]
            const endTime = segment.end_time.replace(/[\[\]]/g, "");     // remove [ ]
            const text = segment.transcription || "";

            if (text.trim() !== "") {
              parsedTranscription.push({
                start: startTime,
                end: endTime,
                text: text,
              });
            }
          }
        }


      } catch (err) {
        return res.status(400).json({
          statusCode: 400,
          message: "Invalid format in transcription",
        });
      }
    }

    // Save to DB
    const newVideo = new Yogavideo({
      yoga_video_title,
      video: videoUrl,
      thumbnail: thumbnailUrl,
      video_time_duration: transcriptionResult.total_duration || req.body.video_time_duration,
      description,
      transcription: parsedTranscription,
      status: 1,
    });

    await newVideo.save();

    return res.status(201).json({
      statusCode: 201,
      message: "Video uploaded successfully!",
      data: newVideo,
    });
  } catch (error) {
    console.error("Upload Error:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Failed to upload video or thumbnail",
      error: error.message,
    });
  }
};

export const yogaVideoUpdate = async (req, res) => {
  try {

    const { 
      yoga_video_title, 
      description, 
      status,
      video_time_duration,  
      duration,            
      video_duration,      
      videoDuration,        
    
    } = req.body;
    
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        statusCode: 400,
        message: "Video id is required",
      });
    }

    const videoDoc = await Yogavideo.findById(id);
    if (!videoDoc) {
      return res.status(404).json({
        statusCode: 404,
        message: "Video not found",
      });
    }

    let videoUrl = videoDoc.video;
    let thumbnailUrl = videoDoc.thumbnail;
    let parsedTranscription = videoDoc.transcription || [];
    let video_time_duration_final = videoDoc.video_time_duration || "";

    // Update video if new file uploaded
    if (req.files && req.files.yoga_video) {
      const videoFile = req.files.yoga_video[0];
      const videoFileName = `${uuidv4()}${path.extname(videoFile.originalname)}`;
      const videoUploadParams = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `careergrowth/yoga/${videoFileName}`,
        Body: videoFile.buffer,
        ContentType: videoFile.mimetype,
      };
      await s3.send(new PutObjectCommand(videoUploadParams));
      videoUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/careergrowth/yoga/${videoFileName}`;

      // Re-generate transcription for new video
      const transcriptionResult = await generateTranscription(videoUrl);
      parsedTranscription = [];
      if (transcriptionResult.success && transcriptionResult.data) {
        try {
          for (const segment of transcriptionResult.data) {
            if (segment.start_time && segment.end_time) {
              const startTime = segment.start_time.replace(/[\[\]]/g, "");
              const endTime = segment.end_time.replace(/[\[\]]/g, "");
              const text = segment.transcription || "";

              if (text.trim() !== "") {
                parsedTranscription.push({
                  start: startTime,
                  end: endTime,
                  text: text,
                });
              }
            }
          }
        } catch (err) {
          return res.status(400).json({
            statusCode: 400,
            message: "Invalid format in transcription",
          });
        }
      }
      

      if (transcriptionResult.total_duration) {
        video_time_duration_final = transcriptionResult.total_duration;
      } else if (video_time_duration || duration || video_duration || videoDuration) {

        video_time_duration_final = video_time_duration || duration || video_duration || videoDuration;
      }
    } else {

      if (video_time_duration || duration || video_duration || videoDuration) {
        video_time_duration_final = video_time_duration || duration || video_duration || videoDuration;
      }
    }


    if (req.files && req.files.thumbnail) {
      const thumbnailFile = req.files.thumbnail[0];
      const thumbnailFileName = `${uuidv4()}${path.extname(thumbnailFile.originalname)}`;
      const thumbnailUploadParams = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `careergrowth/yoga/${thumbnailFileName}`,
        Body: thumbnailFile.buffer,
        ContentType: thumbnailFile.mimetype,
      };
      await s3.send(new PutObjectCommand(thumbnailUploadParams));
      thumbnailUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/careergrowth/yoga/${thumbnailFileName}`;
    }

   
    videoDoc.yoga_video_title = yoga_video_title || videoDoc.yoga_video_title;
    videoDoc.description = description || videoDoc.description;
    videoDoc.status = status ?? videoDoc.status;
    videoDoc.video = videoUrl;
    videoDoc.thumbnail = thumbnailUrl;
    videoDoc.transcription = parsedTranscription;
    
 
    if (video_time_duration_final) {
      videoDoc.video_time_duration = video_time_duration_final;

    }

    await videoDoc.save();



    return res.status(200).json({
      statusCode: 200,
      message: "Video updated successfully!",
      data: videoDoc,
    });
  } catch (error) {
    console.error("Update Error:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Failed to update video",
      error: error.message,
    });
  }
};


export const getAllVideos = async (req, res) => {
  const sub = req.user?.sub;

  if (!sub) {
    return res.status(401).json({
      statusCode: 401,
      message: "Unauthorized access",
      forceLogout: true,
    });
  }

  const student = await studentModel.findOne({ cognito_sub: sub });

  if (!student) {
    return res.status(400).json({
      statusCode: 400,
      message: "No student details found",
    });
  }

  const studentId = student._id;
  const langCode = student.langCode || "en";

  try {
    let { page, limit, search } = req.body;

    page = parseInt(page);
    limit = parseInt(limit);

    const baseFilter = { status: { $in: [1, 2] } };

    let searchTerm = search?.trim() || "";
    const searchFilter = searchTerm
      ? {
        ...baseFilter,
        $or: [
          { yoga_video_title: { $regex: searchTerm, $options: "i" } },
          { description: { $regex: searchTerm, $options: "i" } },
        ],
      }
      : baseFilter;

    const totalVideos = await Yogavideo.countDocuments(searchFilter);
    const totalPages = Math.ceil(totalVideos / limit);
    const skip = (page - 1) * limit;

    const videos = await Yogavideo.find(searchFilter).skip(skip).limit(limit).lean();

    const titlesToTranslate = [];
    const indexMap = new Map();

    videos.forEach((video, index) => {
      if (video.yoga_video_title) {
        indexMap.set(titlesToTranslate.length, { index, type: "title" });
        titlesToTranslate.push(video.yoga_video_title);
      }

      if (video.description) {
        indexMap.set(titlesToTranslate.length, { index, type: "description" });
        titlesToTranslate.push(video.description);
      }
    });

    let translatedTexts = titlesToTranslate;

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
        console.error("Translation failed:", err.message);
      }
    }

    // Apply translations
    translatedTexts.forEach((text, idx) => {
      const { index, type } = indexMap.get(idx);
      if (type === "title") {
        videos[index].yoga_video_title_original = videos[index].yoga_video_title;
        videos[index].yoga_video_title = text;
      } else if (type === "description") {
        videos[index].description_original = videos[index].description;
        videos[index].description = text;
      }
    });

    // Helper: convert "HH:MM:SS" to seconds
const timeToSeconds = (timeStr) => {
  if (!timeStr) return 0;
  const parts = timeStr.split(":").map(Number);
  return (parts[0] * 3600) + (parts[1] * 60) + parts[2];
};

const mergedVideos = await Promise.all(
  videos.map(async (video) => {
    const response = await YogaTestResponseModel.findOne({
      yogaId: video._id,
      studentId: studentId,
    });

    // Completed time from response (in seconds)
    const completedTime = response?.complete_time ?? 0;

    // Total video duration (in seconds)
    const totalDuration = timeToSeconds(video.video_time_duration);

    // Calculate completed percentage
    let completedPercentage = 0;

    if (completedTime > 0 && totalDuration > 0) {
      completedPercentage = Math.min(
        100,
        Math.round((completedTime / totalDuration) * 100)
      );
    }

    return {
      ...video,
      completedTime,
      isCourseCompleted: response?.isCompleted || false,
      isVideoCompleted: response?.complete_status || false,
     completedPercentage: completedPercentage,
    };
  })
);


    return res.status(200).json({
      statusCode: 201,
      message: "Yoga Videos fetched successfully!",
      currentPage: page,
      totalPages,
      totalVideos,
      limit,
      data: mergedVideos,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      error: "Failed to fetch videos",
      details: error.message,
    });
  }
}

export const getAllCareerGrowthYogas = async (req, res) => {
  try {
    let { page, limit, search, status } = req.body;

    page = Math.max(1, parseInt(page)) || 1;
    limit = Math.max(1, parseInt(limit)) || 10;
    const skip = (page - 1) * limit;

    let filter = {};

    if (search) {
      const searchFilter = [
        { yoga_video_title: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
      ];

      if (!isNaN(search)) {
        searchFilter.push({ status: Number(search) });
      } else if (/^act/i.test(search)) {
        searchFilter.push({ status: 1 });
      } else if (/^inact/i.test(search)) {
        searchFilter.push({ status: 2 });
      }

      filter.$or = searchFilter;
    }

    if (status) {
      filter.status = Number(status);
    } else {
      filter.status = { $in: [1, 2] };
    }


    const totalYogaVideos = await Yogavideo.countDocuments(filter);

    const yogaData = await Yogavideo.find(filter)
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 })
      .collation({ locale: "en", strength: 2 });

    res.status(200).json({
      success: true,
      statusCode: 200,
      message: "Yoga videos retrieved successfully",
      totalYogaVideos,
      totalPages: Math.ceil(totalYogaVideos / limit),
      currentPage: page,
      pageSize: yogaData.length,
      data: yogaData,
    });
  } catch (error) {
    console.error("Error fetching yoga videos:", error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      message: "Error fetching yoga videos",
      error: error.message,
    });
  }
};


export const updateVideoStatus = async (req, res) => {
  const sub = req.user?.sub;

  if (!sub) {
    return res.status(401).json({
      statusCode: 401,
      message: "Unauthorized access",
      forceLogout: true
    });
  }

  const student = await studentModel.findOne({ cognito_sub: sub });

  if (!student) {
    return res.status(400).json({
      statusCode: 400,
      message: "No student details found"
    });
  }

  const studentId = student._id;
  const { yogaId, completedPercentage } = req.body;

  if (!yogaId) {
    return res.status(400).json({
      statusCode: 400,
      message: "Yoga Id is required",
    });
  }

  if (completedPercentage === undefined || completedPercentage === null) {
    return res.status(400).json({
      statusCode: 400,
      message: "completedPercentage is required",
    });
  }

  let percentage = completedPercentage;
  if (typeof percentage === 'string') {
    percentage = Number(percentage);
  }

  if (isNaN(percentage) || percentage < 0 || percentage > 100) {
    return res.status(400).json({
      statusCode: 400,
      message: "completedPercentage must be a number between 0 and 100",
    });
  }

  try {
    const updateStatus = await YogaTestResponseModel.findOneAndUpdate(
      { yogaId, studentId },
      { completedPercentage: percentage },
      { new: true, upsert: true }
    );

    if (updateStatus) {
      return res.status(200).json({
        statusCode: 201,
        message: "Yoga video status updated successfully",
      });
    } else {
      return res.status(404).json({
        statusCode: 404,
        message: "Yoga video not found",
      });
    }
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: "Something went wrong",
      error: process.env.NODE_ENV === "development" ? error.message : null,
    });
  }
};




export const delete_Yoga_videos = async (req, res) => {
  try {
    const { yoga_delete_id } = req.body;

    if (!yoga_delete_id) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Yoga Video ID (yoga_delete_id) is required",
      });
    }

    const yoga_video = await Yogavideo.findById(yoga_delete_id);

    if (!yoga_video) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Yoga Video not found",
      });
    }

    // Update status to 3 instead of deleting
    yoga_video.status = 3;
    await yoga_video.save(); // ✅ Mongoose automatically updates `updatedAt`

    res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Yoga Video data deleted successfully",
      delete_video: {
        id: yoga_video._id,
        title: yoga_video.yoga_video_title,
        video: yoga_video.video, // ✅ Fix duplicate key "title"
        status: yoga_video.status,
        updatedAt: yoga_video.updatedAt.toISOString(), // ✅ `updatedAt` will be correct
      }
    });
  } catch (error) {
    console.error("Error updating Yoga Video status:", error);
    res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Server error",
    });
  }
};










export const updateVideoProgress = async (req, res) => {
  try {
    const { studentId, yogaId, currentTime } = req.body;

    if (!studentId || !yogaId || currentTime === undefined) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    // ✅ Find existing response
    let response = await YogaTestResponseModel.findOne({ studentId, yogaId });

    if (!response) {
      // create if not exists
      response = new YogaTestResponseModel({
        studentId,
        yogaId,
        complete_time: currentTime,
      });
    } else {
      // update only if new time is greater
      if (currentTime > response.complete_time) {
        response.complete_time = currentTime;
      }
    }

    await response.save();

    return res.status(201).json({
      statusCode: 201,
      message: "Video progress updated",
      data: response,
    });
  } catch (err) {
    console.error("Error updating video progress:", err);
    res.status(500).json({statusCode:501, message: "Server error", error: err.message });
  }
};


export const getVideoProgress = async (req, res) => {
  try {
    const { studentId, yogaId } = req.body;

    if (!studentId || !yogaId) {
      return res.status(400).json({statusCode:400, message: "Missing required fields" });
    }

    const response = await YogaTestResponseModel.findOne({ studentId, yogaId });

    if (!response) {
      return res.status(201).json({
        statusCode: 201,
        message: "No progress found, starting from 0",
        data: { complete_time: 0 ,isVideoCompleted:false},

      });
    }

    return res.status(201).json({
      statusCode: 201,
      message: "Video progress fetched",
      data: { complete_time: response.complete_time ,isVideoCompleted:response.complete_status},
    });
  } catch (err) {
    console.error("Error fetching video progress:", err);
    res.status(501).json({
      statusCode: 501,
      message: "Server error",
      error: err.message,
    });
  }
};

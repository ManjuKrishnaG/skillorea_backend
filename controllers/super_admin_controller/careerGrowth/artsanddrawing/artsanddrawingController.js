import career_growth_arts_drawings from '../../../../models/super_admin_models/careerGrowth/arts_drawing_models/artdrawingModel.js'
import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";


import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import path from "path";
import { BASE_URL } from '../../../../config/staticPaths.js';


const s3 = new S3Client();


export const videocreate = async (req, res) => {
  try {
    const { video_title, skill_type } = req.body;

    // Validate required fields
    if (!video_title) {
      return res.status(400).json({ statusCode: 400, message: "video_title is required" });
    }
    if (!skill_type) {
      return res.status(400).json({ statusCode: 400, message: "Skill type is required" });
    }
    if (!req.files || !req.files.video) {
      return res.status(400).json({ statusCode: 400, message: "Video file is required" });
    }
    if (!req.files.thumbnail) {
      return res.status(400).json({ statusCode: 400, message: "Thumbnail image is required" });
    }

    // Extract video and thumbnail files
    const videoFile = req.files.video[0];
    const thumbnailFile = req.files.thumbnail[0];

    let videoUrl = null;
    let thumbnailUrl = null;

    // Upload video to S3
    const videoFileName = `${uuidv4()}${path.extname(videoFile.originalname)}`;
    const videoUploadParams = {
      Bucket: "studysmartdocuments",
      Key: `careergrowth/artsdrawing/${videoFileName}`,
      Body: videoFile.buffer,
      ContentType: videoFile.mimetype,
    };
    await s3.send(new PutObjectCommand(videoUploadParams));
    const baseUrl = BASE_URL;
    videoUrl = `${baseUrl}/careergrowth/artsdrawing/${videoFileName}`;

    // Upload thumbnail to S3
    const thumbnailFileName = `${uuidv4()}${path.extname(thumbnailFile.originalname)}`;
    const thumbnailUploadParams = {
      Bucket: "studysmartdocuments",
      Key: `careergrowth/artsdrawing/${thumbnailFileName}`,
      Body: thumbnailFile.buffer,
      ContentType: thumbnailFile.mimetype,
    };
    await s3.send(new PutObjectCommand(thumbnailUploadParams));
    thumbnailUrl = `${baseUrl}/careergrowth/artsdrawing/${thumbnailFileName}`;

    // Save video data to MongoDB
    const newVideo = new career_growth_arts_drawings({
      video_title,
      video: videoUrl,
      thumbnail: thumbnailUrl, // Save thumbnail URL
      skill_type,
    });

    const saveVideo = await newVideo.save();

    if (saveVideo) {
      res.status(201).json({
        statusCode: 201,
        message: "Video and thumbnail uploaded successfully!",
        video_data: {
          video_title,
          videoUrl,
          thumbnailUrl,
          skill_type,
        },
      });
    } else {
      res.status(400).json({ message: "Error in Video upload!" });
    }
  } catch (error) {
    console.error("Upload Error:", error);
    res.status(500).json({ error: "Failed to upload video or thumbnail", details: error.message });
  }
};

export const getAllVideos = async (req, res) => {
  try {
    
    const videos = await career_growth_arts_drawings.find({ status: { $ne: 3 } });  
    const totalVideos = await career_growth_arts_drawings.countDocuments({ status: { $ne: 3 } });
    if (videos.length > 0) {
      res.status(201).json({
        statusCode: 201,
        message: "Videos fetched successfully!",
        totalVideos,
        data: videos,
        
      });
    } else {
      res.status(404).json({
        statusCode: 404,
        message: "No videos found!",
      });
    }
  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      error: "Failed to fetch videos",
      details: error.message,
    });
  }
};
export const deleteVideo = async (req, res) => {
  const { id } = req.body;

  try {
   
    const video = await career_growth_arts_drawings.findById(id);
    if (!video) {
      return res.status(404).json({
        statusCode: 404,
        message: "Video not found!",
      });
    }

    if (video.status === 3) {
      return res.status(200).json({
        statusCode: 201,
        message: "Video is already deleted!",
        data: video,
      });
    }

    
    const updatedVideo = await career_growth_arts_drawings.findByIdAndUpdate(
      id,
      { status: 3 },
      { new: true } 
    );

    res.status(201).json({
      statusCode: 201,
      message: "Video status deleted successfully!",
      data: updatedVideo,
    });
  } catch (error) {
    // Handle errors
    res.status(500).json({
      statusCode: 500,
      error: "Failed to update video status",
      details: error.message,
    });
  }
};
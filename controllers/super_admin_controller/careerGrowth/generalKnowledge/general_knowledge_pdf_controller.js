import GeneralKnowledgepdf from '../../../../models/super_admin_models/careerGrowth/generalKnowledge/general_knowledge_pdf_model.js';
import mongoose from 'mongoose';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';


const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const uploadFileToS3 = async (file) => {
  try {
    const uniqueFilename = `careergrowth/general_knowledge/current_affairs/read_book/${uuidv4()}${path.extname(file.originalname)}`;

    const params = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: uniqueFilename,
      Body: file.buffer,
      ContentType: file.mimetype,
    };

    const command = new PutObjectCommand(params);
    await s3.send(command);

    const s3Url = `https://${process.env.S3_BUCKET_NAME}.s3.amazonaws.com/${uniqueFilename}`;
    return s3Url;
  } catch (err) {
    console.error('S3 Upload Error:', err.message);
    return '';
  }
};


export const createGeneralKnowledgePdf = async (req, res) => {
    try {
      const { general_knowledge, skill_type, status, title, year } = req.body;
      const file = req.file;

   
      if (!general_knowledge || !skill_type || !file) {
        return res.status(400).json({ 
          message: 'Required fields are missing. Please provide general_knowledge, skill_type, and file.',
          status: 'error', 
          statusCode: 400 
        });
      }
      if (year && (isNaN(year) || year < 1000 || year > 9999)) {
        return res.status(400).json({
          message: 'Year must be a valid four-digit number (e.g., 2010, 2011).',
          status: 'error',
          statusCode: 400,
        });
      }


      const uploadedUrl = await uploadFileToS3(file);
      if (!uploadedUrl) {
        return res.status(500).json({ 
          message: 'File upload to S3 failed. Please try again later.',
          status: 'error', 
          statusCode: 500 
        });
      }

   
      const newPdf = new GeneralKnowledgepdf({
        general_knowledge: new mongoose.Types.ObjectId(general_knowledge),
        skill_type,
        status: status || '1',
        general_knowledge_pdf: uploadedUrl,
        title,
        year: year || undefined, // Set to undefined if not provided to avoid storing empty strings
      });

      const savedPdf = await newPdf.save();
      return res.status(201).json({
        message: 'PDF uploaded and saved successfully.',
        status: 'success',
        statusCode: 201,
        data: savedPdf,
      });

    } catch (error) {
      return res.status(500).json({
        message: 'Internal server error. Please try again later.',
        status: 'error',
        statusCode: 500,
        error: error.message, // Include error message for debugging (optional)
      });
    }
};

  
 export const postGeneralKnowledgePdfs = async (req, res) => {
    try {
      const { general_knowledge, year } = req.body;


      if (!general_knowledge) {
        return res.status(400).json({
          message: 'General Knowledge ID is required.',
          status: 'error',
          statusCode: 400,
        });
      }

 
      if (year && (isNaN(year) || year < 1000 || year > 9999)) {
        return res.status(400).json({
          message: 'Year must be a valid four-digit number (e.g., 2010, 2011).',
          status: 'error',
          statusCode: 400,
        });
      }


      const query = { general_knowledge };
      if (year) {
        query.year = year;
      }

    
      const pdfs = await GeneralKnowledgepdf.find(query)
        .populate('general_knowledge', 'gk_title cover_image skill_type status')
        .exec();

      if (pdfs.length === 0) {
        return res.status(404).json({
          message: 'No General Knowledge PDFs found for the provided ID and year.',
          status: 'error',
          statusCode: 404,
        });
      }

      return res.status(201).json({
        message: 'General Knowledge PDFs retrieved successfully.',
        status: 'success',
        statusCode: 201,
        data: pdfs,
      });
    } catch (error) {
      return res.status(500).json({
        message: 'Internal server error. Please try again later.',
        status: 'error',
        statusCode: 500,
        error: error.message, 
      });
    }
};
  
import mongoose from 'mongoose';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import GovernmentExamPdf from '../../../../models/super_admin_models/careerGrowth/government_exams/governmentExamPdfModel.js'; 

// Initialize S3 client
const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const uploadFileToS3 = async (file, folderPath = 'careergrowth/government-exams-pdf/') => {
  try {
    const uniqueFilename = `${folderPath}${uuidv4()}${path.extname(file.originalname)}`;

    const params = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: uniqueFilename,
      Body: file.buffer,
      ContentType: file.mimetype,
    };

    const command = new PutObjectCommand(params);
    await s3.send(command);

    const s3Url = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${uniqueFilename}`;
    return s3Url;
  } catch (err) {
    console.error('S3 Upload Error:', err.message);
    return '';
  }
};


export const createGovernmentExamPdf = async (req, res) => {
  try {
    const { government_exam, skill_type, status, title, year } = req.body;
    const file = req.file;

    // Validate required fields
    if (!government_exam || !skill_type || !file) {
      return res.status(400).json({
        message: 'Required fields are missing. Please provide government_exam, skill_type, and file.',
        status: 'error',
        statusCode: 400,
      });
    }

    if (!mongoose.Types.ObjectId.isValid(government_exam)) {
      return res.status(400).json({
        message: 'Invalid government_exam ID format.',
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

    let folderPath = 'c/careergrowth/government-exams-pdf/';
    if (skill_type) {
      folderPath = `careergrowth/${skill_type.toLowerCase().replace(/\s+/g, '_')}/pdfs/`;
    }

    const uploadedUrl = await uploadFileToS3(file, folderPath);
    if (!uploadedUrl) {
      return res.status(500).json({
        message: 'File upload to S3 failed. Please try again later.',
        status: 'error',
        statusCode: 500,
      });
    }

    const newPdf = new GovernmentExamPdf({
      government_exam: new mongoose.Types.ObjectId(government_exam),
      skill_type,
      status: status || '1',
      government_exam_pdf: uploadedUrl,
      title,
      year: year || undefined,
    });

    const savedPdf = await newPdf.save();
    return res.status(201).json({
      message: 'Government Exam PDF uploaded and saved successfully.',
      status: 'success',
      statusCode: 201,
      data: savedPdf,
    });
  } catch (error) {
    console.error('Error creating government exam PDF:', error);
    return res.status(500).json({
      message: 'Internal server error. Please try again later.',
      status: 'error',
      statusCode: 500,
      error: error.message,
    });
  }
};

export const getGovernmentExamPdfs = async (req, res) => {
  try {
    const { government_exam, year, status = '1' } = req.body;

    if (government_exam && !mongoose.Types.ObjectId.isValid(government_exam)) {
      return res.status(400).json({
        message: 'Invalid government_exam ID format.',
        status: 'error',
        statusCode: 400,
      });
    }

    // Validate year if provided
    if (year && (isNaN(year) || year < 1000 || year > 9999)) {
      return res.status(400).json({
        message: 'Year must be a valid four-digit number (e.g., 2010, 2011).',
        status: 'error',
        statusCode: 400,
      });
    }

  
    const filter = { status };
    
    if (government_exam) {
      filter.government_exam = new mongoose.Types.ObjectId(government_exam);
    }
    
    if (year) {
      filter.year = parseInt(year);
    }

  
    const pdfs = await GovernmentExamPdf.find(filter)
      .populate('government_exam', 'name category')
      .sort({ year: 1, createdAt: -1 }); 

    if (pdfs.length === 0) {
      return res.status(404).json({
        message: 'No PDFs found for the specified criteria.',
        status: 'success',
        statusCode: 404,
        data: [],
      });
    }

    return res.status(201).json({
      message: 'Government Exam PDFs retrieved successfully.',
      status: 'success',
      statusCode: 201,
      data: pdfs,
      count: pdfs.length,
    });

  } catch (error) {
    console.error('Error retrieving government exam PDFs:', error);
    return res.status(500).json({
      message: 'Internal server error. Please try again later.',
      status: 'error',
      statusCode: 500,
      error: error.message,
    });
  }
};
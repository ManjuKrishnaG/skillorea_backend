import multer from "multer";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import dotenv from "dotenv";

dotenv.config();

// S3 client configuration
const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

// Helper function to determine S3 subfolder based on field name
const getSubfolder = (fieldname) => {
  switch (fieldname) {
    case "aadhaar_image_front":
      return "subscription/aadhar_front";
    case "aadhaar_image_back":
      return "subscription/aadhar_back";
    case "pan_image_front":
      return "subscription/pan_front";
    case "pan_image_back":
      return "subscription/pan_back";
    case "student_profile_img":
      return "profile/";
    case "academy_images":
      return "subscription/academy_images";
    default:
      throw new Error(
        "Invalid field name. Only Aadhaar, PAN, and profile images are allowed."
      );
  }
};

// Multer memory storage
const storage = multer.memoryStorage();

// Allowed mimetypes
const fileFilter = (req, file, cb) => {
  const allowedFields = [
    "aadhaar_image_front",
    "aadhaar_image_back",
    "fileUploadImg",
    "pan_image_front",
    "pan_image_back",
    "student_profile_img",
    "doctor_profile_img",
    "cover_image",
    "description_image",
    "inner_image",
    "audio",
    "transcript_image",
    "teacher_profile_image",
    "category_image",
    "subcategory_image",
    "club_image",
    "speciality_icon",
    "course_details_pdf",
    "academy_images",
    "profile_image",
    "voice_model_image",
    "file",
    "question_answerFiles",
    "mind_2_matter",
    "video_url",
    "pdf"
  ];
  const allowedImageTypes = ["image/jpeg", "image/png", "image/jpg"];
  const allowedAudioTypes = ["audio/mpeg", "audio/wav", "audio/mp3"];
  const allowedVideoTypes = ["video/mp4"];
  const allowedPdfs = ["application/pdf"]

  if (!allowedFields.includes(file.fieldname)) {
    return cb(
      new Error("Invalid field name. Only specified fields are allowed.")
    );
  }

  if (
    allowedImageTypes.includes(file.mimetype) ||
    allowedAudioTypes.includes(file.mimetype) ||
    allowedVideoTypes.includes(file.mimetype) ||
    allowedPdfs.includes(file.mimetype)
  ) {
    cb(null, true);
  } else {
    cb(
      new Error(
        "Invalid file type. Only JPG, JPEG, PNG, MP3, WAV, and MP4 are allowed."
      )
    );
  }
};

// Upload file to S3
const uploadToS3 = async (file, subfolder) => {
  console.log("bucket uplaoding")
  const uniqueFilename = `${uuidv4()}${path.extname(file.originalname)}`;
  const params = {
    Bucket: process.env.S3_BUCKET_NAME,
    Key: `${subfolder}/${uniqueFilename}`,
    Body: file.buffer,
    ContentType: file.mimetype,
  };

  try {
    const command = new PutObjectCommand(params);
    await s3.send(command);
    return uniqueFilename;
  } catch (error) {
    console.error("Error uploading to S3:", error);
    throw error;
  }
};

// Multer setup
const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 500 * 1024 * 1024 }, // 500 MB
});

// Middleware to handle upload + S3 upload
const processUploads = async (req, res, next) => {
  try {
    if (!req.files) {
      throw new Error("No files uploaded.");
    }

    const uploadedFiles = {};
    const files = req.files;

    for (const fileField of Object.keys(files)) {
      const subfolder = getSubfolder(fileField);

      const uploadedFieldFiles = await Promise.all(
        files[fileField].map(async (file) => {
          const uniqueFilename = await uploadToS3(file, subfolder);
          return uniqueFilename;
        })
      );

      uploadedFiles[fileField] =
        uploadedFieldFiles.length === 1
          ? uploadedFieldFiles[0]
          : uploadedFieldFiles;
    }

    req.uploadedFiles = uploadedFiles;
    next();
  } catch (error) {
    console.error("Error in processing uploads:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export { upload, processUploads };













// import multer from "multer";
// import path from "path";
// import { v4 as uuidv4 } from "uuid";
// import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
// import dotenv from "dotenv";

// dotenv.config();

// // S3 client configuration
// const s3 = new S3Client({
//   region: process.env.AWS_REGION,
//   credentials: {
//     accessKeyId: process.env.AWS_ACCESS_KEY_ID,
//     secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
//   },
// });

// // Helper function to determine S3 subfolder based on field name
// const getSubfolder = (fieldname) => {
//   switch (fieldname) {
//     case "aadhaar_image_front":
//       return "subscription/aadhar_front";
//     case "aadhaar_image_back":
//       return "subscription/aadhar_back";
//     case "pan_image_front":
//       return "subscription/pan_front";
//     case "pan_image_back":
//       return "subscription/pan_back";
//     case "student_profile_img":
//       return "profile/";
//       case "academy_images":
//       return "subscription/academy_images"
//     default:
//       throw new Error(
//         "Invalid field name. Only Aadhaar, PAN, and profile images are allowed."
//       );
//   }
// };

// // Multer memory storage (buffer for direct S3 upload)
// const storage = multer.memoryStorage();

// // Multer file filter to validate field names and file types
// const fileFilter = (req, file, cb) => {
//   const allowedFields = [
//     "aadhaar_image_front",
//     "aadhaar_image_back",
//     "pan_image_front",
//     "pan_image_back",
//     "student_profile_img",
//     "cover_image",
//     "inner_image",
//     "audio",
//     "transcript_image",
//     "teacher_profile_image",
//     "category_image",
//     "subcategory_image",
//     "club_image",
//     "speciality_icon",
//     "academy_images"
//   ];
//   const allowedImageTypes = ["image/jpeg", "image/png", "image/jpg"];
//   const allowedAudioTypes = ["audio/mpeg", "audio/wav", "audio/mp3"];
//   const allowedVideoTypes = ["video/mp4"]; // ✅ Add MP4 support

//   if (!allowedFields.includes(file.fieldname)) {
//     return cb(new Error("Invalid field name. Only specified fields are allowed."));
//   }
//   if (
//     allowedImageTypes.includes(file.mimetype) ||
//     allowedAudioTypes.includes(file.mimetype) ||
//     allowedVideoTypes.includes(file.mimetype) // ✅ Check for MP4
//   ) {
//     cb(null, true); // Accept the file
//   } else {
//     cb(new Error("Invalid file type. Only JPG, JPEG, PNG, MP3, WAV, and MP4 are allowed."));
//   }
// };

// // Upload function to save files to S3
// const uploadToS3 = async (file, subfolder) => {
//   const uniqueFilename = `${uuidv4()}${path.extname(file.originalname)}`;
//   const params = {
//     Bucket: process.env.S3_BUCKET_NAME,
//     Key: `${subfolder}/${uniqueFilename}`,
//     Body: file.buffer,
//     ContentType: file.mimetype,
//   };

//   console.log("Uploading to S3 with params:", params);

//   try {
//     const command = new PutObjectCommand(params);
//     const response = await s3.send(command);
//     console.log("S3 upload response:", response); // Log S3 response
//     return uniqueFilename;
//   } catch (error) {
//     console.error("Error uploading to S3:", error); // Log errors
//     throw error;
//   }
// };

// // Multer setup to handle file uploads with memory storage
// const upload = multer({
//   storage,
//   fileFilter,
//   limits: { fileSize: 500 * 1024 * 1024 },  // Max file size: 5 MB
// });

// // Middleware to process uploads and upload to S3
// const processUploads = async (req, res, next) => {
//   try {
//     if (!req.files) {
//       throw new Error("No files uploaded.");
//     }

//     console.log("Files received:", req.files);

//     const uploadedFiles = {};
//     const files = req.files;

//     for (const fileField of Object.keys(files)) {
//       console.log(`Processing field: ${fileField}`);
//       const subfolder = getSubfolder(fileField);
//       console.log(`Subfolder determined: ${subfolder}`);
//       const uniqueFilename = await uploadToS3(files[fileField][0], subfolder);
//       console.log(`Uploaded file: ${uniqueFilename}`);
//       uploadedFiles[fileField] = uniqueFilename;
//     }

    
//     req.uploadedFiles = uploadedFiles;
//     next();
//   } catch (error) {
//     console.error("Error in processing uploads:", error);
//     res.status(500).json({
//       success: false,
//       message: error.message,
//     });
//   }
// };

// export { upload, processUploads };

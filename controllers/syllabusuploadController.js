import SubjectChapter from "../models/syllabusuploadmodel.js";
import { v4 as uuidv4 } from "uuid";
import path from "path";
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import Grade from "../models/student_models/student_Grade_Model.js";
import StudentBoard from "../models/student_models/StudentBoard.js";
import Subject from "../models/subject_model.js";
import { subject_syllbus_pdf, question_answerFiles } from "../config/staticPaths.js";
import mongoose from "mongoose";
import Student from "../models/student_models/studentModel.js";
import Attempts from "../models/Test_Model/attemptsModel.js";
import { TranslationServiceClient } from "@google-cloud/translate";
import axios from 'axios';
import pdf from 'pdf-parse';
import TeacherActivityModel from "../models/super_admin_models/sharedModels/TeacherActivityModel.js";
import SuperAdmin from "../models/super_admin_model.js";


const credentials = JSON.parse(
  Buffer.from(process.env.GOOGLE_SERVICE_ACCOUNT_KEY_BASE64, "base64").toString("utf8")
);
 
  
  const translationClient = new TranslationServiceClient({ credentials });

// Initialize S3 client
const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const getPdfPageCount = async (fileBuffer) => {
  try {
    const data = await pdf(fileBuffer);
    return data.numpages;
  } catch (err) {
    console.error("PDF parse error:", err);
    return 0;
  }
};



// Upload subtitle file to S3
const uploadFileToS3 = async (file) => {
  const uniqueFilename = `${uuidv4()}${path.extname(file.originalname)}`;
  const params = {
    Bucket: process.env.S3_BUCKET_NAME,
    Key: `uploadsyllabus/${uniqueFilename}`, 
    Body: file.buffer,
    ContentType: file.mimetype,
  };

  try {
    const command = new PutObjectCommand(params);
    await s3.send(command);
    return uniqueFilename;
  } catch (error) {
    throw new Error("Error uploading file to S3: " + error.message);
  }
};

// Upload Question-Answer file to S3
const uploadQuestionAnswerToS3 = async (file) => {
  const uniqueFilename = `${uuidv4()}${path.extname(file.originalname)}`;
  const params = {
    Bucket: process.env.S3_BUCKET_NAME,
    Key: `subjectquestionanswer/${uniqueFilename}`,
    Body: file.buffer,
    ContentType: file.mimetype,
  };

  try {
    const command = new PutObjectCommand(params);
    await s3.send(command);
    return uniqueFilename;
  } catch (error) {
    throw new Error("Error uploading question-answer file to S3: " + error.message);
  }
};

// Upload Mind2Matter file to S3
const uploadMind2MatterToS3 = async (file) => {
  const uniqueFilename = `${uuidv4()}${path.extname(file.originalname)}`;

  const params = {
    Bucket: process.env.S3_BUCKET_NAME,
    Key: `mind2matter/${uniqueFilename}`,
    Body: file.buffer,
    ContentType: file.mimetype,
  };

  try {
    const command = new PutObjectCommand(params);
    await s3.send(command);
    // Return just the filename
    return uniqueFilename;
  } catch (error) {
    throw new Error("Error uploading file to S3: " + error.message);
  }
};

// Upload book back file to S3
const uploadbookbackToS3 = async (file) => {
  const uniqueFilename = `${uuidv4()}${path.extname(file.originalname)}`;

  const params = {
    Bucket: process.env.S3_BUCKET_NAME,
    Key: `book_back/${uniqueFilename}`,
    Body: file.buffer,
    ContentType: file.mimetype,
  };

  try {
    const command = new PutObjectCommand(params);
    await s3.send(command);
    // Return just the filename
    return uniqueFilename;
  } catch (error) {
    throw new Error("Error uploading file to S3: " + error.message);
  }
};

export const uploadSubjectChapter = async (req, res) => {
  const sub = req.user?.sub;
  if (!sub) {
    return res.status(401).json({
      statusCode: 401,
      message: "No sub found",
      forceLogout: true
    });
  }

  const superAdminId = await SuperAdmin.findOne({
    cognito_sub : sub
  })

  if(!superAdminId){
    return res.status(400).json({
      statusCOde : 400,
      message : "No super admin found"
    })
  }


  const {
    subjectName,
    chapterName,
    sub_heading,
    grade,
    board,
    chapterNumber,
    videoLink,
    status = 1
  } = req.body;



  const file = req.files?.file?.[0] || null;
  const questionAnswerFiles = req.files?.question_answerFiles || [];
  const mind2Matter = req.files?.mind_2_matter || [];
  const bookBack = req.files?.book_back_files || [];

    let subjectIds;
  if (typeof subjectName === "string") {
    // Check if it's JSON array string or comma-separated
    if (subjectName.startsWith("[")) {
      subjectIds = JSON.parse(subjectName);
    } else if (subjectName.includes(",")) {
      subjectIds = subjectName.split(",").map(id => id.trim());
    } else {
      subjectIds = [subjectName.trim()];
    }
  } else if (Array.isArray(subjectName)) {
    subjectIds = subjectName;
  } else {
    subjectIds = [];
  }
  if (!chapterNumber || isNaN(chapterNumber) || chapterNumber <= 0) {
    return res.status(400).json({
      status: "fail",
      statusCode: 400,
      message: "Invalid chapter number. It must be a positive number.",
    });
  }

  if (!Array.isArray(subjectIds)) {
    return res.status(400).json({
      statusCode: 400,
      message: "Subject Names must be an array"
    });
  }

  try {
    // Validate grade
    const gradeDocument = mongoose.Types.ObjectId.isValid(grade)
      ? await Grade.findById(grade)
      : await Grade.findOne({ grade_name: grade });
    if (!gradeDocument) {
      return res.status(404).json({ status: "fail", statusCode: 404, message: "Grade not found." });
    }

    // Validate board
    const boardDocument = mongoose.Types.ObjectId.isValid(board)
      ? await StudentBoard.findById(board)
      : await StudentBoard.findOne({ name: board });
    if (!boardDocument) {
      return res.status(404).json({ status: "fail", statusCode: 404, message: "Board not found." });
    }

    // Process each subject ID - upload files separately for each
    const results = [];
    const errors = [];

    for (const subId of subjectIds) {
      try {
        // Validate subject
        const subjectDocument = mongoose.Types.ObjectId.isValid(subId)
          ? await Subject.findById(subId)
          : await Subject.findOne({ title: subId });
        
        if (!subjectDocument) {
          errors.push({
            subjectId: subId,
            message: "Subject not found"
          });
          continue;
        }

        // Upload subtitle file separately for this subject
        let uniqueFilename = '';
        if (file) {
          uniqueFilename = await uploadFileToS3(file);
        }

        // Upload QA files separately for this subject
        const questionAnswerFileLinks = [];
        for (const questionFile of questionAnswerFiles) {
          const uploadedFileName = await uploadQuestionAnswerToS3(questionFile);
          questionAnswerFileLinks.push(
            `https://studysmartdocuments.s3.ap-south-1.amazonaws.com/subjectquestionanswer/${uploadedFileName}`
          );
        }

        // Count pages from QA PDFs
        let totalPages = 0;
        for (const url of questionAnswerFileLinks) {
          try {
            const response = await axios.get(url, { responseType: "arraybuffer" });
            const pdfBuffer = response.data;
            const data = await pdf(pdfBuffer);
            totalPages += data.numpages || 0;
          } catch (err) {
            console.error(`Failed to parse PDF: ${url}`, err.message);
          }
        }

        // Upload Mind2Matter separately for this subject
        let mind2MatterFileLinks = [];
        for (const mind2MatterFile of mind2Matter) {
          const uploadedFileName = await uploadMind2MatterToS3(mind2MatterFile);
          mind2MatterFileLinks.push(
            `https://studysmartdocuments.s3.ap-south-1.amazonaws.com/mind2matter/${uploadedFileName}`
          );
        }

        // Upload BookBack separately for this subject
        let bookBackFileLinks = [];
        for (const bookBackFile of bookBack) {
          const uploadedFileName = await uploadbookbackToS3(bookBackFile);
          bookBackFileLinks.push(
            `https://studysmartdocuments.s3.ap-south-1.amazonaws.com/book_back/${uploadedFileName}`
          );
        }

        // Check for existing chapter
        let existingChapter = await SubjectChapter.findOne({
          subjectName: subjectDocument._id,
          chapterName,
          chapterNumber,
          grade: gradeDocument._id,
          board: boardDocument._id,
        });

        if (existingChapter) {
          const subHeadingExist = existingChapter.subtitles.some(
            (sub) => sub.sub_heading === sub_heading
          );
          
          if (subHeadingExist) {
            errors.push({
              subjectId: subId,
              subjectName: subjectDocument.title,
              message: "Duplicate subheading already exists in this chapter."
            });
            continue;
          }

          existingChapter.subtitles.push({
            sub_heading,
            file: uniqueFilename || '',
            videoLink: videoLink || '',
          });

          let fileUpdated = false;
          const uploadedFileLinks = {};

          // Replace QA file
          if (questionAnswerFileLinks.length > 0) {
            existingChapter.question_answerFiles = [questionAnswerFileLinks[0]];
            existingChapter.qa_page_count = totalPages;
            uploadedFileLinks.question_answerFile = questionAnswerFileLinks[0];
            fileUpdated = true;
          }

          // Replace Mind2Matter file
          if (mind2MatterFileLinks.length > 0) {
            existingChapter.mind_2_matter = [mind2MatterFileLinks[0]];
            uploadedFileLinks.mind_2_matterFile = mind2MatterFileLinks[0];
            fileUpdated = true;
          }

          // Replace BookBack file
          if (bookBackFileLinks.length > 0) {
            existingChapter.book_back = [bookBackFileLinks[0]];
            uploadedFileLinks.book_backFile = bookBackFileLinks[0];
            fileUpdated = true;
          }

          await existingChapter.save();

          if (fileUpdated) {
            await TeacherActivityModel.create({
              userId: superAdminId,
              createdBy : "Super Admin",
              activityName: "Uploaded Existing Chapter",
              referenceId: existingChapter._id,
              title: `Updated chapter "${chapterName}" for subject "${subjectDocument.title}"`,
              date: new Date(),
              meta: {
                chapterName,
                subjectName: subjectDocument.title,
                grade: gradeDocument.grade_name,
                uploadedFiles: uploadedFileLinks
              }
            });
          }

          results.push({
            subjectId: subId,
            subjectName: subjectDocument.title,
            status: "updated",
            chapterId: existingChapter._id,
            uploadedFiles: uploadedFileLinks
          });

        } else {
          // Create new chapter
          const newSubjectChapter = new SubjectChapter({
            subjectName: subjectDocument._id,
            chapterName,
            grade: gradeDocument._id,
            board: boardDocument._id,
            chapterNumber,
            status,
            subtitles: [{
              sub_heading,
              file: uniqueFilename || '',
              videoLink: videoLink || ''
            }],
            question_answerFiles: questionAnswerFileLinks.length > 0 ? [questionAnswerFileLinks[0]] : [],
            qa_page_count: totalPages,
            ...(mind2MatterFileLinks.length > 0 && { mind_2_matter: [mind2MatterFileLinks[0]] }),
            ...(bookBackFileLinks.length > 0 && { book_back: [bookBackFileLinks[0]] }),
          });

          await newSubjectChapter.save();

          const uploadedFileLinks = {
            question_answerFile: questionAnswerFileLinks[0] || null,
            mind_2_matterFile: mind2MatterFileLinks[0] || null,
            book_backFile: bookBackFileLinks[0] || null
          };

          await TeacherActivityModel.create({
            userId: superAdminId,
            createdBy : "Super Admin",
            activityName: "Uploaded New Chapter",
            referenceId: newSubjectChapter._id,
            title: `Created new chapter "${chapterName}" for subject "${subjectDocument.title}"`,
            date: new Date(),
            meta: {
              chapterName,
              subjectName: subjectDocument.title,
              grade: gradeDocument.grade_name,
              uploadedFiles: uploadedFileLinks
            }
          });

          results.push({
            subjectId: subId,
            subjectName: subjectDocument.title,
            status: "created",
            chapterId: newSubjectChapter._id,
            uploadedFiles: uploadedFileLinks
          });
        }

      } catch (subjectError) {
        errors.push({
          subjectId: subId,
          message: subjectError.message
        });
      }
    }

    // Return comprehensive response
    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: `Processed ${results.length} subject(s) successfully${errors.length > 0 ? `, ${errors.length} failed` : ''}.`,
      data: {
        successful: results,
        failed: errors,
        summary: {
          total: subjectIds.length,
          successful: results.length,
          failed: errors.length
        }
      }
    });

  } catch (error) {
    console.error("Error:", error);
    return res.status(500).json({
      status: "fail",
      statusCode: 500,
      message: error.message,
    });
  }
};



// export const uploadSubjectChapter = async (req, res) => {
//   const {
//     subjectName,
//     chapterName,
//     sub_title,
//     sub_heading,
//     grade,
//     board,
//     chapterNumber,
//     videoLink,
//     status = 1 
//   } = req.body;

//   const file = req.files?.file?.[0];
//   const questionAnswerFiles = req.files?.question_answerFiles || [];
//   const mind2Matter = req.files?.mind_2_matter || [];
//   const bookBack = req.files?.book_back_files || [];

//   if (!chapterNumber || isNaN(chapterNumber) || chapterNumber <= 0) {
//     return res.status(400).json({
//       status: "fail",
//       statusCode: 400,
//       message: "Invalid chapter number. It must be a positive number.",
//     });
//   }

//   try {
//     // Fetch Subject by ID or title
//     let subjectDocument;
//     if (mongoose.Types.ObjectId.isValid(subjectName)) {
//       subjectDocument = await Subject.findById(subjectName);
//       console.log('subjectDocument', subjectDocument);
//     } else {
//       subjectDocument = await Subject.findOne({ title: subjectName });
//     }

//     if (!subjectDocument) {
//       return res.status(404).json({
//         status: "fail",
//         statusCode: 404,
//         message: "Subject not found.",
//       });
//     }

//     // Fetch Grade by ID or name
//     const gradeDocument = mongoose.Types.ObjectId.isValid(grade)
//       ? await Grade.findById(grade)
//       : await Grade.findOne({ grade_name: grade });

//     console.log("gradeDocument", gradeDocument);

//     if (!gradeDocument) {
//       return res.status(404).json({
//         status: "fail",
//         statusCode: 404,
//         message: "Grade not found.",
//       });
//     }

//     // Fetch Board by ID or name
//     const boardDocument = mongoose.Types.ObjectId.isValid(board)
//       ? await StudentBoard.findById(board)
//       : await StudentBoard.findOne({ name: board });

//     if (!boardDocument) {
//       return res.status(404).json({
//         status: "fail",
//         statusCode: 404,
//         message: "Board not found.",
//       });
//     }

//     // Upload subtitle file to S3 if provided
//     let uniqueFilename = '';
//     if (file) {
//       uniqueFilename = await uploadFileToS3(file);
//     }

//     // Upload question-answer files (if any)
//     const questionAnswerFileNames = [];
//     for (const questionFile of questionAnswerFiles) {
//       const uploadedFileName = await uploadQuestionAnswerToS3(questionFile);
//       questionAnswerFileNames.push(
//         `https://studysmartdocuments.s3.ap-south-1.amazonaws.com/subjectquestionanswer/${uploadedFileName}`
//       );
//     }

//     // Upload mind2Matter files if they exist
//     let mind2MatterFileNames = [];
//     if (mind2Matter && mind2Matter.length > 0) {
//       for (const mind2MatterFile of mind2Matter) {
//         const uploadedFileName = await uploadMind2MatterToS3(mind2MatterFile);
//         mind2MatterFileNames.push(
//           `https://studysmartdocuments.s3.ap-south-1.amazonaws.com/mind2matter/${uploadedFileName}`
//         );
//       }
//     }

//     // Upload book_back files if they exist
//     let bookBackFileNames = [];
//     if (bookBack && bookBack.length > 0) {
//       for (const bookBackFile of bookBack) {
//         const uploadedFileName = await uploadbookbackToS3(bookBackFile);
//         bookBackFileNames.push(
//           `https://studysmartdocuments.s3.ap-south-1.amazonaws.com/book_back/${uploadedFileName}`
//         );
//       }
//     }

//     // Check if chapter exists
//     let existingChapter = await SubjectChapter.findOne({
//       subjectName: subjectDocument._id,
//       chapterName,
//       chapterNumber,
//       grade: gradeDocument._id,
//       board: boardDocument._id,
//     });
//     console.log('existingChapter', existingChapter);

//     if (existingChapter) {
//       // Check for duplicate subtitle
//       const subtitleExists = existingChapter.subtitles.some(
//         (subtitle) => subtitle.sub_title === sub_title
//       );

//       if (subtitleExists) {
//         return res.status(409).json({
//           status: "fail",
//           statusCode: 409,
//           message: "Duplicate subtitle: A subtitle with the same name already exists in this chapter.",
//         });
//       }

//       // Add new subtitle with video link
//       existingChapter.subtitles.push({
//         sub_title,
//         sub_heading,
//         file: uniqueFilename || '',
//         videoLink: videoLink || '',
//       });

//       // Add question-answer files
//       existingChapter.question_answerFiles.push(...questionAnswerFileNames);
      
//       // Only update mind_2_matter if new files were uploaded
//       if (mind2MatterFileNames.length > 0) {
//         existingChapter.mind_2_matter = mind2MatterFileNames;
//       }
      
//       // Only update book_back if new files were uploaded
//       if (bookBackFileNames.length > 0) {
//         existingChapter.book_back = bookBackFileNames;
//       }

//       await existingChapter.save();

//       return res.status(201).json({
//         status: "success",
//         statusCode: 201,
//         message: "Subtitle, video link, and files added successfully.",
//         data: existingChapter,
//       });
//     }

//     // Create new chapter with video link
//     const newSubjectChapter = new SubjectChapter({
//       subjectName: subjectDocument._id,
//       chapterName,
//       grade: gradeDocument._id,
//       board: boardDocument._id,
//       chapterNumber,
//       status, // Include the status field
//       subtitles: [{
//         sub_title,
//         sub_heading,
//         file: uniqueFilename || '',
//         videoLink: videoLink || ''
//       }],
//       question_answerFiles: questionAnswerFileNames,
//       ...(mind2MatterFileNames.length > 0 && { mind_2_matter: mind2MatterFileNames }),
//       ...(bookBackFileNames.length > 0 && { book_back: bookBackFileNames }),
//     });

//     await newSubjectChapter.save();

//     return res.status(201).json({
//       status: "success",
//       statusCode: 201,
//       message: "Subject Chapter created successfully with video link.",
//       data: newSubjectChapter,
//     });

//   } catch (error) {
//     console.error("Error:", error);
//     return res.status(500).json({
//       status: "fail",
//       statusCode: 500,
//       message: error.message,
//     });
//   }
// };


export const update_chapters_mind_2_matter_file = async (req, res) => {
  try {
    // Extract chapterId from request
    const { subject_chapter_Id, file_index = 0 } = req.body;

    // Validate ObjectId
    if (!subject_chapter_Id) {
      return res.status(400).json({ statusCode: 401, success: false, message: 'Invalid chapter ID' });
    }

    // Check if file exists
    if (!req.file) {
      return res.status(400).json({ statusCode: 401, success: false, message: 'PDF file required' });
    }

    // Upload file to S3
    const s3Upload_file_path = await uploadMind2MatterToS3(req.file);

    // Create the full URL path for storage
    const fullUrlPath = `https://studysmartdocuments.s3.ap-south-1.amazonaws.com/mind2matter/${s3Upload_file_path}`;

    // Prepare update - assuming we're updating the file at the specified index
    const updateQuery = {};
    updateQuery[`mind_2_matter.${file_index}`] = fullUrlPath;

    // Update the document in MongoDB
    const updatedChapter = await SubjectChapter.findByIdAndUpdate(
      subject_chapter_Id,
      { $set: updateQuery },
      { new: true } // Return the updated document
    );

    if (!updatedChapter) {
      return res.status(404).json({ success: false, message: 'Chapter not found' });
    }

    // Return success response
    return res.status(200).json({
      success: true,
      message: 'Mind2Matter file uploaded successfully',
      data: updatedChapter
    });
  } catch (error) {
    console.error('Error updating mind_2_matter:', error);
    return res.status(500).json({
      success: false,
      message: 'Error updating mind_2_matter file',
      error: error.message
    });
  }
};

export const update_book_back_pdf = async (req, res) => {
  try {
    // Extract chapterId from request
    const { subject_chapter_Id, file_index = 0 } = req.body;

    // Validate ObjectId
    if (!subject_chapter_Id) {
      return res.status(400).json({ statusCode: 401, success: false, message: 'Invalid chapter ID' });
    }

    // Check if file exists
    if (!req.file) {
      return res.status(400).json({ statusCode: 401, success: false, message: 'PDF file required' });
    }

    // Upload file to S3
    const s3Upload_file_path = await uploadbookbackToS3(req.file);

    // Create the full URL path for storage
    const fullUrlPath = `https://studysmartdocuments.s3.ap-south-1.amazonaws.com/book_back/${s3Upload_file_path}`;

    // First, get the current chapter to access existing book_back array
    const chapter = await SubjectChapter.findById(subject_chapter_Id);
    
    if (!chapter) {
      return res.status(404).json({ success: false, message: 'Chapter not found' });
    }
    
    // Initialize book_back as array if it doesn't exist
    if (!chapter.book_back) {
      chapter.book_back = [];
    }
    
    // Add the new file URL to the array
    // If file_index is provided and valid, update at that position
    // Otherwise, push to the end of the array
    if (file_index < chapter.book_back.length) {
      chapter.book_back[file_index] = fullUrlPath;
    } else {
      chapter.book_back.push(fullUrlPath);
    }
    
    // Save the updated chapter
    const updatedChapter = await chapter.save();

    // Return success response
    return res.status(200).json({
      success: true,
      statusCode: 201,
      message: 'book back file uploaded successfully',
      data: updatedChapter
    });
  } catch (error) {
    console.error('Error updating book back:', error);
    return res.status(500).json({
      success: false,
      message: 'Error updating book back file',
      error: error.message
    });
  }
};


export const update_book_file_pdf = async (req, res) => {
  try {
    const { subject_chapter_Id, subtitle_index = 0 } = req.body;

    // Validate inputs
    if (!subject_chapter_Id || subtitle_index < 0) {
      return res.status(400).json({ statusCode: 401, success: false, message: 'Invalid request parameters' });
    }

    if (!req.file) {
      return res.status(400).json({ statusCode: 401, success: false, message: 'PDF file required' });
    }

    // Upload file to S3
    const s3Upload_file_path = await uploadFileToS3(req.file);
    // const fullUrlPath = `https://studysmartdocuments.s3.ap-south-1.amazonaws.com/uploadsyllabus/${s3Upload_file_path}`;
    const fullUrlPath = s3Upload_file_path;

    // Find chapter
    const chapter = await SubjectChapter.findById(subject_chapter_Id);
    if (!chapter) {
      return res.status(404).json({ success: false, message: 'Chapter not found' });
    }

    // Validate subtitles array and index
    if (!Array.isArray(chapter.subtitles) || subtitle_index >= chapter.subtitles.length) {
      return res.status(400).json({ success: false, message: 'Invalid subtitle index' });
    }

    // Update the file URL at the specific subtitle index
    chapter.subtitles[subtitle_index].file = fullUrlPath;

    // Save and return updated document
    const updatedChapter = await chapter.save();

    return res.status(200).json({
      success: true,
      statusCode: 201,
      message: 'Subtitle file updated successfully',
      data: updatedChapter,
    });
  } catch (error) {
    console.error('Error updating subtitle file:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error while updating subtitle file',
      error: error.message,
    });
  }
};




export const getFilteredSubjectChapters = async (req, res) => {
  try {
    const cog_sub = req.user.sub;
 
    const student = await Student.findOne({ cognito_sub: cog_sub });
 
    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Student not found",
      });
    }
 
    const studentId = student._id;
    const { boardId, gradeId, subjectId } = req.body;
    
    if(!subjectId || !boardId || !gradeId) {
      return res.status(400).json({
        status: "fail",
        statusCode: 400,
        message: "Board ID, Grade ID, and Subject ID are required.",
      });
    }

    if(!mongoose.Types.ObjectId.isValid(boardId) || !mongoose.Types.ObjectId.isValid(gradeId) || !mongoose.Types.ObjectId.isValid(subjectId)) {
      return res.status(400).json({
        status: "fail",
        statusCode: 400,
        message: "Invalid Board ID, Grade ID, or Subject ID format.",
      });
    }

    let subject = await Subject.findById(subjectId).select("title").lean();

    let subjectNameOriginal = subject?.title || "Unknown";
    let subjectNameTranslated = subjectNameOriginal;
 
    // Translate subject title if needed
    if (student.langCode && student.langCode !== "en" && subjectNameOriginal !== "தமிழ்") {
      try {
        const request = {
          parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
          contents: [subjectNameOriginal],
          mimeType: "text/plain",
          sourceLanguageCode: "en",
          targetLanguageCode: student.langCode,
        };
 
        const [response] = await translationClient.translateText(request);
        subjectNameTranslated = response.translations[0]?.translatedText || subjectNameOriginal;
      } catch (error) {
        console.error("Subject title translation failed:", error);
      }
    }
 
    const chapters = await SubjectChapter.find({
      board: boardId,
      grade: gradeId,
      subjectName: subjectId,
    })
      .populate({
        path: "subjectName",
        model: "Subject",
        select: "title",
      })
      .sort({ chapterNumber: 1 })
      .lean();
 
    if (!chapters || chapters.length === 0) {
      return res.status(404).json({
        status: "fail",
        statusCode: 404,
        message: "No chapters found for the provided filters.",
      });
    }
 
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);
 
    let isAttemptAvailable = await Attempts.findOne({
      userId: studentId,
      date: { $gte: startOfDay, $lte: endOfDay },
      subjectId,
    });
 
    if (!isAttemptAvailable) {
      await Attempts.deleteMany({
        userId: studentId,
        date: { $lt: startOfDay },
        subjectId,
      });
 
      const newAttempt = new Attempts({
        userId: studentId,
        date: new Date(),
        subjectId,
      });
 
      isAttemptAvailable = await newAttempt.save();
    }
 
    // Translation preparation
    let translatedChapters = chapters;
 
    if (student.langCode && student.langCode !== "en" && subjectNameOriginal !== "தமிழ்") {
      const textsToTranslate = [];
      const indexMap = [];
 
      chapters.forEach((chapter, chapterIdx) => {
        if (chapter.chapterName) {
          indexMap.push({ chapterIdx, type: "chapterName", originalText: chapter.chapterName });
          textsToTranslate.push(chapter.chapterName);
        }
 
        chapter.subtitles.forEach((subtitle, subtitleIdx) => {
          if (subtitle.sub_heading) {
            indexMap.push({
              chapterIdx,
              subtitleIdx,
              type: "sub_heading",
              originalText: subtitle.sub_heading,
            });
            textsToTranslate.push(subtitle.sub_heading);
          }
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
          const translatedTexts = response.translations.map((t) => t.translatedText);
 
          translatedChapters = JSON.parse(JSON.stringify(chapters)); // deep copy
 
          translatedTexts.forEach((translatedText, idx) => {
            const map = indexMap[idx];
            const { chapterIdx, subtitleIdx, type, originalText } = map;
 
            if (type === "chapterName") {
              translatedChapters[chapterIdx].chapterNameOriginal = originalText;
              translatedChapters[chapterIdx].chapterName = translatedText;
            } else if (type === "sub_heading") {
              translatedChapters[chapterIdx].subtitles[subtitleIdx].sub_headingOriginal = originalText;
              translatedChapters[chapterIdx].subtitles[subtitleIdx].sub_heading = translatedText;
            }
          });
        } catch (error) {
          console.error("Translation error:", error);
          translatedChapters = chapters;
 
          // Still set original values for English or fallback
          translatedChapters.forEach((chapter) => {
            chapter.chapterNameOriginal = chapter.chapterName;
            chapter.subtitles = chapter.subtitles.map((sub) => ({
              ...sub,
              sub_headingOriginal: sub.sub_heading,
            }));
          });
        }
      }
    } else {
      // For English, still assign `Original` fields
      translatedChapters.forEach((chapter) => {
        chapter.chapterNameOriginal = chapter.chapterName;
        chapter.subtitles = chapter.subtitles.map((sub) => ({
          ...sub,
          sub_headingOriginal: sub.sub_heading,
        }));
      });
    }
 
    const updatedChapters = translatedChapters.map((chapter) => {
      const { test, subjectName, ...chapterData } = chapter;
 
      return {
        ...chapterData,
        subjectName: subjectNameTranslated,
        subjectNameOriginal: subjectNameOriginal,
        testId: test || null,
        subtitles: chapter.subtitles.map((sub) => ({
          sub_title: sub.sub_title,
          sub_heading: sub.sub_heading,
          sub_headingOriginal: sub.sub_headingOriginal || null,
          fileUrl: `${subject_syllbus_pdf.path}${sub.file}`,
          videoLink: sub.videoLink || null,
        })),
        chapterNameOriginal: chapter.chapterNameOriginal || null,
        question_answerFiles: chapter.question_answerFiles,
        qa_page_count: chapter.qa_page_count || 0
      };
    });
 
    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Chapters retrieved successfully.",
      subjectName: subjectNameTranslated,
      subjectNameOriginal: subjectNameOriginal,
      data: updatedChapters,
      remainingAttempts: isAttemptAvailable.attempts,
    });
  } catch (error) {
    return res.status(500).json({
      status: "fail",
      statusCode: 500,
      message: error.message,
    });
  }
};



export const getSubjectChapterById = async (req, res) => {
  try {
    const { id } = req.params;
    const chapter = await SubjectChapter.findById(id);
    if (!chapter) {
      return res.status(404).json({
        status: "fail",
        statusCode: 404,
        message: "Subject Chapter not found.",
      });
    }
    res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Subject Chapter retrieved successfully.",
      data: chapter,
    });
  } catch (error) {
    res.status(500).json({
      status: "fail",
      statusCode: 500,
      message: error.message,
    });
  }
};




export const updateSubjectChapter = async (req, res) => {
  try {
    const { id } = req.body;
    const {
      subjectName,
      chapterName,
      grade,
      board,
      chapterNumber,
      term,
      subtitles,
      status
    } = req.body;
 
    const files = req.files;
    const mainFile = files?.file?.[0];
    const qaFiles = files?.question_answerFiles || [];
    const mind2MatterFiles = files?.mind_2_matter || [];
    const bookBackFiles = files?.book_back || files?.book_back_files || [];
    const bookFile = files?.book_file?.[0];
 
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Invalid ID format"
      });
    }
 
    // Validate status if provided (1, 2, or 3)
    if (status && ![1, 2, 3].includes(Number(status))) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Invalid status value. Must be 1, 2, or 3"
      });
    }
 
    const chapter = await SubjectChapter.findById(id);
    if (!chapter) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Chapter not found"
      });
    }
 
    // Handle file updates
    if (mainFile) {
      if (chapter.file) await deleteFromS3(chapter.file);
      chapter.file = await uploadFileToS3(mainFile);
    }
 
    // Function to calculate PDF page count
    const calculatePageCount = async (url) => {
      try {
        const response = await axios.get(url, { responseType: "arraybuffer" });
        const pdfBuffer = response.data;
        const data = await pdf(pdfBuffer);
        return data.numpages || 0;
      } catch (err) {
        console.error(`Failed to parse PDF: ${url}`, err.message);
        return 0;
      }
    };
 
    if (qaFiles.length > 0) {
      if (chapter.question_answerFiles?.length > 0) {
        await Promise.all(
          chapter.question_answerFiles.map(file => deleteFromS3(file))
        );
      }
      const newQaFiles = [];
      let totalPages = 0;
     
      for (const qaFile of qaFiles) {
        const uploadedFileName = await uploadQuestionAnswerToS3(qaFile);
        const fileUrl = `https://studysmartdocuments.s3.ap-south-1.amazonaws.com/subjectquestionanswer/${uploadedFileName}`;
        newQaFiles.push(fileUrl);
       
        // Calculate page count for each new file
        const pageCount = await calculatePageCount(fileUrl);
        totalPages += pageCount;
      }
     
      chapter.question_answerFiles = newQaFiles;
      chapter.qa_page_count = totalPages;
    }
 
    if (mind2MatterFiles.length > 0) {
      if (chapter.mind_2_matter) await deleteFromS3(chapter.mind_2_matter);
      const newMind2MatterFiles = [];
      for (const mind2MatterFile of mind2MatterFiles) {
        const uploadedFileName = await uploadMind2MatterToS3(mind2MatterFile);
        newMind2MatterFiles.push(
          `https://studysmartdocuments.s3.ap-south-1.amazonaws.com/mind2matter/${uploadedFileName}`
        );
      }
      chapter.mind_2_matter = newMind2MatterFiles[0];
    }
 
    if (bookBackFiles.length > 0) {
      try {
        if (chapter.book_back) {
          await deleteFromS3(chapter.book_back);
        }
        const uploadedFileName = await uploadbookbackToS3(bookBackFiles[0]);
        chapter.book_back = `https://studysmartdocuments.s3.ap-south-1.amazonaws.com/book_back/${uploadedFileName}`;
      } catch (fileError) {
        return res.status(500).json({
          statusCode: 500,
          status: "error",
          message: "Failed to update book_back file",
          details: fileError.message
        });
      }
    }
 
    if (bookFile) {
      if (chapter.book_file) await deleteFromS3(chapter.book_file);
      chapter.book_file = await uploadFileToS3(bookFile);
    }
 
    // Update fields including status
    if (subjectName) chapter.subjectName = subjectName;
    if (chapterName) chapter.chapterName = chapterName;
    if (grade) chapter.grade = grade;
    if (board) chapter.board = board;
    if (chapterNumber) chapter.chapterNumber = chapterNumber;
    if (term) chapter.term = term;
    if (subtitles) chapter.subtitles = subtitles;
    if (status) chapter.status = status;
 
    const updatedChapter = await chapter.save();
 
    return res.status(201).json({
      statusCode: 201,
      status: "success",
      message: "Chapter updated successfully",
      data: updatedChapter
    });
 
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      status: "error",
      message: error.message,
      ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
    });
  }
}



const deleteFromS3 = async (fileKey) => {
  const deleteParams = {
    Bucket: process.env.S3_BUCKET_NAME,
    Key: `uploadsyllabus/${fileKey}`
  };
  await s3.send(new DeleteObjectCommand(deleteParams));
};


export const deleteSubjectChapter = async (req, res) => {
  const { id } = req.body;

  try {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        status: "fail",
        statusCode: 400,
        message: "Invalid ID format",
      });
    }

    const chapter = await SubjectChapter.findByIdAndUpdate(
      id,
      { status: 3 },
      { new: true }
    ).populate('subjectName', 'title'); // Populate subjectName to get the title

    if (!chapter) {
      return res.status(404).json({
        status: "fail",
        statusCode: 404,
        message: "Subject Chapter not found.",
      });
    }

    res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Subject Chapter soft deleted successfully",
      data: {
        id: chapter._id,
        status: chapter.status,
        subjectName: chapter.subjectName?.title || chapter.subjectName, // Handle both populated and non-populated cases
        chapterName: chapter.chapterName,
        board: chapter.board,
        grade: chapter.grade,
        deletedAt: new Date() // Optional: include deletion timestamp
      }
    });

  } catch (error) {
    res.status(500).json({
      status: "fail",
      statusCode: 500,
      message: error.message,
      ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
    });
  }
};

export const getAllSubjectChapters = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Get total count of documents
    const total = await SubjectChapter.countDocuments();

    // Get paginated chapters with all necessary populations
    const chapters = await SubjectChapter.find()
      .populate({
        path: 'subjectName',
        model: 'Subject',
        select: 'title'
      })
      .populate({
        path: 'grade',
        model: 'Grade',
        select: 'grade_name description'
      })
      .populate({
        path: 'board',
        model: 'Student_Board',
        select: 'board_name description'
      })
      .sort({ chapterNumber: 1 })
      .skip(skip)
      .limit(limit)
      .lean();

    if (!chapters || chapters.length === 0) {
      return res.status(404).json({
        status: "fail",
        statusCode: 404,
        message: "No chapters found",
      });
    }

    // Format the response data
    const formattedChapters = chapters.map(chapter => ({
      id: chapter._id,
      subject: {
        id: chapter.subjectName?._id,
        name: chapter.subjectName?.title || chapter.subjectName,
      },
      chapterName: chapter.chapterName,
      grade: {
        id: chapter.grade?._id,
        name: chapter.grade?.grade_name || chapter.grade,
      },
      board: {
        id: chapter.board?._id,
        name: chapter.board?.board_name || chapter.board,
      },
      chapterNumber: chapter.chapterNumber,
      status: chapter.status, // Just adding status field here
      createdAt: chapter.createdAt,
      updatedAt: chapter.updatedAt,
      subtitles: chapter.subtitles.map(subtitle => ({
        subHeading: subtitle.sub_heading,
        subTitle: subtitle.sub_title,
        file: subtitle.file,
        videoLink: subtitle.videoLink
      })),
      questionAnswerFiles: chapter.question_answerFiles,
      mindToMatter: chapter.mind_2_matter,
      bookBack: chapter.book_back,
      testId: chapter.test || null
    }));

    // Calculate pagination metadata
    const totalPages = Math.ceil(total / limit);
    const hasNextPage = page < totalPages;
    const hasPreviousPage = page > 1;

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Chapters retrieved successfully",
      count: chapters.length,
      total,
      pagination: {
        currentPage: page,
        totalPages,
        hasNextPage,
        hasPreviousPage,
        itemsPerPage: limit
      },
      data: formattedChapters
    });

  } catch (error) {
    return res.status(500).json({
      status: "fail",
      statusCode: 500,
      message: error.message,
      ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
    });
  }
};


export const updatePagesCount = async (req, res) => {
  try {
    const { gradeId } = req.body;

    if (!gradeId) {
      return res.status(400).json({
        statusCode: 400,
        message: "gradeId is required"
      });
    }

    // 🔍 Find all chapters with this grade
    const chapters = await SubjectChapter.find({ grade: gradeId });

    if (chapters.length === 0) {
      return res.status(404).json({
        statusCode: 404,
        message: "No chapters found for this grade"
      });
    }

    const updatedChapters = [];

    for (const chapter of chapters) {
      const fileUrl = chapter.question_answerFiles?.[0];

      if (!fileUrl) {
        console.log(`No PDF found for chapter: ${chapter.chapterName}`);
        continue;
      }

      try {
        const response = await axios.get(fileUrl, { responseType: "arraybuffer" });
        const pdfBuffer = response.data;
        const data = await pdf(pdfBuffer);
        const pageCount = data.numpages;

        chapter.qa_page_count = pageCount;
        await chapter.save();

        updatedChapters.push({
          id: chapter._id,
          chapterName: chapter.chapterName,
          pageCount
        });
      } catch (pdfErr) {
        console.warn(`Failed to parse PDF for chapter ${chapter.chapterName}:`, pdfErr.message);
      }
    }

    return res.status(200).json({
      statusCode: 200,
      message: "Page counts updated for applicable chapters",
      updatedCount: updatedChapters.length,
      updatedChapters
    });

  } catch (error) {
    console.error("Bulk page count update failed:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
      error: error.message
    });
  }
};
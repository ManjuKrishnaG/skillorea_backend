import Subject from "../models/subject_model.js";
import Grade from "../models/student_models/student_Grade_Model.js";
import Student_Board from "../models/student_models/StudentBoard.js";
import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import path from "path";
import {subject_img} from "../config/staticPaths.js";
import { TranslationServiceClient } from "@google-cloud/translate";
import studentModel from "../models/student_models/studentModel.js";
import student_Stream_Model from "../models/student_models/student_Stream_Model.js";


const credentials = JSON.parse(
  Buffer.from(process.env.GOOGLE_SERVICE_ACCOUNT_KEY_BASE64, "base64").toString("utf8")
);
 
  // Create a TranslationServiceClient instance with explicit authentication
  const translationClient = new TranslationServiceClient({ credentials });

// AWS S3 Configuration
const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

// Function to upload file to S3
const uploadFileToS3 = async (file) => {
  const uniqueFilename = `${uuidv4()}${path.extname(file.originalname)}`;
  const params = {
    Bucket: process.env.S3_BUCKET_NAME,
    Key: `subjects/${uniqueFilename}`, // Folder structure in S3
    Body: file.buffer,
    ContentType: file.mimetype,
  };

  try {
    const command = new PutObjectCommand(params);
    await s3.send(command);
    return uniqueFilename; // Return unique filename to be stored in DB
  } catch (error) {
    throw new Error("Error uploading file to S3: " + error.message);
  }
};

// Create a new subject
export const createSubject = async (req, res) => {
  try {
    const indexes = await mongoose.connection.collection("subjects").getIndexes();
    if (indexes?.title_1?.unique) {
      try {
        await mongoose.connection.collection("subjects").dropIndex("title_1");
      } catch (err) {
        if (err.codeName !== 'IndexNotFound') {
          console.error("Error dropping index:", err);
        }
      }
    }
    const { title, studentGrade, studentBoarded } = req.body;
    const file = req.file;
    let streamId = req.body.streamId || null
    let groupId = req.body.groupId || null
    // Validate file upload
    if (!file) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "File upload is required.",
      });
    }

    

    // Validate ObjectIds for studentGrade and studentBoarded
    if (!mongoose.isValidObjectId(studentGrade)) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Invalid grade ID.",
      });
    }
    if (!mongoose.isValidObjectId(studentBoarded)) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Invalid board ID.",
      });
    }

    // Verify Grade and Student_Board
    const grade = await Grade.findById(studentGrade);
    if (!grade) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Grade not found.",
      });
    }

    if(grade.grade_name === "11th standard" || grade.grade_name === "12th standard"){
      if(!streamId || !groupId){
        return res.status(400).json({
          statusCode : 400,
          message : "For 11th and 12th students, stream Id and Group Id is required"
        })
      }
    }
    const studentBoard = await Student_Board.findById(studentBoarded);
    if (!studentBoard) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Student board not found.",
      });
    }

    // Upload file to S3
    const uniqueFilename = await uploadFileToS3(file);



    const existingSubject = await Subject.findOne({
       title,
      studentGrade,
      studentBoarded,
    })

    if(existingSubject){
      return res.status(400).json({
        statusCode : 400,
        message : "Subject already exist"
      })
    }
 
    if(grade.grade_name === "11th standard" || grade.grade_name === "12th standard"){
        
    }
    const subject = new Subject({
      title,
      studentGrade,
      studentBoarded,
      studentStream : streamId || null,
      studentGroup : groupId || null,
      fileUploadImg: uniqueFilename, 
    });

    await subject.save();
    res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Subject created successfully.",
      data: subject,
    });
  } catch (error) {
    console.error("Error creating subject:", error);
    res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Error creating subject.",
      error: error.message,
    });
  }
};


export const getSubjects = async (req, res) => {
  try {
    const { boardId, gradeId, streamId, groupId } = req.body;
    const cognito_sub = req.user?.sub;

    if (!boardId || !gradeId) {
      return res.status(400).json({
        message: "Both boardId and gradeId are required.",
        status: "error",
        statusCode: 400,
      });
    }

    if (!cognito_sub) {
      return res.status(400).json({
        message: "cognito_sub not found.",
        status: "error",
        statusCode: 400,
      });
    }

    const student = await studentModel.findOne({ cognito_sub });
    if (!student) {
      return res.status(404).json({
        message: "Student not found.",
        status: "error",
        statusCode: 404,
      });
    }

    let filter = {
      studentBoarded: boardId,
      studentGrade: gradeId,
      status: 1
    };

    if (streamId) {
      filter.studentStream = streamId;
    }
    if (groupId) {
      filter.studentGroup = groupId;
    }


    const subjects = await Subject.find(filter)
      .populate("studentBoarded", "board_name description")
      .populate("studentGrade", "grade_name description");

    if (!subjects || subjects.length === 0) {
      return res.status(404).json({
        message: "No subjects found for the given board and grade.",
        status: "error",
        statusCode: 404,
      });
    }

    // Rest of your existing code remains the same...
    const subjectOrder = [
      "தமிழ்","Tamil" ,"English", "Maths", "Mathematics", "Hindi", "Science", "Biology", "Physics", "Chemistry",
      "Social Science", "History", "Geography", "Civics", "Computer Science", "Basic Computer Skills",
      "Bhoti Language", "Bodh Darshan", "Core English"
    ];

    const knownSubjects = [];
    const unknownSubjects = [];

    subjects.forEach(subject => {
      if (subjectOrder.includes(subject.title)) {
        knownSubjects.push(subject);
      } else {
        unknownSubjects.push(subject);
      }
    });

    const sortedKnownSubjects = knownSubjects.sort((a, b) =>
      subjectOrder.indexOf(a.title) - subjectOrder.indexOf(b.title)
    );

    const finalSubjects = [...sortedKnownSubjects, ...unknownSubjects];

    let subjectsWithFileNames = finalSubjects.map(subject => {
      const subjectObj = subject.toObject();
      return {
        ...subjectObj,
        fileUploadImg: subject.fileUploadImg ? `${subject_img.path}${subject.fileUploadImg}` : null,
        titleOriginal: subjectObj.title,
      };
    });

    // Translation logic remains the same...
    if (student.langCode && student.langCode !== "en") {
      const titlesToTranslate = [];
      const indexMap = new Map();

      subjectsWithFileNames.forEach((subject, index) => {
        if (subject.title && subject.title !== "தமிழ்") {
          const idx = titlesToTranslate.length;
          titlesToTranslate.push(subject.title);
          indexMap.set(idx, index);
        } else if (subject.title === "தமிழ்") {
          subjectsWithFileNames[index].title = "தமிழ்";
          subjectsWithFileNames[index].titleOriginal = "தமிழ்";
        }
      });

      if (titlesToTranslate.length > 0) {
        try {
          const request = {
            parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
            contents: titlesToTranslate,
            mimeType: "text/plain",
            sourceLanguageCode: "en",
            targetLanguageCode: student.langCode,
          };

          const [response] = await translationClient.translateText(request);
          const translatedTitles = response.translations.map(t => t.translatedText);

          translatedTitles.forEach((translatedTitle, idx) => {
            const subjectIndex = indexMap.get(idx);
            subjectsWithFileNames[subjectIndex].title = translatedTitle;
            subjectsWithFileNames[subjectIndex].titleOriginal =
              finalSubjects[subjectIndex]?.title || null;
          });
        } catch (translationError) {
          console.error("Translation error:", translationError);
        }
      }
    }

    return res.status(201).json({
      data: subjectsWithFileNames,
      message: "Subjects fetched successfully.",
      status: "success",
      statusCode: 201,
    });
  } catch (error) {
    return res.status(500).json({
      error: error.message,
      message: "Error fetching subjects.",
      status: "error",
      statusCode: 500,
    });
  }
};






export const getSubjectById = async (req, res) => {
  try {
    const { id } = req.params;
    const subject = await Subject.findById(id)
      .populate("studentGrade", "grade_name description")
      .populate("studentBoarded", "board_name description");

    if (!subject) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Subject not found.",
      });
    }

    res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Subject fetched successfully.",
      data: subject,
    });
  } catch (error) {
    console.error("Error fetching subject:", error);
    res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Error fetching subject.",
      error: error.message,
    });
  }
};


export const updateSubject = async (req, res) => {
  try {
    const { id, title, studentGrade, studentBoarded, status } = req.body;
    const newFileUploadImg = req.file ? await uploadFileToS3(req.file) : null;

    const grade = await Grade.findById(studentGrade);
    if (!grade) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Invalid grade ID.",
      });
    }

    const studentBoard = await Student_Board.findById(studentBoarded);
    if (!studentBoard) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Invalid student board ID.",
      });
    }

    // Get the current subject to check for existing file
    const subject = await Subject.findById(id);
    if (!subject) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Subject not found.",
      });
    }

    // If there was a previous file and it's being replaced, delete the old file from S3
    if (subject.fileUploadImg && newFileUploadImg) {
      const deleteParams = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: `subjects/${subject.fileUploadImg}`,
      };
      try {
        const deleteCommand = new DeleteObjectCommand(deleteParams);
        await s3.send(deleteCommand);
      } catch (error) {
        console.error("Error deleting old file from S3:", error);
      }
    }

    // Prepare update data including status
    const updateData = {
      title,
      studentGrade,
      studentBoarded,
      fileUploadImg: newFileUploadImg || subject.fileUploadImg, // Keep existing if no new file
      status: status || subject.status // Use new status if provided, otherwise keep existing
    };

    // Update the subject with the new details
    const updatedSubject = await Subject.findByIdAndUpdate(
      id,
      updateData,
      { new: true }
    )
      .populate("studentGrade", "grade_name description")
      .populate("studentBoarded", "board_name description");

    res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Subject updated successfully.",
      data: updatedSubject,
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Error updating subject.",
      error: error.message,
    });
  }
};

export const deleteSubject = async (req, res) => {
  try {
    const { id } = req.body;

    const updatedSubject = await Subject.findByIdAndUpdate(
      id,
      { 
        status: 3,
        updated_at: Date.now() 
      },
      { new: true }
    );

    if (!updatedSubject) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Subject not found.",
      });
    }

    res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Subject marked as deleted.",
      data: updatedSubject
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Error performing  delete on subject.",
      error: error.message,
    });
  }
};

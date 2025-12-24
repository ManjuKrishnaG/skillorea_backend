import { PutObjectCommand } from "@aws-sdk/client-s3";
import stringSimilarity from "string-similarity";
import { v4 as uuidv4 } from "uuid";
import path from "path";
import s3 from "../../config/s3.js";
import dotenv from "dotenv";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import fs from "fs";
import QuestionCollection from "../../models/Test_Model/Test_Model.js";
import Subject from "../../models/subject_model.js";
import SubjectChapter from "../../models/syllabusuploadmodel.js";
import Grade from "../../models/student_models/student_Grade_Model.js";
import StudentBoard from "../../models/student_models/StudentBoard.js";
import TestPerformance from "../../models/Test_Model/StudentTestResult.js";
import RewardPoints from "../../models/Test_Model/rewardPoints.js";
import subject from "../../models/subject_model.js";
import { subject_img } from "../../config/staticPaths.js";
import {
  S3Client,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";

import winkNLP from "wink-nlp";
import model from "wink-eng-lite-web-model";
import StudentTestDetail from "../../models/StudentTestDetail/StudentTestDetail.js";
import Student from "../../models/student_models/studentModel.js";
import LiveTestResponse from "../../models/Test_Model/testResponse.js";
import e from "express";
import Attempts from "../../models/Test_Model/attemptsModel.js";
import moment from "moment-timezone";
import StudentTestResponse from "../../models/Test_Model/StudentTestResponse.js";
import { TranslationServiceClient } from "@google-cloud/translate";
import skillDevelopmentQuestionCollection from "../../models/super_admin_models/careerGrowth/skillDevelopment/skillDevelopment_test_model.js";
import studentModel from "../../models/student_models/studentModel.js";
import YogaQuestionCollection from "../../models/super_admin_models/careerGrowth/yoga/yoga_questionCollectionModel.js";
import YogaTestResponseModel from "../../models/super_admin_models/careerGrowth/yoga/yoga_testResponse.js";
import TeacherActivityModel from "../../models/super_admin_models/sharedModels/TeacherActivityModel.js";
import SuperAdmin from "../../models/super_admin_model.js";

const nlp = winkNLP(model);
const its = nlp.its;

dotenv.config();

// Function to upload images to S3
const uploadToS3 = async (file) => {
  const uniqueFilename = `${uuidv4()}${path.extname(file.originalname)}`;
  const s3Params = {
    Bucket: process.env.S3_BUCKET_NAME,
    Key: `questionsdiagrams/${uniqueFilename}`,
    Body: file.buffer,
    ContentType: file.mimetype,
  };
  try {
    await s3.send(new PutObjectCommand(s3Params));
    return `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${s3Params.Key}`;
  } catch (error) {
    throw new Error("Error uploading image to S3");
  }
};

const credentials = JSON.parse(
  Buffer.from(process.env.GOOGLE_SERVICE_ACCOUNT_KEY_BASE64, "base64").toString("utf8")
);

const translationClient = new TranslationServiceClient({ credentials });



//Upload Question
export const createQuestion = async (req, res) => {
  try {

    // const sub = req.user?.sub;

    // const user = await SuperAdmin.findOne({
    //   cognito_sub: sub
    // });

    // if (!user) {
    //   return res.status(400).json({
    //     statusCode: 400,
    //     message: "No user found"
    //   });
    // }
    const { boardId, gradeId, subjectId, chapterId, questions } = req.body;

    // Parse if questions are sent as JSON string (FormData)
    const parsedQuestions = questions
      ? typeof questions === "string"
        ? JSON.parse(questions)
        : questions
      : [];

    // Upload S3 images
    const questionImageUrls = req.files?.questionImage
      ? await Promise.all(req.files.questionImage.map(file => uploadToS3(file)))
      : [];

    const answerImageUrls = req.files?.answerImage
      ? await Promise.all(req.files.answerImage.map(file => uploadToS3(file)))
      : [];

    // Validate required entities
    const [board, grade, subject, chapter] = await Promise.all([
      StudentBoard.findById(boardId),
      Grade.findById(gradeId),
      Subject.findById(subjectId),
      SubjectChapter.findById(chapterId)
    ]);

    if (!board || !grade || !subject || !chapter) {
      return res.status(400).json({
        statusCode: 400,
        status: "fail",
        message: "Board, Grade, Subject or Chapter not found"
      });
    }

    // Get/Create QuestionCollection
    let questionCollection = await QuestionCollection.findOne({ boardId, gradeId, subjectId, chapterId });

    // ✅ Case 1: FormData (Single Question Upload with Images)
    if (!parsedQuestions.length) {
      const {
        question,
        questionType,
        answer,
        keywords,
        mark,
        options,
        correctOptionIndex
      } = req.body;

      // Parse options if sent as string in FormData
      const parsedOptions = options
        ? typeof options === "string"
          ? JSON.parse(options)
          : options
        : [];

      const parsedCorrectIndex = correctOptionIndex !== undefined
        ? Number(correctOptionIndex)
        : undefined;

      const singleQuestion = {
        question,
        questionType,
        mark: Number(mark),
        options: questionType === "MCQ" ? parsedOptions : undefined,
        correctOptionIndex: questionType === "MCQ" ? parsedCorrectIndex : undefined,
        correctAnswer: questionType === "MCQ"
          ? parsedOptions?.[parsedCorrectIndex]
          : ["Short Answer", "Long Answer", "State Precisely", "Answer in Brief"].includes(questionType)
            ? answer
            : undefined,
        answerKeyword: ["Short Answer", "Long Answer", "State Precisely", "Answer in Brief"].includes(questionType)
          ? keywords
          : undefined,
        image: questionImageUrls.length ? questionImageUrls : null,
        answerImage: answerImageUrls.length ? answerImageUrls : null
      };

      if (questionCollection) {
        questionCollection.questions.push(singleQuestion);
        await questionCollection.save();
      } else {
        questionCollection = await QuestionCollection.create({
          boardId,
          gradeId,
          subjectId,
          chapterId,
          chapterName: chapter.chapterName,
          chapterNumber: chapter.chapterNumber,
          questions: [singleQuestion]
        });
      }

      chapter.test = questionCollection._id;
      await chapter.save();
    }

    // ✅ Case 2: Raw JSON (Multiple Questions, no images) Postman, multiple MCQ
    if (parsedQuestions.length) {
      const newQuestions = parsedQuestions.map(q => ({
        question: q.question,
        questionType: q.questionType,
        options: q.questionType === "MCQ" ? q.options : undefined,
        correctOptionIndex: q.questionType === "MCQ" ? q.correctOptionIndex : undefined,
        correctAnswer: q.questionType === "MCQ"
          ? q.options?.[q.correctOptionIndex]
          : ["Short Answer", "Fill in the Blanks", "Long Answer", "State Precisely", "Answer in Brief"].includes(q.questionType)
            ? q.correctAnswer
            : undefined,
        answerKeyword: ["Short Answer", "Fill in the Blanks", "Long Answer", "State Precisely", "Answer in Brief"].includes(q.questionType)
          ? q.answerKeyword
          : undefined,
        matchingPairs: q.questionType === "Matching" ? q.matchingPairs : undefined,
        mark: q.mark,
        image: q.image || null,
        answerImage: q.answerImage || null
      }));

      if (questionCollection) {
        questionCollection.questions.push(...newQuestions);
        await questionCollection.save();
      } else {
        questionCollection = await QuestionCollection.create({
          boardId,
          gradeId,
          subjectId,
          chapterId,
          chapterName: chapter.chapterName,
          chapterNumber: chapter.chapterNumber,
          questions: newQuestions
        });
      }

      chapter.test = questionCollection._id;
      await chapter.save();
    }


    // await TeacherActivityModel.create({
    //   userId: user?._id,
    //   createdBy : "Super Admin",
    //   activityName: "Added Question(s)",
    //   referenceId: questionCollection._id,
    //   title: `Added ${parsedQuestions.length || 1} question${parsedQuestions.length > 1 ? "s" : ""} to chapter "${chapter?.chapterName}"`,
    //   date: new Date(),
    //   meta: {
    //     createdBy: "Super Admin",
    //     boardId,
    //     gradeId,
    //     subjectId,
    //     chapterId,
    //     chapterName: chapter?.chapterName,
    //     totalQuestions: questionCollection.questions.length,
    //     newlyAddedCount: parsedQuestions.length || 1,
    //     type: parsedQuestions.length ? "Bulk Upload" : "Single Upload"
    //   }
    // });


    return res.status(201).json({
      statusCode: 201,
      status: "success",
      message: "Questions saved successfully",
      testId: questionCollection._id,
      questions: questionCollection.questions
    });
  } catch (error) {
    console.error("Error in createQuestion:", error);
    return res.status(500).json({
      statusCode: 500,
      status: "error",
      message: error.message
    });
  }
};





export const getAllQuestions = async (req, res) => {
  try {
    let { page, limit, search } = req.query;
    page = parseInt(page);
    limit = parseInt(limit);

    const skip = (page - 1) * limit;

    // Search filter
    const searchFilter = {
      $and: [
        { status: { $in: [1, 2] } }, // Ensure only status 1 and 2 are fetched
        search
          ? {
              $or: [
                { "boardId.board_name": { $regex: search, $options: "i" } },
                { "gradeId.grade_name": { $regex: search, $options: "i" } },
                { "subjectId.title": { $regex: search, $options: "i" } },
                { "chapterId.chapterName": { $regex: search, $options: "i" } },
              ],
            }
          : {}, // If no search term, keep it empty
      ],
    };

    // Get total count of matching documents
    const totalCount = await QuestionCollection.countDocuments(searchFilter);

    const questions = await QuestionCollection.find(searchFilter)
      .select("-questions") // Exclude the 'questions' array
      .populate({ path: "gradeId", select: "grade_name" })
      .populate({ path: "subjectId", select: "title" })
      .populate({ path: "boardId", select: "board_name" })
      .populate({ path: "chapterId", select: "chapterName" })
      .skip(skip)
      .limit(limit)
      .lean(); // Convert Mongoose documents to plain objects

    // Transform the response to flatten objects
    const formattedQuestions = questions.map((q) => ({
      _id: q._id,
      boardId: q.boardId?._id,
      board_name: q.boardId?.board_name,
      gradeId: q.gradeId?._id,
      grade_name: q.gradeId?.grade_name,
      subjectId: q.subjectId?._id,
      subject_name: q.subjectId?.title,
      chapterId: q.chapterId?._id,
      chapterName: q.chapterId?.chapterName,
      chapterNumber: q.chapterId?.chapterNumber,
    }));

    if (formattedQuestions.length > 0) {
      res.status(200).json({
        statusCode: 201,
        totalCount,
        page,
        limit,
        totalPages: Math.ceil(totalCount / limit),
        count: formattedQuestions.length,
        data: formattedQuestions,
      });
    } else {
      res.status(404).json({
        statusCode: 400,
        success: false,
        message: "No questions found.",
      });
    }
  } catch (error) {
    res
      .status(500)
      .json({ statusCode: 400, success: false, message: error.message });
  }
};

export const getAllQuestionsAndAnswers = async (req, res) => {
  try {
    let { page = 1, limit = 10 } = req.query;
    page = parseInt(page);
    limit = parseInt(limit);
    const skip = (page - 1) * limit;

    // Find the question document and populate related fields
    const questionDoc = await QuestionCollection.findOne({ _id: req.params.id })
      .select("questions gradeId subjectId boardId chapterId")
      .populate({ path: "gradeId", select: "grade_name" })
      .populate({ path: "subjectId", select: "title" })
      .populate({ path: "boardId", select: "board_name" })
      .populate({ path: "chapterId", select: "chapterName" })
      .lean();

    if (!questionDoc) {
      return res.status(404).json({
        statusCode: 400,
        success: false,
        message: "Question not found.",
      });
    }

    let formattedQuestions = questionDoc.questions || [];

    const totalCount = formattedQuestions.length;
    if (skip >= totalCount) {
      return res.status(404).json({
        statusCode: 400,
        success: false,
        message: "No more questions available.",
      });
    }

    formattedQuestions = formattedQuestions.slice(skip, skip + limit);

    res.status(200).json({
      statusCode: 201,
      totalCount,
      page,
      limit,
      totalPages: Math.ceil(totalCount / limit),
      count: formattedQuestions.length,
      grade_name: questionDoc.gradeId?.grade_name || null,
      subject_name: questionDoc.subjectId?.title || null,
      board_name: questionDoc.boardId?.board_name || null,
      chapterName: questionDoc.chapterId?.chapterName || null,
      data: formattedQuestions,
    });
  } catch (error) {
    res
      .status(500)
      .json({ statusCode: 400, success: false, message: error.message });
  }
};

export const delete_chapter_question_answer1 = async (req, res) => {
  try {
    const { id } = req.params;
    // Set default status to 3 if not provided
    const { status = 3 } = req.body;

    if (!id) {
      return res.status(400).json({
        statusCode: 400,
        success: false,
        message: "Question ID is required",
      });
    }

    // Find the document containing the question
    const result = await QuestionCollection.findOneAndUpdate(
      { _id: id },
      { $set: { status: status } },
      { new: true }
    );

    if (!result) {
      return res.status(404).json({
        statusCode: 404,
        success: false,
        message: "Question not found",
      });
    }

    // Find the updated question
    const updatedQuestion = result.questions.find(
      (q) => q._id.toString() === id.toString()
    );

    return res.status(200).json({
      statusCode: 201,
      success: true,
      message: "Question status updated successfully",
      data: updatedQuestion,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

// Then, in your controller:
export const delete_chapter_question_answer = async (req, res) => {
  try {
    // Extract id correctly from req.params
    const id = req.params.id;

    if (!id) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "Admin ID is required",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "Invalid admin ID",
      });
    }

    // const status = 3;

    // Update the document to add the top-level status field
    const result = await QuestionCollection.findByIdAndDelete(
      id,
      
    );

    if (!result) {
      return res.status(404).json({
        statusCode: 404,
        success: false,
        message: "Chapter question & ans data not found",
      });
    }

    return res.status(200).json({
      statusCode: 201,
      success: true,
      message: "Chapter question & ans deleted successfully",
      // data: result,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

// GET ALL STUDENTS
export const get_all_students = async (req, res) => {
  try {
    let { page, limit, search } = req.query;

    page = parseInt(page) || 1;
    limit = parseInt(limit) || 10;

    const skip = (page - 1) * limit;

    let filter = {};

    if (search) {
      filter.$or = [
        { student_name: { $regex: search, $options: "i" } },
        { school_name: { $regex: search, $options: "i" } },
        { student_board_name: { $regex: search, $options: "i" } },
      ];
      if (!isNaN(search)) {
        filter.$or.push({ status: Number(search) }); // If search is a number, filter by status
      } else if (/^act/i.test(search)) {
        filter.$or.push({ status: 1 }); // Match "active"
      } else if (/^inact/i.test(search)) {
        filter.$or.push({ status: 2 }); // Match "inactive"
      }
    }

    let students = await Student.find(filter)
      .select(
        "student_name student_email student_grade_name student_board_name student_mobile_number parent_mobile_number role_id country_name state_name city_name school_name student_profile_img gender status created_at"
      )
      .populate("role_id", "role_name")
      .skip(skip)
      .limit(limit)
      .sort({ student_name: 1 })
      .collation({ locale: "en", strength: 2 });

    const totalStudents = await Student.countDocuments(filter);

    students = students.map((student) => {
      const { created_at, student_profile_img, ...studentData } = student._doc;

      return {
        ...studentData,
        role_id: student.role_id ? student.role_id.role_name : "Unknown",
        student_profile_img: student_profile_img
          ? `${profile.path}${student_profile_img}`
          : default_profile_pic,
        createdAt: created_at
          ? new Date(created_at).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
            })
          : "N/A",
      };
    });

    // Modified response to place totalStudents under the message field
    res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Students retrieved successfully",
      totalStudents, // Placed right below the message field
      students,
      totalPages: Math.ceil(totalStudents / limit),
      currentPage: page,
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Error fetching students",
    });
  }
};
const shuffleQuestionsByMark = (questions, type) => {
  const markGroups = {
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
  };

  questions.forEach((q) => {
    if (!markGroups[q.mark]) {
      markGroups[q.mark] = [];
    }
    markGroups[q.mark].push(q);
  });
  Object.keys(markGroups).forEach((mark) => {
    markGroups[mark] = shuffleArray(markGroups[mark]);
  });

  // Type 1 Normal 1M - 15, 2M - 8, 5M - 5
  // Type 2 HigherSecondary ( English ) 1M - 38, 2M - 05, 4M - 8
  // Type 3 HigherSecondary ( Maths ) 1M - 21, 2M - 04, 3M - 09, 4M - 8, 5M - 02

  let selectedQuestions = [];
  if (type === 2) {
    selectedQuestions = [
      ...markGroups[1].slice(0, 38), // Pick 38 one-mark questions
      ...markGroups[2].slice(0, 5), // Pick 5 two-mark questions
      ...markGroups[4].slice(0, 2), // Pick 8 four-mark questions
    ];
  } else if (type === 3) {
    selectedQuestions = [
      ...markGroups[1].slice(0, 21), // Pick 21 one-mark questions
      ...markGroups[2].slice(0, 4), // Pick 4 two-mark questions
      ...markGroups[3].slice(0, 3), // Pick 9 three-mark questions
      ...markGroups[4].slice(0, 2), // Pick 8 four-mark questions
      ...markGroups[5].slice(0, 2), // Pick 2 five-mark questions
    ];
  } else {
    // If no type is specified, or Type 1 return Normal Pattern 
    selectedQuestions = [
      ...markGroups[1].slice(0, 15), // Pick 15 one-mark questions
      ...markGroups[2].slice(0, 8), // Pick 8 two-mark questions
      ...markGroups[5].slice(0, 5), // Pick 5 five-mark questions
    ];
  }
   

  return selectedQuestions;
};

const shuffleArray = (array) => {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
};

export const getQuestions = async (req, res) => {
  try {
    const { subjectId, chapterId, boardId, gradeId, testId } = req.body;
    if (!subjectId || !chapterId || !boardId || !gradeId || !testId) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "All parameters are required",
      });
    }

    // const studentId = decoded.id;
    const cog_sub = req.user.sub;
    const studentDetails = await Student.findOne({
      cognito_sub: cog_sub,
    });

    if (!studentDetails) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Student not found",
      });
    }
    const studentId = studentDetails._id;

    //     const startOfDay = new Date();
    // startOfDay.setHours(0, 0, 0, 0); // Start of today (00:00:00)

    // const endOfDay = new Date();
    // endOfDay.setHours(23, 59, 59, 999); // End of today (23:59:59)

    //     const isAttemptAvailable = await Attempts.findOne({
    //       userId : studentId,
    //       date : {
    //         $gte : startOfDay,
    //         $lt : endOfDay
    //       }
    //     })
    //     if (!isAttemptAvailable) {
    //       return res.status(400).json({
    //         statusCode: 400,
    //         status: "error",
    //         message: "No attempt data found for today",
    //       });
    //     }

    // if(isAttemptAvailable.attempts <= 0){
    //   return res.status(400).json({
    //     statusCode: 400,
    //     status: "error",
    //     message: "You have no attempts left",
    //   })
    // }
    // is valid test

    const nowIST = moment().tz("Asia/Kolkata");
    const hour = nowIST.hour();
    const day = nowIST.day();

    // const isWeekEnd = day === 0 || day === 6
    // const isWeekDay = day >= 1 && day <= 5
    // const isAllowedMorning = hour >= 7 && hour < 8;
    // const isAllowedEvening = hour >= 16 && hour < 23;

    // if(!(isWeekEnd || (isWeekDay && (isAllowedMorning || isAllowedEvening)))){
    //   return res.status(400).json({
    //     statusCode: 400,
    //     status: "error",
    //     message: "On weekdays, test is allowed only between 7–8 AM or 6–9 PM IST",
    //   })
    // }
    // Fetch question collection
    const questionCollection = await QuestionCollection.findOne({
      _id: testId,
      subjectId,
      chapterId,
      boardId,
      gradeId,
    })
      .populate("subjectId", "title")
      .populate("chapterId", "chapterNumber chapterName")
      .populate("boardId", "board_name")
      .populate("gradeId", "grade_name")
      .populate("subjectId", "title");

    if (!questionCollection) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Question collection not found",
      });
    }

    // Transform question data and add originalIndex
    let questionData = questionCollection.questions.map((q, index) => ({
      _id: q._id,
      questionType:
        q.questionType,
      question: q.question,
      options: q.options || [],
      mark: q.mark,
      originalIndex: index, // Add originalIndex to track the original position
      questionImage: q.image || null
    }));

    let type = 1

    console.log("SUbject name", questionCollection.subjectId?.title?.toLowerCase())
    console.log("student grade", studentDetails.student_grade_name.toLowerCase())
    if(questionCollection.subjectId?.title?.toLowerCase().includes("english") && studentDetails.student_grade_name.toLowerCase().includes("11th" || "12th")){
      type = 2
    }else if(studentDetails.student_grade_name.toLowerCase().includes("11th" || "12th")){
      type = 3
    }

    console.log("type", type)
    //
    // Shuffle questions
    questionData = shuffleQuestionsByMark(questionData, type);
    const shuffledQuestionIds = questionData.map((q) => q._id);

    // Calculate total questions, mark breakdown, and total marks
    const totalQuestions = questionData.length;
    const markCount = {
      "1-mark": questionData.filter((q) => q.mark === 1).length,
      "2-mark": questionData.filter((q) => q.mark === 2).length,
      "3-mark": questionData.filter((q) => q.mark === 2).length,
      "4-mark": questionData.filter((q) => q.mark === 2).length,
      "5-mark": questionData.filter((q) => q.mark === 5).length,

    };
    const totalMarks = questionData.reduce((sum, q) => sum + q.mark, 0);

    const testDurationFormatted = "60:00";

    // change attempt

    res.status(201).json({
      statusCode: 201,
      status: "success",
      message: "Questions fetched successfully",
      data: {
        studentId,
        testId: questionCollection._id,
        subjectId: questionCollection.subjectId._id,
        subjectTitle: questionCollection.subjectId.title,
        chapterId: questionCollection.chapterId._id,
        chapterNumber: questionCollection.chapterId.chapterNumber,
        chapterName: questionCollection.chapterId.chapterName,
        boardId: questionCollection.boardId,
        gradeId: questionCollection.gradeId,
        totalQuestions,
        totalMarks,
        markCount,
        testDuration: testDurationFormatted,
        questions: questionData, // Includes `_id`, `testId`, and `originalIndex` for each question
        shuffledOrder: shuffledQuestionIds,
      },
      remainingAttempts: 25,
    });
  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      status: "error",
      message: "Internal server error",
      error: error.message,
    });
  }
};

export const validTest = async (req, res) => {
  try {
    const cog_sub = req.user.sub;
    const studentDetails = await Student.findOne({
      cognito_sub: cog_sub,
    });

    if (!studentDetails) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Student not found",
      });
    }

    // is valid test

    const nowIST = moment().tz("Asia/Kolkata");
    const hour = nowIST.hour();
    const day = nowIST.day();

    const isWeekEnd = day === 0 || day === 6;
    const isWeekDay = day >= 1 && day <= 5;
    const isAllowedMorning = hour >= 0 && hour < 14;
    const isAllowedEvening = hour >= 14 && hour <= 23;

    if (!(isWeekEnd || (isWeekDay && (isAllowedMorning || isAllowedEvening)))) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message:
          "On weekdays, test is allowed only between 7–8 AM or 6–9 PM IST",
      });
    }
    // const startOfDay = new Date();
    // startOfDay.setHours(0, 0, 0, 0); // Start of today (00:00:00)

    // const endOfDay = new Date();
    // endOfDay.setHours(23, 59, 59, 999); // End of today (23:59:59)

    // const hasAttempts = await Attempts.findOne({
    //   studentId: studentDetails._id,
    //   date : {
    //     $gte : startOfDay,
    //     $lt : endOfDay
    //   }
    // })a
    // if (!hasAttempts) {
    //   return res.status(400).json({
    //     statusCode: 400,
    //     status: "error",
    //     message: "No attempt remaining for today",
    //   });
    // }

    return res.status(200).json({
      statusCode: 201,
      status: "success",
      message: "Valid test",
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      status: "error",
      message: error.message,
    });
  }
};

export const showNumberofAttempts = async (req, res) => {
  try {
    const cog_sub = req.user.sub;
    const studentDetails = await Student.findOne({
      cognito_sub: cog_sub,
    });

    if (!studentDetails) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Student not found",
      });
    }
    const studentId = studentDetails._id;

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const isAttemptAvailable = await Attempts.findOne({
      userId: studentId,
      date: {
        $gte: startOfDay,
        $lte: endOfDay,
      },
    });
    if (!isAttemptAvailable) {
      await Attempts.deleteMany({
        userId: studentId,
        date: {
          $lt: startOfDay,
        },
      });
      const newAttempt = new Attempts({
        userId: studentId,
        date: new Date(),
      });
      await newAttempt.save();
      return res.status(200).json({
        statusCode: 201,
        status: "success",
        remainingAttempts: newAttempt.attempts,
      });
    }
    if (isAttemptAvailable.attempts === 0) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "You have no attempts left",
      });
    }
    return res.status(200).json({
      statusCode: 201,
      status: "success",
      remainingAttempts: isAttemptAvailable.attempts,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      status: "error",
      message: "Internal server error",
    });
  }
};

export const validateAnswers = async (req, res) => {
  try {
    const {
      testId,
      boardId,
      gradeId,
      subjectId,
      chapterId,
      totalTimeTaken,
      timeRemaining,
      submissionTime,
      startTime,
      isAutoSubmitted = false,
      isMalpractice = false,
      shuffledOrder,
    } = req.body;

    let userAnswers;
    try {
      userAnswers =
        typeof req.body.userAnswers === "string"
          ? JSON.parse(req.body.userAnswers)
          : req.body.userAnswers;
    } catch (error) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Invalid user answers format",
      });
    }

    if (!testId || !userAnswers || !Array.isArray(userAnswers)) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Test ID and user answers are required",
      });
    }

    const cog_sub = req.user.sub;
    const studentDetails = await Student.findOne({
      cognito_sub: cog_sub,
    });

    if (!studentDetails) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Student not found",
      });
    }
    const studentId = studentDetails._id;
    const [board, grade, subject, chapter, test] = await Promise.all([
      StudentBoard.findById(boardId),
      Grade.findById(gradeId),
      Subject.findById(subjectId),
      SubjectChapter.findById(chapterId),
      QuestionCollection.findById(testId)
        .populate("subjectId", "title")
        .populate("chapterId", "chapterNumber chapterName"),
    ]);

    if (!board || !grade || !subject || !chapter || !test?.questions?.length) {
      return res
        .status(400)
        .json({ status: "error", message: "Invalid test details" });
    }
    // remove the live responses

    const deletePrevious = await LiveTestResponse.findOneAndDelete({
      testId: test._id,
      studentId: studentId,
    });
    const normalizeText = (text) => text?.trim().toLowerCase() || "";

    const evaluateAnswer = (
      userAnswer,
      correctAnswer,
      keywords = [],
      totalMarks
    ) => {
      if (!userAnswer) return { score: 0, isCorrect: false };

      const normalizedUser = normalizeText(userAnswer);
      const normalizedCorrect = normalizeText(correctAnswer);

      // Exact match check
      if (normalizedUser === normalizedCorrect) {
        return { score: totalMarks, isCorrect: true };
      }

      // String similarity score
      const similarityScore =
        stringSimilarity.compareTwoStrings(normalizedUser, normalizedCorrect) *
        totalMarks;

      // WinkNLP score
      const userDoc = nlp.readDoc(userAnswer);
      const userTokens = new Set(
        userDoc.tokens().out(its.value).map(normalizeText)
      );

      const matchedKeywords = keywords.filter((keyword) => {
        const keywordTokens = nlp
          .readDoc(keyword)
          .tokens()
          .out(its.value)
          .map(normalizeText);
        return keywordTokens.every((token) => userTokens.has(token));
      }).length;

      const nlpScore = keywords.length
        ? (matchedKeywords / keywords.length) * totalMarks
        : 0;

      // Take maximum score
      const finalScore = Math.max(similarityScore, nlpScore);
      const score = parseFloat(Math.min(finalScore, totalMarks).toFixed(2));

      return {
        score,
        isCorrect: score >= 0.8 * totalMarks,
      };
    };

    // Initialize results object
    const results = {
      correctCount: 0,
      obtainedMarks: 0,
      totalMarks: 0,
      validatedAnswers: [],
    };

    // Parse shuffledOrder if it's a string
    const parsedShuffledOrder =
      typeof shuffledOrder === "string"
        ? JSON.parse(shuffledOrder)
        : shuffledOrder;

    if (!parsedShuffledOrder || !Array.isArray(parsedShuffledOrder)) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Missing or invalid shuffled order",
      });
    }

    const orderedAnswers = parsedShuffledOrder.map(
      (id) =>
        userAnswers.find((ans) => String(ans.questionId) === String(id)) || null
    );

    // Change attempts

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0); // Start of today (00:00:00)

    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999); // End of today (23:59:59)

    let filter = {
      studentId,
      boardId,
      gradeId,
      subjectId,
      chapterId,
      testId,
    };

    let studentTest = await StudentTestDetail.findOne(filter)
      .populate("studentId gradeId boardId")
      .populate({ path: "subjectId", select: "title", model: "Subject" })
      .populate({
        path: "chapterId",
        select: "chapterName",
        model: "SubjectChapter",
      });

    if (!studentTest) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Student Test not found",
      });
    }
    // if (studentTest.attemptCount > 0) {
    //   studentTest.attemptCount -= 1;

    // }

    // await studentTest.save();

    // Track which questions have been processed
    const processedQuestions = new Set();

    // First, process all user answers
    orderedAnswers.forEach((userResponse, index) => {
      if (!userResponse) return; // Skip null entries

      const questionId = String(userResponse.questionId);

      // Find the matching question in test.questions
      const questionObj = test.questions.find(
        (q) => String(q._id) === questionId
      );

      if (!questionObj) return; // Skip if question not found

      processedQuestions.add(questionId);

      let result = { isCorrect: false, score: 0 };
      const questionIndex = test.questions.findIndex(
        (q) => String(q._id) === questionId
      );

      if (
        ["Short Answer", "Long Answer", "Fill in the Blanks"].includes(
          questionObj.questionType
        )
      ) {
        result = evaluateAnswer(
          userResponse.answer,
          questionObj.correctAnswer,
          questionObj.answerKeyword,
          questionObj.mark
        );
      } else if (
        questionObj.questionType === "MCQ" ||
        questionObj.questionType === "True/False"
      ) {
        const userIndex = Number(userResponse.selectedOptionIndex);
        const correctIndex = Number(questionObj.correctOptionIndex);
        const isCorrect = userIndex === correctIndex;
        result = {
          isCorrect,
          score: isCorrect ? questionObj.mark : 0,
        };
      }

      results.validatedAnswers.push({
        questionId: questionObj._id,
        question: questionObj.question,
        userAnswer: userResponse.answer || "No answer provided",
        correctAnswer:
          questionObj.correctAnswer ||
          questionObj.options?.[questionObj.correctOptionIndex],
        isCorrect: result.isCorrect,
        obtainedMarks: Math.round(result.score),
        totalMark: questionObj.mark,
        questionType: questionObj.questionType,
        options: questionObj.options ? [...questionObj.options] : [],
        selectedOptionIndex:
          userResponse.selectedOptionIndex !== undefined
            ? Number(userResponse.selectedOptionIndex)
            : null,
        correctIndex: questionObj.correctOptionIndex,
        questionIndex: questionIndex,
      });

      if (result.isCorrect) results.correctCount++;
      results.obtainedMarks += Math.round(result.score);
      results.totalMarks += questionObj.mark;
    });

    // Process unanswered questions
    parsedShuffledOrder.forEach((questionId, index) => {
      if (!processedQuestions.has(String(questionId))) {
        const questionObj = test.questions.find(
          (q) => String(q._id) === String(questionId)
        );
        if (!questionObj) return;

        results.validatedAnswers.push({
          questionId: questionObj._id,
          question: questionObj.question,
          userAnswer: "No answer provided",
          correctAnswer:
            questionObj.correctAnswer ||
            questionObj.options?.[questionObj.correctOptionIndex],
          isCorrect: false,
          obtainedMarks: 0,
          totalMark: questionObj.mark,
          questionType: questionObj.questionType,
          options: questionObj.options ? [...questionObj.options] : [],
          selectedOptionIndex: null,
          correctIndex: questionObj.correctOptionIndex,
          questionIndex: index, // Maintain shuffled order
        });

        results.totalMarks += questionObj.mark;
      }
    });

    // Sort the answers to match the shuffled order
    results.validatedAnswers.sort((a, b) => {
      const aIndex = parsedShuffledOrder.findIndex(
        (id) => String(id) === String(a.questionId)
      );
      const bIndex = parsedShuffledOrder.findIndex(
        (id) => String(id) === String(b.questionId)
      );
      return aIndex - bIndex;
    });

    // *** ENHANCED REWARD POINTS TRACKING SYSTEM ***
    let rewardPoints = Math.round(results.obtainedMarks * 2);
    const currentDate = new Date().toISOString().split("T")[0];
    const currentMonth = currentDate.substring(0, 7); // Format: "YYYY-MM"
    const currentYear = currentDate.substring(0, 4); // Format: "YYYY"

    let existingReward = await RewardPoints.findOne({ studentId });
    let pointsToAdd = 0;

    // check if test is in Valid time
    const nowIST = moment().tz("Asia/Kolkata");
    const hour = nowIST.hour();
    const day = nowIST.day();

    const isWeekEnd = day === 0 || day === 6;
    const isWeekDay = day >= 1 && day <= 5;
    const isAllowedMorning = hour >= 0 && hour < 14;
    const isAllowedEvening = hour >= 14 && hour < 23;

    if (!(isWeekEnd || (isWeekDay && (isAllowedMorning || isAllowedEvening)))) {
      await new StudentTestResponse({
        studentId,
        testId,
        subjectId,
        chapterId,
        boardId,
        gradeId,
        obtainedMarks: results.obtainedMarks,
        totalMarks: results.totalMarks,
        totalTimeTaken: totalTimeTaken
          ? `${Math.floor(totalTimeTaken / 60)} minutes ${
              totalTimeTaken % 60
            } seconds`
          : "60 minutes 0 seconds",
        timeRemaining: timeRemaining
          ? `${Math.floor(timeRemaining / 60)} minutes ${
              timeRemaining % 60
            } seconds`
          : "0 minutes",
        submissionTime: submissionTime || new Date(),
        obtainedRewardPoints: pointsToAdd, // Only the points added in this attempt
        isAutoSubmitted,
        isMalpractice,
        shuffledOrder: parsedShuffledOrder,
        results: results.validatedAnswers,
      }).save();
      return res.status(201).json({
        status: "success",
        statusCode: 201,
        message: "Test is not valid, so reward wont be calculated.",
        data: {
          studentId,
          boardId,
          gradeId,
          subjectId,
          chapterId,
          testId,
          totalQuestions: test.questions.length,
          ...results,
          obtainedMarks: parseFloat(results.obtainedMarks.toFixed(2)),
          rewardPoints: existingReward ? existingReward.rewardPoints : 0,
          obtainedRewardPoints: 0,
          isAutoSubmitted,
          isMalpractice,
        },
      });
    }
    // Find existing reward record for student

    // Find today's attempts for the given testId
    let todayAttempts = [];

    if (existingReward && existingReward.testScores) {
      todayAttempts = existingReward.testScores.filter(
        (test) =>
          String(test.testId) === String(testId) && test.date === currentDate
      );
    }
    const reduceAttempt = await Attempts.findOne({
      userId: studentId,
      date: { $gte: startOfDay, $lte: endOfDay },
      subjectId: subjectId,
    });

    if (!reduceAttempt) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "No attempts found",
      });
    }
    // Check if maximum attempts (3) are reached
    if (reduceAttempt.attempts <= 0) {
      await new StudentTestResponse({
        studentId,
        testId,
        subjectId,
        chapterId,
        boardId,
        gradeId,
        obtainedMarks: results.obtainedMarks,
        totalMarks: results.totalMarks,
        totalTimeTaken: totalTimeTaken
          ? `${Math.floor(totalTimeTaken / 60)} minutes ${
              totalTimeTaken % 60
            } seconds`
          : "60 minutes 0 seconds",
        timeRemaining: timeRemaining
          ? `${Math.floor(timeRemaining / 60)} minutes ${
              timeRemaining % 60
            } seconds`
          : "0 minutes",
        submissionTime: submissionTime || new Date(),
        obtainedRewardPoints: pointsToAdd, // Only the points added in this attempt
        isAutoSubmitted,
        isMalpractice,
        shuffledOrder: parsedShuffledOrder,
        results: results.validatedAnswers,
      }).save();
      return res.status(201).json({
        status: "success",
        statusCode: 201,
        message:
          "Maximum attempts reached for this test. No further attempts will be saved.",
        data: {
          studentId,
          boardId,
          gradeId,
          subjectId,
          chapterId,
          testId,
          totalQuestions: test.questions.length,
          ...results,
          obtainedMarks: parseFloat(results.obtainedMarks.toFixed(2)),
          rewardPoints: existingReward ? existingReward.rewardPoints : 0,
          obtainedRewardPoints: 0,
          isAutoSubmitted,
          isMalpractice,
        },
      });
    }

    // Determine the attempt number
    // let attemptNumber = todayAttempts.length + 1;
    await Attempts.findOneAndUpdate(
      {
        userId: studentId,
        date: { $gte: startOfDay, $lte: endOfDay },
        subjectId: subjectId,
      },
      { $inc: { attempts: -1 } },
      {
        new: true,
      }
    );

    if (!existingReward) {
      // Create new reward record with time-based tracking
      await new RewardPoints({
        studentId,
        rewardPoints,
        testScores: [
          {
            testId,
            obtainedMarks: rewardPoints,
            date: currentDate,
          },
        ],
        dailyPoints: [
          {
            timeKey: currentDate,
            points: rewardPoints,
          },
        ],
        monthlyPoints: [
          {
            timeKey: currentMonth,
            points: rewardPoints,
          },
        ],
        yearlyPoints: [
          {
            timeKey: currentYear,
            points: rewardPoints,
          },
        ],
      }).save();

      pointsToAdd = rewardPoints;
    } else {
      // Ensure all necessary arrays exist
      if (!existingReward.testScores) existingReward.testScores = [];
      if (!existingReward.dailyPoints) existingReward.dailyPoints = [];
      if (!existingReward.monthlyPoints) existingReward.monthlyPoints = [];
      if (!existingReward.yearlyPoints) existingReward.yearlyPoints = [];

      // Calculate the maximum score from today's attempts
      let todayMax = Math.max(
        ...todayAttempts.map((test) => test.obtainedMarks),
        0
      );

      // Only add points if current attempt is better than previous ones today
      if (rewardPoints > todayMax) {
        pointsToAdd = rewardPoints - todayMax;
        existingReward.rewardPoints += pointsToAdd;

        // Update daily points
        const dailyEntry = existingReward.dailyPoints.find(
          (entry) => entry.timeKey === currentDate
        );
        if (dailyEntry) {
          dailyEntry.points += pointsToAdd;
        } else {
          existingReward.dailyPoints.push({
            timeKey: currentDate,
            points: pointsToAdd,
          });
        }

        // Update monthly points
        const monthlyEntry = existingReward.monthlyPoints.find(
          (entry) => entry.timeKey === currentMonth
        );
        if (monthlyEntry) {
          monthlyEntry.points += pointsToAdd;
        } else {
          existingReward.monthlyPoints.push({
            timeKey: currentMonth,
            points: pointsToAdd,
          });
        }

        // Update yearly points
        const yearlyEntry = existingReward.yearlyPoints.find(
          (entry) => entry.timeKey === currentYear
        );
        if (yearlyEntry) {
          yearlyEntry.points += pointsToAdd;
        } else {
          existingReward.yearlyPoints.push({
            timeKey: currentYear,
            points: pointsToAdd,
          });
        }
      }

      // Add the new attempt to the testScores regardless
      existingReward.testScores.push({
        testId,
        obtainedMarks: rewardPoints,
        date: currentDate,
      });

      // Update the timestamp
      existingReward.updatedAt = new Date();

      await existingReward.save();
    }

    // Save test performance record
    await new TestPerformance({
      studentId,
      testId,
      subjectId,
      chapterId,
      boardId,
      gradeId,
      obtainedMarks: results.obtainedMarks,
      totalMarks: results.totalMarks,
      totalTimeTaken: totalTimeTaken
        ? `${Math.floor(totalTimeTaken / 60)} minutes ${
            totalTimeTaken % 60
          } seconds`
        : "60 minutes 0 seconds",
      timeRemaining: timeRemaining
        ? `${Math.floor(timeRemaining / 60)} minutes ${
            timeRemaining % 60
          } seconds`
        : "0 minutes",
      submissionTime: submissionTime || new Date(),
      obtainedRewardPoints: pointsToAdd, // Only the points added in this attempt
      isAutoSubmitted,
      isMalpractice,
      shuffledOrder: parsedShuffledOrder,
      results: results.validatedAnswers,
    }).save();

    await new StudentTestResponse({
      studentId,
      testId,
      subjectId,
      chapterId,
      boardId,
      gradeId,
      obtainedMarks: results.obtainedMarks,
      totalMarks: results.totalMarks,
      totalTimeTaken: totalTimeTaken
        ? `${Math.floor(totalTimeTaken / 60)} minutes ${
            totalTimeTaken % 60
          } seconds`
        : "60 minutes 0 seconds",
      timeRemaining: timeRemaining
        ? `${Math.floor(timeRemaining / 60)} minutes ${
            timeRemaining % 60
          } seconds`
        : "0 minutes",
      submissionTime: submissionTime || new Date(),
      obtainedRewardPoints: pointsToAdd, // Only the points added in this attempt
      isAutoSubmitted,
      isMalpractice,
      shuffledOrder: parsedShuffledOrder,
      results: results.validatedAnswers,
    }).save();

    return res.status(200).json({
      statusCode: 201,
      status: "success",
      message: "Answers validated successfully",
      data: {
        studentId,
        boardId,
        gradeId,
        subjectId,
        chapterId,
        testId,
        totalQuestions: test.questions.length,
        ...results,
        obtainedMarks: parseFloat(results.obtainedMarks.toFixed(2)),
        rewardPoints: existingReward
          ? existingReward.rewardPoints
          : rewardPoints,
        isAutoSubmitted,
        isMalpractice,
        obtainedRewardPoints: pointsToAdd,
        // Include tracking metrics in response
        dailyPoints: existingReward
          ? existingReward.dailyPoints.find(
              (entry) => entry.timeKey === currentDate
            )?.points || 0
          : rewardPoints,
        monthlyPoints: existingReward
          ? existingReward.monthlyPoints.find(
              (entry) => entry.timeKey === currentMonth
            )?.points || 0
          : rewardPoints,
        yearlyPoints: existingReward
          ? existingReward.yearlyPoints.find(
              (entry) => entry.timeKey === currentYear
            )?.points || 0
          : rewardPoints,
      },
    });
  } catch (error) {
    return res.status(500).json({
      status: "error",
      message: "Internal server error",
      error: error.message,
    });
  }
};

// export const getStudentResponse = async (req, res) => {
//   try {
//     const cognito_sub = req.user?.sub;
//     if (!cognito_sub) {
//       return res.status(400).json({
//         statusCode: 400,
//         status: "error",
//         message: "cognito_sub not found",
//       });
//     }
//     const student = await Student.findOne({ cognito_sub })
//       .populate("student_grade_name")
//       .populate("role_id", "role_name");

//     if (!student) {
//       return res.status(404).json({
//         statusCode: 404,
//         status: "error",
//         message: "Student not found",
//       });
//     }

//     const testResponses = await StudentTestResponse.find({
//       studentId: student._id,
//     }).lean();

//     if (!testResponses.length) {
//       return res.status(404).json({
//         status: 404,
//         success: false,
//         message: "Test responses not found",
//       });
//     }
//     const subjectIds = [
//       ...new Set(testResponses.map((test) => test.subjectId)),
//     ];
//     const chapterIds = [
//       ...new Set(
//         testResponses.flatMap((test) =>
//           test.chapterId ? [test.chapterId] : []
//         )
//       ),
//     ];

//     const [subjects, chapters] = await Promise.all([
//       Subject.find({ _id: { $in: subjectIds } }).lean(),
//       SubjectChapter.find(
//         { _id: { $in: chapterIds } },
//         { _id: 1, chapterNumber: 1, chapterName: 1 }
//       ).lean(),
//     ]);
//     const subjectsWithFullPaths = subjects.map((subject) => ({
//       ...subject,
//       fileUploadImg: subject.fileUploadImg
//         ? `${subject_img.path}${subject.fileUploadImg}`
//         : null,
//     }));
//     const subjectMap = new Map(
//       subjectsWithFullPaths.map((sub) => [sub._id.toString(), sub])
//     );
//     const chapterMap = new Map(
//       chapters.map((chap) => [chap._id.toString(), chap])
//     );
//     const allQuestionIds = testResponses.flatMap((test) =>
//       test.results.map((result) => result.questionId)
//     );
//     const questionDocs = await QuestionCollection.aggregate([
//       { $unwind: "$questions" },
//       { $match: { "questions._id": { $in: allQuestionIds } } },
//       {
//         $project: {
//           _id: 0,
//           questionId: "$questions._id",
//           question: "$questions.question",
//           correctAnswer: "$questions.correctAnswer",
//           mark: "$questions.mark",
//         },
//       },
//     ]);

//     const questionsMap = new Map(
//       questionDocs.map((q) => [q.questionId.toString(), q])
//     );
//     const enrichedResponses = testResponses.map((test) => {
//       const enrichedResults = test.results.map((result) => {
//         const questionInfo = questionsMap.get(result.questionId.toString());
//         return {
//           ...result,
//           question: questionInfo?.question,
//           correctAnswer: questionInfo?.correctAnswer,
//           mark: questionInfo?.mark,
//         };
//       });
//       const subjectIdStr =
//         typeof test.subjectId === "object"
//           ? test.subjectId.toString()
//           : String(test.subjectId);
//       const subjectData = subjectMap.get(subjectIdStr);

//       return {
//         ...test,
//         subjectId: subjectData
//           ? {
//               _id: subjectData._id,
//               title: subjectData.title,
//               fileUploadImg: subjectData.fileUploadImg,
//             }
//           : test.subjectId,
//         chapterId: test.chapterId
//           ? chapterMap.get(test.chapterId.toString()) || test.chapterId
//           : null,
//         results: enrichedResults,
//       };
//     });

//     console.log("ss",enrichedResponses)

//   //    const request = {
//   //   parent: `projects/${projectId}/locations/${location}`,
//   //   contents: textsToTranslate,
//   //   mimeType: "text/plain",
//   //   sourceLanguageCode: "en",
//   //   targetLanguageCode: student.langCode
//   // };

//     return res.status(201).json({
//       statusCode: 201,
//       success: true,
//       message: "Test responses retrieved successfully",
//       data: enrichedResponses,
//       studentDetails: {
//         name: student.name,
//         grade: student.student_grade_name,
//         role: student.role_id?.role_name,
//       },
//     });
//   } catch (error) {
//     return res.status(500).json({
//       statusCode: 500,
//       success: false,
//       message: "Internal server error",
//       error: process.env.NODE_ENV === "development" ? error.message : undefined,
//     });
//   }
// };

export const getStudentResponse = async (req, res) => {
  let { page, limit, search, dateFilter, startDate, endDate } = req.body;

  try {
    const cognito_sub = req.user?.sub;
    if (!cognito_sub) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "cognito_sub not found",
      });
    }

    limit = parseInt(limit) || 10;
    page = parseInt(page) || 1;

    const student = await Student.findOne({ cognito_sub })
      .populate("student_grade_name")
      .populate("role_id", "role_name");

    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Student not found",
      });
    }

    // Build query
    const query = { studentId: student._id };
    
    // Search for syllabus (subjects) AND chapters in same search bar
    if (search?.trim()) {
      const [matchingSubjects, matchingChapters] = await Promise.all([
        Subject.find({ title: { $regex: search, $options: "i" } }).select("_id"),
        SubjectChapter.find({ chapterName: { $regex: search, $options: "i" } }).select("_id"),
      ]);

      const subjectIds = matchingSubjects.map((sub) => sub._id);
      const chapterIds = matchingChapters.map((ch) => ch._id);

      query.$or = [];
      if (subjectIds.length) query.$or.push({ subjectId: { $in: subjectIds } });
      if (chapterIds.length) query.$or.push({ chapterId: { $in: chapterIds } });

      // If no matches found, return empty results
      if (query.$or.length === 0) {
        return res.status(201).json({
          statusCode: 201,
          success: true,
          message: "No matching test responses found",
          data: [],
          total: 0,
          page,
          limit,
          totalPages: 0,
          studentDetails: {
            name: student.student_name,
            grade: student.student_grade_name?.grade_name,
            role: student.role_id?.role_name,
          },
        });
      }
    }

    // SIMPLE DATE FILTERING WITH KEYWORDS
    if (dateFilter || startDate || endDate) {
      query.submissionTime = {};
      
      const currentDate = new Date();
      const currentDay = currentDate.getDate();
      const currentMonth = currentDate.getMonth() + 1;
      const currentYear = currentDate.getFullYear();

      // Handle simple keywords
      if (dateFilter) {
        if (dateFilter.toLowerCase() === 'today') {
          // Today's data
          const startDate = new Date(currentYear, currentMonth - 1, currentDay, 0, 0, 0, 0);
          const endDate = new Date(currentYear, currentMonth - 1, currentDay, 23, 59, 59, 999);
          
          query.submissionTime.$gte = startDate;
          query.submissionTime.$lte = endDate;
          console.log(`Filtering for today: ${currentDay}-${currentMonth}-${currentYear}`);
          
        } else if (dateFilter.toLowerCase() === 'month') {
          // Current month data
          const startDate = new Date(currentYear, currentMonth - 1, 1, 0, 0, 0, 0);
          const endDate = new Date(currentYear, currentMonth, 0, 23, 59, 59, 999);
          
          query.submissionTime.$gte = startDate;
          query.submissionTime.$lte = endDate;
          console.log(`Filtering for current month: ${currentMonth}-${currentYear}`);
          
        } else if (dateFilter.toLowerCase() === 'year') {
          // Current year data
          const startDate = new Date(currentYear, 0, 1, 0, 0, 0, 0);
          const endDate = new Date(currentYear, 11, 31, 23, 59, 59, 999);
          
          query.submissionTime.$gte = startDate;
          query.submissionTime.$lte = endDate;
          console.log(`Filtering for current year: ${currentYear}`);
          
        } else {
          return res.status(400).json({
            statusCode: 400,
            success: false,
            message: "Invalid dateFilter. Use 'today', 'month', 'year' or provide startDate/endDate in DD-MM-YYYY format",
          });
        }
      }
      
    
      if (startDate || endDate) {
        if (startDate) {

          const [day, month, year] = startDate.split('-').map(Number);
          if (!day || !month || !year) {
            return res.status(400).json({
              statusCode: 400,
              success: false,
              message: "Invalid startDate format. Use DD-MM-YYYY",
            });
          }
          const start = new Date(year, month - 1, day, 0, 0, 0, 0);
          query.submissionTime.$gte = start;
        }
        
        if (endDate) {
        
          const [day, month, year] = endDate.split('-').map(Number);
          if (!day || !month || !year) {
            return res.status(400).json({
              statusCode: 400,
              success: false,
              message: "Invalid endDate format. Use DD-MM-YYYY",
            });
          }
          const end = new Date(year, month - 1, day, 23, 59, 59, 999);
          query.submissionTime.$lte = end;
        }
        
        console.log(`Custom date range: ${startDate} to ${endDate}`);
      }
    }

    // If no date filtering is applied, return all records
    if (!dateFilter && !startDate && !endDate) {
      console.log("No date filter applied - returning all records");
    }

    const totalResponses = await StudentTestResponse.countDocuments(query);
    const testResponses = await StudentTestResponse.find(query)
      .skip((page - 1) * limit)
      .limit(limit)
      .sort({ submissionTime: -1 })
      .lean();

    if (!testResponses.length) {
      let message = "No test responses found";
      if (dateFilter === 'today') message = "No test responses found for today";
      else if (dateFilter === 'month') message = "No test responses found for current month";
      else if (dateFilter === 'year') message = "No test responses found for current year";
      else if (startDate || endDate) message = "No test responses found for the specified date range";
      
      return res.status(201).json({
        statusCode: 201,
        success: true,
        message: message,
        data: [],
        total: 0,
        page,
        limit,
        totalPages: 0,
        studentDetails: {
          name: student.student_name,
          grade: student.student_grade_name?.grade_name,
          role: student.role_id?.role_name,
        },
      });
    }

    // Fetch subjects and chapters
    const subjectIds = [...new Set(testResponses.map((t) => t.subjectId))];
    const chapterIds = [...new Set(testResponses.flatMap((t) => (t.chapterId ? [t.chapterId] : [])))];

    const [subjects, chapters] = await Promise.all([
      Subject.find({ _id: { $in: subjectIds } }).lean(),
      SubjectChapter.find({ _id: { $in: chapterIds } }, { _id: 1, chapterName: 1, fileUploadImg: 1 }).lean(),
    ]);

    const subjectsWithFullPaths = subjects.map((sub) => ({
      ...sub,
      fileUploadImg: sub.fileUploadImg ? `${subject_img.path}${sub.fileUploadImg}` : null,
    }));

    const subjectMap = new Map(subjectsWithFullPaths.map((s) => [s._id.toString(), s]));
    const chapterMap = new Map(chapters.map((c) => [c._id.toString(), c]));

    // Fetch all questions
    const allQuestionIds = testResponses.flatMap((t) => t.results.map((r) => r.questionId));
    const questionDocs = await QuestionCollection.aggregate([
      { $unwind: "$questions" },
      { $match: { "questions._id": { $in: allQuestionIds } } },
      {
        $project: {
          _id: 0,
          questionId: "$questions._id",
          question: "$questions.question",
          correctAnswer: "$questions.correctAnswer",
          mark: "$questions.mark",
        },
      },
    ]);
    const questionsMap = new Map(questionDocs.map((q) => [q.questionId.toString(), q]));

    // Enrich responses
    const enrichedResponses = testResponses.map((t) => {
      const results = t.results.map((r) => {
        const q = questionsMap.get(r.questionId.toString());
        return {
          ...r,
          question: q?.question,
          correctAnswer: q?.correctAnswer,
          mark: q?.mark,
        };
      });

      const subjectData = t.subjectId ? subjectMap.get(t.subjectId.toString()) : null;
      const chapterData = t.chapterId ? chapterMap.get(t.chapterId.toString()) : null;

      return {
        ...t,
        subjectId: subjectData
          ? {
              _id: subjectData._id || null,
              title: subjectData.title || null,
              fileUploadImg: subjectData.fileUploadImg || null,
            }
          : { _id: t.subjectId || null },
        chapterId: chapterData
          ? {
              _id: chapterData._id || null,
              chapterName: chapterData.chapterName || null,
              fileUploadImg: chapterData.fileUploadImg || null,
            }
          : { _id: t.chapterId || null },
        results,
      };
    });

    // Translation logic
    let translatedResponses = enrichedResponses;
    if (student.langCode && student.langCode !== "en") {
      const textsToTranslate = [];
      const textIndexMap = new Map();

      enrichedResponses.forEach((r, i) => {
        if (r.subjectId?.title) {
          const idx = textsToTranslate.length;
          textsToTranslate.push(r.subjectId.title);
          textIndexMap.set(idx, { type: "subject", index: i });
        }
        if (r.chapterId?.chapterName) {
          const idx = textsToTranslate.length;
          textsToTranslate.push(r.chapterId.chapterName);
          textIndexMap.set(idx, { type: "chapter", index: i });
        }
      });

      if (textsToTranslate.length) {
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

          translatedResponses = JSON.parse(JSON.stringify(enrichedResponses));

          translatedTexts.forEach((txt, i) => {
            const map = textIndexMap.get(i);
            if (map) {
              if (map.type === "subject") translatedResponses[map.index].subjectId.title = txt;
              else if (map.type === "chapter") translatedResponses[map.index].chapterId.chapterName = txt;
            }
          });
        } catch (err) {
          console.error("Translation error:", err);
        }
      }
    }

    return res.status(201).json({
      statusCode: 201,
      success: true,
      message: "Test responses retrieved successfully",
      data: translatedResponses,
      total: totalResponses,
      totalPages: Math.ceil(totalResponses / limit),
      page,
      limit,
      studentDetails: {
        name: student.student_name,
        grade: student.student_grade_name?.grade_name,
        role: student.role_id?.role_name,
      },
    });
  } catch (error) {
    console.error("Error in getStudentResponse:", error);
    return res.status(500).json({
      statusCode: 500,
      success: false,
      message: "Internal server error",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

export const getTestPerformance = async (req, res) => {
  try {
    const cognito_sub = req.user.sub;
    if (!cognito_sub) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "cognito_sub not found",
      });
    }

    const studentDetails = await Student.findOne({ cognito_sub: cognito_sub });
    if (!studentDetails) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Student not found",
      });
    }

    const studentId = studentDetails._id;

    // Get test performances (including progress)
    let testPerformances = await TestPerformance.find({ studentId }).lean();

    if (!testPerformances.length) {
      return res.status(404).json({
        status: 404,
        success: false,
        message: "No test performances found for this student.",
      });
    }

    // Collect subject IDs and chapter IDs
    const subjectIds = testPerformances.map((test) => test.subjectId);
    const chapterIds = testPerformances.map((test) => test.chapterId);

    // Fetch subjects
    const subjects = await Subject.find(
      { _id: { $in: subjectIds } },
      { _id: 1, title: 1 }
    ).lean();

    // Fetch chapters
    const chapters = await SubjectChapter.find(
      { _id: { $in: chapterIds } },
      { _id: 1, chapterNumber: 1, chapterName: 1 }
    ).lean();

    // Create lookup maps
    const subjectMap = Object.fromEntries(
      subjects.map((sub) => [sub._id.toString(), sub])
    );
    const chapterMap = Object.fromEntries(
      chapters.map((chap) => [chap._id.toString(), chap])
    );

    // Add subject, chapter details, and ensure progress is included
    testPerformances = testPerformances.map((test) => {
      return {
        ...test,
        progress: test.progress, // Ensure progress is included (already stored in DB)
        subjectId: subjectMap[test.subjectId.toString()] || test.subjectId,
        chapterId: chapterMap[test.chapterId?.toString()] || test.chapterId,
      };
    });

    // Fetch question details
    const allQuestionIds = testPerformances.flatMap((test) =>
      test.results.map((result) => result.questionId)
    );

    const questionDocs = await QuestionCollection.aggregate([
      { $unwind: "$questions" },
      { $match: { "questions._id": { $in: allQuestionIds } } },
      {
        $project: {
          _id: 0,
          questionId: "$questions._id",
          question: "$questions.question",
          correctAnswer: "$questions.correctAnswer",
          mark: "$questions.mark",
        },
      },
    ]);

    // Create a lookup map for questions
    const questionsMap = {};
    questionDocs.forEach((q) => {
      questionsMap[q.questionId] = q;
    });

    // Enrich test results with question details
    for (let test of testPerformances) {
      for (let result of test.results) {
        const questionInfo = questionsMap[result.questionId];
        if (questionInfo) {
          result.question = questionInfo.question;
          result.correctAnswer = questionInfo.correctAnswer;
          result.mark = questionInfo.mark;
        }
      }
    }

    return res.status(201).json({
      statusCode: 201,
      success: true,
      message: "Test performances retrieved successfully.",
      data: testPerformances, // Includes progress (percentage)
    });
  } catch (error) {
    return res.status(500).json({
      status: 500,
      success: false,
      message: "Internal Server Error",
    });
  }
};

export const getRewardPoints = async (req, res) => {
  try {
    const cognito_sub = req.user.sub;
    if (!cognito_sub) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "cognito_sub not found",
      });
    }

    const studentDetails = await Student.findOne({ cognito_sub: cognito_sub });

    if (!studentDetails) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Student not found",
      });
    }

    const studentId = studentDetails._id;
    const reward = await RewardPoints.findOne({ studentId });

    return res.status(201).json({
      statusCode: 201,
      success: true,
      message: "Reward points fetched successfully.",
      studentId,
      rewardPoints: reward ? reward.rewardPoints : 0,
      testScores: reward ? reward.testScores : [],
      createdAt: reward ? reward.createdAt : null,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      success: false,
      message: "Server Error. Please try again later.",
    });
  }
};

// save live response

export const saveLiveTestResponse = async (req, res) => {
  try {
    const {
      testId,
      studentId,
      subjectId,
      gradeId,
      boardId,
      chapterId,
      responses,
      selectedQuestions,
      testTime,
    } = req.body;

    if (
      !testId ||
      !studentId ||
      !subjectId ||
      !gradeId ||
      !boardId ||
      !chapterId
    ) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "All fields are required.",
      });
    }
    const response = JSON.parse(responses);
    if (!Array.isArray(response)) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Responses must be an array.",
      });
    }
    const selectedQuestion = JSON.parse(selectedQuestions);
    if (!Array.isArray(selectedQuestion)) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "selectedQuestions must be an array.",
      });
    }

    const existingTestResponse = await LiveTestResponse.findOne({
      testId,
      studentId,
    });

    if (existingTestResponse) {
      if (testTime !== undefined) {
        existingTestResponse.testTime = testTime;
      }
      response.forEach((response) => {
        const index = existingTestResponse.responses.findIndex(
          (res) => res.questionId.toString() === response.questionId.toString()
        );

        if (index !== -1) {
          // Update existing response fields conditionally
          if ("answer" in response) {
            existingTestResponse.responses[index].answer = response.answer;
            existingTestResponse.responses[index].selectedOptionIndex =
              undefined;
          } else if ("selectedOptionIndex" in response) {
            existingTestResponse.responses[index].selectedOptionIndex =
              response.selectedOptionIndex;
            existingTestResponse.responses[index].answer = undefined;
          }
        } else {
          // Push new response object
          existingTestResponse.responses.push(response);
        }
      });

      await existingTestResponse.save();
      return res.status(201).json({
        statusCode: 201,
        message: "Responses updated successfully.",
      });
    }

    if (!Array.isArray(selectedQuestion) || selectedQuestion.length === 0) {
      return res.status(400).json({
        statusCode: 400,
        message: "Selected questions must be provided for a new test.",
      });
    }

    const newTestResponse = new LiveTestResponse({
      testId,
      studentId,
      subjectId,
      gradeId,
      boardId,
      chapterId,
      responses: response,
      selectedQuestions: selectedQuestion,
      testTime: testTime ?? 3600,
    });

    await newTestResponse.save();

    return res.status(201).json({
      statusCode: 201,
      success: true,
      message: "Live test response saved successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: error.message || "Something went wrong.",
    });
  }
};

export const checkLiveTestResponse = async (req, res) => {
  try {
    const { testId, studentId } = req.body;

    if (!testId || !studentId) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "All fields are required.",
      });
    }

    const existingTestResponse = await LiveTestResponse.findOne({
      testId,
      studentId,
    });

    if (existingTestResponse) {
      const selectedQuestionIds = existingTestResponse.selectedQuestions;

      const selectedQuestions = await QuestionCollection.aggregate([
        { $unwind: "$questions" },
        {
          $match: {
            "questions._id": {
              $in: selectedQuestionIds.map(
                (id) => new mongoose.Types.ObjectId(id)
              ),
            },
          },
        },
        {
          $project: {
            _id: "$questions._id",
            question: "$questions.question",
            questionType: "$questions.questionType",
            options: "$questions.options",
            image: "$questions.image",
            correctOptionIndex: "$questions.correctOptionIndex",
            correctAnswer: "$questions.correctAnswer",
          },
        },
      ]);

      return res.status(201).json({
        statusCode: 201,
        resume: true,
        responses: existingTestResponse.responses,
        selectedQuestions,
        shuffledOrder: existingTestResponse.selectedQuestions,
        testStartedAt: existingTestResponse.testStartedAt,
        testTime: existingTestResponse.testTime,
      });
    } else {
      return res
        .status(201)
        .json({ statusCode: 201, resume: false, testTime: 3600 });
    }
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: error.message || "Something went wrong.",
    });
  }
};

export const newUpdateStudentProfileImage_old = async (req, res) => {
  try {
    // Validate file exists and ID is provided
    if (!req.file) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "No file uploaded",
      });
    }
 
    if (!req.body.id) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "SuperAdmin ID is required",
      });
    }
 
    // Find superadmin
    const student = await Student.findById(req.body.id).select("-password");
    if (!student) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        message: "Student not found",
      });
    }
 
    // Delete old image if exists
    if (student.profile_image) {
      try {
        const urlParts = student.profile_image.split('/');
        const key = `profile/${urlParts[urlParts.length - 1]}`;
       
        await s3.send(new DeleteObjectCommand({
          Bucket: process.env.S3_BUCKET_NAME,
          Key: key,
        }));
      } catch (deleteError) {
        console.error("Error deleting old image:", deleteError);
        // Continue with upload even if deletion fails
      }
    }
 
    // Process new image
    const fileExtension = path.extname(req.file.originalname);
    const uniqueFilename = `${uuidv4()}${fileExtension}`;
    const s3Key = `profile/${uniqueFilename}`;
 
    // Upload to S3
    await s3.send(new PutObjectCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: s3Key,
      Body: req.file.buffer,
      ContentType: req.file.mimetype,
    }));
 
    // Generate URL
    const profilePicUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${s3Key}`;
 
    // Update database
    student.profile_image = profilePicUrl;
    await student.save();
 
    // Prepare response
    const responseData = {
      _id: student._id,
      profile_image: profilePicUrl,
    };
 
    return res.status(201).json({
      success: true,
      statusCode: 201,
      message: "Profile image updated successfully",
      data: responseData,
    });
 
  } catch (error) {
    console.error("Profile image update error:", error);
    return res.status(500).json({
      success: false,
      statusCode: 500,
      message: "Failed to update profile image",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};


export const newUpdateStudentProfileImage = async (req, res) => {
  try {
    // Check if file is uploaded
    if (!req.file) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "No file uploaded",
      });
    }

    const { id } = req.body;

    // Check if id is present
    if (!id) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "Student ID is required",
      });
    }

    const uniqueFilename = `${uuidv4()}${path.extname(req.file.originalname)}`;

    const params = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: `profile/${uniqueFilename}`,
      Body: req.file.buffer,
      ContentType: req.file.mimetype,
    };

    await s3.send(new PutObjectCommand(params));

    // Save to DB
    const student = await Student.findByIdAndUpdate(
      id,
      { student_profile_img: uniqueFilename },
      { new: true }
    );

    if (!student) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        message: "Student not found",
      });
    }

    const imageUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/profile/${uniqueFilename}`;

    return res.status(201).json({
      success: true,
      statusCode: 201,
      message: "Profile image uploaded successfully",
      // data: {
      //   ...student._doc,
      //   student_profile_img_url: imageUrl,
      // },
    });
  } catch (error) {
    console.error("Error uploading profile image:", error);
    return res.status(500).json({
      success: false,
      statusCode: 500,
      message: error.message || "Internal server error",
    });
  }
};


export const testDetails = async (req, res) => {
  try {
    const sub = req.user?.sub;
    const { type, skillId, yogaId } = req.body;

    // Validate type
    if (!["skill", "yoga"].includes(type)) {
      return res.status(400).json({
        statusCode: 400,
        isValid: false,
        message: "Invalid test type. Allowed values: skill, yoga"
      });
    }

    let testDetails = {};
    let questions, existingRecord, student;

    // Default values
    let numberOfQuestions = type === "skill" ? 15 : 5;
    let duration = type === "skill" ? "00:30" : "00:15";
    let totalMarks = type === "skill" ? 15 : 5

    if (type === "skill") {
      if (!skillId) {
        return res.status(400).json({
          statusCode: 400,
          isValid: false,
          message: "No skillId found"
        });
      }

      questions = await skillDevelopmentQuestionCollection.findOne({ skillId });
    }

    if (type === "yoga") {
      if (!sub) {
        return res.status(401).json({
          statusCode: 401,
          message: "Unauthorized access",
          forceLogout: true
        });
      }

      if (!yogaId) {
        return res.status(400).json({
          statusCode: 400,
          isValid: false,
          message: "No yogaId found"
        });
      }

      student = await studentModel.findOne({ cognito_sub: sub });
      if (!student) {
        return res.status(400).json({
          statusCode: 400,
          message: "No student details found"
        });
      }

      questions = await YogaQuestionCollection.findOne({ yogaId });
      existingRecord = await YogaTestResponseModel.findOne({
        yogaId,
        studentId: student._id,
        isCompleted: true
      });
    }

    // Fill common details
    testDetails.startDate = moment().tz("Asia/Kolkata").format("MMM DD, YYYY");
    testDetails.time = moment().tz("Asia/Kolkata").format("hh.mm A");
    testDetails.duration = duration;
    testDetails.totalMarks = totalMarks 
    testDetails.questionPattern = {
      "1-marks" : numberOfQuestions
    }

    // Handle Yoga completed record
    if (existingRecord) {
      testDetails.attempts = 0;
      testDetails.numberOfQuestions = numberOfQuestions;
      return res.status(201).json({
        statusCode: 201,
        message: "Test already completed",
        data: testDetails
      });
    }

    // No questions found
    if (!questions) {
      testDetails.attempts = type === "yoga" ? 1 : 0;
      testDetails.numberOfQuestions = 0;
      return res.status(400).json({
        statusCode: 400,
        isValid: false,
        message: "No question collection found",
        data: testDetails
      });
    }

    // Valid test found
    testDetails.attempts = type === "yoga" ? 1 : 0;
    testDetails.numberOfQuestions = numberOfQuestions;
      testDetails.questionPattern = {
      "1-marks" : numberOfQuestions
    }
    return res.status(200).json({
      statusCode: 201,
      isValid: true,
      message: "Test details retrived successfully",
      data: testDetails
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: error?.message || "Internal server error"
    });
  }
};


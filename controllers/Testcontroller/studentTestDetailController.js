import jwt from "jsonwebtoken";
import moment from "moment";
import mongoose from "mongoose";
import StudentTestDetail from "../../models/StudentTestDetail/StudentTestDetail.js";
import Subject from "../../models/subject_model.js";
import SubjectChapter from "../../models/syllabusuploadmodel.js";
import Student from "../../models/student_models/studentModel.js";
import Attempts from "../../models/Test_Model/attemptsModel.js";
import RevisionAttempt from "../../models/Test_Model/revisionAttemptModel.js";
import { TranslationServiceClient } from "@google-cloud/translate";

const credentials = JSON.parse(
  Buffer.from(process.env.GOOGLE_SERVICE_ACCOUNT_KEY_BASE64, "base64").toString("utf8")
);
 
  
  const translationClient = new TranslationServiceClient({ credentials });


export const getStudentTestDetails = async (req, res) => {
  try {
    const { testId, subjectId, chapterId } = req.body;
    if (!subjectId || !chapterId) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Subject ID and Chapter ID are required.",
      });
    }

    const todayDate = moment().format("YYYY-MM-DD");
    const startTime = moment().format("hh:mm A");

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const [subject, chapter] = await Promise.all([
      Subject.findById(subjectId).select("title"),
      SubjectChapter.findById(chapterId).select("test chapterName"),
    ]);

    if (!subject || !chapter) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Subject or Chapter not found",
      });
    }

    if (!chapter.test) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "No test is associated with this chapter.",
      });
    }

    if (testId && chapter.test.toString() !== testId) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message:
          "Invalid testId. It does not match the chapter's associated test ID.",
      });
    }

    // Get student details including langCode
    const studentDetails = await Student.findOne({
      cognito_sub: req.user.sub
    }).select("_id student_grade_id student_board_id langCode").lean();

    const { _id: studentId, student_grade_id: gradeId, student_board_id: boardId, langCode } = studentDetails;

    // check attempts
    let isAttemptAvailable = await Attempts.findOne({
      userId: studentId,
      date: { $gte: startOfDay, $lte: endOfDay },
      subjectId: subjectId
    });

    if (!isAttemptAvailable) {
      await Attempts.deleteMany({
        userId: studentId,
        date: { $lt: startOfDay },
        subjectId: subjectId
      });
      const newAttempt = new Attempts({
        userId: studentId,
        date: new Date(),
        subjectId: subjectId
      });
      isAttemptAvailable = await newAttempt.save();
    }

    let revision = false;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    const existingRevisionAttempt = await RevisionAttempt.findOne({
      userId: studentId,
      subjectId: subjectId,
      date: { $gte: startOfMonth, $lte: endOfMonth }
    });
    if (existingRevisionAttempt) revision = true;

    // Live timing check
    const nowIST = moment().tz("Asia/Kolkata");
    const hour = nowIST.hour();
    const day = nowIST.day();

    let isLive = false;
    const isWeekEnd = day === 0 || day === 6;
    const isWeekDay = day >= 1 && day <= 5;
    const isAllowedMorning = hour >= 0 && hour < 11;
    const isAllowedEvening = hour >= 11 && hour <= 23;

    if (isWeekEnd || (isWeekDay && (isAllowedMorning || isAllowedEvening))) {
      isLive = true;
    }

    let studentTest = await StudentTestDetail.findOne({
      studentId,
      subjectId,
      chapterId,
      gradeId,
      boardId,
      testId: testId,
      startDate: todayDate
    })
      .sort({ createdAt: -1 })
      .populate("studentId gradeId boardId")
      .populate({ path: "subjectId", select: "title", model: "Subject" })
      .populate({ path: "chapterId", select: "chapterName", model: "SubjectChapter" });

    // Utility to handle translation if langCode != en
 const translateFields = async (dataObj) => {
  // Store originals before translation
  dataObj.subjectNameOriginal = dataObj.subjectName;
  dataObj.chapterNameOriginal = dataObj.chapterName;

  if (langCode && langCode !== "en") {
    const titlesToTranslate = [];
    const indexMap = new Map();
    const keys = ["subjectName", "chapterName"];

    keys.forEach((key) => {
      if (dataObj[key]) {
        indexMap.set(titlesToTranslate.length, key);
        titlesToTranslate.push(dataObj[key]);
      }
    });

    if (titlesToTranslate.length > 0) {
      try {
        const request = {
          parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
          contents: titlesToTranslate,
          mimeType: "text/plain",
          sourceLanguageCode: "en",
          targetLanguageCode: langCode,
        };
        const [response] = await translationClient.translateText(request);
        const translated = response.translations.map(t => t.translatedText);

        translated.forEach((val, idx) => {
          const key = indexMap.get(idx);
          dataObj[key] = val;
        });
      } catch (err) {
        console.error("Translation error:", err);
      }
    }
  }

  return dataObj;
};


    // Case 1: existing test but attempts = 0
    if (studentTest && isAttemptAvailable.attempts === 0) {
      let responseData = {
        testId: studentTest.testId,
        subjectName: studentTest.subjectId?.title || "Unknown Subject",
        chapterName: studentTest.chapterId?.chapterName || "Unknown Chapter",
        studentId: studentTest.studentId,
        gradeId: studentTest.gradeId,
        boardId: studentTest.boardId,
        startDate: studentTest.startDate,
        startTime: moment().format("hh.mm A"),
        durationTime: studentTest.durationTime,
        attemptCount: isAttemptAvailable.attempts,
        numberOfQuestions: studentTest.numberOfQuestions || 28,
        isLive: isLive,
        isRevision: revision
      };
      responseData = await translateFields(responseData);

      return res.status(200).json({
        statusCode: 201,
        status: "error",
        message: "You have completed all available attempts for today.",
        data: responseData,
      });
    }

    // Case 2: no studentTest, create new
    if (!studentTest) {
      const newTest = new StudentTestDetail({
        testId: testId,
        studentId,
        subjectId,
        chapterId,
        gradeId,
        boardId,
        startDate: todayDate,
        startTime,
        durationTime: 60,
        numberOfQuestions: 28,
      });
      await newTest.save();

      let responseData = {
        testId: newTest.testId,
        subjectName: subject.title,
        chapterName: chapter.chapterName,
        studentId: newTest.studentId,
        gradeId: newTest.gradeId,
        boardId: newTest.boardId,
        startDate: newTest.startDate,
        startTime: moment().format("hh.mm A"),

        durationTime: newTest.durationTime,
        attemptCount: isAttemptAvailable.attempts,
        numberOfQuestions: newTest.numberOfQuestions,
        isLive: isLive,
        isRevision: revision
      };
      responseData = await translateFields(responseData);

      return res.status(201).json({
        statusCode: 201,
        status: "success",
        message: "New student test record inserted successfully",
        data: responseData,
      });
    }

    // Case 3: existing test found
    let responseData = {
      testId: studentTest.testId,
      subjectName: studentTest.subjectId?.title || "Unknown Subject",
      chapterName: studentTest.chapterId?.chapterName || "Unknown Chapter",
      studentId: studentTest.studentId,
      gradeId: studentTest.gradeId,
      boardId: studentTest.boardId,
      startDate: studentTest.startDate,
              startTime: moment().format("hh.mm A"),

      durationTime: studentTest.durationTime,
      attemptCount: isAttemptAvailable.attempts,
      numberOfQuestions: studentTest.numberOfQuestions || 28,
      isLive: isLive,
      isRevision: revision
    };
    responseData = await translateFields(responseData);

    return res.status(200).json({
      statusCode: 201,
      status: "success",
      message: "Existing test found, attempt count updated",
      data: responseData,
    });

  } catch (error) {
    console.error("Server Error:", error);
    res.status(500).json({
      statusCode: 500,
      status: "error",
      message: "Error fetching student test details",
      error: error.message,
    });
  }
};



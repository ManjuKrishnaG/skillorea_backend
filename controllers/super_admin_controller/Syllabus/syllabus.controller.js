import mongoose from "mongoose";
import SuperAdmin from "../../../models/super_admin_model.js";
import subject_model from "../../../models/subject_model.js";
import SubjectChapter from "../../../models/syllabusuploadmodel.js";
import { subject_img, subject_syllbus_pdf } from "../../../config/staticPaths.js";
import QuestionCollection from "../../../models/Test_Model/Test_Model.js";
import { v4 as uuidv4 } from "uuid";
import path from "path"
import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import s3 from "../../../config/s3.js";
import student_Grade_Model from "../../../models/student_models/student_Grade_Model.js";
import StudentBoard from "../../../models/student_models/StudentBoard.js";
import TeacherActivityModel from "../../../models/super_admin_models/sharedModels/TeacherActivityModel.js";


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



const uploadFileToS3Bucket = async (file) => {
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


export const getAllSubjects = async (req, res) => {
   try {
    const { boardId, gradeId, streamId, groupId } = req.body;

    const query = {};
    if (streamId) query.studentStream = streamId;
    if (groupId) query.studentGroup = groupId;
    if (boardId) query.studentBoarded = boardId;
    if (gradeId) query.studentGrade = gradeId;

    let subjects = await subject_model.find(query)
      .populate("studentBoarded", "board_name description")
      .populate("studentGrade", "grade_name description")
      .populate("studentStream", "stream_name _id")
      .populate("studentGroup", "group_name _id")
      .lean();



    const totalSubjects = subjects.length;


    const transformedSubjects = await Promise.all(
      subjects.map(async subject => {
        const lessonsCount = await SubjectChapter.countDocuments({ subjectName: subject._id })
        return {
          _id: subject._id,
          title: subject.title,
          studentGradeId: subject.studentGrade?._id || null,
          studentgrade_name: subject.studentGrade?.grade_name || null,
          studentBoardedId: subject.studentBoarded?._id || null,
          studentboard_name: subject.studentBoarded?.board_name || null,
          groupId : subject.studentGroup?._id,
          groupName : subject.studentGroup?.group_name || "",
          streamId : subject.studentStream?._id,
          streamName : subject.studentStream?.stream_name,
          fileUploadImg: subject.fileUploadImg ? `${subject_img.path}${subject.fileUploadImg}` : null,
          created_at: subject.created_at,
          updated_at: subject.updated_at,
          __v: subject.__v,
          status: subject.status,
          lessonsCount: lessonsCount,
        };
      })
    );

    if (!transformedSubjects || transformedSubjects.length === 0) {
      return res.status(404).json({
        statusCode: 404,
        message: "No subjects found",
      });
    }

    return res.status(201).json({
      statusCode: 201,
      message: "Subjects fetched successfully.",
      data: transformedSubjects,
    });

  } catch (error) {
    console.error("Error fetching all subjects:", error);
    res.status(500).json({
      error: error.message,
      message: "Error fetching all subjects.",
      status: "error",
      statusCode: 500,
    });
  }
};


export const getFilteredSubjects = async (req, res) => {
 try {
    const { boardId, gradeId, page = 1, limit = 10, search = "" } = req.body;

    const query = {};
    if (boardId) query.studentBoarded = boardId;
    if (gradeId) query.studentGrade = gradeId;

    // DON'T add search to the initial MongoDB query
    // Remove this part: if (search) { query.title = { $regex: search, $options: "i" }; }

    let subjects = await subject_model.find(query)
      .populate("studentBoarded", "board_name description")
      .populate("studentGrade", "grade_name description")
      .lean();

    // Apply search AFTER population when we have access to board_name and grade_name
    if (search) {
      subjects = subjects.filter(subject =>
        subject.studentBoarded?.board_name?.toLowerCase().includes(search.toLowerCase()) ||
        subject.studentGrade?.grade_name?.toLowerCase().includes(search.toLowerCase()) ||
        subject.title?.toLowerCase().includes(search.toLowerCase())
      );
    }

    const totalSubjects = subjects.length;

    const paginatedSubjects = subjects.slice((page - 1) * limit, page * limit);

    const transformedSubjects = await Promise.all(
      paginatedSubjects.map(async subject => {
        const lessonsCount = await SubjectChapter.countDocuments({ subjectName: subject._id });

        return {
          _id: subject._id,
          title: subject.title,
          studentGradeId: subject.studentGrade?._id || null,
          studentgrade_name: subject.studentGrade?.grade_name || null,
          studentBoardedId: subject.studentBoarded?._id || null,
          studentboard_name: subject.studentBoarded?.board_name || null,
          fileUploadImg: subject.fileUploadImg ? `${subject_img.path}${subject.fileUploadImg}` : null,
          created_at: subject.created_at,
          updated_at: subject.updated_at,
          __v: subject.__v,
          status: subject.status,
          lessonsCount: lessonsCount,
        };
      })
    );

    if (!transformedSubjects || transformedSubjects.length === 0) {
      return res.status(404).json({
        statusCode: 404,
        message: "No subjects found",
      });
    }

    return res.status(200).json({
      status: "success",
      statusCode: 201,
      message: "Subjects fetched successfully.",
      currentPage: Number(page),
      totalPages: Math.ceil(totalSubjects / limit),
      totalSubjects,
      data: transformedSubjects,
    });

  } catch (error) {
    console.error("Error fetching all subjects:", error);
    res.status(500).json({
      error: error.message,
      message: "Error fetching all subjects.",
      status: "error",
      statusCode: 500,
    });
  }
};

export const updateSubject = async (req, res) => {
  try {
    const sub = req.user?.sub;
    if (!sub) {
      return res.status(401).json({
        statusCode: 401,
        message: "No sub found",
        forceLogout: true
      });
    }

    const user = await SuperAdmin.findOne({ cognito_sub: sub });
    if (!user) {
      return res.status(400).json({
        statusCode: 400,
        message: "No superadmin found"
      });
    }
    const userId = user._id;

    const { id, title, studentGrade, studentBoarded, status } = req.body;

    // Validate Grade
    const grade = await student_Grade_Model.findById(studentGrade);
    if (!grade) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Invalid grade ID."
      });
    }

    // Validate Board
    const board = await StudentBoard.findById(studentBoarded);
    if (!board) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Invalid student board ID."
      });
    }

    // Find subject
    const subject = await subject_model.findById(id);
    if (!subject) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Subject not found."
      });
    }

    let newFileName = subject.fileUploadImg;

    // If new file is uploaded
    if (req.file) {
      newFileName = await uploadFileToS3Bucket(req.file);

      // Delete old file from S3
      if (subject.fileUploadImg) {
        try {
          await s3.send(new DeleteObjectCommand({
            Bucket: process.env.S3_BUCKET_NAME,
            Key: `subjects/${subject.fileUploadImg}`
          }));
        } catch (err) {
          console.error("Error deleting old file from S3:", err);
        }
      }
    }

    // Update subject in DB
    const updatedSubject = await subject_model.findByIdAndUpdate(
      id,
      {
        title,
        studentGrade,
        studentBoarded,
        fileUploadImg: newFileName,
        status: status ?? subject.status
      },
      { new: true }
    )
      .populate("studentGrade", "grade_name description")
      .populate("studentBoarded", "board_name description");

    // 🆕 Update Teacher Activity
    // 🆕 Create new Teacher Activity entry
    await TeacherActivityModel.create({
      userId: userId,
      createdBy: "Super Admin",
      activityName: "Updated Subject",
      referenceId: updatedSubject?._id || null,
      title: `Updated Subject - ${updatedSubject?.title}, for Grade ${grade.grade_name}`,
      date: new Date(),
      meta: {
        subjectTitle: updatedSubject.title,
        studentGrade: grade.grade_name,
        coverImage: newFileName
      }
    });


    // Response with full image URL
    res.status(201).json({
      statusCode: 201,
      message: "Subject updated successfully.",
      data: {
        ...updatedSubject.toObject(),
        fileUploadImg: `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/subjects/${updatedSubject.fileUploadImg}`
      }
    });

  } catch (error) {
    console.error("Update Subject Error:", error);
    res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Error updating subject.",
      error: error.message
    });
  }
};

export const getChapters = async (req, res) => {
  try {
    const cog_sub = req.user.sub;

    const superAdmin = await SuperAdmin.findOne({ cognito_sub: cog_sub });

    if (!superAdmin) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "superAdmin not found",
      });
    }

    const { boardId, gradeId, subjectId } = req.body;

    if (!subjectId || !boardId || !gradeId) {
      return res.status(400).json({
        status: "fail",
        statusCode: 400,
        message: "Board ID, Grade ID, and Subject ID are required.",
      });
    }

    if (
      !mongoose.Types.ObjectId.isValid(boardId) ||
      !mongoose.Types.ObjectId.isValid(gradeId) ||
      !mongoose.Types.ObjectId.isValid(subjectId)
    ) {
      return res.status(400).json({
        status: "fail",
        statusCode: 400,
        message: "Invalid Board ID, Grade ID, or Subject ID format.",
      });
    }

    const subject = await subject_model.findById(subjectId).select("title").lean();
    const subjectNameOriginal = subject?.title || "Unknown";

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

    const updatedChapters = chapters.map((chapter) => {
      const { test, subjectName, ...chapterData } = chapter;

      return {
        ...chapterData,
        subjectName: subjectNameOriginal,
        subjectNameOriginal: subjectNameOriginal,
        testId: test || null,
        subtitles: chapter.subtitles.map((sub) => ({
          sub_title: sub.sub_title,
          sub_heading: sub.sub_heading,
          sub_headingOriginal: sub.sub_heading || null,
          fileUrl: `${subject_syllbus_pdf.path}${sub.file}`,
          videoLink: sub.videoLink || null,
        })),
        chapterNameOriginal: chapter.chapterName || null,
        question_answerFiles: chapter.question_answerFiles,
        qa_page_count: chapter.qa_page_count || 0,
      };
    });

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Chapters retrieved successfully.",
      subjectName: subjectNameOriginal,
      subjectNameOriginal: subjectNameOriginal,
      data: updatedChapters,
    });
  } catch (error) {
    return res.status(500).json({
      status: "fail",
      statusCode: 500,
      message: error.message,
    });
  }
};


export const createQuestion = async (req, res) => {
  try {
    const { boardId, gradeId, subjectId, chapterId, questions } = req.body;

    const parsedQuestions = typeof questions === "string" ? JSON.parse(questions) : questions || [];

    // Validate existence of referenced data
    const [board, grade, subject, chapter] = await Promise.all([
      StudentBoard.findById(boardId),
      student_Grade_Model.findById(gradeId),
      subject_model.findById(subjectId),
      SubjectChapter.findById(chapterId),
    ]);

    if (!board || !grade || !subject || !chapter) {
      return res.status(400).json({
        statusCode: 400,
        status: "fail",
        message: "Board, Grade, Subject or Chapter not found",
      });
    }

    // Map to hold images based on fieldname
    const filesMap = {};

    if (Array.isArray(req.files)) {
      for (const file of req.files) {
        const [type, questionId, index] = file.fieldname.split('_');

        if (!filesMap[questionId]) {
          filesMap[questionId] = { questionImages: [], answerImages: [] };
        }

        const url = await uploadToS3(file); // upload to S3

        if (type === "questionImages") {
          filesMap[questionId].questionImages.push({ index: Number(index), url });
        } else if (type === "answerImages") {
          filesMap[questionId].answerImages.push({ index: Number(index), url });
        }
      }

      // Sort images to maintain order
      for (const questionId in filesMap) {
        filesMap[questionId].questionImages.sort((a, b) => a.index - b.index);
        filesMap[questionId].answerImages.sort((a, b) => a.index - b.index);
      }
    }

    const processedQuestions = parsedQuestions.map((q) => {
      const qId = q._id || q.questionId;
      const fileData = filesMap[qId] || {};

      return {
        // _id: qId || new mongoose.Types.ObjectId().toString(),
        question: q.question,
        questionType: q.questionType,
        mark: Number(q.mark),
        keywords: q.keywords || [],
        options: q.questionType === "MCQ" ? q.options : undefined,
        correctOptionIndex: q.questionType === "MCQ" ? q.correctOptionIndex : undefined,
        correctAnswer:
          q.questionType === "MCQ"
            ? q.options?.[q.correctOptionIndex]
            : ["Short Answer", "Long Answer", "State Precisely", "Answer in Brief"].includes(q.questionType)
            ? q.answer
            : undefined,
        answerKeyword: ["Short Answer", "Long Answer", "State Precisely", "Answer in Brief"].includes(q.questionType)
          ? q.keywords
          : undefined,
        image: fileData.questionImages?.map((i) => i.url) || [],
        answerImage: fileData.answerImages?.map((i) => i.url) || [],
      };
    });

    let questionCollection = await QuestionCollection.findOne({ boardId, gradeId, subjectId, chapterId });

    if (questionCollection) {
      // Merge: update or append questions
      processedQuestions.forEach((newQ) => {
        const existingIndex = questionCollection.questions.findIndex((q) => q._id === newQ._id);
        if (existingIndex !== -1) {
          questionCollection.questions[existingIndex] = newQ;
        } else {
          questionCollection.questions.push(newQ);
        }
      });
      await questionCollection.save();
    } else {
      questionCollection = await QuestionCollection.create({
        boardId,
        gradeId,
        subjectId,
        chapterId,
        chapterName: chapter.chapterName,
        chapterNumber: chapter.chapterNumber,
        questions: processedQuestions,
      });
    }

    chapter.test = questionCollection._id;
    await chapter.save();

    

    return res.status(201).json({
      statusCode: 201,
      status: "success",
      message: "Questions saved successfully",
      testId: questionCollection._id,
      questions: questionCollection.questions,
    });
  } catch (error) {
    console.error("Error in createQuestion:", error);
    return res.status(500).json({
      statusCode: 500,
      status: "error",
      message: error.message || "Internal Server Error",
    });
  }
};



export const getAllQuestions = async (req, res) => {
  try {
    let { page, limit } = req.query;
    let search = req.query.search?.trim()
    page = parseInt(page);
    limit = parseInt(limit);

    const skip = (page - 1) * limit;

    // 1. Prepare boardId(s) if search matches board name
let boardIds = [];
let gradeIds = [];
let subjectIds = [];
let chapterIds = [];

if (search) {
  const boards = await StudentBoard.find({
    board_name: { $regex: search, $options: "i" },
  }).select("_id");
  boardIds = boards.map((b) => b._id);

  const grades = await student_Grade_Model.find({
    grade_name: { $regex: search, $options: "i" },
  }).select("_id");
  gradeIds = grades.map((g) => g._id);

  const subjects = await subject_model.find({
    title: { $regex: search, $options: "i" },
  }).select("_id");
  subjectIds = subjects.map((s) => s._id);

  const chapters = await SubjectChapter.find({
    chapterName: { $regex: search, $options: "i" },
  }).select("_id");
  chapterIds = chapters.map((c) => c._id);
}

// 2. Build dynamic search conditions
const searchConditions = [
  { status: { $in: [1, 2] } },
];

if (search) {
  searchConditions.push({
    $or: [
      { boardId: { $in: boardIds } },
      { gradeId: { $in: gradeIds } },
      { subjectId: { $in: subjectIds } },
      { chapterId: { $in: chapterIds } },
    ],
  });
}

const searchFilter = { $and: searchConditions };


  
    // Get total count of matching documents
    const totalCount = await QuestionCollection.countDocuments(searchFilter);

    const boards = await StudentBoard.find({});
    const questions = await QuestionCollection.find(searchFilter)
      // .select("-questions") // Exclude the 'questions' array
      .populate({ path: "gradeId", select: "grade_name" })
      .populate({ path: "subjectId", select: "title" })
      .populate({ path: "boardId", select: "board_name" })
      .populate({ path: "chapterId", select: "chapterName" })
      .skip(skip)
      .limit(limit)
      .lean();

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
      numberOfQuestions : q.questions?.length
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
      res.status(201).json({
        statusCode: 201,
        success: false,
        message: "No questions found.",
        data : []
      });
    }
  } catch (error) {
    res
      .status(500)
      .json({ statusCode: 400, success: false, message: error.message });
  }
};


export const getQuestionDetails = async (req, res) => {
  try {
    let { page = 1, limit = 10 } = req.query;
    page = parseInt(page);
    limit = parseInt(limit);
    // const skip = (page - 1) * limit;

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
    // if (skip >= totalCount) {
    //   return res.status(404).json({
    //     statusCode: 400,
    //     success: false,
    //     message: "No more questions available.",
    //   });
    // }

    // formattedQuestions = formattedQuestions.slice(skip, skip + limit);


    return res.status(200).json({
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


export const updateQuestion = async (req, res) => {
  const {
    questionCollectionId,
    questionId,
    question,
    answerKeyword,
    correctAnswer,
    correctOptionIndex,
    mark,
    options,
    existingQuestionImages,
    existingAnswerImages,
  } = req.body;


  // Validation
  if (!questionCollectionId || !questionId) {
    return res.status(400).json({
      statusCode: 400,
      message: "questionCollectionId and questionId are required",
    });
  }

  if (!question || !correctAnswer || mark === undefined || mark === null) {
    return res.status(400).json({
      statusCode: 400,
      message: "question, correctAnswer, and mark are required",
    });
  }

  // Parse JSON fields safely
  let keywords = answerKeyword;
  let optionList = options;
  let existingQImages = existingQuestionImages;
  let existingAImages = existingAnswerImages;

  try {
    if (typeof answerKeyword === "string") {
      keywords = JSON.parse(answerKeyword);
    }

    if (typeof options === "string") {
      optionList = JSON.parse(options);
    }

    if (typeof existingQuestionImages === "string") {
      existingQImages = JSON.parse(existingQuestionImages);
    }

    if (typeof existingAnswerImages === "string") {
      existingAImages = JSON.parse(existingAnswerImages);
    }
  } catch (error) {
    return res.status(400).json({
      statusCode: 400,
      message: "Invalid JSON format in request data",
      error: error.message,
    });
  }

  // Ensure arrays are initialized
  keywords = keywords || [];
  optionList = optionList || [];
  existingQImages = existingQImages || [];
  existingAImages = existingAImages || [];

  const filesMap = {};

  // Process new file uploads
  if (Array.isArray(req.files) && req.files.length > 0) {
    try {
      for (const file of req.files) {
        const [type, qid, index] = file.fieldname.split("_");

        if (!filesMap[qid]) {
          filesMap[qid] = {
            questionImages: [],
            answerImages: [],
          };
        }

        const url = await uploadToS3(file);

        if (type === "questionImages") {
          filesMap[qid].questionImages.push({ index: Number(index), url });
        } else if (type === "answerImages") {
          filesMap[qid].answerImages.push({ index: Number(index), url });
        }
      }

      // Sort by index
      for (const qid in filesMap) {
        filesMap[qid].questionImages.sort((a, b) => a.index - b.index);
        filesMap[qid].answerImages.sort((a, b) => a.index - b.index);
      }
    } catch (uploadError) {
      console.error("Error uploading files:", uploadError);
      return res.status(500).json({
        statusCode: 500,
        message: "Error uploading files to S3",
        error: uploadError.message,
      });
    }
  }

  try {
    const questionDoc = await QuestionCollection.findById(questionCollectionId);

    if (!questionDoc) {
      return res.status(404).json({
        statusCode: 404,
        message: "Question collection not found.",
      });
    }

    if (!questionDoc.questions?.length) {
      return res.status(400).json({
        statusCode: 400,
        message: "No questions found in this collection.",
      });
    }

    const currentQuestion = questionDoc.questions.find(
      (q) => q._id.toString() === questionId
    );

    if (!currentQuestion) {
      return res.status(404).json({
        statusCode: 404,
        message: "Question not found.",
      });
    }

    // Merge existing + new images
    const mergedQuestionImages = [
      ...existingQImages,
      ...(filesMap[questionId]?.questionImages?.map((img) => img.url) || []),
    ];

    const mergedAnswerImages = [
      ...existingAImages,
      ...(filesMap[questionId]?.answerImages?.map((img) => img.url) || []),
    ];

    // Update fields
    currentQuestion.question = question;
    currentQuestion.answerKeyword = keywords;
    currentQuestion.correctOptionIndex = correctOptionIndex ? Number(correctOptionIndex) : undefined;
    currentQuestion.correctAnswer = correctAnswer;
    currentQuestion.mark = Number(mark); // Ensure it's a number
    currentQuestion.options = optionList;

    // Save merged images - make sure field names match your schema
    currentQuestion.image = mergedQuestionImages; // Changed from 'image' to 'questionImage'
    currentQuestion.answerImage = mergedAnswerImages;

    // Save the updated document
    await questionDoc.save();

    return res.status(201).json({
      statusCode: 201,
      message: "Question updated successfully.",
      updatedQuestion: currentQuestion,
    });
  } catch (error) {
    console.error("Error updating question:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error.",
      error: error.message,
    });
  }
};


export const delete_question = async (req, res) => {
  const { questionCollectionId, questionId } = req.body;

  if (!questionCollectionId || !questionId) {
    return res.status(400).json({
      statusCode: 400,
      message: "questionCollectionId and questionId are required",
    });
  }

  try {
    const questionDoc = await QuestionCollection.findById(questionCollectionId);

    if (!questionDoc) {
      return res.status(404).json({
        statusCode: 404,
        message: "Question collection not found.",
      });
    }

    if (!questionDoc.questions?.length) {
      return res.status(400).json({
        statusCode: 400,
        message: "No questions found in this collection.",
      });
    }

    const updatedQuestions = questionDoc.questions.filter(
      (q) => q._id.toString() !== questionId
    );

   
    questionDoc.questions = updatedQuestions;
    await questionDoc.save();

    return res.status(201).json({
      statusCode: 201,
      message: "Question deleted successfully.",
      updatedQuestions,
    });
  } catch (error) {
    console.error("Error deleting question:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
    });
  }
};

export const check_has_question = async (req, res) => {
  try {
    const { chapterId } = req.body
    if(!chapterId){
      return res.status(400).json({
        statusCode : 400,
        message : "chapterId is required"
      })
    }

    const chapter = await SubjectChapter.findById(chapterId)

    if(!chapter){
      return res.status(400).json({
        statusCode : 400,
        message : "No chapter found"
      })
    }

    console.log(chapter)

    const hasQuestionCollection = await QuestionCollection.findOne({
      chapterId
    }).populate("chapterId", "subjectName")

    if(!hasQuestionCollection){
      return res.status(400).json({
        statusCode : 400,
        message : `No Question Collection found for the Chapter Name :  ${chapter.chapterName}`
      })
    }

    const counts = hasQuestionCollection.questions.reduce((acc, ques) => {
      acc[`${ques.mark}MarkCount`] = (acc[`${ques.mark}MarkCount`] || 0) + 1;
      return acc;
    }, {});

    const data = {
      oneMarkCount: counts["1MarkCount"] || 0,
      twoMarkCount: counts["2MarkCount"] || 0,
      threeMarkCount: counts["3MarkCount"] || 0,
      fourMarkCount: counts["4MarkCount"] || 0,
      fiveMarkCount: counts["5MarkCount"] || 0,
      questionCollection: hasQuestionCollection.questions || []
    };

    return res.status(201).json({
      statusCode : 201,
      message : `Question collection found for this chapter ${hasQuestionCollection.chapterId?.subjectName}`,
      data
    })
  } catch (error) {
    return res.status(500).json({
      statusCode : 500,
      message : "Internal server error",
      error : process.env.NODE_ENV === "development" ? error.message : ""
    })
  }
}

export const clone_questions = async (req, res) => {
  try {
    const sub = req.user?.sub;

    const user = await SuperAdmin.findOne({
      cognito_sub: sub
    });

    if (!user) {
      return res.status(400).json({
        statusCode: 400,
        message: "No user found"
      });
    }

    const { fromChapterId, toChapterId } = req.body;

    if (!fromChapterId || !toChapterId) {
      return res.status(400).json({
        statusCode: 400,
        message: "fromChapterId and toChapterId are required"
      });
    }

    const [fromChapter, toChapter] = await Promise.all([
      SubjectChapter.findById(fromChapterId),
      SubjectChapter.findById(toChapterId)
    ]);

    if (!fromChapter || !toChapter) {
      return res.status(400).json({
        statusCode: 400,
        message: "No chapters found for FROM and TO chapters"
      });
    }

    const [fromQuestionCollection, toQuestionCollection] = await Promise.all([
      QuestionCollection.findOne({ chapterId: fromChapterId }),
      QuestionCollection.findOne({ chapterId: toChapterId })
    ]);

    if (!fromQuestionCollection) {
      return res.status(400).json({
        statusCode: 400,
        message: "Question Collection not found for FROM CHAPTER"
      });
    }

    if (toQuestionCollection) {
      return res.status(400).json({
        statusCode: 400,
        message: "Already question collection found for TO CHAPTER. Delete the existing collection to clone."
      });
    }

    const changeQuestionCollection = {
      boardId: fromQuestionCollection.boardId,
      gradeId: fromQuestionCollection.gradeId,
      subjectId: toChapter.subjectName,
      chapterId: toChapter._id,
      chapterName: toChapter.chapterName,
      chapterNumber: toChapter.chapterNumber,
      questions: fromQuestionCollection.questions.map(q => {
        const { _id, ...rest } = q.toObject();
        return rest;
      })
    };

    const updatedToQuestionCollection = await QuestionCollection.findOneAndUpdate(
      { chapterId: toChapterId },
      { $set: changeQuestionCollection },
      { upsert: true, new: true }
    );

    await SubjectChapter.findOneAndUpdate(
      { _id: toChapterId },
      { $set: { test: updatedToQuestionCollection._id } },
      { new: true }
    );

    await TeacherActivityModel.create({
      userId: user?._id,
      activityName: "Cloned Question Collection",
      referenceId: updatedToQuestionCollection._id,
      title: `Cloned Question collection from chapter : "${fromChapter?.chapterName}" to Chapter Name : "${toChapter?.chapterName}"`,
      date: new Date(),
      meta: {
        createdBy: "Super Admin",
        fromChapterName: fromChapter?.chapterName,
        toChapterName: toChapter?.chapterName,
        fromCHapterId: fromChapterId,
        toChapterId: toChapterId,
        clonnedQuestionCollection: updatedToQuestionCollection
      }
    });

    return res.status(201).json({
      statusCode: 201,
      message: "Question Collection cloned successfully",
      data: updatedToQuestionCollection
    });

  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
      error: process.env.NODE_ENV === 'development' ? error.message : ""
    });
  }
};
import winkNLP from "wink-nlp";
import model from "wink-eng-lite-web-model";
import rewardPoints from "../../../../models/Test_Model/rewardPoints.js";
import RewardPoints from "../../../../models/Test_Model/rewardPoints.js";
import YogaQuestionCollection from "../../../../models/super_admin_models/careerGrowth/yoga/yoga_questionCollectionModel.js";
import YogaTestResponseModel from "../../../../models/super_admin_models/careerGrowth/yoga/yoga_testResponse.js";
import studentModel from "../../../../models/student_models/studentModel.js";
import { career_growth_yoga } from "../../../../config/staticPaths.js";
import Yogavideo from "../../../../models/super_admin_models/careerGrowth/yoga/yogaModel.js";
import moment from "moment-timezone";
import sendNotification from "../../../../config/notification.js"

const nlp = winkNLP(model);
const its = nlp.its;

export const yogaCreateQuestion = async (req, res) => {
  const {
    yogaId, question
  } = req.body;

  if (!yogaId || !question) {
    return res.status(400).json({
      statusCode: 400,
      message: "yogaId are required"
    });
  }
  const imageUrls = []
  try {
    let questionCollection = await YogaQuestionCollection.findOne({
      yogaId: yogaId,
    })

    const parsedQuestions = Array.isArray(question) ? question : JSON.parse(question);

    const newQuestions = parsedQuestions.map((q) => ({
      question: q.question,
      questionType: q.questionType,
      options: q.questionType === "MCQ" ? q.options : undefined,
      correctOptionIndex:
        q.questionType === "MCQ" ? q.correctOptionIndex : undefined,
      correctAnswer:
        q.questionType === "MCQ"
          ? q.options[q.correctOptionIndex]
          : q.questionType === "Short Answer"
            ? q.answer
            : q.questionType === "Long Answer"
              ? q.answer
              : undefined,
      answerKeyword: [
        "Short Answer",
        "Fill in the Blanks",
        "Long Answer",
      ].includes(q.questionType)
        ? q.keywords
        : undefined,
      matchingPairs:
        q.questionType === "Matching" ? q.matchingPairs : undefined,
      mark: q.mark,
      image: imageUrls.length > 0 ? imageUrls.shift() : null,
    }));

    //   future if test id cstored in seperate


    if (questionCollection) {
      questionCollection.questions.push(...newQuestions);
      await questionCollection.save();
    } else {
      questionCollection = new YogaQuestionCollection({
        yogaId: yogaId,
        questions: newQuestions,
      });
      await questionCollection.save();
    }

    return res.status(201).json({
      statusCode: 201,
      message: "Question added successfully",
      response: questionCollection
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: error.message,
    })
  }
}

const shuffleQuestionsByMark = (questions) => {
  const markGroups = {
    1: [],
    2: [],
    5: []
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

  const selectedQuestions = [
    ...markGroups[1].slice(0, 5),
    // ...markGroups[2].slice(0, 8),
    // ...markGroups[5].slice(0, 5)
  ];

  return selectedQuestions
};

const shuffleArray = (array) => {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
};

export const yogaGetQuestion = async (req, res) => {
  try {
    const { yogaId } = req.body;

    if (!yogaId) {
      return res.status(400).json({
        statusCode: 400,
        message: "yoga ID are required",
      });
    }

    const questionCollection = await YogaQuestionCollection.findOne({
      yogaId: yogaId,
    })
      .populate("yogaId", "yoga_video_title");

    if (!questionCollection) {
      return res.status(404).json({
        statusCode: 404,
        message: "No question collection found for this skill.",
      });
    }
    if (!questionCollection || questionCollection.questions.length === 0) {
      return res.status(404).json({
        statusCode: 404,
        message: "No questions available for this skill.",
      });
    }

    let questionData = questionCollection.questions.map((q, index) => ({
      _id: q._id,
      questionType:
        q.questionType === "MCQ" ? "Choose the correct answer" : q.questionType,
      question: q.question,
      options: q.options || [],
      mark: q.mark,
    }))

    questionData = shuffleQuestionsByMark(questionData);
    const shuffledQuestionIds = questionData.map((q) => q._id);

    const totalQuestions = questionData.length;
    const markCount = {
      "1-mark": questionData.filter((q) => q.mark === 1).length,
      "2-mark": questionData.filter((q) => q.mark === 2).length,
      "5-mark": questionData.filter((q) => q.mark === 5).length,
    };
    const totalMarks = questionData.reduce((sum, q) => sum + q.mark, 0);

    const testDurationFormatted = "60:00";



    if (!questionCollection) {
      return res.status(404).json({
        statusCode: 404,
        message: "No question collection found for this skill.",
      });
    }


    if (questionCollection.questions.length === 0) {
      return res.status(404).json({
        statusCode: 404,
        message: "No questions available for this skill.",
      });
    }


    return res.status(201).json({
      statusCode: 201,
      message: "Questions fetched successfully",
      response: {
        questionData,
        shuffledQuestionIds,
        skill_name: questionCollection.yogaId.yoga_video_title,
        // skill_type: questionCollection.skillId.skill_type,
        // skill_duration: questionCollection.skillId.duration,
        totalQuestions,
        markCount,
        totalMarks,
        testDurationFormatted,
        testDuration: "15:00",
      },
    });

  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: error.message,
    });
  }
};

export const getYogaTestDetails = async (req, res) => {
  const sub = req.user.sub

  if (!sub) {
    return res.status(401).json({
      statusCode: 401,
      message: "Unauthorized access",
      forceLogout: true
    })
  }

  try {
    const {
      yogaId
    } = req.body;
    if (!yogaId) return res.status(400).json({
      statusCode: 400,
      isValid: false,
      message: " No yogaId found "
    })

    const student = await studentModel.findOne({
      cognito_sub: sub
    })

    if (!student) {
      return res.status(400).json({
        statusCode: 400,
        message: "No student details found"
      })
    }

    let testDetails = {}





    const questions = await YogaQuestionCollection.findOne({
      yogaId: yogaId
    })

    const existingRecord = await YogaTestResponseModel.findOne({
      yogaId: yogaId,
      studentId: student._id,
      isCompleted: true
    })

    if (existingRecord) {
      testDetails.startDate = moment().tz("Asia/Kolkata").format("MMM DD, YYYY");
      testDetails.time = moment().tz("Asia/Kolkata").format("hh.mm A");
      testDetails.attempts = 0;
      testDetails.numberOfQuestions = 5;
      testDetails.duration = "00:15"
      return res.status(201).json({ statusCode: 201, message: "Test already completed", data: testDetails });
    }

    if (!questions) {
      testDetails.startDate = moment().tz("Asia/Kolkata").format("MMM DD, YYYY");
      testDetails.time = moment().tz("Asia/Kolkata").format("hh.mm A");
      testDetails.attempts = 1;
      testDetails.numberOfQuestions = 0;
      testDetails.duration = "00:15"
      return res.status(400).json({
        statusCode: 400,
        isValid: false,
        message: "No question collection Found",
        data: testDetails
      })
    }

    testDetails.startDate = moment().tz("Asia/Kolkata").format("MMM DD, YYYY");
    testDetails.time = moment().tz("Asia/Kolkata").format("hh.mm A");
    testDetails.attempts = 1;
    testDetails.numberOfQuestions = 5;
    testDetails.duration = "00:15"
    return res.status(200).json({

      statusCode: 201,
      isValid: true,
      message: "Question COllection and valid test",
      data: testDetails
    })

  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
      error: process.env.NODE_ENV === "development" ? error.message : ""
    })
  }


}

export const yogaCheckValidTest = async (req, res) => {
  const sub = req.user.sub

  if (!sub) {
    return res.status(401).json({
      statusCode: 401,
      message: "Unauthorized access",
      forceLogout: true
    })
  }
  try {
    const {
      yogaId
    } = req.body;
    if (!yogaId) return res.status(400).json({
      statusCode: 400,
      isValid: false,
      message: " No yogaId found "
    })

    const student = await studentModel.findOne({
      cognito_sub: sub
    })

    if (!student) {
      return res.status(400).json({
        statusCode: 400,
        message: "No student details found"
      })
    }



    const questions = await YogaQuestionCollection.findOne({
      yogaId: yogaId
    })

    const existingRecord = await YogaTestResponseModel.findOne({
      yogaId: yogaId,
      studentId: student._id,
      isCompleted: true
    })

    if (existingRecord) {
      return res.status(400).json({ statusCode: 400, status: "success", message: "Test already completed" });
    }

    if (!questions) {
      return res.status(400).json({
        statusCode: 400,
        isValid: false,
        message: "No question collection Found"
      })
    }

    return res.status(200).json({
      statusCode: 201,
      isValid: true,
      message: "Question COllection and valid test"
    })


  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: error?.message || "Internal server Error"
    })
  }
}

export const yogaTestValidation = async (req, res) => {
  try {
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
    const { yogaId, shuffledOrder, isAutoSubmitted = false,
      isMalpractice = false, } = req.body;

    let userAnswers;
    try {
      userAnswers = typeof req.body.userAnswers === 'string'
        ? JSON.parse(req.body.userAnswers)
        : req.body.userAnswers;
    } catch (error) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Invalid user answers format"
      });
    }

    if (!yogaId || !studentId) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Yoga Id and Student Id are required"
      });
    }

    const existingRecord = await YogaTestResponseModel.findOne({
      yogaId,
      studentId,
      isCompleted: true
    });

    if (existingRecord) {
      return res.status(201).json({
        statusCode: 201,
        status: "success",
        message: "Test already completed"
      });
    }

    const existingRewardPoints = await rewardPoints.findOne({
      studentId
    })

    const parsedShuffledOrder = typeof shuffledOrder === 'string'
      ? JSON.parse(shuffledOrder)
      : shuffledOrder;

    if (!Array.isArray(parsedShuffledOrder)) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Invalid shuffled order"
      });
    }

    const test = await YogaQuestionCollection.findOne({ yogaId });

    const results = {
      correctCount: 0,
      obtainedMarks: 0,
      totalMarks: 0,
      validatedAnswers: []
    };

    const processedQuestions = new Set();

    parsedShuffledOrder.forEach((questionId, index) => {
      const questionObj = test?.questions?.find(q => String(q._id) === String(questionId));
      if (!questionObj) return;

      const userResponse = userAnswers.find(ans => String(ans.questionId) === String(questionId));

      let isCorrect = false;
      let score = 0;
      let selectedOptionIndex = null;

      if (questionObj.questionType === "MCQ" || questionObj.questionType === "True/False") {
        selectedOptionIndex = userResponse ? Number(userResponse.selectedOptionIndex) : null;
        isCorrect = selectedOptionIndex === questionObj.correctOptionIndex;
        score = isCorrect ? questionObj.mark : 0;
      }

      processedQuestions.add(String(questionId));

      results.validatedAnswers.push({
        questionId: questionObj._id,
        question: questionObj.question,
        userAnswer: userResponse?.answer || "No answer provided",
        correctAnswer: questionObj.options?.[questionObj.correctOptionIndex],
        isCorrect,
        obtainedMarks: score,
        totalMark: questionObj.mark,
        questionType: questionObj.questionType,
        options: questionObj.options ? [...questionObj.options] : [],
        selectedOptionIndex,
        correctIndex: questionObj.correctOptionIndex,
        questionIndex: index,
        existingRewardPoints: existingRewardPoints?.rewardPoints || 0,
        isMalpractice: isMalpractice,
        isAutoSubmitted: isAutoSubmitted
      });

      if (isCorrect) results.correctCount++;
      results.obtainedMarks += score;
      results.totalMarks += questionObj.mark;
    });

    // Handle unanswered questions
    parsedShuffledOrder.forEach((questionId, index) => {
      if (!processedQuestions.has(String(questionId))) {
        const questionObj = test.questions.find(q => String(q._id) === String(questionId));
        if (!questionObj) return;

        results.validatedAnswers.push({
          questionId: questionObj._id,
          question: questionObj.question,
          userAnswer: "No answer provided",
          correctAnswer: questionObj.options?.[questionObj.correctOptionIndex],
          isCorrect: false,
          obtainedMarks: 0,
          totalMark: questionObj.mark,
          questionType: questionObj.questionType,
          options: questionObj.options ? [...questionObj.options] : [],
          selectedOptionIndex: null,
          correctIndex: questionObj.correctOptionIndex,
          questionIndex: index,
          existingRewardPoints: existingRewardPoints?.rewardPoints || 0,
          isMalpractice: isMalpractice,
          isAutoSubmitted: isAutoSubmitted
        });

        results.totalMarks += questionObj.mark;
      }
    });

    results.validatedAnswers.sort((a, b) => {
      const aIndex = parsedShuffledOrder.indexOf(String(a.questionId));
      const bIndex = parsedShuffledOrder.indexOf(String(b.questionId));
      return aIndex - bIndex;
    });

    // 🎁 Reward calculation: 5 points for each correct answer
    const rewardPointsEarned = results.correctCount * 5;

    // Save test response
    const testResponse = await YogaTestResponseModel.findOneAndUpdate(
      { studentId, yogaId },
      {
        isCompleted: true,
        obtainedMarks: results.obtainedMarks,
        totalMarks: results.totalMarks,
        testResponse: results.validatedAnswers
      },
      {
        new: true,
        upsert: true
      }
    );


    const populatedYoga = await YogaTestResponseModel.findById(testResponse._id)
      .populate("yogaId", "yoga_video_title");

    const now = new Date();
    const formattedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const addRewardPoints = await rewardPoints.findOneAndUpdate({
      studentId
    }, {
      $inc: { rewardPoints: rewardPointsEarned },
      $push: {
        otherActivities: {
          activityName: "yoga",
          referenceId: yogaId,
          title: `Yoga - ${populatedYoga.yogaId.yoga_video_title}`,
          date: formattedDate,
          points: rewardPointsEarned
        }
      },
      $setOnInsert: { studentId }
    }, {
      upsert: true,
      new: true,
      runValidators: true
    });

    if (!addRewardPoints) {
      return res.status(400).json({
        message: "Error adding reward points",
        statusCode: 400
      });
    }

    await sendNotification(
      studentId,
      "Student",
      "🧘 Yoga Test Completed",
      populatedYoga.yogaId.yoga_video_title,
      `Great job! You scored ${parseFloat(results.obtainedMarks.toFixed(2))} marks and earned ${rewardPointsEarned} reward points for completing the yoga test.`
    );



    return res.status(201).json({
      statusCode: 201,
      status: "success",
      message: "Answers validated successfully",
      data: {
        ...results,
        obtainedMarks: parseFloat(results.obtainedMarks.toFixed(2)),
        isCompleted: true,
        obtainedRewardPoints: rewardPointsEarned,
        existingRewardPoints: addRewardPoints?.rewardPoints || 0,
        isMalpractice,
        isAutoSubmitted,
        totalQuestions: parsedShuffledOrder?.length || 0,

      }
    });

  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      status: "error",
      error: process.env.NODE_ENV === "development" ? error.message : null,
    });
  }
};

export const getYogaTestResponse = async (req, res) => {
  try {
    const sub = req.user.sub;
    if (!sub) {
      return res.status(401).json({
        statusCode: 401,
        message: "Unauthorized access",
        forceLogout: true,
      });
    }

    const student = await studentModel.findOne({ cognito_sub: sub });
    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        status: false,
        msg: "No student details found",
      });
    }

    const studentId = student._id;

    // Support both query parameters and request body
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const {
      timeframe = "all",
      search = "",
      startDate,
      endDate
    } = req.query;
    const now = new Date();

    const skip = (page - 1) * limit;

    // Build the query for filtering
    let matchQuery = { studentId };

    // Add timeframe filtering to the database query
    if (timeframe !== "all") {
      const timeFilter = {};

      if (timeframe === "custom" && startDate && endDate) {
        // Handle custom date range (DD-MM-YYYY format)
        const parseDate = (dateStr) => {
          const [day, month, year] = dateStr.split('-');
          return new Date(year, month - 1, day); // month is 0-indexed
        };

        try {
          const start = parseDate(startDate);
          const end = parseDate(endDate);

          // Set time to beginning and end of day
          start.setHours(0, 0, 0, 0);
          end.setHours(23, 59, 59, 999);

          timeFilter.$gte = start;
          timeFilter.$lte = end;
        } catch (error) {
          return res.status(400).json({
            statusCode: 400,
            message: "Invalid date format. Please use DD-MM-YYYY format.",
            error: error.message,
          });
        }
      } else {
        // Handle predefined timeframes
        switch (timeframe) {
          case "today":
            timeFilter.$gte = new Date(now.setHours(0, 0, 0, 0));
            break;
          case "week":
            const weekAgo = new Date();
            weekAgo.setDate(now.getDate() - 7);
            timeFilter.$gte = weekAgo;
            break;
          case "month":
            const monthAgo = new Date();
            monthAgo.setMonth(now.getMonth() - 1);
            timeFilter.$gte = monthAgo;
            break;
          case "year":
            const yearAgo = new Date();
            yearAgo.setFullYear(now.getFullYear() - 1);
            timeFilter.$gte = yearAgo;
            break;
        }
      }

      if (Object.keys(timeFilter).length > 0) {
        matchQuery.createdAt = timeFilter;
      }
    }

    // Get total count with filters
    const totalCount = await YogaTestResponseModel.countDocuments(matchQuery);

    // Build aggregation pipeline for search functionality
    const pipeline = [
      { $match: matchQuery },
      {
        $lookup: {
          from: "career_growth_yogas", // Adjust collection name as needed
          localField: "yogaId",
          foreignField: "_id",
          as: "yogaDetails"
        }
      },
      { $unwind: { path: "$yogaDetails", preserveNullAndEmptyArrays: true } },
    ];

    // Add search filter if provided
    if (search && search.trim()) {
      pipeline.push({
        $match: {
          "yogaDetails.yoga_video_title": {
            $regex: search.trim(),
            $options: "i" // case-insensitive search
          }
        }
      });
    }

    // Add sorting, skip, and limit
    pipeline.push(
      { $sort: { createdAt: -1 } },
      { $skip: skip },
      { $limit: limit },
      {
        $project: {
          _id: 1,
          studentId: 1,
          yogaId: 1,
          obtainedMarks: 1,
          totalMarks: 1,
          completedPercentage: 1,
          isCompleted: 1,
          createdAt: 1,
          updatedAt: 1,
          "yogaDetails.yoga_video_title": 1,
          "yogaDetails.thumbnail": 1,
          "yogaDetails.video_time_duration": 1,
          "yogaDetails.description": 1,
          "yogaDetails.video": 1
        }
      }
    );

    const testResponses = await YogaTestResponseModel.aggregate(pipeline);

    // Get reward points
    const rewardPoints = await RewardPoints.findOne({ studentId });
    const yogaRewards = rewardPoints?.otherActivities?.filter(
      (activity) => activity.activityName === "yoga"
    ) || [];


    // Format the data
    const formattedData = testResponses.map((test) => {
      const reward = yogaRewards.find(
        (r) => r.referenceId?.toString() === test.yogaId?.toString()
      );

      return {
        testId: test._id,
        testTakenDate: test.createdAt.toLocaleDateString("en-GB").replace(/\//g, "-"),
        videoTitle: test.yogaDetails?.yoga_video_title || "N/A",
        completedPercentage: test.completedPercentage || 0,
        obtainedMarks: test.obtainedMarks || 0, // Fixed: using obtainedMarks
        totalMarks: test.totalMarks || 5,
        obtainedRewardPoints: reward?.points || 0,
        videoDuration: test.yogaDetails?.video_time_duration || "N/A",
        thumbnail: test.yogaDetails?.thumbnail || null,
        description: test.yogaDetails?.description || "N/A",
        videoUrl: test.yogaDetails?.video || null,
        isCompleted: test.isCompleted || false,
        updatedAt: test.updatedAt, // Keep for any additional filtering if needed
      };
    });

    // If search was applied, recalculate total count for searched results
    let searchTotalCount = totalCount;
    if (search && search.trim()) {
      const countPipeline = [
        { $match: matchQuery },
        {
          $lookup: {
            from: "yoga_videos",
            localField: "yogaId",
            foreignField: "_id",
            as: "yogaDetails"
          }
        },
        { $unwind: { path: "$yogaDetails", preserveNullAndEmptyArrays: true } },
        {
          $match: {
            "yogaDetails.yoga_video_title": {
              $regex: search.trim(),
              $options: "i"
            }
          }
        },
        { $count: "total" }
      ];

      const countResult = await YogaTestResponseModel.aggregate(countPipeline);
      searchTotalCount = countResult.length > 0 ? countResult[0].total : 0;
    }

    res.status(201).json({
      statusCode: 201,
      message: "Yoga test results fetched successfully",
      data: formattedData,
      pagination: {
        totalRecords: searchTotalCount,
        currentPage: page,
        totalPages: Math.ceil(searchTotalCount / limit),
        recordsPerPage: limit,
        hasNextPage: page * limit < searchTotalCount,
        hasPreviousPage: page > 1,
      },
      filters: {
        timeframe,
        search: search || null,
        startDate: startDate || null,
        endDate: endDate || null,
      },
    });
  } catch (error) {
    console.error("Error fetching yoga test results:", error);
    res.status(500).json({
      statusCode: 500,
      message: "Failed to fetch yoga test results",
      error: error.message,
    });
  }
};


export const deleteYogaTestResponse = async (req, res) => {
  const { studentId, yogaId } = req.body

  if (!studentId || !yogaId) {
    return res.status(400).json({
      statusCode: 400,
      message: "Student and yoga id is required"
    })
  }

  try {
    const testResponse = await YogaTestResponseModel.findOneAndDelete({
      studentId, yogaId
    })

    if (!testResponse) {
      return res.status(400).json({
        statusCode: 400,
        message: "Test Response not found",
      })
    }

    // delete is completed 

    return res.status(201).json({
      statusCode: 201,
      message: "Test Response deleted successfully",
      deleted: testResponse
    })
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
      error: error.message
    })
  }
}

export const getYogaHistory = async (req, res) => {
  try {
    const sub = req.user.sub;
    if (!sub) {
      return res.status(401).json({
        statusCode: 401,
        message: "Unauthorized access",
        forceLogout: true,
      });
    }

    const student = await studentModel.findOne({ cognito_sub: sub });
    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        status: false,
        msg: "No student details found",
      });
    }

    const studentId = student._id;

    // Support both query parameters and request body
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const {
      timeframe = "all",
      search = "",
      startDate,
      endDate
    } = req.query;
    const now = new Date();

    const skip = (page - 1) * limit;

    // Build the query for filtering
    let matchQuery = { studentId };

    // Add timeframe filtering to the database query
    if (timeframe !== "all") {
      const timeFilter = {};

      if (timeframe === "custom" && startDate && endDate) {
        // Handle custom date range (DD-MM-YYYY format)
        const parseDate = (dateStr) => {
          const [day, month, year] = dateStr.split('-');
          return new Date(year, month - 1, day); // month is 0-indexed
        };

        try {
          const start = parseDate(startDate);
          const end = parseDate(endDate);

          // Set time to beginning and end of day
          start.setHours(0, 0, 0, 0);
          end.setHours(23, 59, 59, 999);

          timeFilter.$gte = start;
          timeFilter.$lte = end;
        } catch (error) {
          return res.status(400).json({
            statusCode: 400,
            message: "Invalid date format. Please use DD-MM-YYYY format.",
            error: error.message,
          });
        }
      } else {
        // Handle predefined timeframes
        switch (timeframe) {
          case "today":
            timeFilter.$gte = new Date(now.setHours(0, 0, 0, 0));
            break;
          case "week":
            const weekAgo = new Date();
            weekAgo.setDate(now.getDate() - 7);
            timeFilter.$gte = weekAgo;
            break;
          case "month":
            const monthAgo = new Date();
            monthAgo.setMonth(now.getMonth() - 1);
            timeFilter.$gte = monthAgo;
            break;
          case "year":
            const yearAgo = new Date();
            yearAgo.setFullYear(now.getFullYear() - 1);
            timeFilter.$gte = yearAgo;
            break;
        }
      }

      if (Object.keys(timeFilter).length > 0) {
        matchQuery.createdAt = timeFilter;
      }
    }

    // Get total count with filters
    const totalCount = await YogaTestResponseModel.countDocuments(matchQuery);

    // Build aggregation pipeline for search functionality
    const pipeline = [
      { $match: matchQuery },
      {
        $lookup: {
          from: "career_growth_yogas", // Adjust collection name as needed
          localField: "yogaId",
          foreignField: "_id",
          as: "yogaDetails"
        }
      },
      { $unwind: { path: "$yogaDetails", preserveNullAndEmptyArrays: true } },
    ];

    // Add search filter if provided
    if (search && search.trim()) {
      pipeline.push({
        $match: {
          "yogaDetails.yoga_video_title": {
            $regex: search.trim(),
            $options: "i" // case-insensitive search
          }
        }
      });
    }

    // Add sorting, skip, and limit
    pipeline.push(
      { $sort: { createdAt: -1 } },
      { $skip: skip },
      { $limit: limit },
      {
        $project: {
          _id: 1,
          studentId: 1,
          yogaId: 1,
          obtainedMarks: 1,
          totalMarks: 1,
          completedPercentage: 1,
          isCompleted: 1,
          createdAt: 1,
          updatedAt: 1,
          "yogaDetails.yoga_video_title": 1,
          "yogaDetails.thumbnail": 1,
          "yogaDetails.video_time_duration": 1,
          "yogaDetails.description": 1,
          "yogaDetails.video": 1
        }
      }
    );

    const testResponses = await YogaTestResponseModel.aggregate(pipeline);

    // Get reward points
    const rewardPoints = await RewardPoints.findOne({ studentId });
    const yogaRewards = rewardPoints?.otherActivities?.filter(
      (activity) => activity.activityName === "yoga"
    ) || [];


    // Format the data
    const formattedData = testResponses.map((test) => {
      const reward = yogaRewards.find(
        (r) => r.referenceId?.toString() === test.yogaId?.toString()
      );

      return {
        testId: test._id,
        testTakenDate: test.createdAt.toLocaleDateString("en-GB").replace(/\//g, "-"),
        videoTitle: test.yogaDetails?.yoga_video_title || "N/A",
        completedPercentage: test.completedPercentage || 0,
        obtainedMarks: test.obtainedMarks || 0, // Fixed: using obtainedMarks
        totalMarks: test.totalMarks || 5,
        obtainedRewardPoints: reward?.points || 0,
        videoDuration: test.yogaDetails?.video_time_duration || "N/A",
        thumbnail: test.yogaDetails?.thumbnail || null,
        description: test.yogaDetails?.description || "N/A",
        videoUrl: test.yogaDetails?.video || null,
        isCompleted: test.isCompleted || false,
        updatedAt: test.updatedAt, // Keep for any additional filtering if needed
      };
    });

    // If search was applied, recalculate total count for searched results
    let searchTotalCount = totalCount;
    if (search && search.trim()) {
      const countPipeline = [
        { $match: matchQuery },
        {
          $lookup: {
            from: "yoga_videos",
            localField: "yogaId",
            foreignField: "_id",
            as: "yogaDetails"
          }
        },
        { $unwind: { path: "$yogaDetails", preserveNullAndEmptyArrays: true } },
        {
          $match: {
            "yogaDetails.yoga_video_title": {
              $regex: search.trim(),
              $options: "i"
            }
          }
        },
        { $count: "total" }
      ];

      const countResult = await YogaTestResponseModel.aggregate(countPipeline);
      searchTotalCount = countResult.length > 0 ? countResult[0].total : 0;
    }

    res.status(201).json({
      statusCode: 201,
      message: "Yoga test results fetched successfully",
      data: formattedData,
      pagination: {
        totalRecords: searchTotalCount,
        currentPage: page,
        totalPages: Math.ceil(searchTotalCount / limit),
        recordsPerPage: limit,
        hasNextPage: page * limit < searchTotalCount,
        hasPreviousPage: page > 1,
      },
      filters: {
        timeframe,
        search: search || null,
        startDate: startDate || null,
        endDate: endDate || null,
      },
    });
  } catch (error) {
    console.error("Error fetching yoga test results:", error);
    res.status(500).json({
      statusCode: 500,
      message: "Failed to fetch yoga test results",
      error: error.message,
    });
  }
};

export const getAllTestResultDetails = async (req, res) => {
  try {
    const page = parseInt(req.body.page) || 1;
    const limit = parseInt(req.body.limit) || 5;
    const skip = (page - 1) * limit;
    const search = req.body.search || "";

    // ✅ First get all records (for simplicity)
    let testResponses = await YogaTestResponseModel.find()
      .populate({
        path: "studentId",
        select: "student_id skillorea_rollno student_first_name student_last_name student_email student_grade_id student_grade_name student_board_id student_board_name student_mobile_number",
      })
      .populate({
        path: "yogaId",
        select: "yoga_video_title thumbnail video_time_duration description video",
      })
      .sort({ createdAt: -1 });

    // ✅ Apply search filter if search term exists
    if (search) {
      testResponses = testResponses.filter(test => {
        const student = test.studentId;
        const yoga = test.yogaId;

        return (
          // Search in student fields
          (student?.student_first_name?.toLowerCase().includes(search.toLowerCase())) ||
          (student?.student_last_name?.toLowerCase().includes(search.toLowerCase())) ||
          (student?.skillorea_rollno?.toLowerCase().includes(search.toLowerCase())) ||
          (student?.student_mobile_number?.includes(search)) ||
          (student?.student_grade_name?.toLowerCase().includes(search.toLowerCase())) ||
          (student?.student_board_name?.toLowerCase().includes(search.toLowerCase())) ||

          // Search in yoga video fields
          (yoga?.yoga_video_title?.toLowerCase().includes(search.toLowerCase())) ||
          (yoga?.description?.toLowerCase().includes(search.toLowerCase()))
        );
      });
    }

    // ✅ Apply pagination after filtering
    const totalCount = testResponses.length;
    const paginatedResponses = testResponses.slice(skip, skip + limit);

    // ✅ Format data (same as before)
    const formattedData = [];

    for (const test of paginatedResponses) {
      // ... (same formatting logic as before)
      const rewardPoints = await RewardPoints.findOne({
        studentId: test.studentId?._id,
      });

      const yogaRewards = rewardPoints?.otherActivities?.filter(
        (activity) => activity.activityName === "yoga"
      ) || [];

      const reward = yogaRewards.find(
        (r) => r.referenceId?.toString() === test.yogaId?._id?.toString()
      );

      formattedData.push({
        yogaTestId: test._id,
        testTakenDate: test.createdAt.toLocaleDateString("en-GB"),
        obtainedMarks: test?.obtainedMarks || 0,
        totalMarks: test?.totalMarks || 0,
        completedPercentage: test?.completedPercentage || 0,
        isCompleted: test?.isCompleted || false,
        yogaReward: reward?.points || 0,

        yoga_video_data: {
          yogaVideoId: test.yogaId?._id || null,
          videoTitle: test.yogaId?.yoga_video_title || "N/A",
          thumbnail: test.yogaId?.thumbnail || "",
          description: test.yogaId?.description || "",
          videoDuration: test.yogaId?.video_time_duration || "N/A",
          video: test.yogaId?.video || "",
        },

        student_data: {
          student_id: test.studentId?._id,
          skillorea_rollno: test.studentId?.skillorea_rollno || "N/A",
          student_first_name: test.studentId?.student_first_name || "",
          student_last_name: test.studentId?.student_last_name || "",
          student_grade_id: test.studentId?.student_grade_id || "",
          student_grade_name: test.studentId?.student_grade_name || "",
          student_board_id: test.studentId?.student_board_id || "",
          student_board_name: test.studentId?.student_board_name || "",
          student_mobile_number: test.studentId?.student_mobile_number || "",
        },
      });
    }

    res.status(201).json({
      statusCode: 201,
      status: true,
      msg: "Yoga test results fetched successfully",
      data: formattedData,
      pagination: {
        totalRecords: totalCount,
        currentPage: page,
        totalPages: Math.ceil(totalCount / limit),
        recordsPerPage: limit,
        hasNextPage: page * limit < totalCount,
        hasPreviousPage: page > 1,
        ...(search && { searchQuery: search })
      },
    });
  } catch (error) {
    console.error("Error fetching yoga test results:", error);
    res.status(500).json({
      statusCode: 500,
      status: false,
      msg: "Failed to fetch yoga test results",
      error: error.message,
    });
  }
};


export const delete_Yoga_Test_result_details = async (req, res) => {
  try {
    const { yoga_delete_id } = req.body;

    if (!yoga_delete_id) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Yoga Video ID (yoga_delete_id) is required",
      });
    }

    const yoga_video = await YogaTestResponseModel.findOneAndDelete(yoga_delete_id);

    if (!yoga_video) {
      return res.status(400).json({
        statusCode: 400,
        message: "Test Response not found",
      })
    }


    return res.status(201).json({
      statusCode: 201,
      message: "Test Response deleted successfully",
      deleted: yoga_video
    })
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
      error: error.message
    })
  }
};


export const getAllTestResultDetailsCount = async (req, res) => {
  try {
    const now = new Date();

    // Today range
    const startOfToday = new Date(now.setHours(0, 0, 0, 0));
    const endOfToday = new Date(now.setHours(23, 59, 59, 999));

    // Current year range
    const startOfYear = new Date(new Date().getFullYear(), 0, 1);
    const endOfYear = new Date(new Date().getFullYear(), 11, 31, 23, 59, 59);

    // Current month range
    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const endOfMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0, 23, 59, 59);

    // This week (Sunday → Saturday)
    const startOfThisWeek = new Date();
    startOfThisWeek.setDate(startOfThisWeek.getDate() - startOfThisWeek.getDay());
    startOfThisWeek.setHours(0, 0, 0, 0);

    const endOfThisWeek = new Date(startOfThisWeek);
    endOfThisWeek.setDate(startOfThisWeek.getDate() + 6);
    endOfThisWeek.setHours(23, 59, 59, 999);

    // Last week (Sunday → Saturday)
    const startOfLastWeek = new Date(startOfThisWeek);
    startOfLastWeek.setDate(startOfLastWeek.getDate() - 7);

    const endOfLastWeek = new Date(startOfLastWeek);
    endOfLastWeek.setDate(startOfLastWeek.getDate() + 6);
    endOfLastWeek.setHours(23, 59, 59, 999);

    

    const totalCount = await YogaTestResponseModel.countDocuments();

    // Today
    const todayCount = await YogaTestResponseModel.countDocuments({
      createdAt: { $gte: startOfToday, $lte: endOfToday }
    });

    // Current year
    const currentYearCount = await YogaTestResponseModel.countDocuments({
      createdAt: { $gte: startOfYear, $lte: endOfYear }
    });

    // Current month
    const currentMonthCount = await YogaTestResponseModel.countDocuments({
      createdAt: { $gte: startOfMonth, $lte: endOfMonth }
    });

    // Current month completed tests
    const currentMonthCompletedCount = await YogaTestResponseModel.countDocuments({
      createdAt: { $gte: startOfMonth, $lte: endOfMonth },
      complete_status: true
    });

    // This week
    const thisWeekCount = await YogaTestResponseModel.countDocuments({
      createdAt: { $gte: startOfThisWeek, $lte: endOfThisWeek }
    });

    // Last week
    const lastWeekCount = await YogaTestResponseModel.countDocuments({
      createdAt: { $gte: startOfLastWeek, $lte: endOfLastWeek }
    });

    // % difference
    let weekPercentage = 0;
    if (lastWeekCount > 0) {
      weekPercentage = ((thisWeekCount - lastWeekCount) / lastWeekCount) * 100;
    } else if (thisWeekCount > 0) {
      weekPercentage = 100;
    }

    // Response
    return res.status(200).json({
      status: "success",
      statusCode: 200,
      message: "Yoga test stats retrieved successfully",
      data: {
        totalCount,
        todayCount,
        currentYearCount,
        currentMonthCount,
        currentMonthCompletedCount,
        thisWeekCount,
        lastWeekCount,
        weekPercentage: Number(weekPercentage.toFixed(2)),
      },
    });
  } catch (error) {
    console.error("Error in getAllTestResultDetailsCount:", error);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error",
      error: error.message,
    });
  }
};

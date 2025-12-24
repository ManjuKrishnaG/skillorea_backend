import skillDevelopmentQuestionCollection from "../../../../models/super_admin_models/careerGrowth/skillDevelopment/skillDevelopment_test_model.js";
import winkNLP from "wink-nlp";
import model from "wink-eng-lite-web-model";
import SkillDevelopmentTestResponse from "../../../../models/super_admin_models/careerGrowth/skillDevelopment/skillDevelopment_test_responseModel.js";
import { FieldAlreadyExistsError } from "pdf-lib";
import rewardPoints from "../../../../models/Test_Model/rewardPoints.js";
import sendNotification from "../../../../config/notification.js"
import moment from "moment-timezone";

const nlp = winkNLP(model);
const its = nlp.its;

export const skillDevelopmentCreateQuestion = async (req, res) => {
  const {
    skillId, question
  } = req.body;

  if (!skillId || !question) {
    return res.status(400).json({
      statusCode: 400,
      message: "skillId are required"
    });
  }
  const imageUrls = []
  try {
    let questionCollection = await skillDevelopmentQuestionCollection.findOne({
      skillId: skillId,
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
      questionCollection = new skillDevelopmentQuestionCollection({
        skillId: skillId,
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
    ...markGroups[1].slice(0, 10),
    ...markGroups[2].slice(0, 8),
    ...markGroups[5].slice(0, 5)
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
export const skillDevelopmentGetQuestion = async (req, res) => {
  try {
    const { skillId } = req.body;

    if (!skillId) {
      return res.status(400).json({
        statusCode: 400,
        message: "skillId are required",
      });
    }

    const questionCollection = await skillDevelopmentQuestionCollection.findOne({
      skillId: skillId,
    })
      .populate("skillId", "topic_title duration skill_type");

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
    }));

    questionData = shuffleQuestionsByMark(questionData);
    const shuffledQuestionIds = questionData.map((q) => q._id);

    const totalQuestions = questionData.length;
    const markCount = {
      "1-mark": questionData.filter((q) => q.mark === 1).length,
      "2-mark": questionData.filter((q) => q.mark === 2).length,
      "5-mark": questionData.filter((q) => q.mark === 5).length,
    };
    const totalMarks = questionData.reduce((sum, q) => sum + q.mark, 0);

    const testDurationFormatted = "30:00";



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
        skill_name: questionCollection.skillId.topic_title,
        skill_type: questionCollection.skillId.skill_type,
        skill_duration: questionCollection.skillId.duration,
        totalQuestions,
        markCount,
        totalMarks,
        testDurationFormatted,
        testDuration: "30:00",
      },
    });

  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: error.message,
    });
  }
};

export const checkValidTestSkillDevelopment = async ( req, res ) => {
  try {
  const {
      skillId
    } = req.body;
    if(!skillId) return res.status(400).json({
      statusCode : 400,
      isValid : false,
      message : " No SKillId found "
    })
    
    const questions = await skillDevelopmentQuestionCollection.findOne({
      skillId : skillId
    })
  
    if(!questions){
      return res.status(400).json({
        statusCode : 400,
        isValid : false,
        message : "No questionCOllection Found"
      })
    }

    return res.status(200).json({
      statusCode : 201,
      isValid : true,
      message : "Question Collection and valid test"
    })


  } catch (error) {
    return res.status(500).json({
      statusCode : 500,
      message : error?.message || "Internal server Error"
    })
  }
}

export const skillDevelopmentTestDetail = async (req, res) => {
  try {
    const {
      skillId
    } = req.body;
    if (!skillId) return res.status(400).json({
      statusCode: 400,
      isValid: false,
      message: " No SKillId found "
    })

    let testDetails = {}

    const questions = await skillDevelopmentQuestionCollection.findOne({
      skillId: skillId
    })

    if (!questions) {
     testDetails.startDate = moment().tz("Asia/Kolkata").format("MMM DD, YYYY");
         testDetails.time = moment().tz("Asia/Kolkata").format("hh.mm A");
      // testDetails.attempts = 0;
      testDetails.numberOfQuestions = 15
      testDetails.duration = "00:30"
      return res.status(400).json({
        statusCode: 400,
        isValid: false,
        message: "No questionCOllection Found",
        data : testDetails
      })
    }


  testDetails.startDate = moment().tz("Asia/Kolkata").format("MMM DD, YYYY");
      testDetails.time = moment().tz("Asia/Kolkata").format("hh.mm A");
    // testDetails.attempts = 0;
    testDetails.numberOfQuestions = 15
    testDetails.duration = "00:30"

    return res.status(200).json({
      statusCode: 201,
      isValid: true,
      message: "Question Collection and valid test",
      data : testDetails
    })



  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: error?.message || "Internal server Error"
    })
  }
}


export const skillDevelopmentTestValidation = async (req, res) => {
  try {
    const {
      skillId, shuffledOrder, studentId, isAutoSubmitted = false, isMalpractice = false
    } = req.body;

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
    if (!skillId) {
      return res.status(400).json({ statusCode: 400, status: "error", message: "skill Id is required" });
    }
    if (!studentId) {
      return res.status(400).json({ statusCode: 400, status: "error", message: "Student Id is required" });
    }

    const existingRecord = await SkillDevelopmentTestResponse.findOne({
      skillId: skillId,
      studentId: studentId,
      isCompleted: true
    })

    if (existingRecord) {
      return res.status(201).json({ statusCode: 201, status: "success", message: "Test already completed" });
    }
    const normalizeText = text => text?.trim().toLowerCase() || "";

   
    const evaluateAnswer = (userAnswer, correctAnswer, keywords = [], totalMarks) => {
      if (!userAnswer) return { score: 0, isCorrect: false };

      const normalizedUser = normalizeText(userAnswer);
      const normalizedCorrect = normalizeText(correctAnswer);

      // Exact match check
      if (normalizedUser === normalizedCorrect) {
        return { score: totalMarks, isCorrect: true };
      }

      // String similarity score
      const similarityScore = stringSimilarity.compareTwoStrings(
        normalizedUser,
        normalizedCorrect
      ) * totalMarks;

      // WinkNLP score
      const userDoc = nlp.readDoc(userAnswer);
      const userTokens = new Set(userDoc.tokens().out(its.value).map(normalizeText));

      const matchedKeywords = keywords.filter(keyword => {
        const keywordTokens = nlp.readDoc(keyword)
          .tokens()
          .out(its.value)
          .map(normalizeText);
        return keywordTokens.every(token => userTokens.has(token));
      }).length;

      const nlpScore = keywords.length ?
        (matchedKeywords / keywords.length) * totalMarks :
        0;

      // Take maximum score
      const finalScore = Math.max(similarityScore, nlpScore);
      const score = parseFloat(Math.min(finalScore, totalMarks).toFixed(2));

      return {
        score,
        isCorrect: score >= (0.8 * totalMarks)
      };
    };

    // Initialize results object
    const results = {
      correctCount: 0,
      obtainedMarks: 0,
      totalMarks: 0,
      validatedAnswers: []
    };


    // Parse shuffledOrder if it's a string
    const parsedShuffledOrder = typeof shuffledOrder === 'string'
      ? JSON.parse(shuffledOrder)
      : shuffledOrder;

    if (!parsedShuffledOrder || !Array.isArray(parsedShuffledOrder)) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Missing or invalid shuffled order"
      });
    }

    const orderedAnswers = parsedShuffledOrder.map((id) =>
      userAnswers.find((ans) => String(ans.questionId) === String(id)) || null
    );
    const [test] = await Promise.all([
      skillDevelopmentQuestionCollection.findOne({ skillId: skillId })
    ])
    // Track which questions have been processed
    const processedQuestions = new Set();

    const existingRewardPoints = await rewardPoints.findOne({
      studentId
    })

    // First, process all user answers
    orderedAnswers.forEach((userResponse, index) => {
      if (!userResponse) return; // Skip null entries

      const questionId = String(userResponse.questionId);

      // Find the matching question in test.questions
      const questionObj = test.questions.find(q => String(q._id) === questionId);

      if (!questionObj) return; // Skip if question not found

      processedQuestions.add(questionId);


      let result = { isCorrect: false, score: 0 };
      const questionIndex = test.questions.findIndex(q => String(q._id) === questionId);

      if (["Short Answer", "Long Answer", "Fill in the Blanks"].includes(questionObj.questionType)) {
        result = evaluateAnswer(
          userResponse.answer,
          questionObj.correctAnswer,
          questionObj.answerKeyword,
          questionObj.mark
        );
      } else if (questionObj.questionType === "MCQ" || questionObj.questionType === "True/False") {
        const userIndex = Number(userResponse.selectedOptionIndex);
        const correctIndex = Number(questionObj.correctOptionIndex);
        const isCorrect = userIndex === correctIndex;
        result = {
          isCorrect,
          score: isCorrect ? questionObj.mark : 0
        };
      }
      results.validatedAnswers.push({
        questionId: questionObj._id,
        question: questionObj.question,
        userAnswer: userResponse.answer || "No answer provided",
        correctAnswer: questionObj.correctAnswer || questionObj.options?.[questionObj.correctOptionIndex],
        isCorrect: result.isCorrect,
        obtainedMarks: Math.round(result.score),
        totalMark: questionObj.mark,
        questionType: questionObj.questionType,
        options: questionObj.options ? [...questionObj.options] : [],
        selectedOptionIndex: userResponse.selectedOptionIndex !== undefined ? Number(userResponse.selectedOptionIndex) : null,
        correctIndex: questionObj.correctOptionIndex,
        questionIndex: questionIndex,
        totalQuestions : orderedAnswers?.length,
        existingRewardPoints : existingRewardPoints?.rewardPoints || 0,
        isMalpractice : isMalpractice,
        isAutoSubmitted : isAutoSubmitted
      });

      if (result.isCorrect) results.correctCount++;
      results.obtainedMarks += Math.round(result.score);
      results.totalMarks += questionObj.mark;
    });

    // Process unanswered questions
    parsedShuffledOrder.forEach((questionId, index) => {
      if (!processedQuestions.has(String(questionId))) {
        const questionObj = test.questions.find((q) => String(q._id) === String(questionId));
        if (!questionObj) return;
        results.validatedAnswers.push({
          questionId: questionObj._id,
          question: questionObj.question,
          userAnswer: "No answer provided",
          correctAnswer: questionObj.correctAnswer || questionObj.options?.[questionObj.correctOptionIndex],
          isCorrect: false,
          obtainedMarks: 0,
          totalMark: questionObj.mark,
          questionType: questionObj.questionType,
          options: questionObj.options ? [...questionObj.options] : [],
          selectedOptionIndex: null,
          correctIndex: questionObj.correctOptionIndex,
          questionIndex: index, // Maintain shuffled order
          totalQuestions : orderedAnswers?.length,
        existingRewardPoints : existingRewardPoints?.rewardPoints || 0,
        isMalpractice : isMalpractice,
        isAutoSubmitted : isAutoSubmitted
        });

        results.totalMarks += questionObj.mark;
      }
    });

    // Sort the answers to match the shuffled order
    results.validatedAnswers.sort((a, b) => {
      const aIndex = parsedShuffledOrder.findIndex(id => String(id) === String(a.questionId));
      const bIndex = parsedShuffledOrder.findIndex(id => String(id) === String(b.questionId));
      return aIndex - bIndex;
    });

    // Record Test Performance
    const passMark = results.totalMarks * 0.75
    if (results.obtainedMarks >= passMark) {
      const testResponse = new SkillDevelopmentTestResponse({
        studentId: studentId,
        skillId: skillId,
        isCompleted: true,
        obtainedMarks: results.obtainedMarks,
        totalMarks: results.totalMarks,
        testResponse: results.validatedAnswers,
      })
      await testResponse.save()

      const populatedSkill = await SkillDevelopmentTestResponse.findById(testResponse._id).populate("skillId", "topic_title skill_type")

      // add bonus 25 reward points
      const now = new Date();
      const formattedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

      const addRewardPoints = await rewardPoints.findOneAndUpdate({
        studentId: studentId
      }, {
        $inc: {
          rewardPoints: 1000
        },
        $push: {
          otherActivities: {
            activityName: "Skill Development",
            referenceId: skillId,
            title: `Skill development -${populatedSkill.skillId.skill_type} -- ${populatedSkill.skillId.topic_title}`,
            date: formattedDate,
            points: 1000,
          }
        },
        $setOnInsert: {
          studentId: studentId
        }
      }, {
        upsert: true,
        new: true,
        runValidators: true
      }
      )

      if (!addRewardPoints) {
        return res.status(400).json({
          message: "Error adding reward points",
          statusCode: 400,
        });
      }

      await sendNotification(
        studentId,
        "Student",
        "🎉 Skill Development Test Completed",
        populatedSkill.skillId.topic_title,
        `Congratulations! You scored ${parseFloat(results.obtainedMarks.toFixed(2))} marks and earned 1000 reward points for completing the ${populatedSkill.skillId.skill_type} skill test.`
      );



      return res.status(200).json({
        statusCode: 201,
        status: "success",
        message: "Answers validated successfully",
        data: {
          ...results,
          obtainedMarks: parseFloat(results.obtainedMarks.toFixed(2)),
          isCompleted: true,
          obtainedRewardPoints: 1000,
          existingRewardPoints : addRewardPoints?.rewardPoints || 0,
          isMalpractice,
          isAutoSubmitted
        }

      })
    }



    return res.status(200).json({
      statusCode: 201,
      status: "success",
      message: "Answers validated successfully",
      data: {
        ...results,
        obtainedMarks: parseFloat(results.obtainedMarks.toFixed(2)),
        isCompleted: false,
        obtainedRewardPoints : 0,
        isMalpractice,
        isAutoSubmitted,
        existingRewardPoints : existingRewardPoints?.rewardPoints || 0
      }

    })

  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      status: "error",
      message: error.message,
    })
  }
}


export const getTestResponse = async (req, res) => {
  try {
    const { skillId, studentId } = req.body;

    if (!skillId || !studentId) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "skillId and studentId are required"
      })
    }

    const testResponse = await SkillDevelopmentTestResponse.findOne({ studentId, skillId })
    if (!testResponse) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Skill response not found"
      })
    }
    if (testResponse.isCompleted === false) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Complete Test to get the Certificate"
      })
    } else if (testResponse.isCompleted === true) {
      return res.status(200).json({
        statusCode: 201,
        status: "success",
        message: "Test Completed",
        data: testResponse
      })
    }

  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      status: "error",
      message: error.message
    })
  }


}


export const skillDevelopmentViewCertificate = async (req, res) => {
  try {
    const { studentId, skillId } = req.body

    if (!studentId || !skillId) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "studentId and skillId are required"
      })
    }

    const testResponse = await SkillDevelopmentTestResponse.findOne({ studentId, skillId })
      .populate("studentId", "student_name")
      .populate("skillId", "topic_title duration")

    if (!testResponse) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Test not found"
      })
    }
    await sendNotification(
        studentId,
        "Student",
        "🎉 New Reward",
        `🎉 Hello! You are getting your Certficate On Skilldevelopment`
      );
    return res.status(200).json({
      statusCode: 201,
      status: "success",
      message: "Test Completed",
      data: testResponse,
      student_name: testResponse.studentId.student_name,
      topic_title: testResponse.skillId.topic_title,
      duration: testResponse.skillId.duration
    })

  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      status: "error",
      message: error.message
    })
  }
}
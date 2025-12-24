import axios from "axios";
import student_Grade_Model from "../../models/student_models/student_Grade_Model.js";
import StudentBoard from "../../models/student_models/StudentBoard.js";
import studentModel from "../../models/student_models/studentModel.js";
import subject_model from "../../models/subject_model.js";
import SubjectChapter from "../../models/syllabusuploadmodel.js";
import QuestionCollection from "../../models/Test_Model/Test_Model.js";
import RewardPoints from "../../models/Test_Model/rewardPoints.js";
import StudentTestResponse from "../../models/Test_Model/StudentTestResponse.js";
import moment from "moment-timezone";
import Attempts from "../../models/Test_Model/attemptsModel.js";
import TestPerformance from "../../models/Test_Model/StudentTestResult.js";
import PendingTestValidationModel from "../../models/Test_Model/pendingTestModel.js";
import RevisionAttempt from "../../models/Test_Model/revisionAttemptModel.js";
import FormData from "form-data";
import { v4 as uuidv4 } from 'uuid';
import {
  S3Client,
  PutObjectCommand
} from "@aws-sdk/client-s3";
import path from "path"
import sharp from "sharp";
// import sendNotification from "../../../../config/notification.js"
import sendNotification from "../../config/notification.js"


const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const AI_SERVICE_CONFIG = {
  baseURL: process.env.AI_SERVICE_URL,
  timeout: parseInt(process.env.AI_SERVICE_TIMEOUT) || 30000,
  retries: parseInt(process.env.AI_SERVICE_RETRIES) || 2,
};

const aiServiceClient = axios.create({
  baseURL: AI_SERVICE_CONFIG.baseURL,
  timeout: AI_SERVICE_CONFIG.timeout,
  headers: {
    "Content-Type": "application/json",
  },
});

// Helper for upload to s3 - user answers

const uploadImageToS3 = async (imageBuffer, originalName, questionId, studentId, mimetype = 'image/jpeg') => {
  try {
    // Generate unique filename
    const extension = originalName ? path.extname(originalName) : '.jpg';
    const uniqueFilename = `${uuidv4()}${extension}`;
    const fileName = `student-answers/${studentId}/${questionId}/${uniqueFilename}`;

    // Optional: Optimize image using Sharp
    let processedBuffer = imageBuffer;
    if (process.env.OPTIMIZE_IMAGES === 'true') {
      processedBuffer = await sharp(imageBuffer)
        .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 80 })
        .toBuffer();
    }

    const params = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: fileName,
      Body: processedBuffer,
      ContentType: mimetype,
    };

    const command = new PutObjectCommand(params);
    await s3.send(command);
    
    // Return the S3 URL
    return `${uniqueFilename}`;
  } catch (error) {
    console.error('Error uploading image to S3:', error);
    throw new Error("Error uploading file to S3: " + error.message);
  }
};



// image processing helper
const processUserAnswerImages = async (userAnswers, studentId) => {
  const imageUploadPromises = [];
  const userAnswerImageUrls = new Map();

  for (const [questionId, userAnswer] of userAnswers) {
    if (userAnswer && userAnswer.image) {
      const images = Array.isArray(userAnswer.image) ? userAnswer.image : [userAnswer.image];
      const imageUrls = [];

      for (let i = 0; i < images.length; i++) {
        const image = images[i];
        let imageBuffer = null;
        let originalName = null;
        let mimetype = 'image/jpeg';

        try {
          // Handle different image formats
          if (image.buffer) {
            // Multer file object
            imageBuffer = image.buffer;
            originalName = image.originalname || `image-${i}.jpg`;
            mimetype = image.mimetype || 'image/jpeg';
          } else if (typeof image === 'string' && image.startsWith('data:image')) {
            // Base64 encoded image
            const base64Data = image.split(';base64,').pop();
            imageBuffer = Buffer.from(base64Data, 'base64');
            const contentType = image.split(';')[0].split(':')[1];
            originalName = `image-${i}.${contentType.split('/')[1] || 'jpg'}`;
            mimetype = contentType;
          } else if (Buffer.isBuffer(image)) {
            // Already a Buffer
            imageBuffer = image;
            originalName = `image-${i}.jpg`;
            mimetype = 'image/jpeg';
          } else if (typeof image === 'string' && fs.existsSync(image)) {
            // File path
            imageBuffer = fs.readFileSync(image);
            originalName = path.basename(image);
            const extension = path.extname(image).toLowerCase();
            mimetype = extension === '.png' ? 'image/png' : 
                      extension === '.gif' ? 'image/gif' : 
                      extension === '.webp' ? 'image/webp' : 'image/jpeg';
          }

          if (imageBuffer) {
            const uploadPromise = uploadImageToS3(imageBuffer, originalName, questionId, studentId, mimetype)
              .then(url => ({ questionId, url, index: i }))
              .catch(error => {
                console.error(`Failed to upload image for question ${questionId}:`, error);
                return null;
              });
            
            imageUploadPromises.push(uploadPromise);
          }
        } catch (error) {
          console.error(`Error processing image for question ${questionId}:`, error);
        }
      }
    }
  }

  // Wait for all uploads to complete
  const uploadResults = await Promise.all(imageUploadPromises);
  
  // Organize URLs by question ID
  uploadResults.forEach(result => {
    if (result) {
      if (!userAnswerImageUrls.has(result.questionId)) {
        userAnswerImageUrls.set(result.questionId, []);
      }
      userAnswerImageUrls.get(result.questionId).push(result.url);
    }
  });

  return userAnswerImageUrls;
};


export const ai_validate_answers = async (req, res) => {
  let {
    studentResults,
   
  } = req.body;
  
  // Parse student answers
  let inputObj;

  try {
    inputObj = typeof studentResults === "string" ? JSON.parse(studentResults) : studentResults;
  } catch (error) {
    return res.status(400).json({
      statusCode: 400,
      status: "error",
      message: "Invalid user answers format",
    });
  }

   const { testId,
    boardId,
    gradeId,
    subjectId,
    chapterId,
    totalTimeTaken,
    timeRemaining,
    submissionTime,
    shuffledOrder,
    studentAnswers,
    isAutoSubmitted = false,
    isMalpractice = false,
    isRevision } = inputObj

    if(!testId && !boardId && !gradeId && !subjectId && !chapterId && !studentAnswers && !shuffledOrder ) return res.status(400).json({
      statusCode : 400,
      message : "Missing required parameters"
    })

    let userAnswers = studentAnswers
    let order = shuffledOrder;

  if (typeof isRevision === "string") {
    if (isRevision.toLowerCase() === "true") {
      isRevision = true;
    } else if (isRevision.toLowerCase() === "false") {
      isRevision = false;
    } else {
      return res.status(400).json({
        statusCode: 400,
        error: "isRevision must be either 'true' or 'false'.",
      });
    }
  }
  // Validate isRevision is boolean
  if (typeof isRevision !== 'boolean') {
    return res.status(400).json({
      statusCode: 400,
      error: "isRevision must be a boolean value.",
    });
  }

  if (typeof shuffledOrder === 'string') {
    try {
      order = JSON.parse(shuffledOrder);
    } catch (e) {
      console.error("Invalid JSON string for shuffledOrder:", shuffledOrder);
      order = [];
    }
  }

  let files = req.files || [];





  const imageMap = {};

for (let file of files) {
  let questionId;
  let imageIndex = 0;
  
  if (file.fieldname.includes("_")) {
    const parts = file.fieldname.split("_");
    
    // Expected format: image_questionId_index
    if (parts.length === 3 && parts[0] === 'image') {
      questionId = parts[1];
      imageIndex = parseInt(parts[2]);
      
      if (isNaN(imageIndex)) {
        console.warn(`Invalid image index in fieldname: ${file.fieldname}`);
        imageIndex = 0;
      }
    } else {
      // Fallback for legacy format: image_questionId
      console.warn(`Legacy format detected: ${file.fieldname}. Consider using image_questionId_index format.`);
      questionId = parts[1];
      imageIndex = 0;
    }
  } else {
    console.warn(`Unexpected fieldname format: ${file.fieldname}`);
    continue;
  }
  
  if (questionId) {
    // Initialize array if not exists
    if (!imageMap[questionId]) {
      imageMap[questionId] = [];
    }
    
    // Add image to the array at the specified index
    imageMap[questionId][imageIndex] = file;
  } else {
    console.warn(`Could not extract questionId from fieldname: ${file.fieldname}`);
  }
}

// Clean up the imageMap to remove empty slots and convert single images to single file
Object.keys(imageMap).forEach(questionId => {
  const images = imageMap[questionId].filter(img => img !== undefined);
  
  if (images.length === 1) {
    // Single image - keep as single file for backward compatibility
    imageMap[questionId] = images[0];
  } else if (images.length > 1) {
    // Multiple images - keep as array
    imageMap[questionId] = images;
  } else {
    delete imageMap[questionId];
  }
});

// Updated answer mapping
const answersWithImages = userAnswers.map(ans => {
  const mappedImages = imageMap[ans.questionId];
  
  return {
    ...ans,
    image: mappedImages || null, // Can be single file or array of files
    imageCount: Array.isArray(mappedImages) ? mappedImages.length : (mappedImages ? 1 : 0)
  };
});


  const parseTimeString = (timeStr) => {
    const [minStr, secStr] = timeStr.split(":");
    const minutes = parseInt(minStr, 10);
    const seconds = parseInt(secStr, 10);
    return minutes * 60 + seconds;
  };

  const totalSecondsTaken = totalTimeTaken ? parseTimeString(totalTimeTaken) : 3600;
  const totalSecondsRemaining = timeRemaining ? parseTimeString(timeRemaining) : 0;
  try {
    // Get student
    const sub = req.user.sub;
    const studentDetails = await studentModel.findOne({ cognito_sub: sub });
    if (!studentDetails) {
      return res.status(404).json({ statusCode: 404, error: "Student not found." });
    }
    const studentId = studentDetails._id;
   
    // Fetch related data
    const [board, grade, subject, chapter, test] = await Promise.all([
      StudentBoard.findById(boardId),
      student_Grade_Model.findById(gradeId),
      subject_model.findById(subjectId),
      SubjectChapter.findById(chapterId),
      QuestionCollection.findById(testId)
        .populate("subjectId", "title")
        .populate("chapterId", "title"),
    ]);

    if (!board || !grade || !subject || !chapter || !test?.questions?.length) {
      return res.status(400).json({ 
        status: "error", 
        statusCode: 400, 
        message: "Invalid test details" 
      });
    }

    // Initialize date variables
    const now = new Date();
    const currentDate = moment().tz("Asia/Kolkata").format("YYYY-MM-DD");
    const currentMonth = currentDate.substring(0, 7);
    const currentYear = currentDate.substring(0, 4);

    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    // Create question lookup map for efficient access
    const questionMap = new Map();
    test.questions.forEach(q => {
      questionMap.set(q._id.toString(), q);
    });
  //   const answersWithImages = userAnswers.map((ans) => {
  //   const mappedImage = imageMap[ans.questionId];
    
  //   return {
  //     ...ans,
  //     image: mappedImage || null,
  //   };
  // });

    // Create user answer lookup map
    const userAnswerMap = new Map();
    answersWithImages.forEach(answer => {
      userAnswerMap.set(answer.questionId, answer);
    });

     let questionCount = 1
    // AI validation helper function
const validateWithAI = async (
  subject,
  chapter,
  questionType,
  answerType,
  questionText,
  answers,
  keywords,
  userAnswer,
  original_image,
  input_image,
  retryCount = 0
) => {
  try {
    const formData = new FormData();
    let debugPayload = {};

    // Append all text fields
    formData.append("subject", subject);
    debugPayload.subject = subject
    formData.append("chapter", chapter);
    debugPayload.chapter = chapter
    formData.append("questionType", questionType);
    debugPayload.questionType = questionType
    formData.append("answerType", answerType);
    debugPayload.answerType = answerType

    formData.append("question", questionText);
    debugPayload.question = questionText

    
    // Handle answers - convert array to JSON string if needed
    if (Array.isArray(answers)) {
      formData.append("answers", JSON.stringify(answers));
      debugPayload.answers = JSON.stringify(answers)
    } else {
      formData.append("answers", answers || "");
      debugPayload.answers = answers || ""

    }
    
    // Handle keywords - convert array to JSON string if needed
    if (Array.isArray(keywords)) {
      formData.append("keywords", JSON.stringify(keywords));
      debugPayload.keywords = JSON.stringify(keywords)
      
      
    } else {
      formData.append("keywords", keywords || "");
      debugPayload.keywords = keywords || ""

    }
    
    formData.append("userAnswer", userAnswer || "");
      debugPayload.userAnswer = userAnswer || ""

    

    // Helper function to append images properly
    const appendImage = async (fieldName, imageData) => {
      if (!imageData) return;


      try {
        // Case 1: Multer file object (from direct upload)
        if (imageData.buffer) {
          formData.append(fieldName, imageData.buffer, {
            filename: imageData.originalname || `${fieldName}.jpg`,
            contentType: imageData.mimetype || 'image/jpeg'
          });
        }
        // Case 2: Base64 encoded image
        else if (typeof imageData === 'string' && imageData.startsWith('data:image')) {
          const base64Data = imageData.split(';base64,').pop();
          const buffer = Buffer.from(base64Data, 'base64');
          const contentType = imageData.split(';')[0].split(':')[1];
          formData.append(fieldName, buffer, {
            filename: `${fieldName}.${contentType.split('/')[1] || 'jpg'}`,
            contentType
          });
        }
        // Case 3: URL to an image - send as string for Python backend to download
        else if (typeof imageData === 'string' && (imageData.startsWith('http') || imageData.startsWith('/'))) {
          // For URLs, we'll let the Python backend handle the download
          // But we need to send it as a form field, not as a file
          // This is a bit tricky with FormData - we'll send it as a separate field
          formData.append(fieldName, imageData);
        }
        // Case 4: Already a Buffer
        else if (Buffer.isBuffer(imageData)) {
          formData.append(fieldName, imageData, {
            filename: `${fieldName}.jpg`,
            contentType: 'image/jpeg'
          });
        }
        // Case 5: File path (read file and send buffer)
        else if (typeof imageData === 'string' && fs.existsSync(imageData)) {
          const buffer = fs.readFileSync(imageData);
          const extension = imageData.split('.').pop() || 'jpg';
          formData.append(fieldName, buffer, {
            filename: `${fieldName}.${extension}`,
            contentType: `image/${extension}`
          });
        }
        // Case 6: Array of images
        else if (Array.isArray(imageData)) {
          for (let i = 0; i < imageData.length; i++) {
            await appendImage(fieldName, imageData[i]);
          }
          return; // Don't process further
        }
        else {
          console.warn(`Unsupported image format for ${fieldName}:`, typeof imageData);
        }
      } catch (error) {
        console.error(`Error processing ${fieldName}:`, error);
        throw error;
      }
    };

    // Handle original_image - can be single item or array
    if (original_image) {
      if (Array.isArray(original_image)) {
        // For arrays, we need to handle each item
        for (let i = 0; i < original_image.length; i++) {
          await appendImage("original_image", original_image[i]);
        }
      } else {
        await appendImage("original_image", original_image);
      }
    }

    // Handle input_image - can be single item or array
    if (input_image) {
      if (Array.isArray(input_image)) {
        // For arrays, we need to handle each item
        for (let i = 0; i < input_image.length; i++) {
          await appendImage("input_image", input_image[i]);
        }
      } else {
        await appendImage("input_image", input_image);
      }
    }
    
    
    console.log("Payload", debugPayload)

    const response = await axios.post(
      `${process.env.AI_SERVICE_URL}/evaluate`,
      formData,
      {
        headers: {
          ...formData.getHeaders(),
          'Accept': 'text/plain,application/json'
        },
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
        timeout: 60000 // 60 seconds timeout
      }
    );

    console.log("response", response.data)

  
        console.log(`Mark response for question ${questionCount}`, response.data)

    questionCount++
    // Response handling
    if (response.status === 200) {
      // Check if response is plain text (just a number)
      if (typeof response.data === 'string' || typeof response.data === 'number') {
        const marks = parseFloat(response.data);
        if (!isNaN(marks)) {
          return {
            success: true,
            marks: marks,
            responseType: 'simple_number'
          };
        }
      }
      // Handle JSON response
      else if (response.data && typeof response.data === 'object') {
        if (response.data.results && Array.isArray(response.data.results)) {
          return {
            success: true,
            results: response.data.results,
            responseType: 'legacy_format'
          };
        } else if (response.data.mark !== undefined) {
          return {
            success: true,
            mark: response.data.mark,
            feedback: response.data.feedback,
            responseType: 'direct_mark'
          };
        } else if (response.data.success !== undefined) {
          return response.data;
        } else {
          // Try to extract any numeric value
          const possibleMarks = Object.values(response.data).find(value => 
            typeof value === 'number' || (typeof value === 'string' && !isNaN(parseFloat(value)))
          );
          if (possibleMarks !== undefined) {
            const marks = parseFloat(possibleMarks);
            return {
              success: true,
              marks: marks,
              responseType: 'extracted_from_unknown'
            };
          }
        }
      }
      
      // If we can't parse the response, return error
      return {
        success: false,
        message: "Could not extract marks from AI response",
        rawResponse: response.data
      };
    } else {
      return {
        success: false,
        message: `AI service returned status ${response.status}`,
        rawResponse: response.data
      };
    }
  } catch (error) {
    console.error(`❌ AI validation failed (attempt ${retryCount + 1}):`, {
      message: error.message,
      status: error.response?.status,
      data: error.response?.data,
      code: error.code
    });

    // Retry logic for network errors
    if (retryCount < 3 &&
        (error.code === 'ECONNREFUSED' || 
         error.code === 'TIMEOUT' ||
         error.code === 'ECONNRESET' ||
         error.code === 'ETIMEDOUT' ||
         (error.response?.status >= 500 && error.response?.status < 600))) {
      
      const delay = 1000 * Math.pow(2, retryCount); // Exponential backoff
      await new Promise(resolve => setTimeout(resolve, delay));
      
      return validateWithAI(
        subject, chapter, questionType, answerType,
        questionText, answers, keywords, userAnswer,
        original_image, input_image, retryCount + 1
      );
    }

    return {
      success: false,
      message: "AI service is currently unavailable. Please try again later.",
      error: error.message,
      status: error.response?.status || 0,
      rawError: error.response?.data || error.message
    };
  }
};

    const userAnswerImageUrls = await processUserAnswerImages(userAnswerMap, studentId);


    const aiValidationQueue = [];
    const aiQuestionIds = [];

    order?.forEach((questionId) => {
      const question = questionMap.get(questionId);
      const userAnswer = userAnswerMap.get(questionId);

      if (!question) return;

      const { questionType, correctAnswer, answerKeyword, answerImage, question: questionText } = question;

     if (questionType === "Short Answer" || questionType === "Long Answer") {
    let validateType;
    let answers = "";
    let keywords = "";
    let userAnswerText = "";
    let original_image = null;
    let inputImage = null;

    const hasAnswerImage = Array.isArray(answerImage) && answerImage.length > 0;

    if (!correctAnswer && !answerKeyword && hasAnswerImage) {
        validateType = "image";
        answers = "";
        keywords = "";
        userAnswerText = userAnswer?.answer || "";
        original_image = answerImage;
        inputImage = userAnswer?.image || null;

    } else if (!hasAnswerImage && answerKeyword && correctAnswer) {
        if (userAnswer?.image) {
            validateType = "text";
            answers = correctAnswer;
            keywords = answerKeyword;
            userAnswerText = userAnswer?.answer || "";
            inputImage = userAnswer.image;
        } else {
            validateType = "typedText";
            answers = correctAnswer;
            keywords = answerKeyword;
            userAnswerText = userAnswer?.answer || "";
        }

    } else if (hasAnswerImage && answerKeyword && correctAnswer) {
        validateType = "text and image";
        answers = correctAnswer;
        keywords = answerKeyword;
        userAnswerText = userAnswer?.answer || "";
        original_image = answerImage;
        inputImage = userAnswer?.image || null;

    } else {
        return;
    }

    aiValidationQueue.push({
        questionId,
        subject: subject.title,
        chapter: chapter.chapterName,
        questionType,
        answerType: validateType,
        questionText,
        answers,
        keywords,
        userAnswer: userAnswerText,
        original_image,
        input_image: inputImage
    });

    aiQuestionIds.push(questionId);
}

    });

    let processedAiResults = [];
    let totalAiMarks = 0;
    let totalAiMaxMarks = 0;
    let aiValidationFailed = false;

   if (aiValidationQueue.length > 0) {
  
  for (let i = 0; i < aiValidationQueue.length; i++) {
    const validationData = aiValidationQueue[i];

    const questionImages = imageMap[validationData.questionId];
     console.log("parsed Data", validationData)
    
    const ai_result = await validateWithAI(
    validationData.subject,
    validationData.chapter,
    validationData.questionType,
    validationData.answerType,
    validationData.questionText,
    validationData.answers,
    validationData.keywords,
    validationData.userAnswer,
    validationData.original_image, // Keep existing original images
    questionImages || null // Pass user-uploaded images (can be single file or array)
  );

    if (!ai_result || ai_result.success === false) {
      aiValidationFailed = true;
      console.error(`❌ AI validation failed for question ${validationData.questionId}:`, ai_result);
      const TOTAL_ATTEMPTS_ALLOWED = 3;

      if (!isRevision) {
        let reduceAttempt = await Attempts.findOne({
          userId: studentId,
          date: { $gte: startOfDay, $lte: endOfDay },
          subjectId: subjectId
        });

        if (reduceAttempt && reduceAttempt.attempts > 0) {
          await Attempts.findOneAndUpdate(
            { userId: studentId, date: { $gte: startOfDay, $lte: endOfDay }, subjectId },
            { $inc: { attempts: -1 } },
            { new: true }
          );
        }

        let remainingAttempts = reduceAttempt?.attempts ?? 0;
        let attemptNumber = (TOTAL_ATTEMPTS_ALLOWED - remainingAttempts) + 1;

        const addToPending = new PendingTestValidationModel({
          studentId,
          testId,
          subjectId,
          chapterId,
          boardId,
          gradeId,
          attemptNumber,
          totalTimeTaken,
          timeRemaining,
          studentAnswers: userAnswers,
          shuffledOrder: order
        });

        await addToPending.save();
      }

      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: ai_result?.message || "AI validation failed",
        details: ai_result || "No AI response received"
      });
    }

    let obtainedMarks = 0;
    let maxMarks = 1; // Default max marks
    
    // Determine max marks based on question type
    if (validationData.questionType === "Long Answer") {
      maxMarks = 5; // Assuming Long Answer questions are out of 5
    } else if (validationData.questionType === "Short Answer") {
      maxMarks = 2; // Assuming Short Answer questions are out of 2
    }

    if (ai_result.responseType === 'simple_number') {
      obtainedMarks = ai_result.marks || 0;
    } else if (ai_result.responseType === 'legacy_format' && ai_result.results && ai_result.results.length > 0) {
      const result = ai_result.results[0];
      const markParts = result.mark.split("/");
      obtainedMarks = parseFloat(markParts[0]) || 0;
      maxMarks = parseFloat(markParts[1]) || maxMarks; // Use provided max marks if available
    } else if (ai_result.responseType === 'direct_mark') {
      if (typeof ai_result.mark === 'string' && ai_result.mark.includes('/')) {
        const markParts = ai_result.mark.split("/");
        obtainedMarks = parseFloat(markParts[0]) || 0;
        maxMarks = parseFloat(markParts[1]) || maxMarks;
      } else {
        obtainedMarks = parseFloat(ai_result.mark) || 0;
      }
    } else if (ai_result.responseType === 'extracted_from_unknown') {
      obtainedMarks = ai_result.marks || 0;
    }

    // Ensure obtained marks don't exceed max marks
    obtainedMarks = Math.min(obtainedMarks, maxMarks);
    

    totalAiMarks += obtainedMarks;
    totalAiMaxMarks += maxMarks;
    
    // Create standardized result object
    processedAiResults.push({
      questionId: validationData.questionId,
      question: validationData.questionText,
      mark: `${obtainedMarks}/${maxMarks}`,
      obtainedMarks: obtainedMarks,
      maxMarks: maxMarks,
      isCorrect: obtainedMarks > 0,
      feedback: ai_result.feedback || (obtainedMarks === maxMarks ? "Correct answer" : "Partially correct or incorrect"),
      userAnswer: validationData.userAnswer,
      aiResponseType: ai_result.responseType
    });
  }
  
}

    const aiResultMap = new Map();
    processedAiResults.forEach((result) => {
      aiResultMap.set(result.questionId, result);
    });

    const validatedAnswers = [];
    let totalMcqMarks = 0;
    let mcqCount = 0;

    order?.forEach((questionId) => {
      const question = questionMap.get(questionId);
      const userAnswer = userAnswerMap.get(questionId);

      if (!question) return;


      const {
        question: questionText,
        questionType,
        correctAnswer,
        correctOptionIndex,
        options,
        answerImage
      } = question;

      

       const userAnswerImages = userAnswerImageUrls.get(questionId) || [];
       const answerImages = Array.isArray(answerImage) ? answerImage.map(img => img) : [];
      if (questionType === "MCQ") {
        // Handle MCQ
        const selectedOptionIndex = userAnswer?.selectedOptionIndex;
        const isCorrect = typeof selectedOptionIndex === "number" && selectedOptionIndex === correctOptionIndex;
        const obtainedMarks = isCorrect ? 1 : 0;

        totalMcqMarks += obtainedMarks;
        mcqCount++;

        validatedAnswers.push({
          questionId,
          question: questionText,
          userAnswer: options[selectedOptionIndex] || "No answer provided",
          correctAnswer: correctAnswer,
          isCorrect,
          obtainedMarks,
          totalMarks: 1,
          questionType,
          options: options || [],
          selectedOptionIndex,
          correctOptionIndex,
          userAnswerImages: userAnswerImages,
        });
      } else if (questionType === "Short Answer" || questionType === "Long Answer") {
        // Handle AI-validated questions
        const aiResult = aiResultMap.get(questionId);
        if (aiResult) {
          const [obtainedMarks, totalMark] = aiResult.mark.split("/").map(Number);
          validatedAnswers.push({
            questionId,
            question: aiResult.question,
            userAnswer: userAnswer?.answer || "No answer provided",
            correctAnswer: correctAnswer || "",
            isCorrect: obtainedMarks > 0 || false,
            obtainedMarks: obtainedMarks || 0,
            totalMarks: totalMark || 1,
            questionType: questionType || "",
            aiFeedback: aiResult.feedback,
            userAnswerImages: userAnswerImages,
            correctAnswerImage : answerImages || []
          });
        }
      }
    });

    const totalObtained = totalAiMarks + totalMcqMarks;
    const totalMax = totalAiMaxMarks + mcqCount;
    const percentage = totalMax > 0 ? (totalObtained / totalMax) * 100 : 0;

    let finalGrade;
    if (percentage >= 90) finalGrade = "A+";
    else if (percentage >= 80) finalGrade = "A";
    else if (percentage >= 70) finalGrade = "B"; 
    else if (percentage >= 60) finalGrade = "C";
    else if (percentage >= 50) finalGrade = "D";
    else finalGrade = "F";

    // Time-based validation (ONLY for regular tests, NOT for revision)
    let isValidTime = true;
    let timeValidationMessage = "";

    if (!isRevision) {
      const nowIST = moment().tz("Asia/Kolkata");
      const hour = nowIST.hour();
      const day = nowIST.day();

      const isWeekEnd = day === 0 || day === 6;
      const isWeekDay = day >= 1 && day <= 5;
      const isAllowedMorning = hour >= 0 && hour < 11;
      const isAllowedEvening = hour >= 11 && hour <= 23;

      isValidTime = isWeekEnd || (isWeekDay && (isAllowedMorning || isAllowedEvening));
      
      if (!isValidTime) {
        timeValidationMessage = "Test taken outside allowed time. No rewards will be given.";
      }
    }

    // Initialize variables
    let rewardPoints = 0;
    let pointsToAdd = 0;
    let canProceed = false;
    let attemptMessage = "";

    if (isRevision) {
      // REVISION MODE - No time restrictions
      let existingRevisionAttempt = await RevisionAttempt.findOne({
        userId: studentId,
        subjectId: subjectId,
        date: { $gte: startOfMonth, $lte: endOfMonth }
      });

      if (!existingRevisionAttempt) {
        // Clean old attempts and create new one
        await RevisionAttempt.deleteMany({
          userId: studentId,
          subjectId: subjectId,
          date: { $lt: startOfMonth },
        });

        existingRevisionAttempt = await new RevisionAttempt({
          userId: studentId,
          subjectId: subjectId,
          date: now,
          attempts: 3 // Default monthly attempts
        }).save();
      }

      if (existingRevisionAttempt.attempts > 0) {
        // Only give reward for perfect score in revision
        if (Number(totalMax) === Number(totalObtained)) {
          rewardPoints = Math.round(totalObtained * 1);
          pointsToAdd = rewardPoints;
          attemptMessage = "Perfect score achieved in revision mode. Reward granted.";
        } else {
          attemptMessage = "Revision attempt completed but perfect score required for rewards.";
        }
        
        // Decrease attempts
        await RevisionAttempt.findByIdAndUpdate(
          existingRevisionAttempt._id,
          { $inc: { attempts: -1 } }
        );
        
        canProceed = true;
      } else {
        canProceed = false;
        attemptMessage = "Maximum monthly revision attempts reached. No further attempts allowed.";
      }
    } else {
      // REGULAR TEST MODE - Time restrictions apply
      if (!isValidTime) {
        // Save test without rewards due to invalid time
        await new StudentTestResponse({
          studentId,
          testId,
          subjectId,
          chapterId,
          boardId, 
          gradeId,
          obtainedMarks: totalObtained,
          totalMarks: totalMax,
          totalTimeTaken: `${Math.floor(totalSecondsTaken / 60)} minutes ${totalSecondsTaken % 60} seconds`,
          timeRemaining: `${Math.floor(totalSecondsRemaining / 60)} minutes ${totalSecondsRemaining % 60} seconds`,
          submissionTime: submissionTime || new Date(),
          obtainedRewardPoints: 0,
          isAutoSubmitted,
          isMalpractice,
          shuffledOrder: order,
          results: validatedAnswers,
          rewardedTest: false,
          userAnswerImages: Array.from(userAnswerImageUrls.entries()).map(([questionId, urls]) => ({
            questionId,
            imageUrls: urls
          })) 
        }).save();

        return res.status(201).json({
          status: "success",
          statusCode: 201,
          message: timeValidationMessage,
          data: {
            validatedAnswers,
            totalQuestions: order?.length || 0,
            obtainedMarks: totalObtained,
            totalMarks: totalMax,
            obtainedRewardPoints: 0,
            existingRewardPoints: existingReward?.rewardPoints,
            isAutoSubmitted,
            isMalpractice,
            isRevision,
            testType: 'regular'
          },
        });
      }

      // Handle regular test attempts
      let reduceAttempt = await Attempts.findOne({
        userId: studentId,
        date: { $gte: startOfDay, $lte: endOfDay },
        subjectId: subjectId
      });

      if (!reduceAttempt) {
        // Clean old attempts and create new one
        await Attempts.deleteMany({
          userId: studentId,
          date: { $lt: startOfDay },
          subjectId: subjectId
        });
        reduceAttempt = await new Attempts({
          subjectId: subjectId,
          userId: studentId,
          date: now,
          attempts: 3 // Default daily attempts
        }).save();
      }

      if (reduceAttempt.attempts > 0) {
        rewardPoints = Math.round(totalObtained * 2);
        pointsToAdd = rewardPoints;
        attemptMessage = "Regular test completed successfully.";
        
        // Decrease attempts
        await Attempts.findByIdAndUpdate(
          reduceAttempt._id,
          { $inc: { attempts: -1 } }
        );
        
        canProceed = true;
      } else {
        canProceed = false;
        attemptMessage = "Maximum daily attempts reached. No further attempts will be rewarded.";
      }
    }

    // Helper function to update time-based points
    const updateTimeBasedPoints = (existingReward, currentDate, currentMonth, currentYear, points) => {
      // Update daily points
      const dailyEntry = existingReward.dailyPoints.find(entry => entry.timeKey === currentDate);
      if (dailyEntry) {
        dailyEntry.points += points;
      } else {
        existingReward.dailyPoints.push({ timeKey: currentDate, points });
      }

      // Update monthly points
      const monthlyEntry = existingReward.monthlyPoints.find(entry => entry.timeKey === currentMonth);
      if (monthlyEntry) {
        monthlyEntry.points += points;
      } else {
        existingReward.monthlyPoints.push({ timeKey: currentMonth, points });
      }

      // Update yearly points
      const yearlyEntry = existingReward.yearlyPoints.find(entry => entry.timeKey === currentYear);
      if (yearlyEntry) {
        yearlyEntry.points += points;
      } else {
        existingReward.yearlyPoints.push({ timeKey: currentYear, points });
      }
    };

    let existingReward = null;
      existingReward = await RewardPoints.findOne({ studentId });

    let isFirstTimeReward = false;
    
    if (canProceed && pointsToAdd > 0) {

      if (!existingReward) {
        isFirstTimeReward = true;
        existingReward = await new RewardPoints({
          studentId,
          rewardPoints: pointsToAdd,
          otherActivities : {
            activityName : "Test", 
            title: `Test in ${chapter?.chapterName} - ${subject?.title}, grade - ${grade?.grade_name}`,
            date: currentDate,
            points: pointsToAdd
          },
          testScores: [{
            testId,
            subjectId,
            obtainedMarks: rewardPoints,
            date: currentDate,
          }],
          dailyPoints: [{
            timeKey: currentDate,
            points: pointsToAdd,
          }],
          monthlyPoints: [{
            timeKey: currentMonth,
            points: pointsToAdd,
          }],
          yearlyPoints: [{
            timeKey: currentYear,
            points: pointsToAdd,
          }],
        }).save();
      } else {
        // Existing reward record - update it
        // Ensure arrays exist
        existingReward.testScores = existingReward.testScores || [];
        existingReward.dailyPoints = existingReward.dailyPoints || [];
        existingReward.monthlyPoints = existingReward.monthlyPoints || [];
        existingReward.yearlyPoints = existingReward.yearlyPoints || [];
        
        if (isRevision) {
          // For revision mode, add points directly
          existingReward.rewardPoints += pointsToAdd;
          updateTimeBasedPoints(existingReward, currentDate, currentMonth, currentYear, pointsToAdd);
        } else {
          // For regular tests, only add if better than today's max
          const todayAttempts = existingReward.testScores.filter(
            test => String(test.subjectId) === String(subjectId) && test.date === currentDate
          );
          
          const todayMax = Math.max(...todayAttempts.map(test => test.obtainedMarks), 0);
          
          if (rewardPoints > todayMax) {
            const actualPointsToAdd = rewardPoints - todayMax;
            existingReward.rewardPoints += actualPointsToAdd;
            updateTimeBasedPoints(existingReward, currentDate, currentMonth, currentYear, actualPointsToAdd);
            pointsToAdd = actualPointsToAdd;
          } else {
            pointsToAdd = 0;
          }
        }
        existingReward.testScores.push({
          testId,
          subjectId,
          obtainedMarks: rewardPoints,
          date: currentDate,
        });

        existingReward.updatedAt = new Date();
        await existingReward.save();
      }
    }

    if (Number(totalObtained) === Number(totalMax)) {
      const existingRevisionAttempt = await RevisionAttempt.findOne({
        userId: studentId,
        subjectId: subjectId,
        date: { $gte: startOfMonth, $lte: endOfMonth }
      });

      if (!existingRevisionAttempt) {
        await new RevisionAttempt({
          userId: studentId,
          subjectId: subjectId,
          date: now,
          attempts: 3 // Default monthly attempts
        }).save(); 
      }
    }

    await new StudentTestResponse({
      studentId,
      testId,
      subjectId,
      chapterId,
      boardId,
      gradeId,
      obtainedMarks: totalObtained,
      totalMarks: totalMax,
      totalTimeTaken: `${Math.floor(totalSecondsTaken / 60)} minutes ${totalSecondsTaken % 60} seconds`,
      timeRemaining: `${Math.floor(totalSecondsRemaining / 60)} minutes ${totalSecondsRemaining % 60} seconds`,
      submissionTime: submissionTime || new Date(),
      obtainedRewardPoints: pointsToAdd,
      isAutoSubmitted,
      isMalpractice,
      shuffledOrder: order,
      results: validatedAnswers,
      rewardedTest: pointsToAdd > 0,
      userAnswerImages: Array.from(userAnswerImageUrls.entries()).map(([questionId, urls]) => ({
          questionId,
          imageUrls: urls
        }))
    }).save();

    if (canProceed && pointsToAdd > 0) {
      if (!isFirstTimeReward) {
        await RewardPoints.findOneAndUpdate({
          studentId: studentId}, {
            $push: {
              otherActivities: {
                activityName: "Test",
                title: `Test in ${chapter?.chapterName} - ${subject?.title}, grade - ${grade?.grade_name}`,
                date: currentDate,
                points: pointsToAdd
              }
            }
          }
        );
      }
      
      await new TestPerformance({
        studentId,
        testId,
        subjectId,
        chapterId,
        boardId,
        gradeId,
        obtainedMarks: totalObtained,
        totalMarks: totalMax,
        totalTimeTaken: `${Math.floor(totalSecondsTaken / 60)} minutes ${totalSecondsTaken % 60} seconds`,
        timeRemaining: `${Math.floor(totalSecondsRemaining / 60)} minutes ${totalSecondsRemaining % 60} seconds`,
        submissionTime: submissionTime || new Date(),
        obtainedRewardPoints: rewardPoints,
        isAutoSubmitted,
        isMalpractice,
        shuffledOrder: order,
        results: validatedAnswers,
        userAnswerImages: Array.from(userAnswerImageUrls.entries()).map(([questionId, urls]) => ({
          questionId,
          imageUrls: urls
        }))
      }).save();
    }

    await sendNotification(
      studentId,
      "Student",
      "🎉 Test Result",
      "🎉 Test Results Points!",
      `Hello! You have received your test result for ${chapter?.chapterName} in ${subject?.title}.`
    );

    return res.status(201).json({
      statusCode: 201,
      status: "success",
      message: attemptMessage || "Test completed successfully",
      data: {
        validatedAnswers,
        totalQuestions: order?.length || 0,
        obtainedMarks: totalObtained,
        totalMarks: totalMax,
        percentage: Math.round(percentage * 100) / 100,
        grade: finalGrade,
        obtainedRewardPoints: pointsToAdd,
        existingRewardPoints: existingReward ? existingReward.rewardPoints : 0,
        isAutoSubmitted,
        isMalpractice,
        isRevision,
        testType: isRevision ? 'revision' : 'regular',
        timeBasedValidation: isRevision ? 'Not applicable for revision tests' : (isValidTime ? 'Valid' : 'Invalid'),
        userAnswerImages: Object.fromEntries(userAnswerImageUrls), // Include image URLs in response
        // Include tracking metrics in response
        dailyPoints: existingReward
          ? existingReward.dailyPoints.find(entry => entry.timeKey === currentDate)?.points || 0
          : (pointsToAdd || 0),
        monthlyPoints: existingReward
          ? existingReward.monthlyPoints.find(entry => entry.timeKey === currentMonth)?.points || 0
          : (pointsToAdd || 0),
        yearlyPoints: existingReward
          ? existingReward.yearlyPoints.find(entry => entry.timeKey === currentYear)?.points || 0
          : (pointsToAdd || 0),
      },
    });

  } catch (error) {
    console.error('Error in ai_validate_answers:', error);
    return res.status(500).json({
      statusCode: 500,
      status: "error",
      message: "Internal server error",
      error: error.message,
    });
  }
};




export const upload_image_answers = async (req, res) => {
  const sessionId = req.params.sessionId;
  const questionId = req.body.questionId;

  if (!sessionId || !questionId) {
    return res.status(400).json({
      statusCode: 400,
      message: "Session Id and Question Id are required",
    });
  }

  if (!req.files || req.files.length === 0) {
    return res.status(400).json({
      statusCode: 400,
      message: "No images uploaded",
    });
  }

  try {
    const images = [];

    for (const file of req.files) {
      const fileSizeInMB = (file?.size / (1024 * 1024)).toFixed(2);
      console.log(`✅ Uploaded file size: ${fileSizeInMB} MB`);
      const ext = file.originalname.split(".").pop().toLowerCase();
      const isHEIC = ext === "heic" || ext === "heif";

      if (isHEIC) {
        // Convert HEIC to PNG using sharp
        const pngBuffer = await sharp(file.buffer).png().toBuffer();
        const base64 = pngBuffer.toString("base64");
        images.push(`data:image/png;base64,${base64}`);
      } else {
        const base64 = file.buffer.toString("base64");
        const mimetype = file.mimetype; // image/jpeg, image/png
        images.push(`data:${mimetype};base64,${base64}`);
      }
    }

    const room = `${sessionId}_${questionId}`;

    if (global.io) {
      global.io.to(room).emit("image_uploaded", { images });
      return res.json({
        statusCode: 203,
        success: true,
        message: "Image uploaded",
      });
    }

    return res.status(500).json({
      statusCode: 500,
      success: false,
      message: "Socket not available",
    });
  } catch (error) {
    console.error("Image upload error:", error);
    return res.status(500).json({
      statusCode: 500,
      success: false,
      message: "Error processing images",
    });
  }
};

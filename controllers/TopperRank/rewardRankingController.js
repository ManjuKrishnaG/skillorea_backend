import mongoose from "mongoose";
import RewardPoints from "../../models/Test_Model/rewardPoints.js";
import Student from "../../models/student_models/studentModel.js";
import RewardTransaction from "../../models/Test_Model/RewardTransaction.js";
import { profile } from "../../config/staticPaths.js";
import { TranslationServiceClient } from "@google-cloud/translate";
import studentModel from "../../models/student_models/studentModel.js";
import useractivitymodels from "../../models/login_activity/userActivityModel.js"


const credentials = JSON.parse(
  Buffer.from(process.env.GOOGLE_SERVICE_ACCOUNT_KEY_BASE64, "base64").toString("utf8")
);

const translationClient = new TranslationServiceClient({ credentials });



export const getTopStudentsByBoardAndGrade = async (req, res) => {
  try {
    const { boardId, gradeId, studentId, mode = "month", filterMonth, filterYear } = req.body;
    let { page = 1, limit = 10 } = req.body;

    page = parseInt(page) || 1;
    limit = parseInt(limit) || 10;
    const skip = (page - 1) * limit;

    // 🔹 Validate IDs
    if (!boardId || !mongoose.Types.ObjectId.isValid(boardId)) {
      return res.status(400).json({ success: false, statusCode: 400, message: "Invalid board ID format" });
    }
    if (gradeId && gradeId !== "all" && !mongoose.Types.ObjectId.isValid(gradeId)) {
      return res.status(400).json({ success: false, statusCode: 400, message: "Invalid grade ID format" });
    }
    if (studentId && !mongoose.Types.ObjectId.isValid(studentId)) {
      return res.status(400).json({ success: false, statusCode: 400, message: "Invalid student ID format" });
    }

    const Student = studentId ? await studentModel.findById(studentId) : null;
    if (studentId && !Student) {
      return res.status(404).json({ success: false, statusCode: 404, message: "Student not found" });
    }

    // 🔹 Time keys with filter support
    const now = new Date();
    
    // Determine the target month and year based on filters or current date
    const targetYear = filterYear || now.getFullYear();
    const targetMonth = filterMonth !== undefined ? parseInt(filterMonth) : now.getMonth() + 1;
    
    // Validate month filter (1-12)
    if (filterMonth !== undefined && (targetMonth < 1 || targetMonth > 12)) {
      return res.status(400).json({ success: false, statusCode: 400, message: "Invalid month filter. Must be between 1-12" });
    }
    
    // Validate year filter (reasonable range)
    const currentYear = now.getFullYear();
    if (filterYear !== undefined && (filterYear < 2020 || filterYear > currentYear + 1)) {
      return res.status(400).json({ success: false, statusCode: 400, message: "Invalid year filter" });
    }

    const currentDay = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    
    // Use filtered month/year for display and querying
    const displayMonth = targetMonth;
    const displayYear = targetYear;
    const filterMonthKey = `${targetYear}-${String(targetMonth).padStart(2, "0")}`;
    const filterYearKey = `${targetYear}`;
    
    const monthNames = [ "January","February","March","April","May","June","July","August","September","October","November","December" ];
    const readableMonth = monthNames[displayMonth - 1];
    const readableYear = displayYear;

    // 🔹 Calculate total points from all activities based on mode
    const calculateTotalPoints = (rewardPointsDoc, mode, filterDate) => {
      let totalPoints = 0;

      if (!rewardPointsDoc) return totalPoints;

      if (mode === "day") {
        // Daily points from timeBasedPoints
        if (rewardPointsDoc.dailyPoints) {
          const dailyPoint = rewardPointsDoc.dailyPoints.find(p => p.timeKey === filterDate);
          if (dailyPoint) totalPoints += dailyPoint.points || 0;
        }
        
        // Other activities for the specific day
        if (rewardPointsDoc.otherActivities) {
          const dayActivities = rewardPointsDoc.otherActivities.filter(activity => activity.date === filterDate);
          totalPoints += dayActivities.reduce((sum, activity) => sum + (activity.points || 0), 0);
        }
        
        // Test scores for the specific day
        if (rewardPointsDoc.testScores) {
          const dayTests = rewardPointsDoc.testScores.filter(test => test.date === filterDate);
          totalPoints += dayTests.reduce((sum, test) => sum + (test.obtainedMarks || 0), 0);
        }
        
      } else if (mode === "month") {
        // Monthly points from timeBasedPoints
        if (rewardPointsDoc.monthlyPoints) {
          const monthlyPoint = rewardPointsDoc.monthlyPoints.find(p => p.timeKey === filterDate);
          if (monthlyPoint) totalPoints += monthlyPoint.points || 0;
        }
        
        // Other activities for the specific month
        if (rewardPointsDoc.otherActivities) {
          const monthActivities = rewardPointsDoc.otherActivities.filter(activity => 
            activity.date && activity.date.startsWith(filterDate)
          );
          totalPoints += monthActivities.reduce((sum, activity) => sum + (activity.points || 0), 0);
        }
        
        // Test scores for the specific month
        if (rewardPointsDoc.testScores) {
          const monthTests = rewardPointsDoc.testScores.filter(test => 
            test.date && test.date.startsWith(filterDate)
          );
          totalPoints += monthTests.reduce((sum, test) => sum + (test.obtainedMarks || 0), 0);
        }
        
      } else if (mode === "year") {
        // Yearly points from timeBasedPoints
        if (rewardPointsDoc.yearlyPoints) {
          const yearlyPoint = rewardPointsDoc.yearlyPoints.find(p => p.timeKey === filterDate);
          if (yearlyPoint) totalPoints += yearlyPoint.points || 0;
        }
        
        // Other activities for the specific year
        if (rewardPointsDoc.otherActivities) {
          const yearActivities = rewardPointsDoc.otherActivities.filter(activity => 
            activity.date && activity.date.startsWith(filterDate)
          );
          totalPoints += yearActivities.reduce((sum, activity) => sum + (activity.points || 0), 0);
        }
        
        // Test scores for the specific year
        if (rewardPointsDoc.testScores) {
          const yearTests = rewardPointsDoc.testScores.filter(test => 
            test.date && test.date.startsWith(filterDate)
          );
          totalPoints += yearTests.reduce((sum, test) => sum + (test.obtainedMarks || 0), 0);
        }
      }

      return totalPoints;
    };

    // Determine filter date based on mode
    let filterDate;
    if (mode === "day") {
      filterDate = currentDay;
    } else if (mode === "month") {
      filterDate = filterMonthKey;
    } else if (mode === "year") {
      filterDate = filterYearKey;
    }

    // 🔹 Get all students based on board and grade criteria
    let studentMatchConditions = { student_board_id: boardId };
    if (gradeId && gradeId !== "all") {
      studentMatchConditions.student_grade_id = gradeId;
    }

    const allStudentsData = await studentModel.find(studentMatchConditions).lean();

    // 🔹 Get all reward points documents for these students
    const studentIds = allStudentsData.map(student => student._id);
    const rewardPointsDocs = await RewardPoints.find({ 
      studentId: { $in: studentIds } 
    }).populate('studentId').lean();

    // Create a map for quick lookup of reward points by studentId
    const rewardPointsMap = new Map();
    rewardPointsDocs.forEach(doc => {
      if (doc.studentId && doc.studentId._id) {
        rewardPointsMap.set(doc.studentId._id.toString(), doc);
      }
    });

    // 🔹 Process each student with their points
    const allStudents = await Promise.all(
      allStudentsData.map(async (student) => {
        const rewardPointsDoc = rewardPointsMap.get(student._id.toString());
        
        // Calculate total points from all activities (will be 0 if no reward points doc)
        const totalPoints = calculateTotalPoints(rewardPointsDoc, mode, filterDate);

        // Get reward transaction data
        const transaction = await RewardTransaction.findOne({ studentId: student._id }).lean();

        return {
          studentId: student._id,
          name: `${student.student_first_name || ""} ${student.student_last_name || ""}`.trim(),
          profileImage: `${profile.path}${student.student_profile_img || ""}`,
          board: student.student_board_name || "",
          grade: student.student_grade_name || "",
          school: student.school_name || "",
          points: totalPoints,
          totalRedeemedAmountINR: transaction?.totalRedeemedAmountINR || 0
        };
      })
    );

    // 🔹 REMOVED: No filtering out students with 0 points - include ALL students

    // ✅ FIXED Dense ranking (1,2,2,3,3,4) - including students with 0 points
    let requestedStudentRank = null;
    
    // Sort all students by points (descending) - students with 0 points will be at the end
    const rankedStudents = [...allStudents].sort((a, b) => b.points - a.points);

    let currentRank = 1;
    for (let i = 0; i < rankedStudents.length; i++) {
      if (i > 0 && rankedStudents[i].points !== rankedStudents[i - 1].points) {
        // Only increment rank when points are different (dense ranking)
        currentRank++;
      }
      
      rankedStudents[i].rank = currentRank;
      
      if (studentId && rankedStudents[i].studentId.toString() === studentId.toString()) {
        requestedStudentRank = rankedStudents[i].rank;
      }
    }

    const totalRecords = rankedStudents.length;
    const totalPages = Math.ceil(totalRecords / limit);

    // 🔹 Pagination - show all students including those with 0 points
    let paginatedResults;
    if (studentId) {
      const requestedStudent = rankedStudents.find(s => s.studentId.toString() === studentId.toString());
      let normalPageResults = rankedStudents.slice(skip, skip + limit);
      normalPageResults = normalPageResults.filter(s => s.studentId.toString() !== studentId.toString());
      if (page === 1 && requestedStudent) {
        paginatedResults = [requestedStudent, ...normalPageResults.slice(0, limit - 1)];
      } else {
        paginatedResults = normalPageResults;
      }
    } else {
      paginatedResults = rankedStudents.slice(skip, skip + limit);
    }

    // 🌍 Translation (unchanged)
    let finalResults;
    if (!Student?.langCode || Student.langCode === "en") {
      finalResults = paginatedResults.map(student => ({
        ...student,
        nameOriginal: student.name,
        boardOriginal: student.board,
        gradeOriginal: student.grade,
        schoolOriginal: student.school
      }));
    } else {
      const textsToTranslate = [];
      const textMap = new Map();

      paginatedResults.forEach((student, idx) => {
        ["name", "board", "grade", "school"].forEach(field => {
          if (student[field]) {
            const textIndex = textsToTranslate.length;
            textsToTranslate.push(student[field]);
            textMap.set(textIndex, { studentIndex: idx, field, original: student[field] });
          }
        });
      });

      let translatedTexts = textsToTranslate;
      if (textsToTranslate.length > 0) {
        try {
          const request = {
            parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
            contents: textsToTranslate,
            mimeType: "text/plain",
            sourceLanguageCode: "en",
            targetLanguageCode: Student.langCode
          };
          const [response] = await translationClient.translateText(request);
          translatedTexts = response.translations.map(t => t.translatedText);
        } catch (error) {
          console.error("Translation error:", error);
        }
      }

      finalResults = paginatedResults.map(student => ({
        ...student,
        nameOriginal: student.name,
        boardOriginal: student.board,
        gradeOriginal: student.grade,
        schoolOriginal: student.school
      }));

      translatedTexts.forEach((translatedText, textIndex) => {
        const mapping = textMap.get(textIndex);
        if (mapping) finalResults[mapping.studentIndex][mapping.field] = translatedText;
      });
    }

    // 🕒 Add activity time (unchanged)
    await Promise.all(
      finalResults.map(async student => {
        const activity = await useractivitymodels.findOne({ userId: student.studentId }).lean();
        let totalMilliseconds = 0;
        if (activity?.dates) {
          for (const day of Object.keys(activity.dates)) {
            const sessions = activity.dates[day];
            for (const session of sessions) {
              const start = new Date(session.startTime);
              const end = new Date(session.endTime);
              if (!isNaN(start) && !isNaN(end) && end > start) {
                totalMilliseconds += end - start;
              }
            }
          }
        }
        const totalMinutes = Math.floor(totalMilliseconds / (1000 * 60));
        const totalHours = Math.floor(totalMinutes / 60);
        const remainingMinutes = totalMinutes % 60;
        student.totalTimeInMinutes = totalMinutes;
        student.totalTimeFormatted = `${totalHours}h ${remainingMinutes}m`;
      })
    );

    res.status(201).json({
      success: true,
      statusCode: 201,
      message: "Top students retrieved successfully",
      month: readableMonth,
      year: readableYear,
      page,
      limit,
      totalRecords,
      totalPages,
      data: finalResults,
      requestedStudentRank,
      filters: { 
        boardId, 
        gradeId: gradeId || "all", 
        requestedStudentId: studentId || null, 
        mode,
        filterMonth: filterMonth !== undefined ? parseInt(filterMonth) : null,
        filterYear: filterYear !== undefined ? parseInt(filterYear) : null
      }
    });
  } catch (error) {
    console.error("Error getTopStudentsByBoardAndGrade:", error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      message: "Failed to retrieve top students",
      error: error.message
    });
  }
};

export const topperlist = async (req, res) => {
  try {
    const { boardId, gradeId, studentId, mode = "month", filterMonth, filterYear } = req.body;
    let { page = 1, limit = 10 } = req.body;

    page = parseInt(page) || 1;
    limit = parseInt(limit) || 10;
    const skip = (page - 1) * limit;

    
    if (!boardId || !mongoose.Types.ObjectId.isValid(boardId)) {
      return res.status(400).json({ success: false, statusCode: 400, message: "Invalid board ID format" });
    }
    if (gradeId && gradeId !== "all" && !mongoose.Types.ObjectId.isValid(gradeId)) {
      return res.status(400).json({ success: false, statusCode: 400, message: "Invalid grade ID format" });
    }
    if (studentId && !mongoose.Types.ObjectId.isValid(studentId)) {
      return res.status(400).json({ success: false, statusCode: 400, message: "Invalid student ID format" });
    }

    const Student = studentId ? await studentModel.findById(studentId) : null;
    if (studentId && !Student) {
      return res.status(404).json({ success: false, statusCode: 404, message: "Student not found" });
    }


    const now = new Date();
    

    const targetYear = filterYear || now.getFullYear();
    const targetMonth = filterMonth !== undefined ? parseInt(filterMonth) : now.getMonth() + 1;
    
    // Validate month filter (1-12)
    if (filterMonth !== undefined && (targetMonth < 1 || targetMonth > 12)) {
      return res.status(400).json({ success: false, statusCode: 400, message: "Invalid month filter. Must be between 1-12" });
    }
    

    const currentYear = now.getFullYear();
    if (filterYear !== undefined && (filterYear < 2024 || filterYear > currentYear + 1)) {
      return res.status(400).json({ success: false, statusCode: 400, message: "Invalid year filter" });
    }

    const currentDay = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const currentYearKey = `${now.getFullYear()}`;
    
    // Use filtered month/year for display and querying
    const displayMonth = targetMonth;
    const displayYear = targetYear;
    const filterMonthKey = `${targetYear}-${String(targetMonth).padStart(2, "0")}`;
    
    // 🔹 ADDED: Calculate previous month
    let previousMonthYear = targetYear;
    let previousMonth = targetMonth - 1;
    if (previousMonth === 0) {
      previousMonth = 12;
      previousMonthYear = targetYear - 1;
    }
    const previousMonthKey = `${previousMonthYear}-${String(previousMonth).padStart(2, "0")}`;
    
    const monthNames = [ "January","February","March","April","May","June","July","August","September","October","November","December" ];
    const readableMonth = monthNames[displayMonth - 1];
    const readableYear = displayYear;
    const previousReadableMonth = monthNames[previousMonth - 1];

    // 🔹 MODIFIED: Get ALL students first (including those without reward points)
    const studentMatchConditions = [{ student_board_id: new mongoose.Types.ObjectId(boardId) }];
    if (gradeId && gradeId !== "all") {
      studentMatchConditions.push({ student_grade_id: new mongoose.Types.ObjectId(gradeId) });
    }

    // Get all students in the board and grade
    const allStudentsInBoardGrade = await studentModel.find({
      $and: studentMatchConditions
    }).lean();

    // Get reward points for these students
    const studentIds = allStudentsInBoardGrade.map(student => student._id);
    
    const rewardPointsData = await RewardPoints.find({
      studentId: { $in: studentIds }
    }).lean();

    const rewardTransactions = await RewardTransaction.find({
      studentId: { $in: studentIds }
    }).lean();

    // Create a map for quick lookup
    const rewardPointsMap = new Map();
    rewardPointsData.forEach(rp => {
      rewardPointsMap.set(rp.studentId.toString(), rp);
    });

    const transactionMap = new Map();
    rewardTransactions.forEach(rt => {
      transactionMap.set(rt.studentId.toString(), rt);
    });

    // 🔹 MODIFIED: Process ALL students (including those with 0 points)
    const allStudents = allStudentsInBoardGrade.map(student => {
      const rewardPoints = rewardPointsMap.get(student._id.toString());
      const transaction = transactionMap.get(student._id.toString());
      
      // Calculate points for each time period
      let currentDayPoints = 0;
      let currentMonthPoints = 0;
      let previousMonthPoints = 0;
      let currentYearPoints = 0;

      if (rewardPoints?.testScores) {
        currentDayPoints += rewardPoints.testScores
          .filter(test => test.date.startsWith(currentDay))
          .reduce((sum, test) => sum + (test.obtainedMarks || 0), 0);
        currentMonthPoints += rewardPoints.testScores
          .filter(test => test.date.startsWith(filterMonthKey))
          .reduce((sum, test) => sum + (test.obtainedMarks || 0), 0);
        previousMonthPoints += rewardPoints.testScores
          .filter(test => test.date.startsWith(previousMonthKey))
          .reduce((sum, test) => sum + (test.obtainedMarks || 0), 0);
        currentYearPoints += rewardPoints.testScores
          .filter(test => test.date.startsWith(currentYearKey))
          .reduce((sum, test) => sum + (test.obtainedMarks || 0), 0);
      }

      if (rewardPoints?.otherActivities) {
        currentDayPoints += rewardPoints.otherActivities
          .filter(activity => activity.date.startsWith(currentDay))
          .reduce((sum, activity) => sum + (activity.points || 0), 0);
        currentMonthPoints += rewardPoints.otherActivities
          .filter(activity => activity.date.startsWith(filterMonthKey))
          .reduce((sum, activity) => sum + (activity.points || 0), 0);
        previousMonthPoints += rewardPoints.otherActivities
          .filter(activity => activity.date.startsWith(previousMonthKey))
          .reduce((sum, activity) => sum + (activity.points || 0), 0);
        currentYearPoints += rewardPoints.otherActivities
          .filter(activity => activity.date.startsWith(currentYearKey))
          .reduce((sum, activity) => sum + (activity.points || 0), 0);
      }

      return {
        studentId: student._id,
        name: `${student.student_first_name || ""} ${student.student_last_name || ""}`.trim(),
        profileImage: `${profile.path}${student.student_profile_img || ""}`,
        board: student.student_board_name || "",
        grade: student.student_grade_name || "",
        school: student.school_name || "",
        currentDay: currentDayPoints,
        currentMonthPoint: currentMonthPoints,
        previousMonthPoint: previousMonthPoints,
        currentYearPoint: currentYearPoints,
        totalRedeemedAmountINR: transaction?.totalRedeemedAmountINR || 0
      };
    });

    // ✅ Dense ranking for current month - INCLUDING STUDENTS WITH 0 POINTS
    let requestedStudentRank = null;
    let rankingField;

    if (mode === "day") {
      rankingField = "currentDay";
    } else if (mode === "month") {
      rankingField = "currentMonthPoint";
    } else if (mode === "year") {
      rankingField = "currentYearPoint";
    }

    // 🔹 MODIFIED: Include ALL students in ranking (even with 0 points)
    const currentMonthStudents = [...allStudents]; // Copy all students
    
    currentMonthStudents.sort((a, b) => b[rankingField] - a[rankingField]);

    let currentRank = 1;
    for (let i = 0; i < currentMonthStudents.length; i++) {
      if (i > 0 && currentMonthStudents[i][rankingField] !== currentMonthStudents[i - 1][rankingField]) {
        currentRank++;
      }
      
      currentMonthStudents[i].rank = currentRank;
      
      if (studentId && currentMonthStudents[i].studentId.toString() === studentId.toString()) {
        requestedStudentRank = currentMonthStudents[i].rank;
      }
    }

    // 🔹 ADDED: Calculate previous month ranking - INCLUDING ALL STUDENTS
    const previousMonthStudents = [...allStudents]; // Copy all students
    
    previousMonthStudents.sort((a, b) => b.previousMonthPoint - a.previousMonthPoint);

    let previousMonthRequestedRank = null;
    let previousMonthCurrentRank = 1;
    for (let i = 0; i < previousMonthStudents.length; i++) {
      if (i > 0 && previousMonthStudents[i].previousMonthPoint !== previousMonthStudents[i - 1].previousMonthPoint) {
        previousMonthCurrentRank++;
      }
      
      previousMonthStudents[i].previousMonthRank = previousMonthCurrentRank;
      
      if (studentId && previousMonthStudents[i].studentId.toString() === studentId.toString()) {
        previousMonthRequestedRank = previousMonthStudents[i].previousMonthRank;
      }
    }

    // Add previous month rank to current month students
    currentMonthStudents.forEach(student => {
      const previousMonthStudent = previousMonthStudents.find(s => s.studentId.toString() === student.studentId.toString());
      student.previousMonthRank = previousMonthStudent?.previousMonthRank || null;
    });

    const rankedStudents = currentMonthStudents;
    const totalRecords = rankedStudents.length;
    const totalPages = Math.ceil(totalRecords / limit);

    // 🔹 Pagination for current month
    let currentMonthPaginatedResults;
    if (studentId) {
      const requestedStudent = rankedStudents.find(s => s.studentId.toString() === studentId.toString());
      let normalPageResults = rankedStudents.slice(skip, skip + limit);
      normalPageResults = normalPageResults.filter(s => s.studentId.toString() !== studentId.toString());
      if (page === 1 && requestedStudent) {
        currentMonthPaginatedResults = [requestedStudent, ...normalPageResults.slice(0, limit - 1)];
      } else {
        currentMonthPaginatedResults = normalPageResults;
      }
    } else {
      currentMonthPaginatedResults = rankedStudents.slice(skip, skip + limit);
    }

    // 🔹 ADDED: Pagination for previous month (same page/limit)
    let previousMonthPaginatedResults = previousMonthStudents.slice(skip, skip + limit);

    // 🌍 Translation for current month data
    let finalCurrentMonthResults;
    if (!Student?.langCode || Student.langCode === "en") {
      finalCurrentMonthResults = currentMonthPaginatedResults.map(student => ({
        ...student,
        nameOriginal: student.name,
        boardOriginal: student.board,
        gradeOriginal: student.grade,
        schoolOriginal: student.school
      }));
    } else {
      const textsToTranslate = [];
      const textMap = new Map();

      currentMonthPaginatedResults.forEach((student, idx) => {
        ["name", "board", "grade", "school"].forEach(field => {
          if (student[field]) {
            const textIndex = textsToTranslate.length;
            textsToTranslate.push(student[field]);
            textMap.set(textIndex, { studentIndex: idx, field, original: student[field] });
          }
        });
      });

      let translatedTexts = textsToTranslate;
      if (textsToTranslate.length > 0) {
        try {
          const request = {
            parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
            contents: textsToTranslate,
            mimeType: "text/plain",
            sourceLanguageCode: "en",
            targetLanguageCode: Student.langCode
          };
          const [response] = await translationClient.translateText(request);
          translatedTexts = response.translations.map(t => t.translatedText);
        } catch (error) {
          console.error("Translation error:", error);
        }
      }

      finalCurrentMonthResults = currentMonthPaginatedResults.map(student => ({
        ...student,
        nameOriginal: student.name,
        boardOriginal: student.board,
        gradeOriginal: student.grade,
        schoolOriginal: student.school
      }));

      translatedTexts.forEach((translatedText, textIndex) => {
        const mapping = textMap.get(textIndex);
        if (mapping) finalCurrentMonthResults[mapping.studentIndex][mapping.field] = translatedText;
      });
    }

    // 🌍 Translation for previous month data
    let finalPreviousMonthResults;
    if (!Student?.langCode || Student.langCode === "en") {
      finalPreviousMonthResults = previousMonthPaginatedResults.map(student => ({
        ...student,
        nameOriginal: student.name,
        boardOriginal: student.board,
        gradeOriginal: student.grade,
        schoolOriginal: student.school
      }));
    } else {
      const textsToTranslate = [];
      const textMap = new Map();

      previousMonthPaginatedResults.forEach((student, idx) => {
        ["name", "board", "grade", "school"].forEach(field => {
          if (student[field]) {
            const textIndex = textsToTranslate.length;
            textsToTranslate.push(student[field]);
            textMap.set(textIndex, { studentIndex: idx, field, original: student[field] });
          }
        });
      });

      let translatedTexts = textsToTranslate;
      if (textsToTranslate.length > 0) {
        try {
          const request = {
            parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
            contents: textsToTranslate,
            mimeType: "text/plain",
            sourceLanguageCode: "en",
            targetLanguageCode: Student.langCode
          };
          const [response] = await translationClient.translateText(request);
          translatedTexts = response.translations.map(t => t.translatedText);
        } catch (error) {
          console.error("Translation error:", error);
        }
      }

      finalPreviousMonthResults = previousMonthPaginatedResults.map(student => ({
        ...student,
        nameOriginal: student.name,
        boardOriginal: student.board,
        gradeOriginal: student.grade,
        schoolOriginal: student.school
      }));

      translatedTexts.forEach((translatedText, textIndex) => {
        const mapping = textMap.get(textIndex);
        if (mapping) finalPreviousMonthResults[mapping.studentIndex][mapping.field] = translatedText;
      });
    }

    // 🕒 Add activity time to both datasets
    const addActivityTime = async (students) => {
      await Promise.all(
        students.map(async student => {
          const activity = await useractivitymodels.findOne({ userId: student.studentId }).lean();
          let totalMilliseconds = 0;
          if (activity?.dates) {
            for (const day of Object.keys(activity.dates)) {
              const sessions = activity.dates[day];
              for (const session of sessions) {
                const start = new Date(session.startTime);
                const end = new Date(session.endTime);
                if (!isNaN(start) && !isNaN(end) && end > start) {
                  totalMilliseconds += end - start;
                }
              }
            }
          }
          const totalMinutes = Math.floor(totalMilliseconds / (1000 * 60));
          const totalHours = Math.floor(totalMinutes / 60);
          const remainingMinutes = totalMinutes % 60;
          student.totalTimeInMinutes = totalMinutes;
          student.totalTimeFormatted = `${totalHours}h ${remainingMinutes}m`;
        })
      );
    };

    await addActivityTime(finalCurrentMonthResults);
    await addActivityTime(finalPreviousMonthResults);

    // Simplify results
    const simplifiedCurrentMonthResults = finalCurrentMonthResults.map(student => {
      const { totalTimeInMinutes, nameOriginal, boardOriginal, gradeOriginal, schoolOriginal, ...cleanStudent } = student;
      return cleanStudent;
    });

    const simplifiedPreviousMonthResults = finalPreviousMonthResults.map(student => {
      const { totalTimeInMinutes, nameOriginal, boardOriginal, gradeOriginal, schoolOriginal, ...cleanStudent } = student;
      return cleanStudent;
    });

    res.status(201).json({
      success: true,
      statusCode: 201,
      message: "Top students retrieved successfully",
      month: readableMonth,
      year: readableYear,
      previousMonth: previousReadableMonth,
      previousMonthYear: previousMonthYear,
      page,
      limit,
      totalRecords,
      totalPages,
      currentmonthdata: simplifiedCurrentMonthResults, // 🔹 Current month data
      previousmonthdata: simplifiedPreviousMonthResults, // 🔹 Previous month data
      requestedStudentRank,
      requestedStudentPreviousMonthRank: previousMonthRequestedRank, // 🔹 Previous month rank
      filters: { 
        boardId, 
        gradeId: gradeId || "all", 
        requestedStudentId: studentId || null, 
        mode,
        filterMonth: filterMonth !== undefined ? parseInt(filterMonth) : null,
        filterYear: filterYear !== undefined ? parseInt(filterYear) : null
      },
      // 🔹 ADDED: Total student count info
      studentCountInfo: {
        totalStudentsInBoardGrade: allStudents.length,
        studentsWithPoints: allStudents.filter(s => s[rankingField] > 0).length,
        studentsWithZeroPoints: allStudents.filter(s => s[rankingField] === 0).length
      }
    });
  } catch (error) {
    console.error("Error getTopStudentsByBoardAndGrade:", error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      message: "Failed to retrieve top students",
      error: error.message
    });
  }
};


export const getTopStudentsByBoardAndGradeStudent = async (req, res) => {
  try {
    const { studentId } = req.body;
    let { page = 1, limit = 10 } = req.body;

    page = parseInt(page) || 1;
    limit = parseInt(limit) || 10;
    const skip = (page - 1) * limit;

    if (!studentId || !mongoose.Types.ObjectId.isValid(studentId)) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "Invalid student ID format",
      });
    }

    const Student = await studentModel.findById(studentId).lean();

    if (!Student) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        message: "Student not found",
      });
    }

    const boardId = Student.student_board_id?.toString();
    const gradeId = Student.student_grade_id?.toString();

    if (!boardId || !mongoose.Types.ObjectId.isValid(boardId)) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "Invalid board ID from student data",
      });
    }

    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    const readableMonth = monthNames[now.getMonth()];
    const readableYear = now.getFullYear();

    const matchConditions = [
      { "monthlyPoints.timeKey": currentMonth },
      { "student.student_board_id": boardId },
    ];

    if (gradeId && mongoose.Types.ObjectId.isValid(gradeId)) {
      matchConditions.push({ "student.student_grade_id": gradeId });
    }

    let allStudents = await RewardPoints.aggregate([
      { $unwind: "$monthlyPoints" },
      { $match: { "monthlyPoints.timeKey": currentMonth } },
      {
        $lookup: {
          from: "students",
          localField: "studentId",
          foreignField: "_id",
          as: "student",
        },
      },
      { $unwind: "$student" },
      { $match: { $and: matchConditions } },
      {
        $lookup: {
          from: "rewardtransactions",
          localField: "studentId",
          foreignField: "studentId",
          as: "rewardTransaction",
        },
      },
      {
        $unwind: {
          path: "$rewardTransaction",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          studentId: { $toString: "$student._id" }, // convert ObjectId to string
          name: "$student.student_first_name",
          profileImage: { $concat: [profile.path, "$student.student_profile_img"] },
          board: "$student.student_board_name",
          grade: "$student.student_grade_name",
          school: "$student.school_name",
          points: "$monthlyPoints.points",
          totalRedeemedAmountINR: { $ifNull: ["$rewardTransaction.totalRedeemedAmountINR", 0] },
        },
      },
      { $sort: { points: -1 } },
    ]);

    // Ensure requested student is added if missing
    if (!allStudents.some(s => s.studentId === studentId.toString())) {
      const transaction = await RewardTransaction.findOne({ studentId }).lean();

      allStudents.push({
        studentId: Student._id.toString(),
        name: Student.student_first_name || "",
        profileImage: `${profile.path}${Student.student_profile_img || ""}`,
        board: Student.student_board_name || "",
        grade: Student.student_grade_name || "",
        school: Student.school_name || "",
        points: 0,
        totalRedeemedAmountINR: transaction?.totalRedeemedAmountINR || 0,
      });
    }

    // Remove any duplicates just in case
    allStudents = allStudents.filter(
      (value, index, self) =>
        index === self.findIndex(s => s.studentId === value.studentId)
    );

    // Dense ranking
    let currentRank = 0;
    let previousPoints = null;
    let requestedStudentRank = null;

    const rankedStudents = allStudents.map((student) => {
      if (student.points !== previousPoints) {
        currentRank++;
      }
      previousPoints = student.points;

      if (student.studentId === studentId.toString()) {
        requestedStudentRank = currentRank;
      }

      return { ...student, rank: currentRank };
    });

    // Pagination logic
    const totalRecords = rankedStudents.length;
    const totalPages = Math.ceil(totalRecords / limit);

    const requestedStudent = rankedStudents.find(s => s.studentId === studentId.toString());

    let normalPageResults = rankedStudents
      .filter(s => s.studentId !== studentId.toString())
      .slice(skip, skip + limit);

    const paginatedResults =
      page === 1 && requestedStudent
        ? [requestedStudent, ...normalPageResults.slice(0, limit - 1)]
        : normalPageResults;

    return res.status(201).json({
      success: true,
      statusCode: 201,
      message: "Top students retrieved successfully",
      month: readableMonth,
      year: readableYear,
      page,
      limit,
      totalRecords,
      totalPages,
      data: paginatedResults,
      requestedStudentRank,
      filters: { boardId, gradeId, requestedStudentId: studentId },
    });
  } catch (error) {
    console.error("Top student fetch error:", error);
    return res.status(500).json({
      success: false,
      statusCode: 500,
      message: "Failed to retrieve top students",
      error: error.message,
    });
  }
};



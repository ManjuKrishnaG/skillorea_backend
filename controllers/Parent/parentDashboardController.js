import moment from "moment-timezone";
import LoginActivity from "../../models/login_activity/loginactivityModel.js"
import RewardPoints from "../../models/Test_Model/rewardPoints.js";
import Parent from "../../models/Parent/parentModel.js";
import Student from "../../models/student_models/studentModel.js";
import TestResponse from "../../models/Test_Model/StudentTestResponse.js";
import mongoose from "mongoose";
import { profile } from "../../config/staticPaths.js";
import RewardTransaction from "../../models/Test_Model/RewardTransaction.js";
import subject_model from "../../models/subject_model.js";
import SubjectChapter from "../../models/syllabusuploadmodel.js";
import QuestionCollection from "../../models/Test_Model/Test_Model.js";
import rewardPoints from "../../models/Test_Model/rewardPoints.js";
import userActivityModel from "../../models/login_activity/userActivityModel.js";

import studentModel from "../../models/student_models/studentModel.js";



export const getLast6TestStatsBySubject = async (req, res) => {
  const { studentId } = req.body;

  if (!studentId) {
    return res.status(400).json({
      statusCode: 400,
      message: "Missing studentId",
    });
  }

  try {
    const lastSixTests = await TestResponse.find({ studentId })
      .sort({ createdAt: -1 })
      .limit(6)
      .lean();

    if (lastSixTests.length === 0) {
      return res.status(404).json({
        statusCode: 404,
        message: "No recent test records found",
      });
    }

    const subjectIds = lastSixTests.map((t) => t.subjectId);
    const subjectMap = {};

    const subjects = await subject_model.find({
      _id: { $in: subjectIds.map((id) => new mongoose.Types.ObjectId(id)) },
    }).select("title").lean();

    subjects.forEach((subj) => {
      subjectMap[subj._id.toString()] = subj.title;
    });

    const result = lastSixTests.map((test, index) => {
      const totalQuestions = test.results?.length || 0;
      const correctQuestions = test.results?.filter((q) => q.isCorrect).length || 0;

      return {
        sNo: index + 1,
        subject: subjectMap[test.subjectId?.toString()] || "Unknown",
        totalQuestions,
        correctQuestions,
      };
    });

    return res.status(200).json({
      statusCode: 200,
      message: "Last 6 test results fetched successfully",
      data: result,
    });
  } catch (err) {
    return res.status(500).json({
      statusCode: 500,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};

export const getSkillDevelopmentPointsHistory = async (req, res) => {
  const { studentId } = req.body;

  if (!studentId) {
    return res.status(400).json({
      statusCode: 400,
      message: "Missing studentId",
    });
  }

  try {
    const rewardDoc = await rewardPoints.findOne({ studentId }).lean();

    if (!rewardDoc) {
      return res.status(404).json({
        statusCode: 404,
        message: "No reward points history found",
      });
    }

    const allActivities = rewardDoc.otherActivities || [];

    const now = new Date();
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const previousMonthKey = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, "0")}`;

    const getLast7MonthKeys = () => {
      const keys = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
      }
      return keys;
    };

    const last7MonthKeys = getLast7MonthKeys();

    // Init containers
    const monthlyPoints = {};
    last7MonthKeys.forEach((key) => {
      monthlyPoints[key] = 0;
    });

    let totalSkillPoints = 0;
    let currentMonthPoints = 0;
    let previousMonthPoints = 0;
    const currentMonthDays = new Set();
    const previousMonthDays = new Set();

    allActivities.forEach((activity) => {
      const dateKey = activity.date?.slice(0, 7);
      const day = activity.date?.slice(8, 10);
      const isSkill = activity.activityName === "Skill Development";
      const points = activity.points || 0;

      if (!activity.date) return;

      if (isSkill) totalSkillPoints += points;

      if (isSkill && last7MonthKeys.includes(dateKey)) {
        monthlyPoints[dateKey] += points;
      }

      if (isSkill && dateKey === currentMonthKey) {
        currentMonthPoints += points;
        if (day) currentMonthDays.add(day);
      }

      if (isSkill && dateKey === previousMonthKey) {
        previousMonthPoints += points;
        if (day) previousMonthDays.add(day);
      }
    });

    const currentAvg = currentMonthDays.size
      ? currentMonthPoints / currentMonthDays.size
      : 0;
    const prevAvg = previousMonthDays.size
      ? previousMonthPoints / previousMonthDays.size
      : 0;

    const growthPercentage =
      prevAvg === 0
        ? currentAvg > 0
          ? 100
          : 0
        : ((currentAvg - prevAvg) / prevAvg) * 100;

    return res.status(200).json({
      statusCode: 201,
      message: "Skill development reward points summary generated successfully",
      data: {
        studentId,
        totalSkillPoints,
        averagePerDay: {
          currentMonth: parseFloat(currentAvg.toFixed(2)),
          previousMonth: parseFloat(prevAvg.toFixed(2)),
        },
        growthPercentage: parseFloat(growthPercentage.toFixed(2)),
        monthlyPoints,
      },
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};


export const getRewardPointsHistory = async (req, res) => {
  const { studentId } = req.body;

  if (!studentId) {
    return res.status(400).json({
      statusCode: 400,
      message: "Missing studentId",
    });
  }

  try {
    const rewardDoc = await rewardPoints.findOne({ studentId }).lean();

    if (!rewardDoc) {
      return res.status(404).json({
        statusCode: 404,
        message: "No reward points history found",
      });
    }

    const allActivities = rewardDoc.otherActivities || [];

    const now = new Date();
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const previousMonthKey = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, "0")}`;

    const getLast7MonthKeys = () => {
      const keys = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
      }
      return keys;
    };

    const last7MonthKeys = getLast7MonthKeys();


    // Init containers
    const monthlyPoints = {};
    last7MonthKeys.forEach((key) => {
      monthlyPoints[key] = 0;
    });

    let totalTestPoints = 0;
    let currentMonthPoints = 0;
    let previousMonthPoints = 0;
    const currentMonthDays = new Set();
    const previousMonthDays = new Set();

    

    allActivities.forEach((activity) => {
      const dateKey = activity.date?.slice(0, 7);
      const day = activity.date?.slice(8, 10);
      const isTest = activity.activityName === "Test";
      const points = activity.points || 0;

     

      if (!activity.date) return;

      // 1. Total test points all time
      if (isTest) totalTestPoints += points;

      // 2. Last 7 months test points by month
      if (isTest && last7MonthKeys.includes(dateKey)) {
        monthlyPoints[dateKey] += points;
      }

      // 3. Current/Previous month points & unique days
     if (isTest && dateKey === currentMonthKey) {
  currentMonthPoints += points;
  if (day) currentMonthDays.add(day);
}

if (isTest && dateKey === previousMonthKey) {
  previousMonthPoints += points;
  if (day) previousMonthDays.add(day);
}

    });

    const currentAvg = currentMonthDays.size
      ? currentMonthPoints / currentMonthDays.size
      : 0;
    const prevAvg = previousMonthDays.size
      ? previousMonthPoints / previousMonthDays.size
      : 0;

    const growthPercentage =
      prevAvg === 0
        ? currentAvg > 0
          ? 100
          : 0
        : ((currentAvg - prevAvg) / prevAvg) * 100;

    return res.status(200).json({
      statusCode: 201,
      message: "Test reward points summary generated successfully",
      data: {
        studentId,
        totalTestPoints,
        averagePerDay: {
          currentMonth: parseFloat(currentAvg.toFixed(2)),
          previousMonth: parseFloat(prevAvg.toFixed(2)),
        },
        growthPercentage: parseFloat(growthPercentage.toFixed(2)),
        monthlyPoints,
      },
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};






export const dashboardWidgets = async (req, res) => {
   try {
    const { studentId, date: inputDate } = req.body;

    if (!studentId) {
        return res.status(400).json({
            statusCode: 400,
            status: "error",
            message: "Student ID is required.",
        });
    }

    const date = inputDate ? inputDate : moment().format("YYYY-MM-DD");

    if (!moment(date, "YYYY-MM-DD", true).isValid()) {
        return res.status(400).json({
            statusCode: 400,
            status: "error",
            message: "Invalid date format. Please use YYYY-MM-DD.",
        });
    }

        const student = await Student.findById(studentId)
            .populate("student_grade_name")
            .populate("role_id", "role_name");

        if (!student) {
            return res.status(404).json({
                statusCode: 404,
                status: "error",
                message: "Student not found.",
            });
        }

        const currentDate = moment(date).format('YYYY-MM-DD');
        const currentDay = moment(date).date();
        const currentMonth = moment(date).month() + 1; 
        const currentYear = moment(date).year();
        const currentMonthYear = moment(date).format('MM-YYYY');
        const currentMonthStart = moment.tz(date, "Asia/Kolkata").startOf('month').toDate();
        const currentMonthEnd = moment.tz(date, "Asia/Kolkata").endOf('month').toDate();
        
    
        const previousMonthStart = moment(currentMonthStart).subtract(1, 'month').toDate();
        const previousMonthEnd = moment(currentMonthEnd).subtract(1, 'month').toDate();
        const previousMonthYear = moment(previousMonthStart).format('MM-YYYY');

        const minutesToHHMM = (minutes) => {
            const hours = Math.floor(minutes / 60);
            const mins = minutes % 60;
            return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
        };

        const calculatePercentageOutOf10 = (value, maxValue = 100) => {
            const percentage = (value / maxValue) * 100;
            return parseFloat(Math.min(10, (percentage / 10)).toFixed(1));
        };

        const calculateRewardPercentageOutOf10 = (points, maxPoints = 10000) => {
            const percentage = (points / maxPoints) * 100;
            return parseFloat(Math.min(10, (percentage / 10)).toFixed(1));
        };

        const calculateMonthStats = async (startDate, endDate) => {
            const assessments = await TestResponse.find({
                studentId,
                createdAt: { $gte: startDate, $lte: endDate }
            });

            const totalObtained = assessments.reduce((sum, test) => sum + test.obtainedMarks, 0);
            const totalPossible = assessments.reduce((sum, test) => sum + test.totalMarks, 0);
            const percentage = totalPossible > 0 ? (totalObtained / totalPossible) * 100 : 0;

            return {
                count: assessments.length,
                percentage: parseFloat(percentage.toFixed(2)),
                scoreOutOf10: parseFloat((percentage / 10).toFixed(1))
            };
        };

        const calculateOverallProgress = async () => {
            const allTests = await TestResponse.find({ studentId });
            
            const totalObtained = allTests.reduce((sum, test) => sum + test.obtainedMarks, 0);
            const totalPossible = allTests.reduce((sum, test) => sum + test.totalMarks, 0);
            const percentage = totalPossible > 0 ? (totalObtained / totalPossible) * 100 : 0;
            
            return {
                percentage: parseFloat(percentage.toFixed(2)),
                scoreOutOf10: parseFloat((percentage / 10).toFixed(1))
            };
        };

        const getPreviousMonthProgress = async () => {
            return await calculateMonthStats(previousMonthStart, previousMonthEnd);
        };

        const getCurrentMonthProgress = async () => {
            return await calculateMonthStats(currentMonthStart, currentMonthEnd);
        };

        const getDailyProgressData = async () => {
            const dailyData = await TestResponse.getDailyProgress(studentId, currentDate);
            
            return {
                date: currentDate,
                assessmentCount: dailyData?.assessmentCount || 0,
                progressdayPercentage: dailyData?.percentage || 0
            };
        };

        const getMonthAssessmentCount = async (monthYear) => {
            const monthTests = await TestResponse.find({ 
                studentId,
                monthYear 
            });
            
            return {
                count: monthTests.length,
                scoreOutOf10: Math.min(10, monthTests.length)
            };
        };

        const getOverallAssessmentCount = async () => {
            const allTests = await TestResponse.find({ studentId });
            return {
                totalTestsAssement: allTests.length,
                scoreOutAssementOf10: Math.min(10, allTests.length)
            };
        };

        const getDailyAssessmentCount = async () => {
            const dailyTests = await TestResponse.find({ 
                studentId, 
                date: currentDate 
            });
            
            return {
                date: currentDate,
                assessmentCount: dailyTests.length
            };
        };

        const getLoginActivityData = async (startDate, endDate) => {
            const activities = await LoginActivity.find({
                studentId,
                login_time_rtc: { $gte: startDate, $lte: endDate },
                logout_time_rtc: { $exists: true }
            });
            
            const totalMinutes = activities.reduce((sum, activity) => sum + (activity.duration_minutes || 0), 0);

            return {
                display_hours: minutesToHHMM(totalMinutes),
                scoreOutOf10: calculatePercentageOutOf10(totalMinutes / 60)
            };
        };

        const getCurrentMonthLoginData = async () => {
            return await getLoginActivityData(currentMonthStart, currentMonthEnd);
        };

        const getPreviousMonthLoginData = async () => {
            return await getLoginActivityData(previousMonthStart, previousMonthEnd);
        };

        const getYearlyLoginData = async () => {
            return await getLoginActivityData(
                moment().startOf('year').toDate(),
                moment().endOf('year').toDate()
            );
        };

        const getDailyLoginData = async () => {
            const dailyActivities = await LoginActivity.find({
                studentId,
                day: currentDay,
                month: currentMonth,
                year: currentYear,
                logout_time_rtc: { $exists: true }
            });
            
            const dailyTotalMinutes = dailyActivities.reduce((sum, activity) => sum + (activity.duration_minutes || 0), 0);

            return {
                display_hours: minutesToHHMM(dailyTotalMinutes)
            };
        };

        const getRewardPointsData = async (startDate, endDate) => {
            const rewardPoints = await RewardPoints.findOne({ studentId });
            
            if (!rewardPoints) {
                return {
                    points: 0,
                    scoreOutOf10: 0
                };
            }

            const monthlyPoints = rewardPoints.monthlyPoints
                .filter(entry => {
                    const entryDate = moment(entry.timeKey, "YYYY-MM");
                    return entryDate.isBetween(moment(startDate), moment(endDate), null, '[]');
                })
                .reduce((sum, entry) => sum + entry.points, 0);

            return {
                points: monthlyPoints,
                scoreOutOf10: calculateRewardPercentageOutOf10(monthlyPoints)
            };
        };

        const getCurrentMonthRewardPoints = async () => {
            return await getRewardPointsData(currentMonthStart, currentMonthEnd);
        };

        const getPreviousMonthRewardPoints = async () => {
            return await getRewardPointsData(previousMonthStart, previousMonthEnd);
        };

        const getYearlyRewardPoints = async () => {
            const rewardPoints = await RewardPoints.findOne({ studentId });
            
            if (!rewardPoints) {
                return {
                    totalPoints: 0,
                    scoreOutOf10: 0
                };
            }

            const totalPoints = rewardPoints.monthlyPoints.reduce(
                (sum, entry) => sum + entry.points, 0
            );

            return {
                totalPoints: totalPoints,
                scoreOutOf10: calculateRewardPercentageOutOf10(totalPoints)
            };
        };

        const getDailyRewardPoints = async () => {
            const rewardPoints = await RewardPoints.findOne({ studentId });
            
            if (!rewardPoints) {
                return {
                    dailyPoints: 0
                };
            }

            const currentDayPointsEntry = rewardPoints.dailyPoints.find(
                entry => entry.timeKey === currentDate
            );

            return {
                dailyPoints: currentDayPointsEntry ? currentDayPointsEntry.points : 0
            };
        };

        const [
            currentMonthProgress,
            previousMonthProgress,
            overallProgress,
            dailyProgress,
            currentMonthAssessment,
            previousMonthAssessment,
            overallAssessment,
            dailyAssessment,
            currentMonthLoginData,
            previousMonthLoginData,
            yearlyLoginData,
            dailyLoginData,
            currentMonthRewardPoints,
            previousMonthRewardPoints,
            yearlyRewardPoints,
            dailyRewardPoints
        ] = await Promise.all([
            getCurrentMonthProgress(),
            getPreviousMonthProgress(),
            calculateOverallProgress(),
            getDailyProgressData(),
            getMonthAssessmentCount(currentMonthYear),
            getMonthAssessmentCount(previousMonthYear),
            getOverallAssessmentCount(),
            getDailyAssessmentCount(),
            getCurrentMonthLoginData(),
            getPreviousMonthLoginData(),
            getYearlyLoginData(),
            getDailyLoginData(),
            getCurrentMonthRewardPoints(),
            getPreviousMonthRewardPoints(),
            getYearlyRewardPoints(),
            getDailyRewardPoints()
        ]);

        return res.status(201).json({
            statusCode: 201,
            status: "success",
            message: "Student statistics retrieved successfully",
            data: {
                progress: {
                    currentMonthprogress: {
                        month: moment(currentMonthStart).format('MMMM YYYY'),
                        count: currentMonthProgress.count,
                        percentage: currentMonthProgress.percentage
                    },
                    overallProgress: {
                        percentage: overallProgress.percentage,
                        scoreOutOf10: overallProgress.scoreOutOf10
                    },
                    previousoverallProgress: {
                        percentage: previousMonthProgress.percentage,
                        scoreOutOf10: previousMonthProgress.scoreOutOf10
                    },
                    dailyProgress: {
                        date: currentDate,
                        assessmentCount: dailyProgress.assessmentCount,
                        progressdayPercentage: dailyProgress.progressdayPercentage
                    }
                },
                Assessment: {
                    currentMonthAssessment: {
                        month: moment(currentMonthStart).format('MMMM YYYY'),
                        monthAssessmentCount: currentMonthAssessment.count
                    },
                    overallAssessment: {
                        totalTestsAssement: overallAssessment.totalTestsAssement,
                        scoreOutAssementOf10: overallAssessment.scoreOutAssementOf10
                    },
                    previousoverallAssessment: {
                        month: moment(previousMonthStart).format('MMMM YYYY'),
                        monthAssessmentCount: previousMonthAssessment.count
                    },
                    dailyAssessment: {
                        date: currentDate,
                        assessmentCount: dailyAssessment.assessmentCount
                    }
                },
                LoginActivity: {
                    currentMonthWorkingHours: {
                        month: moment(currentMonthStart).format('MMMM YYYY'),
                        monthly_working_hours: currentMonthLoginData.display_hours
                    },
                    overallWorkingHours: {
                        display_hours: yearlyLoginData.display_hours,
                        scoreOutOf10: yearlyLoginData.scoreOutOf10
                    },
                    previousoverallWorkingHours: {
                        percentage: previousMonthLoginData.percentage,
                        scoreOutOf10: previousMonthLoginData.scoreOutOf10
                    },
                    dailyWorkingHours: {
                        date: currentDate,
                        display_hours: dailyLoginData.display_hours
                    }
                },
                RewardPoint: {
                    currentMonthRewardPoints: {
                        month: moment(currentMonthStart).format('MMMM YYYY'),
                        monthlyPoints: currentMonthRewardPoints.points
                    },
                    overallRewardPoints: {
                        totalPoints: yearlyRewardPoints.totalPoints,
                        scoreOutOf10: yearlyRewardPoints.scoreOutOf10
                    },
                    previousoverallRewardPoints: {
                        percentage: previousMonthRewardPoints.percentage,
                        scoreOutOf10: previousMonthRewardPoints.scoreOutOf10
                    },
                    dailyRewardPoints: {
                        date: currentDate,
                        dailyPoints: dailyRewardPoints.dailyPoints
                    }
                }
            }
        });

    } catch (error) {
        return res.status(500).json({
            statusCode: 500,
            status: "error",
            message: error.message 
        });
    }
};



export const getMonthlyProgress = async (req, res) => {
    try {
        const { studentId, month, year } = req.body;

    
        if (!studentId) {
            return res.status(400).json({
                statusCode: 400,
                status: "error",
                message: "Student ID is required.",
            });
        }

  
        const student = await Student.findById(studentId)
            .populate("student_grade_name")
            .populate("role_id", "role_name");

        if (!student) {
            return res.status(404).json({
                statusCode: 404,
                status: "error",
                message: "Student not found.",
            });
        }


        const selectedMonth = month ? parseInt(month, 10) : new Date().getMonth() + 1;
        const selectedYear = year ? parseInt(year, 10) : new Date().getFullYear();

  
        if (isNaN(selectedMonth) || selectedMonth < 1 || selectedMonth > 12) {
            return res.status(400).json({
                statusCode: 400,
                status: "error",
                message: "Invalid month. Month must be between 1 and 12.",
            });
        }

        if (isNaN(selectedYear) || selectedYear < 2000 || selectedYear > new Date().getFullYear() + 1) {
            return res.status(400).json({
                statusCode: 400,
                status: "error",
                message: "Invalid year.",
            });
        }

        const monthYear = `${String(selectedMonth).padStart(2, '0')}-${selectedYear}`;

      
        const monthNames = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];
        const monthName = monthNames[selectedMonth - 1];
        const displayMonth = `${monthName} ${selectedYear}`;

       
        const monthlyData = await TestResponse.aggregate([
            {
                $match: {
                    studentId: studentId.toString(),
                    monthYear: monthYear,
                },
            },
            {
                $group: {
                    _id: null,
                    count: { $sum: 1 },
                    totalObtained: { $sum: "$obtainedMarks" },
                    totalPossible: { $sum: "$totalMarks" },
                },
            },
            {
                $project: {
                    _id: 0,
                    count: 1,
                    percentage: {
                        $cond: {
                            if: { $eq: ["$totalPossible", 0] },
                            then: 0,
                            else: {
                                $round: [
                                    { $multiply: [{ $divide: ["$totalObtained", "$totalPossible"] }, 100] },
                                    2
                                ],
                            },
                        },
                    },
                },
            },
        ]);

        const result = monthlyData.length > 0
            ? { month: displayMonth, ...monthlyData[0] }
            : { month: displayMonth, count: 0, percentage: 0 };

        return res.status(201).json({
            statusCode: 201,
            status: "success",
            message: "Monthly progress retrieved successfully",
            data: {
                currentMonth: result,
            },
        });
    } catch (error) {
        return res.status(500).json({
            statusCode: 500,
            status: "error",
            message: error.message || "An error occurred while fetching monthly progress",
        });
    }
};



const aggregateGraphData = async (studentId, timeFormat, month, year, includePreviousDays = false) => {
  try {
    const matchStage = { 
      studentId: new mongoose.Types.ObjectId(studentId),
      logout_time_rtc: { $exists: true } 
    };


    const selectedMonth = parseInt(month);
    const selectedYear = parseInt(year);

    let startDate = moment(`${selectedYear}-${selectedMonth}-01`, "YYYY-MM-DD").startOf('day');
    

    const currentDay = moment().date();
    if (includePreviousDays && currentDay === 1 && moment().month() + 1 === selectedMonth && moment().year() === selectedYear) {
      startDate = moment().subtract(2, 'days').startOf('day');
    }
    

    const isCurrentMonth = (moment().month() + 1 === selectedMonth && moment().year() === selectedYear);
    const endDate = isCurrentMonth 
      ? moment() 
      : moment(`${selectedYear}-${selectedMonth}-01`, "YYYY-MM-DD").endOf('month');
    

    matchStage.login_time_rtc = {
      $gte: startDate.toDate(),
      $lte: endDate.endOf('day').toDate()
    };

    const data = await LoginActivity.aggregate([
      { $match: matchStage },
      {
        $project: {
          studentId: 1,
          login_time_rtc: 1,
          logout_time_rtc: 1,
          duration_minutes: 1,
          formattedDate: {
            $dateToString: { 
              format: timeFormat, 
              date: "$login_time_rtc" 
            },
          },
        },
      },
      {
        $group: {
          _id: "$formattedDate",
          totalMinutes: { $sum: "$duration_minutes" },
        },
      },
      {
        $project: {
          date: "$_id",
          totalMinutes: 1,
        },
      },
      { $sort: { date: 1 } },
    ]);

    return fillMissingDates(data, month, year, includePreviousDays);
  } catch (error) {
    return [];
  }
};

const fillMissingDates = (data, month, year, includePreviousDays = false) => {
  const filledData = [];
  
  const selectedMonth = parseInt(month);
  const selectedYear = parseInt(year);
  

  let startDate = moment(`${selectedYear}-${selectedMonth}-01`, "YYYY-MM-DD");
  let startDay = 1;

  const currentDay = moment().date();
  const isCurrentMonth = (moment().month() + 1 === selectedMonth && moment().year() === selectedYear);
  
  if (includePreviousDays && currentDay === 1 && isCurrentMonth) {
   
    startDate = moment().subtract(2, 'days');
    startDay = -1;
  }
  

  const endDay = isCurrentMonth 
    ? parseInt(moment().format('D')) 
    : startDate.clone().endOf('month').date();
  
  const formatMinutesToTime = (minutes) => {
    if (!minutes) return "0:00";
    const hrs = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    return `${hrs}:${mins.toString().padStart(2, '0')}`;
  };

         
  if (includePreviousDays && currentDay === 1 && isCurrentMonth) {
    for (let offsetDay = -2; offsetDay <= 0; offsetDay++) {
      const currentDate = moment().add(offsetDay, 'days');
      const formattedDate = currentDate.format("YYYY-MM-DD");
      const existingEntry = data.find((item) => item.date === formattedDate);
      
      filledData.push({
        date: formattedDate,
        day: currentDate.date(),
        month: currentDate.format("MMM"),
        year: currentDate.year(),
        dayOfWeek: currentDate.format("ddd"),
        totalTime: formatMinutesToTime(existingEntry ? existingEntry.totalMinutes : 0),
        isPreviousMonth: currentDate.month() + 1 !== selectedMonth
      });
    }
  }


  for (let day = 1; day <= endDay; day++) {
    const currentDate = moment(`${selectedYear}-${selectedMonth}-${day}`, "YYYY-MM-DD");
    const formattedDate = currentDate.format("YYYY-MM-DD");
    const existingEntry = data.find((item) => item.date === formattedDate);
    
    filledData.push({
      date: formattedDate,
      day: day,
      month: currentDate.format("MMM"),
      year: selectedYear,
      dayOfWeek: currentDate.format("ddd"),
      totalTime: formatMinutesToTime(existingEntry ? existingEntry.totalMinutes : 0),
      isPreviousMonth: false
    });
  }

  return filledData;
};

const getMonthNumber = (monthName) => {
  return new Date(`${monthName} 1, 2000`).getMonth() + 1; // Jan = 1
};

const getMonthAbbr = (monthNum) => {
  return new Date(2000, monthNum - 1).toLocaleString('default', { month: 'short' });
};
 
const getDayName = (date) => {
  return date.toLocaleDateString('en-US', { weekday: 'long' });
};

export const getGraphData = async (req, res) => {
  try {
     const { month, year, userId } = req.body;
  
     if (!month || !year || !userId) {
       return res.status(400).json({ error: 'Month, year and userId are required' });
     }
  
     const monthNumber = getMonthNumber(month);
     if (!monthNumber) {
       return res.status(400).json({ error: 'Invalid month name' });
     }
  
     const today = new Date();
     const isCurrentMonth = today.getFullYear() === year && (today.getMonth() + 1) === monthNumber;
     const daysInMonth = isCurrentMonth ? today.getDate() : new Date(year, monthNumber, 0).getDate();
  
     const userActivity = await userActivityModel.findOne({ userId });
     if (!userActivity) {
       return res.status(404).json({ error: 'User activity not found' });
     }
  
     const monthlyData = [];
  
     for (let day = 1; day <= daysInMonth; day++) {
       const dateKey = `${year}-${monthNumber.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
       const sessions = userActivity.dates.get(dateKey) || [];
  
       let totalMinutes = 0;
       for (let session of sessions) {
         const start = new Date(session.startTime);
         const end = new Date(session.endTime);
         const diff = (end - start) / 1000 / 60;
         if (diff > 0) totalMinutes += diff;
       }
  
       const currentDate = new Date(year, monthNumber - 1, day);
  
       monthlyData.push({
         date: dateKey,
         day,
         month: getMonthAbbr(monthNumber),
         year,
         dayOfWeek: getDayName(currentDate),
         totalTime: +(totalMinutes / 60).toFixed(2),
       });
     }
  
    return res.json({
       statusCode: 201,
       data: monthlyData
     });
   } catch (error) {
     console.error('Error fetching monthly activity:', error);
    return res.status(500).json({ error: 'Internal server error' });
   }
};


export const getTestPerformance = async (req, res) => {
  try {
    const { studentId } = req.body;

   
    if (!studentId) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Student ID is required.",
      });
    }

  
    const studentDetails = await Student.findById(studentId);
    if (!studentDetails) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Student not found",
      });
    }

   
    let testResponse = await TestResponse.find({ studentId }).lean();

    if (!testResponse.length) {
      return res.status(404).json({
        status: 404,
        success: false,
        message: "No test performances found for this student.",
      });
    }

   
    const subjectIds = testResponse.map((test) => test.subjectId);
    const chapterIds = testResponse.map((test) => test.chapterId);


    const subjects = await subject_model.find(
      { _id: { $in: subjectIds } },
      { _id: 1, title: 1 }
    ).lean();

 
    const chapters = await SubjectChapter.find(
      { _id: { $in: chapterIds } },
      { _id: 1, chapterNumber: 1, chapterName: 1 }
    ).lean();


    const subjectMap = Object.fromEntries(
      subjects.map((sub) => [sub._id.toString(), sub])
    );
    const chapterMap = Object.fromEntries(
      chapters.map((chap) => [chap._id.toString(), chap])
    );


    testResponse = testResponse.map((test) => {
      return {
        ...test,
        progress: test.progress, 
        subjectId: subjectMap[test.subjectId.toString()] || test.subjectId,
        chapterId: chapterMap[test.chapterId?.toString()] || test.chapterId,
      };
    });

  
    const allQuestionIds = testResponse.flatMap((test) =>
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

  
    const questionsMap = {};
    questionDocs.forEach((q) => {
      questionsMap[q.questionId] = q;
    });


    for (let test of testResponse) {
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
      data: testResponse, 
    });
  } catch (error) {
    
    return res.status(500).json({
      status: 500,
      success: false,
      message: "Internal Server Error",
      error : error.message
    });
  }
};



export const getTopStudentsByBoardAndGrade = async (req, res) => {
  try {
    const { boardId, gradeId, studentId } = req.body;
    let { page = 1, limit = 10 } = req.body;

    page = parseInt(page) || 1;
    limit = parseInt(limit) || 10;
    const skip = (page - 1) * limit;

    if (!boardId || !mongoose.Types.ObjectId.isValid(boardId)) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "Invalid board ID format",
      });
    }

    if (gradeId && gradeId !== "all" && !mongoose.Types.ObjectId.isValid(gradeId)) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "Invalid grade ID format",
      });
    }

    if (studentId && !mongoose.Types.ObjectId.isValid(studentId)) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "Invalid student ID format",
      });
    }

    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December",
    ];
    const readableMonth = monthNames[now.getMonth()];
    const readableYear = now.getFullYear();

    const matchConditions = [
      { "monthlyPoints.timeKey": currentMonth },
      { "student.student_board_id": boardId },
    ];
    if (gradeId && gradeId !== "all") {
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
          studentId: "$student._id",
          name: {
            $concat: [
              { $ifNull: ["$student.student_name", ""] },
              " ",
              "$student.student_last_name",
            ],
          },
          profileImage: { $concat: [profile.path, "$student.student_profile_img"] },
          board: "$student.student_board_name",
          grade: "$student.student_grade_name",
          school: "$student.school_name",
          points: "$monthlyPoints.points",
          totalRedeemedAmountINR: {
            $ifNull: ["$rewardTransaction.totalRedeemedAmountINR", 0],
          },
        },
      },
      { $sort: { points: -1 } },
    ]);

    if (studentId) {
      const studentExists = allStudents.some(s => s.studentId.toString() === studentId.toString());

      if (!studentExists) {
        const studentData = await Student.findById(studentId).lean();
        const transaction = await RewardTransaction.findOne({ studentId }).lean();

        if (
          studentData &&
          studentData.student_board_id.toString() === boardId &&
          (gradeId === "all" || studentData.student_grade_id.toString() === gradeId)
        ) {
          allStudents.push({
            studentId: studentData._id,
            name: `${studentData.student_name || ""} ${studentData.student_last_name || ""}`.trim(),
            profileImage: `${profile.path}${studentData.student_profile_img || ""}`,
            board: studentData.student_board_name || "",
            grade: studentData.student_grade_name || "",
            school: studentData.school_name || "",
            points: 0,
            totalRedeemedAmountINR: transaction?.totalRedeemedAmountINR || 0,
          });
        }
      }
    }

    // Rank Calculation: Handle duplicates and rank increment
    let currentRank = 1;
    let previousPoints = null;
    let duplicateCount = 0;
    let requestedStudentRank = null;

    const rankedStudents = allStudents.map((student, index) => {
      if (student.points === previousPoints) {
        duplicateCount++;
      } else {
        currentRank += duplicateCount;
        duplicateCount = 1;
      }

      previousPoints = student.points;

      if (student.studentId.toString() === studentId?.toString()) {
        requestedStudentRank = currentRank;
      }

      return { ...student, rank: currentRank };
    });

    // Pagination Logic
    const totalRecords = rankedStudents.length;
    const totalPages = Math.ceil(totalRecords / limit);
    let paginatedResults;

    if (studentId) {
      const requestedStudent = rankedStudents.find(
        s => s.studentId.toString() === studentId.toString()
      );

      let normalPageResults = rankedStudents.slice(skip, skip + limit);
      normalPageResults = normalPageResults.filter(
        s => s.studentId.toString() !== studentId.toString()
      );

      if (page === 1 && requestedStudent) {
        paginatedResults = [requestedStudent, ...normalPageResults.slice(0, limit - 1)];
      } else {
        paginatedResults = normalPageResults;
      }
    } else {
      paginatedResults = rankedStudents.slice(skip, skip + limit);
    }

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
      data: paginatedResults,
      requestedStudentRank,
      filters: {
        boardId,
        gradeId: gradeId || "all",
        requestedStudentId: studentId || null,
      },
    });
  } catch (error) {

    res.status(500).json({
      success: false,
      statusCode: 500,
      message: "Failed to retrieve top students",
      error: error.message,
    });
  }
};

// Parent Profile Data 
export const getParentProfile = async (req, res) => {
  try {
    const cognitoSub = req.userId;
  

    const parent = await Parent.findOne({ cognito_sub: cognitoSub })
      .populate('role', 'role_name') // Adjust to match Roles schema
      .populate('linkedStudents.studentId') // Populate all Student fields
      .select('-__v');

    if (!parent) {

      return res.status(404).json({
        status: 'error',
        statusCode: 404,
        message: 'Parent profile not found',
      });
    }

  
    const invalidStudents = parent.linkedStudents.filter((ls) => !ls.studentId);
    if (invalidStudents.length > 0) {

      return res.status(500).json({
        status: 'error',
        statusCode: 500,
        message: 'Invalid student references in parent profile',
      });
    }

  
    parent.linkedStudents = parent.linkedStudents.map((ls) => ({
      studentId: ls.studentId, 
      studentName: ls.studentId.student_name + (ls.studentId.student_last_name ? ` ${ls.studentId.student_last_name}` : ''),
      studentEmail: ls.studentId.student_email,
      studentPhone: ls.studentId.student_mobile_number,
    }));

   

    return res.status(201).json({
      status: 'success',
      statusCode: 201,
      message: 'Profile retrieved successfully',
      data: parent,
    });
  } catch (error) {
   
    return res.status(500).json({
      status: 'error',
      statusCode: 500,
      message: 'Server error while fetching profile',
      error: error.message,
    });
  }
};


export const get_student_reward_points = async (req, res) => {
  const { studentId } = req.body

  if(!studentId){
    return res.status(400).json({
      statusCode : 400,
      message : "Student id is required"
    })
  }

  try {
     const reward = await rewardPoints.findOne({
    studentId : studentId
  })

  if(!reward){
    return res.status(400).json({
      statusCode : 400,
      message : "No reward point history found"
    })
  }

  return res.status(200).json({
      statusCode : 201,
      message : "Reward point history found",
      data : reward 
    })
  } catch (error) {
    return res.status(500).json({
      statusCode : 500,
      message : "SOmething went wrong",
      error : process.env.NODE_ENV === "development" ? error.message : ""
    })
  }

 

}

function convertToIST(date) {
  return new Date(date.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
}

function formatHoursAndMinutes(decimalHours) {
  const hours = Math.floor(decimalHours);
  const minutes = Math.round((decimalHours - hours) * 60);
  return { hours, minutes };
}

export const getStudentActivitySummary = async (req, res) => {
  try {
    const { userId } = req.body;
 
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }
 
    const today = convertToIST(new Date());
 

    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth() + 1;
    const daysInMonth = today.getDate();
    const maxHoursThisMonth = daysInMonth * 24;
 
 

    const userActivity = await userActivityModel.findOne({ userId });
    if (!userActivity) {
      return res.status(404).json({ error: 'User activity not found' });
    }
 

    // ====== Current Month Activity Time ======
    let currentMonthTotalMinutes = 0;
    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = `${currentYear}-${currentMonth.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
      const sessions = userActivity.dates.get(dateKey) || [];
 
      for (let session of sessions) {
        const start = new Date(session.startTime);
        const end = new Date(session.endTime);
        const diff = (end - start) / 1000 / 60;
        if (diff > 0) currentMonthTotalMinutes += diff;
      }
    }
 
    const currentMonthTotalHours = +(currentMonthTotalMinutes / 60).toFixed(2);
    const currentMonthUtilization = +(currentMonthTotalHours / maxHoursThisMonth).toFixed(4);
 

    const monthKey = `${currentYear}-${currentMonth.toString().padStart(2, '0')}`;
    const currentDateKey = `${monthKey}-${today.getDate().toString().padStart(2, '0')}`;
    // ====== Daily Reward Check ======
    const alreadyDailyRewarded = await rewardPoints.findOne({
      studentId: userId,
      otherActivities: {
        $elemMatch: {
          activityName: { $in: ["Early Bird", "Evening Hustler"] },
          date: currentDateKey,
        },
      },
    });

    if (!alreadyDailyRewarded) {
      const alreadyMorningRewarded = await rewardPoints.findOne({
        studentId: userId,
        otherActivities: {
          $elemMatch: {
            activityName: "Early Bird",
            date: currentDateKey,
          },
        },
      });
 

      const alreadyEveningRewarded = await rewardPoints.findOne({
        studentId: userId,
        otherActivities: {
          $elemMatch: {
            activityName: "Evening Hustler",
            date: currentDateKey,
          },
        },
      });


         if (alreadyDailyRewarded || alreadyEveningRewarded) {
      await sendNotification(
        userId,
        "Student",
        "🎉 New Reward",
        "Early Login Reward",
        "🎉 You’ve done early logins and earned 20 reward points!"
      );
    }
      
 
      const sessions = userActivity.dates.get(currentDateKey) || [];
 
      let rewardedMorning = false;
      let rewardedEvening = false;
 
      for (let session of sessions) {
        const start = convertToIST(new Date(session.startTime));
        const end = convertToIST(new Date(session.endTime));
 

        const earlyStart = new Date(today);
        earlyStart.setHours(6, 30, 0, 0);
        const earlyEnd = new Date(today);
        earlyEnd.setHours(7, 0, 0, 0);
 

        const eveStart = new Date(today);
        eveStart.setHours(17, 30, 0, 0);
        const eveEnd = new Date(today);
        eveEnd.setHours(20, 0, 0, 0);
 
        const overlapsMorning = start < earlyEnd && end > earlyStart;
        const overlapsEvening = start < eveEnd && end > eveStart;
 

        if (overlapsMorning && !alreadyMorningRewarded && !rewardedMorning) {
          await rewardPoints.findOneAndUpdate(
            { studentId: userId },
            {
              $inc: { rewardPoints: 20 },
              $push: {
                otherActivities: {
                  activityName: "Early Bird",
                  title: "Active in Morning Slot",
                  date: currentDateKey,
                  points: 20,
                },
              },
            },
            { new: true, upsert: true }
          );
          rewardedMorning = true;
        }
 

        if (overlapsEvening && !alreadyEveningRewarded && !rewardedEvening) {
          await rewardPoints.findOneAndUpdate(
            { studentId: userId },
            {
              $inc: { rewardPoints: 20 },
              $push: {
                otherActivities: {
                  activityName: "Evening Hustler",
                  title: "Active in Evening Slot",
                  date: currentDateKey,
                  points: 20,
                },
              },
            },
            { new: true, upsert: true }
          );
          rewardedEvening = true;
        }
 
        // break early if both are rewarded
        if (rewardedMorning && rewardedEvening) break;
      }
 
    }
 
 

        // ====== Monthly 60H Reward ======
    if (currentMonthTotalHours >= 60) {
      const alreadyRewarded = await rewardPoints.findOne({
        studentId: userId,
        otherActivities: {
          $elemMatch: {
            activityName: "Consistency Champion",
            date: monthKey,
          },
        },
      });
 

      if (!alreadyRewarded) {
        await rewardPoints.findOneAndUpdate(
          { studentId: userId },
          {
            $inc: { rewardPoints: 500 },
            $push: {
              otherActivities: {
                activityName: "Consistency Champion",
                title: "60H active per month",
                date: monthKey,
                points: 500,
              },
            },
          },
          { new: true, upsert: true }
        );
      }
    }
 

    // ====== Previous Month Stats ======
    const prevMonthDate = new Date(currentYear, currentMonth - 2);
    const prevMonth = prevMonthDate.getMonth() + 1;
    const prevYear = prevMonthDate.getFullYear();
    const prevDays = new Date(prevYear, prevMonth, 0).getDate();
    const maxHoursLastMonth = prevDays * 24;
 
    let previousMonthTotalMinutes = 0;
    for (let day = 1; day <= prevDays; day++) {
      const prevDateKey = `${prevYear}-${prevMonth.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
      const sessions = userActivity.dates.get(prevDateKey) || [];
 
      for (let session of sessions) {
        const start = new Date(session.startTime);
        const end = new Date(session.endTime);
        const diff = (end - start) / 1000 / 60;
        if (diff > 0) previousMonthTotalMinutes += diff;
      }
    }
 
    const previousMonthTotalHours = +(previousMonthTotalMinutes / 60).toFixed(2);
    const previousMonthUtilization = +(previousMonthTotalHours / maxHoursLastMonth).toFixed(4);
    const growthFromAverage = +((currentMonthUtilization - previousMonthUtilization) * 100).toFixed(2);
 
    const formattedCurrent = formatHoursAndMinutes(currentMonthTotalHours);
    const formattedPrevious = formatHoursAndMinutes(previousMonthTotalHours);
 
    return res.json({
      statusCode: 201,
      message: 'Activity summary retrieved successfully',
      summary: {
        currentMonthTotalHours: `${formattedCurrent.hours}h ${formattedCurrent.minutes}m`,
        previousMonthTotalHours: `${formattedPrevious.hours}h ${formattedPrevious.minutes}m`,
        maxHoursThisMonth,
        maxHoursLastMonth,
        currentMonthUtilization: +(currentMonthUtilization * 100).toFixed(2),
        previousMonthUtilization: +(previousMonthUtilization * 100).toFixed(2),
        growthFromAverage,
      },
    });
  } catch (error) {
    console.error('Error fetching activity summary:', error);
  return  res.status(500).json({ error: 'Internal server error' });
  }
};



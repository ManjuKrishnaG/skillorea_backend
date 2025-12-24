
import moment from "moment-timezone";
import LoginActivity from "../../models/login_activity/loginactivityModel.js"
import RewardPoints from "../../models/Test_Model/rewardPoints.js";
import Student from "../../models/student_models/studentModel.js";
import TestResponse from "../../models/Test_Model/StudentTestResponse.js";



export const dashboardWidgets = async (req, res) => {
    try {
        const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
        const sub = req.user.sub;

        if (!token) {
            throw new Error("No access token found. User is not logged in.");
        }

        const student = await Student.findOne({ cognito_sub: sub })
            .populate("student_grade_name")
            .populate("role_id", "role_name");

        const studentId = student._id;
        const { date } = req.body;

        if (!date) {
            return res.status(400).json({
                statusCode: 400,
                status: "error",
                message: "Date is required in YYYY-MM-DD format."
            });
        }

        if (!moment(date, "YYYY-MM-DD", true).isValid()) {
            return res.status(400).json({
                statusCode: 400,
                status: "error",
                message: "Invalid date format. Please use YYYY-MM-DD."
            });
        }

        const currentDate = moment(date).format('YYYY-MM-DD');
        const currentDay = moment(date).date();
        const currentMonth = moment(date).month() + 1; 
        const currentYear = moment(date).year();
        const currentMonthYear = moment(date).format('MM-YYYY');
        const currentMonthStart = moment.tz(date, "Asia/Kolkata").startOf('month').toDate();
        const currentMonthEnd = moment.tz(date, "Asia/Kolkata").endOf('month').toDate();
        
        // Calculate previous month dates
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
        const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
        const sub = req.user.sub;

        if (!token) {
            return res.status(401).json({
                statusCode : 401,
                message : "Unauthorized",
                forceLogout : true
            })
        }

        const student = await Student.findOne({ cognito_sub: sub })
            .populate("student_grade_name")
            .populate("role_id", "role_name");

        const studentId = student._id;
        
      
        const { month, year } = req.body;
        
      
        const selectedMonth = month ? parseInt(month, 10) : new Date().getMonth() + 1;
        const selectedYear = year ? parseInt(year, 10) : new Date().getFullYear();
        
           
        // Validate month and year
        if (isNaN(selectedMonth) || selectedMonth < 1 || selectedMonth > 12) {
            return res.status(400).json({
                statusCode: 400,
                status: "error",
                message: "Invalid month. Month must be between 1 and 12."
            });
        }

        if (isNaN(selectedYear) || selectedYear < 2000 || selectedYear > new Date().getFullYear() + 1) {
            return res.status(400).json({
                statusCode: 400,
                status: "error",
                message: "Invalid year."
            });
        }

  
        const monthYear = `${String(selectedMonth).padStart(2, '0')}-${selectedYear}`;
    
        // console.log("Month year", monthYear)
        // Get the month name for display
        const monthNames = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];
        const monthName = monthNames[selectedMonth - 1];
        const displayMonth = `${monthName} ${selectedYear}`;
        
        // Aggregate data for the selected month
        const monthlyData = await TestResponse.aggregate([
            {
                $match: {
                    studentId: studentId.toString(),
                    monthYear: monthYear
                }
            },
            {
                $group: {
                    _id: null,
                    count: { $sum: 1 },
                    totalObtained: { $sum: "$obtainedMarks" },
                    totalPossible: { $sum: "$totalMarks" }
                }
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
                                ]
                            }
                        }
                    }
                }
            }
        ]);



        const result = monthlyData.length > 0 
            ? { month: displayMonth, ...monthlyData[0] } 
            : { month: displayMonth, count: 0, percentage: 0 };

        return res.status(201).json({
            statusCode: 201,
            status: "success",
            message: "Monthly progress retrieved successfully",
            data: {
                currentMonth: result
            }
        });

    } catch (error) {
    
        return res.status(500).json({
            statusCode: 500,
            status: "error",
            message: error.message || "An error occurred while fetching monthly progress"
        });
    }
};
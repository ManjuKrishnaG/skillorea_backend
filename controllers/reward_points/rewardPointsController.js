import studentModel from "../../models/student_models/studentModel.js";
import rewardPoints from "../../models/Test_Model/rewardPoints.js";
import TestResponse from "../../models/Test_Model/StudentTestResponse.js";
import subject_model from "../../models/subject_model.js";

export const getRewardPointsHistory = async (req, res) => {
    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
    const { sub } = req.user;

    if (!token || !sub) {
        return res.status(401).json({
            statusCode: 401,
            forceLogout: true,
            message: "No token provided",
        });
    }

    try {
        // Set default timeframe to "all" to show all data
        const { currentPage = 1, limit = 10, search = "", timeframe = "all", startDate, endDate } = req.body;

        const student = await studentModel.findOne({ cognito_sub: sub }).lean();
        if (!student) {
            return res.status(400).json({
                statusCode: 400,
                message: "No student details found",
            });
        }

        const studentId = student._id;
        const skip = (currentPage - 1) * limit;

        const [rewardDoc, testResponses] = await Promise.all([
            rewardPoints.findOne({ studentId: studentId }).lean(),
            TestResponse.find({ studentId: studentId.toString() })
                .populate('chapterId', 'subjectName chapterName')
                .lean()
        ]);
        
        if (!rewardDoc) {
            return res.status(404).json({
                statusCode: 404,
                message: "No reward points history found",
            });
        }

        let rewardActivities = rewardDoc.otherActivities || [];

        // Extract all unique subject IDs from test responses
        const subjectIds = [...new Set(testResponses
            .filter(test => test.subjectId && typeof test.subjectId === 'string')
            .map(test => test.subjectId)
        )];

        const subjects = await subject_model.find({ 
            _id: { $in: subjectIds } 
        }).select('_id title').lean();

        const subjectMap = {};
        subjects.forEach(subject => {
            subjectMap[subject._id.toString()] = subject.title;
        });

        const testActivities = testResponses.map(test => {
            let subjectName = 'Unknown Subject';
            if (test.subjectId && typeof test.subjectId === 'string') {
                subjectName = subjectMap[test.subjectId] || `Subject ID: ${test.subjectId}`;
            }

            // Get chapter name
            let chapterName = 'Unknown Chapter';
            if (test.chapterId && typeof test.chapterId === 'object') {
                chapterName = test.chapterId.chapterName || 'Unknown Chapter';
            }

            return {
                activityName: "Test",
                referenceId: test._id ? test._id.toString() : null,
                title: `${subjectName} - ${chapterName}`,
                date: test.date,
                points: test.obtainedRewardPoints || 0,
                _id: test._id ? test._id.toString() : `test-${Date.now()}-${Math.random()}`,
                testDetails: {
                    subjectName: subjectName,
                    chapterName: chapterName,
                    totalMarks: test.totalMarks || 0,
                    obtainedMarks: test.obtainedMarks || 0
                }
            };
        });

        let allActivities = [...rewardActivities, ...testActivities];

        // Apply search filter
        if (search && search.trim() !== "") {
            const regex = new RegExp(search, "i");
            allActivities = allActivities.filter(activity =>
                regex.test(activity.activityName) || 
                regex.test(activity.title) ||
                (activity.testDetails && regex.test(activity.testDetails.subjectName)) ||
                (activity.testDetails && regex.test(activity.testDetails.chapterName))
            );
        }

        const now = new Date();

        // Filter activities by timeframe - default to "all" (no filtering)
        if (timeframe !== "all") {
            allActivities = allActivities.filter(activity => {
                if (!activity.date) return false;
                
                const activityDate = new Date(activity.date);
                const timeDiff = now.getTime() - activityDate.getTime();
                const daysDiff = timeDiff / (1000 * 3600 * 24);

                switch (timeframe) {
                    case "today":
                        return daysDiff < 1;
                    case "week":
                        return daysDiff < 7;
                    case "month":
                        // Check if activity is in current month and year
                        return activityDate.getMonth() === now.getMonth() && 
                               activityDate.getFullYear() === now.getFullYear();
                    case "year":
                        return daysDiff < 365;
                    case "custom":
                        if (!startDate || !endDate) return false;
                        const start = new Date(startDate);
                        const end = new Date(endDate);
                        return activityDate >= start && activityDate <= end;
                    default:
                        return true;
                }
            });
        }

        // Sort activities by date (newest first)
        allActivities = allActivities.sort((a, b) => {
            const dateA = new Date(a.date || 0);
            const dateB = new Date(b.date || 0);
            return dateB - dateA;
        });

        // Pagination
        const totalActivities = allActivities.length;
        const totalPages = Math.ceil(totalActivities / limit);
        const paginatedActivities = allActivities.slice(skip, skip + limit);

        const formattedActivities = paginatedActivities.map(activity => {
            const activityDate = new Date(activity.date);
            const formattedDate = activityDate.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
            
            if (activity.activityName === "Test" && activity.testDetails) {
                return {
                    activityName: activity.activityName,
                    referenceId: activity.referenceId,
                    title: activity.title,
                    date: activity.date,
                    points: activity.points,
                    _id: activity._id,
                    formattedDate: formattedDate,
                    testDetails: {
                        subjectName: activity.testDetails.subjectName,
                        chapterName: activity.testDetails.chapterName,
                        totalMarks: activity.testDetails.totalMarks,
                        obtainedMarks: activity.testDetails.obtainedMarks
                    }
                };
            }
            
            return {
                activityName: activity.activityName,
                referenceId: activity.referenceId || null,
                title: activity.title,
                date: activity.date,
                points: activity.points,
                _id: activity._id,
                formattedDate: formattedDate
            };
        });

        const totalRewardPoints = rewardDoc.rewardPoints || 0;

        // For statistics, use ALL activities (not filtered)
        const totalActivitiesAll = [...rewardActivities, ...testActivities];
        const totalPointsFromActivities = totalActivitiesAll.reduce((sum, activity) => sum + (activity.points || 0), 0);

        const currentDayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const currentDayPoints = totalActivitiesAll
            .filter(activity => {
                if (!activity.date) return false;
                const activityDate = new Date(activity.date);
                const activityDayKey = `${activityDate.getFullYear()}-${String(activityDate.getMonth() + 1).padStart(2, '0')}-${String(activityDate.getDate()).padStart(2, '0')}`;
                return activityDayKey === currentDayKey;
            })
            .reduce((sum, activity) => sum + (activity.points || 0), 0);

        const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const currentMonthPoints = totalActivitiesAll
            .filter(activity => {
                if (!activity.date) return false;
                const activityDate = new Date(activity.date);
                const activityMonthKey = `${activityDate.getFullYear()}-${String(activityDate.getMonth() + 1).padStart(2, '0')}`;
                return activityMonthKey === currentMonthKey;
            })
            .reduce((sum, activity) => sum + (activity.points || 0), 0);

        const currentYearPoints = totalActivitiesAll
            .filter(activity => {
                if (!activity.date) return false;
                const activityDate = new Date(activity.date);
                return activityDate.getFullYear() === now.getFullYear();
            })
            .reduce((sum, activity) => sum + (activity.points || 0), 0);

        // For charts, use filtered data (based on timeframe)
        const dayWiseMap = {};
        allActivities.forEach(activity => {
            if (!activity.date) return;
            const activityDate = new Date(activity.date);
            const dayKey = `${activityDate.getFullYear()}-${String(activityDate.getMonth() + 1).padStart(2, '0')}-${String(activityDate.getDate()).padStart(2, '0')}`;
            dayWiseMap[dayKey] = (dayWiseMap[dayKey] || 0) + (activity.points || 0);
        });

        const dayWisePoints = Object.entries(dayWiseMap).map(([dateKey, points]) => {
            const [year, month, dayNum] = dateKey.split('-');
            const date = new Date(year, month - 1, dayNum);
            const monthName = date.toLocaleDateString('en-US', { month: 'long' });
            
            return {
                date: dateKey,
                formattedDate: `${monthName} ${dayNum}, ${year}`,
                points: points
            };
        }).sort((a, b) => new Date(b.date) - new Date(a.date));

        const monthWiseMap = {};
        allActivities.forEach(activity => {
            if (!activity.date) return;
            const activityDate = new Date(activity.date);
            const monthKey = `${activityDate.getFullYear()}-${String(activityDate.getMonth() + 1).padStart(2, '0')}`;
            monthWiseMap[monthKey] = (monthWiseMap[monthKey] || 0) + (activity.points || 0);
        });

        const monthWisePoints = Object.entries(monthWiseMap).map(([monthKey, points]) => {
            const [year, monthNum] = monthKey.split('-');
            const monthName = new Date(year, monthNum - 1).toLocaleDateString('en-US', { month: 'long' });
            return {
                month: monthKey,
                formattedMonth: `${monthName} ${year}`,
                points: points
            };
        }).sort((a, b) => new Date(b.month) - new Date(a.month));

        const yearWiseMap = {};
        allActivities.forEach(activity => {
            if (!activity.date) return;
            const activityDate = new Date(activity.date);
            const yearKey = `${activityDate.getFullYear()}`;
            yearWiseMap[yearKey] = (yearWiseMap[yearKey] || 0) + (activity.points || 0);
        });

        const yearWisePoints = Object.entries(yearWiseMap).map(([yearKey, points]) => ({
            year: yearKey,
            points: points
        })).sort((a, b) => parseInt(b.year) - parseInt(a.year));

        const activityBreakdown = allActivities.reduce((acc, activity) => {
            const type = activity.activityName;
            acc[type] = (acc[type] || 0) + (activity.points || 0);
            return acc;
        }, {});

        const currentMonthName = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

        return res.status(200).json({
            statusCode: 201,
            message: "Reward points history found",
            data: {
                studentId,
                totalRewardPoints: totalRewardPoints, 
                totalPointsFromActivities,
                currentDayPoints,
                currentMonthPoints,
                currentYearPoints,
                currentMonthName,
                totalActivities,
                totalPages,
                currentPage: currentPage.toString(),
                limit,
                timeframe,
                startDate,
                endDate,
                activities: formattedActivities,
                dayWisePoints,
                monthWisePoints,
                yearWisePoints,
                activityBreakdown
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



export const getRewardPointsHistoryParent = async (req, res) => {

    try {
        const { studentId,currentPage = 1, limit = 10, search = "", timeframe = "all", startDate, endDate } = req.body;
        console.log("stuf",studentId)
        const student = await studentModel.findById({ _id:studentId }).lean();
        if (!student) {
            return res.status(400).json({
                statusCode: 400,
                message: "No student details found",
            });
        }


        const skip = (currentPage - 1) * limit;

        // Get reward points and test responses separately
        const [rewardDoc, testResponses] = await Promise.all([
            rewardPoints.findOne({ studentId: studentId }).lean(),
            TestResponse.find({ studentId: studentId.toString() })
                .populate('chapterId', 'subjectName chapterName')
                .lean()
        ]);
        
        if (!rewardDoc) {
            return res.status(404).json({
                statusCode: 404,
                message: "No reward points history found",
            });
        }

        // Extract all unique subject IDs from test responses
        const subjectIds = [...new Set(testResponses
            .filter(test => test.subjectId && typeof test.subjectId === 'string')
            .map(test => test.subjectId)
        )];

        // Fetch all subjects in one query
        const subjects = await subject_model.find({ 
            _id: { $in: subjectIds } 
        }).select('_id title').lean();

        // Create a map for quick lookup
        const subjectMap = {};
        subjects.forEach(subject => {
            subjectMap[subject._id.toString()] = subject.title;
        });

        let filteredActivities = rewardDoc.otherActivities || [];
        const now = new Date();

        // Apply search filter to activities
        if (search && search.trim() !== "") {
            const regex = new RegExp(search, "i");
            filteredActivities = filteredActivities.filter(activity =>
                regex.test(activity.activityName) || regex.test(activity.title)
            );
        }

        // Process test responses into activity format
        const testActivities = testResponses.map(test => {
            // Get subject name from the subjectMap
            let subjectName = 'Unknown Subject';
            if (test.subjectId && typeof test.subjectId === 'string') {
                subjectName = subjectMap[test.subjectId] || `Subject ID: ${test.subjectId}`;
            }

            // Get chapter name
            let chapterName = 'Unknown Chapter';
            if (test.chapterId && typeof test.chapterId === 'object') {
                chapterName = test.chapterId.chapterName || 'Unknown Chapter';
            }

            return {
                activityName: "Test",
                title: `${subjectName} - ${chapterName}`,
                date: test.date,
                points: test.obtainedRewardPoints || 0,
                testDetails: {
                    subjectName: subjectName,
                    chapterName: chapterName,
                    totalMarks: test.totalMarks || 0,
                    obtainedMarks: test.obtainedMarks || 0
                }
            };
        });

        // Combine activities
        let allActivities = [...filteredActivities, ...testActivities];

        // Filter by timeframe if specified
        if (timeframe !== "all") {
            allActivities = allActivities.filter(activity => {
                if (!activity.date) return false;
                
                const activityDate = new Date(activity.date);
                const timeDiff = now.getTime() - activityDate.getTime();
                const daysDiff = timeDiff / (1000 * 3600 * 24);

                switch (timeframe) {
                    case "today":
                        return daysDiff < 1;
                    case "week":
                        return daysDiff < 7;
                    case "month":
                        return daysDiff < 30;
                    case "year":
                        return daysDiff < 365;
                    case "custom":
                        if (!startDate || !endDate) return false;
                        const start = new Date(startDate);
                        const end = new Date(endDate);
                        return activityDate >= start && activityDate <= end;
                    default:
                        return true;
                }
            });
        }

        // Sort all activities by date (latest first)
        allActivities = allActivities.sort((a, b) => {
            const dateA = new Date(a.date || 0);
            const dateB = new Date(b.date || 0);
            return dateB - dateA;
        });

        // Pagination logic
        const totalActivities = allActivities.length;
        const totalPages = Math.ceil(totalActivities / limit);
        const paginatedActivities = allActivities.slice(skip, skip + limit);

        // Format activities for response
        const formattedActivities = paginatedActivities.map(activity => {
            if (activity.activityName === "Test" && activity.testDetails) {
                return {
                    activityName: activity.activityName,
                    title: activity.title,
                    date: activity.date,
                    points: activity.points,
                    testDetails: {
                        subjectName: activity.testDetails.subjectName,
                        chapterName: activity.testDetails.chapterName,
                        totalMarks: activity.testDetails.totalMarks,
                        obtainedMarks: activity.testDetails.obtainedMarks
                    }
                };
            }
            return activity;
        });

        // Calculate points breakdown
        const currentDayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const currentYearKey = `${now.getFullYear()}`;

        const currentDayPoints = rewardDoc.dailyPoints?.find(day => day.timeKey === currentDayKey)?.points || 0;
        const currentMonthPoints = rewardDoc.monthlyPoints?.find(month => month.timeKey === currentMonthKey)?.points || 0;
        const currentYearPoints = rewardDoc.yearlyPoints?.find(year => year.timeKey === currentYearKey)?.points || 0;

        const dayWisePoints = rewardDoc.dailyPoints?.map(day => ({
            date: day.timeKey,
            points: day.points
        })).sort((a, b) => new Date(b.date) - new Date(a.date)) || [];

        const monthWisePoints = rewardDoc.monthlyPoints?.map(month => ({
            month: month.timeKey,
            points: month.points
        })).sort((a, b) => new Date(b.month) - new Date(a.month)) || [];

        const yearWisePoints = rewardDoc.yearlyPoints?.map(year => ({
            year: year.timeKey,
            points: year.points
        })).sort((a, b) => new Date(b.year) - new Date(a.year)) || [];

        const activityBreakdown = allActivities.reduce((acc, activity) => {
            const type = activity.activityName;
            acc[type] = (acc[type] || 0) + (activity.points || 0);
            return acc;
        }, {});

        return res.status(200).json({
            statusCode: 201,
            message: "Reward points history found",
            data: {
                studentId,
                totalRewardPoints: rewardDoc.rewardPoints || 0,
                currentDayPoints,
                currentMonthPoints,
                currentYearPoints,
                totalActivities,
                totalPages,
                currentPage,
                limit,
                timeframe,
                startDate,
                endDate,
                activities: formattedActivities,
                dayWisePoints,
                monthWisePoints,
                yearWisePoints,
                activityBreakdown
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
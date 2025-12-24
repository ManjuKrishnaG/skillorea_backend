import userActivityModel from "../models/login_activity/userActivityModel.js";
import studentModel from "../models/student_models/studentModel.js";
import rewardPoints from "../models/Test_Model/rewardPoints.js";
import sendNotification from "../config/notification.js"


function convertToIST(date) {
  return new Date(date.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
}


export const logUserActivity = async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: "Missing userId" });

    const now = new Date();
    const dateStr = now.toISOString().split("T")[0];
    let log = await userActivityModel.findOne({ userId });

    if (!log) {
      // First time user
      log = new userActivityModel({
        userId,
        dates: {
          [dateStr]: [{ startTime: now, endTime: now }],
        },
      });
    } else {
      const sessions = log.dates.get(dateStr) || [];

      if (sessions.length === 0) {
        sessions.push({ startTime: now, endTime: now });
      } else {
        const lastSession = sessions[sessions.length - 1];
        const lastEnd = new Date(lastSession.endTime);
        const diffMinutes = (now - lastEnd) / 60000;

        if (diffMinutes > 5) {
          sessions.push({ startTime: now, endTime: now });
        } else {
          lastSession.endTime = now;
        }
      }


      log.dates.set(dateStr, sessions);
    }

    await log.save();


   return res.status(201).json({
      statusCode: 201,
      message: "Activity recorded",
    });
  } catch (error) {
    console.error("Error logging user activity:", error);
   return res.status(500).json({
      statusCode: 500,
      message: "Internal Server Error",
    });
  }

};

 


export const getUserActivitySummary = async (req, res) => {
  try {
    const token = req.cookies.auth_token || req.headers.authorization?.split(" ")[1];
    const sub = req.user?.sub;

    if (!token || !sub) {
      return res.status(401).json({
        statusCode: 401,
        status: "error",
        message: "Authentication required"
      });
    }

    const student = await studentModel.findOne({ cognito_sub: sub });

    if (!student) {
      return res.status(400).json({
        statusCode: 400,
        message: "Student not found"
      });
    }

    const student_id = student?._id;
    const page = parseInt(req.body.page) || 1;
    const limit = parseInt(req.body.limit) || 10;

    // Set default timeframe to "month" to show current month only
    const { 
      timeframe = "all", 
      // search = "", 
      startDate, 
      endDate 
    } = req.body;

    const log = await userActivityModel.findOne({ userId: student_id });
    if (!log) return res.status(404).json({ error: "No activity found" });

    const result = [];
    let allDates = Array.from(log.dates.entries()).sort((a, b) => new Date(b[0]) - new Date(a[0]));

    // Object to store aggregated totals
    const aggregatedTotals = {
      dayWise: {},
      monthWise: {},
      yearWise: {},
      overallTotal: 0,
      workingDays: {
        dayWise: {},
        monthWise: {},
        yearWise: {},
        overallTotal: 0
      }
    };

    const normalizeDate = (dateStr) => {
      const d = new Date(dateStr);
      if (isNaN(d)) return null; 
      const year = d.getUTCFullYear();
      const month = String(d.getUTCMonth() + 1).padStart(2, "0");
      const day = String(d.getUTCDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
    };

    allDates = allDates
      .map(([dateStr, sessions]) => [normalizeDate(dateStr), sessions])
      .filter(([dateStr]) => dateStr !== null);

    // Apply timeframe filters - default to current month
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = String(now.getMonth() + 1).padStart(2, "0");
    const currentDay = String(now.getDate()).padStart(2, "0");
    const currentMonthKey = `${currentYear}-${currentMonth}`;
    const currentDayKey = `${currentYear}-${currentMonth}-${currentDay}`;

    if (timeframe !== "all") {
      let filterStartDate = null;
      let filterEndDate = null;

      switch (timeframe) {
        case "today":
          // Filter for current day only - compare day keys
          allDates = allDates.filter(([dateStr]) => {
            return dateStr === currentDayKey;
          });
          break;
          
        case "week":
          const weekAgo = new Date();
          weekAgo.setDate(now.getDate() - 7);
          filterStartDate = weekAgo.toISOString().split('T')[0];
          filterEndDate = now.toISOString().split('T')[0];
          break;
          
        case "month":
          // Filter for current month only - compare month keys
          allDates = allDates.filter(([dateStr]) => {
            const dateMonthKey = dateStr.substring(0, 7); // Get yyyy-mm
            return dateMonthKey === currentMonthKey;
          });
          break;
          
        case "year":
          const yearAgo = new Date();
          yearAgo.setFullYear(now.getFullYear() - 1);
          filterStartDate = yearAgo.toISOString().split('T')[0];
          filterEndDate = now.toISOString().split('T')[0];
          break;
          
        case "custom":
          if (startDate && endDate) {
            filterStartDate = new Date(startDate).toISOString().split('T')[0];
            filterEndDate = new Date(endDate).toISOString().split('T')[0];
          }
          break;
      }

      // Apply date range filter for other timeframes (except today and month which are already filtered)
      if (filterStartDate && filterEndDate && timeframe !== "today" && timeframe !== "month") {
        allDates = allDates.filter(([dateStr]) => {
          return dateStr >= filterStartDate && dateStr <= filterEndDate;
        });
      }
    }

    if (allDates.length === 0) {
      return res.status(200).json({
        statusCode: 201,
        message: "No sessions recorded for given filter.",
        result: [],
        totalCount: 0,
        totalPages: 0,
        currentPage: parseInt(page),
        limit: parseInt(limit),
        aggregatedTotals: {
          dayWise: {},
          monthWise: {},
          yearWise: {},
          overallTotal: 0,
          filteredTotal: 0,
          workingDays: {
            dayWise: {},
            monthWise: {},
            yearWise: {},
            overallTotal: 0
          }
        }
      }); 
    }

    const [latestDateStr, latestSessions] = allDates[0];

    const formatUtcTime = (date) => date.toISOString().substr(11, 8);

    // Track working days for each period
    const workingDaysTracker = {
      allDays: new Set(), // All unique days with activity
      monthDays: new Map(), // Month -> Set of days
      yearDays: new Map()   // Year -> Set of days
    };

    // Process each date and session to calculate totals
    for (const [dateStr, sessions] of allDates) {
      if (!Array.isArray(sessions) || sessions.length === 0) continue;

      const reversedSessions = [...sessions].reverse();
      let dayTotalMinutes = 0;
      let hasValidSession = false;

      // Extract year and month for aggregation
      const year = dateStr.substring(0, 4);
      const month = dateStr.substring(0, 7); // yyyy-mm

      for (let i = 0; i < reversedSessions.length; i++) {
        const session = reversedSessions[i];
        const start = new Date(session.startTime);
        const end = new Date(session.endTime);

        const isCurrentSession = dateStr === latestDateStr && i === 0;

        const startTimeFormatted = formatUtcTime(start);
        let endTimeFormatted = null;
        let durationStr = null;
        let durationMinutes = 0;

        if (!isCurrentSession) {
          durationMinutes = (end - start) / 60000;
          endTimeFormatted = formatUtcTime(end);
          durationStr =
            durationMinutes < 1
              ? `0m`
              : `${Math.floor(durationMinutes / 60)}h ${Math.floor(durationMinutes % 60)}m`;

          // Add to day total
          dayTotalMinutes += durationMinutes;
          hasValidSession = true;
        }

        result.push({
          date: dateStr,
          startTime: startTimeFormatted,
          endTime: isCurrentSession ? null : endTimeFormatted,
          duration: isCurrentSession ? null : durationStr,
          durationMinutes: isCurrentSession ? 0 : durationMinutes
        });
      }

      // Update aggregated totals and working days
      if (hasValidSession) {
        // Track working days
        workingDaysTracker.allDays.add(dateStr);
        
        // Track month-wise days
        if (!workingDaysTracker.monthDays.has(month)) {
          workingDaysTracker.monthDays.set(month, new Set());
        }
        workingDaysTracker.monthDays.get(month).add(dateStr);
        
        // Track year-wise days
        if (!workingDaysTracker.yearDays.has(year)) {
          workingDaysTracker.yearDays.set(year, new Set());
        }
        workingDaysTracker.yearDays.get(year).add(dateStr);

        // Update time totals
        aggregatedTotals.dayWise[dateStr] = (aggregatedTotals.dayWise[dateStr] || 0) + dayTotalMinutes;
        aggregatedTotals.monthWise[month] = (aggregatedTotals.monthWise[month] || 0) + dayTotalMinutes;
        aggregatedTotals.yearWise[year] = (aggregatedTotals.yearWise[year] || 0) + dayTotalMinutes;
        aggregatedTotals.overallTotal += dayTotalMinutes;
      }
    }

    // Convert minutes to readable format for aggregated totals
    const convertMinutesToReadable = (minutes) => {
      const hours = Math.floor(minutes / 60);
      const mins = Math.floor(minutes % 60);
      return `${hours}h ${mins}m`;
    };

    // Calculate working days counts
    aggregatedTotals.workingDays.overallTotal = workingDaysTracker.allDays.size;
    
    // Day-wise working days (each day is 1 if it has activity)
    workingDaysTracker.allDays.forEach(dateStr => {
      aggregatedTotals.workingDays.dayWise[dateStr] = 1;
    });
    
    // Month-wise working days
    workingDaysTracker.monthDays.forEach((daysSet, month) => {
      aggregatedTotals.workingDays.monthWise[month] = daysSet.size;
    });
    
    // Year-wise working days
    workingDaysTracker.yearDays.forEach((daysSet, year) => {
      aggregatedTotals.workingDays.yearWise[year] = daysSet.size;
    });

    // Format the aggregated totals for response
    const formattedAggregatedTotals = {
      dayWise: Object.fromEntries(
        Object.entries(aggregatedTotals.dayWise).map(([date, minutes]) => [
          date,
          {
            totalMinutes: minutes,
            readableFormat: convertMinutesToReadable(minutes),
            workingDays: aggregatedTotals.workingDays.dayWise[date] || 0
          }
        ])
      ),
      monthWise: Object.fromEntries(
        Object.entries(aggregatedTotals.monthWise).map(([month, minutes]) => [
          month,
          {
            totalMinutes: minutes,
            readableFormat: convertMinutesToReadable(minutes),
            workingDays: aggregatedTotals.workingDays.monthWise[month] || 0
          }
        ])
      ),
      yearWise: Object.fromEntries(
        Object.entries(aggregatedTotals.yearWise).map(([year, minutes]) => [
          year,
          {
            totalMinutes: minutes,
            readableFormat: convertMinutesToReadable(minutes),
            workingDays: aggregatedTotals.workingDays.yearWise[year] || 0
          }
        ])
      ),
      overallTotal: {
        totalMinutes: aggregatedTotals.overallTotal,
        readableFormat: convertMinutesToReadable(aggregatedTotals.overallTotal),
        workingDays: aggregatedTotals.workingDays.overallTotal
      },
      filteredTotal: {
        totalMinutes: aggregatedTotals.overallTotal,
        readableFormat: convertMinutesToReadable(aggregatedTotals.overallTotal),
        workingDays: aggregatedTotals.workingDays.overallTotal
      }
    };

    const totalCount = result.length;
    const totalPages = Math.ceil(totalCount / limit);
    const startIndex = (page - 1) * limit;
    const paginatedResult = result.slice(startIndex, startIndex + parseInt(limit));

    return res.status(200).json({
      statusCode: 201,
      message: "User activity summary retrieved successfully",
      result: paginatedResult,
      totalCount,
      totalPages,
      currentPage: parseInt(page),
      limit: parseInt(limit),
      filterApplied: {
        timeframe,
        startDate: timeframe === "custom" ? startDate : null,
        endDate: timeframe === "custom" ? endDate : null,
        currentMonth: currentMonthKey,
        currentDay: currentDayKey
      },
      aggregatedTotals: formattedAggregatedTotals
    });
  } catch (error) {
    console.error("Error retrieving user activity summary:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Internal Server Error",
      error : process.env.NODE_ENV === "development" ? error.message : ""
    });
  }
};


 
 
 
 
const formatTime = (date) => {
  const d = new Date(date);
  let hours = d.getHours();
  const minutes = d.getMinutes();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  const paddedMins = minutes < 10 ? '0' + minutes : minutes;
  return `${hours}:${paddedMins} ${ampm}`;
};
 
 
 
export const getMonthlyActivity = async (req, res) => {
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
 
export const getActivitySummary = async (req, res) => {
  try {
    const { userId } = req.body;
 
    if (!userId) {
      return res.status(400).json({ statusCode : 400, message: 'User ID is required' });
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
 

        
      // await sendNotification(
      //       userId,
      //       "Student",
      //       "🎉 New Reward",
      //       "Early Bird",
      //       "🌅 You were active early in the morning and earned 20 reward points!"
      //     );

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

          // await sendNotification(
          //   userId,
          //   "Student",
          //   "🎉 New Reward",
          //   "Evening Hustler",
          //   "🌇 You were active in the evening and earned 20 reward points!"
          // );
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

      // await sendNotification(
      //     userId,
      //     "Student",
      //     "🏆 Consistency Reward",
      //     "Consistency Champion",
      //     "💪 Amazing! You’ve been active for 60+ hours this month and earned 500 reward points!"
      //   );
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
 
 

function formatHoursAndMinutes(decimalHours) {
  const hours = Math.floor(decimalHours);
  const minutes = Math.round((decimalHours - hours) * 60);
  return { hours, minutes };
}
 
 
 
const getMonthNumber = (monthName) => {
  return new Date(`${monthName} 1, 2000`).getMonth() + 1; // Jan = 1
};
 
const getMonthAbbr = (monthNum) => {
  return new Date(2000, monthNum - 1).toLocaleString('default', { month: 'short' });
};
 
const getDayName = (date) => {
  return date.toLocaleDateString('en-US', { weekday: 'long' });
};
 
 
 
 
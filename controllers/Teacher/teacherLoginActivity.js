import TeacherActivityModel from "../../models/TeacherModel/TeacherUserActivityModel.js";
import TeacherRegister from "../../models/TeacherModel/teacherRegisterModel.js";



function convertToIST(date) {
  return new Date(date.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
}

export const logTeacherActivity = async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: "Missing userId" });

    const now = new Date();
    const dateStr = now.toISOString().split("T")[0];
    let log = await TeacherActivityModel.findOne({ userId });

    if (!log) {
      // First time user
      log = new TeacherActivityModel({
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

        if (diffMinutes > 32) {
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

export const getTeacherTeachersActivitySummary = async (req, res) => {
  try {
    const { teacherId, page, limit, filterType, filterValue } = req.body;

    if (!teacherId) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Teacher ID is required"
      });
    }

    // Verify teacher exists
    const teacher = await TeacherRegister.findById(teacherId);
    if (!teacher) {
      return res.status(404).json({
        statusCode: 404,
        message: "Teacher not found"
      });
    }

    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 10;

    const log = await TeacherActivityModel.findOne({ userId: teacherId });
    if (!log) {
      return res.status(201).json({
        statusCode: 201,
        message: "No activity found for this teacher",
        result: [],
        totalCount: 0,
        totalPages: 0,
        currentPage: pageNum,
        limit: limitNum,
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

    const result = [];
    let allDates = Array.from(log.dates.entries()).sort((a, b) => new Date(b[0]) - new Date(a[0]));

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


    if (filterType && filterValue) {
      if (filterType === "day") {
        allDates = allDates.filter(([dateStr]) => dateStr === filterValue);
      } else if (filterType === "month") {
        allDates = allDates.filter(([dateStr]) => dateStr.startsWith(filterValue));
      } else if (filterType === "year") {
        allDates = allDates.filter(([dateStr]) => dateStr.startsWith(filterValue));
      }
    }

    if (allDates.length === 0) {
      return res.status(201).json({
        statusCode: 201,
        message: "No sessions recorded for given filter.",
        result: [],
        totalCount: 0,
        totalPages: 0,
        currentPage: pageNum,
        limit: limitNum,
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

    const workingDaysTracker = {
      allDays: new Set(), 
      monthDays: new Map(),
      yearDays: new Map()  
    };

    for (const [dateStr, sessions] of allDates) {
      if (!Array.isArray(sessions) || sessions.length === 0) continue;

      const reversedSessions = [...sessions].reverse();
      let dayTotalMinutes = 0;
      let hasValidSession = false;

      const year = dateStr.substring(0, 4);
      const month = dateStr.substring(0, 7); 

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

  
      if (hasValidSession) {
   
        workingDaysTracker.allDays.add(dateStr);
    
        if (!workingDaysTracker.monthDays.has(month)) {
          workingDaysTracker.monthDays.set(month, new Set());
        }
        workingDaysTracker.monthDays.get(month).add(dateStr);
        
    
        if (!workingDaysTracker.yearDays.has(year)) {
          workingDaysTracker.yearDays.set(year, new Set());
        }
        workingDaysTracker.yearDays.get(year).add(dateStr);

    
        aggregatedTotals.dayWise[dateStr] = (aggregatedTotals.dayWise[dateStr] || 0) + dayTotalMinutes;
        aggregatedTotals.monthWise[month] = (aggregatedTotals.monthWise[month] || 0) + dayTotalMinutes;
        aggregatedTotals.yearWise[year] = (aggregatedTotals.yearWise[year] || 0) + dayTotalMinutes;
        aggregatedTotals.overallTotal += dayTotalMinutes;
      }
    }


    const convertMinutesToReadable = (minutes) => {
      const hours = Math.floor(minutes / 60);
      const mins = Math.floor(minutes % 60);
      return `${hours}h ${mins}m`;
    };

  
    aggregatedTotals.workingDays.overallTotal = workingDaysTracker.allDays.size;
    
 
    workingDaysTracker.allDays.forEach(dateStr => {
      aggregatedTotals.workingDays.dayWise[dateStr] = 1;
    });
    

    workingDaysTracker.monthDays.forEach((daysSet, month) => {
      aggregatedTotals.workingDays.monthWise[month] = daysSet.size;
    });
    
  
    workingDaysTracker.yearDays.forEach((daysSet, year) => {
      aggregatedTotals.workingDays.yearWise[year] = daysSet.size;
    });

 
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
    const totalPages = Math.ceil(totalCount / limitNum);
    const startIndex = (pageNum - 1) * limitNum;
    const paginatedResult = result.slice(startIndex, startIndex + limitNum);

    return res.status(201).json({
      statusCode: 201,
      message: "Teacher activity summary retrieved successfully",
      result: paginatedResult,
      totalCount,
      totalPages,
      currentPage: pageNum,
      limit: limitNum,
      filterApplied: filterType ? { type: filterType, value: filterValue } : null,
      aggregatedTotals: formattedAggregatedTotals
    });
  } catch (error) {
    console.error("Error retrieving teacher activity summary:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Internal Server Error",
    });
  }
};



export const getTeacherMonthlyActivity = async (req, res) => {
  try {
    const { month, year, userId } = req.body;

    if (!month || !year || !userId) {
      return res.status(400).json({ 
        statusCode: 400,
        status: "error",
        message: 'Month, year and userId are required' 
      });
    }

    const monthNumber = getMonthNumber(month);
    if (!monthNumber) {
      return res.status(400).json({ 
        statusCode: 400,
        status: "error",
        message: 'Invalid month name' 
      });
    }

    const today = new Date();
    const isCurrentMonth = today.getFullYear() === year && (today.getMonth() + 1) === monthNumber;
    const daysInMonth = isCurrentMonth ? today.getDate() : new Date(year, monthNumber, 0).getDate();

    const userActivity = await TeacherActivityModel.findOne({ userId });
    if (!userActivity) {
      return res.status(404).json({ 
        statusCode: 404,
        status: "error",
        message: 'User activity not found' 
      });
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
        totalMinutes: totalMinutes
      });
    }

    return res.status(201).json({
      statusCode: 201,
      status: "success",
      message: 'Monthly activity data retrieved successfully',
      data: monthlyData,
      summary: {
        month: getMonthAbbr(monthNumber),
        year: year,
        totalDays: daysInMonth,
        daysWithActivity: monthlyData.filter(day => day.totalMinutes > 0).length,
        totalHours: +(monthlyData.reduce((sum, day) => sum + day.totalTime, 0)).toFixed(2),
        totalMinutes: monthlyData.reduce((sum, day) => sum + day.totalMinutes, 0)
      }
    });
  } catch (error) {
    console.error('Error fetching monthly activity:', error);
    return res.status(500).json({ 
      statusCode: 500,
      status: "error",
      message: 'Internal server error' 
    });
  }
};

export const getTeacherActivitySummary = async (req, res) => {
  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({ 
        statusCode: 400,
        status: "error",
        message: 'User ID is required' 
      });
    }

    const today = convertToIST(new Date());

    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth() + 1;
    const daysInMonth = today.getDate();
    const maxHoursThisMonth = daysInMonth * 24;

    const userActivity = await TeacherActivityModel.findOne({ userId });
    if (!userActivity) {
      return res.status(404).json({ 
        statusCode: 404,
        status: "error",
        message: 'User activity not found' 
      });
    }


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

    return res.status(201).json({
      statusCode: 201,
      status: "success",
      message: 'Activity summary retrieved successfully',
      summary: {
        currentMonthTotalHours: `${formattedCurrent.hours}h ${formattedCurrent.minutes}m`,
        previousMonthTotalHours: `${formattedPrevious.hours}h ${formattedPrevious.minutes}m`,
        maxHoursThisMonth,
        maxHoursLastMonth,
        currentMonthUtilization: +(currentMonthUtilization * 100).toFixed(2),
        previousMonthUtilization: +(previousMonthUtilization * 100).toFixed(2),
        growthFromAverage,
        currentMonthTotalMinutes: currentMonthTotalMinutes,
        previousMonthTotalMinutes: previousMonthTotalMinutes,
        currentMonthDecimalHours: currentMonthTotalHours,
        previousMonthDecimalHours: previousMonthTotalHours
      },
    });
  } catch (error) {
    console.error('Error fetching activity summary:', error);
    return res.status(500).json({ 
      statusCode: 500,
      status: "error",
      message: 'Internal server error' 
    });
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
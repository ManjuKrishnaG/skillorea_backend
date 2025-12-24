import mongoose from "mongoose";
import moment from "moment";
import Student from "../models/student_models/studentModel.js";
import LoginActivity from "../models/login_activity/loginactivityModel.js"


export const getStudentActivitiesByDate = async (req, res) => {
  try {
    // 1. Get token and user.sub from request
    const token = req.cookies.auth_token || req.headers.authorization?.split(" ")[1];
    const sub = req.user?.sub;

    if (!token || !sub) {
      return res.status(401).json({
        statusCode: 401,
        status: "error",
        message: "Authentication required"
      });
    }

   
    const student = await Student.findOne({ cognito_sub: sub });
    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Student not found"
      });
    }


    const { date } = req.body;
    if (!date) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Student ID and Date are required"
      });
    }

    const momentDate = moment.tz(date, "Asia/Kolkata");
    const day = momentDate.date();
    const month = momentDate.month() + 1;
    const year = momentDate.year();
    const dateString = momentDate.format("YYYY-MM-DD");

  
    const activities = await LoginActivity.find({
      studentId: student._id,
      date: dateString,
      logout_time_rtc: { $exists: true }
    }).sort({ login_time_rtc: 1 });


    const minutesToHHMM = (minutes) => {
      const hours = Math.floor(minutes / 60);
      const mins = minutes % 60;
      return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
    };

    const totalMinutes = activities.reduce((sum, activity) => sum + (activity.duration_minutes || 0), 0);


    const dailySummary = {
      total_sessions: activities.length,
      total_minutes: activities.reduce((sum, activity) => sum + (activity.duration_minutes || 0), 0),
      display_hours: minutesToHHMM(activities.reduce((sum, activity) => sum + (activity.duration_minutes || 0), 0))
    };

    if (activities.length === 0) {
      return res.status(200).json({
        statusCode: 201,
        status: "success",
        message: "No activities found for the given student and date",
        data: {
          date: dateString,
          day,
          month,
          year,
          activities: [],
          dailySummary: {
            total_sessions: 0,
            total_minutes: 0,
            display_hours: "00:00"
          }
        }
      });
    }
    
    return res.status(201).json({
      statusCode: 201,
      status: "success",
      message: activities.length === 0 ? "No activities found for the given date" : "Student activities retrieved successfully",
      data: {
        date: dateString,
        day,
        month,
        year,
        activities,
        dailySummary
      }
    });

  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      status: "error",
      message: "Server error",
      error: error.message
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


export const getGraphData = async (req, res) => {
  try {
    const cognito_sub = req.user.sub;
    if (!cognito_sub) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "cognito_sub not found",
      });
    }

    const studentDetails = await Student.findOne({ cognito_sub: cognito_sub });
    if (!studentDetails) {
      return res.status(404).json({    
        statusCode: 404,
        status: "error",
        message: "Student not found",
      });
    }

    const studentId = studentDetails._id;
    
  
    let { month, year, includePreviousDays = false } = req.body;
    
    const currentDate = moment();
    const isMonthYearProvided = month && year;
    

    if (!isMonthYearProvided) {
      month = currentDate.format('M'); 
      year = currentDate.format('YYYY');
    }
    

    const monthNum = parseInt(month);
    const yearNum = parseInt(year);
    
    if (isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Invalid month. Month must be between 01 and 12.",
      });
    }
    
    if (isNaN(yearNum) || yearNum < 2000 || yearNum > 2100) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Invalid year. Year must be between 2000 and 2100.",
      });
    }


    const isCurrentMonth = (
      monthNum === currentDate.month() + 1 && 
      yearNum === currentDate.year()
    );
    
   
    const shouldIncludePreviousDays = (
      includePreviousDays && 
      isCurrentMonth && 
      currentDate.date() === 1 &&
      !isMonthYearProvided
    );

 
    const monthName = moment(`${year}-${month.padStart(2, '0')}-01`).format("MMMM");
    

    const data = await aggregateGraphData(
      studentId,
      "%Y-%m-%d",
      month,
      year,
      shouldIncludePreviousDays
    );  

 
    let message;
    if (isCurrentMonth) { 
      if (shouldIncludePreviousDays) {
        message = `Graph data retrieved successfully for ${monthName} 1 and previous 2 days.`;
      } else {
        message = `Graph data retrieved successfully for ${monthName} 1 to ${currentDate.format('D')}, ${year}.`;
      }
    } else {
      message = `Graph data retrieved successfully for ${monthName} ${year}.`;
    }

    return res.status(201).json({
      statusCode: 201,
      status: "success",
      message,
      data,
    });
  } catch (error) {   
 
    return res.status(500).json({
      statusCode: 500,
      status: "error",
      message: "An error occurred while fetching graph data.",
    });
  }
};  


export const getStudentActivitiesByDateMobile = async (req, res) => {
  try {
    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
    const sub = req.user?.sub;
    if (!token || !sub) {
      return res.status(401).json({
        statusCode: 401,
        status: "error",
        message: "Authentication required"
      });
    }
    const student = await Student.findOne({ cognito_sub: sub });
    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Student not found"
      });
    }
    
    const { date, start_time, end_time } = req.body;
    if (!date || !start_time || !end_time) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Date, start_time, and end_time are required"
      });
    }
    
    // Parse the input date and times
    const momentDate = moment.tz(date, "Asia/Kolkata");
    const startMoment = moment.tz(`${date} ${start_time}`, "YYYY-MM-DD h:mm a", "Asia/Kolkata");
    const endMoment = moment.tz(`${date} ${end_time}`, "YYYY-MM-DD h:mm a", "Asia/Kolkata");
    
    // Validate time range
    if (startMoment.isAfter(endMoment)) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Start time must be before end time"
      });
    }
    
    // Calculate duration in minutes
    const durationMinutes = endMoment.diff(startMoment, 'minutes');
    
    // Create a new LoginActivity record with the session data
    const newActivity = new LoginActivity({
      studentId: student._id,
      email: student.email,
      date: momentDate.format('YYYY-MM-DD'),
      day: momentDate.date(),
      month: momentDate.month() + 1, // moment months are 0-indexed
      year: momentDate.year(),
      login_time: startMoment.format('h:mm a'),
      login_time_rtc: startMoment.toDate(),
      logout_time: endMoment.format('h:mm a'),
      logout_time_rtc: endMoment.toDate(),
      duration_minutes: durationMinutes
    });
    
    // Save the activity (will trigger pre-save hook to calculate duration)
    await newActivity.save();
    
    // Fetch all activities for this date to construct the response
    const dateActivities = await LoginActivity.find({
      studentId: student._id,
      day: momentDate.date(),
      month: momentDate.month() + 1,
      year: momentDate.year(),
      logout_time_rtc: { $exists: true }
    }).sort({ login_time_rtc: 1 });
    
    // Format sessions for response
    const sessions = dateActivities.map(activity => {
      const hours = Math.floor(activity.duration_minutes / 60);
      const minutes = activity.duration_minutes % 60;
      return {
        start_time: activity.login_time,
        end_time: activity.logout_time,
        working_hours: `${hours}.${minutes.toString().padStart(2, '0')}`
      };
    });
    
    // Get total working hours from the last activity's daily_working_hours
    // This is more accurate as it's calculated by the pre-save hook
    const totalWorkingHours = dateActivities.length > 0 
      ? newActivity.daily_working_hours.total_minutes
      : 0;
    
    const totalHours = Math.floor(totalWorkingHours / 60);
    const remainingMinutes = totalWorkingHours % 60;
    const formattedTotalHours = `${totalHours}.${remainingMinutes.toString().padStart(2, '0')}`;
    
    return res.status(201).json({
      statusCode: 201,
      status: "success",
      data: {
        date: momentDate.format('DD-MM-YYYY'),
      
        sessions: sessions,
        total_working_hours: formattedTotalHours
      }
    });
  } catch (error) {
    console.error("Error:", error);
    return res.status(500).json({
      statusCode: 500,
      status: "error",
      message: "Server error",
      error: error.message
    });
  }
};

export const getStudentSessionsByDateMobile = async (req, res) => {
  try {
    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
    const sub = req.user?.sub;
    if (!token || !sub) {
      return res.status(401).json({
        statusCode: 401,
        status: "error",
        message: "Authentication required"
      });
    }
    const student = await Student.findOne({ cognito_sub: sub });
    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Student not found"
      });
    }
    
    const { date } = req.query;
    if (!date) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Date is required"
      });
    }
    
    // Parse the input date
    const momentDate = moment.tz(date, "Asia/Kolkata");
    
    // Get all activities for this date
    const dateActivities = await LoginActivity.find({
      studentId: student._id,
      day: momentDate.date(),
      month: momentDate.month() + 1,
      year: momentDate.year(),
      logout_time_rtc: { $exists: true }
    }).sort({ login_time_rtc: 1 });
    
    // Format sessions for response
    const sessions = dateActivities.map(activity => {
      const hours = Math.floor(activity.duration_minutes / 60);
      const minutes = activity.duration_minutes % 60;
      return {
        start_time: activity.login_time,
        end_time: activity.logout_time,
        working_hours: `${hours}.${minutes.toString().padStart(2, '0')}`
      };
    });
    
    // Get total working hours
    let totalWorkingHours = 0;
    if (dateActivities.length > 0) {
      // Get the last activity which should have the most up-to-date daily total
      const lastActivity = dateActivities[dateActivities.length - 1];
      totalWorkingHours = lastActivity.daily_working_hours.total_minutes;
    }
    
    const totalHours = Math.floor(totalWorkingHours / 60);
    const remainingMinutes = totalWorkingHours % 60;
    const formattedTotalHours = `${totalHours}.${remainingMinutes.toString().padStart(2, '0')}`;
    
    return res.status(201).json({
      statusCode: 201,
      status: "success",
      data: {
        date: momentDate.format('DD-MM-YYYY'),
       
        sessions: sessions,
        total_working_hours: formattedTotalHours
      }
    });
  } catch (error) {
    console.error("Error:", error);
    return res.status(500).json({
      statusCode: 500,
      status: "error",
      message: "Server error",
      error: error.message
    });
  }
};
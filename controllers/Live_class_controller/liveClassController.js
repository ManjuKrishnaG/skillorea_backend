import moment from "moment-timezone";
import liveClassProgressModel from "../../models/Live_class_models/live_class_progressModel.js";
import studentLiveClassModel from "../../models/Live_class_models/live_class_studentModel.js";
import studentModel from "../../models/student_models/studentModel.js";



export const getMeetings = async (req, res) => {
  try {
    const sub = req.user?.sub;

    if (!sub) {
      return res.status(401).json({
        statusCode: 401,
        message: "Unauthorized",
        forceLogout: true
      });
    }

    const student = await studentModel.findOne({ cognito_sub: sub });

    if (!student) {
      return res.status(400).json({
        statusCode: 400,
        message: "No student found",
      });
    }

    const meetings = await studentLiveClassModel.find({
      boardId: student.student_board_id,
      gradeId: student.student_grade_id
    })
      .populate("subjectId", "title")
      // .populate("chapterId", "chapterName")
      .populate("boardId", "board_name")
      .populate("gradeId", "grade_name")
      .select("-teacher_email -teacher_name -startUrl -teacher_phoneNumber");

    if (!meetings.length) {
      return res.status(201).json({
        statusCode: 201,
        message: "No live classes found",
        data: []
      });
    }


    const now = moment.tz("Asia/Kolkata");
    const formattedDate = now.format("DD-MM-YYYY");

    const transformedResponse = await Promise.all(
      meetings.map(async (meet) => {
        const meetingProgress = await liveClassProgressModel.findOne({
          meetingId: meet.meetingId
        });

        return {
          _id: meet._id,
          teacherId: meet.teacherId,
          meetingId: meet.meetingId,
          subject: meet.subjectId?.title || "",
          // chapter: meet.chapterId?.chapterName || "",
          board: meet.boardId?.board_name || "",
          grade: meet.gradeId?.grade_name || "",
          startTime: meet.startTime,
          endTime: meet.endTime,
          duration: meet.duration,
          dateString: meet.dateString,
          topic: meet.topic,
          maxParticipants: meet.numberOfParticipants,
          joinUrl: meet.joinUrl,
          meetingPassword: meet.meetingPassword,
          ISODateString: meet.ISODateString,
          isUserJoined: meetingProgress?.joinedUsers?.some(
            (user) => user.studentId.toString() === student._id.toString()
          ) || false,
          downloadExist: !!(meetingProgress?.recordedFileUrl && meetingProgress?.recordedFileUrl.trim() !== ""),
          recordedFileUrl: meetingProgress?.recordedFileUrl || "",
          isAutoRecording: meetingProgress?.isAutoRecording || false,
          currentJoinedCount: meetingProgress?.currentParticipants || 0,
          isMeetingCompleted: moment(meet?.dateString, "DD-MM-YYYY").isBefore(moment(formattedDate, "DD-MM-YYYY")) ||
            meetingProgress?.isJoiningBlocked
            ? true
            : false
        };

      })
    );

    return res.status(201).json({
      statusCode: 201,
      message: "Meetings found",
      data: transformedResponse
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({
      statusCode: 500,
      message: "Server Error",
      error: error.message
    });
  }
};



const convertToIST = (utcDate) => {
  return new Date(utcDate).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });
};

export const joinMeeting = async (req, res) => {
  const sub = req.user?.sub;

  if (!sub) {
    return res.status(401).json({
      statusCode: 401,
      message: "Unauthorized",
      forceLogout: true
    });
  }

  try {
    const { meetingId } = req.query;

    if (!meetingId || typeof meetingId !== 'string' || meetingId.trim().length === 0) {
      return res.status(400).json({
        statusCode: 400,
        message: "Valid Meeting ID is required!"
      });
    }

    const student = await studentModel.findOne({
      cognito_sub: sub
    });

    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        message: "Student not found"
      });
    }

    const meeting = await liveClassProgressModel.findOne({
      meetingId: meetingId.trim()
    }).populate("liveClassId", "startTime dateString ISODateString");

    if (!meeting) {
      return res.status(404).json({
        statusCode: 404,
        message: "Meeting not found"
      });
    }

    if (meeting.isJoiningBlocked) {
      return res.status(403).json({
        statusCode: 403,
        message: "Meeting was blocked or completed!"
      });
    }

    if (!meeting.liveClassId) {
      return res.status(400).json({
        statusCode: 400,
        message: "Meeting data is incomplete"
      });
    }

    let startTimeMs;
    const now = Date.now();

    if (meeting.liveClassId.startTime && meeting.liveClassId.dateString) {
      const [hours, minutes] = meeting.liveClassId.startTime.split(":").map(Number);
      const [day, month, year] = meeting.liveClassId.dateString.split("-").map(Number);

      if (isNaN(hours) || isNaN(minutes) || isNaN(day) || isNaN(month) || isNaN(year)) {
        return res.status(400).json({
          statusCode: 400,
          message: "Invalid meeting time format"
        });
      }

      const classDate = new Date(year, month - 1, day, hours, minutes, 0, 0);
      startTimeMs = classDate.getTime();

    } else if (meeting.liveClassId.ISODateString) {
      startTimeMs = new Date(meeting.liveClassId.ISODateString).getTime();
      console.log("Using ISODateString:", meeting.liveClassId.ISODateString);
    } else {
      return res.status(400).json({
        statusCode: 400,
        message: "Meeting time information is missing"
      });
    }

    const oneHourInMs = 3600000;
    const timeDifferenceMs = now - startTimeMs;

    // if (timeDifferenceMs > oneHourInMs) {
    //   // Only return error, don't update database here to prevent blocking other students
    //   return res.status(403).json({
    //     statusCode: 403,
    //     message: "Meeting time is over. Joining is blocked!"
    //   });
    // }

    // // Check if trying to join too early (more than 1 hour before start time)
    // if (timeDifferenceMs < -oneHourInMs) {
    //   return res.status(400).json({
    //     statusCode: 400,
    //     message: "You can join the meeting only within 1 hour of its scheduled start time"
    //   });
    // }


    const joinTimestamp = new Date();

    // Check if user already joined
    const alreadyJoined = meeting.joinedUsers.some(
      (user) => user.studentId.toString() === student._id.toString()
    );

    if (alreadyJoined) {
      const userJoinData = meeting.joinedUsers.find(
        user => user.studentId.toString() === student._id.toString()
      );

      const userJoinTimestamp = userJoinData.joinedAt;

      return res.status(201).json({
        statusCode: 201,
        message: "User already joined the meeting",
        data: {
          meetingId,
          joinedAt: {
            utc: userJoinTimestamp.toISOString(),
            ist: userJoinTimestamp.toLocaleString('en-IN', {
              timeZone: 'Asia/Kolkata',
              year: 'numeric',
              month: '2-digit',
              day: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
              hour12: true
            }),
            timestamp: userJoinTimestamp.getTime()
          },
          currentParticipants: meeting.currentParticipants,
          maxParticipants: meeting.maxParticipants
        }
      });
    }

    // Check participant limit
    if (meeting.maxParticipants > 0 && meeting.joinedUsers.length >= meeting.maxParticipants) {
      return res.status(403).json({
        statusCode: 403,
        message: "Meeting has reached maximum participant limit"
      });
    }

    // Add user to meeting
    const updatedMeeting = await liveClassProgressModel.findOneAndUpdate(
      {
        meetingId: meetingId.trim(),
        "joinedUsers.studentId": { $ne: student._id }
      },
      {
        $push: {
          joinedUsers: {
            studentId: student._id,
            joinedAt: joinTimestamp
          }
        }
      },
      { new: true }
    );

    if (!updatedMeeting) {
      // User already joined (race condition handling)
      const existingMeeting = await liveClassProgressModel.findOne({
        meetingId: meetingId.trim()
      });

      const userJoinData = existingMeeting.joinedUsers.find(
        user => user.studentId.toString() === student._id.toString()
      );

      return res.status(201).json({
        statusCode: 201,
        message: "User already joined the meeting",
        data: {
          meetingId,
          joinedAt: {
            utc: userJoinData.joinedAt.toISOString(),
            ist: userJoinData.joinedAt.toLocaleString('en-IN', {
              timeZone: 'Asia/Kolkata',
              year: 'numeric',
              month: '2-digit',
              day: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
              hour12: true
            }),
            timestamp: userJoinData.joinedAt.getTime()
          },
          currentParticipants: existingMeeting.currentParticipants,
          maxParticipants: existingMeeting.maxParticipants
        }
      });
    }

    return res.status(201).json({
      statusCode: 201,
      message: "User joined meeting successfully",
      data: {
        meetingId,
        joinedAt: {
          utc: joinTimestamp.toISOString(),
          ist: joinTimestamp.toLocaleString('en-IN', {
            timeZone: 'Asia/Kolkata',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: true
          }),
          timestamp: joinTimestamp.getTime()
        },
        currentParticipants: updatedMeeting.currentParticipants,
        maxParticipants: updatedMeeting.maxParticipants
      }
    });

  } catch (error) {
    console.error('Error in joinMeeting controller:', error);

    if (error.name === 'CastError') {
      return res.status(400).json({
        statusCode: 400,
        message: "Invalid data format provided"
      });
    }

    if (error.name === 'ValidationError') {
      return res.status(400).json({
        statusCode: 400,
        message: "Validation error: " + error.message
      });
    }

    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};


export const meetingHistory = async (req, res) => {
  try {
    const sub = req.user?.sub;
    if (!sub) {
      return res.status(401).json({
        statusCode: 401,
        message: "Unauthorized",
        forceLogout: true
      });
    }

    const student = await studentModel.findOne({ cognito_sub: sub });
    if (!student) {
      return res.status(400).json({
        statusCode: 400,
        message: "No student found",
      });
    }

    // Extract filters from both request body and query parameters
    // Priority: Body > Query Params
    const { 
      page = 1, 
      limit = 10, 
      search, 
      dateFilter, 
      startDate, 
      endDate 
    } = {
      ...req.query,  // First take from query params
      ...req.body    // Then override with body (body has higher priority)
    };

    // Convert page and limit to numbers
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    // 🔹 Build search conditions - ONLY for topic
    const searchConditions = [];
    
    // Main search - searches ONLY in topic
    if (search && search.trim()) {
      const searchRegex = { $regex: search.trim(), $options: 'i' };
      searchConditions.push(
        { 'liveClass.topic': searchRegex } // Search ONLY in class topic
      );
    }

    // 🔹 SIMPLE DATE FILTERING WITH KEYWORDS
    let dateFilterCondition = {};
    
    const currentDate = new Date();
    const currentDay = currentDate.getDate();
    const currentMonth = currentDate.getMonth() + 1;
    const currentYear = currentDate.getFullYear();

    // Handle simple keywords
    if (dateFilter) {
      if (dateFilter.toLowerCase() === 'today') {
        // Today's data
        const start = new Date(currentYear, currentMonth - 1, currentDay, 0, 0, 0, 0);
        const end = new Date(currentYear, currentMonth - 1, currentDay, 23, 59, 59, 999);
        
        dateFilterCondition.submissionDate = { $gte: start, $lte: end };
        console.log(`Filtering for today: ${currentDay}-${currentMonth}-${currentYear}`);
        
      } else if (dateFilter.toLowerCase() === 'month') {
        // Current month data
        const start = new Date(currentYear, currentMonth - 1, 1, 0, 0, 0, 0);
        const end = new Date(currentYear, currentMonth, 0, 23, 59, 59, 999);
        
        dateFilterCondition.submissionDate = { $gte: start, $lte: end };
        console.log(`Filtering for current month: ${currentMonth}-${currentYear}`);
        
      } else if (dateFilter.toLowerCase() === 'year') {
        // Current year data
        const start = new Date(currentYear, 0, 1, 0, 0, 0, 0);
        const end = new Date(currentYear, 11, 31, 23, 59, 59, 999);
        
        dateFilterCondition.submissionDate = { $gte: start, $lte: end };
        console.log(`Filtering for current year: ${currentYear}`);
        
      } else {
        return res.status(400).json({
          statusCode: 400,
          success: false,
          message: "Invalid dateFilter. Use 'today', 'month', 'year' or provide startDate/endDate in DD-MM-YYYY format",
        });
      }
    }
    
    // Handle custom date range in DD-MM-YYYY format
    if (startDate || endDate) {
      if (startDate) {
        // Parse DD-MM-YYYY format
        const [day, month, year] = startDate.split('-').map(Number);
        if (!day || !month || !year) {
          return res.status(400).json({
            statusCode: 400,
            success: false,
            message: "Invalid startDate format. Use DD-MM-YYYY",
          });
        }
        const start = new Date(year, month - 1, day, 0, 0, 0, 0);
        dateFilterCondition.submissionDate = dateFilterCondition.submissionDate || {};
        dateFilterCondition.submissionDate.$gte = start;
      }
      
      if (endDate) {
        // Parse DD-MM-YYYY format
        const [day, month, year] = endDate.split('-').map(Number);
        if (!day || !month || !year) {
          return res.status(400).json({
            statusCode: 400,
            success: false,
            message: "Invalid endDate format. Use DD-MM-YYYY",
          });
        }
        const end = new Date(year, month - 1, day, 23, 59, 59, 999);
        dateFilterCondition.submissionDate = dateFilterCondition.submissionDate || {};
        dateFilterCondition.submissionDate.$lte = end;
      }
      
      console.log(`Custom date range: ${startDate} to ${endDate}`);
    }

    // If no date filtering is applied, return all records
    if (!dateFilter && !startDate && !endDate) {
      console.log("No date filter applied - returning all records");
    }

    // 🔹 Aggregation pipeline
    const pipeline = [
      {
        $match: {
          joinedUsers: { $elemMatch: { studentId: student._id } },
          ...dateFilterCondition
        }
      },
      // Lookup live class with all details
      {
        $lookup: {
          from: "studentliveclasses",
          localField: "liveClassId",
          foreignField: "_id",
          as: "liveClass"
        }
      },
      { $unwind: { path: "$liveClass", preserveNullAndEmptyArrays: true } },
      
      // Lookup subject
      {
        $lookup: {
          from: "subjects",
          localField: "liveClass.subjectId",
          foreignField: "_id",
          as: "subject"
        }
      },
      { $unwind: { path: "$subject", preserveNullAndEmptyArrays: true } },
      
      // Lookup chapter
      {
        $lookup: {
          from: "subjectchapters",
          localField: "liveClass.chapterId",
          foreignField: "_id",
          as: "chapter"
        }
      },
      { $unwind: { path: "$chapter", preserveNullAndEmptyArrays: true } },
      
      // Lookup board
      {
        $lookup: {
          from: "student_boards",
          localField: "liveClass.boardId",
          foreignField: "_id",
          as: "board"
        }
      },
      { $unwind: { path: "$board", preserveNullAndEmptyArrays: true } },
      
      // Lookup grade
      {
        $lookup: {
          from: "grades",
          localField: "liveClass.gradeId",
          foreignField: "_id",
          as: "grade"
        }
      },
      { $unwind: { path: "$grade", preserveNullAndEmptyArrays: true } },
      
      // Apply search conditions if any (ONLY topic search)
      ...(searchConditions.length > 0 ? [{ $match: { $or: searchConditions } }] : [])
    ];

    // Pagination
    const countPipeline = [...pipeline, { $count: "total" }];
    const dataPipeline = [
      ...pipeline, 
      { $skip: skip }, 
      { $limit: limitNum },
      // Add formatted date fields for frontend
      {
        $addFields: {
          formattedDate: {
            $dateToString: {
              format: "%d-%m-%Y",
              date: "$submissionDate"
            }
          },
          formattedTime: "$liveClass.startTime",
          // Add additional date info for filtering display
          filterInfo: {
            day: { $dayOfMonth: "$submissionDate" },
            month: { $month: "$submissionDate" },
            year: { $year: "$submissionDate" }
          }
        }
      }
    ];

    const [countResult, dataResult] = await Promise.all([
      liveClassProgressModel.aggregate(countPipeline),
      liveClassProgressModel.aggregate(dataPipeline)
    ]);

    const total = countResult.length > 0 ? countResult[0].total : 0;
    const totalPages = Math.ceil(total / limitNum);

    // Generate filter info message
    let filterMessage = "All meetings";
    if (dateFilter === 'today') filterMessage = "Today's meetings";
    else if (dateFilter === 'month') filterMessage = "Current month meetings";
    else if (dateFilter === 'year') filterMessage = "Current year meetings";
    else if (startDate && endDate) filterMessage = `Meetings from ${startDate} to ${endDate}`;
    else if (startDate) filterMessage = `Meetings from ${startDate}`;
    else if (endDate) filterMessage = `Meetings until ${endDate}`;

    // Determine request source
    const requestSource = req.body && Object.keys(req.body).length > 0 ? 'body' : 'query';

    return res.status(201).json({
      statusCode: 201,
      message: filterMessage,
      data: dataResult,
      pagination: {
        currentPage: pageNum,
        totalPages,
        totalItems: total,
        itemsPerPage: limitNum,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1
      },
      filters: { 
        search, 
        dateFilter, 
        startDate, 
        endDate 
      },
      filterInfo: {
        type: dateFilter || (startDate && endDate ? 'custom' : 'none'),
        message: filterMessage
      },
      requestSource: requestSource
    });

  } catch (error) {
    console.error('Meeting history error:', error);
    return res.status(500).json({
      statusCode: 500,
      message: "Server Error",
      error: error.message
    });
  }
};


const getDateFilterType = (dateFilter, startDate, endDate) => {
  if (dateFilter) {
    if (dateFilter.includes(':') && dateFilter.split(':').length === 3) {
      return 'day-wise';
    } else if (dateFilter.includes(':') && dateFilter.split(':').length === 2) {
      return 'month-wise';
    } else if (/^\d{4}$/.test(dateFilter)) {
      return 'year-wise';
    }
  } else if (startDate && endDate) {
    return 'custom-range';
  } else if (startDate) {
    return 'from-date';
  } else if (endDate) {
    return 'to-date';
  }
  return 'none';
};



export const meetingHistoryForParent = async (req, res) => {
  try {
    // 🔹 Use studentId from query instead of Cognito sub
    const { studentId, page = 1, limit = 10, search, subject, chapter, board, grade, date, monthYear, year, startDate, endDate } = req.query;

    if (!studentId) {
      return res.status(400).json({
        statusCode: 400,
        message: "studentId is required",
      });
    }

    const student = await studentModel.findById(studentId);
    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        message: "Student not found",
      });
    }

    const skip = (page - 1) * parseInt(limit);

    // 🔹 Build search conditions
    const searchConditions = [];
    if (search && search.trim()) {
      const searchRegex = { $regex: search.trim(), $options: 'i' };
      searchConditions.push(
        { 'subject.title': searchRegex },
        { 'board.board_name': searchRegex },
        { 'grade.grade_name': searchRegex }
      );
    }
    if (subject && subject.trim()) searchConditions.push({ 'subject.title': { $regex: subject.trim(), $options: 'i' } });
    if (chapter && chapter.trim()) searchConditions.push({ 'chapter.chapterName': { $regex: chapter.trim(), $options: 'i' } });
    if (board && board.trim()) searchConditions.push({ 'board.board_name': { $regex: board.trim(), $options: 'i' } });
    if (grade && grade.trim()) searchConditions.push({ 'grade.grade_name': { $regex: grade.trim(), $options: 'i' } });

    // 🔹 Date filters
    let dateFilter = {};
    if (date) {
      const start = new Date(date); start.setHours(0, 0, 0, 0);
      const end = new Date(date); end.setHours(23, 59, 59, 999);
      dateFilter.submissionDate = { $gte: start, $lte: end };
    } else if (monthYear) {
      const [yr, mn] = monthYear.split("-");
      const start = new Date(yr, mn - 1, 1);
      const end = new Date(yr, mn, 0, 23, 59, 59, 999);
      dateFilter.submissionDate = { $gte: start, $lte: end };
    } else if (year) {
      const start = new Date(year, 0, 1);
      const end = new Date(year, 11, 31, 23, 59, 59, 999);
      dateFilter.submissionDate = { $gte: start, $lte: end };
    } else if (startDate && endDate) {
      const start = new Date(startDate); start.setHours(0, 0, 0, 0);
      const end = new Date(endDate); end.setHours(23, 59, 59, 999);
      dateFilter.submissionDate = { $gte: start, $lte: end };
    }

    // 🔹 Aggregation pipeline
    const pipeline = [
      { $match: { joinedUsers: { $elemMatch: { studentId: student._id } }, ...dateFilter } },
      { $lookup: { from: "studentliveclasses", localField: "liveClassId", foreignField: "_id", as: "liveClass" } },
      { $unwind: { path: "$liveClass", preserveNullAndEmptyArrays: true } },
      { $lookup: { from: "subjects", localField: "liveClass.subjectId", foreignField: "_id", as: "subject" } },
      { $lookup: { from: "student_boards", localField: "liveClass.boardId", foreignField: "_id", as: "board" } },
      { $lookup: { from: "grades", localField: "liveClass.gradeId", foreignField: "_id", as: "grade" } },
      { $unwind: { path: "$subject", preserveNullAndEmptyArrays: true } },
      { $unwind: { path: "$board", preserveNullAndEmptyArrays: true } },
      { $unwind: { path: "$grade", preserveNullAndEmptyArrays: true } },
      ...(searchConditions.length > 0 ? [{ $match: { $or: searchConditions } }] : [])
    ];

    // Pagination
    const countPipeline = [...pipeline, { $count: "total" }];
    const dataPipeline = [...pipeline, { $skip: skip }, { $limit: parseInt(limit) }];

    const [countResult, dataResult] = await Promise.all([
      liveClassProgressModel.aggregate(countPipeline),
      liveClassProgressModel.aggregate(dataPipeline)
    ]);

    const total = countResult.length > 0 ? countResult[0].total : 0;
    const totalPages = Math.ceil(total / parseInt(limit));

    return res.status(200).json({
      statusCode: 200,
      message: "Meeting history found",
      data: dataResult,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalItems: total,
        itemsPerPage: parseInt(limit),
        hasNextPage: parseInt(page) < totalPages,
        hasPrevPage: parseInt(page) > 1
      },
      filters: { search, subject, chapter, board, grade, date, monthYear, year, startDate, endDate }
    });

  } catch (error) {
    console.error('Meeting history error:', error);
    return res.status(500).json({
      statusCode: 500,
      message: "Server Error",
      error: error.message
    });
  }
};



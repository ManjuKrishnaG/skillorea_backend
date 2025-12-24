import cron from 'node-cron';
import Student from "../../models/student_models/studentModel.js";
import dotenv from "dotenv";
import mongoose from 'mongoose';
import { profile, default_profile_pic } from "../../config/staticPaths.js";
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import RefferModel from '../../models/student_models/refferAFriend_Model.js';
import studentModel from '../../models/student_models/studentModel.js';
import rewardPoints from '../../models/Test_Model/rewardPoints.js';

dotenv.config({ path: "./env/.env.example" });

// GET ALL STUDENTS
export const get_all_students = async (req, res) => {
  try {
    let { page, limit, search } = req.query;

    page = parseInt(page) || 1;
    limit = parseInt(limit) || 10;

    const skip = (page - 1) * limit;

    let filter = {};

    if (search) {
      filter.$or = [
        { student_first_name: { $regex: search, $options: "i" } },
        { student_last_name: { $regex: search, $options: "i" } },
        { school_name: { $regex: search, $options: "i" } },
        { student_board_name: { $regex: search, $options: "i" } },
        { gender: { $regex: search, $options: "i" } } // Added gender to search
      ];
      if (!isNaN(search)) {
        filter.$or.push({ status: Number(search) });
      } else if (/^act/i.test(search)) {
        filter.$or.push({ status: 1 });
      } else if (/^inact/i.test(search)) {
        filter.$or.push({ status: 2 });
      } else if (/^male/i.test(search)) {
        filter.$or.push({ gender: "Male" }); 
      } else if (/^female/i.test(search)) {
        filter.$or.push({ gender: "Female" });
      }
    }

    let students = await Student.find(filter)
      .select(
        "student_first_name student_last_name student_email student_grade_name student_board_name student_mobile_number parent_mobile_number role_id country_name state_name city_name school_name student_profile_img gender status created_at last_active delete_requested"
      )
      .populate("role_id", "role_name")
      .skip(skip)
      .limit(limit)
      .sort({ created_at: -1, _id: -1 })
      .collation({ locale: "en", strength: 2 });

    const totalStudents = await Student.countDocuments(filter);

    const now = new Date();
    students = await Promise.all(students.map(async (student) => {
      const { created_at, student_profile_img, password,  ...studentData } = student._doc;

      let accountStatus = null;
      
      if (student.status === 4 && student.delete_requested && student.last_active) {
        const lastActive = new Date(student.last_active);
        const secondsSinceLastActive = Math.floor((now.getTime() - lastActive.getTime()) / 1000);
        const secondsIn7Days = 7 * 24 * 60 * 60;
        const secondsToInactive = Math.max(0, secondsIn7Days - secondsSinceLastActive);
        
        const days = Math.floor(secondsToInactive / (24 * 60 * 60));
        const remainingSecondsAfterDays = secondsToInactive % (24 * 60 * 60);
        const hours = Math.floor(remainingSecondsAfterDays / (60 * 60));
        const remainingSecondsAfterHours = remainingSecondsAfterDays % (60 * 60);
        const minutes = Math.floor(remainingSecondsAfterHours / 60);
        const seconds = remainingSecondsAfterHours % 60;

        accountStatus = {
          daysRemaining: days,
          hoursRemaining: hours,
          minutesRemaining: minutes,
          secondsRemaining: seconds,
          statusMessage: secondsToInactive > 0
            ? `Account will be marked inactive in ${days} days, ${hours} hours, ${minutes} minutes, and ${seconds} seconds.`
            : `Account will be marked inactive on next system check.`
        };
      }


      return {
        ...studentData,
        role_id: student.role_id ? student.role_id.role_name : "Unknown",
        student_profile_img: student_profile_img
          ? `${profile.path}${student_profile_img}`
          : default_profile_pic,
        createdAt: created_at
          ? new Date(created_at).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
            })
          : "N/A",
        accountStatus,
        gender: studentData.gender || "N/A" // Explicitly include gender in response
      };
    }));

    res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Students retrieved successfully",
      totalStudents,
      students,
      totalPages: Math.ceil(totalStudents / limit),
      currentPage: page
    });

  } catch (error) {
    console.error("Error fetching students:", error);
    res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Error fetching students",
    });
  }
};


export const getStudentCounts = async (req, res) => {
  try {
    const result = await Student.aggregate([
      {
        $match: {
          delete_requested: { $ne: true }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          active: {
            $sum: { $cond: [{ $eq: ["$status", 1] }, 1, 0] }
          },
          inactive: {
            $sum: {
              $cond: [
                { $in: ["$status", [2, 3, 4]] },
                1,
                0
              ]
            }
          },
          profileCompletedStudents: {
            $sum: { $cond: [{ $eq: ["$student_other_details_status", true] }, 1, 0] }
          },
          profileNotCompletedStudents: {
            $sum: { $cond: [{ $ne: ["$student_other_details_status", true] }, 1, 0] }
          },
          status1Count: {
            $sum: { $cond: [{ $eq: ["$status", 1] }, 1, 0] }
          },
          status2Count: {
            $sum: { $cond: [{ $eq: ["$status", 2] }, 1, 0] }
          },
          status3Count: {
            $sum: { $cond: [{ $eq: ["$status", 3] }, 1, 0] }
          },
          status4Count: {
            $sum: { $cond: [{ $eq: ["$status", 4] }, 1, 0] }
          }
        }
      }
    ]);


    const counts = result[0] || {};

    res.status(201).json({
      statusCode: 201,
      success: true,
      message: "Student counts retrieved successfully",
      data: {
        total: counts.total || 0,
        active: counts.active || 0,
        inactive: counts.inactive || 0,
        profileCompletedStudents: counts.profileCompletedStudents || 0,
        profileNotCompletedStudents: counts.profileNotCompletedStudents || 0,
      }
    });

  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      success: false,
      message: "Failed to fetch student counts",
      error: error.message
    });
  }
};


export const updateStudentDetails = async (req, res) => {
  try {
    const { id, status } = req.body;

  
    const numericStatus = typeof status === 'string' ? parseInt(status) : status;

    if (!id) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Student ID is required"
      });
    }

    if (numericStatus === undefined || isNaN(numericStatus)) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Valid status is required"
      });
    }

    if (![1, 2, 3, 4].includes(numericStatus)) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Invalid status value. Allowed values: 1 (active), 2 (inactive), 3 (deleted), 4 (deletion in progress)"
      });
    }


    const updatedStudent = await Student.findByIdAndUpdate(
      id,
      { 
        status: numericStatus,
        updated_at: new Date() 
      },
      { new: true }
    ).select("_id student_id student_name status updated_at");

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Student status updated successfully",
      data: updatedStudent
    });

  } catch (error) {
    
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error",
      error: error.message
    });
  }
};

// DELETE STUDENT FROM SUPER ADMIN

// Cron job to check inactivity
export const runInactivityCheck = () => {
  cron.schedule('* * * * *', async () => {
    try {
      const now = new Date();
      const students = await Student.find({});

      for (const student of students) {
        const lastActive = new Date(student.last_active);
        const daysSinceLastActive = Math.floor((now - lastActive) / (1000 * 60 * 60 * 24));

        // Handle status 4 (waiting for delete requested)
        if (student.status === 4 && student.delete_requested) {
          if (daysSinceLastActive >= 7) {
            // After 7 days of inactivity, set to status 2 (inactive)
            await Student.findOneAndUpdate(
              { _id: student._id },
              { status: 2, updated_at: new Date() }
            );
          }
          continue; // Skip further checks for status 4
        }

        // Skip processing for status 1 (special case)
        if (student.status === 1) {
          continue;
        }

        // Handle regular inactivity checks
        if (daysSinceLastActive >= 7 && student.status !== 2) {
          await Student.findOneAndUpdate(
            { _id: student._id },
            { status: 2, updated_at: new Date() }
          );
        }
      }
    } catch (error) {
      console.error('Error in inactivity check:', error);
    }
  });
};
 

// Initialize the cron job
runInactivityCheck();

// Request student delete
export const requestStudentDelete = async (req, res) => {
 
  try {
    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
    const sub = req.user?.sub;

    if (!token || !sub) {
      return res.status(401).json({
        status: "error",
        statusCode: 401,
        message: "Unauthorized: No token or sub.",
      });
    }

    const student = await Student.findOne({ cognito_sub: sub });

    if (!student) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Student not found.",
      });
    }

    // Update the student with delete request and status 4
    const updatedStudent = await Student.findOneAndUpdate(
      { cognito_sub: sub },
      {
        delete_requested: true,
        status: 4, // Set to waiting for delete requested
        updated_at: new Date(),
        last_active: student.last_active, // Preserve last_active unless updated elsewhere
      },
      { new: true }
    );

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Your account will be deleted after 7 days.",
      data: updatedStudent,
    });
  } catch (error) {
    console.error("Error requesting delete:", error);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error.",
      error: error.message,
    });
  }
};

export const requestStudentDeleteMobile = async (req, res) => {
 
  try {
    const email = req.body.email;
    if (!email) {
      return res.status(401).json({
        statusCode: 400,
        message: "Email is required to request delete.",
      });
    }

    const student = await Student.findOne({ student_email: email });

    if (!student) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Student not found.",
      });
    }

    // Update the student with delete request and status 4
    const updatedStudent = await Student.findOneAndUpdate(
      { student_email: email },
      {
        delete_requested: true,
        status: 4, // Set to waiting for delete requested
        updated_at: new Date(),
        last_active: student.last_active, // Preserve last_active unless updated elsewhere
      },
      { new: true }
    );

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Your account will be deleted after 7 days.",
      data: updatedStudent,
    });
  } catch (error) {
    console.error("Error requesting delete:", error);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error.",
      error: error.message,
    });
  }
};

// Middleware to update last active
export const updateLastActive = async (req, res, next) => {
  try {
    const sub = req.user?.sub;
    if (sub) {
      await Student.findOneAndUpdate(
        { cognito_sub: sub },
        { last_active: new Date(), updated_at: new Date() }
      );
    }
    next();
  } catch (error) {
    console.error('Error updating last_active:', error);
    next();
  }
};

// Middleware to check inactivity
export const checkInactivity = async (req, res, next) => {
  try {
    const sub = req.user?.sub;
    if (sub) {
      const student = await Student.findOne({ cognito_sub: sub });
      if (student) {
        // Skip status changes for status 1
        if (student.status === 1) {
          console.log(`Skipped inactivity check for student ${sub} with status 1`);
          return next();
        }
        const lastActive = new Date(student.last_active);
        const daysSinceLastActive = Math.floor((new Date() - lastActive) / (1000 * 60 * 60 * 24));

        if (daysSinceLastActive >= 7 && student.status !== 2 && student.status !== 4) {
          await Student.findOneAndUpdate(
            { cognito_sub: sub },
            { status: 2, updated_at: new Date() }
          );
          res.clearCookie('auth_token');
          return res.status(401).json({
            status: 'error',
            statusCode: 401,
            message: 'Session expired due to 7 days of inactivity.',
          });
        }
      }
    }
    next();
  } catch (error) {
    console.error('Error checking inactivity:', error);
    next();
  }
};

// Set status to waiting for delete
export const setStatusToWaitingDelete = async (req, res) => {
  try {
    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
    const sub = req.user?.sub;

    if (!token || !sub) {
      return res.status(401).json({
        status: "error",
        statusCode: 401,
        message: "Unauthorized: No token or sub.",
      });
    }

    const student = await Student.findOne({ cognito_sub: sub });

    if (!student) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Student not found.",
      });
    }

    if (!student.last_active || isNaN(new Date(student.last_active).getTime())) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Invalid last_active timestamp.",
      });
    }

    const now = new Date();
    const updatedStudent = await Student.findOneAndUpdate(
      { cognito_sub: sub },
      {
        status: 4,
        updated_at: now,
        last_active: student.last_active,
      },
      { new: true }
    );

    const lastActive = new Date(student.last_active);
    const secondsSinceLastActive = Math.floor((now.getTime() - lastActive.getTime()) / 1000);
    const secondsIn7Days = 7 * 24 * 60 * 60; // 7 days in seconds
    const secondsToStatus2 = Math.max(0, secondsIn7Days - secondsSinceLastActive);
    
    // Calculate days, hours, minutes, seconds
    const days = Math.floor(secondsToStatus2 / (24 * 60 * 60));
    const remainingSecondsAfterDays = secondsToStatus2 % (24 * 60 * 60);
    const hours = Math.floor(remainingSecondsAfterDays / (60 * 60));
    const remainingSecondsAfterHours = remainingSecondsAfterDays % (60 * 60);
    const minutes = Math.floor(remainingSecondsAfterHours / 60);
    const seconds = remainingSecondsAfterHours % 60;

    console.log(`Student: ${sub}, last_active: ${lastActive.toISOString()}, now: ${now.toISOString()}`);
    console.log(`Seconds since last active: ${secondsSinceLastActive}, Seconds to status 2: ${secondsToStatus2}`);

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Student status set to waiting for delete requested.",
      data: {
        student: updatedStudent,
        timeToStatus2: {
          days,
          hours,
          minutes,
          seconds,
          message: secondsToStatus2 > 0
            ? `Status will change to 2 (inactive) in ${days} days, ${hours} hours, ${minutes} minutes, and ${seconds} seconds.`
            : `Status will change to 2 (inactive) on next cron run (within 1 minute).`,
        },
      },
    });
  } catch (error) {
    console.error("Error setting status to waiting delete:", error);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error.",
      error: error.message,
    });
  }
};

// Cancel student delete
export const cancelStudentDelete = async (req, res) => {
  try {
    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
    const sub = req.user?.sub;

    if (!token || !sub) {
      return res.status(401).json({
        status: "error",
        statusCode: 401,
        message: "Unauthorized: No token or sub.",
      });
    }

    const student = await Student.findOne({ cognito_sub: sub });

    if (!student) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Student not found.",
      });
    }

    if (student.status !== 4) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Cannot cancel delete request. Student is not in 'waiting for delete' status.",
      });
    }

    const now = new Date();
    const updatedStudent = await Student.findOneAndUpdate(
      { cognito_sub: sub },
      {
        status: 1, 
        delete_requested: false, 
        last_active: now, 
        updated_at: now,
      },
    );

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Delete request cancelled. Student status set to active.",
      data: updatedStudent,
    });
  } catch (error) {
    console.error("Error cancelling delete request:", error);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error.",
      error: error.message,
    });
  }
};








// POST METHOD LOGOUT (to clear token)






// // GET METHOD - STUDENT PROFILE

export const student_getProfile = async (req, res) => {
  const studentId = req.user.sub;

  try {
    const student = await Student.findOne({cognito_sub : studentId}).select(
      "-password -passcode"
    );
    if (!student) {
      return res.status(404).json({
        status: "error",
        message: "Student not found",
        statusCode: 404,
      });
    }

    let profileImageUrl = null
         if (student.student_profile_img) {
        // Case when full URL is already stored
        profileImageUrl = student.student_profile_img.startsWith("http")
          ? student.student_profile_img
          : `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/profile/${student.student_profile_img}`;
      } else if (student.student_profile_img_ref) {
        // Fallback to reference key
        profileImageUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/profile/${student.student_profile_img_ref}.png`;
      }

      let isReferCode = false
      const referCodeGenerated = await RefferModel.findOne({
        userId : student?._id
      })
    let referredUsers = [];

    if (referCodeGenerated) {
      const isReferCode = true;

      // Use Promise.all to handle async map
      referredUsers = await Promise.all(
        referCodeGenerated.referredUsers.map(async (userId) => {
          const student = await studentModel
            .findOne({ _id: userId })
            .select("student_first_name student_last_name");

          return student
            ? `${student.student_first_name} ${student.student_last_name}`
            : null;
        })
      );

      referredUsers = referredUsers.filter(Boolean);
    }



    const reward = await rewardPoints.findOne({ studentId: student._id });



    res.status(201).json({
      status: "success",
      message: "Student profile fetched successfully",
      statusCode: 201,
      student_data: {
        id: student?._id,
        _id: student?._id,
        skillOrea_id: student?.skillorea_rollno || null,
        first_name: student?.student_first_name || null,
        last_name: student?.student_last_name || null,
        email: student?.student_email || null,
        phone_number: student?.student_mobile_number || null,
        student_mobile_number: student?.student_mobile_number || null,
        role: "Student" || null,
        student_profile_img: profileImageUrl || null,
        student_school_name: student?.school_name || null,
        parent_email : student?.parent_email || null,
        parent_mobile_number : student?.parent_mobile_number || null,
        medium : student?.medium || null,
        status : student?.status,
        profile_pic_url: student?.student_profile_img || null,
        student_grade_name: student?.student_grade_name,
        student_grade_id: student?.student_grade_id || null,
        student_board_name: student?.student_board_name || null,
        student_board_id: student?.student_board_id || null,
        school_name: student?.school_name || null,
        board_name: student?.student_board_name || null,
        grade_name: student?.student_grade_name || null,
        emailVerified: student?.emailVerified || null,
        mobileVerified: student?.mobileVerified || null,
        isProfileCompleted: student?.student_other_details_status || false,
        langCode: student?.langCode || null,
        langName: student?.langName || null,
        isReferralCodeGenerated : isReferCode,
        isReferred : referCodeGenerated?.isReferred || false,
        referredBy : referredUsers,
        rewardPoints: reward ? reward.rewardPoints : 0,
        stream_id: student.stream_id || null,
        group_id: student.group_id || null,
        instructions : student.instructions || [],
        subscription: student?.subscription || {}
      },
    });
  } catch (error) {
    console.error("Error fetching student profile:", error);
    res.status(500).json({
      status: "error",
      message: "Error fetching profile",
      statusCode: 500,
      error : error.message
    });
  }
};


const snsClient = new SNSClient({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.COGNITO_AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.COGNITO_AWS_SECRET_ACCESS_KEY,
  },
});


export const sample = async (req, res) => {
  
}




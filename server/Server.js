import express from "express";
import bodyParser from "body-parser";
import { SNSClient, PublishCommand } from "@aws-sdk/client-sns";
import authRoutes from "../routes/student_route/authRoutes.js";
import UtilsRoutes from "../routes/utils_route/utilsRoute.js";
import subscriptionRoutes from "../routes/subscriptionRoutes.js";
import studentProfileRoutes from "../routes/profileImageRoute.js";
import subjectRoutes from "../routes/subject_route.js";
import menusRoutes from "../routes/menus_route/menusRoutes.js";
import superAdminRoutes from "../routes/superadminRoute.js";
import subjectChapterRoutes from "../routes/syllabusuploadroute.js";
import activityRoutes from "../routes/Student_ActivityRoute.js";
import testRoutes from '../routes/testRoutes.js';
import cors from "cors"; // Import cors middleware
import schoolRoutes from "../routes/school_route/schoolRoutes.js"
import studentTestRoutes from '../routes/Test_Route/studentTestRoutes.js';
import adminRoutes from '../routes/admin_route/admin.router.js';
import studentTestDetailRoutes from "../routes/Test_Route/studentTestDetailRoutes.js";
import languageRoutes from "../routes/languageroute/languageRoutes.js";
import SkillDevelopment from "../routes/super_admin_router/careerGrowth/skill_development_router/skill_development.router.js";
import creditPoints from '../routes/super_admin_router/credit-points/creditPoint.js';
import artsdrawingRoutes from '../routes/super_admin_router/careerGrowth/artdrawing_route/artdrawingRoute.js';
import yogaRoutes from '../routes/super_admin_router/careerGrowth/yoga_route/yogaRoute.js';
import govRoutes from '../routes/super_admin_router/careerGrowth/gov_exams_route/govRoute.js';
import questionRoute from "../routes/Test_Route/questionsRoute.js";
import dashboard from "../routes/Dashboard/dashboardRoute.js";
import generalKnowledgeRoutes from "../routes/super_admin_router/careerGrowth/general_knowledge/general_knowledge.router.js";
import generalKnowledgepdfRoutes from "../routes/super_admin_router/careerGrowth/general_knowledge/general_knowledgepdf_route.js";
import club from "../routes/super_admin_router/vendor/club/club.router.js";
import vendorRoutes from "../routes/super_admin_router/vendor/vendorRegistartion/vendor.route.js";
import rewardRankingRoutes from '../routes/TopperRank/rewardRankingRoutes.js';
import speciality from "../routes/super_admin_router/doctor-on-call/speciality/speciality.router.js";
import doctor from "../routes/super_admin_router/doctor-on-call/doctor/doctor.router.js";
import redeemRewardRoute from "../routes/RedeemRewardRoute/rewardRoutes.js";
import rewardPointsRouter from "../routes/RedeemRewardRoute/rewardPointsRouter.js";
import roles from '../routes/role_route/rolesRoutes.js';
import issueRoute from '../routes/customer_support_route/issuesRoutes.js';
import customerReportRoute from '../routes/customer_support_route/customerReportRoutes.js';
import ai_support from "../routes/ai_support/ai_support.route.js"
import parentRoutes from '../routes/ParentRoute/parentRoutes.js'
import NewStudent from "../routes/super_admin_router/student/student.route.js"
import liveClassRoutes from "../routes/Live_class/liveClassRoutes.js";
import superAdminSylabusRoutes from "../routes/super_admin_router/Syllabus/syllabus.routers.js"
import cron from 'node-cron';

import { LOG as logger } from "../utils/logger.js";
import cookieParser from "cookie-parser";
import { scheduleSlotsRotation } from "../controllers/super_admin_controller/doctor/doctorregistration/registrationdoctor.controller.js";
// import { crm } from "../routes/crm_route/crm.route.js";
import crm from "../routes/crm_route/inward/subscribers.route.js";
import crm_auth_routes from "../routes/crm_route/auth/auth_route.js";
import unit_route from "../routes/crm_route/inward/unit.router.js";
import crm_outward_route from "../routes/crm_route/outward/unit.route.js";
import expense_category_route from "../routes/crm_route/expense_category/expense_category.route.js";
import SuperAdminDashboard from "../routes/super_admin_router/Dashboard/superAdminDashboardRoute.js"
import TeacherRegisterRoute from "../routes/TeacherRoute/teacherRegisterRoute.js"
import VendorClub from "../models/super_admin_models/vendor/club/club.model.js"
import Student from "../models/student_models/studentModel.js"
import Vendor from "../models/super_admin_models/vendor/vendorRegistration/vendor.model.js"
import userPermission from "../routes/menus_route/userpermissionfunctionalityRoutes.js"
import parentDashboard from '../routes/ParentRoute/parentDashboardRoutes.js'
import userActivityRoute from "../routes/useractivity/userActivityRouter.js"
import http from "http";
import { Server } from "socket.io";
import appVersion from "../routes/AppVersionRoute/AppVersionRoute.js";
import adminDashboard from "../routes/admin_route/admindashboardroute.js";
import studentReferral from "../routes/Student Referral Routes/studentReferralRoutes.js"
import Notification from "../models/notification.model.js";
import VendorMou from "../models/super_admin_models/vendor/mou/mou.model.js"
import { log } from "console";
import moment from "moment";

import vendorMouRoute from "../routes/super_admin_router/vendor/mou/mou.route.js";
import branchModel from "../models/super_admin_models/vendor/vendorRegistration/branch.model.js";
import Booking from "../models/super_admin_models/vendor/club/bookingclub.model.js"
import { startShopReopeningCron } from "../controllers/super_admin_controller/vendor/club/club.controller.js";
import academicCoordinatorRoutes from "../routes/super_admin_router/academic-coordinator/index.js"
import instructionRoutes from "../routes/InstructionRoute/inruction.voice.router.js"
import { sendSMS, sendSMSNew } from "../utils/dlt/sendSMS.js";
import TeacherActivityRoute from "../routes/TeacherRoute/teacherLoginActivity.js";
import studentModel from "../models/student_models/studentModel.js";

export const startServer = () => {
  const app = express();

  const server = http.createServer(app);


  const getAllowedOrigins = () => {
    const origins = [
      process.env.FRONTEND_URL,                        // Main website (non-www)
      process.env.FRONTEND_URL_WWW,                    // Main website (www)
      process.env.FRONTEND_URL_DEV,                    // Dev URL (optional)
      process.env.FRONTEND_URL_DOCTOR_WWW,             // Doctor portal (www)
      process.env.FRONTEND_URL_VENDOR_WWW,
      process.env.FRONTEND_URL_CRM_WWW,
      process.env.SKILLOREA_PARENT_DASHBOARD_WWW,
      process.env.SKILLOREA_WEBSITE_FRONTEND,
      process.env.SKILLOREA_WEBSITE_WWW,
      "http://localhost:5173",
      "http://localhost:5174",                         // Local for doctor portal
      "http://localhost:5175",
      "http://localhost:5177"
    ]
      .filter(Boolean) // Remove undefined/null
      .map(origin => origin.trim()) // Remove whitespace
      .filter(origin => origin.length > 0); // Remove empty strings

    return origins;
  };

  const allowedOrigins = getAllowedOrigins();

  app.use(cors({
    origin: (origin, callback) => {

      if (!origin) {

        return callback(null, true);
      }

      const isAllowed = allowedOrigins.includes(origin);

      if (isAllowed) {

        callback(null, true);
      } else {

        callback(new Error(`Not allowed by CORS: ${origin}`));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Cookie", "Cache-Control"],
    exposedHeaders: ["Set-Cookie"],
    maxAge: 86400,
    optionsSuccessStatus: 200
  }));

  const io = new Server(server, {
    cors: {
      origin: "*", // update this in production
    },
  });

  // ✅ Set it globally
  global.io = io;


  io.on("connection", (socket) => {
    console.log("Socket connected:", socket.id);

    // Join user-specific room
    socket.on("join", (userId) => {
      socket.join(userId.toString());
      console.log(`User ${userId} joined their room`);
    });

    // Join session-specific room
    socket.on("join_session", (sessionId) => {
      console.log("Socket joined session:", sessionId);
      socket.join(sessionId);

      socket.emit("joined_session_ack", sessionId);
    });

    // Optional: disconnect log
    socket.on("disconnect", () => {
      console.log("Socket disconnected:", socket.id);
    });
  });



  const snsClient = new SNSClient({
    region: process.env.AWS_REGION,
    credentials: {
      accessKeyId: process.env.COGNITO_AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.COGNITO_AWS_SECRET_ACCESS_KEY,
    },
  });

  // const sendSMS = async (phoneNumber, message) => {
  //   try {
  //     const params = {
  //       Message: message,
  //       PhoneNumber: phoneNumber,
  //     };

  //     const command = new PublishCommand(params);
  //     const response = await snsClient.send(command);
  //   } catch (error) {
  //     console.error("Error sending SMS:", error);
  //   }
  // };



  const PORT = process.env.PORT; // Default port if process.env.PORT is undefined
  app.use((req, res, next) => {

    next();
  });

  // Razorpay web hook
  app.use('/api/payments/webhook', bodyParser.raw({ type: 'application/json' }));

  app.use(cookieParser())
  app.use(express.json({ limit: '250mb' }));
  app.use(express.urlencoded({ limit: '250mb', extended: true }));// This will parse form-data
  app.use(bodyParser.json()); // This will handle JSON data (if needed)


  // cron jobs for doctor date rotation

  scheduleSlotsRotation()

  // Routes
  app.use('/api', artsdrawingRoutes)
  app.use("/api", authRoutes);
  app.use("/api/utils", UtilsRoutes);
  app.use("/api", subscriptionRoutes);
  app.use("/api/students", studentProfileRoutes);
  app.use("/api/subjects", subjectRoutes);
  app.use("/api/menu", menusRoutes);
  app.use("/api", superAdminRoutes);
  app.use("/api", subjectChapterRoutes);
  app.use("/api", activityRoutes);
  app.use('/api', testRoutes);
  app.use('/api/school', schoolRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api', studentTestRoutes);
  app.use("/api/", studentTestDetailRoutes);
  app.use('/api/', languageRoutes);
  app.use('/api/skill', SkillDevelopment);
  app.use('/api/yoga', yogaRoutes);
  app.use('/api/gov/exams', govRoutes);
  app.use('/api/gk', generalKnowledgeRoutes);
  app.use('/api/gk', generalKnowledgepdfRoutes);
  app.use('/api/test', questionRoute);
  app.use('/api/', dashboard)
  app.use('/api/academybooking/', club)
  app.use("/api/superAdmin/syllabus", superAdminSylabusRoutes)

  app.use('/api/vendor', vendorRoutes)
  app.use('/api/rankings', rewardRankingRoutes)
  app.use('/api/doctor', doctor)
  app.use('/api/speciality', speciality)
  app.use('/api/', redeemRewardRoute)
  app.use('/api/rewardPoints', rewardPointsRouter)
  app.use('/api/role', roles)
  app.use('/api/issue', issueRoute)
  app.use('/api/', customerReportRoute)
  app.use('/api/creditPoints', creditPoints)
  app.use('/api/ai_support', ai_support)
  app.use('/api/superadmin/student', NewStudent)
  app.use('/api/admin/dashboard', adminDashboard)
  app.use('/api/', studentReferral)

  app.use("/api/instruction", instructionRoutes)

  // teacher
  app.use('/api/teacher', TeacherRegisterRoute)
  app.use('/api/', TeacherActivityRoute)
  // crm
  app.use('/api/crm', crm)
  app.use('/api/crm/auth', crm_auth_routes)
  app.use('/api/crm', unit_route)
  app.use('/api/crm/outward', crm_outward_route)
  app.use('/api/crm/category', expense_category_route)
  app.use('/api/userpermission', userPermission)
  app.use('/api/dashboard', SuperAdminDashboard)

  // Parent 
  app.use('/api/parents/', parentRoutes);
  app.use('/api/parent/dashboard', parentDashboard);
  app.use("/api/liveClass", liveClassRoutes);

  app.use('/api', appVersion);

  // Useractivity

  app.use('/api/', userActivityRoute)

  app.use('/api/vendormou/', vendorMouRoute)

  // Academic Coordinator Routes

  app.use("/api/academicCoordinator", academicCoordinatorRoutes)


  app.use((err, req, res, next) => {
    console.error(err.stack);

    const statusCode = err.statusCode || 500;
    const message =
      err.message || "Internal Server Error";

    res.status(statusCode).json({
      statusCode,
      message,
      error:
        process.env.NODE_ENV === "development"
          ? err.stack
          : undefined,
    });
  });



  cron.schedule("* * * * *", async () => {
    try {
      const now = new Date();

      // Format current time to HH:mm AM/PM
      let hours = now.getHours();
      const minutes = now.getMinutes().toString().padStart(2, "0");
      const ampm = hours >= 12 ? "PM" : "AM";

      hours = hours % 12;
      hours = hours === 0 ? 12 : hours;
      const currentTime = `${hours.toString().padStart(2, "0")}:${minutes} ${ampm}`;

      // 🔹 Find branches that open now
      const openBranches = await branchModel.find({
        open_time: { $regex: `^${currentTime}$`, $options: "i" }
      });

      for (const branch of openBranches) {
        await VendorMou.updateOne(
          { _id: branch.vendor_id },
          { $set: { shop_time: true } }
        );
        logger.info(`[OPEN ✅] Vendor ${branch.vendor_id} shop_time set to TRUE`);
      }

      // 🔹 Find branches that close now
      const closeBranches = await branchModel.find({
        close_time: { $regex: `^${currentTime}$`, $options: "i" }
      });

      for (const branch of closeBranches) {
        await VendorMou.updateOne(
          { _id: branch.vendor_id },
          { $set: { shop_time: false } }
        );
        logger.info(`[CLOSE ❌] Vendor ${branch.vendor_id} shop_time set to FALSE`);
      }

    } catch (error) {
      logger.error("🔥 Cron job error:", error);
    }
  });

  cron.schedule('* * * * *', async () => {
    try {
      const now = new Date();
      const students = await Student.find({});

      for (const student of students) {
        const lastActive = new Date(student.last_active);
        const daysSinceLastActive = Math.floor((now - lastActive) / (1000 * 60 * 60 * 24));

        // Handle status 4 (waiting for delete requested)
        if (student.status === 4 && student.delete_requested) {
          if (daysSinceLastActive >= 30) {
            // After 30 days, set to status 3
            await Student.findOneAndUpdate(
              { _id: student._id },
              { status: 3, updated_at: new Date() }
            );
          } else if (daysSinceLastActive >= 7) {
            // After 7 days, set to status 2
            await Student.findOneAndUpdate(
              { _id: student._id },
              { status: 2, updated_at: new Date() }
            );
          }
        }

        // Handle other statuses (excluding 1, 3, 4)
        else if (![1, 3, 4].includes(student.status)) {
          const minutesSinceLastActive = Math.floor((now - lastActive) / (1000 * 60));

          if (minutesSinceLastActive >= 2) {
            await Student.findOneAndUpdate(
              { _id: student._id },
              { status: 3, updated_at: new Date() }
            );
          } else if (minutesSinceLastActive >= 1 && student.status !== 2) {
            await Student.findOneAndUpdate(
              { _id: student._id },
              { status: 2, updated_at: new Date() }
            );
          }
        }
      }
    } catch (error) {
      console.error('Error in inactivity check:', error);
    }
  });



  cron.schedule("0 0 * * *", async () => {
    try {
      // ✅ 6 Days Before Date Calculation
      const today = new Date();
      const sixDaysAgo = new Date(Date.UTC(
        today.getUTCFullYear(),
        today.getUTCMonth(),
        today.getUTCDate() - 6
      ));
      const endOfDay = new Date(sixDaysAgo);
      endOfDay.setUTCHours(23, 59, 59, 999);

      // ✅ Delete Old Notifications
      const deleteResult = await Notification.deleteMany({
        createdAt: { $lte: endOfDay }
      });

      logger.info(`✅ Deleted ${deleteResult.deletedCount} notifications older than or on ${endOfDay.toISOString()}`);

    } catch (err) {
      logger.error('🔥 Cron job error:', error);
    }
  });


  cron.schedule("0 0 * * *", async () => {
    try {
      console.log("🔄 Cron Running:", new Date().toLocaleString());

      const today = moment().format("DD-MM-YYYY");
      const now = moment();

      // Fetch bookings with OTP not yet sent and starting today
      const bookings = await Booking.find({
        booking_status: 1,
        booking_date: today,
        otp: 1,
        otp_sent: { $ne: true }, // Only bookings where OTP not yet sent
      }).populate("user_id");

      console.log("Bookings to check:", bookings.length);

      for (let booking of bookings) {
        if (!booking.slot_time || !booking.user_id?.student_mobile_number) continue;

        const [startTime, endTime] = booking.slot_time.split(" - ");
        const startDateTime = moment(`${booking.booking_date} ${startTime}`, "DD-MM-YYYY hh:mm A", true);

        if (!startDateTime.isValid()) continue;

        // Only send OTP if booking starts within the next hour
        const diffMinutes = startDateTime.diff(now, "minutes");
        if (diffMinutes >= 0 && diffMinutes <= 60) {

          // Generate a 6-digit dynamic OTP
          const otp = Math.floor(1000 + Math.random() * 9000);

          const smsMessage = `Your OTP is ${otp}. It is valid for 1 minute. Don't share this code with anyone. For help, visit skillorea.com or email support@skillorea.com`;

          await sendSMSNew(
            `+91${booking.user_id.student_mobile_number}`,
            smsMessage
          );


          console.log(`✅ OTP ${otp} sent to +91${booking.user_id.student_mobile_number}`);

          // Save OTP and mark as sent
          booking.otp = otp;       // store OTP in booking
          booking.otp_sent = true;      // mark as sent
          booking.otp_created_at = new Date(); // optional, timestamp
          await booking.save();
        }
      }

    } catch (error) {
      console.error("❌ Error in booking cron:", error);
    }
  });




  startShopReopeningCron();



  cron.schedule("0 0 * * *", async () => {
    try {
      console.log("⏰ Running daily subscription checker...");

      const subs = await studentModel.find({
        "subscription.is_active": true,
        "subscription.end_date": { $ne: null },
      });

      for (const sub of subs) {
        const endDate = moment.tz(sub.subscription.end_date, "Asia/Kolkata");
        const now = moment.tz("Asia/Kolkata");

        const diffDays = endDate.diff(now, "days", true); // fractional days
        const remaining = Math.max(Math.ceil(diffDays), 0);

        if (remaining === 15) {
          console.log(`📩 ${sub.student_first_name} - 15 days left!`);
        }

        if (remaining === 0 && sub.subscription.is_active) {
          sub.subscription.is_active = false;
          sub.subscription.renewal_required = true;
          await sub.save();
          console.log(`🔒 Subscription expired for ${sub.student_first_name}`);
        }
      }

      console.log("✅ Daily check completed.");
    } catch (error) {
      console.error("❌ Cron error:", error);
    }
  });


  // Start the server
  server.listen(PORT, () => {
    logger.info(`Server running on http://localhost:${PORT}`);
    console.log(`✅ Webhook URL: http://localhost:${PORT}/api/payments/webhook`)
  }
  );


};


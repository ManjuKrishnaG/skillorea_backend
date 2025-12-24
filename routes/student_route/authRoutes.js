import express from "express";
import {
  get_all_students,
  student_getProfile,
  requestStudentDelete,
  checkInactivity,
  updateLastActive,
  setStatusToWaitingDelete,
  updateStudentDetails,
  cancelStudentDelete,
  sample,
  requestStudentDeleteMobile,
  getStudentCounts,
} from "../../controllers/student_dashboard/authController.js"; 
import { confirmForgotPassword, forgotPasswordSendOtp, getStudentLoginActivities, getStudentStatisticsController, getUserStatus, getUserStatusWeb, initiateForgotPassword, login_with_otp,  loginSkilloreaWeb,  resetPassword,  respond_to_otp, saveCookies, sendOTPToEmail, sendOTPToPhone,skillOrea_Login,skillOrea_Logout, updatePhoneNumber, updateRefreshToken, verify_email_address, verify_mobile_number, verifyForgotPassword,} from "../../controllers/Login/loginController.js"
import { verifyToken } from "../../middleware/authMiddleware.js";
import {  delete_cognito_user, student_profile_update, student_register,getAllGroups,getAllStreams,createGroup,createStream, changeInstructionsDummy} from "../../controllers/student_dashboard/auth/studentRegister.js";
import { confirmRegistration, resendConfirmationCode } from "../../controllers/student_dashboard/auth/confirmRegistration.js";
import { checkPermission } from "../../middleware/RBAC/User_Functionality_Permission_Middleware.js";
import { upload } from "../../middleware/uploadMiddleware.js";
import {SuperAdminVerifyToken}  from "../../middleware/superAdminMiddleware.js";
import { currentUser } from "../../middleware/currentUserMiddleware.js";
import {  loginWithMobile, resendOtp, sampleLogin, signedUrl, signup, verifyForgotPasswordOTP, verifyOtp, verifyOTPLogin } from "../../controllers/student_dashboard/auth/testingAuth.js";
import { trailPeriodStatus,subscriptionActivate,subscriptionStatus} from '../../controllers/subscriptionController/subscriptionController.js';
import { sendSMS } from "../../utils/dlt/sendSMS.js";
import { createPayment, handleWebhook, paymentHistory, verifyPayment } from "../../controllers/subscriptionController/razorpayController.js";
import axios from "axios";
import { studentSignVerify } from "../../middleware/studentSignVerifyMiddleware.js";
const router = express.Router();




router.post("/student_register", upload.none(), student_register);
router.post("/sendSampleDLT", upload.none(), async (req, res) => {
  try {
    const phoneNumber = req.body.phoneNumber;
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const message = `Your OTP is ${otp}. It is valid for 1 minute. Don't share this code with anyone. BRAcademy For help, visit skillorea.com or email support@skillorea.com.`
    const templateId = req.body.templateId;

    const response = await sendSMS(phoneNumber, message, templateId);
    console.log("SMS Response:", response);
    return res.status(200).json({
      statusCode: 200,
      message: "SMS sent successfully",
      data: response,
    });

  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: "Failed to send SMS",
      error: error.message,
      
  })
}
});

router.post("/change-instruction", upload.none(), changeInstructionsDummy)
router.put("/student/profile_update",  upload.single("student_profile_img"),verifyToken, student_profile_update);
router.post("/student/confirmRegistration", upload.none(), confirmRegistration)
router.post("/student/resendConfirmationCode", upload.none(), resendConfirmationCode)

router.post("/student/trail-period/status", upload.none(), trailPeriodStatus);
router.post("/student/subscription/activate", upload.none(), subscriptionActivate);
router.post("/student/subscription/status", upload.none(), subscriptionStatus);

router.post("/create_payment", upload.none(), studentSignVerify, createPayment)
router.post("/verify_payment", upload.none(), studentSignVerify, verifyPayment)


router.post("/payments/webhook", handleWebhook)
router.get("/payments/history", studentSignVerify, paymentHistory)

// Sample mail
router.get("/students/getall", upload.none(),SuperAdminVerifyToken, get_all_students);

router.post("/students/status-count", upload.none(), getStudentCounts);

router.post('/student/update',upload.none(),SuperAdminVerifyToken, updateStudentDetails);
router.post('/students/delete', upload.none(), verifyToken, checkInactivity, updateLastActive, requestStudentDelete);

router.post('/students/delete/status', upload.none(), verifyToken, setStatusToWaitingDelete);
router.post('/students/cancel/delete', upload.none(), verifyToken, updateLastActive, checkInactivity, cancelStudentDelete);

router.post('/students/mobile/delete', upload.none(), requestStudentDeleteMobile);


router.get("/student/profile", verifyToken, student_getProfile);


//Login 
router.post("/login", upload.none(), skillOrea_Login);
// SKillorea website login
router.post("/login_web", upload.none(), loginSkilloreaWeb)
router.get("/web/saveCookies", saveCookies)
router.post("/logout", upload.none(), skillOrea_Logout);
router.post('/refreshToken', upload.none(),  updateRefreshToken)
router.get('/getUserStatus', upload.none(), currentUser, getUserStatus); 
router.get('/getUserStatusWeb', upload.none(), studentSignVerify, getUserStatusWeb); 




router.get('/getOtpToPhone', verifyToken, sendOTPToPhone)
router.post('/verifyPhoneNumber',upload.none(), verifyToken, verify_mobile_number)
router.post('/updatePhoneNumber', upload.none(), verifyToken, updatePhoneNumber)

// passwordless sign-in
router.post("/login-with-otp", upload.none(), login_with_otp);
router.post("/verify-challenge", upload.none(), respond_to_otp);
// special route

// email validations
router.get('/getOtpToEmail', verifyToken, sendOTPToEmail)
router.post('/email/verifyEmailId',upload.none(), verifyToken, verify_email_address)


router.post('/forgot-password', upload.none(), forgotPasswordSendOtp)
router.post('/confirm-forgot-password', upload.none(), confirmForgotPassword)


router.post('/loginActivity/list', verifyToken,getStudentLoginActivities)


// delete a cognito user

router.post('/delete-cognito-user', upload.none(), delete_cognito_user)


// GradeStreams

router.post('/createstreams', upload.none(), createStream)

router.get('/stream/getstreams',  getAllStreams)

router.post('/creategroups', upload.none(), createGroup)

router.post('/getallgroups', upload.none(), getAllGroups)


router.post('/sample', upload.none(), sample)


router.post("/testing/register", upload.none(), signup)

router.post("/testing/register/verify", upload.none(), verifyOtp)

router.post("/testing/register/resend", upload.none(), resendOtp)


router.post("/sampleLogin", upload.none(), sampleLogin)

router.post("/forgotPassInit", upload.none(), initiateForgotPassword)

router.post("/verifyForgotPass", upload.none(), verifyForgotPassword)

router.post("/resetPassword", upload.none(), resetPassword)

// router.post("/resendForgotPasswordOTP", upload.none(), resendForgotPasswordOTP)

router.post("/loginWithMobInit", upload.none(), loginWithMobile)

router.post("/verifyOtpLogin", upload.none(), verifyOTPLogin)

router.get("/signedUrl", upload.none(), signedUrl)

router.get("/student/subscribed/list",upload.none(),getStudentStatisticsController)


























export default router;
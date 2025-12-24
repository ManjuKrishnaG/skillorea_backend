import express from "express";
import multer from "multer";
import { yogavideocreate, yogaVideoUpdate, getAllVideos, getAllCareerGrowthYogas, delete_Yoga_videos, updateVideoStatus, updateVideoProgress, getVideoProgress } from "../../../../controllers/super_admin_controller/careerGrowth/yoga/yogaController.js";
import { upload } from "../../../../middleware/uploadMiddleware.js";
import { deleteYogaTestResponse, getYogaHistory, getYogaTestResponse, yogaCheckValidTest, yogaCreateQuestion, yogaGetQuestion, yogaTestValidation, getAllTestResultDetails, getYogaTestDetails, delete_Yoga_Test_result_details, getAllTestResultDetailsCount } from "../../../../controllers/super_admin_controller/careerGrowth/yoga/yogaTestController.js";
import { verifyToken } from "../../../../middleware/authMiddleware.js";
import { SuperAdminVerifyToken } from "../../../../middleware/superAdminMiddleware.js";

// import Upload from "../../../../middleware/videoMiddleware.js";

// format
// /yoga'
const Upload = multer()

const router = express.Router();

router.post(
  "/upload-video",
  Upload.fields([
    { name: "yoga_video", maxCount: 1 },
    { name: "thumbnail", maxCount: 1 }
  ]),
  yogavideocreate
);

router.put(
  "/update-video/:id",
  Upload.fields([
    { name: "yoga_video", maxCount: 1 },
    { name: "thumbnail", maxCount: 1 }
  ]),
  yogaVideoUpdate
);

router.post("/all_videos", Upload.none(), verifyToken, getAllVideos)


// router.post("/all_videos_admin",Upload.none(),SuperAdminVerifyToken, getAllYogaVideosAdmin)
router.post("/get_all_career_growth_yogas", Upload.none(), getAllCareerGrowthYogas)

router.put("/delete_yoga", Upload.single("video"), delete_Yoga_videos);

// YOGA TEST ROUTES

router.post('/create-question-yoga', upload.none(), yogaCreateQuestion);
router.post('/get-question-yoga', verifyToken, upload.none(), yogaGetQuestion)
router.post('/evaluate-answers-yoga', verifyToken, upload.none(), yogaTestValidation);
router.get('/get-test-response-yoga', verifyToken, upload.none(), getYogaTestResponse)
router.post('/delete-test-response', upload.none(), deleteYogaTestResponse)

router.post("/yoga-video-status", verifyToken, upload.none(), updateVideoStatus)
// router.post('/view-certificate-skill-development', upload.none(), skillDevelopmentViewCertificate)
router.post("/isValidTest", upload.none(), verifyToken, yogaCheckValidTest)

router.post("/yogaTestDetails", upload.none(), verifyToken, getYogaTestDetails)

router.get("/history", upload.none(), verifyToken, getYogaHistory);
router.post("/get_all_test_result_details", getAllTestResultDetails);
router.post('/get_all_test_result_details_count', getAllTestResultDetailsCount);

router.post("/delete_yoga_test_result_details", upload.none(), delete_Yoga_Test_result_details);


router.post("/video/status-update", upload.none(), verifyToken, updateVideoProgress);

router.post("/video/status", upload.none(), verifyToken, getVideoProgress);


export default router;
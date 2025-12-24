import express from "express";
import multer from "multer";
import { upload } from "../../../../middleware/uploadMiddleware.js";
import {
  createinnerSkill, getSkill, updateSkill, removeSkill, audiocreate, getSingleAudio, updateAudio, removeAudio, getAllAudio,
  pdfcreate, updatePdfItem,updatePdf, getAllPdf, getAllSkill, createBlogSkill, getInnerSkill, markPdfAsRead, markAudioAsHeard, updateInnerSkill, updateInnerSkillImage, updateSkillImageOnly,
  getAudioCompletionPercentageforParent, createVideoCollection, getVideosBySkillId, updateVideoCollection, updateVideoCollectionBySkillAndTitle, markVideoAsWatch, addVideosInCollection, updateWatchProgress,
  courseStatus
} from "../../../../controllers/super_admin_controller/careerGrowth/skillDevelopment/skilldevelopment.controller.js";
import { checkValidTestSkillDevelopment, getTestResponse, skillDevelopmentCreateQuestion, skillDevelopmentGetQuestion, skillDevelopmentTestDetail, skillDevelopmentTestValidation, skillDevelopmentViewCertificate } from "../../../../controllers/super_admin_controller/careerGrowth/skillDevelopment/testController.js";
import { verifyToken } from "../../../../middleware/authMiddleware.js";
const Upload = multer()


const pdfStorage = multer.memoryStorage(); // Store in memory or use disk storage
const pdfFileFilter = (req, file, cb) => {
  if (file.mimetype === "application/pdf") {
    cb(null, true); // Accept the file
  } else {
    cb(new Error("Only .pdf files are allowed!"), false); // Reject the file
  }
};



const uploadPDFAndVideo = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, 
  },
  fileFilter: (req, file, cb) => {
    if (file.fieldname === "pdf_file") {
      if (file.mimetype === "application/pdf") {
        cb(null, true);
      } else {
        cb(new Error("Only PDF files are allowed for PDF upload"), false);
      }
    } else if (file.fieldname === "video_file") {
      if (file.mimetype.startsWith("video/")) {
        cb(null, true);
      } else {
        cb(new Error("Only video files are allowed for video upload"), false);
      }
    } else {
      cb(new Error("Unexpected field"), false);
    }
  }
}).fields([
  { name: "pdf_file", maxCount: 1 },
  { name: "video_file", maxCount: 1 }
]);

const router = express.Router();

const uploadPDF = multer({ storage: pdfStorage, fileFilter: pdfFileFilter });

// Use .fields() to handle multiple images

router.post(
  "/createblogskill",
  upload.fields([
    { name: "cover_image", maxCount: 1 },
  ]),
  createBlogSkill
);

router.put(
  "/blogimage/:id",
  upload.fields([
    { name: "cover_image", maxCount: 1 },
  ]),
  updateSkillImageOnly
);

router.post(
  "/createskill",
  upload.fields([
    { name: "inner_image", maxCount: 1 },
    { name: "course_details_pdf", maxCount: 1 }
  ]),
  createinnerSkill
);

router.get("/getskill/:id", getSkill)

router.get("/getinnerskill/:id", verifyToken, getInnerSkill)

router.get("/getallskill", verifyToken, getAllSkill)

router.put("/editskill/:id", upload.fields([
  { name: "cover_image", maxCount: 1 }
]), updateSkill)

router.put("/editinnerskill/:id", upload.fields([
  { name: "inner_image", maxCount: 1 }
]), updateInnerSkill)

router.put("/editinnerskillimage/:id", upload.fields([
  { name: "inner_image", maxCount: 1 }, { name: "transcript_image", maxCount: 1 }
]), updateInnerSkillImage)


router.delete("/removeskill/:id",
  removeSkill)


router.post(
  "/addaudio", upload.any(),
  // upload.fields([
  //     // { name: "audio", maxCount: 1 },
  //     { name: "transcript_image", maxCount: 1 }
  // ]),
  audiocreate
);

router.post("/get_all_audio_by_id", Upload.single(), verifyToken, getAllAudio)

router.get("/getsingleaudio/:id", getSingleAudio)

router.put("/editsingleaudio/:id", updateAudio)

router.delete("/removeaudio/:id",
  removeAudio)


// PDF DATAS ROUTER

router.post("/createpdf", uploadPDFAndVideo, pdfcreate);

router.post("/editpdfvideo", uploadPDFAndVideo, updatePdfItem)

router.put("/editsinglepdf/:id", Upload.single("pdf_file"), updatePdf)


router.post("/get_pdf_list_by_id", Upload.single(), getAllPdf)

router.post("/markreadpdf", Upload.single(), verifyToken, markPdfAsRead)

router.post("/markreadaudio", Upload.single(), markAudioAsHeard)

// Skill Development Test Routes

router.post('/create-question-skill-development', upload.none(), skillDevelopmentCreateQuestion);
router.post('/get-question-skill-development', upload.none(), skillDevelopmentGetQuestion)
router.post('/evaluate-answers-skill-development', upload.none(), skillDevelopmentTestValidation);
router.post('/get-test-response-skill-development', upload.none(), getTestResponse)
router.post('/view-certificate-skill-development', upload.none(), skillDevelopmentViewCertificate)
router.post("/isValidTest", upload.none(), verifyToken, checkValidTestSkillDevelopment)
router.post("/skillDevelopmentTestDetails", upload.none(), verifyToken, skillDevelopmentTestDetail)

// Student route
router.get('/get-coursestatus', upload.none(), verifyToken, courseStatus);
router.post('/get-coursestatus/parent', upload.none(), getAudioCompletionPercentageforParent);

router.post("/create/skillvideo",Upload.single('video'), createVideoCollection);
router.post("/skills_videos", Upload.single("video_url"), addVideosInCollection);

router.post("/skill-videos-get", upload.none(), getVideosBySkillId);
router.post("/skill-videos-edit", Upload.single(), updateVideoCollection);
router.post("/skill-videos-edit-title", Upload.single(), updateVideoCollectionBySkillAndTitle);
router.post("/mark-video-watch", Upload.single(), markVideoAsWatch);
router.post("/mark-video-timing", Upload.single(), updateWatchProgress);

export default router;
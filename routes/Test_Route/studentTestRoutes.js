import express from 'express';
import { createQuestion ,getQuestions,validateAnswers,getTestPerformance,getRewardPoints,getAllQuestions, getAllQuestionsAndAnswers, saveLiveTestResponse, checkLiveTestResponse, showNumberofAttempts, validTest, getStudentResponse,newUpdateStudentProfileImage, testDetails} from '../../controllers/Testcontroller/studentTestController.js';
import multer from 'multer';
import { verifyToken } from '../../middleware/authMiddleware.js';
import { ai_validate_answers, upload_image_answers } from '../../controllers/Testcontroller/ai_validation.controller.js';
import path from 'path';
import { SuperAdminVerifyToken } from '../../middleware/superAdminMiddleware.js';
// import { upload_image } from '../../controllers/Testcontroller/upload_image.controller.js';

const router = express.Router();


const storage = multer.memoryStorage();
const upload = multer({ 
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, 
    fileFilter: (req, file, cb) => {
        const filetypes = /jpeg|jpg|png|gif/;
        const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = filetypes.test(file.mimetype);
        return extname && mimetype ? cb(null, true) : cb(new Error('Only image files are allowed!'), false);
    }
});

const uploadAnswerMulter = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|heic|heif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype.toLowerCase());
    if (extname && mimetype) {
      cb(null, true);
    } else {
      cb(new Error("Only .png, .jpg, .jpeg, or .heic images are allowed!"), false);
    }
  },
});


const uploadDiagramImages = upload.fields([{
  name: "questionImage", maxCount: 5
}, {
  name: "answerImage", maxCount: 5
}]);

const uploadAnswers = uploadAnswerMulter.any()

router.post('/create-question',((req,res, next) => {
    uploadDiagramImages(req, res, function (err){
        if(err instanceof multer.MulterError){
            return res.status(400).json({ status: 'error', message: 'Multer error', error: err.message });
        }else if (err) {
            return res.status(400).json({ status: 'error', message: 'Upload failed', error: err.message });
        }
        next()
    })
}) ,  createQuestion);

router.post("/get-questions", upload.none() , verifyToken,getQuestions); 
router.post('/student-Test-submit', upload.none(), verifyToken,validateAnswers);
router.post("/student-Test-Performance",verifyToken, getTestPerformance);
router.post('/reward-points', verifyToken, getRewardPoints);
router.post("/save-live-test-response", upload.none(), verifyToken, saveLiveTestResponse)
router.post("/checkLiveTestResponse", upload.none(), verifyToken, checkLiveTestResponse)
router.post("/checkValidTest", upload.none(), verifyToken, validTest)
router.post("/get-Student-Test-Response", upload.none(), verifyToken, getStudentResponse)
router.post("/upload_image_answers/:sessionId", uploadAnswers, upload_image_answers)
router.post("/ai_validate_answers",  uploadAnswers, verifyToken, ai_validate_answers);
router.post("/uploadprofileimage",upload.single('file'), verifyToken, newUpdateStudentProfileImage);
router.post("/testDetails", upload.none(), verifyToken, testDetails)


export default router;
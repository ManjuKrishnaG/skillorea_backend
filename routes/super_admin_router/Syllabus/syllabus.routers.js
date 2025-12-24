import express from "express"
import { SuperAdminVerifyToken } from "../../../middleware/superAdminMiddleware.js";
import { check_has_question, clone_questions, createQuestion, delete_question, getAllQuestions, getAllSubjects, getChapters, getFilteredSubjects, getQuestionDetails, updateQuestion, updateSubject } from "../../../controllers/super_admin_controller/Syllabus/syllabus.controller.js";
import { upload } from "../../../middleware/uploadMiddleware.js";
import multer from "multer";
import path from "path"
// app.use("/superAdmin/syllabus", superAdminSylabusRoutes)


const storage = multer.memoryStorage();
const uploadQues = multer({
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

const uploadDiagramImages = uploadQues.any()

const router = express.Router()

router.post("/getChapters", upload.none(),SuperAdminVerifyToken, getChapters); 
router.post("/get-all-subjects", upload.none(), SuperAdminVerifyToken,getAllSubjects);
router.post("/get-filtered-subjects", upload.none(), SuperAdminVerifyToken, getFilteredSubjects);
router.post("/update-subject", upload.single("fileUploadImg"),SuperAdminVerifyToken, updateSubject); 


router.post('/upload-questions', SuperAdminVerifyToken, uploadDiagramImages, createQuestion);
router.get('/getAllQuestions',upload.none(), SuperAdminVerifyToken, getAllQuestions );
router.get('/getQuestionDetails/:id',upload.none(), SuperAdminVerifyToken, getQuestionDetails );

router.post("/updateQuestion", SuperAdminVerifyToken, uploadDiagramImages, updateQuestion)
router.post("/deleteQuestion", SuperAdminVerifyToken, upload.none(), delete_question)

router.post("/hasQuestionCollection",  upload.none(), check_has_question)
router.post("/cloneQuestions", upload.none(), SuperAdminVerifyToken, clone_questions)


export default router
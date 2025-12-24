import express from 'express';
import { getAllQuestions, getAllQuestionsAndAnswers, delete_chapter_question_answer, showNumberofAttempts} from '../../controllers/Testcontroller/studentTestController.js';
import multer from 'multer';
import { verifyToken } from '../../middleware/authMiddleware.js';
import { SuperAdminVerifyToken } from '../../middleware/superAdminMiddleware.js';

const router = express.Router();

// Multer setup for handling multiple image uploads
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


router.get('/readallquestions',upload.none(), verifyToken, getAllQuestions );

router.get("/attempts", upload.none(), verifyToken, showNumberofAttempts);

router.get('/readallquestionsandanswers/:id',upload.none(), getAllQuestionsAndAnswers );

router.put('/chapter_questions_answers_delete/:id', upload.none(), SuperAdminVerifyToken, delete_chapter_question_answer);


export default router;
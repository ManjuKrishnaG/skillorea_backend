import express from 'express';
import multer from 'multer'; 
import {
  getTopStudentsByBoardAndGrade,
  getTopStudentsByBoardAndGradeStudent,
  topperlist
} from "../../controllers/TopperRank/rewardRankingController.js";
import { verifyToken } from '../../middleware/authMiddleware.js';

const router = express.Router();
const upload = multer(); 

router.post('/top-students', upload.none(), verifyToken, getTopStudentsByBoardAndGrade);

router.post('/top-studentsdashboard', upload.none(), getTopStudentsByBoardAndGradeStudent);

router.post('/topperlist', upload.none(), topperlist);


export default router;
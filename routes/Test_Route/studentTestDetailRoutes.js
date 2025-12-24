import express from "express";
import multer from "multer";
import { getStudentTestDetails } from "../../controllers/Testcontroller/studentTestDetailController.js";
import { verifyToken } from "../../middleware/authMiddleware.js"; 
const router = express.Router();
const upload = multer(); 


router.post("/studentTestDetail", upload.none(), verifyToken, getStudentTestDetails);

export default router;

import express from "express";
import multer from "multer";
import {
  createSubject,
  getSubjects,
  getSubjectById,
  updateSubject,
  deleteSubject,
} from "../controllers/subject_controller.js";
import { verifyToken } from "../middleware/authMiddleware.js"; 
import { SuperAdminVerifyToken } from "../middleware/superAdminMiddleware.js";


const router = express.Router();

const storage = multer.memoryStorage();
const upload = multer({ storage });

// Define routes
router.post("/create-subject", upload.single("fileUploadImg"),createSubject); 
router.post("/get-subjects", upload.none(), verifyToken, getSubjects);

router.get("/:id", verifyToken, getSubjectById); 
router.post("/update-subject", upload.single("fileUploadImg"), updateSubject); 
router.post("/delete-subject",upload.none(), deleteSubject); 

export default router;
import express from "express";
import multer from "multer";
import {
  getGraphData,
  getStudentActivitiesByDate,
  getStudentActivitiesByDateMobile
} from "../controllers/Student_Activity.js";
import {verifyToken} from "../middleware/authMiddleware.js"

const router = express.Router();


const upload = multer();




router.post("/dashboard-graph", upload.none(),verifyToken, getGraphData);

router.post("/activities",upload.none(),verifyToken, getStudentActivitiesByDate);

router.post("/activities-mobile",upload.none(),verifyToken, getStudentActivitiesByDateMobile);

export default router;
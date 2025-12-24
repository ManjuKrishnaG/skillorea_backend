import express from "express";
import multer from "multer";
import {
  
  dashboardWidgets,
  getMonthlyProgress,
} from "../../controllers/Dashboard/dashboardController.js";
import { verifyToken } from "../../middleware/authMiddleware.js";

const router = express.Router();
const upload = multer();


// Combine Api for mobile
router.post("/dashboard-widgets", upload.none(),verifyToken, dashboardWidgets);

router.post("/test-performance/month", upload.none(), verifyToken, getMonthlyProgress);

export default router;

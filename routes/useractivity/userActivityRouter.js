import express from "express";
import { getActivitySummary, getMonthlyActivity, getUserActivitySummary, logUserActivity } from "../../controllers/userActivity.js";
import { verifyToken } from "../../middleware/authMiddleware.js";
import { upload } from "../../middleware/uploadMiddleware.js";


const router = express.Router();


router.post('/user/activity', upload.none(),verifyToken, logUserActivity);
router.post('/user/activity/log', upload.none(),verifyToken,getUserActivitySummary)
router.post('/user/activity/graph',getMonthlyActivity)
router.post('/activity-summary',getActivitySummary);

export default router;
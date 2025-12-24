import express from "express";
import { 
  logTeacherActivity, 
  getTeacherMonthlyActivity, 
  getTeacherTeachersActivitySummary, 
  getTeacherActivitySummary 
} from "../../controllers/Teacher/teacherLoginActivity.js";

import { upload } from "../../middleware/uploadMiddleware.js";

const router = express.Router();

router.post('/teacher/activity', upload.none(), logTeacherActivity);
router.post('/teacher/activity/summary', upload.none(), getTeacherTeachersActivitySummary);
router.post('/teacher/activity/graph', upload.none(), getTeacherMonthlyActivity);
router.post('/teacher/activity-summary', upload.none(),  getTeacherActivitySummary);

export default router;
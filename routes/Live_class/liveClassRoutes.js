import express from 'express';
import { getMeetings, joinMeeting, meetingHistory, meetingHistoryForParent } from '../../controllers/Live_class_controller/liveClassController.js';
import { verifyToken } from '../../middleware/authMiddleware.js';
import { parentVerifyToken } from '../../middleware/parentMiddleware.js';

//   app.use("/api/liveClass", liveClassRoutes);

const router = express.Router();


router.get("/meetings", verifyToken, getMeetings)

router.get("/join/meeting", verifyToken, joinMeeting)

router.get("/meeting/history", verifyToken, meetingHistory)


router.get("/meeting/history/parent",parentVerifyToken, meetingHistoryForParent)


export default router
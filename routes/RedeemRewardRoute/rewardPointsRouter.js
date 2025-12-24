import express from "express";
import { verifyToken } from "../../middleware/authMiddleware.js";
import { getRewardPointsHistory, getRewardPointsHistoryParent } from "../../controllers/reward_points/rewardPointsController.js";
import { upload } from "../../middleware/uploadMiddleware.js";
import { parentVerifyToken } from "../../middleware/parentMiddleware.js";

const router = express.Router();


// reward point history
router.post("/rewardpoint-history", upload.none(), verifyToken, getRewardPointsHistory)

router.post("/rewardpoint/parent-history", upload.none(), parentVerifyToken, getRewardPointsHistoryParent)

export default router;

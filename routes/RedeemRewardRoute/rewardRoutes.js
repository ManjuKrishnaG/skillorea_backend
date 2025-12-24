import express from "express";
import multer from "multer";
import { redeemRewardPoints } from "../../controllers/RedeemRewardController/redeemRewardController.js";
import { verifyToken } from "../../middleware/authMiddleware.js";
import { getRewardPointsHistory } from "../../controllers/reward_points/rewardPointsController.js";


const router = express.Router();
const storage = multer.memoryStorage();
const upload = multer({ storage });

// POST /api/rewards/redeem
router.post("/redeem",upload.none(), redeemRewardPoints);


// reward point history
// router.get("/rewardpoint-history", verifyToken, getRewardPointsHistory)

export default router;

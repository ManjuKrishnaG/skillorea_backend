import express from 'express';
import {

  shareAppWithReferral,
  handleReferralSignup
  
} from '../../controllers/Student Referral Controller/studentReferralController.js';

import { verifyToken } from '../../middleware/authMiddleware.js';
import { generate_referral_code, verify_referral_code } from '../../controllers/Student Referral Controller/referAFriendController.js';
import { upload } from '../../middleware/uploadMiddleware.js';

const router = express.Router();

// Generate or get referral code


// Hari Bro

// router.post("/share/referral", verifyToken ,shareAppWithReferral);

// Route to handle signup with referral code
// router.post("/referral/signup", handleReferralSignup);

// Yoges code

router.get("/share/referral", verifyToken, generate_referral_code)

router.post("/referral/verify", upload.none(), verifyToken, verify_referral_code)


export default router;
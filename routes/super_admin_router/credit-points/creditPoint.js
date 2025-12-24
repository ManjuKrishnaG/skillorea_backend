import express from 'express';
import { upload } from '../../../middleware/uploadMiddleware.js';
import { showCreditPoints } from '../../../controllers/super_admin_controller/doctor/doctorregistration/registrationdoctor.controller.js';
import { doctorVerifyToken } from '../../../controllers/super_admin_controller/doctor/doctorAuthMiddleware.js';
import { verifyToken } from '../../../middleware/authMiddleware.js';


// url /api/creditPoints

const router = express.Router();

router.get("/show-credit-points", upload.none(),verifyToken, showCreditPoints)

export default router
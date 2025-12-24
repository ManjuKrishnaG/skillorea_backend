import express from 'express';
import multer from 'multer';
import { upload } from '../../../../middleware/uploadMiddleware.js';
import { createSpeciality,getAllspeciality,deleteSpeciality } from "../../../../controllers/super_admin_controller/doctor/speciality/speciality.controller.js";
import { SuperAdminVerifyToken } from '../../../../middleware/superAdminMiddleware.js';
import { verifyToken } from '../../../../middleware/authMiddleware.js';


// API START
// /api/doctor

const storage = multer.memoryStorage();

const router = express.Router();

router.post('/createspeciality',  upload.fields([
    { name: "speciality_icon", maxCount: 10 },
]),SuperAdminVerifyToken, createSpeciality);

router.get('/readallspeciality', verifyToken,getAllspeciality) // deleted verifySuperAdmin

router.put('/removespeciality',SuperAdminVerifyToken, upload.none(),deleteSpeciality );

export default router;
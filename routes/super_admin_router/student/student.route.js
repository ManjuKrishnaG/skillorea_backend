import express from 'express';
import multer from 'multer';
import { upload } from "../../../middleware/uploadMiddleware.js";
import { requestStudentDelete } from "../../../controllers/super_admin_controller/student/student.controller.js";
import { SuperAdminVerifyToken } from '../../../middleware/superAdminMiddleware.js';
const Upload = multer();

const router = express.Router();


router.post('/remove-student', SuperAdminVerifyToken,upload.none(),  requestStudentDelete);


export default router;
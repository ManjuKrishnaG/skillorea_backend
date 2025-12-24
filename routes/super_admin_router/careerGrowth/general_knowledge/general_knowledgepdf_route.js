import express from "express";
import multer from "multer";

import {createGeneralKnowledgePdf,postGeneralKnowledgePdfs} from "../../../../controllers/super_admin_controller/careerGrowth/generalKnowledge/general_knowledge_pdf_controller.js"
import { SuperAdminVerifyToken } from "../../../../middleware/superAdminMiddleware.js";
import { verifyToken } from "../../../../middleware/authMiddleware.js";

const storage = multer.memoryStorage();
const router = express.Router();
const upload = multer({ storage });


router.post('/pdf', upload.single('file'),createGeneralKnowledgePdf);
router.post('/get-pdf', upload.none(), verifyToken, postGeneralKnowledgePdfs);

export default router;
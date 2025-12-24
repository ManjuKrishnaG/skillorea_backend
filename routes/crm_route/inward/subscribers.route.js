import express from 'express';
import multer from "multer";
import { get_subscribers } from '../../../controllers/crm/inward/subscribersController.js';
import { get_inward_outward_report_list,get_inward_outward_filter_report_list } from '../../../controllers/crm/report/report.Controller.js';
import { commonAuthMiddleware } from '../../../middleware/commonAuthMiddleware.js';
import { verifyToken } from '../../../middleware/authMiddleware.js';


const router = express.Router();
const storage = multer.memoryStorage();
const upload = multer({ storage });

router.post('/subscribers_list',commonAuthMiddleware,upload.none(),get_subscribers);
router.post('/report_list',commonAuthMiddleware,upload.none(),get_inward_outward_report_list);
router.post('/filter_report_list',commonAuthMiddleware,upload.none(),get_inward_outward_filter_report_list);



// Razor Pay

export default router;
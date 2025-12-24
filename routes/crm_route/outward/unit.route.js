import express from 'express';
import multer from 'multer';
import {create_outward,getAllOutwards,update_outward,deleteOutward} from '../../../controllers/crm/outward/units.controller.js';
import { commonAuthMiddleware } from '../../../middleware/commonAuthMiddleware.js';

// API START
const router = express.Router();
const storage = multer.memoryStorage();
const upload = multer({ storage });
// Create a new sale
router.post('/create_outward',create_outward,commonAuthMiddleware,upload.none());
router.put('/update_outward',update_outward,commonAuthMiddleware,upload.none());
router.post('/get_outward_list',getAllOutwards,commonAuthMiddleware,upload.none());
router.post('/deleteOutward',deleteOutward,commonAuthMiddleware,upload.none());


export default router;
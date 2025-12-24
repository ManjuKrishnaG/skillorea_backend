import express from 'express';
import multer from 'multer';
import { createUnits, getAllunitlist, deleteUnits, updateUnits } from "../../../controllers/crm/inward/units.controller.js";
import { commonAuthMiddleware } from '../../../middleware/commonAuthMiddleware.js';

// API START

const storage = multer.memoryStorage();
const router = express.Router();

router.post('/createunit', createUnits);

router.post("/getAllinvestor/unit",commonAuthMiddleware, getAllunitlist)
router.delete("/delete/units", commonAuthMiddleware, deleteUnits)
router.put("/update/units", commonAuthMiddleware, updateUnits)

export default router;
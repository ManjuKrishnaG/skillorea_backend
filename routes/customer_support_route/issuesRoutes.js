import express from 'express';
import { createIssue, getIssues, editIssue, deleteIssue } from '../../controllers/cutomer_support _controller/issueController.js';
import multer from "multer";

const storage = multer.memoryStorage();
const router = express.Router();
const upload = multer({ storage });


router.post('/create', upload.none(), createIssue);
router.post('/getall', upload.none(), getIssues);
router.post('/edit', upload.none(), editIssue);
router.post('/delete', upload.none(), deleteIssue);

export default router;

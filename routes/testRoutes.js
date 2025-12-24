// src/routes/testRoutes.js
import express from 'express';
import { submitTest } from '../controllers/testController.js';

const router = express.Router();

// Route for submitting the test
router.post('/submit-test', submitTest);

export default router;

import express from 'express';
import { translateTextController } from '../../controllers/languageContoller/languageController.js';
import { upload } from '../../middleware/uploadMiddleware.js';
const router = express.Router();
router.post('/language/changeLanguage', upload.none(), translateTextController);
 
export default router;
import express from 'express';
import { 
  getVersionInfo,
  updateVersion
} from '../../controllers/AppVersionContoller/appVersionContoller.js';

const router = express.Router();


// Legacy routes (if needed for existing clients)
router.post('/check-version', getVersionInfo);
router.post('/update-version', updateVersion);

export default router;
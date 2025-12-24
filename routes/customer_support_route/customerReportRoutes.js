import express from 'express';
import multer from "multer";
import {
  createCustomerReport,
  getAllCustomerReports,
  updateTicketStatus,
  getAllCustomerReportsStudent,
  createCustomerReportLogin,
  createCustomerReportParent,
  getAllCustomerReportForParentDashboard,
  getOneCustomerReportsStudent
 
} from '../../controllers/cutomer_support _controller/customerReportController.js';
import { parentVerifyToken } from '../../middleware/parentMiddleware.js';
const router = express.Router();


const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 5 }, // Max 5 images
});

router.post(
  "/customer-support",
  upload.array("images", 5), // accept up to 5 images
  createCustomerReport
);
router.post('/get-one-student-reports',upload.none(), getOneCustomerReportsStudent);
router.post('/reports/all', upload.none(),getAllCustomerReports);
router.post('/tickets/update-status', upload.none(), updateTicketStatus);
router.post('/student-reports',upload.none(), getAllCustomerReportsStudent);
router.post('/student-reports/parent',upload.none(),parentVerifyToken, getAllCustomerReportForParentDashboard);
router.post('/customer-support-login',upload.none(), createCustomerReportLogin);

router.post('/customer-support-parent',upload.none(),createCustomerReportParent)


export default router;

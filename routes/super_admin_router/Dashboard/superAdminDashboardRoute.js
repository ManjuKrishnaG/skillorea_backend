import express from "express";
import multer from 'multer';
import {SuperAdminVerifyToken} from "../../../middleware/superAdminMiddleware.js";
import { superAdminDashboardWidgets,getgraphyStudentCounts,getUserCounts,getVendorDoctorCounts,getAllUsers} from "../../../controllers/super_admin_controller/Dashboard/superAdminDashboard.js";

const router = express.Router();
const storage = multer.memoryStorage(); 
const upload = multer({ storage });

router.post("/superadmin-widgets",upload.none(),SuperAdminVerifyToken, superAdminDashboardWidgets);
router.post('/students/graph-counts', upload.none(),SuperAdminVerifyToken,getgraphyStudentCounts);
router.post('/counts/users',upload.none(),SuperAdminVerifyToken, getUserCounts);
router.post('/counts/vendors-doctors',upload.none(),SuperAdminVerifyToken, getVendorDoctorCounts);
router.post('/getallusers',upload.none(),SuperAdminVerifyToken,getAllUsers);

export default router;

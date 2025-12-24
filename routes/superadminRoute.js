import express from "express";
import {
  registerSuperAdmin,
  superadmin_getProfile,
  superAdminconfirmRegistration,
  listDeleteRequests,
  updateStudentDeleteStatus,
  superAdmin_logout,
  updateSuperAdminProfileImage
} from "../controllers/superadminController.js";
import { getAllBoardsTeacherCount }from "../controllers/super_admin_controller/superAdminTeacherPannel/superAdminTeacher.js";

import multer from "multer";
import { SuperAdminVerifyToken } from "../middleware/superAdminMiddleware.js";

const router = express.Router();

// Set up multer to handle form data without file uploads
const upload = multer();

// Change the route path as needed
// For example, updating the route name to "/register-superadmin"
router.post("/register-superadmin", upload.none(), registerSuperAdmin);
router.post("/superadmin-confirmation", upload.none(), superAdminconfirmRegistration);

router.post('/superadmin-profile',upload.none(),SuperAdminVerifyToken, superadmin_getProfile );

router.post('/update-superadmin/profile-image', 
  upload.single('file'),
  SuperAdminVerifyToken,
  updateSuperAdminProfileImage
);

router.post('/student-delete-list', upload.none(), SuperAdminVerifyToken, listDeleteRequests);
router.post('/update-delete-status', upload.none(), SuperAdminVerifyToken, updateStudentDeleteStatus);


router.post('/superAdmin_logout', upload.none(), superAdmin_logout)


// SUPER ADMIN TEACHER PANEL ROUTES

router.post('/boards-teacher-count', getAllBoardsTeacherCount);


export default router;

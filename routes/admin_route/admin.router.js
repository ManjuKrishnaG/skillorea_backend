import express from 'express';
import multer from 'multer';
import { verifyAdminMiddleware } from '../../middleware/adminMiddleware.js';
import {SuperAdminVerifyToken} from '../../middleware/superAdminMiddleware.js';
import { createAdmin, getSingleAdmin,getAdminData, editAdminData, deleteAdmin, adminLogin, editAdminStatus, tempLoginAdmin,tempConfirmLoginAdmin,adminLogout,sendPasswordResetCode,confirmPasswordReset,updateAdminProfileImage} from "../../controllers/admin/admin.controller.js";
const upload = multer();

const router = express.Router();

// SuperAdmin Routes These routes are protected by SuperAdminVerifyToken middleware
router.post('/register',upload.none(),SuperAdminVerifyToken,createAdmin);

router.get('/readadmin',SuperAdminVerifyToken, upload.none(), getSingleAdmin);

router.get('/readAlladmin',SuperAdminVerifyToken, getAdminData);

router.put('/editAdmin',SuperAdminVerifyToken, upload.none(), editAdminData);

router.put('/editStatus',SuperAdminVerifyToken,editAdminStatus);

router.delete('/removeadmin/:id',SuperAdminVerifyToken, deleteAdmin);




//Admin Routes

router.post('/admin-register', verifyAdminMiddleware,upload.none(),createAdmin);

router.post('/tem-login', upload.none(),tempLoginAdmin );

router.post('/temp-confirm-login', upload.none(),tempConfirmLoginAdmin );

router.post('/login', upload.none(),adminLogin );

router.post('/logout', upload.none(),adminLogout );

router.post('/reset-password', upload.none(),sendPasswordResetCode );

router.post('/confirm-password', upload.none(),confirmPasswordReset );

router.get('/admin-readadmin',verifyAdminMiddleware, upload.none(), getSingleAdmin);

router.get('/admin-readAlladmin',verifyAdminMiddleware, getAdminData);

router.put('/admin-editAdmin',verifyAdminMiddleware, upload.none(), editAdminData);

router.put('/admin-editStatus',verifyAdminMiddleware,editAdminStatus);

router.delete('/admin-removeadmin/:id',verifyAdminMiddleware, deleteAdmin);


router.post(
  '/profile-image',
  verifyAdminMiddleware, 
  upload.single('profileImage'), 
  updateAdminProfileImage 
);



export default router;
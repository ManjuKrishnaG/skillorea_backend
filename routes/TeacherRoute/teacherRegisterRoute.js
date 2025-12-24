import express from 'express';
import multer from 'multer';
import {registerTeacher,sendPasswordResetCode,confirmPasswordReset, tempConfirmLoginTeacher,softDeleteTeacher, get_current_user} from '../../controllers/Teacher/teacherRegisterController.js'; 
import { login } from '../../controllers/Teacher/teacherLoginController.js';
import { getTeachers,editTeacher } from '../../controllers/Teacher/teacherTableController.js'
import { getTeacherProfile,TeacherProfileImage } from '../../controllers/Teacher/teacherProfile.js';
import { teacherVerifyToken } from '../../middleware/teacherMiddleware.js';

const router = express.Router();
const storage = multer.memoryStorage(); 
const upload = multer({ storage });



router.post('/register', upload.none(), registerTeacher );

router.post("/temp-confirm-login", upload.none(), tempConfirmLoginTeacher);

router.post("/login", upload.none(), login)

router.get("/getUserStatus", teacherVerifyToken, get_current_user)

router.post('/reset-password', upload.none(),sendPasswordResetCode );

router.post('/confirm-password', upload.none(),confirmPasswordReset );

router.post("/profile", teacherVerifyToken, getTeacherProfile);

router.post('/edit-profile', upload.single('profileImage'), teacherVerifyToken,TeacherProfileImage );

router.post('/delete-teacher', upload.none(),softDeleteTeacher );

router.post('/teacher-table', upload.none(),getTeachers );

router.post("/edit",upload.none(), editTeacher);


export default router;
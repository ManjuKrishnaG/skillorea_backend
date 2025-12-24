import express from 'express';
import multer from 'multer';
import { registerParent,confirmParent ,resendParentOTP,forgotParentPassword,resetParentPassword,loginParent,logoutParent, getCurrentParentStatus, selectedStudent,getSubjects,getFilteredSubjectChapters, get_student_test_response} from '../../controllers/Parent/parentController.js'; 
import { parentVerifyToken } from '../../middleware/parentMiddleware.js';

const router = express.Router();
const storage = multer.memoryStorage(); 
const upload = multer({ storage });



router.post('/register',   upload.none(), registerParent);
router.post('/confirm',upload.none(), confirmParent);
router.post('/resend-otp',upload.none(), resendParentOTP);
router.post('/forgot-password', upload.none(), forgotParentPassword);
router.post('/reset-password', upload.none(), resetParentPassword);
router.post("/login", upload.none(),loginParent );
router.post("/logout", upload.none(), logoutParent);

router.get("/getCurrentUser", parentVerifyToken, getCurrentParentStatus)
router.post("/set_selected_student", upload.none(), selectedStudent)
router.post("/get_subjects", upload.none(), getSubjects);
router.post("/get_subject_chapters", upload.none(), getFilteredSubjectChapters);

// Recent activity routes
router.post("/get_student_test_response", upload.none(), parentVerifyToken, get_student_test_response )

export default router;

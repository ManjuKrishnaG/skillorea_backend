import express from 'express';
import multer from 'multer';
import { parentVerifyToken } from "../../middleware/parentMiddleware.js";
import { dashboardWidgets,getMonthlyProgress,getGraphData,getTestPerformance,getTopStudentsByBoardAndGrade,getParentProfile, get_student_reward_points, getStudentActivitySummary, getRewardPointsHistory, getLast6TestStatsBySubject, getSkillDevelopmentPointsHistory} from '../../controllers/Parent/parentDashboardController.js'; 
import { get_doctor_ticket_student,getYogaTestResponse,getBookingsforuser ,getAudioCompletionPercentage,getAllSkill,getInnerSkill,getAllAudio,readAllPdf} from '../../controllers/Parent/parentMenuController.js';


const router = express.Router();
const storage = multer.memoryStorage(); 
const upload = multer({ storage });


// router.post('/dashboard-widgets', upload.none(), parentVerifyToken,dashboardWidgets);
router.post('/speed-meter', upload.none(), parentVerifyToken,getMonthlyProgress);
router.post('/graph', upload.none(), parentVerifyToken,getGraphData);
router.post('/test-performance', upload.none(),parentVerifyToken, getTestPerformance);
router.post('/topper-list', upload.none(),parentVerifyToken, getTopStudentsByBoardAndGrade);
router.get('/get-profile', upload.none(),parentVerifyToken, getParentProfile);

// Add routes as needed for the parent menu's
router.post('/dashboard-widgets', upload.none(), parentVerifyToken,dashboardWidgets);
router.post('/doctor-history',upload.none(),parentVerifyToken,get_doctor_ticket_student)
router.post('/yoga-history', upload.none(),parentVerifyToken,getYogaTestResponse );
router.post('/wellness-history', upload.none(),parentVerifyToken,getBookingsforuser);
router.post('/skilldevelopment-history', upload.none(),parentVerifyToken, getAudioCompletionPercentage);
router.post('/skilldevelopment-courselist', upload.none(),getAllSkill);
router.post('/getinnerskill/:id',upload.none(),getInnerSkill)
router.post('/skilldevelopment-audiolist', upload.none(),getAllAudio);
router.post('/skilldevelopment-pdf', upload.none(),readAllPdf);
router.post("/reward-point", upload.none(), get_student_reward_points)
router.post("/activity-summary",upload.none(),getStudentActivitySummary)
router.post("/reward-points-graph",upload.none(),getRewardPointsHistory)
router.post("/reward-points-skill",upload.none(),getSkillDevelopmentPointsHistory)
router.post("/syllabus/table-status",upload.none(),getLast6TestStatsBySubject)


export default router;
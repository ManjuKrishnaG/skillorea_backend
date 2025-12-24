import express from "express";
import multer from 'multer';
import { adminDashboardWidgets,admingetgraphyStudentCounts,admingetUserCounts,admingetVendorDoctorCounts} from "../../controllers/admin/adminDashboard.js";

const router = express.Router();
const storage = multer.memoryStorage(); 
const upload = multer({ storage });

router.post("/superadmin-widgets",upload.none(), adminDashboardWidgets);
router.post('/students/graph-counts', upload.none(),admingetgraphyStudentCounts);
router.post('/counts/users',upload.none(), admingetUserCounts);
router.post('/counts/vendors-doctors',upload.none(), admingetVendorDoctorCounts);


export default router;

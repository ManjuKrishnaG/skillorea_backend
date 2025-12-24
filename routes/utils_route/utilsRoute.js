import express from 'express';
import multer from 'multer';
import * as utils  from '../../controllers/utils/utilsController.js';
import { verifyToken } from '../../middleware/authMiddleware.js';
import { addDeclineReasons, getDeclineReasons } from '../../controllers/utils/declineReasons.js';

import {getUserNotifications,markOneNotificationAsRead,markAllNotificationsAsRead} from "../../utils/notification.js"

const router = express.Router(); 
// Set up multer to handle form-data (without file uploads)
const upload = multer(); // Use multer to parse form-data (key-value pairs)
router.post('/roles/create', upload.none(), verifyToken, utils.create_roles);  // Use upload.none() to handle form data without files
// grade routes
router.post('/grade/create', upload.none(),verifyToken, utils.create_grades);
router.get('/grade/list', upload.none(),utils.list_grades);
router.put('/grade/:id',  upload.none(),verifyToken, utils.update_grade);
router.delete('/grade/:id', upload.none(), verifyToken,utils.delete_grade);

// board routes
router.post('/student_board/create', upload.none(),verifyToken, utils.create_student_board);
router.get('/student_board/list', upload.none(), utils.list_student_boards);


// country state city
router.get('/country/list', upload.none(), utils.country_list)
router.post('/state/list', upload.none(), utils.state_list)
router.post('/city/list', upload.none(), utils.city_list)
router.post('/area/list', upload.none(), utils.area_list)

router.post("/locality/list", upload.none(), utils.locality_list)
router.post("/locality/add", upload.none(), utils.insert_locality)
router.post("/locality/list/new",upload.none(),utils.locality_list)

// reasons utils
router.post("/addDeclineReasons", upload.none(), addDeclineReasons)

router.post("/getDeclineReasons", upload.none(), getDeclineReasons)

router.post("/getnotifications", upload.none() , getUserNotifications)

router.put("/readnotifications", upload.none(), markOneNotificationAsRead)

router.put("/readallnotifications", upload.none(), markAllNotificationsAsRead)

export default router;
import express from "express";
import multer from "multer";
import { createGovexams, getAllgovexams, superAdmingetAllgovexams,editGovernmentExam,delete_Gov_exams } from "../../../../controllers/super_admin_controller/careerGrowth/government_exams/gov_examsController.js";
import {createGovernmentExamPdf, getGovernmentExamPdfs} from "../../../../controllers/super_admin_controller/careerGrowth/government_exams/governmentExamPdf_Controller.js"
import { verifyToken } from "../../../../middleware/authMiddleware.js";
const storage = multer.memoryStorage(); 
const upload = multer({ storage: storage });


const Upload = multer()

const router = express.Router();

router.post(
  "/add/images",
  Upload.fields([
    { name: "cover_image", maxCount: 1 },
    { name: "description_image", maxCount: 1 },
  ]),
  createGovexams
);


router.post("/list",upload.none(),verifyToken,getAllgovexams)

router.post("/super-admin-list",upload.none(),superAdmingetAllgovexams)

router.post("/edit", Upload.fields([
  { name: "cover_image", maxCount: 1 },
  { name: "description_image", maxCount: 1 },
]), editGovernmentExam);



router.put("/delete", upload.none(),delete_Gov_exams);

router.post("/upload-government-pdf", upload.none(),createGovernmentExamPdf);



router.post("/get-government-pdf", upload.none(),getGovernmentExamPdfs );

export default router;
import express from "express";
import multer from "multer";
import {
  uploadSubjectChapter,
  getFilteredSubjectChapters,
  getSubjectChapterById,
  updateSubjectChapter,
  deleteSubjectChapter,
  update_chapters_mind_2_matter_file,
  update_book_back_pdf,
  update_book_file_pdf,
  getAllSubjectChapters,
   updatePagesCount
} from "../controllers/syllabusuploadController.js";
import { verifyToken } from "../middleware/authMiddleware.js";
import { SuperAdminVerifyToken } from "../middleware/superAdminMiddleware.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 500 * 1024 * 1024 } // 500 MB

});


const uploadFields = upload.fields([
  { name: "file", maxCount: 1 }, 
  { name: "question_answerFiles", maxCount: 1 },
  { name : "mind_2_matter", maxCount: 1 },
  { name : "book_back_files", maxCount : 1},
  { name : "book_file", maxCount : 1},
]);

const router = express.Router();

router.post("/syllabus",
  uploadFields,
  SuperAdminVerifyToken,
  uploadSubjectChapter
);


router.post("/chapters", upload.none(),verifyToken, getFilteredSubjectChapters); 
router.get("/:id", getSubjectChapterById);
router.post("/syllabus-update", 
  uploadFields,
  updateSubjectChapter
);

// router.post("/updatePagesCount",updatePagesCount)
router.post("/update_mind_2_matter_pdf", upload.single("file"), SuperAdminVerifyToken, update_chapters_mind_2_matter_file);
router.post("/update_book_back_pdf", upload.single("file"), SuperAdminVerifyToken, update_book_back_pdf);
router.post("/update_book_file_pdf", upload.single("file"), SuperAdminVerifyToken, update_book_file_pdf);
router.post("/syllabus-delete",upload.none(), deleteSubjectChapter);
router.post("/syllabus-getall", upload.none(),getAllSubjectChapters); 
 router.post("/updatePagesCount",updatePagesCount)


export default router;

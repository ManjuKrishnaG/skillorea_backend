import express from "express";
import multer from "multer";
import { deleteVideo, getAllVideos, videocreate } from "../../../../controllers/super_admin_controller/careerGrowth/artsanddrawing/artsanddrawingController.js";
import { verifyToken } from "../../../../middleware/authMiddleware.js";
// import { upload } from "../../middleware/uploadMiddleware.js";

const Upload = multer()

const router = express.Router();

router.post(
  "/artdrawing/upload-video",
  Upload.fields([
    { name: "video", maxCount: 1 },
    { name: "thumbnail", maxCount: 1 }
  ]), 
  videocreate
);


router.get("/artdrawing/all_videos", verifyToken,getAllVideos)
router.put("/artdrawing/delete", Upload.single("video"), deleteVideo)

export default router;
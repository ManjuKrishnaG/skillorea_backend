import express from "express";
import { upload } from "../middleware/uploadMiddleware.js";
import {
  uploadStudentProfileImage,
  getStudentProfileImage,
  updateStudentProfileImage,
  deleteStudentProfileImage,
} from "../controllers/ProfileImageController.js";
import { verifyToken } from "../middleware/authMiddleware.js";

const router = express.Router();

// Upload Profile Image
router.post(
  "/:id/profile-image",
  upload.single("student_profile_img"),
  (req, res, next) => {
    next();
  },
  uploadStudentProfileImage
);

// Get Profile Image
router.get("/:id/profile-image", verifyToken,getStudentProfileImage);

// Update Profile Image
// Update Profile Image
router.put(
  "/:id/profile-image",
  verifyToken,
  upload.single("student_profile_img"),
  updateStudentProfileImage
);

// Delete Profile Image
router.delete("/:id/profile-image", verifyToken, deleteStudentProfileImage);

export default router;

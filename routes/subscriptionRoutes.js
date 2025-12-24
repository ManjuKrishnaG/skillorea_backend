import express from "express";
import { upload, processUploads } from "../middleware/uploadMiddleware.js";
import { createSubscription } from "../controllers/subscriptionController.js";

const router = express.Router();

router.post(
  "/subscribe",
  upload.fields([
    { name: "pan_image_front", maxCount: 1 },
    { name: "pan_image_back", maxCount: 1 },
    { name: "aadhaar_image_front", maxCount: 1 },
    { name: "aadhaar_image_back", maxCount: 1 },
    { name: "academy_images", maxCount: 6 }
  ]),
  processUploads,
  createSubscription
);

export default router;

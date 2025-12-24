import express from "express";
import { verifyToken } from "../../middleware/authMiddleware.js";
import * as schoolController from "../../controllers/school/schoolController.js";
import multer from "multer";
import {SuperAdminVerifyToken}  from "../../middleware/superAdminMiddleware.js";

const router = express.Router();


// Set up multer to handle form-data (without file uploads)
const upload = multer(); // Use multer to parse form-data (key-value pairs)

// Create a new school
router.post("/create", upload.none(), schoolController.create_School);

// Get all schools
router.get("/list", schoolController.get_Schools);

router.post("/allschool", schoolController.getAllSchools);

// filter
router.get("/filter", schoolController.get_SchoolsByLocation);
router.put('/editStatus',schoolController.editSchoolStatus);

// Get a single school by ID
router.get("/:id", verifyToken, schoolController.get_SchoolById);

// Update a school by ID
router.put("/:id", upload.none(), SuperAdminVerifyToken, schoolController.update_School);

// Delete a school by ID
router.delete("/:id", SuperAdminVerifyToken, schoolController.delete_School);

export default router;

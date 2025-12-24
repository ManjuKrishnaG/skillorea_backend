import express from "express";
import { upload } from "../../../../middleware/uploadMiddleware.js";
import { getAllAC, registerCoordinator } from "../../../../controllers/super_admin_controller/academic-coordinator/authController.js";

const router = express.Router()

router.post("/create", upload.none(), registerCoordinator)
router.get("/ac", getAllAC)



export default router

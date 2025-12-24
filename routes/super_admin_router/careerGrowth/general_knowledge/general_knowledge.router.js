import express from "express";
import multer from "multer";
import { upload } from "../../../../middleware/uploadMiddleware.js";
import { gkCreate, getAllGk,gkSoftDelete,getAllGkSuperadmin,editGkSuperadmin} from "../../../../controllers/super_admin_controller/careerGrowth/generalKnowledge/general_knowledge.controller.js";
import { SuperAdminVerifyToken } from "../../../../middleware/superAdminMiddleware.js";
import { verifyToken } from "../../../../middleware/authMiddleware.js";


const Upload = multer()

const router = express.Router();

router.post(
  "/creategk",
  upload.fields([
    { name: "cover_image", maxCount: 1 },
    { name: "description_image", maxCount: 1 }
  ]),
  gkCreate
);


router.post(
    "/readallgk"
    ,upload.none(),
    verifyToken,
    getAllGk
  );



  router.post(
    "/readallgksuperadmin"
    ,upload.none(),
    // SuperAdminVerifyToken,
    getAllGkSuperadmin
  );

  router.post(
    "/editgk"
    ,upload.none(),
    SuperAdminVerifyToken,
    editGkSuperadmin
  );

  router.put(
    "/deltegk",
    SuperAdminVerifyToken,upload.none(),
    gkSoftDelete
  );

export default router;

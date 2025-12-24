import express from "express";
import { upload } from "../../../middleware/uploadMiddleware.js";
import { crm_register, crm_confirm_registration, crmLogin, getUserStatus,crm_user_edit_pofile, forgotPasswordSendOtp, confirmForgotPassword} from "../../../controllers/crm/auth/registerController.js";
import { commonAuthMiddleware } from "../../../middleware/commonAuthMiddleware.js";

const router = express.Router();

// router.post("/register",crm_register_validation, crm_register);
router.post("/login", crmLogin);
router.post("/register", crm_register);
router.post("/crm_confirm_registration", crm_confirm_registration);
router.get('/renew-crm', commonAuthMiddleware, getUserStatus)
router.post('/crm_user_edit_pofile', upload.fields([
    { name: "profile_image", maxCount: 1 }
  ]),commonAuthMiddleware, crm_user_edit_pofile)
// router.post("/forgot-password", forgotPassword);

router.post('/forgot-password', upload.none(), forgotPasswordSendOtp)
router.post('/confirm-forgot-password', upload.none(), confirmForgotPassword)


  


export default router;

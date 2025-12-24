import express from 'express';
import multer from 'multer';
import { upload } from '../../../../middleware/uploadMiddleware.js'
import { processUploads } from '../../../../middleware/uploadMiddleware.js';
import { getBookingStatusCounts,getVendorsWithDetails } from '../../../../controllers/super_admin_controller/vendor/vendorBookingList.js'
import {deleteSubCategory,getAllVendors,readAcademyDetails,vendorApproved,createCategory,listCategories,createSubCategory,createAcademicDetails, getsubCategories,createVendor,deleteVendor,vendorLogin,vendorconfirmRegistration,readGamesByLocality,timeSlotDetails, getUserStatus,vendorProfile,deleteAcademicDetails,updateAcademicDetails,vendorEditProfile,forgotPasswordSendOtp,confirmForgotPassword,verify_mobile_number,sendOTPToPhone,login_with_otp,respond_to_otp, sendOTPToEmail, verify_email_address,changeVendorPassword, logout_vendor, updatePhoneNumber,readGamesByLocalityVendor, vendorResendConfirmationCode, readAcademyDetailsForStudents, delete_cognito_user_vendor, listCategoriesForStudent,updateSubCategoryBanners, readGamesByLocalitySlot, readAcademyDetailsForStudentsWithSlot,getsubCategoriesList, vendor_mail_template} from "../../../../controllers/super_admin_controller/vendor/vendorRegistration/vendor.controller.js";
import { getBookingforVendor, getBookingforVendorSlot } from '../../../../controllers/super_admin_controller/vendor/club/club.controller.js';
import { vendorMiddleware } from '../../../../middleware/vendorMiddleware.js';
import { verifyToken } from '../../../../middleware/authMiddleware.js';
import { resendConfirmationCode } from '../../../../controllers/student_dashboard/auth/confirmRegistration.js';
import {SuperAdminVerifyToken} from "../../../../middleware/superAdminMiddleware.js"

const storage = multer.memoryStorage();

export const Upload = multer({
  storage: storage,
  limits: {
    fileSize: 200 * 1024 * 1024, // ✅ 200MB per file
  },
});


// const upload = multer({ storage });

const router = express.Router();

router.post('/createvendor', createVendor);

router.post('/vendorconfirmation', vendorconfirmRegistration);

router.post('/forgot-password', forgotPasswordSendOtp);

router.post('/confirm-forgot-password',upload.none(), confirmForgotPassword);

router.post('/vendorprofile',vendorMiddleware,upload.single(), vendorProfile);

router.post('/vendoreditprofile',vendorMiddleware,Upload.fields([
  { name: "profile_image", maxCount: 1 }
]), vendorEditProfile);


router.post('/approvedvendor' , vendorApproved);

// Mobile verification
router.get('/sendotp',vendorMiddleware, sendOTPToPhone);

router.post('/verifyotp',vendorMiddleware,upload.none(), verify_mobile_number);

router.post('/updatemobileno',vendorMiddleware,upload.none(), updatePhoneNumber);

// email verification
router.get('/sendotptoemail', vendorMiddleware, sendOTPToEmail)
router.post('/mail_template', upload.none(), vendor_mail_template)

router.post('/email/verifyemailid',upload.none(), vendorMiddleware, verify_email_address)



// login
router.post('/vendor_login', vendorLogin);

router.post('/generate-new-password', changeVendorPassword);


router.post('/login_with_otp',upload.none(), login_with_otp);

router.post('/verify_login_with_otp',upload.none(), respond_to_otp);




// categories

router.post('/createmaincategory', vendorMiddleware,upload.fields([
    { name: "category_image", maxCount: 1 }
]), createCategory);

router.get('/listmaincategory', listCategories);

router.get('/listmaincategory/student',verifyToken,listCategoriesForStudent);

router.post('/createsubcategory',Upload.fields([
    { name: "subcategory_image", maxCount: 1 }, { name: "banner_image", maxCount: 4 }
]), createSubCategory);


router.put(
  "/updatesubcategory/:id",
  Upload.fields([
    { name: "subcategory_image", maxCount: 1 },
    { name: "banner_image", maxCount: 4 },
  ]),
  updateSubCategoryBanners
);

router.post('/delete-sub-category', upload.none(), deleteSubCategory)

router.post('/getsubcategory',upload.single(), getsubCategories);

router.post('/getsubcategorylist',upload.single(), getsubCategoriesList);

  
router.post('/createacademy', Upload.fields([
  { name: "academy_image", processUploads, maxCount: 1 },
  { name: "academy_sub_images", processUploads, maxCount: 6 }
]), createAcademicDetails);



router.post('/readacademydetails/student',verifyToken,upload.none(),readAcademyDetailsForStudentsWithSlot)

router.post('/getgamesbylocation', verifyToken , upload.none() , readGamesByLocalitySlot)


router.post('/timeslotdetails',verifyToken, upload.none(), timeSlotDetails)

router.put('/editacademydetails',vendorMiddleware,Upload.fields([
  { name: "academy_image", processUploads,maxCount: 6 },{ name: "academy_sub_images", processUploads,maxCount: 6 }
]), updateAcademicDetails)

router.post('/removeacademydetail', vendorMiddleware,upload.none(), deleteAcademicDetails)

router.post('/getgamesbylocationvendor' ,vendorMiddleware, upload.none() , readGamesByLocalityVendor)


router.post('/get-all-vendor', SuperAdminVerifyToken, getAllVendors);

router.put('/removevendor',upload.single(), vendorMiddleware, deleteVendor);

router.get('/renew-vendor', vendorMiddleware, getUserStatus)

router.post('/getbookingforvendor',vendorMiddleware, upload.none(), getBookingforVendor)
router.post('/getbookingforvendorslot',vendorMiddleware, upload.none(), getBookingforVendorSlot)

router.post('/vendor-bookinglist', upload.none(),vendorMiddleware, getBookingStatusCounts)

router.post('/vendor-list', upload.none(), getVendorsWithDetails)

router.post('/resend-confirmation', upload.none(), vendorResendConfirmationCode)

router.post('/logout', upload.none(), vendorMiddleware,  logout_vendor)

router.post("/delete-congito-vendor", upload.none(), delete_cognito_user_vendor)


export default router;
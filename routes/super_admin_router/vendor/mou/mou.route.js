import express from 'express';
import multer from 'multer';
import { upload } from '../../../../middleware/uploadMiddleware.js';
import {createMoU,listvendors, getVendorById,vendorMouLogin,vendorPdfSend, generateMoUAndUpload,createBranch,listBranches,updateBranch,deactivateBranch,generateVendorOtp,verifyVendorOtp,updateBranchStatus,listBranchName, listvendorGraph, getVendorClubsByBranch, transferSubcategoriesToBranch,getVendorCounts} from "../../../../controllers/super_admin_controller/vendor/mou/vendor.mou.js"
import { vendorMiddleware } from '../../../../middleware/vendorMiddleware.js';

const storage = multer.memoryStorage();

export const Upload = multer({
  storage: storage,
  limits: {
    fileSize: 200 * 1024 * 1024, 
  },
});



const router = express.Router();


router.post('/createmou', upload.none(),  createMoU);

router.post('/vendorpdf', upload.single('pdf'), vendorPdfSend);

router.post('/listvendormou', listvendors);

router.post('/vendormou/graph', listvendorGraph);

router.post('/moupdfview', getVendorById);

router.post('/moulogin', vendorMouLogin);

router.post('/previewPdf', upload.none(), generateMoUAndUpload);

router.post('/create_branch',vendorMiddleware, upload.none(), createBranch);

router.post('/branches_list',vendorMiddleware, upload.none(), listBranches);

router.post('/branches_list_name',vendorMiddleware, upload.none(), listBranchName);

router.put('/edit_branch',upload.none(), updateBranch);

router.post('/remove_branch',vendorMiddleware, upload.none(), deactivateBranch);

router.post('/inactive_branch', vendorMiddleware, upload.none(), updateBranchStatus);

router.post('/send_otp', upload.none(), generateVendorOtp);

router.post('/verify_send_otp', upload.none(), verifyVendorOtp);

router.post('/categories_list', upload.none(),vendorMiddleware, getVendorClubsByBranch);

router.post('/categories_transfer', upload.none(),vendorMiddleware,transferSubcategoriesToBranch);

router.post('/vendor_mou_counts', upload.none(),getVendorCounts);








export default router;
import express from 'express';
import multer from 'multer';
import { upload } from '../../../../middleware/uploadMiddleware.js';
import {readGames, getLocationId,createBooking,getBookingsforAcademy,getBookingsforuser,readBookingDetailByUser, getClubDetails,shopUpdate,createSlot,updateSlotById,approvedBooking,readGamesByVendor,bookingcount,getAvailableDates,getAvailableSlots,verifyBookingOtp, getBookingsforStudent,getMonthlyBookingCount,bulkDeleteSlots,deleteSlots, readGamesbyLocation, shopUpdateNew, createSlotNew, branchUpdateNew, deleteSlotsMultiple, slotEdit,getBookingsForLoggedInUser,getBookingStats, cancelBooking, getAvailableSlotsforVendor,vendorRevenue} from "../../../../controllers/super_admin_controller/vendor/club/club.controller.js";
import { vendorMiddleware } from '../../../../middleware/vendorMiddleware.js';
import {readGamesvendor,readAcademyDetailsVendor,nearby_locality_tiered} from "../../../../controllers/super_admin_controller/vendor/club/club.vendor.js"
import { verifyToken } from '../../../../middleware/authMiddleware.js';
import {SuperAdminVerifyToken} from '../../../../middleware/superAdminMiddleware.js';

const storage = multer.memoryStorage();


const router = express.Router();


router.post('/bookingslot', upload.none(), createBooking);

router.post('/revenue',upload.none(),vendorRevenue)

router.post('/getslotforuser', upload.single(),  getBookingsforuser);

router.post('/getbookingsforadmin',SuperAdminVerifyToken,upload.single(),  getBookingsForLoggedInUser);

router.post('/bookingscount',SuperAdminVerifyToken,upload.single(),  getBookingStats);

router.post('/getslotforstudent', verifyToken,upload.single(),getBookingsforStudent);

router.post('/getslotforacademy',upload.single(),vendorMiddleware, getBookingsforAcademy);

router.post('/readallgames',upload.single(),verifyToken, readGames)

router.post('/readallgames/location',upload.single(),verifyToken, readGamesbyLocation)



router.post('/getallcategorieslistbyvendor',upload.single(),readGamesByVendor)

router.get('/readuserdetail/:booking_id', upload.none(), readBookingDetailByUser)

router.post('/getLocationId', upload.none(), vendorMiddleware, getLocationId)

router.post("/getacdetail", upload.single(), getClubDetails)

router.post("/shoponoff", upload.single(), vendorMiddleware,branchUpdateNew)

router.post("/slotcreation",upload.single(),vendorMiddleware,  createSlotNew)

router.post("/remove_slot",  deleteSlots)

router.post("/getslots",upload.none(), getAvailableDates)

router.post("/getslots/vendor",upload.none(),vendorMiddleware, getAvailableSlotsforVendor)

router.post("/availableslots",upload.none(),  getAvailableSlots)

router.put("/editslot",  upload.none(), updateSlotById)

router.put("/approvedslot",  upload.none(), approvedBooking)

router.put("/cancel/booking",  upload.none(), cancelBooking)

router.post("/verifybookingotp", upload.none(), verifyBookingOtp)

router.post("/dashboarddata",  bookingcount)

router.post("/monthgraph",  getMonthlyBookingCount)

// vendor
router.post('/vendorreadallgames', upload.single(), vendorMiddleware, readGamesvendor)

router.post('/getacademydetails', upload.none(),  readAcademyDetailsVendor)

router.post('/deactivate_slots', upload.none(),  bulkDeleteSlots)

router.post('/slots/delete' , upload.none(), deleteSlotsMultiple)

router.post('/slots/update' , upload.none(), slotEdit)

router.post('/nearby_localities' , upload.none(), nearby_locality_tiered)


export default router;
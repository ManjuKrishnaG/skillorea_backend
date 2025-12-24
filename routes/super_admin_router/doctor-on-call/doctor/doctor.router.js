import express from 'express';
import multer from 'multer';
import { upload } from '../../../../middleware/uploadMiddleware.js';
import {  bookDoctor, confirmDoctorRegistration, doctorApproved, getDoctorprofile, getSingleDoctor, getSlotsByDate, registerDoctor, rejectSlot, studentBookedHistory, updateDoctorprofile, updateDoctorStatus, updateProfileImage } from "../../../../controllers/super_admin_controller/doctor/doctorregistration/registrationdoctor.controller.js";
import { doctor_Logout, doctor_temp, forgotDoctorPasswordSendOtp, getDoctorStatus, LoginDoctor, doctorConfirmForgotPassword } from '../../../../controllers/super_admin_controller/doctor/doctorregistration/logindoctor.controller.js';
import { doctorVerifyToken } from '../../../../controllers/super_admin_controller/doctor/doctorAuthMiddleware.js';
import { approveBookings, createDoctorSlot, getAllBookings, readdoctorBookingDetailByUser, updateslotstatus } from '../../../../controllers/super_admin_controller/doctor/doctor_vendor/doctorSlots.js';
import { verifyToken } from '../../../../middleware/authMiddleware.js';
import { createDoctorTicket, get_all_tickets, get_doctor_ticket_student, updateTicketStatus } from '../../../../controllers/super_admin_controller/doctor/tickets/doctorBookingTicket.controller.js';

// api form /api/doctor

const storage = multer.memoryStorage();
// const upload = multer({ storage });

const router = express.Router();

router.post('/registerDoctor', upload.none(), registerDoctor)

router.post("/confirmDoctorRegistration", upload.none(), confirmDoctorRegistration)

router.put('/updateDoctorprofile', upload.none(), updateDoctorprofile)

router.put('/updateDoctorProfileImage', doctorVerifyToken, upload.single("doctor_profile_img"), updateProfileImage)

router.post('/loginDoctor', upload.none(), LoginDoctor)
router.post('/approveddoctor',upload.none(), doctorApproved);


// get all doctor

router.post("/getAllDoctor", upload.none(), doctorVerifyToken, getDoctorprofile)

// get single doctor

router.post("/getSingleDoctor", upload.none(), doctorVerifyToken, getSingleDoctor)

// CRUD SLOTS

router.post("/get-slots-by-date", upload.none(),doctorVerifyToken, getSlotsByDate) 

router.post("/doc-create-slot", upload.none(),  createDoctorSlot)

router.delete("/delete-slot", upload.none(),doctorVerifyToken, updateslotstatus) 

router.get("/student-booking-history", upload.none(), doctorVerifyToken, studentBookedHistory)
// book doctor

router.post("/bookDoctor", upload.none(), doctorVerifyToken, bookDoctor)

router.post("/rejectDoctorSlot", upload.none(), doctorVerifyToken, rejectSlot)

// Vendor router

router.post("/doc-get-all-bookings", upload.none(), doctorVerifyToken, getAllBookings) 

router.post("/approveBookings", upload.none(), doctorVerifyToken, approveBookings)

router.get("/doctor-profile",doctorVerifyToken,getDoctorStatus)

router.post("/doctor-logout",doctorVerifyToken,doctor_Logout)

router.get("/getDoctorProfile", doctor_temp)  
router.post("/updateDoctorStatus",upload.none(), updateDoctorStatus)

router.get("/booking/confirm/:id",readdoctorBookingDetailByUser)
router.post("/forgotpassword",upload.none(),forgotDoctorPasswordSendOtp)
router.post("/doctorConfirmForgotPassword",upload.none(),doctorConfirmForgotPassword)


// tickets

router.post("/create_ticket",upload.none(), verifyToken, createDoctorTicket)
router.post("/get_doctor_ticket_student",upload.none(), verifyToken, get_doctor_ticket_student)
router.post("/get_doctor_ticket", upload.none(),  get_all_tickets)
router.post("/updateTicketStatus",upload.none(),  updateTicketStatus)

export default router;
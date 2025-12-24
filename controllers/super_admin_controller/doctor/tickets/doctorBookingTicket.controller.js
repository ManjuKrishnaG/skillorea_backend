import moment from 'moment';
import mongoose from "mongoose";
import DoctorTicket from "../../../../models/super_admin_models/doctor/tickets/doctorTicketsModel.js";
import { sendEmail } from "../../../../utils/sendEmail.js";
import studentModel from '../../../../models/student_models/studentModel.js';
import Speciality from '../../../../models/super_admin_models/doctor/speciality.model.js';
import CreditPoints from '../../../../models/super_admin_models/doctor/studentCredit.model.js';
 
 
const generateBookingId = () => {
  const now = new Date();
 
  const datePart = now.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    timeZone: 'Asia/Kolkata'
  }).replace(/\//g, '');
 
  const timePart = now.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Kolkata'
  }).replace(/:/g, '');
 
  return `SKD${datePart}${timePart}`;
};
 
 
export const createDoctorTicket = async (req, res) => {
  const { name, email, phone_number, date, time, illness, note, specialityId } = req.body;
 
  if (!name) return res.status(400).json({ statusCode: 400, message: "Name is required" });
  if (!email) return res.status(400).json({ statusCode: 400, message: "Email is required" });
  if (!phone_number) return res.status(400).json({ statusCode: 400, message: "Phone number is required" });
  if (!date) return res.status(400).json({ statusCode: 400, message: "Date is required" });
  if (!time) return res.status(400).json({ statusCode: 400, message: "Time is required" });
  if (!note) return res.status(400).json({ statusCode: 400, message: "Note is required" });
  if (!illness) return res.status(400).json({ statusCode: 400, message: "Illness is required" });
  if (!specialityId || !mongoose.Types.ObjectId.isValid(specialityId)) {
    return res.status(400).json({ statusCode: 400, message: "Speciality is required" });
  }
 
  try {
    // Enhanced date validation for DD-MM-YYYY format
    const isValidDate = moment(date, 'DD-MM-YYYY', true).isValid();
    if (!isValidDate) {
      return res.status(400).json({
        statusCode: 400,
        message: "Invalid date format. Please use DD-MM-YYYY format with valid date"
      });
    }
 
    // Validate the date is not in the past
    const currentDate = moment().tz('Asia/Kolkata').startOf('day');
    const bookingDate = moment.tz(date, 'DD-MM-YYYY', 'Asia/Kolkata');
   
    if (bookingDate.isBefore(currentDate)) {
      return res.status(400).json({
        statusCode: 400,
        message: "Booking date cannot be in the past"
      });
    }
 
    // Time validation for 12-hour format (hh:mm A)
    const isValidTime = moment(time, 'hh:mm A', true).isValid();
    if (!isValidTime) {
      return res.status(400).json({
        statusCode: 400,
        message: "Invalid time format. Please use hh:mm AM/PM format (12-hour)"
      });
    }
 
    // Format date and time with timezone
    const formatDate = bookingDate.format('DD-MM-YYYY');
    const formatTime = moment.tz(time, 'hh:mm A', 'Asia/Kolkata').format('hh:mm A');
 
    // Check for existing ticket
    const existingTicket = await DoctorTicket.findOne({
      email: email,
      date: formatDate,
      time: formatTime
    });
 
    if (existingTicket) {
      return res.status(400).json({
        statusCode: 400,
        message: "You already have a booking for this date and time"
      });
    }
 
 
    const bookingId = generateBookingId();
    const doctorTicket = new DoctorTicket({
      name,
      email,
      phoneNumber: phone_number,
      bookingId,
      date: formatDate,
      time: formatTime,
      illness,
      note,
      speciality: specialityId,
    });
 
    await doctorTicket.save();
 
   
    const emailOptions = {
      to: email,
      subject: `Your Doctor Booking is Pending`,
      html: `
        <div style="font-family: 'Arial', sans-serif; max-width: 600px; margin: 0 auto; color: #333; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
          <div style="background-color: #4a6baf; padding: 25px; text-align: center;">
            <img src="https://studysmartdocuments.s3.ap-south-1.amazonaws.com/image+(4).png" alt="Skillorea Logo" style="max-height: 50px; width: auto;">
          </div>
 
          <div style="padding: 30px; border: 1px solid #e1e1e1; border-top: none; background-color: #ffffff;">
            <h1 style="color: #4a6baf; margin-top: 0; font-size: 24px;">Doctor Booking Confirmation</h1>
           
            <p style="line-height: 1.6;">Dear ${name},</p>
 
            <p style="line-height: 1.6;">We have successfully received your booking request. Please note that your appointment is currently in <strong>pending</strong> state. Our team will review and confirm the availability shortly.</p>
 
            <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px; margin: 25px 0; border-left: 4px solid #4a6baf;">
              <h3 style="margin-top: 0; color: #4a6baf; font-size: 18px;">Booking Details</h3>
              <table style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td style="width: 120px; font-weight: bold; padding: 8px 0; border-bottom: 1px solid #e1e1e1;">Name:</td>
                  <td style="padding: 8px 0; border-bottom: 1px solid #e1e1e1;">${name}</td>
                </tr>
                <tr>
                  <td style="font-weight: bold; padding: 8px 0; border-bottom: 1px solid #e1e1e1;">Date:</td>
                  <td style="padding: 8px 0; border-bottom: 1px solid #e1e1e1;">${formatDate}</td>
                </tr>
                <tr>
                  <td style="font-weight: bold; padding: 8px 0; border-bottom: 1px solid #e1e1e1;">Time:</td>
                  <td style="padding: 8px 0; border-bottom: 1px solid #e1e1e1;">${formatTime}</td>
                </tr>
                <tr>
                  <td style="font-weight: bold; padding: 8px 0;">Illness:</td>
                  <td style="padding: 8px 0;">${illness}</td>
                </tr>
              </table>
            </div>
 
            <p style="line-height: 1.6;">Once confirmed, you will receive another email with appointment confirmation. For urgent concerns, feel free to contact us at <a href="mailto:support@skillorea.com" style="color: #4a6baf; text-decoration: none;">support@skillorea.com</a>.</p>
 
            <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e1e1e1;">
              <p style="margin-bottom: 5px;">Best regards,</p>
              <p style="font-weight: bold; color: #4a6baf; margin: 5px 0;">The Skillorea Health Team</p>
              <p style="margin-top: 5px;"><a href="https://skillorea.com" style="color: #4a6baf; text-decoration: none;">skillorea.com</a></p>
            </div>
          </div>
 
          <div style="background-color: #f8f9fa; padding: 15px; text-align: center; font-size: 12px; color: #777;">
            <p style="margin: 5px 0;">© ${new Date().getFullYear()} Skillorea. All rights reserved.</p>
            <p style="margin: 5px 0;">If you didn't request this booking, please contact us immediately.</p>
          </div>
        </div>
      `,
    };
 
    await sendEmail(emailOptions);
 
    return res.status(201).json({
      statusCode: 201,
      message: "Ticket created successfully",
      data: doctorTicket
    });
  } catch (error) {
 
    return res.status(500).json({
      statusCode: 500,
      status: "error",
      message: "Internal server error",
      error: process.env.NODE_ENV === "development" ? error.message : undefined
    });
  }
};
 
export const get_doctor_ticket_student = async (req, res) => {
  const page = parseInt(req.body.page);
  const limit = parseInt(req.body.limit) || 10
  const skip = (page - 1) * limit;
  const searchQuery = req.body.searchQuery || '';
 
  const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
  const sub = req.user.sub
  if (!token) {
    throw new Error("No access token found. User is not logged in.");
  }
 
  const student = await studentModel.findOne({ cognito_sub: sub })
  if (!student) {
    return res.status(400).json({
      statusCode: 400,
      message: "No student details found"
    })
  }
 
  let filterQuery = { email: student.student_email };
 
  if (searchQuery && searchQuery.trim() !== '') {
    filterQuery = {
      $and: [
        { email: student.student_email },
        {
          $or: [
            { illness: { $regex: searchQuery, $options: 'i' } },
            { note: { $regex: searchQuery, $options: 'i' } }
          ]
        }
      ]
    };
  }
 
 
  const totalTickets = await DoctorTicket.countDocuments(filterQuery);
 
  const getTickets = await DoctorTicket.find(filterQuery).populate("speciality", "name").sort({ createdAt: -1 }).skip(skip).limit(limit)
 
  const totalPages = Math.ceil(totalTickets / limit);
 
  if (!getTickets) {
    return res.status(400).json({
      statusCode: 400,
      message: "No tickets found"
    })
  }
  return res.status(200).json({
    statusCode: 201,
    message: "Tickets found successfully",
    totalTickets,
    totalPages,
    currentPage: page,
    itemsPerPage: limit,
    data: getTickets
  })
}
 
 
export const get_all_tickets = async (req, res) => {
  const page = parseInt(req.body.page);
  const limit = parseInt(req.body.limit) || 10
  const skip = (page - 1) * limit;
  const searchQuery = req.body.searchQuery || '';
 
  const isNumeric = !isNaN(searchQuery) && searchQuery.trim() !== '';
  const numericSearch = isNumeric ? Number(searchQuery) : null;
 
 
  let filterQuery = {};
  let specialityIds = [];
  if (searchQuery && searchQuery.trim() !== '') {
     const matchingSpecialities = await Speciality.find({
    name: { $regex: searchQuery, $options: 'i' }
  }).select('_id');
 
  specialityIds = matchingSpecialities.map(s => s._id);
 
    filterQuery = {
      $and: [
        {
          $or: [
            { illness: { $regex: searchQuery, $options: 'i' } },
            { note: { $regex: searchQuery, $options: 'i' } },
            { email: { $regex: searchQuery, $options: 'i' } },
            { name: { $regex: searchQuery, $options: 'i' } },
            ...(numericSearch !== null ? [{ phoneNumber: numericSearch }] : []),
          ...(specialityIds.length > 0 ? [{ speciality: { $in: specialityIds } }] : []),
            { bookingId: { $regex: searchQuery, $options: 'i' } },
            { date: { $regex: searchQuery, $options: 'i' } }
          ]
        }
      ]
    };
  }
 
 
  const totalTickets = await DoctorTicket.countDocuments(filterQuery);
 
  const getTickets = await DoctorTicket.find(filterQuery).populate("speciality", "name").sort({ createdAt: -1 }).skip(skip).limit(limit)
 
  const totalPages = Math.ceil(totalTickets / limit);
 
  if (!getTickets) {
    return res.status(400).json({
      statusCode: 400,
      message: "No tickets found"
    })
  }
  return res.status(200).json({
    statusCode: 201,
    message: "Tickets found successfully",
    totalTickets,
    totalPages,
    currentPage: page,
    itemsPerPage: limit,
    data: getTickets
  })
 
}
 
 
export const updateTicketStatus = async (req, res) => {
  const { bookingId, status } = req.body;
 
  if (!bookingId) {
    return res.status(400).json({
      statusCode: 400,
      message: "bookingId is required"
    });
  }
 
  const numericStatus = Number(status);
  const isValidStatus = [1, 2, 3].includes(numericStatus);
 
  if (!status || !isValidStatus) {
    return res.status(400).json({
      statusCode: 400,
      message: "status is required and should be 1, 2, or 3"
    });
  }
 
  try {
 
    if(status == 2){
      const ticket = await DoctorTicket.findOneAndUpdate(
        { bookingId },
        {
          $set: { bookingStatus: numericStatus, bookingDate: new Date() }
        },
        { new: true } // return updated doc
      );
 
      if (!ticket) {
        return res.status(404).json({
          statusCode: 404,
          message: "Ticket not found"
        });
      }
 
     
            const studentId = await studentModel.findOne({
        student_email: ticket.email
      })
 
      const reduceCredit = await CreditPoints.findOne({ studentId: studentId._id });
 
      if (reduceCredit) {
        reduceCredit.creditPoints -= 1;
        await reduceCredit.save();
      }
 
      const emailOptions = {
  to: ticket.email,
  subject: `Your Doctor Booking Has Been Accepted`,
  html: `
    <div style="font-family: 'Arial', sans-serif; max-width: 600px; margin: 0 auto; color: #333; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
      <div style="background-color: #4a6baf; padding: 25px; text-align: center;">
        <img src="https://studysmartdocuments.s3.ap-south-1.amazonaws.com/image+(4).png" alt="Skillorea Logo" style="max-height: 50px; width: auto;">
      </div>
 
      <div style="padding: 30px; border: 1px solid #e1e1e1; border-top: none; background-color: #ffffff;">
        <h1 style="color: #4a6baf; margin-top: 0; font-size: 24px;">Booking Accepted</h1>
       
        <p style="line-height: 1.6;">Dear ${ticket.name},</p>
 
        <p style="line-height: 1.6;">We are pleased to inform you that your doctor appointment booking has been <strong>accepted</strong>. Please review your appointment details below and be available at the scheduled time.</p>
 
        <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px; margin: 25px 0; border-left: 4px solid #4a6baf;">
          <h3 style="margin-top: 0; color: #4a6baf; font-size: 18px;">Appointment Details</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="width: 120px; font-weight: bold; padding: 8px 0; border-bottom: 1px solid #e1e1e1;">Name:</td>
              <td style="padding: 8px 0; border-bottom: 1px solid #e1e1e1;">${ticket.name}</td>
            </tr>
            <tr>
              <td style="font-weight: bold; padding: 8px 0; border-bottom: 1px solid #e1e1e1;">Date:</td>
              <td style="padding: 8px 0; border-bottom: 1px solid #e1e1e1;">${ticket.date}</td>
            </tr>
            <tr>
              <td style="font-weight: bold; padding: 8px 0; border-bottom: 1px solid #e1e1e1;">Time:</td>
              <td style="padding: 8px 0; border-bottom: 1px solid #e1e1e1;">${ticket.time}</td>
            </tr>
            <tr>
              <td style="font-weight: bold; padding: 8px 0;">Illness:</td>
              <td style="padding: 8px 0;">${ticket.illness}</td>
            </tr>
          </table>
        </div>
 
        <p style="line-height: 1.6;">If you have any questions or need to reschedule, feel free to contact us at <a href="mailto:support@skillorea.com" style="color: #4a6baf; text-decoration: none;">support@skillorea.com</a>.</p>
 
        <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e1e1e1;">
          <p style="margin-bottom: 5px;">Best regards,</p>
          <p style="font-weight: bold; color: #4a6baf; margin: 5px 0;">The Skillorea Health Team</p>
          <p style="margin-top: 5px;"><a href="https://skillorea.com" style="color: #4a6baf; text-decoration: none;">skillorea.com</a></p>
        </div>
      </div>
 
      <div style="background-color: #f8f9fa; padding: 15px; text-align: center; font-size: 12px; color: #777;">
        <p style="margin: 5px 0;">© ${new Date().getFullYear()} Skillorea. All rights reserved.</p>
        <p style="margin: 5px 0;">If you didn’t request this booking or believe this is a mistake, please contact us immediately.</p>
      </div>
    </div>
  `,
};
 
 
    await sendEmail(emailOptions);
 
      return res.status(200).json({
        statusCode: 201,
        message: "Booking accepted successfully",
        data: ticket
      });
    }
 
    return res.status(200).json({
      statusCode: 201,
      message: "Booking not handled for Rejected or Rescheduled"
    })
  } catch (error) {
    console.error("Error accepting ticket:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error"
    });
  }
};
 
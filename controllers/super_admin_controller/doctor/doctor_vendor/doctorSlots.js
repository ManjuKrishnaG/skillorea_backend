import mongoose from "mongoose";
import { DoctorSlot } from "../../../../models/super_admin_models/doctor/doctorSlot.model.js";
import CreditPoints from "../../../../models/super_admin_models/doctor/studentCredit.model.js";
import { PublishCommand, SNSClient } from "@aws-sdk/client-sns";
import { BookingHistoryModel } from "../../../../models/super_admin_models/doctor/doctorBookingHistory.js";
import moment from "moment-timezone";
import { sendEmail } from "../../../../utils/sendEmail.js";
import Doctorregistration from "../../../../models/super_admin_models/doctor/doctorregister/doctorregistration.model.js";


const generateBookingId = async () => {
    const count = await mongoose.model('game_Booking').countDocuments();
    return `SOS${(count + 1).toString().padStart(3, '0')}`;
};

const snsClient = new SNSClient({
    region: process.env.AWS_REGION,
    credentials: {
        accessKeyId: process.env.COGNITO_AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.COGNITO_AWS_SECRET_ACCESS_KEY,
    },
});
const sendSMS = async (phoneNumber, message) => {
    try {
        const params = {
            Message: message,
            PhoneNumber: phoneNumber,
        };

        const command = new PublishCommand(params);
        const response = await snsClient.send(command);
    } catch (error) {
        console.error("Error sending SMS:", error);
    }
};

export const getAllBookings = async (req, res) => {
  const { doctorId, page, limit=10, searchTerm } = req.body;
  // Ensure values are properly converted to numbers with fallbacks
  const pageNum = parseInt(page) || 1;
  const limitNum = parseInt(limit) || 10;
  const searchTermStr = searchTerm || "";
  const skip = (pageNum - 1) * limitNum;

  try {
      if (!doctorId) return res.status(400).json({ statusCode: 400, message: "doctorId is required" });
      if (!mongoose.Types.ObjectId.isValid(doctorId)) return res.status(400).json({ statusCode: 400, message: "doctorId must be a valid ID" });

      // Base pipeline for getting slots with booking info
      const basePipeline = [
          {
              $match: {
                  bookingStatus: { $in: [1, 2, 3, 4] },
              }
          },
          {
              $lookup: {
                  from: "doctorslots",
                  localField: "slotId",
                  foreignField: "slots._id",
                  as: "slotData"
              }
          },
          { $unwind: "$slotData" },
          {
              $unwind: "$slotData.slots"
          },
          {
              $match: {
                  $expr: {
                      $eq: ["$slotData.slots._id", "$slotId"]
                  },
                  "slotData.doctorId": new mongoose.Types.ObjectId(doctorId)
              }
          },
          {
              $lookup: {
                  from: "students",
                  localField: "userId",
                  foreignField: "_id",
                  as: "studentData"
              }
          },
          { $unwind: { path: "$studentData", preserveNullAndEmptyArrays: true } }
      ];

      // Add search condition if searchTerm exists
      let searchPipeline = [];
      if (searchTermStr && searchTermStr.trim() !== "") {
          searchPipeline = [
              {
                  $match: {
                      $or: [
                          { "studentData.student_name": { $regex: searchTermStr, $options: "i" } },
                          { "bookingId": { $regex: searchTermStr, $options: "i" } }
                      ]
                  }
              }
          ];
      }

      // Get total count for pagination info
      const countPipeline = [
          ...basePipeline,
          ...searchPipeline,
          {
              $count: "totalCount"
          }
      ];

      // Get the actual data with pagination
      const dataPipeline = [
          ...basePipeline,
          ...searchPipeline,
          {
              $sort: { "slotData.slots.date": 1, "slotData.slots.time": 1 }
          },
          {
              $skip: skip
          },
          {
              $limit: limitNum
          },
          {
              $group: {
                  _id: "$slotData._id",
                  doctorId: { $first: "$slotData.doctorId" },
                  slots: {
                      $push: {
                          date: "$slotData.slots.date",
                          time: "$slotData.slots.time",
                          isBooked: true,
                          type: "$slotData.slots.type",
                          bookedBy: "$userId",
                          bookingStatus: "$bookingStatus",
                          bookingId: "$bookingId",
                          _id: "$slotId",
                          studentName: "$studentData.student_name",
                          studentEmail: "$studentData.student_email",
                          studentPhone: "$studentData.student_mobile_number"
                      }
                  }
              }
          },
          {
              $project: {
                  _id: 1,
                  doctorId: 1,
                  slots: 1
              }
          }
      ];

      // Execute both pipelines
      const [countResult, dataResult] = await Promise.all([
          BookingHistoryModel.aggregate(countPipeline),
          BookingHistoryModel.aggregate(dataPipeline)
      ]);

      // Process results
      const totalCount = countResult.length > 0 ? countResult[0].totalCount : 0;
      const totalPages = Math.ceil(totalCount / limit);

      if (!dataResult.length) {
        return res.status(200).json({ 
          statusCode: 200, 
          message: "Slots found", 
          data: dataResult[0] || { slots: [] },
          pagination: {
              totalCount,
              totalPages,
              currentPage: pageNum || 1,
              limit: limitNum,
              hasNextPage: pageNum < totalPages,
              hasPrevPage: pageNum > 1
          }
      });
      }

      return res.status(200).json({ 
          statusCode: 200, 
          message: "Slots found", 
          data: dataResult[0] || { slots: [] },
          pagination: {
              totalCount,
              totalPages,
              currentPage: parseInt(page) || 1,
              limit: parseInt(limit),
              hasNextPage: parseInt(page) < totalPages,
              hasPrevPage: parseInt(page) > 1
          }
      });

  } catch (error) {
      console.error("Error in getAllBookings:", error);
      return res.status(500).json({ statusCode: 500, message: error.message });
  }
}


export const approveBookings = async (req, res) => {
    try {
        const { doctorId, slotId, status, cancel_reason } = req.body;
        let statusValue = status;

        if (!doctorId) return res.status(400).json({ statusCode: 400, message: "doctorId is required" });
        if (!slotId) return res.status(400).json({ statusCode: 400, message: "slotId is required" });
        if (status === undefined || status === null) return res.status(400).json({ statusCode: 400, message: "status is required" });

        if (typeof statusValue === "string") statusValue = parseInt(statusValue);
        if (![1, 2, 3, 4].includes(statusValue)) {
            return res.status(400).json({ statusCode: 400, message: "status must be 1, 2, 3, or 4" });
        }

        const doctorSlot = await DoctorSlot.findOne({ doctorId, "slots._id": slotId })
            .populate({
                path: 'doctorId',
                select: 'doctor_name'
            })
            .populate({
                path: 'slots.bookedBy',
                select: 'student_name student_email student_mobile_number'
            });

        if (!doctorSlot) {
            return res.status(404).json({ statusCode: 404, message: "Slot not found" });
        }
        const slotIndex = doctorSlot.slots.findIndex(slot => slot._id.toString() === slotId);
        if (slotIndex === -1) {
            return res.status(404).json({ statusCode: 404, message: "Slot not found inside doctorSlot" });
        }

        const slot = doctorSlot.slots[slotIndex];
        const bookedBy = slot.bookedBy;
        const booking_id = await generateBookingId();
        const bookingHistory = await BookingHistoryModel.findOne({ userId: bookedBy, slotId });
        if (!bookingHistory) {
            return res.status(404).json({ statusCode: 404, message: "Booking history not found" });
        }

        // Extract user details for notifications
        const studentName = bookedBy?.student_name || "Student";
        const userEmail = bookedBy?.student_email;
        const userPhone = bookedBy?.student_mobile_number;
        const doctorName = doctorSlot.doctorId?.doctor_name || "Doctor";
        const bookingLink = `https://www.skillorea.test.ktig.info/doctor/booking/confirm/${encodeURIComponent(bookingHistory.bookingId)}`;

        const doctorDetails= await Doctorregistration.findOne({ _id: doctorId });
        
              if (doctorDetails.mobile_number) {
                const doctorSMS = `📅 New Booking have been registered`;
                await sendSMS(doctorDetails.mobile_number, doctorSMS);
              }
        
              if (doctorDetails.email) {
                await sendEmail({
                  to: doctorDetails.email,
                  subject: `Booking Confirmation - SkillOrea`,
                  html: `
                    <p>Dear Doctor ${doctorDetails.doctor_name},</p>
                    <p>A new booking has been confirmed for your venue:</p>
                    <ul>
                      <li><b>📍 Patient Name:</b> ${studentName}</li>
                      <li><b>📅 Email:</b> ${userEmail}</li>
                      <li><b>⏰ Slot:</b> ${slotId}</li>
                    </ul>
                    <p>Regards,<br>SkillOrea</p>
                  `,
                });
              }



    

        switch (statusValue) {
            case 2: // Approved
                slot.status = 2;

                // Reduce credit points
                const reduceCredit = await CreditPoints.findOne({ studentId: bookedBy });
                if (reduceCredit) {
                    reduceCredit.creditPoints -= 1;
                    await reduceCredit.save();
                }
                
                bookingHistory.bookingStatus = statusValue;
                bookingHistory.slotId = slotId;
                await bookingHistory.save();

                // Send SMS notification
                const userSMS = `📌 Your SkillOrea doctor session with Dr. ${doctorName} confirmed!\nBooking ID: ${booking_id} on ${slot.date} at ${slot.time}.\nDetails: ${bookingLink}`;
                try {
                    if (userPhone) await sendSMS(userPhone, userSMS);
                } catch (smsErr) {
                    console.warn("Failed to send SMS:", smsErr.message);
                }

                // Send email notification
                if (userEmail) {
                    try {
                        await sendEmail({
                            to: userEmail,
                            subject: `📅 SkillOrea - Doctor Appointment Confirmation`,
                            html: `
                                <p>Dear ${studentName},</p>
                                <p>Your doctor appointment with Dr. ${doctorName} for ${slot.date} at ${slot.time} is now confirmed.</p>
                                <p>Booking ID: ${booking_id}</p>
                                <p>We look forward to your appointment.</p>
                                <p>Regards,<br>SkillOrea Team</p>
                                <p>Click <a href="${bookingLink}">here</a> to view your appointment details.</p>
                            `
                        });
                    } catch (emailErr) {
                        console.warn("Failed to send email:", emailErr.message);
                    }
                }
                break;

            case 3: // Declined/Cancelled
                slot.status = statusValue;
                slot.isBooked = false;
                slot.bookedBy = null;
                slot.bookingId = null;
                slot.type = null;
                
                bookingHistory.bookingStatus = statusValue;
                bookingHistory.slotId = slotId;
                await bookingHistory.save();

                // Send SMS notification for cancellation
                const cancelSMS = `❌ Your SkillOrea doctor appointment (ID: ${booking_id}) with Dr. ${doctorName} has been cancelled. We regret the inconvenience.`;
                try {
                    if (userPhone) await sendSMS(userPhone, cancelSMS);
                } catch (smsErr) {
                    console.warn("Failed to send SMS:", smsErr.message);
                }

                // Send email notification for cancellation
                if (userEmail) {
                    try {
                        await sendEmail({
                            to: userEmail,
                            subject: `❌ Your SkillOrea Doctor Appointment is Cancelled`,
                            html: `
                                <p>Dear ${studentName},</p>
                                <p>We're sorry to inform you that your doctor appointment with Dr. ${doctorName} has been cancelled.</p>
                                <p>Reason: ${cancel_reason || "Not specified."}</p>
                                <p>Regards,<br>SkillOrea Team</p>
                            `
                        });
                    } catch (emailErr) {
                        console.warn("Failed to send email:", emailErr.message);
                    }
                }
                break;

            case 4: // Rescheduled
                slot.status = statusValue;
                slot.isBooked = false;
                slot.bookedBy = null;
                slot.bookingId = null;
                slot.type = null;
                
                bookingHistory.bookingStatus = statusValue;
                bookingHistory.slotId = slotId;
                await bookingHistory.save();

                // Send SMS notification for rescheduling
                const rescheduleSMS = `⏳ Your SkillOrea doctor appointment has been marked for rescheduling.\nBooking ID: ${booking_id}\nPlease reschedule your appointment.`;
                try {
                    if (userPhone) await sendSMS(userPhone, rescheduleSMS);
                } catch (smsErr) {
                    console.warn("Failed to send SMS:", smsErr.message);
                }

                // Send email notification for rescheduling
                if (userEmail) {
                    try {
                        await sendEmail({
                            to: userEmail,
                            subject: `⏳ Reschedule Your SkillOrea Doctor Appointment`,
                            html: `
                                <p>Dear ${studentName},</p>
                                <p>Your doctor appointment with Dr. ${doctorName} requires rescheduling.</p>
                                <p>Please pick a new time using the SkillOrea platform.</p>
                                <p>Thanks for understanding.<br>SkillOrea Team</p>
                            `
                        });
                    } catch (emailErr) {
                        console.warn("Failed to send email:", emailErr.message);
                    }
                }
                break;

            case 1: // Pending
                slot.status = 1;
                break;
        }

        await doctorSlot.save();

        return res.status(200).json({ statusCode: 201, message: "Slot status updated successfully" });

    } catch (error) {
        console.error(error);
        return res.status(500).json({ statusCode: 500, message: error.message });
    }
};


// slots CRUD
// CREATE A SLOT

export const createDoctorSlot = async (req, res) => {
  const { doctor_id, date, time } = req.body;

  if (!doctor_id) return res.status(400).json({ statusCode: 400, message: "doctor_id is required" });
  if (!date) return res.status(400).json({ statusCode: 400, message: "date is required" });
  if (!time) return res.status(400).json({ statusCode: 400, message: "time is required" });

  try {
    const formattedDate = moment(date, "DD-MM-YYYY").format("DD-MM-YYYY");
    const formattedTime = moment(time, "hh:mm a").format("hh:mm a");

    
    // Check if doctor already has a slot for that date and time
    const existingSlot = await DoctorSlot.findOne({
      doctorId: doctor_id,
      slots : {
        $elemMatch : {
          date : formattedDate,
          time : formattedTime
        }
      }
    });

    if (existingSlot) {
      return res.status(400).json({ statusCode: 400, message: "Slot already exists" });
    }

    // Add new slot to existing doctor or create new document
    const doctorSlotDoc = await DoctorSlot.findOne({ doctorId: doctor_id });

    if (doctorSlotDoc) {
      doctorSlotDoc.slots.push({ date: formattedDate, time: formattedTime });
      await doctorSlotDoc.save();
    } else {
      const newSlot = new DoctorSlot({
        doctorId: doctor_id,
        slots: [{ date: formattedDate, time: formattedTime }]
      });
      await newSlot.save();
    }

    return res.status(200).json({ statusCode: 201, message: "Slot created successfully" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ statusCode: 500, message: error.message });
  }
};


export const updateslotstatus = async (req, res) => {
  try {
    const { slotId, status } = req.body;

    
    const doctorSlot = await DoctorSlot.findOne({ "slots._id": slotId });

    if (!doctorSlot) {
      return res.status(404).json({ statusCode: 404, message: "Slot not found" });
    }

   
    const slot = doctorSlot.slots.id(slotId);

    if (!slot) {
      return res.status(404).json({ statusCode: 404, message: "Slot not found in slots array" });
    }

    slot.isBooked = !slot.isBooked;

   
    slot.status = status;

   
    await doctorSlot.save();

    return res.status(200).json({
      statusCode: 200,
      message: "Slot status and booking status updated successfully",
      data: slot, 
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({ statusCode: 500, message: error.message });
  }
};



export const readdoctorBookingDetailByUser = async (req, res) => {
  try {
const booking_id = req.params.id;
      
    const booking = await BookingHistoryModel.aggregate([
          { $match: { bookingId:booking_id} },
        
          // 1. Join with doctorSlot
          {
            $lookup: {
              from: "doctorslots",  
              let: { slotId: "$slotId" },
              pipeline: [
                { 
                  $match: { 
                    $expr: { 
                      $in: ["$$slotId", {
                        $map: {
                          input: "$slots",
                          as: "slot",
                          in: "$$slot._id"
                        }
                      }]
                    } 
                  }
                },
                {
                  $project: {
                    doctorId: 1,
                    date: 1,
                    slots: {
                      $filter: {
                        input: "$slots",
                        as: "slot",
                        cond: { $eq: ["$$slot._id", "$$slotId"] }
                      }
                    }
                  }
                }
              ],
              as: "slotData"
            }
          },
          { $unwind: "$slotData" },
          { $unwind: "$slotData.slots" },
        
          // 2. Join with doctorRegistration
          {
            $lookup: {
              from: "doctorregistrations",
              localField: "slotData.doctorId",
              foreignField: "_id",
              as: "doctorDetails"
            }
          },
          { $unwind: "$doctorDetails" },
        
          // 3. Join with locality
          {
            $lookup: {
              from: "localities",
              localField: "doctorDetails.locality",
              foreignField: "_id",
              as: "localityDetails"
            }
          },
          { $unwind: { path: "$localityDetails", preserveNullAndEmptyArrays: true } },
        
          // 4. Join with specialities
          {
            $lookup: {
              from: "doctorspecialities",
              localField: "doctorDetails.doctor_speciality",
              foreignField: "_id",
              as: "specialityDetails"
            }
          },

          {
        $lookup: {
          from: "students",
          localField: "userId",
          foreignField: "_id",
          as: "studentDetails"
        }
      },
      { $unwind: { path: "$studentDetails", preserveNullAndEmptyArrays: true } },
        
          // 5. Project final output
          {
            $project: {
              _id: 1,
              bookingId: 1,
              bookingStatus: 1,
              type : 1,
              slotId: 1,
              
              date: "$slotData.slots.date",
              time: "$slotData.slots.time",
              isBooked: "$slotData.slots.isBooked",
              slotStatus: "$slotData.slots.status",
              doctorId: "$doctorDetails._id",
              doctor_name: "$doctorDetails.doctor_name",
              clinic_name: "$doctorDetails.clinic_name",
              doctor_profile_image: "$doctorDetails.profile_image",
              specialities: {
                $map: {
                  input: "$specialityDetails",
                  as: "spec",
                  in: "$$spec.name"
                }
              },
              locality_name: "$localityDetails.locality_name",
              student_name: "$studentDetails.student_name", 
          student_email: "$studentDetails.student_email"
          }
        }
          
        ]);

    if (!booking) {
      return res.status(404).json({ message: "Booking not found", statusCode: 404 });
    }

    res.status(201).json({
      statusCode: 201,
       data:booking
    });
  } catch (error) {
    res.status(500).json({
      message: "Server error",
      error: error.message,
      statusCode: 500,
    });
  }
};

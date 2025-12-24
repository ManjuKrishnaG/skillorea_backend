import { CustomerReport } from '../../models/customer_support_model/customerReportModel.js';
import Student  from '../../models/student_models/studentModel.js';
import { sendEmail } from '../../utils/sendEmail.js'
import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import fs from "fs";
import path from "path";

const credentials = JSON.parse(
  Buffer.from(process.env.GOOGLE_SERVICE_ACCOUNT_KEY_BASE64, "base64").toString("utf8")
);

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const generateUniqueTicketId = async () => {
  let ticketId;
  let exists = true;

  // Get current year and month (padded with zero if needed)
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');

  // Characters to use for random part
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

  while (exists) {
    // Generate random 4-character alphanumeric code
    let randomPart = '';
    for (let i = 0; i < 4; i++) {
      randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    ticketId = `SO-${year}${month}-${randomPart}`;

    // Check if this ticket ID already exists
    const report = await CustomerReport.findOne({ ticketId });
    exists = !!report;
  }

  return ticketId;
};

export const createCustomerReport = async (req, res) => {
  try {
    const { name, email, mobile, issue, message, status, studentId } = req.body;

    if (!studentId) {
      return res.status(400).json({
        statusCode: 400,
        status: 'error',
        message: 'Student ID is required'
      });
    }

    const now = new Date();
    const reportDateTime = now.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });

    const ticketId = await generateUniqueTicketId();

    let imageUrls = [];
    if (req.files && req.files.length > 0) {
      if (req.files.length > 5) {
        return res.status(400).json({
          statusCode: 400,
          status: "error",
          message: "You can upload a maximum of 5 images.",
        });
      }

      for (const file of req.files) {
        const fileName = `${uuidv4()}${path.extname(file.originalname)}`;
        const uploadParams = {
          Bucket: process.env.S3_BUCKET_NAME,
          Key: `customersupport/${fileName}`,
          Body: file.buffer,
          ContentType: file.mimetype,
        };

        await s3.send(new PutObjectCommand(uploadParams));

        const fileUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/customersupport/${fileName}`;
        imageUrls.push(fileUrl);
      }
    }

    const newReport = new CustomerReport({
      ticketId,
      name,
      email,
      mobile,
      issue,
      message,
      status: status || 1,
      reportDateTime,
      studentId,
      images: imageUrls
    });

    await newReport.save();


    const emailOptions = {
      to: email,
      subject: `Your Support Ticket #${ticketId} Has Been Created`,
      html: `
          <div style="font-family: 'Arial', sans-serif; max-width: 600px; margin: 0 auto; color: #333; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
            <div style="background-color: #4a6baf; padding: 25px; text-align: center;">
              <img src="https://studysmartdocuments.s3.ap-south-1.amazonaws.com/image+(4).png" alt="Skillorea Logo" style="max-height: 50px; width: auto;">
            </div>
            
            <div style="padding: 30px; border: 1px solid #e1e1e1; border-top: none; background-color: #ffffff;">
              <h1 style="color: #4a6baf; margin-top: 0; font-size: 24px;">Thank You for Contacting Skillorea Support</h1>
              
              <p style="line-height: 1.6;">Dear ${name},</p>
              
              <p style="line-height: 1.6;">We've successfully received your support request and our team is already looking into it. 
              You can expect a response from us within <strong>48 hours</strong>.</p>
              
              <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px; margin: 25px 0; border-left: 4px solid #4a6baf;">
                <h3 style="margin-top: 0; color: #4a6baf; font-size: 18px;">Ticket Details</h3>
                <table style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="width: 120px; font-weight: bold; padding: 8px 0; border-bottom: 1px solid #e1e1e1;">Ticket ID:</td>
                    <td style="padding: 8px 0; border-bottom: 1px solid #e1e1e1;">${ticketId}</td>
                  </tr>
                  <tr>
                    <td style="font-weight: bold; padding: 8px 0; border-bottom: 1px solid #e1e1e1;">Issue:</td>
                    <td style="padding: 8px 0; border-bottom: 1px solid #e1e1e1;">${issue}</td>
                  </tr>
                  <tr>
                    <td style="font-weight: bold; padding: 8px 0; border-bottom: 1px solid #e1e1e1;">Status:</td>
                    <td style="padding: 8px 0; border-bottom: 1px solid #e1e1e1;">${status || 'Open'}</td>
                  </tr>
                  <tr>
                    <td style="font-weight: bold; padding: 8px 0; vertical-align: top;">Message:</td>
                    <td style="padding: 8px 0;">${message}</td>
                  </tr>
                </table>
              </div>
              
              <p style="line-height: 1.6;">We appreciate your patience while we work on resolving your issue. If you need to add any additional information, 
              please reply to this email.</p>
              
              <p style="line-height: 1.6;">For urgent matters, you can also reach us at <a href="mailto:support@skillorea.com" style="color: #4a6baf; text-decoration: none;">support@skillorea.com</a> 
              or call our support line at [phone number].</p>
              
              <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e1e1e1;">
                <p style="margin-bottom: 5px;">Best regards,</p>
                <p style="font-weight: bold; color: #4a6baf; margin: 5px 0;">The Skillorea Support Team</p>
                <p style="margin-top: 5px;"><a href="https://skillorea.com" style="color: #4a6baf; text-decoration: none;">skillorea.com</a></p>
              </div>
            </div>
            
            <div style="background-color: #f8f9fa; padding: 15px; text-align: center; font-size: 12px; color: #777;">
              <p style="margin: 5px 0;">© ${new Date().getFullYear()} Skillorea. All rights reserved.</p>
              <p style="margin: 5px 0;">If you didn't request this ticket, please contact us immediately.</p>
            </div>
          </div>
        `,
    };

    await sendEmail(emailOptions);

    res.status(201).json({
      statusCode: 201,
      status: 'success',
      message: 'Customer report created and emailed.',
      ticketId,
      studentId,
      data: newReport
    });
  } catch (error) {
    res.status(400).json({
      statusCode: 400,
      status: 'error',
      message: 'Failed to create report',
      error: error.message
    });
  }
};

export const getAllCustomerReports = async (req, res) => {
  try {
    const page = parseInt(req.body.page) || 1;
    const limit = parseInt(req.body.limit) || 10;
    const skip = (page - 1) * limit;
    const search = req.body.search || "";

    let filterQuery = {};
    
    if (search && search.trim() !== "") {
      const searchRegex = new RegExp(search, "i");
      filterQuery = {
        $or: [
          { ticketId: searchRegex },
          { name: searchRegex },
          { email: searchRegex },
          { mobile: searchRegex },
          { issue: searchRegex },
          { message: searchRegex },
        ],
      };
    }

    
    const totalReports = await CustomerReport.countDocuments(filterQuery);

    
    const reports = await CustomerReport.find(filterQuery)
      .sort({ reportDateTime: -1 })
      .select("ticketId name email mobile issue message status reportDateTime images studentId adminComment")
      .skip(skip)
      .limit(limit);

    const totalPages = Math.ceil(totalReports / limit);

    res.status(201).json({
      statusCode: 201,
      status: "success",
      msg: "Customer reports fetched successfully",
      count: reports.length,
      totalReports,
      totalPages,
      currentPage: page,
      itemsPerPage: limit,
      ...(search && { searchQuery: search }),
      data: reports,
    });
  } catch (error) {
    console.error("Error fetching customer reports:", error);
    res.status(500).json({
      statusCode: 500,
      status: "error",
      message: "Failed to fetch customer reports",
      error: error.message,
    });
  }
};


export const createCustomerReportLogin = async (req, res) => {
  try {
    const { name, email, mobile, message, status, issue } = req.body;

    const now = new Date();
    const reportDateTime = now.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });

    const ticketId = await generateUniqueTicketId();

    const newReport = new CustomerReport({
      ticketId,
      name,
      email,
      mobile,
      message,
      status: status || 1,
      reportDateTime
    });

    await newReport.save();

    const emailOptions = {
      to: email,
      subject: `Your Support Ticket #${ticketId} Has Been Created`,
      html: `
          <div style="font-family: 'Arial', sans-serif; max-width: 600px; margin: 0 auto; color: #333; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
            <div style="background-color: #4a6baf; padding: 25px; text-align: center;">
              <img src="https://studysmartdocuments.s3.ap-south-1.amazonaws.com/image+(4).png" alt="Skillorea Logo" style="max-height: 50px; width: auto;">
            </div>
            
            <div style="padding: 30px; border: 1px solid #e1e1e1; border-top: none; background-color: #ffffff;">
              <h1 style="color: #4a6baf; margin-top: 0; font-size: 24px;">Thank You for Contacting Skillorea Support</h1>
              
              <p style="line-height: 1.6;">Dear ${name},</p>
              
              <p style="line-height: 1.6;">We've successfully received your support request and our team is already looking into it. 
              You can expect a response from us within <strong>48 hours</strong>.</p>
              
              <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px; margin: 25px 0; border-left: 4px solid #4a6baf;">
                <h3 style="margin-top: 0; color: #4a6baf; font-size: 18px;">Ticket Details</h3>
                <table style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="width: 120px; font-weight: bold; padding: 8px 0; border-bottom: 1px solid #e1e1e1;">Ticket ID:</td>
                    <td style="padding: 8px 0; border-bottom: 1px solid #e1e1e1;">${ticketId}</td>
                  </tr>
                  <tr>
                    <td style="font-weight: bold; padding: 8px 0; border-bottom: 1px solid #e1e1e1;">Status:</td>
                    <td style="padding: 8px 0; border-bottom: 1px solid #e1e1e1;">${status || 'Open'}</td>
                  </tr>
                  <tr>
                    <td style="font-weight: bold; padding: 8px 0; vertical-align: top;">Message:</td>
                    <td style="padding: 8px 0;">${message}</td>
                  </tr>
                </table>
              </div>
              
              <p style="line-height: 1.6;">We appreciate your patience while we work on resolving your issue. If you need to add any additional information, 
              please reply to this email.</p>
              
              <p style="line-height: 1.6;">For urgent matters, you can also reach us at <a href="mailto:support@skillorea.com" style="color: #4a6baf; text-decoration: none;">support@skillorea.com</a> 
              or call our support line at [phone number].</p>
              
              <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e1e1e1;">
                <p style="margin-bottom: 5px;">Best regards,</p>
                <p style="font-weight: bold; color: #4a6baf; margin: 5px 0;">The Skillorea Support Team</p>
                <p style="margin-top: 5px;"><a href="https://skillorea.com" style="color: #4a6baf; text-decoration: none;">skillorea.com</a></p>
              </div>
            </div>
            
            <div style="background-color: #f8f9fa; padding: 15px; text-align: center; font-size: 12px; color: #777;">
              <p style="margin: 5px 0;">© ${new Date().getFullYear()} Skillorea. All rights reserved.</p>
              <p style="margin: 5px 0;">If you didn't request this ticket, please contact us immediately.</p>
            </div>
          </div>
        `,
    };

    await sendEmail(emailOptions);

    res.status(201).json({
      statusCode: 201,
      status: 'success',
      message: 'Customer report created successfully, and email sent to user.',
      ticketId,
      data: newReport
    });
  } catch (error) {
    res.status(400).json({
      statusCode: 400,
      status: 'error',
      message: 'Failed to create report',
      error: error.message
    });
  }
};


export const getAllCustomerReportsStudent = async (req, res) => {
  try {
    const studentId = req.body.studentId;

    if (!studentId) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Student ID is required",
      });
    }

    const page = parseInt(req.body.page) || 1;
    const limit = parseInt(req.body.limit) || 10;
    const skip = (page - 1) * limit;

    const searchQuery = req.body.searchQuery || "";
    const statusFilter = req.body.status; // ✅ filter by status
    const startDate = req.body.startDate; // ✅ filter start date
    const endDate = req.body.endDate; // ✅ filter end date

    let filterQuery = { studentId };

    // 🔎 search across issue, message, status
    if (searchQuery && searchQuery.trim() !== "") {
      filterQuery.$or = [
        { issue: { $regex: searchQuery, $options: "i" } },
        { message: { $regex: searchQuery, $options: "i" } },
        { status: { $regex: searchQuery, $options: "i" } },
      ];
    }

    // ✅ status filter
    if (statusFilter) {
      filterQuery.status = statusFilter;
    }

    // ✅ date range filter (reportDateTime)
    if (startDate && endDate) {
      filterQuery.reportDateTime = {
        $gte: new Date(startDate),
        $lte: new Date(endDate),
      };
    }

    const totalReports = await CustomerReport.countDocuments(filterQuery);

    const reports = await CustomerReport.find(filterQuery)
      .sort({ reportDateTime: -1 })
      .select("ticketId reportDateTime issue status message images")
      .skip(skip)
      .limit(limit);

    const totalPages = Math.ceil(totalReports / limit);

    res.status(201).json({
      statusCode: 201,
      status: "success",
      count: reports.length,
      totalReports,
      totalPages,
      currentPage: page,
      itemsPerPage: limit,
      studentId,
      data: reports,
    });
  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      status: "error",
      message: "Failed to fetch student reports",
      error: error.message,
    });
  }
};

export const getOneCustomerReportsStudent = async (req, res) => {
  try {
    const { customerReportId } = req.body;

    if (!customerReportId) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Customer Report ID is required",
      });
    }

    // Fetch report and only populate selected student fields
    const report = await CustomerReport.findById(customerReportId)
      .select("ticketId reportDateTime issue status message images studentId")
      .populate({
        path: "studentId",
        model: Student,
        select: `
          student_id
          skillorea_rollno
          student_first_name
          student_last_name
          student_email
          student_mobile_number
          langName
          student_profile_img
          student_profile_img_ref
          status
          city_name
          country_name
          medium
          school_name
          state_name
          student_board_name
          student_grade_name
        `,
      });

    if (!report) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Customer report not found",
      });
    }

    // ✅ Add profile image URL if student exists
    if (report.studentId) {
      const student = report.studentId;
      let profileImageUrl = null;

      if (student.student_profile_img) {
        // If already a full URL
        profileImageUrl = student.student_profile_img.startsWith("http")
          ? student.student_profile_img
          : `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/profile/${student.student_profile_img}`;
      } else if (student.student_profile_img_ref) {
        // Use reference key as fallback
        profileImageUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/profile/${student.student_profile_img_ref}.png`;
      }

      // Attach the computed profile image URL to student object
      report.studentId = {
        ...student.toObject(),
        profileImageUrl,
      };
    }

    // ✅ Response
    res.status(200).json({
      statusCode: 200,
      status: "success",
      data: report,
    });
  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      status: "error",
      message: "Failed to fetch customer report",
      error: error.message,
    });
  }
};


export const updateTicketStatus = async (req, res) => {
  try {
    const { ticketId, status, adminComment } = req.body;

    if (!ticketId || !status) {
      return res.status(400).json({
        statusCode: 400,
        status: 'error',
        message: 'Both ticketId and status are required fields'
      });
    }

    const numericStatus = Number(status);
    if (![2, 3].includes(numericStatus)) {
      return res.status(400).json({
        statusCode: 400,
        status: 'error',
        message: 'Invalid status. Must be either "In Progress" or "Resolved"'
      });
    }

    const existingTicket = await CustomerReport.findOne({ ticketId });
    if (!existingTicket) {
      return res.status(404).json({
        statusCode: 404,
        status: 'error',
        message: 'Ticket not found'
      });
    }

    if (existingTicket.status === 3 && numericStatus === 2) {
      return res.status(400).json({
        statusCode: 400,
        status: 'error',
        message: 'Cannot change status from Resolved back to In Progress'
      });
    }

    const updatedTicket = await CustomerReport.findOneAndUpdate(
      { ticketId },
      {
        status: numericStatus,
        ...(adminComment && { adminComment }),
        ...(numericStatus === 3 && !existingTicket.resolvedAt && { resolvedAt: new Date() })
      },
      { new: true }
    );

    res.status(200).json({
      statusCode: 200,
      status: 'success',
      message: `Ticket status updated from ${existingTicket.status} to ${updatedTicket.status}`,
      data: {
        ticketId: updatedTicket.ticketId,
        newStatus: updatedTicket.status,
        previousStatus: existingTicket.status,
        resolvedAt: updatedTicket.resolvedAt,
        adminComment: updatedTicket.adminComment
      }
    });

  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      status: 'error',
      message: 'Failed to update ticket status',
      error: error.message
    });
  }
};


export const createCustomerReportParent = async (req, res) => {
  try {
    const { name, email, mobile, issue, message, status, parentId } = req.body;

    if (!parentId) {
      return res.status(400).json({
        statusCode: 400,
        status: 'error',
        message: 'Parent ID is required'
      });
    }

    const now = new Date();
    const reportDateTime = now.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });

    const ticketId = await generateUniqueTicketId();

    const newReport = new CustomerReport({
      ticketId,
      name,
      email,
      mobile,
      issue,
      message,
      status: status || 1,
      reportDateTime,
      parentId
    });

    await newReport.save();


    const emailOptions = {
      to: email,
      subject: `Your Support Ticket #${ticketId} Has Been Created`,
      html: `
          <div style="font-family: 'Arial', sans-serif; max-width: 600px; margin: 0 auto; color: #333; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
            <div style="background-color: #4a6baf; padding: 25px; text-align: center;">
              <img src="https://studysmartdocuments.s3.ap-south-1.amazonaws.com/image+(4).png" alt="Skillorea Logo" style="max-height: 50px; width: auto;">
            </div>
            
            <div style="padding: 30px; border: 1px solid #e1e1e1; border-top: none; background-color: #ffffff;">
              <h1 style="color: #4a6baf; margin-top: 0; font-size: 24px;">Thank You for Contacting Skillorea Support</h1>
              
              <p style="line-height: 1.6;">Dear ${name},</p>
              
              <p style="line-height: 1.6;">We've successfully received your support request and our team is already looking into it. 
              You can expect a response from us within <strong>48 hours</strong>.</p>
              
              <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px; margin: 25px 0; border-left: 4px solid #4a6baf;">
                <h3 style="margin-top: 0; color: #4a6baf; font-size: 18px;">Ticket Details</h3>
                <table style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="width: 120px; font-weight: bold; padding: 8px 0; border-bottom: 1px solid #e1e1e1;">Ticket ID:</td>
                    <td style="padding: 8px 0; border-bottom: 1px solid #e1e1e1;">${ticketId}</td>
                  </tr>
                  <tr>
                    <td style="font-weight: bold; padding: 8px 0; border-bottom: 1px solid #e1e1e1;">Issue:</td>
                    <td style="padding: 8px 0; border-bottom: 1px solid #e1e1e1;">${issue}</td>
                  </tr>
                  <tr>
                    <td style="font-weight: bold; padding: 8px 0; border-bottom: 1px solid #e1e1e1;">Status:</td>
                    <td style="padding: 8px 0; border-bottom: 1px solid #e1e1e1;">${status || 'Open'}</td>
                  </tr>
                  <tr>
                    <td style="font-weight: bold; padding: 8px 0; vertical-align: top;">Message:</td>
                    <td style="padding: 8px 0;">${message}</td>
                  </tr>
                </table>
              </div>
              
              <p style="line-height: 1.6;">We appreciate your patience while we work on resolving your issue. If you need to add any additional information, 
              please reply to this email.</p>
              
              <p style="line-height: 1.6;">For urgent matters, you can also reach us at <a href="mailto:support@skillorea.com" style="color: #4a6baf; text-decoration: none;">support@skillorea.com</a> 
              or call our support line at [phone number].</p>
              
              <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e1e1e1;">
                <p style="margin-bottom: 5px;">Best regards,</p>
                <p style="font-weight: bold; color: #4a6baf; margin: 5px 0;">The Skillorea Support Team</p>
                <p style="margin-top: 5px;"><a href="https://skillorea.com" style="color: #4a6baf; text-decoration: none;">skillorea.com</a></p>
              </div>
            </div>
            
            <div style="background-color: #f8f9fa; padding: 15px; text-align: center; font-size: 12px; color: #777;">
              <p style="margin: 5px 0;">© ${new Date().getFullYear()} Skillorea. All rights reserved.</p>
              <p style="margin: 5px 0;">If you didn't request this ticket, please contact us immediately.</p>
            </div>
          </div>
        `,
    };

    await sendEmail(emailOptions);

    res.status(201).json({
      statusCode: 201,
      status: 'success',
      message: 'Customer report created successfully, and email sent to user.',
      ticketId,
      parentId,
      data: newReport
    });
  } catch (error) {
    res.status(400).json({
      statusCode: 400,
      status: 'error',
      message: 'Failed to create report',
      error: error.message
    });
  }
};



export const getAllCustomerReportForParentDashboard = async (req, res) => {
  try {
    const parentId = req.body.parentId;
    console.log("parentId", parentId);

    if (!parentId) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Parent ID is required",
      });
    }

    const page = parseInt(req.body.page) || 1;
    const limit = parseInt(req.body.limit) || 2;
    const skip = (page - 1) * limit;

    const searchQuery = req.body.searchQuery || "";
    const statusFilter = req.body.status;
    const startDate = req.body.startDate;
    const endDate = req.body.endDate;

    // ✅ Convert to ObjectId
    let filterQuery = { parentId: new mongoose.Types.ObjectId(parentId) };

    if (searchQuery && searchQuery.trim() !== "") {
      filterQuery.$or = [
        { issue: { $regex: searchQuery, $options: "i" } },
        { message: { $regex: searchQuery, $options: "i" } },
        { status: { $regex: searchQuery, $options: "i" } },
      ];
    }

    if (statusFilter) {
      filterQuery.status = statusFilter;
    }

    if (startDate && endDate) {
      filterQuery.reportDateTime = {
        $gte: new Date(startDate),
        $lte: new Date(endDate),
      };
    }

    const totalReports = await CustomerReport.countDocuments(filterQuery);

    const reports = await CustomerReport.find(filterQuery)
      .sort({ reportDateTime: -1 })
      .select("ticketId reportDateTime issue status message")
      .skip(skip)
      .limit(limit);

    const totalPages = Math.ceil(totalReports / limit);

    res.status(201).json({
      statusCode: 201,
      status: "success",
      count: reports.length,
      totalReports,
      totalPages,
      currentPage: page,
      itemsPerPage: limit,
      parentId,
      data: reports,
    });
  } catch (error) {
    res.status(501).json({
      statusCode: 501,
      status: "error",
      message: "Failed to fetch parent reports",
      error: error.message,
    });
  }
};

import VendorMou from "../../../../models/super_admin_models/vendor/mou/mou.model.js";
import { AdminCreateUserCommand, AdminSetUserPasswordCommand, AdminDeleteUserCommand, InitiateAuthCommand, AdminConfirmSignUpCommand } from "@aws-sdk/client-cognito-identity-provider";
import { vendorUserPoolId, vendorCognitoIdentityServiceProvider, vendorClientId, vendorClientSecret, vendorCognito_signing_url } from "../../../../config/Cognito/vendorSports.js";
import bcrypt from "bcryptjs";
import mongoose, { STATES } from "mongoose";
import { sendEmail } from "../../../../utils/ses.js";
import crypto from "crypto";
// import { ,  } from "../../../../config/Cognito/vendorSports.js";
import { v4 as uuidv4 } from "uuid";
import path from "path";
import jwt from "jsonwebtoken";
import ActiveSessions from "../../../../models/student_models/ActiveSessions.js";
import { SignUpCommand, ConfirmSignUpCommand, ResendConfirmationCodeCommand, AdminUpdateUserAttributesCommand } from "@aws-sdk/client-cognito-identity-provider";
import { createCanvas } from 'canvas';
import { getVendorWelcomeEmail } from "../../../../utils/vendor_mou_email.js"
import { getVendorPdfMail } from "../../../../utils/vendor_email.js"
import { default as PDFDocument } from 'pdfkit';
import branchModel from "../../../../models/super_admin_models/vendor/vendorRegistration/branch.model.js";
import VendorOtp from "../../../../models/super_admin_models/vendor/mou/vendor_otp.model.js"
import { sendSMS } from "../../../../utils/dlt/sendSMS.js"
const { ObjectId } = mongoose.Types;


import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { PublishCommand, SNSClient } from "@aws-sdk/client-sns";
import { PassThrough } from "stream";
import clubModel from "../../../../models/super_admin_models/vendor/club/club.model.js";
import moment from "moment-timezone";
import Slot from "../../../../models/super_admin_models/vendor/club/slot.model.js";
import Booking from "../../../../models/super_admin_models/vendor/club/bookingclub.model.js";
import { sendRescheduleNotificationsAsync } from "../club/club.controller.js";
import axios from "axios";
import CityModel from "../../../../models/CityModel.js";
import localityModel from "../../../../models/super_admin_models/vendor/vendorRegistration/locality.model.js";
import StateModel from "../../../../models/StateModel.js";
import District from "../../../../models/DistrictModel.js";

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const snsClient = new SNSClient({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.COGNITO_AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.COGNITO_AWS_SECRET_ACCESS_KEY,
  },
});

const generateSecretHash = (username, clientId, clientSecret) => {
  return crypto
    .createHmac("sha256", clientSecret)
    .update(username + clientId)
    .digest("base64");
}


const GOOGLE_API_KEY = process.env.GOOGLE_DISTANCE_API_KEY;


// const sendSMS = async (phoneNumber, message) => {
//   try {
//     const params = {
//       Message: message,
//       PhoneNumber: phoneNumber,
//     };

//     const command = new PublishCommand(params);
//     const response = await snsClient.send(command);
//   } catch (error) {
//     console.error("Error sending SMS:", error);
//   }
// };

const pdfGenerate = async (date,
  // organization,
  academy_name,
  signingAuthority_Name,
  designation,
  mobile_number,
  address,
  email) => {
  const [day, month, year] = date.split('-');
  if (!day || !month || !year) {
    throw new Error({
      status: 'Failed',
      message: 'Invalid date format. Please use DD-MM-YYYY format.'
    });
  }
  const doc = new PDFDocument();
  const chunks = [];
  const bufferStream = new PassThrough();
  doc.pipe(bufferStream);

  // Header Section
  doc.fontSize(16).font('Times-Bold').text('MEMORANDUM OF UNDERSTANDING (MOU)', {
    align: 'center'
  }).moveDown(0.5);

  doc.fontSize(14).text('BETWEEN', { align: 'center' }).moveDown(0.5);
  doc.text('BR ACADEMY PRIVATE LTD, COIMBATORE', { align: 'center' }).moveDown(0.5);
  doc.text('AND', { align: 'center' }).moveDown(0.5);
  doc.text('-----------------------------------------------', { align: 'center' }).moveDown(1);
  doc.fontSize(14).text('MEMORANDUM OF UNDERSTANDING', { align: 'center' }).moveDown(1.5);

  doc.fontSize(12).font('Times-Bold').text('1. Parties').moveDown(0.5);
  doc.font('Times-Roman')
    .text(`This MOU is made on this ${day} day of ${month}, ${year} between the following parties:-`)
    .moveDown(0.5)
    .text(`BR Academy Private Ltd., an educational technology company focused on providing Sports & Arts education and training programs for school children, with its principal place of business at RSV Towers, 1247 Mettupalayam Road, Near Saibaba Temple, Coimbatore. 641 043 hereinafter referred to as "EduTech".`)
    .moveDown(0.5)
    .text(`${academy_name}, an organization that owns and operates sports, arts training facilities, coaching staff, and related services, with its principal place of business at ${address}, ${academy_name}, ${email}, hereinafter referred to as "Sports Platform".`)
    .moveDown(1);

  doc.font('Times-Bold').text('2. Purpose').moveDown(0.5);
  doc.font('Times-Roman')
    .text('The purpose of this MOU is to establish a collaborative partnership to promote and deliver sports education and Arts activities through the Skillorea™ App, using the Sports Platform\'s physical infrastructure and coaching expertise.')
    .moveDown(0.5)
    .text('• Develop and deliver blended sports and Arts training programs (on-field training).', { indent: 20 })
    .text('• Provide access to quality coaches, Sports & Arts facilities, and resources for school students.', { indent: 20 })
    .text('• Promote physical education, fitness, and sports and Arts skills among school children.', { indent: 20 })
    .moveDown(1);

  doc.font('Times-Bold').text('3. Scope of Collaboration').moveDown(0.5);
  doc.font('Times-Roman')
    .text('BR Academy shall:', { indent: 10 })
    .text('• Provide leads through digital mode to access your sports and Arts academy.', { indent: 30 })
    .text('• Facilitate online registration, scheduling, and progress tracking for students.', { indent: 30 })
    .text('• Promote programs through its Skillorea™ App and other channels.', { indent: 30 })
    .moveDown(0.5)
    .text('Sports & Arts Platform shall:', { indent: 10 })
    .text('• Provide qualified coaches and trainers for on-field sessions.', { indent: 30 })
    .text('• Make sports grounds, equipment, and facilities available as scheduled.', { indent: 30 })
    .text('• Ensure safety and well-being of students during physical activities.', { indent: 30 })
    .text('• Medical expenses for members during visits will be borne by the sending party.', { indent: 30 })
    .moveDown(0.5)
    .text('Both Parties shall:', { indent: 10 })
    .text('• Conduct regular assessments and feedback.', { indent: 30 })
    .text('• Organize competitions, camps, and events mutually.', { indent: 30 })
    .text('• Resolve disputes amicably through consultations.', { indent: 30 })
    .moveDown(1);

  doc.font('Times-Bold').text('4. Financial Arrangement').moveDown(0.5);
  doc.font('Times-Roman')
    .text('• Rs.100 per student per visit (1 hour/day, 20 hrs/month).', { indent: 20 })
    .text('• Marketing and other expenses will not be deducted.', { indent: 20 })
    .text(`• Monthly settlements by 10th through electronic mode.`, { indent: 20 })
    .moveDown(1);

  doc.font('Times-Bold').text('5. Confidentiality').moveDown(0.5);
  doc.font('Times-Roman')
    .text('Parties will maintain confidentiality regarding data, content, and finances during the MOU.')
    .moveDown(1);

  doc.font('Times-Bold').text('6. Duration and Termination').moveDown(0.5);
  doc.font('Times-Roman')
    .text('• Valid for 3 years from signing date.', { indent: 20 })
    .text('• 60 days\' notice for termination by either party.', { indent: 20 })
    .text('• Immediate termination on legal/material breach.', { indent: 20 })
    .moveDown(1);

  doc.font('Times-Bold').text('7. General Provisions').moveDown(0.5);
  doc.font('Times-Roman')
    .text('• This MOU shows intent but is not legally binding except confidentiality & financial terms.', { indent: 20 })
    .text('• Any additional operational or licensing agreements will be made separately.', { indent: 20 })
    .moveDown(1.5);

  doc.font('Times-Bold').text('Signed by:').moveDown(0.8);

  doc.text('For BR Academy Private Ltd:').moveDown(0.5);
  doc.font('Times-Roman')
    .text(`Name: Vimalakannan N`, { indent: 20 })
    .text(`Designation: Director`, { indent: 20 })
    .text(`Date: ${day}/${month}/${year}`, { indent: 20 })
    .moveDown(1.5);

  doc.font('Times-Bold').text('For Sports or Arts Academy:').moveDown(0.5);
  doc.font('Times-Roman')
    .text(`Academy Name: ${academy_name}`, { indent: 20 })
    .text(`Signing Authority Name: ${signingAuthority_Name}`, { indent: 20 })
    .text(`Designation: ${designation}`, { indent: 20 })
    .text(`Date: ${day}/${month}/${year}`, { indent: 20 })
    .text(`Mobile No: ${mobile_number}`, { indent: 20 })
    .text(`Email ID: ${email}`, { indent: 20 });

  doc.end();


  bufferStream.on('data', (chunk) => chunks.push(chunk));

  // Wait for stream to finish
  await new Promise((resolve, reject) => {
    bufferStream.on('end', resolve);
    bufferStream.on('error', reject);
  });

  const finalBuffer = Buffer.concat(chunks);
  const uniqueFilename = `${uuidv4()}-vendorMou`;
  const s3Key = `wellnessandsports/superadmin-vendor-moupdf/${uniqueFilename}`;


  const uploadParams = {
    Bucket: process.env.S3_BUCKET_NAME,
    Key: s3Key,
    Body: finalBuffer,
    ContentType: 'application/pdf',
  };

  const command = new PutObjectCommand(uploadParams);
  const s3Response = await s3.send(command);


  return `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/wellnessandsports/superadmin-vendor-moupdf/${uniqueFilename}`
}


export const createMoU = async (req, res) => {
  const session = await mongoose.startSession();
  let cognitoUserCreated = false;

  try {
    const {
      date,
      sports_type,
      // organization,
      academy_name,
      signingAuthority_Name,
      designation,
      mobile_number,
      address,
      refered_by_name,
      refered_by_academyname,
      user_id,
      email,
    } = req.body;

    let rawPassword;
    let uploadedPdf;
    let imageRef;
    let cognitoResponse;

    await session.withTransaction(async () => {
      // Check for existing email
      const existingEmail = await VendorMou.findOne({ email }).session(session);
      if (existingEmail) {
        throw new Error("Email already exists");
      }

      // Check for existing mobile number
      const existingMobile = await VendorMou.findOne({ mobile_number }).session(session);
      if (existingMobile) {
        throw new Error("Mobile number already exists");
      }

      // Generate temporary password
      const safeNamePart = signingAuthority_Name?.substring(0, 3) || "USR";
      const safeMobilePart = mobile_number?.substring(0, 3) || "000";
      rawPassword = `SO${safeNamePart}@${safeMobilePart}s#`;
      const hashedPassword = await bcrypt.hash(rawPassword, 10);

      // Cognito signup parameters
      const params = {
        ClientId: vendorClientId,
        SecretHash: generateSecretHash(email, vendorClientId, vendorClientSecret),
        Username: email,
        Password: rawPassword,
        UserAttributes: [
          { Name: "email", Value: email },
          { Name: "phone_number", Value: `+91${mobile_number}` },
          { Name: "name", Value: signingAuthority_Name }
        ],
      };

      // Create Cognito user
      const command = new SignUpCommand(params);
      cognitoResponse = await vendorCognitoIdentityServiceProvider.send(command);
      if (!cognitoResponse.UserSub) {
        throw new Error("Cognito did not return a UserSub.");
      }
      cognitoUserCreated = true;

      // Verify attributes in Cognito
      await vendorCognitoIdentityServiceProvider.send(new AdminUpdateUserAttributesCommand({
        UserPoolId: vendorUserPoolId,
        Username: email,
        UserAttributes: [
          { Name: "email_verified", Value: "true" },
          { Name: "phone_number_verified", Value: "true" }
        ]
      }));

      // Confirm signup
      await vendorCognitoIdentityServiceProvider.send(new AdminConfirmSignUpCommand({
        UserPoolId: vendorUserPoolId,
        Username: email
      }));

      // Generate profile image and PDF
      imageRef = await generateProfileImage(signingAuthority_Name);
      uploadedPdf = await pdfGenerate(date, academy_name, signingAuthority_Name, designation, mobile_number, address, email);

      // Create vendor record
      const newVendor = new VendorMou({
        cognito_sub: cognitoResponse.UserSub,
        date,
        sports_type,
        // organization,
        academy_name,
        signingAuthority_Name,
        designation,
        mobile_number,
        email,
        password: hashedPassword,
        address,
        refered_by_name,
        refered_by_academyname,
        ...(user_id && { user_id }),
        vendor_status: 1,
        profile_image: imageRef,
        pdf_link: uploadedPdf,
      });

      // Save vendor in transaction
      await newVendor.save({ session });
    });

    // After commit → send email & SMS
    const emailHtml = getVendorWelcomeEmail({
      vendor_name: signingAuthority_Name,
      email,
      password: rawPassword,
      pdf_link: uploadedPdf
    });

    await sendEmail({
      to: email,
      subject: "Welcome to Skillorea – Your Credentials Info",
      html: emailHtml,
    });

    // await sendEmail({
    //   to: email,
    //   subject: "Welcome to Skillorea – Your Credentials Info",
    //   html: emailHtml,
    // });

    const userSMS = `Hello ${signingAuthority_Name}! Welcome to Skillorea.\n\nThese are your login credentials:\n\n· Email: ${email}\n· Password: ${rawPassword}\n\nPlease use the link to log in and manage your services:\nhttps://www.skilloreavendorsports.test.ktig.info/`;

    await sendSMS(`+91${mobile_number}`, userSMS, process.env.TEMPLATE_ID);

    session.endSession();

    return res.status(201).json({
      statusCode: 201,
      message: "Registration successful! Login details sent to your email.",
      data: {
        pdfLink: uploadedPdf
      }
    });

  } catch (error) {
    console.log("Error in createMoU:", error);
    if (cognitoUserCreated && req.body.email) {
      try {
        await vendorCognitoIdentityServiceProvider.send(new AdminDeleteUserCommand({
          UserPoolId: vendorUserPoolId,
          Username: req.body.email,
        }));
      } catch (cognitoError) {
        console.error("Failed to delete Cognito user:", cognitoError);
      }
    }

    session.endSession();

    if (error.name === "UsernameExistsException") {
      return res.status(400).json({
        statusCode: 400,
        message: "Email already exists - cognito",
        error: error.message
      });
    }

    if (error.code === 11000) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Duplicate entry detected",
      });
    }

    return res.status(500).json({ statusCode: 500, message: error.message });
  }
};


export const generateMoUAndUpload = async (req, res) => {
  try {
    const {
      date,
      organization,
      academy_name,
      signingAuthority_Name,
      designation,
      mobile_number,
      address,
      email,
    } = req.body;


    const requiredFields = ['date', 'organization', 'academy_name', 'signingAuthority_Name',
      'designation', 'mobile_number', 'address', 'email'];
    const missingFields = requiredFields.filter(field => !req.body[field]);

    if (missingFields.length > 0) {
      return res.status(400).json({
        statusCode: 400,
        message: 'Missing required fields.',
        missingFields
      });
    }

    const [day, month, year] = date.split('-');
    if (!day || !month || !year) {
      return res.status(400).json({
        statusCode: 400,
        message: 'Invalid date format. Please use DD-MM-YYYY format.'
      });
    }

    const [existingMail, existingMobile] = await Promise.all([
      VendorMou.findOne({ email: email }),
      VendorMou.findOne({ mobile_number: mobile_number })
    ]);

    if (existingMail) {
      return res.status(400).json({
        statusCode: 400,
        message: "Email already exists"
      })
    }

    if (existingMobile) {
      return res.status(400).json({
        statusCode: 400,
        message: "Mobile number already exists"
      })
    }



    const doc = new PDFDocument();
    // Create PDF stream and buffer
    const chunks = [];
    const bufferStream = new PassThrough();
    doc.pipe(bufferStream);

    // Header Section
    doc.fontSize(16).font('Times-Bold').text('MEMORANDUM OF UNDERSTANDING (MOU)', {
      align: 'center'
    }).moveDown(0.5);

    doc.fontSize(14).text('BETWEEN', { align: 'center' }).moveDown(0.5);
    doc.text('BR ACADEMY PRIVATE LTD, COIMBATORE', { align: 'center' }).moveDown(0.5);
    doc.text('AND', { align: 'center' }).moveDown(0.5);
    doc.text('-----------------------------------------------', { align: 'center' }).moveDown(1);
    doc.fontSize(14).text('MEMORANDUM OF UNDERSTANDING', { align: 'center' }).moveDown(1.5);

    // Section 1: Parties
    doc.fontSize(12).font('Times-Bold').text('1. Parties').moveDown(0.5);
    doc.font('Times-Roman')
      .text(`This MOU is made on this ${day} day of ${month}, ${year} between the following parties:-`)
      .moveDown(0.5)
      .text(`BR Academy Private Ltd., an educational technology company focused on providing Sports & Arts education and training programs for school children, with its principal place of business at RSV Towers, 1247 Mettupalayam Road, Near Saibaba Temple, Coimbatore. 641 043 hereinafter referred to as "EduTech".`)
      .moveDown(0.5)
      .text(`${organization}, an organization that owns and operates sports, arts training facilities, coaching staff, and related services, with its principal place of business at ${address}, ${academy_name}, ${email}, hereinafter referred to as "Sports Platform".`)
      .moveDown(1);

    // Section 2: Purpose
    doc.font('Times-Bold').text('2. Purpose').moveDown(0.5);
    doc.font('Times-Roman')
      .text('The purpose of this MOU is to establish a collaborative partnership to promote and deliver sports education and Arts activities through the Skillorea™ App, using the Sports Platform\'s physical infrastructure and coaching expertise.')
      .moveDown(0.5)
      .text('• Develop and deliver blended sports and Arts training programs (on-field training).', { indent: 20 })
      .text('• Provide access to quality coaches, Sports & Arts facilities, and resources for school students.', { indent: 20 })
      .text('• Promote physical education, fitness, and sports and Arts skills among school children.', { indent: 20 })
      .moveDown(1);

    // Section 3: Scope of Collaboration
    doc.font('Times-Bold').text('3. Scope of Collaboration').moveDown(0.5);
    doc.font('Times-Roman')
      .text('BR Academy shall:', { indent: 10 })
      .text('• Provide leads through digital mode to access your sports and Arts academy.', { indent: 30 })
      .text('• Facilitate online registration, scheduling, and progress tracking for students.', { indent: 30 })
      .text('• Promote programs through its Skillorea™ App and other channels.', { indent: 30 })
      .moveDown(0.5)
      .text('Sports & Arts Platform shall:', { indent: 10 })
      .text('• Provide qualified coaches and trainers for on-field sessions.', { indent: 30 })
      .text('• Make sports grounds, equipment, and facilities available as scheduled.', { indent: 30 })
      .text('• Ensure safety and well-being of students during physical activities.', { indent: 30 })
      .text('• Medical expenses for members during visits will be borne by the sending party.', { indent: 30 })
      .moveDown(0.5)
      .text('Both Parties shall:', { indent: 10 })
      .text('• Conduct regular assessments and feedback.', { indent: 30 })
      .text('• Organize competitions, camps, and events mutually.', { indent: 30 })
      .text('• Resolve disputes amicably through consultations.', { indent: 30 })
      .moveDown(1);

    // Section 4: Financial Arrangement
    doc.font('Times-Bold').text('4. Financial Arrangement').moveDown(0.5);
    doc.font('Times-Roman')
      .text('• Rs.100 per student per visit (1 hour/day, 20 hrs/month).', { indent: 20 })
      .text('• Marketing and other expenses will not be deducted.', { indent: 20 })
      .text(`• Monthly settlements by 10th through electronic mode.`, { indent: 20 })
      .moveDown(1);

    // Section 5: Confidentiality
    doc.font('Times-Bold').text('5. Confidentiality').moveDown(0.5);
    doc.font('Times-Roman')
      .text('Parties will maintain confidentiality regarding data, content, and finances during the MOU.')
      .moveDown(1);

    // Section 6: Duration and Termination
    doc.font('Times-Bold').text('6. Duration and Termination').moveDown(0.5);
    doc.font('Times-Roman')
      .text('• Valid for 3 years from signing date.', { indent: 20 })
      .text('• 60 days\' notice for termination by either party.', { indent: 20 })
      .text('• Immediate termination on legal/material breach.', { indent: 20 })
      .moveDown(1);

    // Section 7: General Provisions
    doc.font('Times-Bold').text('7. General Provisions').moveDown(0.5);
    doc.font('Times-Roman')
      .text('• This MOU shows intent but is not legally binding except confidentiality & financial terms.', { indent: 20 })
      .text('• Any additional operational or licensing agreements will be made separately.', { indent: 20 })
      .moveDown(1.5);

    // Signature Section
    doc.font('Times-Bold').text('Signed by:').moveDown(0.8);

    // BR Academy Signature
    doc.text('For BR Academy Private Ltd:').moveDown(0.5);
    doc.font('Times-Roman')
      .text(`Name: Vimalakannan N`, { indent: 20 })
      .text(`Designation: Director`, { indent: 20 })
      .text(`Date: ${day}/${month}/${year}`, { indent: 20 })
      .moveDown(1.5);

    // Sports Academy Signature
    doc.font('Times-Bold').text('For Sports or Arts Academy:').moveDown(0.5);
    doc.font('Times-Roman')
      .text(`Academy Name: ${academy_name}`, { indent: 20 })
      .text(`Signing Authority Name: ${signingAuthority_Name}`, { indent: 20 })
      .text(`Designation: ${designation}`, { indent: 20 })
      .text(`Date: ${day}/${month}/${year}`, { indent: 20 })
      .text(`Mobile No: ${mobile_number}`, { indent: 20 })
      .text(`Email ID: ${email}`, { indent: 20 });

    // Finalize PDF
    doc.end();
    bufferStream.on('data', (chunk) => chunks.push(chunk));

    // Wait for stream to finish
    await new Promise((resolve, reject) => {
      bufferStream.on('end', resolve);
      bufferStream.on('error', reject);
    });

    const finalBuffer = Buffer.concat(chunks);
    const fileName = `mou/${uuidv4()}.pdf`;

    const uploadParams = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: fileName,
      Body: finalBuffer,
      ContentType: 'application/pdf',
    };

    const command = new PutObjectCommand(uploadParams);
    const s3Response = await s3.send(command);

    return res.status(200).json({
      statusCode: 201,
      status: 'Success',
      message: 'MoU PDF generated and uploaded successfully.',
      data: {
        pdfUrl: `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${fileName}`
      },
    });



  } catch (err) {
    console.error('PDF generation/upload error:', err);
    return res.status(500).json({
      statusCode: 500,
      status: 'Failed',
      message: err.message || 'Internal Server Error',
    });
  }
};

export const vendorPdfSend = async (req, res) => {
  try {
    const { email } = req.body;
    const file = req.file;


    if (!email || !file) {
      return res.status(400).json({ message: "Email and PDF file are required" });
    }

    // Generate unique filename and S3 key
    const uniqueFilename = `${uuidv4()}-${file.originalname}`;
    const s3Key = `wellnessandsports/superadmin-vendor-moupdf/${uniqueFilename}`;

    const uploadParams = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: s3Key,
      Body: file.buffer,
      ContentType: "application/pdf",
      ContentDisposition: "inline",
      CacheControl: "max-age=31536000",
      Metadata: {
        'original-name': file.originalname,
        'upload-type': 'vendor-mou',
      },
    };

    await s3.send(new PutObjectCommand(uploadParams));

    // Generate public S3 URL
    const mouPdfUrl = `${process.env.WELLNESS_BASE_URL}/superadmin-vendor-moupdf/${uniqueFilename}`;

    // Update vendor record with PDF link
    const updatedVendor = await VendorMou.findOneAndUpdate(
      { email },
      { pdf_link: mouPdfUrl },
      { new: true }
    );

    if (!updatedVendor) {
      return res.status(404).json({ message: "Vendor not found in database" });
    }

    // Generate email content
    const emailHtml = getVendorPdfMail({
      vendor_name: updatedVendor.signingAuthority_Name,
      pdf_link: mouPdfUrl,
    });

    // Send email
    await sendEmail({
      to: email,
      subject: "Welcome to Skillorea – Your MoU PDF Here",
      html: emailHtml,
    });

    return res.status(200).json({
      statusCode: 201,
      message: "PDF Was sent successfully in your emailId",
      data: {
        ...updatedVendor.toObject(),
        viewingOptions: {
          direct: mouPdfUrl,
          googleViewer: `https://docs.google.com/viewer?url=${encodeURIComponent(mouPdfUrl)}&embedded=true`,
          pdfJsViewer: `https://mozilla.github.io/pdf.js/web/viewer.html?file=${encodeURIComponent(mouPdfUrl)}`
        }
      }
    });
  } catch (error) {
    console.error("vendorPdfSend error:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

export const vendorMouLogin = async (req, res) => {
  const { email, password } = req.body;

  try {
    // 1. Check if user exists in DB
    const user = await VendorMou.findOne({ email });
    if (!user) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Email not registered. Please register to continue.",
      });
    }

    // 2. Check password match
    const isPasswordMatch = await bcrypt.compare(password, user.password);
    if (!isPasswordMatch) {
      return res.status(401).json({
        statusCode: 401,
        status: "error",
        message: "Invalid credentials - Incorrect password",
      });
    }

    // 3. Authenticate with Cognito
    const params = {
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: vendorClientId,
      AuthParameters: {
        USERNAME: email,
        PASSWORD: password,
        SECRET_HASH: generateSecretHash(email, vendorClientId, vendorClientSecret),
      },
    };

    const command = new InitiateAuthCommand(params);
    const response = await vendorCognitoIdentityServiceProvider.send(command);

    const decodedToken = jwt.decode(response.AuthenticationResult.AccessToken);
    const userId = decodedToken?.sub;

    if (!userId) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "User ID not found in token",
      });
    }

    // 4. Store Cognito sub if not already saved
    if (!user.cognito_sub) {
      user.cognito_sub = userId;
      await user.save();
    }

    // 5. Clear old sessions
    await ActiveSessions.deleteMany({ userId });

    // 6. Save new session
    const sessionId = uuidv4();
    const tokenExpiry = response.AuthenticationResult.ExpiresIn;

    const newSession = new ActiveSessions({
      userId,
      sessionId,
      accessToken: response.AuthenticationResult.AccessToken,
      refreshToken: response.AuthenticationResult.RefreshToken,
      tokenExpiry,
      lastActivity: new Date(),
      createdAt: new Date(),
    });

    await newSession.save();

    // 7. Set secure cookies
    res.cookie("auth_token", response.AuthenticationResult.AccessToken, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      maxAge: 12 * 60 * 60 * 1000, // 12 hours
      path: "/",
    });

    res.cookie("refreshToken", response.AuthenticationResult.RefreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      maxAge: 12 * 60 * 60 * 1000,
      path: "/",
    });

    // 8. Success response
    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Login successful!",
      tokens: {
        idToken: response.AuthenticationResult.IdToken,
        accessToken: response.AuthenticationResult.AccessToken,
        refreshToken: response.AuthenticationResult.RefreshToken,
        expiresIn: response.AuthenticationResult.ExpiresIn,
      },
      userDetails: {
        vendor_id: user._id,
        vendor_name: user.signingAuthority_Name,
        shop_time: user.shop_time,
        profile_image: user.profile_image,
        academy_name: user.academy_name,
        email: user.email,
        mobile_number: user.mobile_number,
        is_password_reset: user.is_password_reset,
        role: "Vendor",
        address: user.address
      },
    });

  } catch (error) {
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "An unexpected error occurred",
      error: error.message,
    });
  }
};

export const listvendors = async (req, res) => {
  try {
    let { page = 1, limit = 10, search = "" } = req.body;

    page = Math.max(1, parseInt(page));
    limit = Math.max(1, parseInt(limit));
    const skip = (page - 1) * limit;

    // 🔍 Search query setup
    let query = {};
    if (search && search.trim() !== "") {
      const regex = new RegExp(search.trim(), "i"); // case-insensitive search
      query = {
        $or: [
          { academy_name: regex },
          { signingAuthority_Name: regex },
          { mobile_number: regex },
          { email: regex },
          { address: regex },
        ],
      };
    }

    // 🔢 Total record count
    const totalRecords = await VendorMou.countDocuments(query);

    // 📄 Paginated + Filtered records
    const vendorMouList = await VendorMou.find(query)
      .select(
        "date academy_name signingAuthority_Name mobile_number email user_id address vendor_status pdf_link"
      )
      .populate({
        path: "user_id",
        select: "superadminname",
      })
      .skip(skip)
      .limit(limit)
      .sort({ _id: -1 });

    // 🧾 Format response data
    const formattedList = vendorMouList.map((mou) => ({
      date:
        mou.date && !isNaN(new Date(mou.date).getTime())
          ? new Date(mou.date).toISOString().split("T")[0]
          : "",
      academy_name: mou.academy_name || "",
      signingAuthority_Name: mou.signingAuthority_Name || "",
      mobile_number: mou.mobile_number || "",
      email: mou.email || "",
      address: mou.address || "",
      pdf: mou.pdf_link || "",
      user_id: mou.user_id?._id || null,
      superadmin_name: mou.user_id?.superadminname || "",
      vendor_status: mou.vendor_status ?? null,
    }));

    // 🧮 Pagination Info
    const pagination = {
      totalRecords,
      currentPage: page,
      totalPages: Math.ceil(totalRecords / limit),
      recordsPerPage: limit,
      hasNextPage: page * limit < totalRecords,
      hasPreviousPage: page > 1,
    };

    // ✅ Send Response
    return res.status(201).json({
      statusCode: 201,
      status: true,
      message: "Vendor MOU list fetched successfully",
      data: formattedList,
      pagination,
      ...(search && { searchQuery: search }),
    });
  } catch (error) {
    console.error("Error in listvendors:", error);
    return res.status(500).json({
      statusCode: 500,
      status: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};


export const getVendorById = async (req, res) => {
  try {
    const { id } = req.body;

    if (!id) {
      return res.status(400).json({
        statusCode: 400,
        message: "Vendor ID is required",
      });
    }

    const vendor = await VendorMou.findById(id)
      .select("date academy_name signingAuthority_Name mobile_number email user_id address designation organization refered_by_name refered_by_academyname");

    if (!vendor) {
      return res.status(404).json({
        statusCode: 404,
        message: "Vendor not found",
      });
    }

    let datePart = "", monthPart = "", yearPart = "";
    if (vendor.date) {
      const dateObj = new Date(vendor.date);
      datePart = dateObj.getDate().toString().padStart(2, '0'); // 01–31
      monthPart = (dateObj.getMonth() + 1).toString().padStart(2, '0'); // 01–12
      yearPart = dateObj.getFullYear().toString(); // 4-digit year
    }


    const formattedVendor = {
      date: datePart,
      month: monthPart,
      year: yearPart,
      academy_name: vendor.academy_name,
      signingAuthority_Name: vendor.signingAuthority_Name,
      designation: vendor.designation,
      organization: vendor.organization,
      mobile_number: vendor.mobile_number,
      email: vendor.email,
      address: vendor.address,
      refered_by_name: vendor.refered_by_name,
      refered_by_academyname: vendor.refered_by_academyname,
      user_id: vendor.user_id?._id,
    };

    return res.status(200).json({
      statusCode: 201,
      message: "Vendor MoU fetched successfully",
      data: formattedVendor,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
      error: error.message,
    });
  }
};

const generateProfileImage = async (firstName) => {
  try {
    const canvas = createCanvas(200, 200);
    const ctx = canvas.getContext("2d");

    // Background color
    const colors = ['#4CAF50', '#2196F3', '#9C27B0', '#FF9800', '#E91E63'];
    ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw initials
    const initials = `${firstName?.[0]?.toUpperCase() || "U"}`;
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 80px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(initials, canvas.width / 2, canvas.height / 2);

    // Convert canvas to buffer
    const buffer = canvas.toBuffer("image/jpeg");

    // Unique filename
    const uniqueFilename = `${uuidv4()}.jpg`;

    // Upload to S3
    const uploadParams = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: `wellnessandsports/superadmin-vendorclub-profileimage/${uniqueFilename}`,
      Body: buffer,
      ContentType: "image/jpeg",
    };

    await s3.send(new PutObjectCommand(uploadParams));

    // Return the full image URL
    const profilePicUrl = `${process.env.WELLNESS_BASE_URL}/superadmin-vendorclub-profileimage/${uniqueFilename}`;
    return profilePicUrl;

  } catch (error) {
    console.error("Error generating profile image:", error);
    throw error;
  }
};



export const createBranch = async (req, res) => {
  try {
    const {
      vendor_id,
      branch_name,
      mobile_number,
      address,
      locality,
      city,
      state,
      pincode,
      open_time,
      close_time,
      available_days,
      latitude,
      longitude
    } = req.body || {};

    // Required fields check (excluding latitude & longitude)
    const requiredFields = {
      vendor_id,
      branch_name,
      mobile_number,
      address,
      locality,
      city,
      state,
      pincode,
      open_time,
      close_time,
      available_days,
    };

    for (const [field, value] of Object.entries(requiredFields)) {
      if (!value || value.toString().trim() === "") {
        return res.status(400).json({
          statusCode: 400,
          message: `${field} is required`,
        });
      }
    }

    // Parse available_days
    const parsedAvailableDays = Array.isArray(available_days)
      ? available_days
      : JSON.parse(available_days || "[]");

    if (!Array.isArray(parsedAvailableDays) || parsedAvailableDays.length === 0) {
      return res.status(400).json({
        statusCode: 400,
        message: "available_days must be a non-empty array",
      });
    }

    // 🔎 Fetch actual names from referenced models
    const cityDoc = await District.findById(city);
    const stateDoc = await StateModel.findById(state);
    const localityDoc = await localityModel.findById(locality);

    if (!cityDoc || !stateDoc || !localityDoc) {
      return res.status(400).json({
        statusCode: 400,
        message: "Invalid city, state, or locality ID",
      });
    }

    let lat = latitude;
    let lng = longitude;

    // If latitude or longitude is missing, call Geocoding API
    if (!lat || !lng) {
      const fullAddress = `${address}, ${localityDoc.locality_name}, ${cityDoc.name}, ${stateDoc.name}, ${pincode}`;
      console.log("Full Address for Geocoding:", fullAddress);

      const geoResponse = await axios.get("https://maps.googleapis.com/maps/api/geocode/json", {
        params: {
          address: fullAddress,
          key: process.env.GOOGLE_DISTANCE_API_KEY || "YOUR_API_KEY_HERE", 
        },
      });

      if (!geoResponse.data.results.length) {
        return res.status(400).json({
          statusCode: 400,
          message: "Could not fetch coordinates for the given address",
        });
      }

      const location = geoResponse.data.results[0].geometry.location;
      lat = location.lat;
      lng = location.lng;
    }

    // ✅ Save branch with coordinates
    const newBranch = await branchModel.create({
      vendor_id,
      branch_name: branch_name.trim(),
      mobile_number: mobile_number.trim(),
      address: address.trim(),
      locality,
      city,
      state,
      pincode: pincode.toString().trim(),
      latitude: parseFloat(lat),
      longitude: parseFloat(lng),
      is_coordinates_available: !!(lat && lng),
      open_time,
      close_time,
      available_days: parsedAvailableDays,
    });

    return res.status(201).json({
      statusCode: 201,
      message: "Branch created successfully",
    });

  } catch (error) {
    console.error("Branch creation error:", error.message);
    return res.status(501).json({
      statusCode: 501,
      message: "Server error",
      error: error.message,
    });
  }
};


export const listBranches = async (req, res) => {
  try {
    let { page, limit, vendor_id, search } = req.body;

    page = parseInt(page) || 1;
    limit = parseInt(limit) || 10;

    const filter = { status: { $in: [1, 2] } };

    // ✅ Vendor filter
    if (vendor_id) {
      if (mongoose.Types.ObjectId.isValid(vendor_id)) {
        filter.vendor_id = new mongoose.Types.ObjectId(vendor_id);
      } else {
        return res.status(200).json({
          statusCode: 201,
          message: "No Data Found For this vendor_id",
          currentPage: page,
          totalPages: 0,
          totalRecords: 0,
          data: [],
        });
      }
    }

    // ✅ Search filter
    if (search) {
      filter.$or = [
        { branch_name: { $regex: search, $options: "i" } },
        { mobile_number: { $regex: search, $options: "i" } },
      ];
    }

    const totalBranches = await branchModel.countDocuments(filter);

    // ✅ Aggregation pipeline
    const branches = await branchModel.aggregate([
      { $match: filter },

      // ✅ Join vendorclubs (academy)
      {
        $lookup: {
          from: "vendorclubs",
          localField: "_id",
          foreignField: "branch_id",
          as: "club",
        },
      },
      { $unwind: { path: "$club", preserveNullAndEmptyArrays: true } },

      // ✅ Lookup only FUTURE or CURRENT ACTIVE bookings (handles string booking_date)
      {
        $lookup: {
          from: "game_bookings",
          let: { academyId: "$club._id" },
          pipeline: [
            {
              // Convert string booking_date to proper Date object
              $addFields: {
                booking_date_converted: {
                  $toDate: {
                    $concat: ["$booking_date", "T00:00:00.000Z"],
                  },
                },
                slot_end_time_converted: {
                  $cond: [
                    { $eq: [{ $type: "$slot_end_time" }, "string"] },
                    { $toDate: "$slot_end_time" },
                    "$slot_end_time",
                  ],
                },
              },
            },
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$academy_id", "$$academyId"] },
                    { $eq: ["$booking_status", 1] },
                    {
                      $or: [
                        // Future booking dates
                        { $gt: ["$booking_date_converted", new Date()] },
                        // Today's bookings but still ongoing (future time)
                        {
                          $and: [
                            {
                              $eq: [
                                {
                                  $dateToString: {
                                    format: "%Y-%m-%d",
                                    date: "$booking_date_converted",
                                  },
                                },
                                {
                                  $dateToString: {
                                    format: "%Y-%m-%d",
                                    date: new Date(),
                                  },
                                },
                              ],
                            },
                            { $gt: ["$slot_end_time_converted", new Date()] },
                          ],
                        },
                      ],
                    },
                  ],
                },
              },
            },
            { $project: { booking_status: 1 } },
          ],
          as: "upcoming_bookings",
        },
      },

      // ✅ booking_status => 1 if future/ongoing bookings exist
      {
        $addFields: {
          booking_status: {
            $cond: [{ $gt: [{ $size: "$upcoming_bookings" }, 0] }, 1, 0],
          },
        },
      },

      // ✅ Lookup Locality
      {
        $lookup: {
          from: "localities",
          localField: "locality",
          foreignField: "_id",
          as: "locality",
        },
      },
      { $unwind: { path: "$locality", preserveNullAndEmptyArrays: true } },

      // ✅ Lookup City
      {
        $lookup: {
          from: "Districts",
          localField: "city",
          foreignField: "_id",
          as: "city",
        },
      },
      { $unwind: { path: "$city", preserveNullAndEmptyArrays: true } },

      // ✅ Lookup State
      {
        $lookup: {
          from: "states",
          localField: "state",
          foreignField: "_id",
          as: "state",
        },
      },
      { $unwind: { path: "$state", preserveNullAndEmptyArrays: true } },

      // ✅ Pagination and sorting
      { $sort: { createdAt: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },

      // ✅ Cleanup
      {
        $project: {
          __v: 0,
          upcoming_bookings: 0,
          club: 0,
        },
      },
    ]);

    // ✅ Format final response
    const formatted = branches.map((branch) => ({
      _id: branch._id,
      vendor_id: branch.vendor_id,
      branch_name: branch.branch_name,
      available_days: branch.available_days,
      mobile_number: branch.mobile_number,
      address: branch.address,
      pincode: branch.pincode,
      latitude: branch.latitude,
      longitude: branch.longitude,
      current_location: branch.is_coordinates_available || false,
      closure_type: branch.closure_type,
      closure_start_date: branch.closure_start_date,
      closure_end_date: branch.closure_end_date,
      open_time: branch.open_time,
      close_time: branch.close_time,
      status: branch.status,
      createdAt: branch.createdAt,
      updatedAt: branch.updatedAt,

      locality_id: branch.locality?._id || null,
      locality_name: branch.locality?.locality_name || null,
      city_id: branch.city?._id || null,
      city_name: branch.city?.name || null,
      state_id: branch.state?._id || null,
      state_name: branch.state?.name || null,

      booking_status: branch.booking_status ?? null,
    }));

    // ✅ Send response
    return res.status(200).json({
      statusCode: 201,
      message: "Branch list fetched successfully",
      currentPage: page,
      totalPages: Math.ceil(totalBranches / limit),
      totalRecords: totalBranches,
      data: formatted,
    });
  } catch (error) {
    console.error("Branch listing error:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Server error",
      error: error.message,
    });
  }
};

// export const listBranches = async (req, res) => {
//   try {
//     let { page, limit, vendor_id, search } = req.body;

//     page = parseInt(page) || 1;
//     limit = parseInt(limit) || 10;

//     const filter = { status: { $in: [1, 2] } };

//     // ✅ Vendor filter
//     if (vendor_id) {
//       if (mongoose.Types.ObjectId.isValid(vendor_id)) {
//         filter.vendor_id = new mongoose.Types.ObjectId(vendor_id);
//       } else {
//         return res.status(200).json({
//           statusCode: 201,
//           message: "No Data Found For this vendor_id",
//           currentPage: page,
//           totalPages: 0,
//           totalRecords: 0,
//           data: [],
//         });
//       }
//     }

//     // ✅ Search
//     if (search) {
//       filter.$or = [
//         { branch_name: { $regex: search, $options: "i" } },
//         { mobile_number: { $regex: search, $options: "i" } },
//       ];
//     }

//     const totalBranches = await branchModel.countDocuments(filter);

//     // ✅ Aggregation pipeline
//     const branches = await branchModel.aggregate([
//       { $match: filter },

//       // ✅ Join vendorclubs (academy)
//       {
//         $lookup: {
//           from: "vendorclubs",
//           localField: "_id",
//           foreignField: "branch_id",
//           as: "club",
//         },
//       },
//       { $unwind: { path: "$club", preserveNullAndEmptyArrays: true } },

//       // ✅ Lookup all bookings for that academy_id
//       {
//         $lookup: {
//           from: "game_bookings",
//           let: { academyId: "$club._id" },
//           pipeline: [
//             { $match: { $expr: { $eq: ["$academy_id", "$$academyId"] } } },
//             { $project: { booking_status: 1 } },
//           ],
//           as: "all_bookings",
//         },
//       },

//       // ✅ Compute booking_status logic
//       {
//         $addFields: {
//           booking_status: {
//             $cond: [
//               {
//                 $gt: [
//                   {
//                     $size: {
//                       $filter: {
//                         input: "$all_bookings",
//                         as: "b",
//                         cond: { $eq: ["$$b.booking_status", 1] }, // if any 1 exists
//                       },
//                     },
//                   },
//                   0,
//                 ],
//               },
//               1, // show 1 if any booking_status = 1
//               {
//                 // else find majority (most frequent)
//                 $let: {
//                   vars: {
//                     counts: {
//                       $map: {
//                         input: { $setUnion: ["$all_bookings.booking_status", []] },
//                         as: "statusVal",
//                         in: {
//                           status: "$$statusVal",
//                           count: {
//                             $size: {
//                               $filter: {
//                                 input: "$all_bookings",
//                                 as: "x",
//                                 cond: { $eq: ["$$x.booking_status", "$$statusVal"] },
//                               },
//                             },
//                           },
//                         },
//                       },
//                     },
//                   },
//                   in: {
//                     $cond: [
//                       { $gt: [{ $size: "$$counts" }, 0] },
//                       {
//                         $arrayElemAt: [
//                           {
//                             $map: {
//                               input: {
//                                 $slice: [
//                                   {
//                                     $sortArray: {
//                                       input: "$$counts",
//                                       sortBy: { count: -1 },
//                                     },
//                                   },
//                                   1,
//                                 ],
//                               },
//                               as: "m",
//                               in: "$$m.status",
//                             },
//                           },
//                           0,
//                         ],
//                       },
//                       null,
//                     ],
//                   },
//                 },
//               },
//             ],
//           },
//         },
//       },

//       // ✅ Lookup Locality
//       {
//         $lookup: {
//           from: "localities",
//           localField: "locality",
//           foreignField: "_id",
//           as: "locality",
//         },
//       },
//       { $unwind: { path: "$locality", preserveNullAndEmptyArrays: true } },

//       // ✅ Lookup City
//       {
//         $lookup: {
//           from: "Districts", // lowercase collection name
//           localField: "city",
//           foreignField: "_id",
//           as: "city",
//         },
//       },
//       { $unwind: { path: "$city", preserveNullAndEmptyArrays: true } },

//       // ✅ Lookup State
//       {
//         $lookup: {
//           from: "states",
//           localField: "state",
//           foreignField: "_id",
//           as: "state",
//         },
//       },
//       { $unwind: { path: "$state", preserveNullAndEmptyArrays: true } },

//       // ✅ Pagination and sorting
//       { $sort: { createdAt: -1 } },
//       { $skip: (page - 1) * limit },
//       { $limit: limit },

//       // ✅ Cleanup
//       {
//         $project: {
//           __v: 0,
//           all_bookings: 0,
//           club: 0,
//         },
//       },
//     ]);

//     // ✅ Format final response
//     const formatted = branches.map((branch) => ({
//       _id: branch._id,
//       vendor_id: branch.vendor_id,
//       branch_name: branch.branch_name,
//       available_days: branch.available_days,
//       mobile_number: branch.mobile_number,
//       address: branch.address,
//       pincode: branch.pincode,
//       latitude: branch.latitude,
//       longitude: branch.longitude,
//       current_location: branch.is_coordinates_available || false,
//       closure_type: branch.closure_type,
//       closure_start_date: branch.closure_start_date,
//       closure_end_date: branch.closure_end_date,
//       open_time: branch.open_time,
//       close_time: branch.close_time,
//       status: branch.status,
//       createdAt: branch.createdAt,
//       updatedAt: branch.updatedAt,

//       locality_id: branch.locality?._id || null,
//       locality_name: branch.locality?.locality_name || null,
//       city_id: branch.city?._id || null,
//       city_name: branch.city?.name || null,
//       state_id: branch.state?._id || null,
//       state_name: branch.state?.name || null,

//       booking_status: branch.booking_status ?? null,
//     }));

//     // ✅ Send response
//     return res.status(200).json({
//       statusCode: 201,
//       message: "Branch list fetched successfully",
//       currentPage: page,
//       totalPages: Math.ceil(totalBranches / limit),
//       totalRecords: totalBranches,
//       data: formatted,
//     });
//   } catch (error) {
//     console.error("Branch listing error:", error);
//     return res.status(500).json({
//       statusCode: 500,
//       message: "Server error",
//       error: error.message,
//     });
//   }
// };







// export const updateBranch = async (req, res) => {
//   try {
//     const { branch_id, ...updateData } = req.body;

//     if (!branch_id || !mongoose.Types.ObjectId.isValid(branch_id)) {
//       return res.status(400).json({
//         statusCode: 400,
//         message: "Valid branch_id is required",
//       });
//     }

//     // Remove undefined/null fields
//     Object.keys(updateData).forEach((key) => {
//       if (updateData[key] === undefined || updateData[key] === null) {
//         delete updateData[key];
//       }
//     });

//     // Trim string fields
//     const fieldsToTrim = [
//       "branch_name",
//       "mobile_number",
//       "address",
//       "pincode",
//       "open_time",
//       "close_time",
//       "locality",
//       "city",
//       "state",
//     ];
//     fieldsToTrim.forEach((field) => {
//       if (updateData[field]) updateData[field] = updateData[field].toString().trim();
//     });

//     const branch = await branchModel.findById(branch_id);
//     if (!branch) {
//       return res.status(404).json({
//         statusCode: 404,
//         message: "Branch not found",
//       });
//     }

//     const now = new Date();
//     const academies = await clubModel.find({ branch_id }).select("_id");
//     const academyIds = academies.map(a => a._id);

//     // Helper function to parse date strings consistently
//     const parseDate = (dateString) => {
//       const [day, month, year] = dateString.split("-");
//       return new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
//     };

//     // Fetch future bookings
//     const futureBookingsRaw = await Booking.find({
//       academy_id: { $in: academyIds },
//       booking_status: { $in: [0, 1] }
//     });

//     const futureBookings = futureBookingsRaw.filter(b => {
//       const bookingDate = parseDate(b.booking_date);
//       return bookingDate >= now;
//     });

//     // Fetch future slots
//     const futureSlotsRaw = await Slot.find({
//       branch_id: branch_id,
//       slot_status: { $in: ["1", "2"] },
//     });
    


//     const futureSlots = futureSlotsRaw.filter(s => {
//       const slotDate = parseDate(s.date);
//       return slotDate >= now;
//     });

//     console.log("Future Slots After Date Filter:", futureSlots.length);

//     // Helper function to parse time
//     const parseTime = (timeStr) => {
//       const [time, meridiem] = timeStr.split(" ");
//       let [hours, minutes] = time.split(":").map(Number);
//       if (meridiem === "PM" && hours !== 12) hours += 12;
//       if (meridiem === "AM" && hours === 12) hours = 0;
//       return hours * 60 + minutes;
//     };

//     // Day mapping
//     const dayMap = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

//     // Determine validation level
//     const hasBookings = futureBookings.length > 0;
//     const hasSlots = futureSlots.length > 0;
//     console.log("hh", hasSlots)
//     console.log(`Validation context: hasBookings=${hasBookings}, hasSlots=${hasSlots}`);

//     // STRICT VALIDATION: When bookings exist
//     if (hasBookings) {
//       console.log("Applying STRICT validation (bookings exist)");

//       // Restrict location field updates
//       const restrictedLocationFields = ["address", "city", "pincode", "locality", "state"];
//       const triedRestrictedUpdate = restrictedLocationFields.some(
//         field => updateData[field] && updateData[field] != branch[field].toString()
//       );
//       if (triedRestrictedUpdate) {
//         return res.status(400).json({
//           statusCode: 400,
//           message: "Cannot update address, city, pincode, locality or state when bookings exist.",
//         });
//       }

//       // Check available_days conflicts with bookings
//       if (updateData.available_days) {
//         const newDays = new Set(updateData.available_days);

//         const bookingDays = futureBookings.map(b => {
//           const bookingDate = parseDate(b.booking_date);
//           return dayMap[bookingDate.getDay()];
//         });

//         console.log("Booking days:", bookingDays);
//         console.log("New available days:", Array.from(newDays));

//         const removingBookingDay = bookingDays.some(day => !newDays.has(day));
//         if (removingBookingDay) {
//           return res.status(400).json({
//             statusCode: 400,
//             message: "Cannot remove days that already have bookings.",
//           });
//         }
//       }

//       // Check timing conflicts with bookings
//      // BOOKING TIMING VALIDATION (for strict validation section)
// // Check timing conflicts with bookings
// if (updateData.open_time || updateData.close_time) {
//   const newOpen = updateData.open_time || branch.open_time;
//   const newClose = updateData.close_time || branch.close_time;

//   console.log(`Checking timing conflicts: ${newOpen} - ${newClose}`);

//   const invalidBooking = futureBookings.find(b => {
//     // Handle both slot_time format and start_time/end_time format
//     let startStr, endStr;
    
//     if (b.slot_time) {
//       const slotTimeParts = b.slot_time.split(" - ");
//       if (slotTimeParts.length !== 2) {
//         console.warn(`Booking ${b._id} has malformed slot_time:`, b.slot_time);
//         return false;
//       }
//       [startStr, endStr] = slotTimeParts;
//     } else if (b.start_time && b.end_time) {
//       startStr = b.start_time;
//       endStr = b.end_time;
//     } else {
//       console.warn(`Booking ${b._id} has no valid time fields`);
//       return false;
//     }

//     const bookingStart = parseTime(startStr);
//     const bookingEnd = parseTime(endStr);
//     const branchOpen = parseTime(newOpen);
//     const branchClose = parseTime(newClose);
    
//     return bookingStart < branchOpen || bookingEnd > branchClose;
//   });

//   if (invalidBooking) {
//     return res.status(400).json({
//       statusCode: 400,
//       message: "Cannot update timings as they conflict with existing bookings.",
//     });
//   }
// }

// // SLOT TIMING VALIDATION (for moderate validation section)
// // Check timing conflicts with slots
// if (updateData.open_time || updateData.close_time) {
//   const newOpen = updateData.open_time || branch.open_time;
//   const newClose = updateData.close_time || branch.close_time;

//   console.log(`Checking slot timing conflicts: ${newOpen} - ${newClose}`);

//   const invalidSlot = futureSlots.find(s => {
//     // Handle both slot_time format and start_time/end_time format
//     let startStr, endStr;
    
//     if (s.slot_time) {
//       const slotTimeParts = s.slot_time.split(" - ");
//       if (slotTimeParts.length !== 2) {
//         console.warn(`Slot ${s._id} has malformed slot_time:`, s.slot_time);
//         return false;
//       }
//       [startStr, endStr] = slotTimeParts;
//     } else if (s.start_time && s.end_time) {
//       // Use start_time and end_time fields
//       startStr = s.start_time;
//       endStr = s.end_time;
//     } else {
//       console.warn(`Slot ${s._id} has no valid time fields`);
//       return false;
//     }

//     const slotStart = parseTime(startStr);
//     const slotEnd = parseTime(endStr);
//     const branchOpen = parseTime(newOpen);
//     const branchClose = parseTime(newClose);
    
//     console.log(`Slot: ${startStr}-${endStr} (${slotStart}-${slotEnd}) vs Branch: ${newOpen}-${newClose} (${branchOpen}-${branchClose})`);
    
//     return slotStart < branchOpen || slotEnd > branchClose;
//   });

//   if (invalidSlot) {
//     console.log("Found invalid slot:", invalidSlot);
//     return res.status(400).json({
//       statusCode: 400,
//       message: "Cannot update timings as they conflict with existing slots.",
//     });
//   }
// }
//     } 
//     // MODERATE VALIDATION: When only slots exist (no bookings)
//     if (hasSlots) {
//       console.log("Applying MODERATE validation (slots exist, no bookings)");

//       // Check available_days conflicts with slots
//       if (updateData.available_days) {
//         const newDays = new Set(updateData.available_days);

//         const slotDays = futureSlots.map(s => {
//           const slotDate = parseDate(s.date);
//           return dayMap[slotDate.getDay()];
//         });

//         console.log("Slot days:", slotDays);
//         console.log("New available days:", Array.from(newDays));

//         const removingSlotDay = slotDays.some(day => !newDays.has(day));
//         console.log("Removing slot day:", removingSlotDay);

//         if (removingSlotDay) {
//           return res.status(400).json({
//             statusCode: 400,
//             message: "Cannot remove days that already have slots.",
//           });
//         }
//       }

//       // Check timing conflicts with slots
//       if (updateData.open_time || updateData.close_time) {
//         const newOpen = updateData.open_time || branch.open_time;
//         const newClose = updateData.close_time || branch.close_time;

//         console.log(`Checking slot timing conflicts: ${newOpen} - ${newClose}`);

//         const invalidSlot = futureSlots.find(s => {
//   // Handle both slot_time format and start_time/end_time format
//   let startStr, endStr;
  
//   if (s.slot_time) {
//     const slotTimeParts = s.slot_time.split(" - ");
//     if (slotTimeParts.length !== 2) {
//       console.warn(`Slot ${s._id} has malformed slot_time:`, s.slot_time);
//       return false;
//     }
//     [startStr, endStr] = slotTimeParts;
//   } else if (s.start_time && s.end_time) {
//     // Use start_time and end_time fields (your actual database structure)
//     startStr = s.start_time;
//     endStr = s.end_time;
//   } else {
//     console.warn(`Slot ${s._id} has no valid time fields`);
//     return false;
//   }

//   const slotStart = parseTime(startStr);
//   const slotEnd = parseTime(endStr);
//   const branchOpen = parseTime(newOpen);
//   const branchClose = parseTime(newClose);
  
//   console.log(`Slot: ${startStr}-${endStr} (${slotStart}-${slotEnd}) vs Branch: ${newOpen}-${newClose} (${branchOpen}-${branchClose})`);
  
//   return slotStart < branchOpen || slotEnd > branchClose;
// });

//         if (invalidSlot) {
//           console.log("Found invalid slot:", invalidSlot);
//           return res.status(400).json({
//             statusCode: 400,
//             message: "Cannot update timings as they conflict with existing slots.",
//           });
//         }
//       }
//     } else {
//       console.log("No validation constraints (no bookings or slots)");
//     }

//     // Update geolocation if required
//     const locationFields = ["locality", "city", "address", "pincode", "state"];
//     const needsGeoUpdate =
//       (!updateData.latitude || !updateData.longitude) &&
//       locationFields.some(f => updateData[f] && updateData[f] !== branch[f]);

//     if (needsGeoUpdate) {
//       const cityDoc = updateData.city ? await District.findById(updateData.city) : await District.findById(branch.city);
//       const stateDoc = updateData.state ? await StateModel.findById(updateData.state) : await StateModel.findById(branch.state);
//       const localityDoc = updateData.locality ? await localityModel.findById(updateData.locality) : await localityModel.findById(branch.locality);

//       const fullAddress = `${updateData.address || branch.address}, ${localityDoc.locality_name}, ${cityDoc.name}, ${stateDoc.name}, ${updateData.pincode || branch.pincode}`;

//       const geoResponse = await axios.get("https://maps.googleapis.com/maps/api/geocode/json", {
//         params: { address: fullAddress, key: process.env.GOOGLE_DISTANCE_API_KEY || "YOUR_KEY_HERE" },
//       });

//       if (!geoResponse.data.results.length) {
//         return res.status(400).json({
//           statusCode: 400,
//           message: "Could not fetch coordinates for the given address",
//         });
//       }

//       const { lat, lng } = geoResponse.data.results[0].geometry.location;
//       updateData.latitude = lat;
//       updateData.longitude = lng;
//     }

//     // Update branch
//     const updatedBranch = await branchModel.findByIdAndUpdate(
//       branch_id,
//       { $set: updateData },
//       { new: true, runValidators: true }
//     );

//     return res.status(201).json({
//       statusCode: 201,
//       message: "Branch updated successfully",
//       data: updatedBranch,
//     });

//   } catch (error) {
//     console.error("Error in updateBranch:", error);
//     return res.status(500).json({
//       statusCode: 500,
//       message: "Server error",
//       error: error.message,
//     });
//   }
// };


export const updateBranch = async (req, res) => {
  try {
    const { branch_id, ...updateData } = req.body;

    if (!branch_id || !mongoose.Types.ObjectId.isValid(branch_id)) {
      return res.status(400).json({
        statusCode: 400,
        message: "Valid branch_id is required",
      });
    }

    // Remove undefined/null fields
    Object.keys(updateData).forEach((key) => {
      if (updateData[key] === undefined || updateData[key] === null) {
        delete updateData[key];
      }
    });

    // Trim string fields
    const stringFields = [
      "branch_name",
      "mobile_number",
      "address",
      "pincode",
      "open_time",
      "close_time",
    ];
    stringFields.forEach(field => {
      if (updateData[field]) updateData[field] = updateData[field].toString().trim();
    });

    const branch = await branchModel.findById(branch_id);
    if (!branch) {
      return res.status(404).json({
        statusCode: 404,
        message: "Branch not found",
      });
    }

    const now = new Date();

    // 🟢 Update location/geocode if address/city/locality/state/pincode changed
    const locationFields = ["address", "city", "locality", "state", "pincode"];
    const geoNeedsUpdate = locationFields.some(f => updateData[f] && updateData[f] != branch[f]);

    if (geoNeedsUpdate || updateData.latitude === undefined || updateData.longitude === undefined) {
      const cityDoc = updateData.city ? await District.findById(updateData.city) : await District.findById(branch.city);
      const stateDoc = updateData.state ? await StateModel.findById(updateData.state) : await StateModel.findById(branch.state);
      const localityDoc = updateData.locality ? await localityModel.findById(updateData.locality) : await localityModel.findById(branch.locality);

      const fullAddress = `${updateData.address || branch.address}, ${localityDoc.locality_name}, ${cityDoc.name}, ${stateDoc.name}, ${updateData.pincode || branch.pincode}`;

      const geoResponse = await axios.get("https://maps.googleapis.com/maps/api/geocode/json", {
        params: { address: fullAddress, key: process.env.GOOGLE_DISTANCE_API_KEY || "YOUR_KEY_HERE" },
      });

      if (!geoResponse.data.results.length) {
        return res.status(400).json({
          statusCode: 400,
          message: "Could not fetch coordinates for the given address",
        });
      }

      const { lat, lng } = geoResponse.data.results[0].geometry.location;
      updateData.latitude = lat;
      updateData.longitude = lng;
      updateData.is_coordinates_available = true;
    }

    // 🟢 AVAILABLE DAYS
    if (updateData.available_days && !Array.isArray(updateData.available_days)) {
      try {
        updateData.available_days = JSON.parse(updateData.available_days);
      } catch (err) {
        return res.status(400).json({
          statusCode: 400,
          message: "available_days must be an array or JSON string",
        });
      }
    }

    // 🔹 FINAL UPDATE
    const updatedBranch = await branchModel.findByIdAndUpdate(
      branch_id,
      { $set: updateData },
      { new: true, runValidators: true }
    );

    return res.status(201).json({
      statusCode: 201,
      message: "Branch updated successfully",
      data: updatedBranch,
    });

  } catch (error) {
    console.error("Error in updateBranch:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Server error",
      error: error.message,
    });
  }
};







export const deactivateBranch = async (req, res) => {
  try {
    const { branch_id } = req.body;

    // Validate branch_id
    if (!branch_id || !mongoose.Types.ObjectId.isValid(branch_id)) {
      return res.status(400).json({
        statusCode: 400,
        message: "Valid branch_id is required",
      });
    }

    // Update status to 2
    const updatedBranch = await branchModel.findByIdAndUpdate(
      branch_id,
      { $set: { status: 3 } },
      { new: true }
    );

    if (!updatedBranch) {
      return res.status(404).json({
        statusCode: 404,
        message: "Branch not found",
      });
    }

    return res.status(200).json({
      statusCode: 201,
      message: "Branch deactivated successfully"
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: "Server error",
      error: error.message,
    });
  }
};

// POST /branch/inactivate
export const updateBranchStatus = async (req, res) => {
  try {
    const { branch_id, status } = req.body;

    if (!branch_id) {
      return res.status(400).json({
        statusCode: 404,
        message: "branch_id is required",
      });
    }

    if (![1, 2].includes(Number(status))) {
      return res.status(400).json({
        statusCode: 404,
        message: "Valid status is required (1 or 2)",
      });
    }

    const updatedBranch = await branchModel.findByIdAndUpdate(
      branch_id,
      { $set: { status } },
      { new: true }
    );

    if (!updatedBranch) {
      return res.status(404).json({
        statusCode: 404,
        message: "Branch not found",
      });
    }

    res.status(200).json({
      statusCode: 201,
      message: `Status Updated`,
    });

  } catch (error) {
    console.error("Update branch status error:", error);
    res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
      error: error.message,
    });
  }
};


export const listBranchName = async (req, res) => {
  try {
    const { vendor_id } = req.body;

    const filter = { status: { $in: [1, 2] } };

    // Vendor filter
    if (vendor_id) {
      if (mongoose.Types.ObjectId.isValid(vendor_id)) {
        filter.vendor_id = vendor_id;
      } else {
        return res.status(200).json({
          statusCode: 201,
          message: "No Data Found For this vendor_id",
          data: [],
        });
      }
    }

    const branches = await branchModel
      .find(filter)
      .select("branch_name locality") // only branch_name + locality reference
      .populate({ path: "locality", select: "locality_name" }) // get locality_name
      .lean();

    // Format like: "branch_name (locality_name)"
    const formatted = branches.map(branch => {
      const localityName = branch.locality?.locality_name || "";
      return {
        _id: branch._id,
        name: `${branch.branch_name}${localityName ? ` (${localityName})` : ""}`
      };
    });

    return res.status(200).json({
      statusCode: 201,
      message: "Branch list fetched successfully",
      data: formatted,
    });

  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: "Server error",
      error: error.message,
    });
  }
};




export const generateVendorOtp = async (req, res) => {
  try {
    const { mobile_no } = req.body;

    if (!mobile_no) {
      return res.status(400).json({
        statusCode: 400,
        message: "mobile_no is required",
      });
    }

    // Check if already registered in VendorMou
    const existingVendor = await VendorMou.findOne({ mobile_no });
    if (existingVendor) {
      return res.status(404).json({
        statusCode: 404,
        message: "Vendor with this mobile number already exists",
      });
    }

    // Generate OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Expiry time (5 mins)
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    // SMS content
    const message = `	Your OTP is ${otp}. It is valid for 5 minutes. BRAcademy For help, visit skillorea.com or email support@skillorea.com.`
    const phoneNumber = `+91${mobile_no}`;

    // Send SMS
    await sendSMS(phoneNumber, message, process.env.TEMPLATE_ID);

    // Save/Update OTP in vendor_otp table
    await VendorOtp.findOneAndUpdate(
      { mobile_no },
      { otp, expiresAt },
      { upsert: true, new: true } // upsert = insert if not exist, else update
    );

    return res.status(201).json({
      statusCode: 201,
      message: "OTP generated successfully",
    });
  } catch (error) {
    console.error("Error generating OTP:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Server error while generating OTP",
    });
  }
};


export const verifyVendorOtp = async (req, res) => {
  try {
    const { mobile_no, otp } = req.body;

    if (!mobile_no || !otp) {
      return res.status(400).json({
        statusCode: 400,
        message: "mobile_no and otp are required",
      });
    }

    // Find OTP entry
    const otpRecord = await VendorOtp.findOne({ mobile_no }).sort({ createdAt: -1 });
    if (!otpRecord) {
      return res.status(404).json({
        statusCode: 404,
        message: "No OTP found for this mobile number",
      });
    }

    // Check if OTP expired
    if (otpRecord.expiresAt < new Date()) {
      return res.status(400).json({
        statusCode: 404,
        message: "OTP expired",
      });
    }

    // Check OTP match
    if (otpRecord.otp !== otp) {
      return res.status(400).json({
        statusCode: 404,
        message: "Invalid OTP",
      });
    }

    // Delete all other OTPs for same mobile (optional cleanup)
    await VendorOtp.deleteMany({ mobile_no, _id: { $ne: otpRecord._id } });

    return res.status(200).json({
      statusCode: 201,
      message: "OTP verified successfully"
    });

  } catch (error) {
    console.error("Error verifying OTP:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Server error while verifying OTP",
    });
  }
};









export const listvendorGraph = async (req, res) => {
  try {
    const currentDate = new Date();
    const sevenMonthsAgo = new Date();
    sevenMonthsAgo.setMonth(currentDate.getMonth() - 6);
    sevenMonthsAgo.setDate(1);
    sevenMonthsAgo.setHours(0, 0, 0, 0);

    // Aggregate pipeline to get MOU counts by month
    const mouCountsByMonth = await VendorMou.aggregate([
      {
        $match: {
          createdAt: { $gte: sevenMonthsAgo }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" }
          },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { "_id.year": 1, "_id.month": 1 }
      }
    ]);

    // Create array of last 7 months with counts
    const monthsData = [];
    const monthNames = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ];

    // Generate last 7 months including current month
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setMonth(currentDate.getMonth() - i);

      const year = date.getFullYear();
      const month = date.getMonth() + 1; // getMonth() returns 0-11, we need 1-12

      // Find count for this month from aggregation result
      const monthData = mouCountsByMonth.find(
        item => item._id.year === year && item._id.month === month
      );

      monthsData.push({
        month: `${monthNames[month - 1]} ${year}`,
        year: year,
        monthNumber: month,
        count: monthData ? monthData.count : 0
      });
    }

    res.status(200).json({
      statusCode: 200,
      message: "Vendor MOU graph data fetched successfully",
      data: monthsData,
      summary: {
        totalMousLast7Months: monthsData.reduce((sum, month) => sum + month.count, 0),
        highestMonth: monthsData.reduce((max, month) =>
          month.count > max.count ? month : max, monthsData[0]
        ),
        period: `${monthsData[0].month} - ${monthsData[monthsData.length - 1].month}`
      }
    });

  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
      error: error.message
    });
  }
};



export const getVendorClubsByBranch = async (req, res) => {
  try {
    const { branchId } = req.body;

    if (!ObjectId.isValid(branchId)) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: 'Invalid branch ID format'
      });
    }

    const vendorClubs = await clubModel.find({
      branch_id: new ObjectId(branchId),
      academic_status: "1"
    }).populate('subcategory_id'); // you can keep this if you also want subcategory details

    if (!vendorClubs || vendorClubs.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        message: 'No vendor clubs found for this branch',
        data: []
      });
    }

    res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Academies retrieved successfully',
      count: vendorClubs.length,
      data: vendorClubs
    });

  } catch (error) {
    console.error('Error fetching vendor clubs:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      message: 'Internal server error',
      error: error.message
    });
  }
};




export const transferSubcategoriesToBranch = async (req, res) => {
  try {
    const { vendorClubIds, targetBranchId } = req.body;

    // ✅ Validate input
    if (!vendorClubIds || !Array.isArray(vendorClubIds) || vendorClubIds.length === 0) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "Vendor club IDs are required and must be an array",
      });
    }

    if (!ObjectId.isValid(targetBranchId)) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "Invalid target branch ID format",
      });
    }

    const invalidClubIds = vendorClubIds.filter((id) => !ObjectId.isValid(id));
    if (invalidClubIds.length > 0) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "Invalid vendor club ID format",
        invalidIds: invalidClubIds,
      });
    }

    // ✅ Validate target branch
    const targetBranch = await branchModel.findById(targetBranchId);
    if (!targetBranch) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        message: "Target branch not found",
      });
    }

    // ✅ Get clubs to transfer
    const clubsToTransfer = await clubModel
      .find({
        _id: { $in: vendorClubIds.map((id) => new ObjectId(id)) },
        academic_status: "1",
      })
      .populate("branch_id", "branch_name");

    if (clubsToTransfer.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        message: "No matching vendor clubs found to update",
      });
    }

    const originalBranch = clubsToTransfer[0]?.branch_id;
    const originalBranchName = originalBranch?.branch_name || "the previous branch";

    // ✅ Check for active future bookings
    const now = moment();

    const today = moment();

    let activeBookings = await Booking.find({
      academy_id: { $in: vendorClubIds.map((id) => new ObjectId(id)) },
      booking_status: { $in: [0, 1] }
    }).lean();

    // Convert string booking_date → moment and filter properly
    activeBookings = activeBookings.filter(b =>
      moment(b.booking_date, "DD-MM-YYYY").isSameOrAfter(today, "day")
    );
    console.log("Active bookings found:", activeBookings.length);
    if (activeBookings.length > 0) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: `Cannot transfer vendor clubs. There are ${activeBookings.length} active future bookings. Please reschedule or cancel them first.`,
      });
    }

    // ✅ Safe to transfer: update academies
    const updateResult = await clubModel.updateMany(
      { _id: { $in: vendorClubIds.map((id) => new ObjectId(id)) }, academic_status: "1" },
      { $set: { branch_id: new ObjectId(targetBranchId), updatedAt: new Date() } }
    );

    res.status(201).json({
      success: true,
      statusCode: 201,
      message: `Successfully moved ${updateResult.modifiedCount} vendor clubs to ${targetBranch.branch_name}.`,
      movedCount: updateResult.modifiedCount,
      targetBranch: targetBranch.branch_name,
      transferDetails: {
        originalBranch: originalBranchName,
        targetBranch: targetBranch.branch_name,
        academiesTransferred: updateResult.modifiedCount,
      },
    });
  } catch (error) {
    console.error("Error moving vendor clubs:", error);
    res.status(500).json({
      success: false,
      statusCode: 501,
      message: "Internal server error",
      error: error.message,
    });
  }
};



export const getVendorCounts = async (req, res) => {
  try {
    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const startOfYear = new Date(today.getFullYear(), 0, 1);

    // Total vendors
    const totalVendors = await VendorMou.countDocuments();

    // Today count
    const todayCount = await VendorMou.countDocuments({
      createdAt: { $gte: startOfToday }
    });

    // This month count
    const monthCount = await VendorMou.countDocuments({
      createdAt: { $gte: startOfMonth }
    });

    // This year count
    const yearCount = await VendorMou.countDocuments({
      createdAt: { $gte: startOfYear }
    });

    return res.status(200).json({
      statusCode: 201,
      message: "Vendor stats fetched successfully",
      data: {
        totalVendors,
        todayCount,
        monthCount,
        yearCount
      }
    });
  } catch (error) {
    console.error("Error fetching vendor stats:", error);
    res.status(500).json({
      statusCode: 500,
      message: "Something went wrong",
    });
  }
};
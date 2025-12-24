import nodemailer from "nodemailer";
import AWS from "aws-sdk";
import { SendEmailCommand, SESClient } from "@aws-sdk/client-ses";

AWS.config.update({ region: process.env.AWS_REGION});
const ses = new AWS.SES({ apiVersion: "2010-12-01" });

const sesClient = new SESClient({
  region: "ap-south-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID, 
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});



export const sendEmail = async (options) => {
  try {
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587, 
      secure: false, 
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
      connectionTimeout: 10000, 
      greetingTimeout: 10000,
      tls: {
        rejectUnauthorized: false, 
      },
    });

    const mailOptions = {
      from: '"Skillorea Team" <info@Skillorea.com>',
      to: options.to,
      subject: options.subject,
      text: options.text || "This is the plain text version of the email.",
      html: options.html,
      replyTo: "support@Skillorea.com",
      headers: {
        "X-Priority": "3",
        "X-Mailer": "Skillorea Mailer",
      },
    };

    await transporter.sendMail(mailOptions);
  } catch (error) {
    throw new Error(`Failed to send email: ${error.message}`);
  }
};





export const sendEmailSES = async (options) => {
  try {
    const params = {
      Source: "info@Skillorea.com", // must be verified in SES
      Destination: {
        ToAddresses: [options.to],
      },
      Message: {
        Subject: {
          Data: options.subject,
          Charset: "UTF-8",
        },
        Body: {
          Text: {
            Data: options.text || "This is the plain text version of the email.",
            Charset: "UTF-8",
          },
          Html: {
            Data: options.html,
            Charset: "UTF-8",
          },
        },
      },
      ReplyToAddresses: ["support@Skillorea.com"], // must also be verified
    };

    const result = await ses.sendEmail(params).promise();
    console.log("✅ Email sent via SES:", result.MessageId);
    return result;
  } catch (error) {
    console.error("❌ Failed to send email via SES:", error);
    throw new Error(`Failed to send email via SES: ${error.message}`);
  }
};


// import nodemailer from "nodemailer";

// export const sendEmail = async (options) => {
//   try {
//     const transporter = nodemailer.createTransport({
//       service: "Gmail",
//       auth: {
//         user: process.env.EMAIL_USER,
//         pass: process.env.EMAIL_PASS,
//       },
//     });

//     const mailOptions = {
//       from: '"Skillorea Team" <info@Skillorea.com>', 
//       to: options.to,
//       subject: options.subject,
//       text: options.text || "This is the plain text version of the email.",
//       html: options.html,
//       replyTo: "support@Skillorea.com", 
//        headers: {
//       'X-Priority': '3',
//       'X-Mailer': 'Skillorea Mailer'
//     }
//     };

//     await transporter.sendMail(mailOptions);
//   } catch (error) {
//     console.error("Error sending email:", error);  // Log detailed error message
//     throw new Error(`Failed to send email: ${error.message}`);
//   }
// };





export const sendCustomEmail = async ({to, subject, htmlBody, textBody = ""}) => {
  const params = {
    Source: "info@skillorea.com",
    Destination: {
      ToAddresses: [to],
    },
    Message: {
      Subject: { Data: subject },
      Body: {
        Html: { Data: htmlBody },
        Text: { Data: textBody },
      },
    },
  };

  try {
    const command = new SendEmailCommand(params);
    const response = await sesClient.send(command);
    console.log("Email sent successfully:", response.MessageId);
  } catch (error) {
    console.error("Error sending email:", error);
  }
};
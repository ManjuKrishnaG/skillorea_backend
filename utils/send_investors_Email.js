import nodemailer from "nodemailer";

export const send_investors_Email = async (options) => {
  try {
    const transporter = nodemailer.createTransport({
      service: "Gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    const mailOptions = {
      from: '"Skillorea Team" <info@Skillorea.com>', // Updated From address
      to: options.to,
      subject: options.subject,
      text: options.text || "This is the plain text version of the email.",
      html: options.html,
      replyTo: "support@Skillorea.com", // Updated Reply-To address
    };

    await transporter.sendMail(mailOptions);
  } catch (error) {
    console.error("Error sending email:", error);  // Log detailed error message
    throw new Error(`Failed to send email: ${error.message}`);
  }
};

export const getVendorPdfMail = ({ vendor_name, pdf_link }) => {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Skillorea Vendor Onboarding</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f9f9f9; font-family: Arial, sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px;">
    <tr>
      <td style="background-color: #170645; text-align: center; padding: 20px; color: #ffffff;">
        <img src="https://studysmartdocuments.s3.ap-south-1.amazonaws.com/logo/skillorea_logo.png" alt="Skillorea Logo" style="max-width: 150px;" />
        <h1 style="margin: 10px 0; font-size: 24px;">Welcome to Skillorea</h1>
        <p style="font-size: 16px;">Your Vendor Onboarding is Complete!</p>
      </td>
    </tr>
    <tr>
      <td style="padding: 20px; color: #333;">
        <p><strong style="color: #170645; font-size: 20px;">Hello ${vendor_name},</strong></p>
        <p>We're excited to welcome you to <strong>Skillorea</strong> as one of our valuable vendor partners.</p>
        <p>Your account has been successfully created.</p>

        <p style="margin-top: 20px;">Please find your <strong>Memorandum of Understanding (MoU)</strong> at the link below:</p>

        <p>
          <a href="${pdf_link}" target="_blank" style="color: #170645; text-decoration: underline; font-weight: bold;">
            👉 Click here to View/Download your MoU Document
          </a>
        </p>

        <p style="margin-top: 20px;">
          This document outlines the agreement between you and Skillorea and serves as the official onboarding confirmation.
          Please review the document carefully and keep a copy for your records.
        </p>

        <p style="color: #d9534f; margin-top: 10px;">
          🔒 This document is confidential. Please do not share it with others.
        </p>

        <p style="margin-top: 30px;">You can log in using the button below:</p>
        <p>
          <a href="https://www.skilloreavendorsports.test.ktig.info/" target="_blank" style="display: inline-block; padding: 10px 20px; background-color: #170645; color: #ffffff; text-decoration: none; border-radius: 5px;">
            Go to Vendor Login
          </a>
        </p>
        <p style="margin-top: 30px;">If you have any questions or need help, feel free to reach out to our support team.</p>
        <p style="margin-bottom: 0px;"><strong style="color: #170645; font-size: 16px;">Warm Regards,</strong></p>
        <p style="margin: 0px;"><strong style="color: #170645; font-size: 14px;">The Skillorea Team</strong></p>
      </td>
    </tr>
    <tr>
      <td style="background-color: #170645; text-align: center; padding: 20px; color: #ffffff;">
        <p>Connect with us:</p>
        <p>
          <a href="https://www.instagram.com/skill_orea/" target="_blank" style="margin: 0 5px;">
            <img src="https://img.icons8.com/ios-filled/50/ffffff/instagram.png" alt="Instagram" width="30" />
          </a>
          <a href="https://www.facebook.com/skillorea" target="_blank" style="margin: 0 5px;">
            <img src="https://img.icons8.com/ios-filled/50/ffffff/facebook.png" alt="Facebook" width="30" />
          </a>
          <a href="https://x.com/skillorea" target="_blank" style="margin: 0 5px;">
            <img src="https://img.icons8.com/ios-filled/50/ffffff/x.png" alt="X/Twitter" width="30" />
          </a>
          <a href="https://www.linkedin.com/company/skillorea/" target="_blank" style="margin: 0 5px;">
            <img src="https://img.icons8.com/ios-filled/50/ffffff/linkedin.png" alt="LinkedIn" width="30" />
          </a>
          <a href="https://www.youtube.com/@Skillorea" target="_blank" style="margin: 0 5px;">
            <img src="https://img.icons8.com/ios-filled/50/ffffff/youtube-play.png" alt="YouTube" width="30" />
          </a>
        </p>
      </td>
    </tr>
    <tr>
      <td style="text-align: center; padding: 10px; font-size: 12px; color: #888;">
        <p>&copy; 2025 Skillorea. All rights reserved.</p>
        <p><a href="#" style="color: #170645; text-decoration: none;">Unsubscribe</a></p>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
};

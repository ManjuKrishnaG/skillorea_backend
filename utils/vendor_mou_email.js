export const getVendorWelcomeEmail = ({ vendor_name, email, password, pdf_link }) => {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to Skillorea! Your Collaboration Journey Begins.</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f9f9f9; font-family: Arial, sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px;">
    <tr>
      <td style="background-color: #170645; text-align: center; padding: 20px; color: #ffffff;">
        <img src="https://studysmartdocuments.s3.ap-south-1.amazonaws.com/logo/skillorea_logo_light.png" alt="Skillorea Logo" style="max-width: 150px;" />
        <h1 style="margin: 10px 0; font-size: 24px;">Welcome to Skillorea</h1>
        <p style="font-size: 16px;">Your Collaboration Journey Begins</p>
      </td>
    </tr>
    <tr>
      <td style="padding: 20px; color: #333;">
        <p><strong style="color: #170645; font-size: 20px;">Dear ${vendor_name},</strong></p>

        <p>A warm welcome to the Skillorea team! We are very pleased to have you as a Skillorea Collaborator and look forward to a successful partnership.</p>

        <p>You can now log in to your vendor portal to manage your services.</p>

        <p><strong>These are your login credentials:</strong></p>
        <ul style="padding-left: 20px;">
          <li><strong>Registered Email Address:</strong> ${email}</li>
          <li><strong>Password:</strong> ${password}</li>
        </ul>

        <p>Please visit the link below to get started and explore your dashboard:</p>

        <p>
          <a href="https://www.skilloreavendorsports.test.ktig.info/" target="_blank" style="display: inline-block; padding: 10px 20px; background-color: #170645; color: #ffffff; text-decoration: none; border-radius: 5px;">
            Go to Vendor Login
          </a>
        </p>

        <p>We are excited to grow with you and create a positive impact together.</p>

        <p style="margin-bottom: 0px;"><strong style="color: #170645; font-size: 16px;">Best Regards,</strong></p>
        <p style="margin: 0px;"><strong style="color: #170645; font-size: 14px;">The Skillorea Team</strong></p>
         <p>
          <a href="${pdf_link}" target="_blank" style="color: #170645; text-decoration: underline; font-weight: bold;">
            👉 Click here to View/Download your MoU Document
          </a>
        </p>
      </td>
    </tr>
    <tr>
      <td style="background-color: #170645; text-align: center; padding: 20px; color: #ffffff;">
        <p>Connect with us:</p>
        <p>
         <a href="https://www.instagram.com/skill_orea/" target="_blank" style="margin: 0 5px;">
  <img src="https://img.icons8.com/ios/50/ffffff/instagram-new--v1.png" alt="Instagram" width="30" />
</a>

<a href="https://www.facebook.com/skillorea" target="_blank" style="margin: 0 5px;">
  <img src="https://img.icons8.com/ios/50/ffffff/facebook--v1.png" alt="Facebook" width="30" />
</a>

<a href="https://x.com/skillorea" target="_blank" style="margin: 0 5px;">
  <img src="https://img.icons8.com/ios/50/ffffff/twitterx--v1.png" alt="X (Twitter)" width="30" />
</a>

<a href="https://www.linkedin.com/company/skillorea/" target="_blank" style="margin: 0 5px;">
  <img src="https://img.icons8.com/ios/50/ffffff/linkedin-circled--v1.png" alt="LinkedIn" width="30" />
</a>

<a href="https://www.youtube.com/@Skillorea" target="_blank" style="margin: 0 5px;">
  <img src="https://img.icons8.com/ios/50/ffffff/youtube-play--v1.png" alt="YouTube" width="30" />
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

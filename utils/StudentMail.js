export const createEmailOptions = (student_name, student_email, student_grade,) => {

  return {
    to: student_email,
    subject: "🎉 Welcome to Skillorea! 📚",
    htmlBody: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Skillorea Email</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f9f9f9; font-family: Arial, sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px;">
    <!-- Header Section -->
    <tr>
      <td style="background-color: #170645; text-align: center; padding: 20px; color: #ffffff;">
        <img src="https://studysmartdocuments.s3.ap-south-1.amazonaws.com/logo/skillorea_logo.png" alt="SkillOrea Logo" style="max-width: 150px;" />
        <h1 style="margin: 10px 0; font-size: 24px;">Welcome to Skillorea</h1>
        <p style="font-size: 16px;">Your Journey To Academic Excellence Begins Here</p>
      </td>
    </tr>
    <!-- Content Section -->
    <tr>
      <td style="padding: 20px; color: #333;">
        <p><strong style="color: #170645; font-size: 20px;">You're In, ${student_name}! Let the Learning Begin!,</strong></p>
         <p><strong style="color: #170645; font-size: 20px;">Hi ${student_name},</strong></p>
        <p>Welcome aboard! We're thrilled to have you join Skillorea.</p>     
        <p>As a <strong style="color: #170645;">${student_grade? student_grade : ''}</strong> learner <strong style="color: #170645;"></strong>, you're stepping into a world filled with cool concepts, creative activities, and smart tools made just for you.</p>
        <p>Big things start here – so stay curious, stay confident, and enjoy every step of the ride. You've got this!</p>
                 <p style="margin-bottom:0px"><strong style="color: #170645; font-size: 16px;">Onward and upward,</strong></p> 
                 <p style="margin:0px"><strong style="color: #170645; font-size: 14px;">The Skillorea Team.</strong></p>

      </td>
    </tr>
    <!-- Call-to-Action Section -->
    <tr>
      <td style="background-color: #170645; text-align: center; padding: 20px; color: #ffffff;">
        <p>Ready to shine? Let’s begin your success story!</p>
        <p><strong>Best Regards,</strong><br>The Skillorea Team</p>
        <!-- Social Links -->
        <p>
          <a href="https://www.instagram.com/skill_orea/" target="_blank" style="text-decoration: none; margin: 0 5px;">
            <img src="https://img.icons8.com/ios-filled/50/ffffff/instagram.png" alt="Instagram" width="30">
          </a>
          <a href="https://www.facebook.com/skillorea" target="_blank" style="text-decoration: none; margin: 0 5px;">
            <img src="https://img.icons8.com/ios-filled/50/ffffff/facebook.png" alt="Facebook" width="30">
          </a>
          <a href="https://x.com/skillorea" target="_blank" style="text-decoration: none; margin: 0 5px;">
            <img src="https://img.icons8.com/ios-filled/50/ffffff/x.png" alt="Twitter" width="30">
          </a>
          <a href="https://www.linkedin.com/company/skillorea/?viewAsMember=true" target="_blank" style="text-decoration: none; margin: 0 5px;">
            <img src="https://img.icons8.com/ios-filled/50/ffffff/linkedin.png" alt="LinkedIn" width="30">
          </a>
          <a href=https://www.youtube.com/@Skillorea" target="_blank" style="text-decoration: none; margin: 0 5px;">
            <img src="https://img.icons8.com/ios-filled/50/ffffff/youtube-play.png" alt="YouTube" width="30">
          </a>
        </p>
      </td>
    </tr>
    <!-- Footer Section -->
    <tr>
      <td style="text-align: center; padding: 10px; font-size: 12px; color: #888;">
        <p>&copy; 2025 Skillorea. All rights reserved.</p>
        <p><a href="#" style="color: #170645; text-decoration: none;">Unsubscribe</a></p>
      </td>
    </tr>
  </table>
</body>
</html>`,
  };
};

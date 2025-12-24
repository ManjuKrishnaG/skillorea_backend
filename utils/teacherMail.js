export const createEmailOptions = (teacher_name, teacher_email, teacher_grade, ) => {

    return {
      to: teacher_email,
      subject: "🎉 Welcome to Skillorea! 📚",
      html: `<!DOCTYPE html>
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
          <img src="https://studysmartdocuments.s3.ap-south-1.amazonaws.com/logo/Skillorea_logo.png" alt="Study Smart Logo" style="max-width: 150px;" />
          <h1 style="margin: 10px 0; font-size: 24px;">Welcome to Skillorea</h1>
          <p style="font-size: 16px;">Your Journey To Academic Excellence Begins Here</p>
        </td>
      </tr>
      <!-- Content Section -->
      <tr>
        <td style="padding: 20px; color: #333;">
          <p><strong style="color: #170645; font-size: 20px;">Hey ${teacher_name},</strong></p>
          <p>Welcome on board Skillorea - Your personal Launchpad to Academic Excellence!</p>     
          <p>As a <strong style="color: #170645;">${teacher_grade}</strong> student at <strong style="color: #170645;"></strong>, you're about to discover powerful learning tools that'll transform your journey.</p>
          <p>Get ready to unlock your full potential and soar to new heights!</p>
        </td>
      </tr>
      <!-- Call-to-Action Section -->
      <tr>
        <td style="background-color: #170645; text-align: center; padding: 20px; color: #ffffff;">
          <p>Ready to shine? Let’s begin your success story!</p>
          <p><strong>Best Regards,</strong><br>The Skillorea Team</p>
          <!-- Social Links -->
          <p>
            <a href="https://www.instagram.com/ktigcbe_/" target="_blank" style="text-decoration: none; margin: 0 5px;">
              <img src="https://img.icons8.com/ios-filled/50/ffffff/instagram.png" alt="Instagram" width="30">
            </a>
            <a href="https://www.facebook.com/ktigcbe" target="_blank" style="text-decoration: none; margin: 0 5px;">
              <img src="https://img.icons8.com/ios-filled/50/ffffff/facebook.png" alt="Facebook" width="30">
            </a>
            <a href="https://x.com/ktigcbe" target="_blank" style="text-decoration: none; margin: 0 5px;">
              <img src="https://img.icons8.com/ios-filled/50/ffffff/x.png" alt="Twitter" width="30">
            </a>
            <a href="https://www.linkedin.com/company/ktig/?viewAsMember=true" target="_blank" style="text-decoration: none; margin: 0 5px;">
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
    
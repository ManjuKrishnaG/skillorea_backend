    import { sendEmail } from '../utils/sendEmail.js';

    export const submitTest = async (req, res) => {
        const { userEmail, studentName, score } = req.body;

        // Check if userEmail, studentName, or score are missing
        if (!userEmail || !studentName) {
            return res.status(400).json({
                status: "error",
                statusCode:400,
                message: 'Missing required fields: userEmail or studentName',
            });
        }

        // Convert points to INR (1 point = 1 INR)
        const rewardMoney = score;  // 1 point = 1 INR

        // Send the email notification to the student
        try {
            await sendEmail({
                to: userEmail,  // Ensure this is passed to the sendEmail function
                subject: 'Test Submission Confirmation',
                text: `Dear ${studentName},\n\nYou have successfully submitted your test.\nYour score is: ${score} points.\nYou have earned: ₹${rewardMoney}.\n\nBest regards,\nYour Test Platform`,
                // html: `
                //     <html>
                //         <head>
                //             <style>
                //                 body {
                //                     font-family: Arial, sans-serif;
                //                     color: #333;
                //                     margin: 20px;
                //                 }
                //                 .email-content {
                //                     background-color: #f4f4f9;
                //                     padding: 20px;
                //                     border-radius: 8px;
                //                 }
                //                 h2 {
                //                     color: #4CAF50;
                //                 }
                //                 .score {
                //                     font-size: 20px;
                //                     font-weight: bold;
                //                     color: #2196F3;
                //                 }
                //                 .reward {
                //                     font-size: 20px;
                //                     font-weight: bold;
                //                     color: #FF5722;
                //                 }
                //                 .footer {
                //                     font-size: 12px;
                //                     color: #888;
                //                 }
                //             </style>
                //         </head>
                //         <body>
                //             <div class="email-content">
                //                 <h2>Hello ${studentName},</h2>
                //                 <p>You have successfully submitted your test.</p>
                //                 <p>Your score is: <span class="score">${score} points</span>.</p>
                //                 <p>You have earned: <span class="reward">₹${rewardMoney}</span>.</p>
                //                 <p class="footer">Best regards,<br>Your Test Platform</p>
                //             </div>
                //         </body>
                //     </html>
                // `,
                 html:`
                 <!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Study Smart Email</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #f9f9f9;
      font-family: Arial, sans-serif;
    }
    table {
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 8px;
      width: 100%;
    }
    .header {
      background-color: #170645;
      text-align: center;
      padding: 20px;
      color: #ffffff;
    }
    .header img {
      max-width: 150px;
    }
    .header h1 {
      margin: 10px 0;
      font-size: 24px;
    }
    .content {
      padding: 20px;
      color: #333;
    }
    .content strong {
      color: #170645;
      font-size: 20px;
    }
    .cta {
      background-color: #170645;
      text-align: center;
      padding: 20px;
      color: #ffffff;
    }
    .cta a {
      text-decoration: none;
      margin: 0 5px;
    }
    .cta img {
      width: 30px;
    }
    .footer {
      text-align: center;
      padding: 10px;
      font-size: 12px;
      color: #888;
    }
    .footer a {
      color: #170645;
      text-decoration: none;
    }
  </style>
</head>
<body>
  <table role="presentation" cellspacing="0" cellpadding="0" border="0">
    <!-- Header Section -->
    <tr>
      <td class="header">
        <img src="https://studysmartdocuments.s3.ap-south-1.amazonaws.com/defaultprofilepictures/study_smart_logo.png" alt="Study Smart Logo" />
        <h1>Daily Activity & Rewards</h1>
        <p>Your Journey To Academic Excellence Begins Here</p>
      </td>
    </tr>
    <!-- Content Section -->
    <tr>
      <td class="content">
        <p><strong>Great Work today, ${studentName},</strong></p>
        <p>you've completed Test. You've earned<strong> ${score} Rewards points!</strong></p>
        <p>Keep up the momentum - you're just 50 points away from unlocking the <strong>Gold Scholar badge !! </strong></p>

      </td>
      
    </tr>
    <!-- Call-to-Action Section -->
    <tr>
      <td class="cta">
        <p>Ready to shine? Let’s begin your success story!</p>
        <p><strong>Best Regards,</strong><br>The Smart Study Team</p>
        <!-- Social Links -->
        <p>
          <a href="https://www.instagram.com/ktigcbe_/" target="_blank">
            <img src="https://img.icons8.com/ios-filled/50/ffffff/instagram.png" alt="Instagram">
          </a>
          <a href="https://www.facebook.com/ktigcbe" target="_blank">
            <img src="https://img.icons8.com/ios-filled/50/ffffff/facebook.png" alt="Facebook">
          </a>
          <a href="https://x.com/ktigcbe" target="_blank">
            <img src="https://img.icons8.com/ios-filled/50/ffffff/x.png" alt="Twitter">
          </a>
          <a href="https://www.linkedin.com/company/ktig/?viewAsMember=true" target="_blank">
            <img src="https://img.icons8.com/ios-filled/50/ffffff/linkedin.png" alt="LinkedIn">
          </a>
        </p>
      </td>
    </tr>
    <!-- Footer Section -->
    <tr>
      <td class="footer">
        <p>&copy; 2025 Study Smart. All rights reserved.</p>
        <p><a href="#">Unsubscribe</a></p>
      </td>
    </tr>
  </table>
</body>
</html>
`
            });
        } catch (error) {
            return res.status(500).json({
                status: "error",
                statusCode:500,
                message: 'Error sending email notification.',
                error: error.message,
            });
        }

        // Respond back to the frontend with score, reward points, and money
        res.status(200).json({
            status: "success",
            statusCode:201,
            message: 'Reward Point Mail send successfully',
            score: score,
            rewardPoints: score,
            rewardMoney: rewardMoney,  // Added reward money
        });
    };

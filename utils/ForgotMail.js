// export const generateResetPasswordEmail = (
//   resetPasswordUrl,
//   studentEmail,
 
// ) => `
// <html>
//   <head>
//     <style>
//       body {
//         font-family: Arial, sans-serif;
//         margin: 0;
//         padding: 0;
//         background-color: #f4f4f4;
//       }
//       .container {
//         max-width: 600px;
//         margin: 20px auto;
//         padding: 20px;
//         background-color: #fff;
//         border-radius: 8px;
//         box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
//       }
//       .header {
//         text-align: center;
//         color: #333;
//       }
//       .content {
//         font-size: 16px;
//         line-height: 1.5;
//         color: #555;
//         margin: 20px 0;
//       }
//       .reset-button {
//         display: inline-block;
//         padding: 12px 20px;
//         background-color: #007bff;
//         color: #fff;
//         font-size: 16px;
//         text-decoration: none;
//         border-radius: 5px;
//         margin-top: 20px;
//       }
//       .footer {
//         text-align: center;
//         font-size: 12px;
//         color: #888;
//         margin-top: 30px;
//       }

//       .timer-container {
//         margin-top: 20px;
//         text-align: center;
//       }
//       .timer {
//         font-size: 30px;
//         font-weight: bold;
//         color: #333;
//         background-color: #e6f7ff;
//         padding: 10px;
//         border-radius: 5px;
//         text-align: center;
//       }
//       .timer-text {
//         font-size: 32px;
//         color: #007bff;
//         font-weight: bold;
//         display: inline-block;
//         margin-top: 10px;
//       }
//     </style>
//   </head>
//   <body>
//     <div class="container">
//       <div class="header">
//         <h2>Password Reset Request</h2>
//       </div>
//       <div class="content">
//         <p>You requested a password reset for the account with email: <strong>${studentEmail}</strong>.</p>
//         <p>To reset your password, please click the link below:</p>
//         <a href="${resetPasswordUrl}" class="reset-button">Reset Password</a>
//       </div>
//       <div class="footer">
//         <p>If you did not request this change, please ignore this email.</p>
//       </div>
//     </div>
//   </body>
// </html>
// `;

export const generateResetPasswordEmail = (
  resetPasswordUrl,
  studentEmail,
) =>  `
 <!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Study Smart - Password Reset</title>
  <style>
    /* General styles for email clients */
    body {
      margin: 0;
      padding: 0;
      font-family: Arial, sans-serif;
      background-color: #f9f9f9;
    }

    .email-container {
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 8px;
      overflow: hidden;
      border: 2px solid #170645; /* Add border around the email container */
    }

    .header {
      background-color: #fff;
      text-align: center;
      padding: 20px;
    }

    .header img {
      max-width: 150px;
    }

    .content {
      padding: 20px;
      text-align: left;
      color: #333333;
    }

    .content h1 {
      font-size: 20px;
      color: #170645;
      margin-bottom: 10px;
    }

    .content p {
      font-size: 14px;
      line-height: 1.6;
    }

    .button-container {
      text-align: center;
      margin: 20px 0;
    }

    .button-container a {
      display: inline-block;
      background-color: #170645;
      color: #ffffff;
      text-decoration: none;
      padding: 12px 20px;
      border-radius: 5px;
      font-size: 14px;
    }

    .footer {
      background-color: #170645;
      color: #ffffff;
      text-align: center;
      padding: 15px 10px;
      font-size: 12px;
    }

    /* Commenting out the social media icons */
    /* .footer .social-icons a {
      color: #ffffff;
      margin: 0 5px;
      text-decoration: none;
      font-size: 16px;
    } */

    /* Responsive Design */
    @media only screen and (max-width: 480px) {
      .content h1 {
        font-size: 18px;
      }

      .content p {
        font-size: 13px;
      }

      .button-container a {
        padding: 10px 15px;
        font-size: 12px;
      }
    }
  </style>
</head>
<body>
  <div class="email-container">
    <!-- Header -->
    <div class="header">
      <img src="http://13.127.52.33:5173/assets/dashboard-logo-blue-MFLJKqA1.png" alt="Study Smart Logo">
    </div>

    <!-- Content -->
    <div class="content">
      <h1>Hi</h1>
      <p>
        We received a request to reset your Study Smart password. Please change it upon your next login for security purposes.
      </p>
      <div class="button-container">
        <a href="${resetPasswordUrl}">Reset Password</a>
      </div>
    </div>

    <!-- Footer -->
    <div class="footer">
      <p>Ready to shine? Let’s begin your success story!</p>
      <p>Best Regards,<br>The Study Smart Team</p>
      <!-- Commented out the social media links -->
      <!-- <div class="social-icons">
        <a href="#"><i class="fab fa-instagram"></i></a>
        <a href="#"><i class="fab fa-facebook"></i></a>
        <a href="#"><i class="fab fa-twitter"></i></a>
        <a href="#"><i class="fab fa-linkedin"></i></a>
      </div> -->
    </div>
  </div>
</body>
</html>
`
;


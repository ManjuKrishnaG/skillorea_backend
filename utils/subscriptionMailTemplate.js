export const createEmailForSubscription = (userEmail, username, transactionId, amount) => {


return  {
  to: userEmail,
  subject: "Payment Confirmation for SKILLOREA HUB",
  htmlBody: `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Payment Confirmation</title>
    <style>
      body {
        font-family: 'Helvetica Neue', Arial, sans-serif;
        background-color: #f4f6f8;
        margin: 0;
        padding: 0;
      }
      .container {
        max-width: 600px;
        background-color: #ffffff;
        margin: 40px auto;
        border-radius: 12px;
        box-shadow: 0 4px 15px rgba(0,0,0,0.1);
        overflow: hidden;
      }
      .header {
        background: linear-gradient(135deg, #0078d7, #00bcd4);
        padding: 24px;
        text-align: center;
        color: #ffffff;
      }
      .header h1 {
        margin: 0;
        font-size: 22px;
        letter-spacing: 0.5px;
      }
      .content {
        padding: 24px;
        color: #333333;
        line-height: 1.6;
      }
      .content h2 {
        font-size: 20px;
        margin-bottom: 10px;
        color: #0078d7;
      }
      .button {
        display: inline-block;
        padding: 12px 20px;
        background-color: #0078d7;
        color: white;
        text-decoration: none;
        border-radius: 8px;
        margin-top: 20px;
      }
      .footer {
        background-color: #f4f6f8;
        padding: 16px;
        text-align: center;
        font-size: 13px;
        color: #888888;
      }
    </style>
  </head>
  <body>
    <div class="container">
      <div class="header">
        <h1>SKILLOREA HUB</h1>
      </div>
      <div class="content">
        <h2>Payment Confirmation</h2>
        <p>Hi <strong>${username || "User"}</strong>,</p>
        <p>We’re happy to let you know that we’ve successfully received your payment.</p>
        <p>Here are your transaction details:</p>

        <ul style="list-style:none; padding-left:0; line-height:1.8;">
          <li><strong>Transaction ID:</strong> ${transactionId || "N/A"}</li>
          <li><strong>Amount:</strong> ₹${amount || "N/A"}</li>
          <li><strong>Date:</strong> ${new Date().toLocaleDateString()}</li>
        </ul>

        <p>Thank you for choosing <strong>SKILLOREA HUB</strong>. You can view your payment details anytime from your account dashboard.</p>

        <a href="https://skillorea.test.ktig.info/" class="button">Go to Dashboard</a>

        <p style="margin-top: 24px;">If you have any questions, feel free to reach out to our support team.</p>
      </div>
      <div class="footer">
        <p>&copy; ${new Date().getFullYear()} SKILLOREA HUB. All rights reserved.</p>
        <p>info@skillorea.com</p>
      </div>
    </div>
  </body>
  </html>
  `,
  textBody: `Hi ${username || "User"},\n\nYour payment to SKILLOREA HUB was successful.\n\nTransaction ID: ${transactionId || "N/A"}\nAmount: ₹${amount || "N/A"}\nDate: ${new Date().toLocaleDateString()}\n\nThank you for your payment!\n\n- The SKILLOREA HUB Team`
};

}

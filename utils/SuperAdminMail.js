export const createSuperAdmin = (newSuperAdmin) => {
  return {
    to: newSuperAdmin.email, // Send email to the newly registered superadmin
    subject: "Super Admin Registration Successful",
    html: `
        <html>
          <head>
            <style>
              body {
                font-family: Arial, sans-serif;
                background-color: #f4f4f4;
                margin: 0;
                padding: 0;
              }
              .container {
                width: 100%;
                max-width: 600px;
                margin: 20px auto;
                padding: 20px;
                background-color: #ffffff;
                border-radius: 8px;
                box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
              }
              h1 {
                color: #4CAF50;
                font-size: 24px;
              }
              p {
                font-size: 16px;
                color: #555;
                line-height: 1.5;
              }
              .admin-info {
                margin-top: 20px;
                padding: 10px;
                background-color: #e7f7e7;
                border-radius: 5px;
                font-weight: bold;
              }
              .admin-info span {
                color: #4CAF50;
              }
            </style>
          </head>
          <body>
            <div class="container">
   
              <p>Your Super Admin account has been successfully registered.</p>
              <div class="admin-info">
                <p><strong>Admin Name:</strong> <span>${newSuperAdmin.superadminname}</span></p>
    
              </div>
            </div>
          </body>
        </html>
      `,
  };
};

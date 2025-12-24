import RewardPoints from "../../models/Test_Model/rewardPoints.js";
import RewardTransaction from "../../models/Test_Model/RewardTransaction.js";
import Student from "../../models/student_models/studentModel.js";
import { sendEmail } from "../../utils/sendEmail.js";

const POINT_TO_INR_CONVERSION_RATE = 1;

export const redeemRewardPoints = async (req, res) => {
  try {
    const studentId = req.body.studentId;
    const pointsToRedeem = parseInt(req.body.pointsToRedeem);

    if (!studentId || isNaN(pointsToRedeem) || pointsToRedeem <= 0) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Invalid input. Provide a valid studentId and positive pointsToRedeem.",
      });
    }

    const reward = await RewardPoints.findOne({ studentId });
    if (!reward) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Reward record not found for the given studentId.",
      });
    }

    if (reward.rewardPoints < pointsToRedeem) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Insufficient reward points.",
      });
    }

    const redeemedAmount = pointsToRedeem * POINT_TO_INR_CONVERSION_RATE;

    reward.rewardPoints -= pointsToRedeem;
    reward.updatedAt = new Date();
    await reward.save();

    const now = new Date();
    const day = now.toLocaleDateString('en-GB', { day: '2-digit' });
    const month = now.toLocaleDateString('en-GB', { month: 'long' });
    const year = now.getFullYear().toString();

    const updatedTransaction = await RewardTransaction.findOneAndUpdate(
      { studentId },
      {
        $inc: {
          totalPointsRedeemed: pointsToRedeem,
          totalRedeemedAmountINR: redeemedAmount,
        },
        $push: {
          history: {
            pointsRedeemed: pointsToRedeem,
            redeemedAmountINR: redeemedAmount,
            timestamp: now,
            day,
            month,
            year,
          },
        },
      },
      { new: true, upsert: true }
    );

    const student = await Student.findById(studentId);
    if (student?.student_email) {
      const emailOptions = {
        to: student.student_email,
        subject: "🎉 Reward Points Redeemed Successfully!",
        html: `
          <!-- Email content as before -->
          <div style="font-family: Arial, sans-serif; background-color: #f4f4f4; padding: 20px;">
            <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: auto; background-color: #ffffff; border-radius: 10px; overflow: hidden;">
              <tr>
                <td style="background-color: #0d47a1; text-align: center; padding: 30px;">
                  <img src="https://media3.giphy.com/media/v1.Y2lkPTc5MGI3NjExNHJlMnl0OHI0bWMxcm55Y2s5Y212bmcyZG1sNHdqZWYwazBuazhuOCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9cw/OccMlQrNO0YU4zFchY/giphy.gif"
                    alt="Celebration Animation" width="100" style="display: block; margin: 0 auto 20px auto;" />
                  <img src="https://studysmartdocuments.s3.ap-south-1.amazonaws.com/image+(4).png" 
                    alt="Skillorea Logo" width="120" 
                    style="display: block; margin: auto;" />
                  <h1 style="color: #ffffff; font-size: 24px; margin-top: 20px;">Reward Points Redeemed</h1>
                  <p style="color: #ffffff; font-size: 16px;">Your learning just got more rewarding!</p>
                </td>
              </tr>
              <tr>
                <td style="padding: 30px; text-align: center;">
                  <h2 style="color: #4CAF50; font-size: 22px;">🎉 Congratulations!</h2>
                  <p style="font-size: 16px; color: #333;">
                    Dear <strong>${student.student_name || "Valued Learner"}</strong>,<br>
                    You’ve successfully redeemed your reward points for cash!
                  </p>
                  <table style="margin: 20px auto; width: 80%; border-collapse: collapse;">
                    <tr>
                      <td style="padding: 10px; font-size: 16px; color: #888;">Points Redeemed</td>
                      <td style="padding: 10px; font-size: 18px; font-weight: bold; color: #ff9800;">${pointsToRedeem}</td>
                    </tr>
                    <tr>
                      <td style="padding: 10px; font-size: 16px; color: #888;">Amount Credited</td>
                      <td style="padding: 10px; font-size: 18px; font-weight: bold; color: #4CAF50;">₹${redeemedAmount}</td>
                    </tr>
                    <tr>
                      <td style="padding: 10px; font-size: 16px; color: #888;">Remaining Points</td>
                      <td style="padding: 10px; font-size: 18px; font-weight: bold; color: #0d47a1;">${reward.rewardPoints}</td>
                    </tr>
                  </table>
                  <a href="https://skillorea.com" 
                    style="display: inline-block; margin-top: 25px; padding: 12px 24px; background-color: #ff9800; 
                          color: #ffffff; text-decoration: none; border-radius: 5px; font-weight: bold;">
                    View Rewards
                  </a>
                </td>
              </tr>
              <tr>
                <td style="padding: 20px; text-align: center; font-size: 14px; color: #999;">
                  Thank you for being a valued member of <strong style="color:#0d47a1;">Skillorea</strong>.
                </td>
              </tr>
            </table>
          </div>
        `,
      };

      try {
        await sendEmail(emailOptions);
      } catch (err) {
        console.error("Failed to send email:", err.message);
      }
    }

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Points redeemed successfully.",
      redeemedAmountINR: redeemedAmount,
      remainingPoints: reward.rewardPoints,
      updatedTransaction,
    });

  } catch (error) {
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error.",
    });
  }
};

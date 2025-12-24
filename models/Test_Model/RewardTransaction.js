import mongoose from "mongoose";

const redemptionSchema = new mongoose.Schema({
  pointsRedeemed: {
    type: Number,
    required: true,
  },
  redeemedAmountINR: {
    type: Number,
    required: true,
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
  day: String,
  month: String,
  year: String,
});

const rewardTransactionSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Student",
    required: true,
    unique: true, // Ensures only one document per student
  },
  totalPointsRedeemed: {
    type: Number,
    default: 0,
  },
  totalRedeemedAmountINR: {
    type: Number,
    default: 0,
  },
  history: [redemptionSchema],
});

export default mongoose.model("RewardTransaction", rewardTransactionSchema);

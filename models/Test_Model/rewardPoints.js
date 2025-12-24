import mongoose from "mongoose";

// Schema for other activities
const otherActivitiesSchema = new mongoose.Schema({
  activityName: {
    type: String,
    enum: [
      "yoga",
      "earlyBird",
      "wellness",
      "referral",
      "Early Bird",
      "Evening Hustler",
      "Consistency Champion",
      "Test",
      "Refer A Friend",
      "Skill Development",
      "ReferralFriends",
      "ReferralShare"
    ],
    required: true
  },
  referenceId: {
    type: String,
    default: null
  },
  title: {
    type: String,
    required: true
  },
  date: {
    type: String,
    required: true
  },
  points: {
    type: Number,
    required: true
  },
  meta: {
    type: Object,
    default: {}
  }
});

// Schema for test scores
const testScoreSchema = new mongoose.Schema({
  testId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "QuestionCollection",
    required: true
  },
  subjectId : {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Subject",
    required: false
  },
  obtainedMarks: {
    type: Number,
    required: true
  },
  date: {
    type: String, 
    required: true
  }
});

// Schema for time-based points (daily, weekly, monthly, yearly)
const timeBasedPointsSchema = new mongoose.Schema({
  timeKey: {
    type: String,
    required: true 
  },
  points: {
    type: Number,
    default: 0
  }
});

// Main reward points schema
const rewardPointsSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Student",
    required: true,
  },
  rewardPoints: {
    type: Number,
    required: true,
    default: 0,
  },
  otherActivities: [otherActivitiesSchema],
  testScores: [testScoreSchema],
  dailyPoints: [timeBasedPointsSchema],   
  weeklyPoints: [timeBasedPointsSchema], 
  monthlyPoints: [timeBasedPointsSchema], 
  yearlyPoints: [timeBasedPointsSchema],
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  }
});

export default mongoose.model("RewardPoints", rewardPointsSchema);

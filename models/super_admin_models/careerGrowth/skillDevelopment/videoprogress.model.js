import mongoose from "mongoose";

const userVideoProgressSchema = new mongoose.Schema({
  student_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Student",
    required: true,
  },
  skill_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "career_growth_skilldevelopment",
    required: true,
  },
  video_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "SkillDevelopmentVideo",
    required: true,
  },
  watched_seconds: {
    type: Number,
    default: 0,
  },
  duration_seconds: {
    type: Number,
    default: 0,
  },
  percentage_watched: {
    type: Number,
    default: 0,
  },
  watch_status: {
    type: String, 
    default: 0
  },
}, { timestamps: true });

const videoprogressModel = mongoose.model("SkillDevelopmentUserVideoProgress", userVideoProgressSchema);

export default videoprogressModel;

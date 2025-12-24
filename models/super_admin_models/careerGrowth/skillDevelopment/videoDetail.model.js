import mongoose from "mongoose";

const skillDevelopmentSubtitleSchema = new mongoose.Schema({
  title_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "SkillDevelopmentVideo",
    required: true,
  },
  subtitle_name: {
    type: String,
    required: true,
  },
  subtitleVideoUrl: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    default: "",
  },
  duration_seconds: {
    type: Number,
    default: 0,
  },
  duration_formatted: {
    type: String,
    default: "0m 0s",
  },
  percentage: {
    type: Number,
    default: 0,
  },
  video_order: {
    type: Number,
    default: 0,
  },
  status: {
    type: Number,
    default: 1, 
  },
}, { timestamps: true });

const SkillDevelopmentSubtitle = mongoose.model("SkillDevelopmentSubtitle", skillDevelopmentSubtitleSchema);

export default SkillDevelopmentSubtitle;

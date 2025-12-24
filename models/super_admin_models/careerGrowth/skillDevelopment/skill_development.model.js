import mongoose from "mongoose";

const SkillDevelopmentSchema = new mongoose.Schema({
  cover_image: {
    type: String
  },
  topic_title: {
    type: String
  },
  duration: {
    type: String, 
    required: true,
  },
  skill_type: {
    type: String,
    required: true,
  },
  skill_order: {
    type: Number,
    required: true,
  },
  book_order: {
    type: Number,
    required: true,
  },
  status: {
    type: String
  }
}, { timestamps: true });

const SkillDevelopment = mongoose.model("Career_Growth_SkillDevelopment", SkillDevelopmentSchema);

export default SkillDevelopment;

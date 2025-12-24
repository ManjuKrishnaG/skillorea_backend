import mongoose from "mongoose";

const GovernmentexamsSchema = new mongoose.Schema({
  skill_type: {
    type: String,
    required: true,
  },
  cover_image: {
    type: String
  },
  topic_title: {
    type: String,
    required: true,
  },
  description_image: {
    type: String 
  },
  objectives: {
    type: String, 
    required: false,
  },
  skills_gain: {
    type: String, // Could also be [String] if you want an array of skills
    required: false,
  },
  description_title: {
    type: String,
    required: false,
  },
  description: {
    type: String,
    required: false,
  },
  status: {
    type: Number,
    enum: [1, 2, 3], 
    default: 1, // Default to Active
  },
}, { timestamps: true });

const Governmentexams = mongoose.model("career_growth_governmentexams", GovernmentexamsSchema);

export default Governmentexams;
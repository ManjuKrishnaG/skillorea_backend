import mongoose from "mongoose";

const gkSchema = new mongoose.Schema({
  gk_title: {
    type: String,
    required: true,
  },
  cover_image: {
    type: String,
    required: true,
  },
  description_image: {
    type: String,
    required: false, 
  },
  skill_type: {
    type: String,
    required: true,
  },
  status: {
    type: String,
    required: true,
  },
  objectives: {
    type: [String], 
    required: false, 
  },
  skills_gain: {
    type: [String], 
    required: false, 
  },
  description_title: {
    type: String,
    required: false, 
  },
  description: {
    type: String,
    required: false, 
  }
});

export default mongoose.model("Career_Growth_General_Knowledge", gkSchema);
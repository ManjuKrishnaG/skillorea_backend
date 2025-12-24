import mongoose from "mongoose";

const SkillDevelopmentDetailSchema = new mongoose.Schema({
  skill_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "career_growth_skilldevelopment", 
    required: true
  },
  inner_image: {
    type: String, 
    required: true
  },
  courseDetails_pdfurl : {
    type : String,
    default : ""
  },
  transcript_image: {
    type: String, 
    // required: true
    default : ""
  },
  description_title: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    required: true,
  },
  objectives: {
    type: [String], 
  },
  skills_gain: {
    type: [String], 
  }
}, { timestamps: true });

const SkillDevelopmentDetail = mongoose.model("Career_Growth_SkillDevelopmentDetail", SkillDevelopmentDetailSchema);

export default SkillDevelopmentDetail;

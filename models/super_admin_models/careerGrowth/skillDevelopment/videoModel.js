import mongoose from "mongoose";

// Remove the extra array brackets around the schema definition
const skilldevelopmentVideoItemSchema = new mongoose.Schema({
    video_name: {
      type: String,
      required: true,
    },
    video_url: {
      type: String,
      required: true,
    },
    video_description: {
      type: String,
      required: true,
    },
    order: {
      type: Number,
      default: 0,
    },
    status: {
      type: Number,
      enum: [1, 2, 3],
      default: 1
    }
  }
); // Removed the extra array brackets

const skilldevelopmentVideoStructureSchema = new mongoose.Schema({
  weekNumber: {
    type: Number,
    default: 1
  },
  weekTitle: {
    type: String,
  },
  video: [skilldevelopmentVideoItemSchema],
  order: {
    type: Number,
    default: 0,
  }
});

const SkillDevelopmentVideoSchema = new mongoose.Schema(
  {
    skill_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SkillDevelopment",
      required: true,
    },
    courseContent: {
      type: [skilldevelopmentVideoStructureSchema],
      required: true,
    },
    created_at: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

const SkillDevelopmentVideo = mongoose.model("Career_Growth_SD_Video", SkillDevelopmentVideoSchema);

export default SkillDevelopmentVideo;
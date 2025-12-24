import mongoose from "mongoose";
import { type } from "os";

const videoSchema = new mongoose.Schema(
  {
    skill_type: {
      type: String,
      required: true,
    },
    video_title: {
      type: String,
      required: [true, "Video title is required"],
      trim: true,
      maxlength: [100, "Video title cannot exceed 100 characters"],
    },
    video: {
      type: String,
      required: [true, "Video URL is required"],
      validate: {
        validator: function (value) {
          return value.endsWith(".mp4");
        },
        message: "Only .mp4 files are allowed for the video field",
      },
    },
    thumbnail:{
      type:String,
      required:true
    },
    status: {
      type: Number,
      enum: [1, 2, 3], // 1 = Active, 2 = Inactive, 3 = Delete
      default: 1, // Default to Active
    },
  },
  { timestamps: true } 
);

const Video = mongoose.model("career_growth_arts_drawings", videoSchema);

export default Video;
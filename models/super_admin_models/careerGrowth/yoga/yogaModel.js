import mongoose from "mongoose";

const yogaSchema = new mongoose.Schema(
  {
    yoga_video_title: {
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
    thumbnail: {
      type: String
    },
    video_time_duration: {
      type: String
    },
    status: {
      type: Number,
      enum: [0, 1, 2, 3],
      default: 1,
    },
    description: {
      type: String,
    },
    transcription: [
      {
        start: { type: String},
        text: { type: String},
        end : { type: String},
      },
    ],
  },
  { timestamps: true }
);

const Yogavideo = mongoose.model("career_growth_yoga", yogaSchema);

export default Yogavideo;

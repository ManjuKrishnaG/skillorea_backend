import mongoose from "mongoose";

// helper function: convert "HH:mm:ss" → seconds
function convertToSeconds(timeStr) {
  if (!timeStr) return 0;
  const parts = timeStr.split(":").map(Number);
  // [HH, MM, SS]
  const [h, m, s] = parts.length === 3 ? parts : [0, parts[0] || 0, parts[1] || 0];
  return (h || 0) * 3600 + (m || 0) * 60 + (s || 0);
}

const yogaTestResponseSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },
    yogaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "career_growth_yoga",
      required: true,
    },

    completedPercentage: {
      type: Number,
    },
    obtainedMarks: {
      type: Number,
      default: 0,
    },
    isCompleted: {
  type: Boolean,
  default: false,
},

    totalMarks: {
      type: Number,
      default: 0,
    },
    testResponse: [],

    // ✅ New fields
    complete_status: {
      type: Boolean,
      default: false, 
    },
    complete_time: {
      type: Number, 
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// ✅ Middleware: auto update complete_status
yogaTestResponseSchema.pre("save", async function (next) {
  if (!this.isModified("complete_time") && !this.isNew) return next();

  try {
    const yogaVideo = await mongoose
      .model("career_growth_yoga")
      .findById(this.yogaId);

    if (yogaVideo && yogaVideo.video_time_duration) {
      const totalDuration = convertToSeconds(yogaVideo.video_time_duration);

      if (this.complete_time >= totalDuration) {
        this.complete_status = true;
      } else {
        this.complete_status = false;
      }
    }

    next();
  } catch (err) {
    next(err);
  }
});

const YogaTestResponseModel = mongoose.model(
  "yoga_test_response",
  yogaTestResponseSchema
);

export default YogaTestResponseModel;

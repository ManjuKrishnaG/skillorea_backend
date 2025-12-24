import mongoose from "mongoose";

const studentTestDetailSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, required: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, required: true },
    chapterId: { type: mongoose.Schema.Types.ObjectId, required: true },
    testId: { type: mongoose.Schema.Types.ObjectId, required: true }, // No unique constraint
    boardId: { type: mongoose.Schema.Types.ObjectId, required: true },
    gradeId: { type: mongoose.Schema.Types.ObjectId, required: true },
    numberOfQuestions: { type: Number, default: 28, required: true },
    startDate: { type: Date, required: true },
    startTime: { type: String, required: true },
    durationTime: { type: Number, default: 60, required: true },
    totalTime : { type : Number, default : 3600, required : true }, // in seconds
    // attemptCount: { type: Number, default: 3, min: 0, max: 3 },
    status: {
      type: Number,
      required: true,
      enum: [1, 2, 3],
      default: 1,
    },
  },
  { timestamps: true }
);

// Ensure no unique index on `testId`
studentTestDetailSchema.index({ testId: 1 }, { unique: false });

const StudentTestDetail = mongoose.model(
  "StudentTestDetail",
  studentTestDetailSchema
);

export default StudentTestDetail;

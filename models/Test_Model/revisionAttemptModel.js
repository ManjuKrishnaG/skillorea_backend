import mongoose from "mongoose";

const RevisionAttemptSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Student",
    required: true,
  },
  attempts: {
    type: Number,
    required: true,
    default: 3,
    min: 0,
    max: 3,
  },
  date: {
    type: Date,
    required: true,
  },
  subjectId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Subject",
    required: true,
  },
});

RevisionAttemptSchema.index({ userId: 1, subjectId: 1, date: 1 }, { unique: true });

const RevisionAttempt = mongoose.model("RevisionAttempt", RevisionAttemptSchema);

export default RevisionAttempt;




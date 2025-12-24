import mongoose from "mongoose";

const subjectSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
  },
  studentGrade: {
    type: String,
    ref: "Grade",
    required: true,
  },
  studentBoarded: {
    type: String,
    ref: "Student_Board",
    required: true,
  },
  studentStream : {
    type : mongoose.Schema.Types.ObjectId,
    ref : "student_stream",
    default : null
  },
  studentGroup : {
    type : mongoose.Schema.Types.ObjectId,
    ref : "student_group",
    default : null
  },
  // schoolName: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
  fileUploadImg: {
    type: String,
    required: true,
  },
  status: {
    type: Number,
    required: true,
    enum: [1, 2, 3],
    default: 1,
  },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
});

export default mongoose.model("Subject", subjectSchema);

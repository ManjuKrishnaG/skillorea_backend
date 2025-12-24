import mongoose from "mongoose";

const pdfItemProgressSchema = new mongoose.Schema({
  pdf_item_id: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },
  read: {
    type: Boolean,
    default: false
  },
  readAt: {
    type: Date
  }
});

const weekProgressSchema = new mongoose.Schema({
  weekNumber: {
    type: Number,
    required: true
  },
  completed: {
    type: Boolean,
    default: false
  },
  pdfs: [pdfItemProgressSchema]
});

const userPdfProgressSchema = new mongoose.Schema({
  student_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Student",
    required: true
  },
  skill_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Career_Growth_SkillDevelopment",
    required: true
  },
  pdf_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Career_Growth_SD_Pdf",
    required: true
  },
  progress: [weekProgressSchema]
}, { timestamps: true });

const PdfProgress = mongoose.model(
  "SkillDevelopmentUserPdfProgress",
  userPdfProgressSchema
);

export default PdfProgress;

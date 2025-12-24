import mongoose from 'mongoose';

const GovernmentExamPdfSchema = new mongoose.Schema(
  {
    government_exam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'career_growth_governmentexams',
      required: true,
    },
    skill_type: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['1', '2', '3'], // 1: Active, 2: Inactive, 3: Deleted
      default: '1',
    },
    government_exam_pdf: {
      type: String, // PDF file path or URL
      required: false,
    },
    year: {
      type: Number,
      required: false,
      validate: {
        validator: function (value) {
          // Ensure the year is a four-digit number (e.g., 2010, 2011)
          return value >= 1000 && value <= 9999;
        },
        message: 'Year must be a valid four-digit number (e.g., 2010, 2011)',
      },
    },
    title: {
      type: String,
      required: false,
    },
  },
  {
    timestamps: true, // Automatically adds createdAt and updatedAt
  }
);

export default mongoose.model('GovernmentExamPdf', GovernmentExamPdfSchema);
// models/GeneralKnowledge.js

import mongoose from 'mongoose';

const GeneralKnowledgepdfSchema = new mongoose.Schema(
  {
    general_knowledge: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Career_Growth_General_Knowledge',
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
    general_knowledge_pdf: {
      type: String, // PDF file path or URL
      required: false,
    },
    year: {
      type: Number,
      required: false,

      },
    },
  {
    timestamps: true, // Automatically adds createdAt and updatedAt
  }
);

export default mongoose.model('GeneralKnowledgepdf', GeneralKnowledgepdfSchema);
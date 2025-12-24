import mongoose from "mongoose";

const { Schema, model } = mongoose;

const customerReportSchema = new Schema({
  ticketId: {
    type: String,
    required: true,
    unique: true,
  },
  name: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
  },
  mobile: {
    type: String,
    required: true,
  },
  issue: {
    type: String,
    required: false,
  },
  message: {
    type: String,
    required: true,
  },
  status: {
    type: Number,
    enum: [1, 2, 3, 4], // 1 open 2 in process 3 resolved 4 deleted
    default: 1,
  },
  reportDateTime: {
    type: String,
    required: true,
  },
  studentId: {
    type: Schema.Types.ObjectId,
    ref: 'Student',
  },
  parentId: {
    type: Schema.Types.ObjectId,
    ref: 'Parent',
  },
  images: {
    type: [String],
    validate: {
      validator: function (value) {
        return value.length <= 5;
      },
      message: 'You can upload a maximum of 5 images.',
    },
    required: false,
  },
  adminComment: {
    type: String
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  resolvedAt: {
    type: Date,
    default: Date.now,
  },
});

export const CustomerReport = model("customerReports", customerReportSchema);
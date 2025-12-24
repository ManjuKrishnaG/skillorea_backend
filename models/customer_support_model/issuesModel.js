import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const issueSchema = new Schema({
  issue: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['1', '2', '3'],
    default: '1'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

export const StudentCustomerIssuse = model('StudentCustomerIssuse', issueSchema);

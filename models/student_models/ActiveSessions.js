import mongoose from 'mongoose';

const ActiveSessionSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true
  },
  sessionId: {
    type: String,
    required: true,
    unique: true
  },
  accessToken: {
    type: String,
    required: true
  },
  refreshToken: {
    type: String,
    required: true
  },
  tokenExpiry: {
    type: Date,
    required: true
  },
  lastActivity : {
    type: Date,
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

export default mongoose.model('ActiveSession', ActiveSessionSchema);
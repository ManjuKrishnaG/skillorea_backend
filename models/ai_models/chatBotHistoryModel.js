import mongoose from "mongoose";

const chatBotHistorySchema = mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Student",
    required: true,
  },
  sessionId: {
    type: String,
    required: true,
  },
  contextTitle: {
    type: String,
    required: true,
  },
  chat: [
    {
      role: { type: String, enum: ["user", "assistant", "system"], required: true },
      message: { type: String, required: true },
      audio_base64 : { type : String, default : null},
      imageUrls: { type: [String], default: null },
      timestamp: { type: Date, default: Date.now },
    },
  ],
  metadata: {
    model: { type: String },
    outputLanguage: { type: String },
    subject : { type : String } 
  },
  chatCount: { type: Number, default: 0 },
  userMessageCount: { type: Number, default: 0 },
  sessionTimestamp: { type: String, default: null },
});

chatBotHistorySchema.index({ userId: 1, sessionId: 1 });

export default mongoose.model("ChatBotHistory", chatBotHistorySchema);

import mongoose from "mongoose";


const NotificationSchema = new mongoose.Schema({
  receiverId: { type: mongoose.Schema.Types.ObjectId, required: true },
  receiverType: {
    type: String,
    enum: ['Student', 'Vendor'],
    required: true
  },
  category: String,
  title: String,
  message: String,
  type: String,
  isRead: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});


export default mongoose.model("notification", NotificationSchema);
import mongoose from "mongoose";

const studentBoardSchema = new mongoose.Schema({
  board_name: {
    type: String,
    required: true,
    unique: true,
  },
  description: {
    type: String,
    required: false, 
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

export default mongoose.model("Student_Board", studentBoardSchema);

import mongoose from "mongoose";

const streamSchema = new mongoose.Schema(
  {
    stream_name: { type: String, required: true }
  },
  { timestamps: true }
);



export default mongoose.model("student_stream", streamSchema);

import mongoose from "mongoose";

const groupSchema = new mongoose.Schema(
  {
    group_name: { type: String, required: true },
    stream_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "student_stream",
      required: true,
    },
  },
  { timestamps: true }
);



export default mongoose.model("student_group", groupSchema);

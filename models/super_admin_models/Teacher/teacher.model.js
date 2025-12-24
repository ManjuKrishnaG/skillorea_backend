import mongoose from "mongoose";

const teacherSchema = new mongoose.Schema(
  {
    cognito_sub:{
      type: String,
      unique: true,
      required: true,
    },
    teacher_id: {
      type: String,
      unique: true,
      required: true,
    },
    teacher_name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    phone_number: { type: String, required: true, unique: true },
    gender: { type: String, required: true },
    grade: { type: String, required: true },
    gradeId: { type: String, required: true },
    subject: { type: String, required: true },
    subjectId: { type: String, required: true },
    board: { type: String, required: true },
    boardId: { type: String, required: true },
    country_id: { type: String, required: true },
    country_name: { type: String, required: true },
    state_id: { type: String, required: true },
    state_name: { type: String, required: true },
    city_id: { type: String, required: true },
    city_name: { type: String, required: true },
    address: { type: String, required: true },
    pincode: { type: String, required: true },
    profile_image: { type: String, required: false },
    status: {
      type: Number,
      enum : [0,1,2],
      default : 1,
    },
  },
  { timestamps: true }
);

export default mongoose.model("Teacher", teacherSchema);

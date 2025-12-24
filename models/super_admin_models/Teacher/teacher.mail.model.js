import mongoose from "mongoose";

const toIST = (date) => {
  const IST_OFFSET = 5.5 * 60 * 60 * 1000; // IST offset in milliseconds
  const istDate = new Date(date.getTime() + IST_OFFSET);
  return istDate;
};

const TeacherRegisterMailSchema = new mongoose.Schema({
  teacher_id: { type: String, required: true },
  teacher_name: { type: String, required: true },
  email: { type: String, required: true },
  sent_at: {
    type: Date,
    default: () => toIST(new Date()), // Default value with IST time
  },
});

// Check if the model already exists before defining it
const teacher_Register_Mail =
  mongoose.models.teacher_Register_Mail ||
  mongoose.model("teacher_Register_Mail", TeacherRegisterMailSchema);

export default teacher_Register_Mail;

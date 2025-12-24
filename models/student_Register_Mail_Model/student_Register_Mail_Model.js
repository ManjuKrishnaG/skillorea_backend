import mongoose from "mongoose";

const toIST = (date) => {
  const IST_OFFSET = 5.5 * 60 * 60 * 1000; // IST offset in milliseconds
  const istDate = new Date(date.getTime() + IST_OFFSET);
  return istDate;
};

const StudentRegisterMailSchema = new mongoose.Schema({
  student_id: { type: String, required: true },
  student_name: { type: String, required: true },
  student_email: { type: String, required: true },
  sent_at: {
    type: Date,
    default: () => toIST(new Date()), // Default value with IST time
  },
});

// Check if the model already exists before defining it
const student_Register_Mail =
  mongoose.models.student_Register_Mail ||
  mongoose.model("student_Register_Mail", StudentRegisterMailSchema);

export default student_Register_Mail;

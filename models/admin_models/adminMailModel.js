import mongoose from "mongoose";

const toIST = (date) => {
  const IST_OFFSET = 5.5 * 60 * 60 * 1000; // IST offset in milliseconds
  const istDate = new Date(date.getTime() + IST_OFFSET);
  return istDate;
};

const AdminRegisterMailSchema = new mongoose.Schema({
  admin_id: { type: String, required: true },
  admin_name: { type: String, required: true },
  email: { type: String, required: true },
  sent_at: {
    type: Date,
    default: () => toIST(new Date()), // Default value with IST time
  },
});

// Check if the model already exists before defining it
const admin_Register_Mail =
  mongoose.models.student_Register_Mail ||
  mongoose.model("admin_Register_Mail", StudentRegisterMailSchema);

export default admin_Register_Mail;

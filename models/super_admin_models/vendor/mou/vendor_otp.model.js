import mongoose from "mongoose";

const vendorOtpSchema = new mongoose.Schema({
  mobile_no: {
    type: String,
    required: true,
  },
  otp: {
    type: String,
    required: true,
  },
  expiresAt: {
    type: Date,
    required: true,
  }
}, { timestamps: true });

export default mongoose.model("VendorOtp", vendorOtpSchema);

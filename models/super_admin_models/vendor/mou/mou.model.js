import mongoose from "mongoose";

const mouSchema = new mongoose.Schema(
  {
    cognito_sub: { type: String, required: true, unique: true },
    sports_type: {
      type: [String],
      default: [],
    }
    ,
    date: { type: String, required: true },
    organization: { type: String, required: false },
    academy_name: { type: String, required: true },
    signingAuthority_Name: { type: String, required: true },
    designation: { type: String, required: true },
    mobile_number: { type: String, required: true },
    email: { type: String, required: true },
    password: { type: String, required: true },
    address: { type: String, required: true },
    refered_by_name: { type: String, required: false },
    refered_by_academyname: { type: String, required: false },
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      required: false,
    },
    vendor_status: { type: Number },
    profile_image: { type: String, required: true },
    shop_time: { type: Boolean, default: false },
    pdf_link: { type: String, required: false },
    is_password_reset: { type: Boolean, default: false, required: false },
    wallet_amount: { type: Number, default: 0, required: false },
  },
  { timestamps: true }
);

export default mongoose.model("vendor_mou", mouSchema);
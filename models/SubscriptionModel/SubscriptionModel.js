// models/Subscription.js
import mongoose from "mongoose";

const subscriptionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    student_mobile_number: { type: String, required: true },
    parent_mobile_number: { type: String, required: true },
    address: { type: String, required: true },
    country: { type: String, required: true },
    state: { type: String, required: true },
    city: { type: String, required: true },
    zipcode: { type: String, required: true },
    bank_account_number: { type: String, required: true },
    ifsc_code: { type: String, required: true },
    branch_location: { type: String, required: true },
    pan_number: { type: String, required: true },
    pan_image_front: { type: String, required: true },
    pan_image_back: { type: String, required: true },
    aadhaar_number: { type: String, required: true },
    aadhaar_image_front: { type: String, required: true },
    aadhaar_image_back: { type: String, required: true },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "inactive",
    },
  },
  { timestamps: true }
);

const Subscription = mongoose.model("Subscription", subscriptionSchema);

export default Subscription;

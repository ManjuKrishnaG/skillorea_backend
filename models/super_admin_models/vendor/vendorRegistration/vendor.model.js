import mongoose from "mongoose";

const vendorSchema = new mongoose.Schema(
  {
    cognito_sub : { type: String, required: true, unique: true },
    vendor_name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    mobile_number: { type: String, required: true, unique: true },
    academic_name: { type: String, required: true },
    country_id: { type: String, required: true },
    country_name: { type: String, required: true },
    state_id: { type: String, required: true },
    state_name: { type: String, required: true },
    city_id: { type: String, required: true },
    city_name: { type: String, required: true },
    address: { type: String, required: true },
    locality: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Locality', 
      required: true
    },
    pincode: { type: String, required: true },
    vendor_status: { type: String, required: true },
    emailVerified: { type: Boolean, default: false },
    approved_status: { type: Number, enum: [1, 2, 3], default: 1 },
    shop_time: { type: Boolean, default: false },
    profile_image: { type: String },
    mobileVerified: { type: Boolean, default: false },
    user_confirmation : { type : Boolean, default : false},
    service_options: { type: Number, enum: [0, 1, 2, 3], default: 0 }

  },
  { timestamps: true }
);

export default mongoose.model("Vendor", vendorSchema);

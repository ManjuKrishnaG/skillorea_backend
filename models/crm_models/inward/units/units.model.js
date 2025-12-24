import mongoose from "mongoose";

// email: { type: String, unique: true, sparse: true },
const UnitSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },    
    email: { type: String},
    phone_number: { type: String },
    date: { type: Date },
    reference: { type: String },
    units: { type: Number },
    amount: { type: Number },
    country_id: { type: String, required: true },
    country_name: { type: String, required: true },
    state_id: { type: String, required: true },
    state_name: { type: String, required: true },
    city_id: { type: String, required: true },
    city_name: { type: String, required: true },
    address: { type: String },
    pincode: { type: String },
    locality: { type: String },
    locality_name: { type: String },
    unit_status: {
      type: Number,
      enum: [1, 2, 3], // 1: active, 2: inactive, 3: deleted
      default: 1,
    },
  },
  { timestamps: true }
);

const Unit = mongoose.model("investorUnits", UnitSchema);

export default Unit;

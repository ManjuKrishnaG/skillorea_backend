import mongoose from "mongoose";
 
const localitySchema = new mongoose.Schema(
  {
    locality_name: { type: String, required: true, unique: true },
    city_id: { type: mongoose.Schema.Types.ObjectId, ref: "cities" },
    pincode: { type: String, required: true },
    status: { type: Number, enum: [1, 2], default: 1 },
  },
  { timestamps: true }
);
 
export default mongoose.model("Locality", localitySchema);
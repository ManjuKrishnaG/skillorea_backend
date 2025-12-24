import mongoose from "mongoose";

const SpecialitySchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    speciality_icon: { type: String },
    speciality_status: {
      type: Number,
      enum: [1, 2, 3], // 1: active, 2: inactive, 3: deleted
      default: 1,
    },
  },
  { timestamps: true }
);

const Speciality = mongoose.model("doctorSpeciality", SpecialitySchema);

export default Speciality;

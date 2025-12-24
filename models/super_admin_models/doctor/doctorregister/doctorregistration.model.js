import mongoose from "mongoose";

const DoctorregistrationSchema = new mongoose.Schema(
  {
    cognito_sub : { type: String, unique: true },
    doctor_name: { type: String },
    doctor_id: { type: String, unique: true },
    profile_image: { type: String },
    email: { type: String, unique: true },
    isActive: { type: Boolean, default: false },
    gender: { type: String },
    password: { type: String },
    mobile_number: { type: String, unique: true },
    about : {
      type : String,
    },
    clinic_name: { type: String },
    country_id: { type: String },
    country_name: { type: String },
    state_id: { type: String },
    state_name: { type: String },
    city_id: { type: String },
    city_name: { type: String },
    locality: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Locality',
    },
    address: { type: String },
    pincode: { type: String },
    landmark: { type: String },
    doctor_experience: { type: String },
    doctor_qualification: { type: String },
    doctor_speciality : {
      type : mongoose.Schema.Types.ObjectId,
      ref : "doctorSpeciality",
    },
    availableTime : { 
      from : {
        type : String,
      },
      to : {
        type : String,
      }
    },
    slot : {
      type: mongoose.Schema.Types.ObjectId,
      ref : "doctorSlot"
    },
    language: { type: [String] },
    clinic_status: { type: Number, default: 1, enum: [1, 2] },
    doctor_reg_status: { type: Number, default: 1, enum: [1, 2, 3] }, // 1 = active, 2 = inactive, 3 = deleted
    emailVerified : { type : Boolean, default : false },
    approved_status: { type: Boolean},
    available_days: { type: Array, required: true },

    profileUpdated : {
      type : Boolean,
      default : false
    }
  },
  { timestamps: true }
);

const Doctorregistration = mongoose.model("doctorRegistration", DoctorregistrationSchema);

export default Doctorregistration;

import mongoose from "mongoose";

// Define the schema for Super Admin user
const superAdminSchema = new mongoose.Schema({
  cognito_sub:{
    type: String,
    unique: true,
    required: true,
  },
  superadmin_id: {
    type: String,
    unique: true,
    required: true,
  },
  superadminname: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
  },
  mobile_number: {
    type: String,
    required: true,
  },
  gender: {
    type: String,
    required: true,
  },
  password: {
    type: String,
    required: true,
  },
    profile_image: {
    type: String,
    default: null, 
  },
  role_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Roles",
    required: true,
  },
  profile_image:{ type: String, required: false},
  emailVerified: { type: Boolean, default: false },
  mobileVerified: { type: Boolean, default: false },
  user_confirmation : { type : Boolean, default : false}
});

// Create the model with the new name 'SuperAdmin'
const SuperAdmin = mongoose.model("SuperAdmin", superAdminSchema);

export default SuperAdmin;

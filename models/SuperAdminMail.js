import mongoose from "mongoose";

const SuperAdminMailSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  mail: {
    type: String,
    required: true,
  },
  superadmin_id: {
    type: String,
    required: true,
    unique: true,
  },
});

const SuperAdminMail = mongoose.model("SuperAdminMail", SuperAdminMailSchema);
export default SuperAdminMail;

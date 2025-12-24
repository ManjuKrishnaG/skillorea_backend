import mongoose from "mongoose";

const RegisterSchema = new mongoose.Schema(
    {
    cognito_sub : { type: String, required: true, unique: true },
    name : { type: String, required: true},
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    mobile_number: { type: String, required: true, unique: true },
    emailVerified: { type: Boolean, default: false },
    profile_image: { type: String, default: null },
    status: { type: String, default: "1" },
    },
    { timestamps: true }  
    
)


export default mongoose.model("crm_register_details", RegisterSchema);
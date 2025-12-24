import mongoose from "mongoose";
const time12hrRegex = /^(0[1-9]|1[0-2]):([0-5][0-9]):([0-5][0-9]) ?(AM|PM)$/i;

const vendorclubSchema = new mongoose.Schema(
  {
    vendor_id: { type: mongoose.Schema.Types.ObjectId, ref: "vendor_mou", required: true },
    branch_id:{ type: mongoose.Schema.Types.ObjectId, ref: "Branch", required: true },
    category_id: { type: mongoose.Schema.Types.ObjectId, ref: "gamemaincategory", required: true }, // new field
    subcategory_id: { type: mongoose.Schema.Types.ObjectId, ref: "gameSubCategory", required: true }, // new field
    description: { type: String, required: true }, // renamed from club_description
    max_participants:{type:Number,required: true},
    amenities: { type: Array, required: true }, // make sure it's stored as array of strings
    academy_image:{ type: String, required: true },
    academy_sub_images: {type: Array}, // new field
    academic_status: { type: String, default:1 }, // new field
  },
  { timestamps: true }
);

export default mongoose.model("Vendorclub", vendorclubSchema);

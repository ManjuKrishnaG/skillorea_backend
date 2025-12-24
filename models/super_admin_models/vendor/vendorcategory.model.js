import mongoose from "mongoose";

const CategorySchema = new mongoose.Schema(
  {
    category_name: { type: String, required: true,unique: true},
    category_image: { type: String},
  },
  { timestamps: true } 
);

const mainCategory = mongoose.model("gamemaincategory", CategorySchema);

export default mainCategory;

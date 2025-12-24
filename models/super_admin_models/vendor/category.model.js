import mongoose from "mongoose";

const subCategorySchema = new mongoose.Schema(
  {
    category_id: {type: mongoose.Schema.Types.ObjectId, ref: "gamemaincategory" },
    subcategory_name: { type: String, required: true },
    subcategory_image: { type: String}, 
    banner_image: { type: Array}
  },
  { timestamps: true } 
);

const Category = mongoose.model("gameSubCategory", subCategorySchema);

export default Category;

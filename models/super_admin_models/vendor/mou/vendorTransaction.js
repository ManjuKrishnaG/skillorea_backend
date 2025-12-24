import mongoose from "mongoose";

const VendorTransactionSchema = new mongoose.Schema({
  academy_id: { type: mongoose.Schema.Types.ObjectId, ref: "Academy", required: true },
  branch_id: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", required: true },
  vendor_mou_id: { type: mongoose.Schema.Types.ObjectId, ref: "VendorMou", required: true },
  category_id: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true },
  subcategory_id: { type: mongoose.Schema.Types.ObjectId, ref: "SubCategory", required: true },
  location: { type: mongoose.Schema.Types.ObjectId, ref: "Locality", required: true },
  booking_id: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true },
  amount: { type: Number, required: true, default: 75 },
  createdAt: { type: Date, default: Date.now }
});

export default mongoose.model("VendorTransaction", VendorTransactionSchema);

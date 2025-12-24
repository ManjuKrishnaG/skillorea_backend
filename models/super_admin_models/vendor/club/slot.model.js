import mongoose from 'mongoose';
const { Schema } = mongoose;

const SlotTimeSchema = new Schema({
  vendor_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vendor',
    required: true
  },
  subcategory_id: { type: mongoose.Schema.Types.ObjectId, ref: "gameSubCategory", required: true },
  academy_id:{ type: mongoose.Schema.Types.ObjectId, ref: "vendorclub", required: true },
    branch_id: { type: mongoose.Schema.Types.ObjectId, required: true },
  date: {
    type: String
  },
  start_time: {
    type: String, 
    required: true
  },
  end_time: {
    type: String,
    required: true
  },
  slot_status: {
    type: String,
    default: 1
  },
  cancel_reason:{
    type: String,
  },
  created_at: {
    type: Date,
    default: Date.now
  }
});


const Slot = mongoose.model('vendoracademyslottime', SlotTimeSchema);
export default Slot;
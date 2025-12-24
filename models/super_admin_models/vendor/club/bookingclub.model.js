import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema({
  booking_id: { type: String, unique: true },
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    slotId: { type: mongoose.Schema.Types.ObjectId, ref: "Slot", required: true },
  vendor_id: { type: mongoose.Schema.Types.ObjectId, ref: 'vendor_mou', required: true },
  user_phone_number:{ type: String, required: true },
  academy_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendorclub', required: true },
  slot_time: { type: String, required: true },
  booking_date: { type: String, required: true },
  status: { type: Number, enum: [0, 1, 2], default: 0 }, // 0: pending, 1: confirmed, 2: cancelled
  payment_status: { type: Number, enum: [0, 1, 2], default: 0 }, // 0: pending, 1: paid, 2: failed
  locality: { type: mongoose.Schema.Types.ObjectId, ref: "Locality" },
  subcategory_id: { type: mongoose.Schema.Types.ObjectId, ref: "gameSubCategory" },
  booking_status: { type: Number, enum: [0, 1, 2, 3], default: 0 },
  otp_sent: { type: Boolean, default: false },
  otp:{type: Number, default: 1},
  otp_verified:{type: Number, default: 1},
  revenue: { type: Number, default: 0 }
}, {
  timestamps: true 
});

// Middleware to generate `booking_id` before saving
bookingSchema.pre('save', async function (next) {
  if (!this.booking_id) {
    this.booking_id = await generateBookingId();
  }
  next();
});

const Booking = mongoose.model('game_Booking', bookingSchema);
export default Booking;
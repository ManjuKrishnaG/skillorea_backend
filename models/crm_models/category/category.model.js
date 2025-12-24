import mongoose from "mongoose";
const { Schema } = mongoose;

const Expense_CategorySchema = new Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    unique: true
  },
  status: {
    type: Number, // Changed from String to Number to match enum values
    enum: [1, 2, 3], // 1: Active, 2: Inactive, 3: Deleted
    default: 1
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update the updatedAt field on save
Expense_CategorySchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Create the model from the schema and export it
const expense_category = mongoose.model('expense_category', Expense_CategorySchema);
export default expense_category;
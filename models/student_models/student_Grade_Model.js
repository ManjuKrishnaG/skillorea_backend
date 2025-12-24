import mongoose from "mongoose";

const gradeSchema = new mongoose.Schema(
  {
    grade_name: {
      type: String,
      required: true,
      // unique: true, // Ensure no duplicate grade names
      // enum: ["6th standard", "7th standard", "8th standard", "9th standard", "10th standard", "11th standard", "12th standard"], // Predefined grade levels
    },
    description: {
      type: String,
      required: false, // Optional field for additional details about the grade
    },
    status: {
      type: Number,    
      enum: [1, 2, 3], 
      default: 1,
    },
    created_at: { type: Date, default: Date.now },
    updated_at: { type: Date, default: Date.now },
  }
);

// Middleware to update `updated_at` before saving
gradeSchema.pre("save", function (next) {
  this.updated_at = Date.now();
  next();
});

export default mongoose.model("Grade", gradeSchema);

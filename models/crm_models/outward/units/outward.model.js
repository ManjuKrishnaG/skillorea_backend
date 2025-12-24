import mongoose from "mongoose";


const OutwardSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true
  },

  email: {
    type: String,
    required: [true, 'Email is required'],
    trim: true,
    lowercase: true,
    match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email']
  },

  phone_number: {
    type: String,
    required: [true, 'Phone number is required'],
    trim: true
  },

  date: {
    type: Date,
    required: [true, 'Date is required'],
    default: Date.now
  },

  category_id: {
    type: String,
    required: [true, 'Category id is required'],
    default: Date.now
  },

  category_name: {
    type: String,
    required: [true, 'Category name is required'],
    default: Date.now
  },

  other_category_name: {
    type: String,
    required: [false, 'Category name is required'],
    default: Date.now
  },

  // purpose_of_sell: {
  //   type: String,
  //   required: [true, 'Purpose of sell is required'],
  //   trim: true
  // },
  
  description: {
    type: String,
    required: [false, 'description is required'],
    trim: true
  },

  remarks: {
    type: String,
    required: [false, 'remark is required'],
    trim: true
  },  

  amount: {
    type: Number,
    required: [true, 'Amount is required'],
    min: [0, 'Amount cannot be negative']
  },

  outward_status: {
    type: Number,
    enum: [1, 2, 3], // 1: active, 2: inactive, 3: deleted
    default: 1,
  },
}, {
  timestamps: true
});

const outwardModel = mongoose.model('Outward', OutwardSchema);

export default outwardModel;
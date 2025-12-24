import mongoose from "mongoose";

const AdminSchema = new mongoose.Schema({
  cognito_sub: {
    type: String,
    unique: true,
    required: true,
  },
  admin_id: {
    type: String,
    unique: true,
    required: true,
  },
  adminname: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email']
  },
  phone_number: {
    type: String,
    required: true,
  },
  country_id: { 
    type: String, 
    required: true 
  },
  country_name: { 
    type: String, 
    required: true 
  },
  state_id: { 
    type: String, 
    required: true 
  },
  state_name: { 
    type: String, 
    required: true 
  },
  city_id: { 
    type: String, 
    required: true 
  },
  city_name: { 
    type: String, 
    required: true 
  },
  address: {
    type: String,
    required: true,
    trim: true
  },
  pincode: {
    type: String,
    required: true,
    trim: true
  },
  password: {
    type: String,
    required: true,
    select: false
  },

role_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Roles",
    required: true,
  },

  status: {
    type: String,
    required: true,
    enum: ["1", "2"],
    default: "1"
  },
  emailVerified: { 
    type: Boolean, 
    default: false 
  },
  mobileVerified: { 
    type: Boolean, 
    default: false 
  },
  user_confirmation: { 
    type: Boolean, 
    default: false 
  },
  temporary_password: {
    type: Boolean,
    default: true
  },
  last_password_change: {
    type: Date,
    default: Date.now
  },
  profileImage: {
    type: String,
    default: null,
  },
}, {
  timestamps: true,
   strictPopulate: false,
  toJSON: {
    virtuals: true,
    transform: function(doc, ret) {
      delete ret.password;
      delete ret.__v;
      return ret;
    }
  },
  toObject: {
    virtuals: true,
    transform: function(doc, ret) {
      delete ret.password;
      delete ret.__v;
      return ret;
    }
  }
});




AdminSchema.pre('save', function(next) {
  if (this.admin_id) {
    this.admin_id = this.admin_id.toUpperCase();
  }
  next();
});

const Admin = mongoose.model("Admin", AdminSchema);

export default Admin;
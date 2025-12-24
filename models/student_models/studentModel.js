import moment from "moment-timezone";
import mongoose from "mongoose";

const getCurrentIST = () => {
  const now = new Date();
  const istOffset = 5.5 * 60 * 60 * 1000;
  return new Date(now.getTime() + istOffset);
};


const instructionSchema = mongoose.Schema({
  name: { type: String },
  listened : { type: Boolean, default: false }
});


const student_register_Schema = new mongoose.Schema({
  cognito_sub: { type: String, required: true, unique: true },
  student_id: { type: String, required: true, unique: true },
  skillorea_rollno: { type: String, required: true, unique: true },
  student_first_name: { type: String, required: true },
  student_last_name: { type: String, required: true },
  student_email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: { type: String, required: true },
  student_grade_id: { type: String, required: false },
  student_grade_name: { type: String, required: false },
  student_board_id: { type: String, required: false },
  student_board_name: { type: String, required: false },
  student_mobile_number: { type: String, required: true, unique: true },
  parent_email: {
    type: String,
    required: false,
    lowercase: true,
    trim: true
  },
  parent_mobile_number: { type: String, required: false },
  role_id: { type: String, ref: "Roles", required: false },
  country_id: { type: String, required: false },
  country_name: { type: String, required: false },
  state_id: { type: String, required: false },
  state_name: { type: String, required: false },
  city_id: { type: String, required: false },
  city_name: { type: String, required: false },
  school_id: { type: String, required: false },
  school_name: { type: String, required: false },
  langCode: { type: String, default: "en" },
  langName: { type: String, default: "English" },
  student_profile_img: { type: String, required: false },
  emailVerified: { type: Boolean, default: true },
  mobileVerified: { type: Boolean, default: false },
  user_confirmation: { type: Boolean, default: false },
  country_mobile_number: { type: String, required: false },
  student_other_details_status: { type: Boolean, default: false },
  gender: { type: String },
  point_history: [{
    points: { type: Number, required: true },
    type: { type: String, required: true },
    date: { type: Date, default: Date.now },
    description: { type: String, required: true }
  }],
  // medium: {
  //   type: String,
  //   required: false,
  //   enum: ["English Medium", "Tamil Medium"],
  // },
  terms_and_conditions: { type: Boolean, required: true },
  status: {
    type: Number,
    required: true,
    enum: [1, 2, 3, 4],
    default: 1,
  },
  last_active: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
  delete_requested: { type: Boolean, default: false },
  // OTP Fields
  otp: { type: String, required: false },
  otp_expiration: { type: Date, required: false },
  otp_verified: { type: Boolean, default: false },
  token: { type: String, required: false },
  token_expiration: { type: Date, required: false },
  created_at: { type: Date },
  // Referral Fields
  stream_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "student_stream",
    required: false,
  },
  group_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "student_group",
    required: false,
  },
  // trail_period: {
  //   start_date: {
  //     type: Date,
  //     default: null
  //   },
  //   end_date: {
  //     type: Date,
  //     default: null
  //   },
  //   remaining: {
  //     days: { type: Number, default: 0 },
  //     hours: { type: Number, default: 0 },
  //     minutes: { type: Number, default: 0 }
  //   },
  //   last_three_days: {
  //     type: Boolean,
  //     default: false
  //   }
  // },

  instructions : [instructionSchema],
   
  // subscription_renewal: {
  //   type: Boolean,
  //   default: false
  // },

  subscription: {
    package_name : {
      type : String,
      enum : ["Skillorea Hub"],
    },
    is_active: {
      type: Boolean,
      default: false
    },
    start_date: {
      type: Date,
      default: null
    },
    end_date: {
      type: Date,
      default: null
    },
    renewal_required: {
      type: Boolean,
      default: false
    },
    // last_30_days: {
    //   type: Boolean,
    //   default: false
    // },
    // last_15_days: {
    //   type: Boolean,
    //   default: false
    // },
    // last_1_day: {
    //   type: Boolean,
    //   default: false
    // }
  }
});

student_register_Schema.virtual("subscription_remaining_days").get(function () {
  if (!this.subscription || !this.subscription.end_date) return 0;

  const now = moment.tz("Asia/Kolkata");
  const end = moment.tz(this.subscription.end_date, "Asia/Kolkata");

  const diff = end.diff(now, "days", true);
  return Math.max(Math.ceil(diff), 0);
});
student_register_Schema.virtual('register_date').get(function() {
  if (!this.created_at) return null;
  const date = new Date(this.created_at);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}:${month}:${year}`;
});




student_register_Schema.virtual('register_time').get(function() {
  if (!this.created_at) return null;
  const date = new Date(this.created_at);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
});

student_register_Schema.set('toJSON', { virtuals: true });

student_register_Schema.pre("save", function (next) {
  const currentIST = getCurrentIST();
  if (!this.created_at) {
    this.created_at = currentIST;
  }
  this.updated_at = currentIST;
  next();
});

export default mongoose.model("Student", student_register_Schema);
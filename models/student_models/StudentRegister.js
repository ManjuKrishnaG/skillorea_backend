// import mongoose from "mongoose";

// const getCurrentIST = () => {
//   const now = new Date();
//   const istOffset = 5.5 * 60 * 60 * 1000;
//   return new Date(now.getTime() + istOffset);
// };

// const student_register_Schema = new mongoose.Schema({
//   cognito_sub: { type: String, required: true, unique: true },
//   student_id: { type: String, required: true, unique: true },
//   student_name: { type: String, required: true },
//   student_last_name: { type: String, required: false },
//   student_email: { type: String, required: true, unique: true },
//   password: { type: String, required: true },
//   student_grade_id: { type: String, required: false },
//   student_grade_name: { type: String, required: false },
//   student_board_id: { type: String, required: false },
//   student_board_name: { type: String, required: false },
//   student_mobile_number: { type: String, required: true, unique: true },
//   parent_email: { type: String, required: false },
//   parent_mobile_number: { type: String, required: false },
//   role_id: { type: String, ref: "Roles", required: false },
//   country_id: { type: String, required: false },
//   country_name: { type: String, required: false },
//   state_id: { type: String, required: false },
//   state_name: { type: String, required: false },
//   city_id: { type: String, required: false },
//   city_name: { type: String, required: false },
//   school_id: { type: String, required: false },
//   school_name: { type: String, required: false },
//   langCode: { type: String, default: "en" },
//   langName: { type: String, default: "English" },
//   student_profile_img: {
//     type: String,
//     required: false,
//   },
//   emailVerified: { type: Boolean, default: false },
//   mobileVerified: { type: Boolean, default: false },
//   student_other_details_status: { type: Boolean, default: false },
//   gender: {
//     type: String,
//     // enum: ["Male", "Female"],
//   },
//   medium: {
//     type: String,
//     required: false,
//     enum: ["English Medium", "Tamil Medium"],
//   },
//   terms_and_conditions: { type: Boolean, required: true },
//   status: {
//     type: Number,
//     required: true,
//     enum: [1, 2, 3, 4],
//     default: 1,
//   },

//   last_active: { type: Date, default: Date.now },
//   updated_at: { type: Date, default: Date.now },

//   delete_requested: {
//     type: Boolean,
//     default: false
//   },


//   // OTP Fields
//   otp: { type: String, required: false },
//   otp_expiration: { type: Date, required: false },
//   otp_verified: { type: Boolean, default: false },


//   token: { type: String, required: false },
//   token_expiration: { type: Date, required: false },


//   created_at: { type: Date },
//   updated_at: { type: Date },
// });

// student_register_Schema.pre("save", function (next) {
//   const currentIST = getCurrentIST();

//   if (!this.created_at) {
//     this.created_at = currentIST;
//   }
//   this.updated_at = currentIST;
//   next();
// });

// export default mongoose.model("Student_register", student_register_Schema);

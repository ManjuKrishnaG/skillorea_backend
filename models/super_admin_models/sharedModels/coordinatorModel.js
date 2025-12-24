import mongoose from "mongoose";

const coordinatorSchema = new mongoose.Schema({
  cognito_sub: {
    type: String,
    required: true,
    unique: true,
  },

  teacher_name: {
    type: String,
    required: true,
    trim: true,
  },

  gender: {
    type: String,
    enum: ['Male', 'Female', 'Other'],
    required: false,
  },

  // designation: {
  //   type: String,
  //   required: true,
  // },
  
  board : {
    type : mongoose.Schema.Types.ObjectId,
    ref : "Student_Board",
    required : true
  },

  teacher_mobile: {
    type: String,
    required: true,
    match: [/^[0-9]{10}$/, 'Please enter a valid 10-digit mobile number'],
  },
  teacher_email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    match: [/\S+@\S+\.\S+/, 'Please use a valid email address'],
  },

  role: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Roles',
    required: [true, 'Role is required']
  },

  address : {
    type : String,
    required : true
  },

  status: {
    type: Number,
    enum: [1, 2, 3],
    default: 1
  },
  profileImage: {
    type: String,
    default: '',
  },
  tempPassword: {
    type: String
  },
  password: {
    type: String
  }

})

const CoordinatorModel = mongoose.model("coordinatorModel", coordinatorSchema)
export default CoordinatorModel
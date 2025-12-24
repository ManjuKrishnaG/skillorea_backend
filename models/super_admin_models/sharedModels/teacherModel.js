import mongoose from 'mongoose';

const teacherSchema = new mongoose.Schema({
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
  dateOfBirth: {
    type: Date,
    required: true,
  },
  dateOfJoining: {
    type: Date,
    required: true,
  },
  department: {
    type: String,
    required: true,
  },
  designation: {
    type: String,
    required: true,
  },
  address: {
    type: String,
    required: true,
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
  status: {
    type: Number,
    enum: [1, 2, 3],
    default: 1
  },
  profileImage: {
    type: String,
    default: '',
  },
  tempPassword : {
    type : String
  },
  password : {
    type : String
  },
  board : {
    type : mongoose.Schema.Types.ObjectId,
    ref: "Student_Board"
  },
  zoomUserId: { type: String, default: null },
  zoomUserType: { type: Number, default: null },
  hasZoomLicense: { type: Boolean, default: false },
  medium: {
    type: String,
    enum: ["English Medium", "Tamil Medium"],
    default: "English Medium",
    required: false
  },
  subjectHandled: [
    {
      grade: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Grade"
      },
      subject: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Subject'
      }]
    }
  ]

}, {
  timestamps: true,
});


const TeacherRegister = mongoose.models.TeacherRegister || mongoose.model('TeacherRegister', teacherSchema);
export default TeacherRegister;
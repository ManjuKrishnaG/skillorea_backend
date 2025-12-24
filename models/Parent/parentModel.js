import mongoose from 'mongoose';

const parentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
    },
    mobile: {
      type: String,
      required: true,
      unique: true,
    },
    cognito_sub: {
      type: String,
      required: true,
      unique: true, // Ensures one parent per Cognito user
    },
    role: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Roles',
      required: true,
    },
    confirmed: {
      type: Boolean,
      default: false,
    },
    lastOtpSentAt: {
      type: Date,
      default: Date.now,
    },
    profileImage: {
      type: String,
      default: null,
    },
    linkedStudents: [
      {
        studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student' },
        studentName: String,
        studentEmail: String,
        studentPhone: String,
        selected : {
          type : Boolean,
          default : false
        }
      },
    ],
  },
  {
    timestamps: true,
  }
);



export default mongoose.model('Parent', parentSchema);
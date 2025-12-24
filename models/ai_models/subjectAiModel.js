import mongoose from "mongoose";

const subject_ai_schema = new mongoose.Schema({
    boardName : {
        type : String,
        required : true
    },
  subjectName: {
    type: [String],
    required: true
  },
  gradeName: {
    type: String,
    required: true
  },
  status: {
    type: Boolean,
    default: true
  }
});


export const subject_ai_model = mongoose.model("subject_ai_model", subject_ai_schema)
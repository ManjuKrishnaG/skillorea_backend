import mongoose from "mongoose";
 
const sessionSchema = new mongoose.Schema({
  startTime: { type: Date, required: true },
  endTime: { type: Date, required: true },
}, { _id: false });
 
const dateSessionsSchema = new mongoose.Schema({
  [String]: [sessionSchema]
}, { _id: false });
 
const teacherActivitySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "TeacherRegister", required: true, unique: true },
  dates: {
    type: Map,
    of: [sessionSchema],
    default: {}
  }
});
 
 
export default mongoose.model("TeacherActivityModel", teacherActivitySchema);
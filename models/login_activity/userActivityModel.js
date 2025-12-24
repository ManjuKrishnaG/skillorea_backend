// models/UserActivityLog.js
import mongoose from "mongoose";

const sessionSchema = new mongoose.Schema({
  startTime: { type: Date, required: true },
  endTime: { type: Date, required: true },
}, { _id: false });

const dateSessionsSchema = new mongoose.Schema({
  [String]: [sessionSchema]
}, { _id: false });

const userActivityModelSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, unique: true },
  dates: {
    type: Map,
    of: [sessionSchema],
    default: {}
  }
});


export default mongoose.model("UserActivityModel", userActivityModelSchema);

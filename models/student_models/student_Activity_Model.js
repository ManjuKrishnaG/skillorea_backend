import mongoose from "mongoose";
import moment from "moment-timezone";

const studentActivitySchema = new mongoose.Schema({
  student_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Student",
    required: true,
  },
  login_time: { type: Date }, 
  logout_time: { type: Date },
  duration: { type: String },
});

studentActivitySchema.pre("save", function (next) {
  if (this.login_time) {
    this.login_time = moment.tz(this.login_time, "Asia/Kolkata").toDate();
  }
  if (this.logout_time) {
    this.logout_time = moment.tz(this.logout_time, "Asia/Kolkata").toDate();
  }


  if (this.login_time && this.logout_time) {
    const duration = moment.duration(moment(this.logout_time).diff(moment(this.login_time)));
    const hours = String(duration.hours()).padStart(2, "0");
    const minutes = String(duration.minutes()).padStart(2, "0");
    const seconds = String(duration.seconds()).padStart(2, "0");
    this.duration = `${hours}:${minutes}:${seconds}`;
  }

  next();
});

export default mongoose.model("StudentActivity", studentActivitySchema);




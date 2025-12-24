import mongoose from "mongoose";

const audioProgressSchema = new mongoose.Schema({
    student_id: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    skill_id: { type: mongoose.Schema.Types.ObjectId, ref: "career_growth_skilldevelopment", required: true },
    audio_id: { type: mongoose.Schema.Types.ObjectId, ref: "Career_Growth_SD_Audio", required: true },
    hear_status: { type: Number, default: 0 }, 
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

 const audio_ProgressModel = mongoose.model("audioProgress", audioProgressSchema);

export default audio_ProgressModel;

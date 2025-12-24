import mongoose from "mongoose";

const audioSchema = new mongoose.Schema({
  audio_title: {
    type: String,
    required: true,
  },
  skill_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "SkillDevelopment", 
    required: true, 
  },
  audio: {
    type: String
  }
});

 const Audio = mongoose.model("Career_Growth_SD_Audio", audioSchema);
 export default Audio;

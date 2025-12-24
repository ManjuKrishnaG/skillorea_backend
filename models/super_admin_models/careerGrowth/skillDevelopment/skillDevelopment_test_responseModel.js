import mongoose from "mongoose";

const skillDevelopmentTestResponse = new mongoose.Schema({
    studentId : {
        type: mongoose.Schema.Types.ObjectId,
        ref : "Student",
        required: true,
    },
    skillId : {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Career_Growth_SkillDevelopment",
        required: true,
    },
    isCompleted : {
        type: Boolean,
        default: false
    },
    obtainedMarks : {
        type: Number,
        default: 0
    },
    totalMarks : {
        type: Number,
        default: 0
    },
    testResponse : [],
    createdAt: {
        type: Date,
        default: Date.now,
    },
    updatedAt: {
        type: Date,
        default: Date.now,
    }
},
{
    timestamps: true
})

const SkillDevelopmentTestResponse = mongoose.model("Skill_Development_Test_Response", skillDevelopmentTestResponse);

export default SkillDevelopmentTestResponse
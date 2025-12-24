import mongoose from "mongoose";

const skillDevelopmentContentAccessSchema = new mongoose.Schema({
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
        required: true
    },
    skillId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Career_Growth_SkillDevelopment",
        required: true
    },
    enrollment: {
        type: Date,
        default: Date.now
    },
    courseStartDate: {
        type: Date,
        default: Date.now
    },
    status: {
        type: String,
        enum: ['enrolled', 'active', 'completed', 'paused'],
        default: 'enrolled'
    },
    pdfAccess : [{
        pdfId : {
            type : mongoose.Schema.Types.ObjectId,
            ref : "Career_Growth_SkillDevelopment_PDF",
            required : true
        },
        weekNumber : {
            type : Number,
            required : true
        },
        pdfItemId : {
            type : mongoose.Schema.Types.ObjectId,
            required : true
        },
        pdfOrder: {
            type: Number,
            required: true
        },
        isUnlocked: {
            type: Boolean,
            default: false
        },
        unlockedAt: {
            type: Date,
            default: null
        }
    }],
    lastAccessedDate: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

skillDevelopmentContentAccessSchema.index({ studentId: 1, skillId: 1 }, { unique: true });
skillDevelopmentContentAccessSchema.index({ "pdfAccess.pdfId": 1, "pdfAccess.pdfItemId": 1 });

const skill_development_content_model = mongoose.model("skill_development_content_access", skillDevelopmentContentAccessSchema);

export default skill_development_content_model;
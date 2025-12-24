import mongoose from "mongoose";

const pdfItemSchema = new mongoose.Schema({
    pdf_name: {
        type: String,
        required: true,
    },
    pdf_url: {
        type: String,
        required: true,
    },
    skillvideo: {
        type: String,
        required: true,
    
    },
    skillvideoDescription: {
        type: String,
        required: false,
    
    },
    order: {
        type: Number,
        default: 0,
    },
    status: {
        type: Number,
        enum: [1, 2, 3],
        default: 1
    }
});

const pdfStructureSchema = new mongoose.Schema({
    weekNumber: {
        type: Number,
        default: 1
    },
    weekTitle: {
        type: String,
    },
    pdf: [pdfItemSchema],
    order: {
        type: Number,
        default: 0,
    }
})

const PdfSchema = new mongoose.Schema(
    {
        skill_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "SkillDevelopment",
            required: true,
        },
        courseContent: {
            type: [pdfStructureSchema],
            required: true,
        },
        created_at: {
            type: Date,
            default: Date.now,
        },
    },
    { timestamps: true }
);

const Pdf = mongoose.model("Career_Growth_SD_Pdf", PdfSchema);

export default Pdf;
import mongoose, { Schema } from "mongoose";

const TestPerformanceSchema = new mongoose.Schema({
    studentId: {
        type: String,
        required: true,
    },
    testId: {
        type: String,
        required: true,
    },
    subjectId: {
        type: String,
        required: true,
    },
    chapterId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "SubjectChapter",
        required: true,
    },
    boardId: {
        type: String,
        required: true,
    },
    gradeId: {
        type: String,
        required: true,
    },
    obtainedMarks: {
        type: Number,
        required: true
    },
    totalMarks: {
        type: Number,
        required: true
    },
    progress: {
        type: Number,
        default: 0,
        set: (value) => parseFloat(value.toFixed(2)), // Ensures 2 decimal places when set
    },
    totalTimeTaken: {
        type: String,
        required: true
    },
    timeRemaining: {
        type: String,
        required: true
    },
    submissionTime: {
        type: Date,
        default: Date.now
    },
    results: [
        {
            questionId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "QuestionCollection",
                required: true
            },
            question: String,
            options: [String],
            userAnswer: String,
            correctAnswers: [String],
            obtainedMarks: Number,
            isCorrect: Boolean,
            marksAwarded: Number,
            questionType: String,
            aiFeedback: {
                type: Schema.Types.Mixed,
                default: null
            },
            userAnswerImages: {
                type: [String],
                default: null
            },
            selectedOptionIndex: Number,
            correctIndex: Number,
        }
    ],
    obtainedRewardPoints: {
        type: Number,
        required: true
    },
    shuffledOrder: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: "QuestionCollection"
        }
    ]
}, {
    timestamps: true,
});


TestPerformanceSchema.pre("save", function (next) {
    if (this.totalMarks > 0) {
        this.progress = parseFloat(((this.obtainedMarks / this.totalMarks) * 100).toFixed(2));
    } else {
        this.progress = 0;
    }
    next();
});


TestPerformanceSchema.pre("findOneAndUpdate", async function (next) {
    const update = this.getUpdate();
    if (update.obtainedMarks !== undefined || update.totalMarks !== undefined) {
        const docToUpdate = await this.model.findOne(this.getQuery());
        if (docToUpdate) {
            const obtainedMarks = update.obtainedMarks ?? docToUpdate.obtainedMarks;
            const totalMarks = update.totalMarks ?? docToUpdate.totalMarks;
            if (totalMarks > 0) {
                update.progress = parseFloat(((obtainedMarks / totalMarks) * 100).toFix + ed(2));
            } else {
                update.progress = 0;
            }
            this.setUpdate(update);
        }
    }
    next();
});

export default mongoose.model("TestPerformance", TestPerformanceSchema);
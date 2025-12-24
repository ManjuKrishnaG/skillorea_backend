import mongoose from "mongoose";

const skillDevelopmentQuestionSchema = new mongoose.Schema({

    skillId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Career_Growth_SkillDevelopment",
        required: true
    },
    questions: [
        {
            _id: {
                type: mongoose.Schema.Types.ObjectId,
                auto: true
            },
            question: {
                type: String,
                required: true
            },
            questionType: {
                type: String,
                enum: ['MCQ', 'True/False', 'Fill in the Blanks', 'Short Answer', 'Long Answer', 'Matching'],
                required: true
            },
            image: {
                type: String,
                default: null
            },
            options: {
                type: [String],
                default: undefined
            },
            correctOptionIndex: {
                type: Number,
                min: 0,
                max: 3
            },
            answerKeyword: {
                type: [String],
                default: undefined
            },
            correctAnswer: {
                type: String,
                default: undefined
            },
            matchingPairs: {
                type: [{ question: String, answer: String }],
                default: undefined
            },
            mark: {
                type: Number,
                required: true
            },
            createdAt: {
                type: Date,
                default: Date.now
            }
        }
    ],
},
    {
        timestamps: true
    })


const skillDevelopmentQuestionCollection = mongoose.model("skillDevelopmentQuestionCollection", skillDevelopmentQuestionSchema);

export default skillDevelopmentQuestionCollection
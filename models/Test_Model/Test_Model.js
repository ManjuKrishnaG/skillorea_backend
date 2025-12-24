import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema(
    {
        boardId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Student_Board',
            required: true
        },
        gradeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Grade',
            required: true
        },
        subjectId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Subject',
            required: true
        },
        chapterId: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: 'SubjectChapter',
            required: true 
        }, 
        chapterName: {
            type: String,
            required: true
        },
        chapterNumber: {
            type: Number,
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
                    enum: ['MCQ', 'True/False', 'Fill in the Blanks', 'Short Answer', 'Long Answer', 'Matching', 'State Precisely', 'Answer in Brief'],
                    required: true
                },
                image: {
                    type: [String],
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
                    default: null
                },
                correctAnswer: {
                    type: String,
                    default: null
                },
                matchingPairs: {
                    type: [{ question: String, answer: String}],
                    default: undefined
                },
                mark: {
                    type: Number,
                    required: true
                },
                createdAt: {
                    type: Date,
                    default: Date.now
                },
                answerImage : {
                    type: [String],
                    default: null
                }
            }
        ],
        status: {
            type: Number,
            required: true,
            enum: [1, 2, 3],
            default: 1,
          },
    },
    { timestamps: true }
);

const QuestionCollection = mongoose.model('QuestionCollection', questionSchema);

export default QuestionCollection;

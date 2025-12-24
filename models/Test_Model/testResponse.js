import mongoose from "mongoose";

const testResponse = new mongoose.Schema({
    testId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "QuestionCollection",
        required: true
    },
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
        required: true
    },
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
    selectedQuestions : [{
        type : mongoose.Schema.Types.ObjectId,
        ref : "QuestionCollection"
    }],
    responses: [
        {
            questionId: String,
            answer: String,
            selectedOptionIndex: Number
        }
    ],
    testTime: {
        type: Number,
        default: 3600
      },
    submittedAt: {
        type: Date,
        default: Date.now
    }
})

const LiveTestResponse = mongoose.model("LiveTestResponse", testResponse);
export default LiveTestResponse
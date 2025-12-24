import mongoose from "mongoose";

const studentAnswerSchema = new mongoose.Schema({
  questionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "QuestionCollection",
    required: true
  },
  selectedOptionIndex: {
    type: Number,
    default: null
  },
  answer: {
    type: String,
    default: null
  }
}, {
    _id : false
});

const PendingTestSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
  testId: { type: String, required: true },
  subjectId: { type: String, required: true },
  chapterId: { type: mongoose.Schema.Types.ObjectId, ref: "SubjectChapter", required: true },
  boardId: { type: String, required: true },
  gradeId: { type: String, required: true },
  attemptNumber: { type: Number, required: true },
  date: { type: String, default: () => new Date().toISOString().split('T')[0] },
  isCompleted: { type: Boolean, default: false },
  totalTimeTaken: { type: String },
  timeRemaining: { type: String },
  studentAnswers: {
    type: [studentAnswerSchema],
    required: true
  },
  shuffledOrder: {
    type: [mongoose.Schema.Types.ObjectId],
    required: true
  }
});

const PendingTestValidationModel = mongoose.model("PendingTestValidation", PendingTestSchema);

export default PendingTestValidationModel;

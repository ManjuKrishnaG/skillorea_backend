import mongoose from "mongoose";

const subtitleSchema = new mongoose.Schema(
  {
    sub_heading: {
      type: String,
      required: false,
    },
    sub_title: {
      type: String,
      required: false,
    },
    file: {
      type: String, 
      required: false,
    },
    videoLink: {
      type: String,
      required: false,
    },
  },
  { _id: false }
);

const subjectChapterSchema = new mongoose.Schema(
  {
    subjectName: {
      type: String,
      required: true,
    },
    test: {
      type: mongoose.Schema.Types.ObjectId,
      required: false,
    },
    chapterName: {
      type: String,
      required: true,
    },
    grade: {
      type: String,
      required: true, 
    },
    board: {
      type: String,
      required: true,
    },
    chapterNumber: {
      type: Number,
      required: true,
    },
    status: {
      type: Number,
      enum: [1, 2, 3], 
      default: 1, // 1: Active, 2: Inactive, 3: Deleted
      required: true
    },
    subtitles: {
      type: [subtitleSchema], 
      required: false,
      validate: {
        validator: function (v) {
          return Array.isArray(v) && v.length > 0;
        },
        message: "There must be at least one subtitle with a file.",
      },
    },
    question_answerFiles: [
      {
        type: String,
        required: false,
      },
    ],
    qa_page_count: {
      type: Number,
      default: 0
    },
    mind_2_matter: [
      {
        type: String,
        required: false,
      },
    ],
    book_back: {
      type: [String],
      default: []
    },
  },
  { timestamps: true }
);

const SubjectChapter = mongoose.model("SubjectChapter", subjectChapterSchema);

export default SubjectChapter;
import mongoose, { Schema } from "mongoose";

const TestResponseSchema = new mongoose.Schema({
  studentId: { type: String, required: true },
  testId: { type: String, required: true },
  subjectId: { type: String, required: true },
  chapterId: { type: mongoose.Schema.Types.ObjectId, ref: "SubjectChapter", required: true },
  boardId: { type: String, required: true },
  gradeId: { type: String, required: true },
  obtainedMarks: { type: Number, required: true },
  totalMarks: { type: Number, required: true },
  percentage: { type: Number },
  totalTimeTaken: { type: String, required: true },
  timeRemaining: { type: String, required: true },
  submissionTime: { type: Date, default: Date.now },
  results: [{
    questionId: { type: mongoose.Schema.Types.ObjectId, ref: "QuestionCollection", required: true },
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
    userAnswerImages : {
      type : [String],
      default : null
    }
    ,
    selectedOptionIndex: Number,
    correctOptionIndex: Number,
  }],
  obtainedRewardPoints: { type: Number, required: true },
  shuffledOrder: [{ type: mongoose.Schema.Types.ObjectId, ref: "QuestionCollection" }],
  date: { type: String, default: () => new Date().toISOString().split('T')[0] },
  assessmentCount: { type: Number, default: 0 },
  rewardedTest : { type : Boolean, default : false},
  dayAssessmentCount: { type: Number, default: 0 },
  progressdayPercentage: { type: Number },

  monthYear: {
    type: String, default: function () {
      const date = this.submissionTime || new Date();
      return `${String(date.getMonth() + 1).padStart(2, '0')}-${date.getFullYear()}`;
    }
  },
  monthAssessmentCount: { type: Number, default: 0 },
  progressmonthPercentage: { type: Number },

  year: {
    type: String, default: function () {
      const date = this.submissionTime || new Date();
      return `${date.getFullYear()}`;
    }
  },
  yearAssessmentCount: { type: Number, default: 0 },
  progressyearPercentage: { type: Number }
}, { timestamps: true });

TestResponseSchema.pre('save', async function (next) {
if (this.isModified('obtainedMarks')) {
  const perc = parseFloat(((this.obtainedMarks / this.totalMarks) * 100).toFixed(2));
  this.percentage = Number.isNaN(perc) ? 0 : perc;
}


  if (this.isNew) {
    const count = await mongoose.model('TestResponse').countDocuments({ studentId: this.studentId });
    this.assessmentCount = count + 1;
  }

  next();
});

// Helper function to calculate daily aggregate (average of percentages)
function calculateDailyAggregate(tests) {
  if (tests.length === 0) {
    return { count: 0, percentage: 0 };
  }

  const totalPercentage = tests.reduce((sum, test) => sum + (test.percentage || 0), 0);
  const averagePercentage = parseFloat((totalPercentage / tests.length).toFixed(2));
  return {
    count: tests.length,
    percentage: Number.isNaN(averagePercentage) ? 0 : averagePercentage
  };
}


// Helper function to calculate monthly/yearly aggregate (based on total marks)
function calculateMarksAggregate(tests) {
  if (tests.length === 0) {
    return { count: 0, percentage: 0 };
  }

  const aggregate = tests.reduce((acc, test) => {
    acc.totalObtained += test.obtainedMarks || 0;
    acc.totalPossible += test.totalMarks || 0;
    acc.count++;
    return acc;
  }, { count: 0, totalObtained: 0, totalPossible: 0 });

  const percentage = aggregate.totalPossible > 0
    ? parseFloat(((aggregate.totalObtained / aggregate.totalPossible) * 100).toFixed(2))
    : 0;

  return {
    count: aggregate.count,
    percentage: Number.isNaN(percentage) ? 0 : percentage
  };
}


// Post-save hook to update all aggregates
TestResponseSchema.post('save', async function (doc) {
  try {
    // Update daily aggregates (using average percentage)
    const dailyTests = await mongoose.model('TestResponse').find({ studentId: doc.studentId, date: doc.date });
    const dayAggregate = calculateDailyAggregate(dailyTests);

    await mongoose.model('TestResponse').updateMany(
      { studentId: doc.studentId, date: doc.date },
      {
        dayAssessmentCount: dayAggregate.count,
        progressdayPercentage: Number(dayAggregate.percentage)
      }
    );

    // Update monthly aggregates (using total marks)
    const monthlyTests = await mongoose.model('TestResponse').find({
      studentId: doc.studentId,
      monthYear: doc.monthYear
    });
    const monthAggregate = calculateMarksAggregate(monthlyTests);

    // Update yearly aggregates (using total marks)
    const yearlyTests = await mongoose.model('TestResponse').find({
      studentId: doc.studentId,
      year: doc.year
    });
    const yearAggregate = calculateMarksAggregate(yearlyTests);

    // Update document with all aggregates
    await mongoose.model('TestResponse').findByIdAndUpdate(doc._id, {
  dayAssessmentCount: dayAggregate.count,
  progressdayPercentage: Number.isNaN(dayAggregate.percentage) ? 0 : dayAggregate.percentage,
  monthAssessmentCount: monthAggregate.count,
  progressmonthPercentage: Number.isNaN(monthAggregate.percentage) ? 0 : monthAggregate.percentage,
  yearAssessmentCount: yearAggregate.count,
  progressyearPercentage: Number.isNaN(yearAggregate.percentage) ? 0 : yearAggregate.percentage
});

  } catch (err) {
    console.error("Error updating aggregates:", err);
  }
});

// Static method to get daily progress
TestResponseSchema.statics.getDailyProgress = async function (studentId, date) {
  const tests = await this.find({ studentId, date }).sort({ submissionTime: 1 });

  if (tests.length === 0) return null;

  const dayAggregate = calculateDailyAggregate(tests);

  return {
    date,
    assessmentCount: dayAggregate.count,
    percentage: dayAggregate.percentage,
    tests: tests.map(t => ({
      testId: t.testId,
      percentage: t.percentage,
      obtainedMarks: t.obtainedMarks,
      totalMarks: t.totalMarks,
      submissionTime: t.submissionTime
    }))
  };
};

// Static method to get monthly progress
TestResponseSchema.statics.getMonthlyProgress = async function (studentId, monthYear) {
  const tests = await this.find({ studentId, monthYear });

  if (tests.length === 0) return null;

  // Group by days
  const dayMap = new Map();
  tests.forEach(test => {
    if (!dayMap.has(test.date)) {
      dayMap.set(test.date, {
        assessmentCount: test.dayAssessmentCount,
        percentage: test.progressdayPercentage,
        tests: []
      });
    }
    dayMap.get(test.date).tests.push(test);
  });

  const dayWiseData = Array.from(dayMap.entries()).map(([date, data]) => ({
    date,
    assessmentCount: data.assessmentCount,
    percentage: data.percentage,
    testCount: data.tests.length
  })).sort((a, b) => new Date(a.date) - new Date(b.date));

  const monthAggregate = calculateMarksAggregate(tests);

  return {
    monthYear,
    assessmentCount: monthAggregate.count,
    percentage: monthAggregate.percentage,
    dayWiseData
  };
};

// Static method to get yearly progress
TestResponseSchema.statics.getYearlyProgress = async function (studentId, year) {
  const tests = await this.find({ studentId, year });

  if (tests.length === 0) return null;

  // Group by months
  const monthMap = new Map();
  tests.forEach(test => {
    if (!monthMap.has(test.monthYear)) {
      monthMap.set(test.monthYear, {
        assessmentCount: test.monthAssessmentCount,
        percentage: test.progressmonthPercentage,
        tests: []
      });
    }
    monthMap.get(test.monthYear).tests.push(test);
  });

  const monthWiseData = Array.from(monthMap.entries()).map(([monthYear, data]) => ({
    monthYear,
    assessmentCount: data.assessmentCount,
    percentage: data.percentage,
    testCount: data.tests.length
  })).sort((a, b) => {
    const [aMonth, aYear] = a.monthYear.split('-');
    const [bMonth, bYear] = b.monthYear.split('-');
    if (aYear !== bYear) return aYear - bYear;
    return aMonth - bMonth;
  });

  const yearAggregate = calculateMarksAggregate(tests);

  return {
    year,
    assessmentCount: yearAggregate.count,
    percentage: yearAggregate.percentage,
    monthWiseData
  };
};

const TestResponse = mongoose.model("TestResponse", TestResponseSchema);
export default TestResponse;
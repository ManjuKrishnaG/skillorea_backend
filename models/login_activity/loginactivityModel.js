import mongoose from "mongoose";
 
const loginActivitySchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true
  },
  email: {
    type: String,
    required: false,
  },
  date: {
    type: String,  // Stored as "YYYY-MM-DD" based on 12:00 AM to 12:00 AM day
    required: false,
  },
  day: {
    type: Number,
    required: false,
  },
  month: {
    type: Number,
    required: false,
  },
  year: {
    type: Number,
    required: false,
  },
  login_time: {
    type: String,
    required: false,
  },
  login_time_rtc: {
    type: Date,
    required: false,
  },
  logout_time: {
    type: String,
    required: false,
  },
  logout_time_rtc: {
    type: Date,
    required: false,
  },
  duration: {
    type: String,
    required: false,
  },
  duration_minutes: {
    type: Number,
    required: false,
  },
  daily_working_hours: {
    total_minutes: {
      type: Number,
      default: 0
    },
    display_hours: {
      type: String,
      default: "00:00"
    }
  },
  monthly_working_hours: {
    total_minutes: {
      type: Number,
      default: 0
    },
    display_hours: {
      type: String,
      default: "00:00"
    }
  },
  yearly_working_hours: {
    total_minutes: {
      type: Number,
      default: 0
    },
    display_hours: {
      type: String,
      default: "00:00"
    }
  },
  isSplitSession: {
    type: Boolean,
    default: false
  },
  splitSessionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'LoginActivity'
  }
}, {
  timestamps: true,
  collection: 'loginactivities'
});
 
// Helper function to convert minutes to HH:MM format
function minutesToHHMM(minutes) {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
}
 
// Helper function to get date parts based on 12:00 AM to 12:00 AM day
function getDatePartsForDay(date) {
  const adjustedDate = new Date(date);
  // If time is before midnight, move back to previous day's midnight
  if (adjustedDate.getHours() < 0) {
    adjustedDate.setDate(adjustedDate.getDate() - 1);
  }
  adjustedDate.setHours(0, 0, 0, 0); // Set to start of the "day" (12:00 AM)
  return {
    dateStr: adjustedDate.toISOString().split('T')[0],
    day: adjustedDate.getDate(),
    month: adjustedDate.getMonth() + 1, // MongoDB uses 1-12 for months
    year: adjustedDate.getFullYear()
  };
}
 
// Middleware to handle session splitting and calculations
loginActivitySchema.pre('save', async function(next) {
  // Set date fields based on login time for new records
  if (this.isNew && this.login_time_rtc) {
    const loginDate = new Date(this.login_time_rtc);
    const { dateStr, day, month, year } = getDatePartsForDay(loginDate);
    this.date = dateStr;
    this.day = day;
    this.month = month;
    this.year = year;
    this.login_time = loginDate.toLocaleTimeString();
  }
 
  // Handle logout and duration calculations
  if (this.isModified('logout_time_rtc') && this.logout_time_rtc) {
    const loginDate = new Date(this.login_time_rtc);
    const logoutDate = new Date(this.logout_time_rtc);
    this.logout_time = logoutDate.toLocaleTimeString();
 
    // Get the midnight boundary for splitting (12:00 AM of next day)
    const midnight = new Date(loginDate);
    midnight.setHours(24, 0, 0, 0); // Set to 12:00 AM of the next day
 
    // Check if session crosses midnight (12:00 AM)
    if (logoutDate > midnight) {
      // Create new record for the next day's portion
      const nextDayRecord = new this.constructor({
        studentId: this.studentId,
        email: this.email,
        login_time_rtc: new Date(midnight), // Start of next day at 12:00 AM
        logout_time_rtc: this.logout_time_rtc,
        isSplitSession: true,
        splitSessionId: this._id
      });
 
      // Adjust current record to end at midnight
      this.logout_time_rtc = new Date(midnight);
      this.logout_time = midnight.toLocaleTimeString();
      this.isSplitSession = true;
      this.splitSessionId = nextDayRecord._id;
 
      // Recalculate date parts for current record (before midnight)
      const currentDateParts = getDatePartsForDay(loginDate);
      this.date = currentDateParts.dateStr;
      this.day = currentDateParts.day;
      this.month = currentDateParts.month;
      this.year = currentDateParts.year;
 
      // Calculate duration for current record
      const durationMs = this.logout_time_rtc - this.login_time_rtc;
      this.duration_minutes = Math.round(durationMs / (1000 * 60));
      this.duration = minutesToHHMM(this.duration_minutes);
 
      // Save the next day's record
      await nextDayRecord.save();
    } else {
      // No split needed, recalculate date parts for current record
      const currentDateParts = getDatePartsForDay(loginDate);
      this.date = currentDateParts.dateStr;
      this.day = currentDateParts.day;
      this.month = currentDateParts.month;
      this.year = currentDateParts.year;
    }
 
    // Calculate duration for this session
    const durationMs = this.logout_time_rtc - this.login_time_rtc;
    this.duration_minutes = Math.round(durationMs / (1000 * 60));
    this.duration = minutesToHHMM(this.duration_minutes);
 
    // Update all aggregates
    await this.updateAllAggregates();
  }
  next();
});
 
// Method to update daily, monthly, and yearly aggregates
loginActivitySchema.methods.updateAllAggregates = async function() {
  // Update daily total (using custom date field: 12:00 AM to 12:00 AM)
  const dayActivities = await this.constructor.find({
    studentId: this.studentId,
    date: this.date,
    logout_time_rtc: { $exists: true }
  });
 
  const dailyTotalMinutes = dayActivities.reduce((sum, activity) => {
    return sum + (activity.duration_minutes || 0);
  }, 0);
 
  this.daily_working_hours = {
    total_minutes: dailyTotalMinutes,
    display_hours: minutesToHHMM(dailyTotalMinutes)
  };
 
  // Update monthly total
  const monthActivities = await this.constructor.find({
    studentId: this.studentId,
    month: this.month,
    year: this.year,
    logout_time_rtc: { $exists: true }
  });
 
  const monthlyTotalMinutes = monthActivities.reduce((sum, activity) => {
    return sum + (activity.duration_minutes || 0);
  }, 0);
 
  this.monthly_working_hours = {
    total_minutes: monthlyTotalMinutes,
    display_hours: minutesToHHMM(monthlyTotalMinutes)
  };
 
  // Update yearly total
  const yearActivities = await this.constructor.find({
    studentId: this.studentId,
    year: this.year,
    logout_time_rtc: { $exists: true }
  });
 
  const yearlyTotalMinutes = yearActivities.reduce((sum, activity) => {
    return sum + (activity.duration_minutes || 0);
  }, 0);
 
  this.yearly_working_hours = {
    total_minutes: yearlyTotalMinutes,
    display_hours: minutesToHHMM(yearlyTotalMinutes)
  };
};
 
// Indexes for efficient querying
loginActivitySchema.index({ studentId: 1 });
loginActivitySchema.index({ date: 1 });
loginActivitySchema.index({ studentId: 1, date: 1 });
loginActivitySchema.index({ studentId: 1, month: 1, year: 1 });
loginActivitySchema.index({ studentId: 1, year: 1 });
loginActivitySchema.index({ login_time_rtc: -1 });
loginActivitySchema.index({ logout_time_rtc: 1 });
 
const LoginActivity = mongoose.model("LoginActivity", loginActivitySchema);
export default LoginActivity;
 
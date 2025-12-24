import mongoose, { mongo } from "mongoose";

const studentLiveClassSchema = new mongoose.Schema({
    teacherId : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "TeacherRegister",
        required : true
    },
    meetingId : {
        type : String,
        required : true
    },
    teacher_name : {
        type : String,
        required : true
    },
    teacher_email : {
        type : String,
        required : true
    },
    teacher_phoneNumber : {
        type : String,
        required : true
    },
    subjectId : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "Subject",
        required : true
    },
    chapterId : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "SubjectChapter",
        required : true
    },
    boardId : {
       type : mongoose.Schema.Types.ObjectId,
        ref : "Student_Board",
        required : true
    },
    gradeId : {
       type : mongoose.Schema.Types.ObjectId,
        ref : "Grade",
        required : true
    },
    startTime : {
        type : String,
        required : true
    },
    dateString : {
        type : String,
        required : true
    },
    topic : {
        type : String,
        required : true
    },
    numberOfParticipants : {
        type : Number,
        max : 100,
        default : 0
    },
    ISODateString : {
        type : Date,
        required : true
    },
    joinUrl : {
        type : String,
        required : true
    },
    startUrl : {
        type : String,
        required : true
    },
    meetingPassword : {
        type : String,
        required : false
    }
}, {
    timestamps : true
})


studentLiveClassSchema.pre("validate", function( next ) {
    if(this.dateString && !this.ISODateString){
        const [day, month, year] = this.dateString.split("-");
        this.ISODateString = new Date(`${year}-${month}-${day}`);
    }
    next()
})

const convertAddedTime = (startTime, duration) => {
    let [hours, minutes ] = startTime.split(":").map(Number)
    let totalMinutes = hours * 60 + minutes + duration
    let endHours = Math.floor(totalMinutes / 60) % 24;
    let endMinutes = totalMinutes % 60

    return `${String(endHours).padStart(2, "0")}:${String(endMinutes).padStart(2, "0")}`;
}
studentLiveClassSchema.virtual("duration").get(function () {
    return this.numberOfParticipants >= 100 ? 60 : 40;
});

studentLiveClassSchema.virtual("endTime").get(function () {
    const duration = this.numberOfParticipants >= 100 ? 60 : 40;
    return convertAddedTime(this.startTime, duration);
});


const studentLiveClassModel = mongoose.model("studentLiveClass", studentLiveClassSchema);
export default studentLiveClassModel
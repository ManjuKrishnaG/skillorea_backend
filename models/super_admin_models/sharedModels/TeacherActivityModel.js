import mongoose from "mongoose";

const teacherAcctivitySchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "TeacherRegister",
        required: true
    },
    activityName: {
        type: String,
        required: true
    },
    referenceId: {
        type: String,
        default: null
    },
    title: {
        type: String,
        required: true
    },
    date: {
        type: String,
        required: true
    },
    meta: {
        type: Object,
        default: {}
    }
});

const TeacherActivityModel = mongoose.model("TeacherActivity", teacherAcctivitySchema)

export default TeacherActivityModel
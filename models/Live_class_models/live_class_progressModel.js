import mongoose from "mongoose";


const joinUserSchema = new mongoose.Schema({
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
        required: true
    },
    joinedAt: {
        type: Date,
        default: Date.now
    }
})


const liveClassProgressSchema = new mongoose.Schema({
    liveClassId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "studentLiveClass",
        required: true
    },
    meetingId: {
        type: String,
        required: true
    },
    joinedUsers: [joinUserSchema],
    isJoiningBlocked: {
        type: Boolean,
        default: false
    },
    maxParticipants: {
        type: Number,
        max: 100,
        default: 0
    },
    recordedFileUrl: {
        type: String,
        required: false,
        default : ""
    },
    isAutoRecording: {
        type: Boolean,
        default: false  
    }
}, {
    timestamps: true
});

liveClassProgressSchema.virtual("currentParticipants").get(function () {
    return this.joinedUsers.length;
});

liveClassProgressSchema.set("toObject", { virtuals: true });
liveClassProgressSchema.set("toJSON", { virtuals: true });

const liveClassProgressModel = mongoose.model("LiveClassProgress", liveClassProgressSchema);
export default liveClassProgressModel;

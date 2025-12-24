import mongoose from "mongoose";

const BookingHistory = new mongoose.Schema({
    userId : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "Student",
        required : true
    },
    bookingId :{
        type : String,
    },
    bookingStatus : {
        type : Number,
        enum : [1,2,3,4],
        default : 1
    },
    message : {
        type : String,
        default : null
    },
    slotId : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "doctorSlot",
        required : true
    },
    type : {
        type : String,
        enum : ["video", "audio"],
        default : null
    }
},{
    timestamps : true
})

export const BookingHistoryModel = mongoose.model("doctorBookingHistory",BookingHistory)

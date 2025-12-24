import mongoose from "mongoose";

const DoctorTicketSchema = mongoose.Schema({
    name : {
        type : String,
        required : true
    },
    email : {
        type : String,
        required : true
    },
    phoneNumber : {
        type : Number,
        required : true
    },
    bookingId: {
        type: String,
        required: true
    },
    date : {
        type : String,
        required : true
    },
    time : {
        type : String,
        required : true
    },
    bookingStatus: {
        type: Number,
        enum: [1, 2, 3],
        default: 1
    },
    illness: {
        type: String,
        required: true
    },
    note: {
        type: String,
        required: true
    },
    speciality : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "doctorSpeciality",
        required : true
    }
})

const DoctorTicket = mongoose.model("doctorTicket", DoctorTicketSchema);
export default DoctorTicket
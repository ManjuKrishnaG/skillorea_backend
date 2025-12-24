import mongoose from "mongoose";

const doctorSlotSchema = new mongoose.Schema({
    doctorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "doctorRegistration",
        required: true
    },
    slots: [
        {
        
            date: {
                type: String,
                required: true
            },
            time: {
                type: String,
                required: true
            },
            isBooked: {
                type: Boolean,
                default: false
            },
            type: {
                type: String,
                enum: ["video", "audio", "hospital", null],
                default: null
            },
            bookedBy: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Student",
                default: null
            },
            status : {
                type : Number,
                enum : [1,2, 3, 4],
                default : 1
            }
        }
    ],

}, {
    timestamps: true
})

export const DoctorSlot = mongoose.model("doctorSlot", doctorSlotSchema);
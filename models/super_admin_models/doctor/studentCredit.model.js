import mongoose from "mongoose";

const studentCreditSchema = new mongoose.Schema({
    studentId : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "Student",
        required : true
    },
    creditPoints : {
        type : Number,
        min: 0,
        max : 20,
        default : 20,
        required : true
    }
})


studentCreditSchema.index({
    studentId: 1,
}, {
    unique: true
})

const CreditPoints = mongoose.model("StudentCreditPoints", studentCreditSchema)

export default CreditPoints
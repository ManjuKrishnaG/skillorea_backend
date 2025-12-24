import mongoose from "mongoose";

const refferSchema = new mongoose.Schema({
    userId : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "Student",
        required : true
    },
    referralCode : {
        type : String,
        required : true
    },
    referredUsers : [
        {
            type : mongoose.Schema.Types.ObjectId,
            ref : "Student",
            default : null
        }
    ],
    isReferred : {
        type : Boolean,
        default : false
    },
    obtainedRewardPoints : {
        type : Number,
        default : true
    }
})

const RefferModel = await mongoose.model("refferModel", refferSchema)
export default RefferModel
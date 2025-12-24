import mongoose from "mongoose";

const DeclineReasonsSchema = new mongoose.Schema({
    category : {
        type : String,
        required : true
    },
    reason : {
        type : [String],
        required : true
    }
})


const DeclineReasons = mongoose.model("DeclineReasons", DeclineReasonsSchema);
export default DeclineReasons
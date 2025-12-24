import mongoose from "mongoose";

const voice_schema = new mongoose.Schema({
    imageUrl : {
        type : String,
        required : true
    },
    name : {
        type : String,
        unique : true,
        required : true
    },
    status : {
        type : Boolean,        
        default : true
    }
})

export const voice_model = mongoose.model("voice_model", voice_schema)
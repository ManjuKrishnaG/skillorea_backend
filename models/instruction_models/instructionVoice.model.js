import mongoose from "mongoose";


const instructionVoiceSchema = mongoose.Schema({
    title : {
        type : String,
        enum : ["reaChat", "test", "yogaTest", "sdTest"],
        required : false
    },
    content : [
        {
            text : {
                type : String
            },
           
            audioUrl : {
                type : String
            }
        }
    ]
}, { timestamps: true })

const InstructionVoiceModel = mongoose.model("instruction_voice_model", instructionVoiceSchema)

export default InstructionVoiceModel
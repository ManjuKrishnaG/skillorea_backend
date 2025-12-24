import mongoose from "mongoose";

const DistrictSchema = new mongoose.Schema({
    id : {
        type : String,
        required : true,

    },
    name : {
        type : String,
        required : true,
    },
    state_id : {
        type : String,
        required : true,
    },
    slug : {
        type : String,
        required : true,
    },
    status : {
        type : String,
        required : true,
    },
})


const District = mongoose.model("District", DistrictSchema, "Districts");

export default District;
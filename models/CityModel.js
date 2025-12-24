import mongoose from "mongoose";

const citySchema = new mongoose.Schema({
    id:{type:String, required:true},
    state_id:{type:String, required:true},
    name:{type:String, required:true},
    slug:{type:String, required:true}   
});
export default mongoose.model("cities", citySchema);
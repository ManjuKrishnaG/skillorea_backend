import mongoose from "mongoose";

const stateSchema = new mongoose.Schema({
    id:{type:String, required:true},
    country_id:{type:String, required:true},
    name:{type:String, required:true},
    slug:{type:String, required:true}   
});
export default mongoose.model("states", stateSchema);
import mongoose from "mongoose";

const countrySchema = new mongoose.Schema({
    id:{type:String, required:true},
    name:{type:String, required:true},
    slug:{type:String, required:true},
    sort_name:{type:String, required:true},
    country_phone_code:{type:String, required:false},
});
export default mongoose.model("Countries", countrySchema);
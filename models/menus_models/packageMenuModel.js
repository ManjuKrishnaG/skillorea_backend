import mongoose from "mongoose";

const menuPackageSchema = new mongoose.Schema({
    package_name : {
        type : String,
        required : true
    },
    menuIds : [
        {
            type : mongoose.Schema.Types.ObjectId,
            ref : "menu"
        }
    ]
})

export const MenuPackage = mongoose.model("MenuPackage", menuPackageSchema)

export default MenuPackage
import Admin from "../../models/admin_models/adminModel.js";
import UserPermissionFunctionality from "../../models/menus_models/menuFunctionalities.js";
import Menu from "../../models/menus_models/menusModel.js";
import user_functionality_permission_model from "../../models/menus_models/user_functionality_permission_model.js";
import studentModel from "../../models/student_models/studentModel.js";
import SuperAdmin from "../../models/super_admin_model.js";

export const checkPermission  = (menuTitle, functionalityName) => {
    return async (req, res, next) => {
        const sub = req.user?.sub;

        if(!sub){
            return res.status(401).json({status: 'error', statusCode: 401, message: 'User is not authenticated'});
        }

        let user = 
        await studentModel.findOne({ cognito_sub: sub }) ||
        await Admin.findOne({ cognito_sub: sub }) ||
        await SuperAdmin.findOne({ cognito_sub : sub })
        .populate("role_id", "role_name");

        if(!user){
            return res.status(401).json({status: 'error', statusCode: 401, message: 'No user found'});
        }

        const userId = user._id;

        const menu = await Menu.findOne({
            $or : [
                { title : menuTitle },
                { "submenus.title" : menuTitle },
                { "branches.title" : menuTitle }
            ],
            roleName : user.role_id.role_name
        })

        if(!menu){
            return res.status(404).json({status: 'error', statusCode: 404, message: 'Menu not found'});
        }


        const functionality = await UserPermissionFunctionality.findOne({
            menuId : menu._id,
            functionalityname : functionalityName
        })

        if(!functionality){
            return res.status(404).json({status: 'error', statusCode: 404, message: 'Functionality not found'});
        }
        if(!functionality.status === 1){
            return res.status(403).json({status: 'error', statusCode: 403, message: 'Functionality is not active'});
        }

        const hasPermission = await user_functionality_permission_model.findOne({
            userId : userId,
            menuId : menu._id,
            functionality_id : functionality._id,
            active : true
        })

        if(!hasPermission){
            return res.status(403).json({
                statusCode : 403,
                message : "You don't have permission to access this functionality"
            })
        }
    next()

    }
}
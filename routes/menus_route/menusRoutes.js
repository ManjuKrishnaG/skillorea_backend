import express from 'express';
import { createMenu ,getAllMenus,getMenusByRole,editMenu,softDeleteMenu, getMenusByUser, getRolesList, getUsersByRole, getMenusByUserMobile} from '../../controllers/menus/menusController.js';
import multer from "multer";
import { addMenuForPackage } from '../../controllers/menus/menuFunctionality.controller.js';

const storage = multer.memoryStorage();
const router = express.Router();
const upload = multer({ storage });


router.post('/menucreate', upload.any(), createMenu);
router.get('/getall',upload.none(), getAllMenus);
router.post('/get-menu-role',upload.none(), getMenusByRole);
router.put('/edit', upload.any(), editMenu);
router.post('/delete',upload.none(), softDeleteMenu);

// GET ROLES LIST

router.get("/get-roles", upload.none(), getRolesList)
// router.get("/get-roles", upload.none(), SuperAdminVerifyToken, getRolesList)


// yogesh's code

router.post("/get_menus_by_user", upload.none(), getMenusByUser)

router.post("/add_menus_for_package", upload.none(), addMenuForPackage)

router.post("/get_menus_by_user_mobile", upload.none(), getMenusByUserMobile)


getMenusByUserMobile

router.post("/get-user-by-role", upload.none(), getUsersByRole)


export default router;

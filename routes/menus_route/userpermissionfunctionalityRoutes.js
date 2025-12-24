import express from 'express';
import { createMenuFunctionality,getAllFunctionalities,updateFunctionality,deleteFunctionality } from '../../controllers/menus/userpermissionfunctionalityController.js';
import multer from "multer";
import { updateFunctionalityForUser, addMenuForUser, addMenuFunctionalities, getMenuFunctionalities, hideMenuFunctionalities, softDeleteMenuFunctionalities } from '../../controllers/menus/menuFunctionality.controller.js';
import { listFunctionalitiesForMenu } from '../../controllers/menus/menusController.js';

// begin /api/userpermission

const storage = multer.memoryStorage();
const router = express.Router();
const upload = multer({ storage });


// router.post('/create_functionalities',  createMenuFunctionality);

// router.post('/read_functionalities',  getAllFunctionalities);

// router.put('/edit_functionalities',  updateFunctionality);

// router.post('/remove_functionalities',  deleteFunctionality);

// yogesh code

// create functionality for a menu

router.post("/add_functionality", upload.none(), addMenuFunctionalities)

router.post("/hide_functionality", upload.none(), hideMenuFunctionalities)

router.post("/soft_delete_functionality", upload.none(), softDeleteMenuFunctionalities)

router.post("/get_functionalities_for_menu", upload.none(), getMenuFunctionalities)

router.post("/add_menu_for_user", upload.none(), addMenuForUser)

router.post("/add_functionality_for_user", upload.none(), updateFunctionalityForUser)

router.post("/list-menu-functionalities", upload.none(), listFunctionalitiesForMenu)

export default router;
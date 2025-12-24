import express from "express";
import { createCategory, expense_category_list,deleteCategory } from "../../../controllers/crm/category/category.Controller.js";
import { commonAuthMiddleware } from "../../../middleware/commonAuthMiddleware.js";

const router = express.Router();
router.post("/create_expense_category", commonAuthMiddleware, createCategory);
router.post("/expense_category_list", commonAuthMiddleware, expense_category_list);
router.post("/delete/:id", commonAuthMiddleware, deleteCategory);

export default router;
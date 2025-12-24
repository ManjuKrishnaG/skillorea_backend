import express from "express";
import authRoutes from "../academic-coordinator/authRoutes/authRoute.js"

const router = express.Router()


router.use("/auth", authRoutes)


export default router


import express from "express";
import authMiddleware from "../middlewares/auth.middlewares.js";
import getUserCreations from "../controllers/user.controllers.js";

const router = express.Router();

router.get("/creations", authMiddleware, getUserCreations);

export default router;

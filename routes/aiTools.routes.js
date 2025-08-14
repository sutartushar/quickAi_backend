import express from "express";
import authMiddleware from "../middlewares/auth.middlewares.js";
import upload from "../configs/multer.configs.js";
import {
  generateArticle,
  generateBlogTitle,
  generateImage,
  removeBackground,
  removeObject,
  reviewResume,
} from "../controllers/aiTool.controllers.js";

const router = express.Router();

router.post("/generate-article", authMiddleware, generateArticle);
router.post("/blog-titles", authMiddleware, generateBlogTitle);
router.post("/generate-images", authMiddleware, generateImage);
router.post(
  "/remove-background",
  authMiddleware,
  upload.single("image"),
  removeBackground
);
router.post(
  "/remove-object",
  upload.single("image"),
  authMiddleware,
  removeObject
);
router.post(
  "/review-resume",
  upload.single("resume"),
  authMiddleware,
  reviewResume
);

export default router;

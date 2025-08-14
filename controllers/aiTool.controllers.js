import OpenAI from "openai";
import sql from "../configs/db.configs.js";
import { clerkClient } from "@clerk/express";
import axios from "axios";
import { v2 as cloudinary } from "cloudinary";
import fs from "fs";
import pdf from "pdf-parse/lib/pdf-parse.js";

// const openai = new OpenAI({
//   apiKey: process.env.GEMINI_API_KEY,
//   baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
// });

export async function generateArticle(req, res) {
  try {
    const { userId } = req.auth();
    const { prompt, length } = req.body;

    const plan = req.plan;
    const free_usage = req.free_usage;

    // Logic to check for free users
    if (plan === "free" && free_usage >= 5) {
      return res.status(403).json({
        success: false,
        message: "You have reached your free usage limit",
      });
    }

    // Validate that length is a positive number
    if (typeof length !== "number" || length <= 0) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid article length provided. Please provide a positive number for tokens.",
      });
    }

    // --- Gemini API call using Axios ---
    const payload = {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        maxOutputTokens: length,
        temperature: 0.7,
      },
    };

    const apiKey = process.env.GEMINI_API_KEY || "";
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${apiKey}`;

    const apiResponse = await axios.post(apiUrl, payload, {
      headers: {
        "Content-Type": "application/json",
      },
    });

    const result = apiResponse.data;

    let content = "";
    // Safely parse the response from Gemini
    if (
      result.candidates &&
      result.candidates.length > 0 &&
      result.candidates[0].content &&
      result.candidates[0].content.parts &&
      result.candidates[0].content.parts.length > 0
    ) {
      content = result.candidates[0].content.parts[0].text;
      console.log("Extracted content from Gemini response.");
    } else {
      return res.status(500).json({
        success: false,
        message:
          "Failed to generate article: Unexpected API response format or no content.",
      });
    }

    // SQL syntax and value
    await sql`INSERT INTO creations (user_id, prompt, content, type)
               VALUES (${userId}, ${prompt}, ${content}, 'article')`;

    // Updated logic to increment usage for free users only
    if (plan === "free") {
      await clerkClient.users.updateUserMetadata(userId, {
        privateMetadata: {
          free_usage: free_usage + 1,
        },
      });
    }

    res.json({ success: true, content });
  } catch (error) {
    // Axios errors have a specific structure you can use for more detailed logging
    if (axios.isAxiosError(error)) {
      res.status(error.response?.status || 500).json({
        success: false,
        message:
          error.response?.data?.error?.message || "Failed to generate article",
      });
    } else {
      res
        .status(500)
        .json({ success: false, message: "Failed to generate article" });
    }
  }
}

export async function generateBlogTitle(req, res) {
  try {
    const { userId } = req.auth();
    const { prompt } = req.body;

    const plan = req.plan;
    const free_usage = req.free_usage;

    // Check for free users
    if (plan === "free" && free_usage >= 5) {
      return res.status(403).json({
        success: false,
        message: "You have reached your free usage limit",
      });
    }

    // --- Gemini API call using Axios ---
    const payload = {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        maxOutputTokens: 100,
        temperature: 0.7,
      },
    };

    const apiKey = process.env.GEMINI_API_KEY || "";
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${apiKey}`;

    const apiResponse = await axios.post(apiUrl, payload, {
      headers: {
        "Content-Type": "application/json",
      },
    });

    const result = apiResponse.data;

    let content = "";
    // Safely parse the response from Gemini
    if (
      result.candidates &&
      result.candidates.length > 0 &&
      result.candidates[0].content &&
      result.candidates[0].content.parts &&
      result.candidates[0].content.parts.length > 0
    ) {
      content = result.candidates[0].content.parts[0].text;
    } else {
      return res.status(500).json({
        success: false,
        message:
          "Failed to generate blog titles: Unexpected API response format or no content.",
      });
    }

    // SQL syntax and value
    await sql`INSERT INTO creations (user_id, prompt, content, type)
               VALUES (${userId}, ${prompt}, ${content}, 'blog-titles')`;

    // Updated logic to increment usage for free users only
    if (plan === "free") {
      await clerkClient.users.updateUserMetadata(userId, {
        privateMetadata: {
          free_usage: free_usage + 1,
        },
      });
    }

    res.json({ success: true, content });
  } catch (error) {
    // Axios errors have a specific structure you can use for more detailed logging
    if (axios.isAxiosError(error)) {
      console.error(
        "Axios request failed:",
        error.response?.data || error.message
      );
      res.status(error.response?.status || 500).json({
        success: false,
        message:
          error.response?.data?.error?.message ||
          "Failed to generate blog titles",
      });
    } else {
      res
        .status(500)
        .json({ success: false, message: "Failed to generate blog titles" });
    }
  }
}

export async function generateImage(req, res) {
  try {
    const { userId } = req.auth();
    const { prompt } = req.body;
    const plan = req.plan;

    // logic to check for free users
    if (plan === "free") {
      return res.status(403).json({
        success: false,
        message: "This feature is not available for free users",
      });
    }

    // Generate image using  AI
    const formData = new FormData();
    formData.append("prompt", prompt);
    let { data } = await axios.post(
      "https://clipdrop-api.co/text-to-image/v1",
      formData,
      {
        headers: {
          "x-api-key": process.env.CLIPDROP_API_KEY,
        },
        responseType: "arraybuffer",
      }
    );
    const base64Image = `data:image/png;base64,${Buffer.from(
      data,
      "binary"
    ).toString("base64")}`;
    const { secure_url } = await cloudinary.uploader.upload(base64Image);

    // SQL syntax and value
    await sql`INSERT INTO creations (user_id, prompt, content, type)
            VALUES (${userId}, ${prompt}, ${secure_url}, 'image')`;

    res.json({ success: true, content: secure_url });
  } catch (error) {
    console.error("Error generating article:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to generate article" });
  }
}

export async function removeBackground(req, res) {
  try {
    const { userId } = req.auth();
    const image = req.file; // Requires multer or similar middleware
    const plan = req.plan;

    // Add a check for image existence if multer might not provide it
    if (!image || !image.path) {
      return res.status(400).json({
        success: false,
        message: "No image file provided for background removal.",
      });
    }

    // Logic to check for free users
    if (plan === "free") {
      return res.status(403).json({
        success: false,
        message: "This feature is not available for free users",
      });
    }

    // Corrected Cloudinary transformation syntax
    const { secure_url } = await cloudinary.uploader.upload(image.path, {
      transformation: [
        { effect: "background_removal" }, // Corrected: Check Cloudinary add-on status
      ],
      // Optional: Specify a public_id if you want to control the asset name
      // public_id: `removed_background/${userId}_${Date.now()}`,
    });

    // SQL syntax and value
    await sql`INSERT INTO creations (user_id, prompt, content, type)
               VALUES (${userId}, 'Remove background from image', ${secure_url}, 'image')`;

    res.json({ success: true, content: secure_url });
  } catch (error) {
    // Corrected error messages for console and response
    console.error("Error removing background from image:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to remove image background" });
  }
}

export async function removeObject(req, res) {
  try {
    const { userId } = req.auth();
    const { object } = req.body;
    const image = req.file;
    const plan = req.plan;

    if (!image || !image.path) {
      return res.status(400).json({
        success: false,
        message: "No image file provided",
      });
    }

    if (plan === "free") {
      return res.status(403).json({
        success: false,
        message: "This feature is not available for free users",
      });
    }

    const { secure_url } = await cloudinary.uploader.upload(image.path, {
      transformation: [{ effect: `gen_remove:${object}` }],
    });

    await sql`
      INSERT INTO creations (user_id, prompt, content, type)
      VALUES (${userId}, ${`Remove ${object} from image`}, ${secure_url}, 'image')
    `;

    res.json({ success: true, content: secure_url });
  } catch (error) {
    console.error("Error removing object from image:", error);
    res.status(500).json({
      success: false,
      message: "Failed to remove object from image",
    });
  }
}

export async function reviewResume(req, res) {
  console.log("--- Starting reviewResume function ---");
  try {
    const { userId } = req.auth();
    const resume = req.file;
    const plan = req.plan;
    console.log(`Request from userId: ${userId}, Plan: ${plan}`);

    // Check if file exists and has a path (requires multer middleware)
    if (!resume || !resume.path) {
      console.error("No resume file found in request.");
      return res.status(400).json({
        success: false,
        message: "No resume file provided.",
      });
    }

    // Logic to check for free users
    if (plan === "free") {
      console.log("Free user attempted to use premium feature. Returning 403.");
      return res.status(403).json({
        success: false,
        message: "This feature is not available for free users",
      });
    }

    // File size check
    if (resume.size > 5 * 1024 * 1024) {
      console.error(`File size (${resume.size} bytes) exceeds 5MB limit.`);
      return res.status(400).json({
        success: false,
        message: "Resume file size exceeds the 5MB limit",
      });
    }
    console.log(`Resume file size is ${resume.size} bytes. Proceeding.`);

    // Read and parse the PDF file
    console.log("Reading and parsing PDF file...");
    const dataBuffer = fs.readFileSync(resume.path);
    const pdfData = await pdf(dataBuffer);
    console.log("PDF parsed successfully.");

    // Construct the payload for the Gemini API
    const prompt = `Review the following resume and provide feedback on its content, structure, and overall effectiveness:\n\n${pdfData.text}`;
    console.log("Prompt for AI generated.");

    const payload = {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        maxOutputTokens: 1000,
        temperature: 0.7,
      },
    };
    console.log("Constructed API payload for Gemini.");

    // --- Corrected AI API call using Axios for the Gemini API ---
    const apiKey = process.env.GEMINI_API_KEY; // Ensure you have this in your .env file
    if (!apiKey) {
      console.error("GEMINI_API_KEY is not defined in environment variables.");
      return res.status(500).json({
        success: false,
        message: "Server configuration error: Gemini API key is missing.",
      });
    }
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${apiKey}`;
    console.log(`Calling Gemini API at URL: ${apiUrl}`);

    const apiResponse = await axios.post(apiUrl, payload, {
      headers: {
        "Content-Type": "application/json",
      },
    });
    console.log("Gemini API response received successfully.");

    let content = "";
    // Safely parse the response from Gemini
    if (
      apiResponse.data.candidates &&
      apiResponse.data.candidates.length > 0 &&
      apiResponse.data.candidates[0].content &&
      apiResponse.data.candidates[0].content.parts &&
      apiResponse.data.candidates[0].content.parts.length > 0
    ) {
      content = apiResponse.data.candidates[0].content.parts[0].text;
      console.log("Extracted content from Gemini response.");
    } else {
      console.error(
        "Gemini API response structure unexpected or empty:",
        apiResponse.data
      );
      return res.status(500).json({
        success: false,
        message:
          "Failed to review resume: Unexpected API response format or no content.",
      });
    }

    // SQL syntax and value
    await sql`INSERT INTO creations (user_id, prompt, content, type)
               VALUES (${userId}, 'Review the uploaded resume', ${content}, 'review-resume')`;
    console.log("Resume review saved to database.");

    res.json({ success: true, content });
    console.log("--- Finished reviewResume function successfully ---");
  } catch (error) {
    console.error("--- An error occurred in reviewResume ---");
    if (axios.isAxiosError(error)) {
      console.error(
        "Axios request failed:",
        error.response?.data || error.message
      );
      res
        .status(error.response?.status || 500)
        .json({
          success: false,
          message:
            error.response?.data?.error?.message || "Failed to review resume",
        });
    } else {
      console.error("Generic error:", error);
      res
        .status(500)
        .json({ success: false, message: "Failed to review resume" });
    }
    console.error("--- Finished with error ---");
  }
}

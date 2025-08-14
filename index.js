import 'dotenv/config';
import express from "express";
import cors from "cors";
import { clerkMiddleware } from '@clerk/express'; 
import aiRouter from "./routes/aiTools.routes.js";
import connectCloudinary from './configs/cloudinary.config.js';
import userRouter from "./routes/user.routes.js";

const app = express();
const port = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());
app.use(clerkMiddleware());

await connectCloudinary();

// This route does not require authentication
app.get("/", (req, res) => {
    res.send("Hello World!");
});

// The authentication middleware is applied at the router level
app.use("/api/ai", aiRouter);
app.use("/api/user", userRouter);


app.listen(port, () => {
    console.log(`app listening on port ${port}`);
});
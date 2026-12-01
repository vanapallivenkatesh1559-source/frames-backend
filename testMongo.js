import dotenv from "dotenv";
import mongoose from "mongoose";

dotenv.config();

const uri = process.env.MONGO_URI;

console.log("URI type:", typeof uri);
console.log("URI starts correctly:", uri?.startsWith("mongodb+srv://"));

try {
    const parsed = new URL(uri);

    console.log("Protocol:", parsed.protocol);
    console.log("Hostname:", parsed.hostname);
    console.log("Username:", parsed.username);
    console.log("Database:", parsed.pathname);

    await mongoose.connect(uri);

    console.log("MongoDB Connected Successfully!");

    await mongoose.disconnect();
} catch (error) {
    console.log("Full Error:", error.message);
}
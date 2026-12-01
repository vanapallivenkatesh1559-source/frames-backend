
const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    const uri = process.env.MONGO_URI;

    // Check MongoDB URI
    if (!uri) {
      throw new Error("MONGO_URI is missing from backend .env file");
    }

    console.log("Connecting to MongoDB Atlas...");

    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });

    console.log("MongoDB Atlas Connected Successfully!");

    console.log(
      "Database Name:",
      mongoose.connection.name
    );

    return mongoose.connection;
  } catch (error) {
    console.error("MongoDB Connection Failed!");
    console.error("Error Name:", error.name);
    console.error("Error Message:", error.message);

    throw error;
  }
};

module.exports = connectDB;

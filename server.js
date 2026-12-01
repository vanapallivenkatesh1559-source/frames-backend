
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config();

const connectDB = require("./config/db");

// Import routes
const photoRoutes = require("./routes/photoRoutes");
const productRoutes = require("./routes/ProductRoutes");
const adminRoutes = require("./routes/adminRoutes");
const customerRoutes = require("./routes/customerRoutes");
const orderRoutes = require("./routes/orderRoutes");

const app = express();

// Middleware
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static uploads
app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"))
);

// Root route
app.get("/", (req, res) => {
  res.send("VK Photography Backend is Running!");
});

// API routes
app.use("/api/photos", photoRoutes);
app.use("/api/products", productRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/orders", orderRoutes);

// 404 handler - must be last
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found",
    requestedURL: req.originalUrl,
    method: req.method,
  });
});

// Start server
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`VK Photography Backend running on port ${PORT}`);
      console.log("Photo API: /api/photos");
      console.log("Order API: /api/orders");
      console.log("Admin Orders API: GET /api/orders");
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};

startServer();

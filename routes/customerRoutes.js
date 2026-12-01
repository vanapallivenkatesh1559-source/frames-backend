
const express = require("express");
const jwt = require("jsonwebtoken");

const router = express.Router();

const {
  sendOTP,
  verifyOTP,
  getMyProfile,
} = require("../controllers/customerController");

// Customer authentication middleware
const protectCustomer = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role !== "customer") {
      return res.status(403).json({
        success: false,
        message: "Customer access only",
      });
    }

    req.customer = decoded;

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

// Generate OTP
router.post("/send-otp", sendOTP);

// Verify OTP and login
router.post("/verify-otp", verifyOTP);

// Get customer profile
router.get("/profile", protectCustomer, getMyProfile);

module.exports = router;

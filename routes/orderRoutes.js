
const express = require("express");
const jwt = require("jsonwebtoken");
const router = express.Router();

const {
  createOrder,
  getAllOrders,
  getOrderById,
  updateOrderStatus,
  getMyOrders,
} = require("../controllers/orderController");

// Customer authentication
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

// Customer routes - keep before /:id
router.get("/my-orders", protectCustomer, getMyOrders);
router.post("/", protectCustomer, createOrder);

// Admin routes
router.get("/", getAllOrders);
router.patch("/:id/status", updateOrderStatus);
router.get("/:id", getOrderById);

module.exports = router;

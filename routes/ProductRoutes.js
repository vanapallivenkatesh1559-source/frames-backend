
const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const router = express.Router();

// Import product controller
const {
  addProduct,
  getProducts,
} = require("../controllers/productController");

// ======================================
// UPLOAD DIRECTORY
// ======================================

const uploadDir = path.join(__dirname, "../uploads");

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// ======================================
// MULTER STORAGE
// ======================================

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },

  filename: (req, file, cb) => {
    const uniqueName =
      Date.now() +
      "-" +
      Math.round(Math.random() * 1e9) +
      path.extname(file.originalname).toLowerCase();

    cb(null, uniqueName);
  },
});

// ======================================
// IMAGE FILE FILTER
// ======================================

const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
  ];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only JPG, PNG and WEBP images are allowed"));
  }
};

// ======================================
// MULTER CONFIGURATION
// ======================================

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
});

// ======================================
// GET ALL PRODUCTS
// GET /api/products
// ======================================

router.get("/", getProducts);

// ======================================
// ADD NEW PRODUCT
// POST /api/products
// ======================================

router.post("/", upload.single("image"), addProduct);

// ======================================
// EXPORT ROUTER
// ======================================

module.exports = router;

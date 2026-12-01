
const Product = require("../models/Product");
const fs = require("fs");
const path = require("path");

// ======================================
// ADD PRODUCT
// POST /api/products
// ======================================

const addProduct = async (req, res) => {
  try {
    const {
      name,
      description,
      category,
      size,
      price,
      stock,
      featured,
    } = req.body;

    // Validate required fields
    if (!name || !category || !size || price === undefined) {
      return res.status(400).json({
        success: false,
        message: "Please provide name, category, size and price",
      });
    }

    // Validate image
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a product image",
      });
    }

    // Validate price
    const productPrice = Number(price);
    const productStock = Number(stock || 0);

    if (!Number.isFinite(productPrice) || productPrice < 0) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid product price",
      });
    }

    if (!Number.isInteger(productStock) || productStock < 0) {
      return res.status(400).json({
        success: false,
        message: "Stock must be a valid non-negative number",
      });
    }

    // Save product to MongoDB
    const product = await Product.create({
      name: name.trim(),
      description: description || "",
      category,
      size,
      price: productPrice,
      stock: productStock,
      featured: featured === "true" || featured === true,
      image: `/uploads/${req.file.filename}`,
    });

    return res.status(201).json({
      success: true,
      message: "Product added successfully",
      product,
    });

  } catch (error) {
    // Delete uploaded image if product creation fails
    if (req.file) {
      const filePath = req.file.path;

      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    console.error("Add Product Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to add product",
    });
  }
};

// ======================================
// GET ALL PRODUCTS
// GET /api/products
// ======================================

const getProducts = async (req, res) => {
  try {
    const products = await Product.find({
      isActive: true,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: products.length,
      products,
    });

  } catch (error) {
    console.error("Get Products Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch products",
    });
  }
};

// ======================================
// EXPORT CONTROLLERS
// ======================================

module.exports = {
  addProduct,
  getProducts,
};


const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    // Product Information
    name: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
    },

    // Product Category
    category: {
      type: String,
      enum: [
        "Framed Photographs",
        "Empty Photo Frames",
      ],
      required: true,
    },

    // Product Size
    size: {
      type: String,
      enum: [
        "4×6 inch",
        "8×10 inch",
        "12×18 inch",
      ],
      required: true,
    },

    // Product Price
    price: {
      type: Number,
      required: true,
      min: 0,
    },

    // Product Image
    image: {
      type: String,
      required: true,
    },

    // Additional Images
    images: {
      type: [String],
      default: [],
    },

    // Available Stock
    stock: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Product Availability
    isActive: {
      type: Boolean,
      default: true,
    },

    // Featured Product
    featured: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Product", productSchema);

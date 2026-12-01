const mongoose = require("mongoose");

const photoSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    category: {
      type: String,
      required: true,
      trim: true,
    },

    imageUrl: {
      type: String,
      required: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    // Visibility settings
    showInGallery: {
      type: Boolean,
      default: true,
    },

    showInShop: {
      type: Boolean,
      default: true,
    },

    productType: {
      type: String,
      enum: ["Framed Photograph", "Empty Frame"],
      default: "Framed Photograph",
    },

    // Individual prices for each size
    prices: {
      size4x6: {
        type: Number,
        default: 499,
        min: 0,
      },

      size8x10: {
        type: Number,
        default: 899,
        min: 0,
      },

      size12x18: {
        type: Number,
        default: 1499,
        min: 0,
      },
    },

    // Individual stock quantities for each size
    stock: {
      size4x6: {
        type: Number,
        default: 0,
        min: 0,
      },

      size8x10: {
        type: Number,
        default: 0,
        min: 0,
      },

      size12x18: {
        type: Number,
        default: 0,
        min: 0,
      },
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Photo", photoSchema);
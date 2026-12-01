
const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const Photo = require("../models/Photo");

const router = express.Router();

const uploadDir = path.join(__dirname, "../uploads");

// ========================================
// CREATE UPLOAD FOLDER
// ========================================

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// ========================================
// MULTER STORAGE
// ========================================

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

// ========================================
// FILE FILTER
// ========================================

const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
  ];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only JPG, PNG and WEBP images are allowed."));
  }
};

// ========================================
// MULTER CONFIGURATION
// ========================================

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 20,
  },
});

// ========================================
// HELPER FUNCTIONS
// ========================================

const parseArray = (value) => {
  if (!value) return [];

  if (Array.isArray(value)) return value;

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
};

const getNumber = (value, fallback = 0) => {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }

  const number = Number(value);

  return Number.isFinite(number) && number >= 0
    ? number
    : fallback;
};

const isValidId = (id) => {
  return /^[a-f\d]{24}$/i.test(id);
};

const removeUploadedFiles = (files = []) => {
  files.forEach((file) => {
    if (file?.path && fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
  });
};

// ========================================
// GET ALL PHOTOS
// ========================================

router.get("/", async (req, res) => {
  try {
    const photos = await Photo.find().sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: photos.length,
      photos,
    });
  } catch (error) {
    console.error("Get Photos Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to fetch photos.",
    });
  }
});

// ========================================
// UPLOAD PHOTOS
// NEW PHOTOS GO TO GALLERY ONLY
// ========================================

router.post("/upload", upload.array("photos", 20), async (req, res) => {
  const savedPhotos = [];

  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please select at least one image.",
      });
    }

    const titles = parseArray(req.body.titles);
    const categories = parseArray(req.body.categories);
    const descriptions = parseArray(req.body.descriptions);
    const productTypes = parseArray(req.body.productTypes);
    const prices = parseArray(req.body.prices);
    const stocks = parseArray(req.body.stocks);

    if (
      titles.length !== req.files.length ||
      categories.length !== req.files.length ||
      descriptions.length !== req.files.length
    ) {
      removeUploadedFiles(req.files);

      return res.status(400).json({
        success: false,
        message: "Photo details do not match the selected image files.",
      });
    }

    for (let i = 0; i < req.files.length; i++) {
      const title = String(
        titles[i] || req.files[i].originalname
      ).trim();

      if (!title) {
        throw new Error(`Please provide a title for photo ${i + 1}.`);
      }

      const productType = productTypes[i] || "Framed Photograph";

      const allowedProductTypes = [
        "Framed Photograph",
        "Empty Frame",
      ];

      if (!allowedProductTypes.includes(productType)) {
        throw new Error(`Invalid product type for photo ${i + 1}.`);
      }

      const photo = await Photo.create({
        title,
        category: categories[i] || "General",
        description: descriptions[i] || "",

        productType,

        imageUrl: `/uploads/${req.files[i].filename}`,

        // IMPORTANT:
        // Every newly uploaded photo is Gallery only.
        showInGallery: true,
        showInShop: false,

        // These details are saved for when you add the photo to Shop.
        prices: {
          size4x6: getNumber(prices[i]?.size4x6, 499),
          size8x10: getNumber(prices[i]?.size8x10, 899),
          size12x18: getNumber(prices[i]?.size12x18, 1499),
        },

        stock: {
          size4x6: getNumber(stocks[i]?.size4x6, 0),
          size8x10: getNumber(stocks[i]?.size8x10, 0),
          size12x18: getNumber(stocks[i]?.size12x18, 0),
        },
      });

      savedPhotos.push(photo);
    }

    return res.status(201).json({
      success: true,
      message: "Photos uploaded to Gallery successfully.",
      photos: savedPhotos,
    });
  } catch (error) {
    console.error("Photo Upload Error:", error);

    // Remove any records created before an upload error.
    if (savedPhotos.length > 0) {
      try {
        await Photo.deleteMany({
          _id: {
            $in: savedPhotos.map((photo) => photo._id),
          },
        });
      } catch (deleteError) {
        console.error("Photo rollback error:", deleteError);
      }
    }

    // Remove the uploaded image files.
    removeUploadedFiles(req.files || []);

    return res.status(500).json({
      success: false,
      message: error.message || "Photo upload failed.",
    });
  }
});

// ========================================
// ADD PHOTO TO SHOP
// PHOTO REMAINS IN GALLERY
// ========================================

router.patch("/:id/add-to-shop", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid photo ID.",
      });
    }

    const photo = await Photo.findById(id);

    if (!photo) {
      return res.status(404).json({
        success: false,
        message: "Photo not found.",
      });
    }

    photo.showInGallery = true;
    photo.showInShop = true;

    await photo.save();

    return res.status(200).json({
      success: true,
      message: "Photo added to Shop successfully.",
      photo,
    });
  } catch (error) {
    console.error("Add to Shop Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to add photo to Shop.",
    });
  }
});

// ========================================
// REMOVE PHOTO FROM SHOP
// PHOTO REMAINS IN GALLERY
// ========================================

router.patch("/:id/remove-from-shop", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid photo ID.",
      });
    }

    const photo = await Photo.findById(id);

    if (!photo) {
      return res.status(404).json({
        success: false,
        message: "Photo not found.",
      });
    }

    photo.showInShop = false;
    photo.showInGallery = true;

    await photo.save();

    return res.status(200).json({
      success: true,
      message: "Photo removed from Shop. It remains in Gallery.",
      photo,
    });
  } catch (error) {
    console.error("Remove from Shop Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to remove photo from Shop.",
    });
  }
});

// ========================================
// DELETE PHOTO COMPLETELY
// REMOVES FROM GALLERY AND SHOP
// ========================================

router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid photo ID.",
      });
    }

    const photo = await Photo.findById(id);

    if (!photo) {
      return res.status(404).json({
        success: false,
        message: "Photo not found.",
      });
    }

    if (photo.imageUrl) {
      const filename = path.basename(photo.imageUrl);
      const filePath = path.join(uploadDir, filename);

      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await Photo.findByIdAndDelete(id);

    return res.status(200).json({
      success: true,
      message: "Photo deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Photo Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Photo deletion failed.",
    });
  }
});

// ========================================
// MULTER ERROR HANDLER
// ========================================

router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    const message =
      error.code === "LIMIT_FILE_SIZE"
        ? "Each image must be 5 MB or smaller."
        : error.code === "LIMIT_FILE_COUNT"
        ? "You can upload a maximum of 20 photos at once."
        : error.message;

    return res.status(400).json({
      success: false,
      message,
    });
  }

  if (error) {
    return res.status(400).json({
      success: false,
      message: error.message || "Photo upload failed.",
    });
  }

  next();
});

module.exports = router;

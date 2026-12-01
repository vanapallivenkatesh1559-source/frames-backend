
const express = require("express");
const router = express.Router();

const {
  adminLogin,
} = require("../controllers/adminController");

const adminAuth = require("../middleware/adminAuth");

router.post("/login", adminLogin);

router.get("/profile", adminAuth, (req, res) => {
  res.status(200).json({
    success: true,
    message: "Admin authenticated successfully",
    admin: req.admin,
  });
});

module.exports = router;

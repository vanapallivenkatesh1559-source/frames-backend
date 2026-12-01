
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Customer = require("../models/Customer");

// Normalize Indian mobile numbers
const normalizePhone = (phone) => {
  return String(phone || "").replace(/[\s-]/g, "").replace(/^\+91/, "");
};

// Generate JWT token
const generateToken = (customer) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing in .env");
  }

  return jwt.sign(
    {
      id: customer._id.toString(),
      role: "customer",
    },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );
};

// SEND OTP
exports.sendOTP = async (req, res) => {
  try {
    const phone = normalizePhone(req.body.phone);

    if (!/^[6-9]\d{9}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10-digit Indian mobile number",
      });
    }

    let customer = await Customer.findOne({ phone });

    if (!customer) {
      customer = new Customer({ phone });
    }

    // Generate a six-digit OTP
    const otp = crypto.randomInt(100000, 1000000).toString();

    // Store hashed OTP, not plain OTP
    customer.otpHash = await bcrypt.hash(otp, 10);

    // OTP expires after 5 minutes
    customer.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await customer.save();

    // DEVELOPMENT ONLY: Remove this before production
    if (process.env.NODE_ENV !== "production") {
      console.log(`Customer OTP for ${phone}: ${otp}`);
    }

    return res.status(200).json({
      success: true,
      message: "OTP generated successfully. Check backend terminal during development.",
    });
  } catch (error) {
    console.error("Send OTP error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to generate OTP",
    });
  }
};

// VERIFY OTP AND LOGIN / REGISTER
exports.verifyOTP = async (req, res) => {
  try {
    const phone = normalizePhone(req.body.phone);
    const { otp, fullName, email } = req.body;

    if (!/^[6-9]\d{9}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        message: "Invalid mobile number",
      });
    }

    if (!/^\d{6}$/.test(String(otp || ""))) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid six-digit OTP",
      });
    }

    const customer = await Customer.findOne({ phone })
      .select("+otpHash +otpExpiresAt");

    if (!customer || !customer.otpHash || !customer.otpExpiresAt) {
      return res.status(400).json({
        success: false,
        message: "Please request a new OTP",
      });
    }

    if (customer.otpExpiresAt.getTime() < Date.now()) {
      return res.status(400).json({
        success: false,
        message: "OTP expired. Please request a new OTP",
      });
    }

    const isMatch = await bcrypt.compare(
      String(otp),
      customer.otpHash
    );

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Incorrect OTP",
      });
    }

    // Save customer details when provided
    if (fullName) {
      customer.fullName = String(fullName).trim();
    }

    if (email) {
      customer.email = String(email).trim().toLowerCase();
    }

    customer.isVerified = true;

    // Clear OTP after successful verification
    customer.otpHash = undefined;
    customer.otpExpiresAt = undefined;

    await customer.save();

    const token = generateToken(customer);

    return res.status(200).json({
      success: true,
      message: "Customer login successful",
      token,
      customer: {
        id: customer._id,
        fullName: customer.fullName,
        email: customer.email,
        phone: customer.phone,
        isVerified: customer.isVerified,
      },
    });
  } catch (error) {
    console.error("Verify OTP error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify OTP",
    });
  }
};

// GET LOGGED-IN CUSTOMER PROFILE
exports.getMyProfile = async (req, res) => {
  try {
    const customer = await Customer.findById(req.customer.id).select(
      "-otpHash -otpExpiresAt"
    );

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    return res.status(200).json({
      success: true,
      customer,
    });
  } catch (error) {
    console.error("Get customer profile error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch customer profile",
    });
  }
};

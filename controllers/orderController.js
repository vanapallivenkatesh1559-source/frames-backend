
const mongoose = require("mongoose");
const crypto = require("crypto");

const Order = require("../models/Order");
const Photo = require("../models/Photo");
const Customer = require("../models/Customer");

// ======================================
// SIZE MAPPING
// ======================================

const sizeMap = {
  size4x6: {
    stockKey: "size4x6",
    label: "4×6 inch",
  },
  size8x10: {
    stockKey: "size8x10",
    label: "8×10 inch",
  },
  size12x18: {
    stockKey: "size12x18",
    label: "12×18 inch",
  },
  "4×6 inch": {
    stockKey: "size4x6",
    label: "4×6 inch",
  },
  "8×10 inch": {
    stockKey: "size8x10",
    label: "8×10 inch",
  },
  "12×18 inch": {
    stockKey: "size12x18",
    label: "12×18 inch",
  },
};

// ======================================
// GENERATE UNIQUE ORDER NUMBER
// ======================================

const generateOrderNumber = () => {
  return `VK-${Date.now()}-${crypto
    .randomUUID()
    .replace(/-/g, "")
    .substring(0, 8)
    .toUpperCase()}`;
};

// ======================================
// CREATE ORDER
// ======================================

const createOrder = async (req, res) => {
  const reservedItems = [];

  try {
    console.log("================================");
    console.log("NEW ORDER REQUEST RECEIVED");
    console.log("================================");

    const {
      fullName,
      email,
      phone,
      address,
      city,
      state,
      pincode,
      cart,
      paymentMethod,
    } = req.body;

    const customerFields = [
      fullName,
      email,
      phone,
      address,
      city,
      state,
      pincode,
    ];

    const invalidDetails = customerFields.some(
      (value) => typeof value !== "string" || !value.trim()
    );

    if (invalidDetails) {
      return res.status(400).json({
        success: false,
        message: "Please provide all customer and delivery details.",
      });
    }

    if (!Array.isArray(cart) || cart.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Your cart is empty.",
      });
    }

    if (paymentMethod && paymentMethod !== "COD") {
      return res.status(400).json({
        success: false,
        message: "Currently only Cash on Delivery is supported.",
      });
    }

    // ==================================
    // PREPARE ORDER ITEMS
    // ==================================

    const items = [];

    for (const cartItem of cart) {
      const photoId = cartItem.photoId || cartItem.id;
      const quantity = Number(cartItem.quantity);
      const selectedSize = sizeMap[cartItem.size];

      if (
        !photoId ||
        !mongoose.isValidObjectId(photoId) ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        !selectedSize
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid photo ID, size, or quantity.",
        });
      }

      const photo = await Photo.findOne({
        _id: photoId,
        showInShop: true,
      });

      if (!photo) {
        return res.status(404).json({
          success: false,
          message: "A photo in your cart is unavailable in the shop.",
        });
      }

      const price = Number(
        photo.prices?.[selectedSize.stockKey]
      );

      if (!Number.isFinite(price) || price < 0) {
        return res.status(400).json({
          success: false,
          message: `Invalid price for ${photo.title}.`,
        });
      }

      items.push({
        photoId: photo._id,
        name: photo.title,
        image: photo.imageUrl || "",
        category: photo.category || "",
        size: selectedSize.label,
        price,
        quantity,
        subtotal: price * quantity,
      });
    }

    // ==================================
    // CALCULATE TOTAL
    // ==================================

    const subtotal = items.reduce(
      (total, item) => total + item.subtotal,
      0
    );

    const shippingCharge = 0;
    const totalAmount = subtotal + shippingCharge;

    // ==================================
    // REDUCE STOCK
    // ==================================

    for (const item of items) {
      const selectedSize = sizeMap[item.size];
      const stockPath = `stock.${selectedSize.stockKey}`;

      const updatedPhoto = await Photo.findOneAndUpdate(
        {
          _id: item.photoId,
          showInShop: true,
          [stockPath]: {
            $gte: item.quantity,
          },
        },
        {
          $inc: {
            [stockPath]: -item.quantity,
          },
        },
        {
          new: true,
        }
      );

      if (!updatedPhoto) {
        throw new Error(
          `Insufficient stock for ${item.name} (${item.size}). Please update your cart.`
        );
      }

      reservedItems.push({
        photoId: item.photoId,
        stockKey: selectedSize.stockKey,
        quantity: item.quantity,
      });
    }

    // ==================================
    // FIND LOGGED-IN CUSTOMER
    // ==================================

    let customerId = null;

    if (req.customer?.id) {
      const customer = await Customer.findById(req.customer.id);

      if (customer) {
        customerId = customer._id;
      }
    }

    // ==================================
    // CREATE ORDER
    // ==================================

    const orderData = {
      orderNumber: generateOrderNumber(),

      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      address: address.trim(),
      city: city.trim(),
      state: state.trim(),
      pincode: pincode.trim(),

      items,

      subtotal,
      shippingCharge,
      totalAmount,

      paymentMethod: "COD",
      paymentStatus: "Pending",
      orderStatus: "Pending",
    };

    // Include customer ID if the schema supports it.
    if (customerId) {
      orderData.customerId = customerId;
    }

    console.log("Order Number:", orderData.orderNumber);

    const order = await Order.create(orderData);

    console.log("ORDER SAVED SUCCESSFULLY");
    console.log("Order ID:", order._id);
    console.log("Order Number:", order.orderNumber);

    return res.status(201).json({
      success: true,
      message: "Order placed successfully!",
      order,
    });
  } catch (error) {
    console.error("CREATE ORDER ERROR:", error);

    // ==================================
    // RESTORE STOCK IF ORDER FAILED
    // ==================================

    if (reservedItems.length > 0) {
      try {
        for (const reserved of reservedItems) {
          await Photo.updateOne(
            {
              _id: reserved.photoId,
            },
            {
              $inc: {
                [`stock.${reserved.stockKey}`]: reserved.quantity,
              },
            }
          );
        }

        console.log("Reserved stock restored.");
      } catch (restoreError) {
        console.error("STOCK RESTORATION ERROR:", restoreError);
      }
    }

    const isClientError = error.message.includes("Insufficient stock");

    return res.status(isClientError ? 400 : 500).json({
      success: false,
      message: error.message || "Unable to place order.",
    });
  }
};

// ======================================
// GET ALL ORDERS (ADMIN)
// ======================================

const getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find().sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error("Get All Orders Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch orders.",
    });
  }
};

// ======================================
// GET SINGLE ORDER
// ======================================

const getOrderById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    return res.status(200).json({
      success: true,
      order,
    });
  } catch (error) {
    console.error("Get Order Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch order.",
    });
  }
};

// ======================================
// UPDATE ORDER STATUS (ADMIN)
// ======================================

const updateOrderStatus = async (req, res) => {
  try {
    const { orderStatus } = req.body;

    const allowedStatuses = [
      "Pending",
      "Confirmed",
      "Processing",
      "Shipped",
      "Delivered",
      "Cancelled",
    ];

    if (!allowedStatuses.includes(orderStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status.",
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { orderStatus },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Order status updated successfully.",
      order,
    });
  } catch (error) {
    console.error("Update Order Status Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update order status.",
    });
  }
};

// ======================================
// GET LOGGED-IN CUSTOMER'S ORDERS
// ======================================

const getMyOrders = async (req, res) => {
  try {
    const customer = await Customer.findById(req.customer.id);

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found.",
      });
    }

    const conditions = [];

    if (customer.email) {
      conditions.push({
        email: customer.email.trim().toLowerCase(),
      });
    }

    if (customer.phone) {
      conditions.push({
        phone: customer.phone.trim(),
      });
    }

    if (customer._id) {
      conditions.push({
        customerId: customer._id,
      });
    }

    if (conditions.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        orders: [],
      });
    }

    const orders = await Order.find({
      $or: conditions,
    }).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error("Get My Orders Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch your orders.",
    });
  }
};

// ======================================
// EXPORT CONTROLLERS
// ======================================

module.exports = {
  createOrder,
  getAllOrders,
  getOrderById,
  updateOrderStatus,
  getMyOrders,
};

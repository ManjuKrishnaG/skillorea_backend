import express from "express"
import Razorpay from "razorpay"
import crypto from "crypto"
import mongoose from "mongoose";
import studentModel from "../../models/student_models/studentModel.js";
import Transaction from "../../models/student_models/transaction_model.js";
import moment from "moment-timezone";
import { SendEmailCommand, SESClient } from "@aws-sdk/client-ses";
import { sendCustomEmail } from "../../utils/sendEmail.js";
import { createEmailForSubscription } from "../../utils/subscriptionMailTemplate.js";
import MenuPackage from "../../models/menus_models/packageMenuModel.js";
import Menu from "../../models/menus_models/menusModel.js";
import roles_menu_permission_Model from "../../models/menus_models/roles_menu_permission_Model.js";



// Adding Menus Helper Function

const addMenuForUser = async (user_id, role_id, menu_ids) => {
  if (!role_id) {
    throw new Error("Role ID is required")
  }
  if (!user_id) {
    throw new Error("user ID is required")
  }
  if (!Array.isArray(menu_ids)) {
    throw new Error("menu ID is required")
  }


  console.log("Payloads", role_id, "userId", user_id, "menu Ids", menu_ids)


  try {
    const menuItemIds = menu_ids.map((id) => id.toString())
    // Get all menus for the role
    const allMenus = await Menu.find({ roleId: role_id });
    const flatMenuItems = [];

    // Flatten all menu items (main menus, submenus, branches)
    for (const menu of allMenus) {
      flatMenuItems.push({ _id: menu._id, level: 'main' });

      for (const submenu of menu.submenus || []) {
        flatMenuItems.push({ _id: submenu._id, level: 'submenu', parent: menu._id });

        for (const branch of submenu.branches || []) {
          flatMenuItems.push({ _id: branch._id, level: 'branch', parent: submenu._id });
        }
      }
    }

    // Get existing permissions for the user
    const existingPermissions = await roles_menu_permission_Model.find({ userId: user_id });

    // Create a map of existing permissions for quick lookup
    const existingPermissionMap = new Map();
    for (const perm of existingPermissions) {
      existingPermissionMap.set(perm.menuId.toString(), perm);
    }

    const grantedMenus = [];
    const restrictedMenus = [];

    // Process each menu item
    for (const item of flatMenuItems) {
      const itemId = item._id.toString();
      const isInMenuIds = menuItemIds.includes(itemId);

      if (existingPermissionMap.has(itemId)) {
        // Permission exists — update active status
        const existing = existingPermissionMap.get(itemId);
        if (existing.active !== isInMenuIds) {
          existing.active = isInMenuIds;
          await existing.save();
        }
      } else {
        // Create new permission if menu is granted
        if (isInMenuIds) {
          await roles_menu_permission_Model.create({
            userId: user_id,
            menuId: item._id,
            active: true,
          });
        }
      }

      // Track updated items for response
      if (isInMenuIds) {
        grantedMenus.push(itemId);
      } else {
        restrictedMenus.push(itemId);
      }
    }

    return {
      message: 'Menu permissions updated for the user.',
      grantedMenus,
      restrictedMenus,
      summary: {
        grantedCount: grantedMenus.length,
        restrictedCount: restrictedMenus.length,
      }
    };
  } catch (error) {
    console.error("Error in addMenuForUser:", error);
    throw new Error(error.message || "Error adding menu permission for user");
  }
}
const getRazorpayInstance = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new Error('Razorpay credentials not configured');
  }
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
};

// Validate signature
const validateSignature = (orderId, paymentId, signature) => {
  const text = `${orderId}|${paymentId}`;
  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(text)
    .digest('hex');
  return expectedSignature === signature;
};

// Validate webhook signature
const validateWebhookSignature = (body, signature) => {
  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(body)
    .digest('hex');
  return expectedSignature === signature;
};

// Validate amount
const validateAmount = (amount) => {
  const numAmount = Number(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    throw new Error('Invalid amount');
  }
  return numAmount;
};

// Check for Active SUbscription

const activateSubscription = async (userId, packageName) => {
  try {
    const startDate = moment().tz("Asia/Kolkata").toDate()
    const endDate = moment().tz("Asia/kolkata").add(12, "months").toDate()

    // const remainingDays = moment(endDate).diff(moment(startDate), "days");

    const subscriptionData = {
      package_name: packageName,
      is_active: true,
      start_date: startDate,
      end_date: endDate,
      // remaining_days: remainingDays,
      renewal_required: false
    }

    const student = await studentModel.findByIdAndUpdate(
      userId,
      {
        subscription: subscriptionData
      },
      { new: true }
    )

    if (!student) {
      throw new Error('Student not found');
    }

    return student
  } catch (error) {
    throw error;
  }
}



// CREATE ORDER
export const createPayment = async (req, res) => {
  let session;

  try {
    session = await mongoose.startSession();
    session.startTransaction();

    const sub = req.user?.sub;
    if (!sub) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
        forceLogout: true,
      });
    }

    const student = await studentModel
      .findOne({ cognito_sub: sub })
      .select('_id student_email student_mobile_number student_first_name student_last_name subscription')
      .session(session);

    if (!student) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        success: false,
        message: 'No student found',
      });
    }



    const { package_name, notes, currency } = req.body;

    if (!package_name || !package_name.toLowerCase().includes('skillorea hub')) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        success: false,
        message: "Package name must include 'Skillorea Hub'",
      });
    }

    const packages = {
      'Skillorea Hub': 1,
    };

    const foundKey = Object.keys(packages).find(
      (key) => key.toLowerCase() === package_name.toLowerCase()
    );

    if (!foundKey) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        success: false,
        message: 'Invalid package',
      });
    }

    // Check for active package
    const activeSamePackage = student.subscription?.package_name === foundKey
    if (activeSamePackage) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        success: false,
        message: 'Package already in active',
      });
    }
    const amount = validateAmount(packages[foundKey]);
    const razorpay = getRazorpayInstance();

    const orderData = {
      amount: amount * 100,
      currency: currency || 'INR',
      receipt: `receipt_${Date.now()}`,
      notes: notes || {},
      partial_payment: false,
      payment_capture: 1, // ✅ AUTO-CAPTURE ENABLED
    };

    let retries = 3;
    let order;

    while (retries > 0) {
      try {
        order = await razorpay.orders.create(orderData);
        break;
      } catch (error) {
        retries--;
        if (retries === 0) throw error;
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }

    const transaction = new Transaction({
      orderId: order.id,
      amount: order.amount / 100, // Store in base currency
      currency: order.currency,
      receipt: order.receipt,
      status: 'created',
      userId: student._id,
      userEmail: student.student_email || null,
      userPhone: student.student_mobile_number || null,
      userName:
        student?.student_first_name || student?.student_last_name
          ? `${student.student_first_name ?? ""} ${student.student_last_name ?? ""}`.trim()
          : "",
      description: `Payment for ${foundKey}`,
      packageName: foundKey,
      notes: order.notes,
      ipAddress: req.ip || null,
      userAgent: req.get('User-Agent') || null,
    });

    await transaction.save({ session });
    await session.commitTransaction();
    session.endSession();

    return res.status(201).json({
      success: true,
      message: 'Order created successfully',
      data: {
        orderId: order.id,
        amount: order.amount / 100,
        currency: order.currency,
        receipt: order.receipt,
        keyId: process.env.RAZORPAY_KEY_ID,
      },
    });
  } catch (error) {
    if (session) {
      await session.abortTransaction();
      session.endSession();
    }
    console.error('Error in createPayment:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal Server Error',
      error: error.message,
    });
  }
};

// VERIFY PAYMENT (Frontend callback - for immediate user feedback only)
export const verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
      error
    } = req.body;


    // Convert error to object if it's a stringified JSON
    let parsedError = error;
    if (typeof error === "string") {
      try {
        parsedError = JSON.parse(error);
      } catch (e) {
        parsedError = { description: error };
      }
    }

    // HANDLE FAILURE
    if (parsedError) {
      const transaction = await Transaction.findByOrderId(
        parsedError.metadata?.order_id || razorpay_order_id
      );

      if (transaction && transaction.status !== "failed") {
        await transaction.markAsFailed({
          code: parsedError.code || "PAYMENT_FAILED",
          description: parsedError.description || "Payment failed",
          reason: parsedError.reason || "Unknown error",
        });
      }
      return res.status(400).json({ success: false, message: "Payment failed" });
    }
    
    // VALIDATE INPUT
    if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: 'Payment ID, Order ID, and Signature are required',
      });
    }

    // FIND TRANSACTION
    const transaction = await Transaction.findByOrderId(razorpay_order_id).populate("userId", "_id role_id")
    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found',
      });
    }

    console.log("Transaction", transaction)




    // ✅ IDEMPOTENCY CHECK
    if (transaction.status === 'paid') {
      return res.status(200).json({
        success: true,
        message: 'Payment already verified',
        data: {
          transactionId: transaction.paymentId,
          orderId: transaction.orderId,
          status: transaction.status,
          amount: transaction.amount,
          currency: transaction.currency,
        },
      });
    }

    // VERIFY SIGNATURE
    const isValidSignature = validateSignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    );

    if (!isValidSignature) {
      await transaction.markAsFailed({
        code: 'SIGNATURE_VERIFICATION_FAILED',
        description: 'Invalid payment signature',
        reason: 'Signature mismatch',
      });

      return res.status(400).json({
        success: false,
        message: 'Invalid payment signature',
      });
    }

    // FETCH PAYMENT DETAILS FROM RAZORPAY
    const razorpay = getRazorpayInstance();
    let paymentDetails;

    try {
      paymentDetails = await razorpay.payments.fetch(razorpay_payment_id);
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch payment details from Razorpay',
        error: error.message,
      });
    }

    // ✅ VERIFY AMOUNT MATCHES
    const expectedAmount = transaction.amount * 100; // Convert to paise
    if (paymentDetails.amount !== expectedAmount) {
      await transaction.markAsFailed({
        code: 'AMOUNT_MISMATCH',
        description: `Expected ₹${transaction.amount}, got ₹${paymentDetails.amount / 100}`,
        reason: 'Payment amount does not match order amount',
      });

      return res.status(400).json({
        success: false,
        message: 'Payment amount mismatch',
        expected: transaction.amount,
        received: paymentDetails.amount / 100,
      });
    }

    // ✅ VERIFY ORDER ID MATCHES
    if (paymentDetails.order_id !== razorpay_order_id) {
      await transaction.markAsFailed({
        code: 'ORDER_ID_MISMATCH',
        description: 'Payment order ID does not match',
        reason: 'Order ID mismatch',
      });

      return res.status(400).json({
        success: false,
        message: 'Order ID mismatch',
      });
    }

    // ✅ VERIFY STATUS IS CAPTURED (auto-capture should handle this)
    if (paymentDetails.status !== 'captured') {
      // Payment might still be processing, webhook will handle final update
      return res.status(202).json({
        success: false,
        message: `Payment is ${paymentDetails.status}, not captured yet`,
        status: paymentDetails.status,
        note: 'Payment is being processed. You will receive confirmation shortly.',
      });
    }

    // UPDATE TRANSACTION (Optimistic update - webhook will confirm)
    try {
      await transaction.markAsPaid({
        paymentId: razorpay_payment_id,
        signature: razorpay_signature,
        method: paymentDetails.method,
      });

      transaction.attemptedAt = new Date(paymentDetails.created_at * 1000);
      await transaction.save();

      const packageName = transaction.packageName || "Skillorea"
      await activateSubscription(transaction.userId, packageName)
      const menus = await MenuPackage.findOne({
        package_name: packageName
      })
      console.log("Package name", packageName)
      console.log("menus", menus)

      if (menus) {
        try {
          await addMenuForUser(transaction.userId?._id, transaction.userId?.role_id, menus.menuIds)
        } catch (error) {
          console.log("Error updating menus for package", error)
        }
      }

      const emailTemplate = createEmailForSubscription(transaction.userEmail, transaction.userName, transaction.paymentId || "", transaction.amount)

      await sendCustomEmail(emailTemplate)
    } catch (dbError) {
      // ⚠️ CRITICAL: Payment succeeded but DB update failed
      // Log for manual reconciliation
      console.error('CRITICAL: Payment captured but DB update failed', {
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        error: dbError.message,
      });

      // Still return success to user (webhook will fix DB)
      return res.status(200).json({
        success: true,
        message: 'Payment verified successfully (confirmation pending)',
        warning: 'Your payment was successful. Confirmation will be sent shortly.',
        data: {
          transactionId: razorpay_payment_id,
          orderId: razorpay_order_id,
          status: 'processing',
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Payment verified successfully',
      data: {
        transactionId: paymentDetails.id,
        orderId: paymentDetails.order_id,
        status: paymentDetails.status,
        amount: paymentDetails.amount / 100,
        currency: paymentDetails.currency,
        method: paymentDetails.method,
        createdAt: new Date(paymentDetails.created_at * 1000).toISOString(),
        subscription: {
          package: transaction.packageName || 'Skillorea Hub',
          validityMonths: 12,
        },
      },
    });
  } catch (error) {
    console.error('Error in verifyPayment:', error);
    return res.status(500).json({
      success: false,
      message: 'Payment verification failed',
      error: error.message,
    });
  }
};

export const handleWebhook = async (req, res) => {
  try {
    // Convert raw body to string for signature validation
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body.toString("utf8")
      : JSON.stringify(req.body);

    const signature = req.headers["x-razorpay-signature"];


    // Verify webhook signature
    if (!validateWebhookSignature(rawBody, signature)) {
      console.error("Invalid webhook signature");
      return res.status(400).json({ error: "Invalid signature" });
    }

    // Parse JSON safely
    let parsedBody;
    try {
      parsedBody = JSON.parse(rawBody);
    } catch (err) {
      console.error("Webhook: Failed to parse JSON body", err);
      return res.status(400).json({ error: "Invalid JSON" });
    }

    const event = parsedBody.event;
    const payment = parsedBody.payload?.payment?.entity;

    if (!payment) {
      console.error("Webhook: Payment object missing", parsedBody);
      return res.status(400).json({ error: "Payment object missing" });
    }

    console.log(`Webhook received: ${event}`, {
      paymentId: payment.id,
      orderId: payment.order_id,
      status: payment.status,
    });

    // Find transaction in your database
    const transaction = await Transaction.findByOrderId(payment.order_id).populate("userId", "_id role_id")
    if (!transaction) {
      console.error("Webhook: Transaction not found", {
        orderId: payment.order_id,
        paymentId: payment.id,
      });
      return res.status(200).json({ received: true }); // Still acknowledge
    }


    // Handle events
    switch (event) {
      case "payment.captured":
        if (transaction.status !== "paid") {
          const expectedAmount = transaction.amount * 100;
          if (payment.amount !== expectedAmount) {
            console.error("Webhook: Amount mismatch", {
              expected: expectedAmount,
              received: payment.amount,
            });
            await transaction.markAsFailed({
              code: "WEBHOOK_AMOUNT_MISMATCH",
              description: `Amount mismatch in webhook`,
              reason: `Expected ${expectedAmount}, got ${payment.amount}`,
            });
            break;
          }

          await transaction.markAsPaid({
            paymentId: payment.id,
            method: payment.method,
            signature: "webhook_verified",
          });

          transaction.attemptedAt = new Date(payment.created_at * 1000);
          await transaction.save();

          try {
            const packageName = transaction.packageName || 'Skillorea Hub';
            await activateSubscription(transaction.userId, packageName);
            const menus = await MenuPackage.findOne({
              package_name: packageName
            })
            if (menus) {
              try {
                await addMenuForUser(transaction.userId?._id, transaction.userId?.role_id, menus.menuIds)
              } catch (error) {
                console.log("Error updating menus for package", error)
              }
            }

          } catch (subError) {
            console.error("❌ Webhook: Failed to activate subscription", {
              orderId: payment.order_id,
              error: subError.message,
            });
          }

          console.log("Webhook: Payment marked as paid", {
            orderId: payment.order_id,
            paymentId: payment.id,
          });

          const packageName = transaction.packageName || "Skillorea"
          await activateSubscription(transaction.userId, packageName)
          const menus = await MenuPackage.findOne({
            package_name: packageName
          })
          console.log("Package name", packageName)
          console.log("menus", menus)

          console.log("Transaction", transaction)

          if (menus) {
            try {
              await addMenuForUser(transaction.userId?._id, transaction.userId?.role_id, menus.menuIds)
            } catch (error) {
              console.log("Error updating menus for package", error)
            }
          }

          const emailTemplate = createEmailForSubscription(transaction.userEmail, transaction.userName, transaction.paymentId || "", transaction.amount)

          await sendCustomEmail(emailTemplate)


          // TODO: Trigger order fulfillment, send confirmation email, etc.

        }
        break;

      case "payment.failed":
        if (transaction.status !== "failed") {
          await transaction.markAsFailed({
            code: payment.error_code || "PAYMENT_FAILED",
            description: payment.error_description || "Payment failed",
            reason: payment.error_reason || "Unknown error",
          });

          console.log("Webhook: Payment marked as failed", {
            orderId: payment.order_id,
            paymentId: payment.id,
            error: payment.error_code,
          });
        }
        break;

      case "payment.authorized":
        console.log(
          "Webhook: Payment authorized (auto-capture should handle)",
          { paymentId: payment.id }
        );
        break;

      default:
        console.log("Webhook: Unhandled event", event);
    }

    // Always acknowledge webhook
    return res.status(200).json({ received: true });
  } catch (error) {
    console.error("Webhook error:", error);
    return res.status(500).json({ error: "Webhook processing failed" });
  }
};

export const paymentHistory = async (req, res) => {
  const sub = req.user?.sub

  if(!sub){
    return res.status(401).json({ statusCode: 401, forceLogout : true, message: 'Access enied. No token provided.' });
  }

  try {
      const student = await studentModel.findOne({ cognito_sub: sub }).select('_id');
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found',
      });
    }
    // Status enums : 'created', 'attempted', 'paid', 'failed', 'refunded', 'cancelled'
    let { status } = req.query === "null" ? null : ""
    
    const transactions = await Transaction.getUserTransactions(student._id, status);

    return res.status(201).json({
      statusCode : 201,
      message: "Transaction fetched successfully",
      data: transactions,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode : 500,
      message : "Internal server error",
      error : process.env.NODE_ENV === "development" ? error.message : ""
    })
  }
}
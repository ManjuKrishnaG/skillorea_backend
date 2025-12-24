import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema(
  {
    // Razorpay IDs
    orderId: {
      type: String,
      required: true,
      unique: true,
    },
    paymentId: {
      type: String,
      default: null,
    },
    signature: {
      type: String,
      default: null,
    },

    // Transaction Details
    amount: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: 'INR',
      uppercase: true,
    },
    receipt: {
      type: String,
      required: true,
    },

    // Payment Status
    status: {
      type: String,
      enum: ['created', 'attempted', 'paid', 'failed', 'refunded', 'cancelled'],
      default: 'created',
      index: true,
    },

    // Payment Method
    paymentMethod: {
      type: String,
      enum: ['card', 'netbanking', 'upi', 'wallet', 'emi', 'other'],
      default: null,
    },

    // User Information
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
    },
    userEmail : {
      type : String,
      required : true
    },
    userPhone : {
      type : String,
      required : true
    },
      userName : {
      type : String,
      required : false
    }
,
    // Additional Details
    description: {
      type: String,
      default: null,
    },
    packageName : {
      type : String,
      default : null
    },
    notes: {
      type: Map,
      of: String,
      default: {},
    },

    // Error Handling
    errorCode: {
      type: String,
      default: null,
    },
    errorDescription: {
      type: String,
      default: null,
    },
    errorReason: {
      type: String,
      default: null,
    },

    // Refund Information
    refundStatus: {
      type: String,
      enum: ['none', 'partial', 'full'],
      default: 'none',
    },
    refundAmount: {
      type: Number,
      default: 0,
    },
    refundId: {
      type: String,
      default: null,
    },

    attemptedAt: {
      type: Date,
      default: null,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    failedAt: {
      type: Date,
      default: null,
    },

    // Metadata
    ipAddress: {
      type: String,
      default: null,
    },
    userAgent: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

transactionSchema.index({ userId: 1, status: 1 });
transactionSchema.index({ createdAt: -1 });
transactionSchema.index({ userEmail: 1 });

transactionSchema.methods.markAsPaid = function (paymentDetails) {
  this.status = 'paid';
  this.paymentId = paymentDetails.paymentId;
  this.signature = paymentDetails.signature;
  this.paymentMethod = paymentDetails.method;
  this.paidAt = new Date();
  return this.save();
};

transactionSchema.methods.markAsFailed = function (errorDetails) {
  this.status = 'failed';
  this.errorCode = errorDetails.code;
  this.errorDescription = errorDetails.description;
  this.errorReason = errorDetails.reason;
  this.failedAt = new Date();
  return this.save();
};

transactionSchema.methods.markAsRefunded = function (refundDetails) {
  this.refundStatus = refundDetails.isPartial ? 'partial' : 'full';
  this.refundAmount = refundDetails.amount;
  this.refundId = refundDetails.refundId;
  return this.save();
};

transactionSchema.statics.findByOrderId = function (orderId) {
  return this.findOne({ orderId })
};

transactionSchema.statics.findByPaymentId = function (paymentId) {
  return this.findOne({ paymentId });
};

transactionSchema.statics.getUserTransactions = function (userId, status = null) {
  const query = { userId };
  if (status) query.status = status;
  return this.find(query).sort({ createdAt: -1 });
};

transactionSchema.statics.getSuccessfulTransactions = function (userId) {
  return this.find({ userId, status: 'paid' }).sort({ paidAt: -1 });
};

transactionSchema.virtual('formattedAmount').get(function () {
  return `${this.currency} ${(this.amount / 100).toFixed(2)}`;
});

transactionSchema.set('toJSON', { virtuals: true });
transactionSchema.set('toObject', { virtuals: true });

const Transaction = mongoose.model('Transaction', transactionSchema);

export default Transaction
const mongoose = require('mongoose');

const uploadedFileSchema = new mongoose.Schema(
  {
    fieldId: {
      type: String,
      required: true,
    },
    fieldLabel: {
      type: String,
      default: '',
    },
    originalName: {
      type: String,
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    size: {
      type: Number,
      required: true,
    },
    url: {
      type: String,
      required: true,
    },
    publicId: {
      type: String,
      default: '',
    },
  },
  { _id: false }
);

const fieldSnapshotSchema = new mongoose.Schema(
  {
    fieldId: { type: String, required: true },
    label: { type: String, required: true },
    type: { type: String, required: true },
  },
  { _id: false }
);

const registrationSchema = new mongoose.Schema(
  {
    registrationCode: {
      type: String,
      unique: true,
      trim: true,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'Event reference is required'],
      index: true,
    },
    studentName: {
      type: String,
      default: 'Participant',
      trim: true,
    },
    email: {
      type: String,
      default: '',
      lowercase: true,
      trim: true,
    },
    answers: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    fieldSnapshots: {
      type: [fieldSnapshotSchema],
      default: [],
    },
    uploadedFiles: {
      type: [uploadedFileSchema],
      default: [],
    },
    registrationStatus: {
      type: String,
      enum: ['confirmed', 'pending', 'waitlisted', 'cancelled'],
      default: 'confirmed',
    },
    isPaidRegistration: {
      type: Boolean,
      default: false,
    },
    pricingCategoryId: {
      type: String,
      default: '',
      trim: true,
    },
    pricingCategoryName: {
      type: String,
      default: '',
      trim: true,
    },
    entryType: {
      type: String,
      enum: ['', 'solo', 'duo', 'team'],
      default: '',
    },
    teamSize: {
      type: Number,
      default: 1,
      min: 1,
    },
    teamGroupId: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    memberNumber: {
      type: Number,
      default: 1,
      min: 1,
    },
    isTeamMemberEntry: {
      type: Boolean,
      default: false,
    },
    teamMembers: {
      type: [
        new mongoose.Schema(
          {
            name: { type: String, default: '', trim: true, maxlength: 120 },
            email: { type: String, default: '', lowercase: true, trim: true, maxlength: 160 },
            prn: { type: String, default: '', trim: true, maxlength: 60 },
            answers: { type: mongoose.Schema.Types.Mixed, default: {} },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    feeAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    paymentStatus: {
      type: String,
      enum: ['not_required', 'pending', 'paid', 'failed', 'refunded'],
      default: 'not_required',
    },
    razorpayOrderId: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    razorpayOrderIds: {
      type: [String],
      default: [],
      index: true,
    },
    razorpayPaymentId: {
      type: String,
      default: '',
      trim: true,
    },
    razorpaySignature: {
      type: String,
      default: '',
      trim: true,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    confirmationEmailSentAt: {
      type: Date,
      default: null,
    },
    confirmationEmailError: {
      type: String,
      default: '',
      trim: true,
    },
    registeredAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Prevent duplicate email registration per event whenever an email is provided
registrationSchema.index(
  { eventId: 1, email: 1 },
  {
    unique: true,
    partialFilterExpression: {
      email: { $type: 'string', $gt: '' },
    },
  }
);

registrationSchema.index({ eventId: 1, registeredAt: -1 });
registrationSchema.index({ registrationStatus: 1 });

registrationSchema.pre('save', function assignCode() {
  if (!this.registrationCode) {
    const suffix = Math.random().toString(36).substring(2, 7).toUpperCase();
    const year = new Date().getFullYear();
    this.registrationCode = `REG-${year}-${suffix}`;
  }
});

module.exports = mongoose.model('Registration', registrationSchema);

const mongoose = require('mongoose');

const VALID_FIELD_TYPES = [
  'text',
  'textarea',
  'email',
  'phone',
  'number',
  'dropdown',
  'radio',
  'checkbox',
  'date',
  'file',
];

const formFieldSchema = new mongoose.Schema(
  {
    fieldId: {
      type: String,
      required: [true, 'fieldId is required'],
      trim: true,
    },
    type: {
      type: String,
      required: [true, 'Field type is required'],
      enum: {
        values: VALID_FIELD_TYPES,
        message: 'Unsupported field type: {VALUE}',
      },
    },
    label: {
      type: String,
      required: [true, 'Field label is required'],
      trim: true,
      maxlength: [160, 'Field label cannot exceed 160 characters'],
    },
    placeholder: {
      type: String,
      default: '',
      trim: true,
    },
    required: {
      type: Boolean,
      default: false,
    },
    helpText: {
      type: String,
      default: '',
      trim: true,
    },
    defaultValue: {
      type: mongoose.Schema.Types.Mixed,
      default: '',
    },
    options: {
      type: [String],
      default: [],
    },
    minLength: {
      type: Number,
      default: null,
      min: [0, 'minLength cannot be negative'],
    },
    maxLength: {
      type: Number,
      default: null,
      min: [0, 'maxLength cannot be negative'],
    },
    min: {
      type: Number,
      default: null,
    },
    max: {
      type: Number,
      default: null,
    },
    allowedFileTypes: {
      type: [String],
      default: ['.pdf', '.png', '.jpg', '.jpeg'],
    },
    maxFileSizeMB: {
      type: Number,
      default: 5,
      min: [0.1, 'maxFileSizeMB must be at least 0.1 MB'],
      max: [25, 'maxFileSizeMB cannot exceed 25 MB'],
    },
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Event title is required'],
      trim: true,
      maxlength: [160, 'Event title cannot exceed 160 characters'],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Event description is required'],
      trim: true,
    },
    banner: {
      type: String,
      default: '',
      trim: true,
    },
    bannerPublicId: {
      type: String,
      default: '',
      trim: true,
    },
    eventDate: {
      type: Date,
      required: [true, 'Event date is required'],
    },
    endDate: {
      type: Date,
      default: null,
    },
    eventDates: {
      type: [Date],
      default: [],
    },
    totalDays: {
      type: Number,
      default: 1,
      min: [1, 'Total days must be at least 1'],
    },
    attendanceMode: {
      type: String,
      enum: ['one_time', 'daily'],
      default: 'one_time',
    },
    closedAttendanceDays: {
      type: [Number],
      default: [],
    },
    registrationDeadline: {
      type: Date,
      required: [true, 'Registration deadline is required'],
    },
    venue: {
      type: String,
      required: [true, 'Event venue is required'],
      trim: true,
      maxlength: [200, 'Venue cannot exceed 200 characters'],
    },
    maxParticipants: {
      type: Number,
      default: 0,
      min: [0, 'Maximum participants cannot be negative'],
    },
    registrationStatus: {
      type: String,
      enum: ['open', 'closed'],
      default: 'open',
    },
    workflowType: {
      type: String,
      enum: ['standard', 'recruitment'],
      default: 'standard',
    },
    eventStatus: {
      type: String,
      enum: ['upcoming', 'completed', 'cancelled'],
      default: 'upcoming',
    },
    isPublished: {
      type: Boolean,
      default: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    whatsappConfig: {
      enabled: { type: Boolean, default: false },
      inviteLink: { type: String, default: '', trim: true },
    },
    emailConfig: {
      enabled: { type: Boolean, default: false },
      includeQrPass: { type: Boolean, default: true },
      includeReceiptPdf: { type: Boolean, default: true },
      customMessage: { type: String, default: '', trim: true, maxlength: 1000 },
    },
    isPaid: {
      type: Boolean,
      default: false,
    },
    pricingCategories: {
      type: [
        new mongoose.Schema(
          {
            categoryId: { type: String, required: true, trim: true },
            entryType: { type: String, enum: ['solo', 'duo', 'team'], default: 'solo' },
            name: { type: String, required: true, trim: true, maxlength: 100 },
            minTeamSize: { type: Number, default: 1, min: 1 },
            maxTeamSize: { type: Number, default: 1, min: 1 },
            fee: { type: Number, default: 0, min: 0 },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    registrationClosedMessage: {
      type: String,
      default: 'Registrations for this event are currently closed.',
      trim: true,
      maxlength: 500,
    },
    formFields: {
      type: [formFieldSchema],
      default: [],
      validate: {
        validator(fields) {
          const ids = fields.map((f) => f.fieldId);
          return ids.length === new Set(ids).size;
        },
        message: 'Each form field must have a unique fieldId',
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

eventSchema.index({ eventStatus: 1, eventDate: 1 });
eventSchema.index({ isPublished: 1, isFeatured: 1 });

const computeTotalDays = (startDate, endDate) => {
  if (!startDate) return 1;
  const start = new Date(startDate);
  if (Number.isNaN(start.getTime())) return 1;
  if (!endDate) return 1;
  const end = new Date(endDate);
  if (Number.isNaN(end.getTime())) return 1;
  const startUtc = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const endUtc = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  if (endUtc <= startUtc) return 1;
  return Math.floor((endUtc - startUtc) / 86400000) + 1;
};

eventSchema.pre('validate', function syncAttendanceDefaults() {
  if (Array.isArray(this.eventDates) && this.eventDates.length > 0) {
    const seen = new Set();
    const sortedUnique = [];
    const sorted = [...this.eventDates]
      .map((d) => new Date(d))
      .filter((d) => !Number.isNaN(d.getTime()))
      .sort((a, b) => a.getTime() - b.getTime());

    for (const d of sorted) {
      const key = String(d.getTime());
      if (!seen.has(key)) {
        seen.add(key);
        sortedUnique.push(d);
      }
    }

    if (sortedUnique.length > 0) {
      this.eventDates = sortedUnique;
      this.eventDate = sortedUnique[0];
      this.endDate = sortedUnique[sortedUnique.length - 1];
      this.totalDays = sortedUnique.length;
    }
  } else {
    if (!this.endDate || new Date(this.endDate) < new Date(this.eventDate)) {
      this.endDate = this.eventDate;
    }
    this.totalDays = computeTotalDays(this.eventDate, this.endDate);
  }

  if (this.totalDays <= 1) {
    this.attendanceMode = 'one_time';
  }
});

module.exports = mongoose.model('Event', eventSchema);
module.exports.VALID_FIELD_TYPES = VALID_FIELD_TYPES;
module.exports.computeTotalDays = computeTotalDays;

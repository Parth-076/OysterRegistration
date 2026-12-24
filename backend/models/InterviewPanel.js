const mongoose = require('mongoose');

const interviewerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    role: { type: String, default: '', trim: true, maxlength: 120 },
    email: { type: String, default: '', trim: true, lowercase: true },
  },
  { _id: false }
);

const interviewPanelSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'Event reference is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Panel name is required'],
      trim: true,
      maxlength: [120, 'Panel name cannot exceed 120 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Panel route slug is required'],
      trim: true,
      lowercase: true,
      maxlength: [60, 'Panel slug cannot exceed 60 characters'],
    },
    password: {
      type: String,
      default: '',
      select: false,
    },
    interviewers: {
      type: [interviewerSchema],
      default: [],
    },
    evaluationCriteria: {
      type: [
        new mongoose.Schema(
          {
            label: { type: String, required: true, trim: true, maxlength: 80 },
            maxScore: { type: Number, default: 10, min: 1 },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    scheduledAt: {
      type: Date,
      default: null,
    },
    location: {
      type: String,
      default: '',
      trim: true,
      maxlength: [200, 'Location cannot exceed 200 characters'],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  }
);

interviewPanelSchema.index({ eventId: 1, name: 1 }, { unique: true });
interviewPanelSchema.index({ slug: 1 }, { unique: true });

module.exports = mongoose.model('InterviewPanel', interviewPanelSchema);

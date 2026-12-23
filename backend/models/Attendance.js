const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'Event reference is required'],
      index: true,
    },
    registrationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Registration',
      required: [true, 'Registration reference is required'],
      index: true,
    },
    eventDay: {
      type: Number,
      required: [true, 'Event day is required'],
      min: [1, 'Event day must be at least 1'],
      default: 1,
    },
    attendanceDate: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['present', 'absent'],
      required: [true, 'Attendance status is required'],
    },
    markedAt: {
      type: Date,
      default: Date.now,
    },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
    markedByName: {
      type: String,
      default: '',
      trim: true,
    },
    lastModifiedAt: {
      type: Date,
      default: Date.now,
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

// Prevent duplicate attendance records for the same student and event day
attendanceSchema.index({ eventId: 1, registrationId: 1, eventDay: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);

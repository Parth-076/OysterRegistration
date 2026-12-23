const mongoose = require('mongoose');

const attendanceHistorySchema = new mongoose.Schema(
  {
    attendanceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Attendance',
      default: null,
    },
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
      required: true,
      min: 1,
      default: 1,
    },
    attendanceMode: {
      type: String,
      enum: ['one_time', 'daily'],
      required: true,
    },
    previousStatus: {
      type: String,
      enum: ['not_marked', 'present', 'absent'],
      required: true,
    },
    newStatus: {
      type: String,
      enum: ['not_marked', 'present', 'absent'],
      required: true,
    },
    action: {
      type: String,
      enum: [
        'mark_present',
        'mark_absent',
        'correct',
        'auto_absent_on_close',
        'reopen_day',
      ],
      required: true,
    },
    note: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
    changedByName: {
      type: String,
      default: '',
      trim: true,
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

attendanceHistorySchema.index({ eventId: 1, registrationId: 1, changedAt: -1 });

module.exports = mongoose.model('AttendanceHistory', attendanceHistorySchema);

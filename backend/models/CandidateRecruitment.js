const mongoose = require('mongoose');

const recruitmentHistorySchema = new mongoose.Schema(
  {
    previousStage: {
      type: String,
      enum: ['', 'registered', 'aptitude', 'interview', 'selected', 'rejected'],
      default: '',
    },
    newStage: {
      type: String,
      enum: ['registered', 'aptitude', 'interview', 'selected', 'rejected'],
      required: true,
    },
    action: {
      type: String,
      enum: [
        'move_to_aptitude',
        'aptitude_pass',
        'aptitude_fail',
        'aptitude_undo',
        'assign_panel',
        'interview_selected',
        'interview_rejected',
        'interview_undo',
      ],
      required: true,
    },
    aptitudeScore: { type: Number, default: null },
    aptitudeResult: { type: String, default: '' },
    panelId: { type: mongoose.Schema.Types.ObjectId, ref: 'InterviewPanel', default: null },
    panelName: { type: String, default: '' },
    interviewScore: { type: Number, default: null },
    interviewFeedback: { type: String, default: '' },
    finalDecision: { type: String, default: '' },
    rejectionStage: { type: String, default: '' },
    note: { type: String, default: '', trim: true, maxlength: 500 },
    changedAt: { type: Date, default: Date.now },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
    changedByName: { type: String, default: '' },
  },
  { _id: false }
);

const candidateRecruitmentSchema = new mongoose.Schema(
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
    currentStage: {
      type: String,
      enum: ['registered', 'aptitude', 'interview', 'selected', 'rejected'],
      default: 'registered',
      index: true,
    },
    aptitudeScore: {
      type: Number,
      default: null,
    },
    aptitudeResult: {
      type: String,
      enum: ['pending', 'pass', 'fail'],
      default: 'pending',
    },
    aptitudeMarkedAt: {
      type: Date,
      default: null,
    },
    panelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InterviewPanel',
      default: null,
    },
    interviewDate: {
      type: Date,
      default: null,
    },
    interviewScore: {
      type: Number,
      default: null,
    },
    interviewFeedback: {
      type: String,
      default: '',
      trim: true,
      maxlength: 2000,
    },
    memberFeedbacks: {
      type: [
        new mongoose.Schema(
          {
            memberName: { type: String, required: true, trim: true, maxlength: 120 },
            role: { type: String, default: '', trim: true, maxlength: 120 },
            score: { type: Number, default: null },
            criteriaScores: {
              type: [
                new mongoose.Schema(
                  {
                    label: { type: String, required: true, trim: true, maxlength: 80 },
                    score: { type: Number, default: 0 },
                    maxScore: { type: Number, default: 10 },
                  },
                  { _id: false }
                ),
              ],
              default: [],
            },
            verdict: {
              type: String,
              enum: ['select', 'reject', 'neutral'],
              default: 'neutral',
            },
            feedback: { type: String, default: '', trim: true, maxlength: 1500 },
            submittedAt: { type: Date, default: Date.now },
          },
          { _id: true }
        ),
      ],
      default: [],
    },
    interviewRemarks: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    interviewDecision: {
      type: String,
      enum: ['pending', 'selected', 'rejected'],
      default: 'pending',
    },
    interviewEvaluatedAt: {
      type: Date,
      default: null,
    },
    finalDecision: {
      type: String,
      enum: ['in_progress', 'selected', 'rejected'],
      default: 'in_progress',
    },
    rejectionStage: {
      type: String,
      enum: ['', 'aptitude', 'interview'],
      default: '',
    },
    history: {
      type: [recruitmentHistorySchema],
      default: [],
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

candidateRecruitmentSchema.index({ eventId: 1, registrationId: 1 }, { unique: true });

module.exports = mongoose.model('CandidateRecruitment', candidateRecruitmentSchema);

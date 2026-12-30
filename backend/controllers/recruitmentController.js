const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const Attendance = require('../models/Attendance');
const InterviewPanel = require('../models/InterviewPanel');
const CandidateRecruitment = require('../models/CandidateRecruitment');
const AppError = require('../utils/AppError');
const { buildRecruitmentCsv } = require('../utils/csvExport');

const findEventByIdOrSlug = async (idOrSlug) => {
  if (mongoose.Types.ObjectId.isValid(idOrSlug)) {
    const byId = await Event.findById(idOrSlug);
    if (byId) return byId;
  }
  return Event.findOne({ slug: String(idOrSlug).toLowerCase() });
};

const extractCandidateMeta = (reg, event) => {
  const fields = [...(event.formFields || []), ...(reg.fieldSnapshots || [])];
  const answers = reg.answers || {};

  const findByPattern = (regex, fallbackTypes = []) => {
    for (const f of fields) {
      if (regex.test(f.label || '')) {
        const val = answers[f.fieldId];
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          return String(val).trim();
        }
      }
    }
    if (fallbackTypes.length > 0) {
      for (const f of fields) {
        if (fallbackTypes.includes(f.type)) {
          const val = answers[f.fieldId];
          if (val !== undefined && val !== null && String(val).trim() !== '') {
            return String(val).trim();
          }
        }
      }
    }
    return '';
  };

  return {
    prn: findByPattern(/\bprn\b|roll\s*no|enrollment|student\s*id/i),
    phone: findByPattern(/mobile|phone|contact|whatsapp/i, ['phone']),
    department: findByPattern(/department|branch|dept|stream/i),
    academicYear: findByPattern(/year|semester|class|cohort/i),
  };
};

const buildRecruitmentViewData = async (event) => {
  const [registrations, recruitments, panels, attendances] = await Promise.all([
    Registration.find({
      eventId: event._id,
      registrationStatus: { $ne: 'cancelled' },
    })
      .sort({ registeredAt: -1 })
      .lean(),
    CandidateRecruitment.find({ eventId: event._id }).lean(),
    InterviewPanel.find({ eventId: event._id }).select('+password').sort({ createdAt: 1 }).lean(),
    Attendance.find({ eventId: event._id, eventDay: 1 }).lean(),
  ]);

  const recMap = new Map(recruitments.map((r) => [String(r.registrationId), r]));
  const panelMap = new Map(panels.map((p) => [String(p._id), p]));
  const attMap = new Map(attendances.map((a) => [String(a.registrationId), a]));

  const departmentSet = new Set();
  for (const f of event.formFields || []) {
    if (/department|branch|dept|stream/i.test(f.label || '')) {
      for (const opt of f.options || []) {
        if (opt) departmentSet.add(opt);
      }
    }
  }

  const panelCandidateCounts = new Map();

  const candidates = registrations.map((reg) => {
    const meta = extractCandidateMeta(reg, event);
    if (meta.department) departmentSet.add(meta.department);

    const rec = recMap.get(String(reg._id));
    const att = attMap.get(String(reg._id));
    const currentStage = rec?.currentStage || 'registered';
    const panel = rec?.panelId ? panelMap.get(String(rec.panelId)) : null;

    if (panel) {
      panelCandidateCounts.set(
        String(panel._id),
        (panelCandidateCounts.get(String(panel._id)) || 0) + 1
      );
    }

    return {
      _id: reg._id,
      registrationCode: reg.registrationCode,
      studentName: reg.studentName,
      email: reg.email,
      registeredAt: reg.registeredAt,
      prn: meta.prn,
      phone: meta.phone,
      department: meta.department,
      academicYear: meta.academicYear,
      attendanceStatus: att ? att.status : 'absent',
      isAttendanceMarked: Boolean(att),
      attendanceMarkedAt: att?.markedAt || null,
      answers: reg.answers || {},
      fieldSnapshots: reg.fieldSnapshots || [],
      uploadedFiles: reg.uploadedFiles || [],
      currentStage,
      aptitudeScore: rec?.aptitudeScore ?? null,
      aptitudeResult: rec?.aptitudeResult || 'pending',
      aptitudeMarkedAt: rec?.aptitudeMarkedAt || null,
      panelId: panel ? panel._id : null,
      panelName: panel ? panel.name : '',
      panelInterviewers: panel ? panel.interviewers || [] : [],
      panelEvaluationCriteria: panel ? panel.evaluationCriteria || [] : [],
      panelLocation: panel ? panel.location || '' : '',
      interviewDate: rec?.interviewDate || panel?.scheduledAt || null,
      interviewScore: rec?.interviewScore ?? null,
      avgInterviewScore: (() => {
        const scores = (rec?.memberFeedbacks || [])
          .map((m) => m.score)
          .filter((s) => s !== null && s !== undefined && Number.isFinite(Number(s)));
        if (scores.length > 0) {
          return Math.round((scores.reduce((a, b) => a + Number(b), 0) / scores.length) * 10) / 10;
        }
        return rec?.interviewScore ?? null;
      })(),
      overallVerdict: (() => {
        if (rec?.interviewDecision && rec.interviewDecision !== 'pending') {
          return rec.interviewDecision;
        }
        const mfs = rec?.memberFeedbacks || [];
        if (mfs.length === 0) return 'pending';
        const sel = mfs.filter((m) => m.verdict === 'select').length;
        const rej = mfs.filter((m) => m.verdict === 'reject').length;
        if (sel > rej) return 'recommended';
        if (rej > sel) return 'not_recommended';
        return 'mixed';
      })(),
      memberFeedbacks: rec?.memberFeedbacks || [],
      interviewFeedback: rec?.interviewFeedback || '',
      interviewRemarks: rec?.interviewRemarks || '',
      interviewDecision: rec?.interviewDecision || 'pending',
      interviewEvaluatedAt: rec?.interviewEvaluatedAt || null,
      finalDecision: rec?.finalDecision || 'in_progress',
      rejectionStage: rec?.rejectionStage || '',
      falloutStage: rec?.rejectionStage || '',
      history: rec?.history || [],
    };
  });

  const stageCounts = {
    registered: candidates.length,
    aptitude: candidates.filter((c) => c.currentStage === 'aptitude').length,
    interview: candidates.filter((c) => c.currentStage === 'interview').length,
    selected: candidates.filter((c) => c.currentStage === 'selected').length,
    rejected: candidates.filter((c) => c.currentStage === 'rejected').length,
  };

  const summary = {
    totalRegistered: candidates.length,
    aptitudeAppeared: candidates.filter(
      (c) =>
        c.currentStage !== 'registered' ||
        c.aptitudeResult !== 'pending' ||
        c.aptitudeScore !== null
    ).length,
    aptitudeShortlisted: candidates.filter((c) => c.aptitudeResult === 'pass').length,
    interviewed: candidates.filter(
      (c) =>
        c.currentStage === 'interview' ||
        c.currentStage === 'selected' ||
        (c.currentStage === 'rejected' && c.rejectionStage === 'interview')
    ).length,
    selected: stageCounts.selected,
    rejected: stageCounts.rejected,
    stageCounts,
  };

  const enrichedPanels = panels.map((p) => {
    const { password, ...rest } = p;
    return {
      ...rest,
      hasPassword: Boolean(password),
      candidateCount: panelCandidateCounts.get(String(p._id)) || 0,
    };
  });

  return {
    event: {
      _id: event._id,
      title: event.title,
      slug: event.slug,
      eventDate: event.eventDate,
      venue: event.venue,
      workflowType: event.workflowType || 'standard',
      registrationStatus: event.registrationStatus || 'open',
      formFields: event.formFields || [],
    },
    summary,
    panels: enrichedPanels,
    departmentOptions: Array.from(departmentSet).sort(),
    candidates,
  };
};

const filterCandidates = (candidates, query) => {
  const {
    stage = 'all',
    search = '',
    finalDecision = '',
    falloutStage = '',
    department = '',
    panelId = '',
  } = query;

  let list = candidates;

  if (stage && stage !== 'all' && stage !== 'registered') {
    list = list.filter((c) => c.currentStage === stage);
  }
  if (finalDecision && ['in_progress', 'selected', 'rejected'].includes(finalDecision)) {
    list = list.filter((c) => c.finalDecision === finalDecision);
  }
  if (falloutStage && ['aptitude', 'interview'].includes(falloutStage)) {
    list = list.filter((c) => c.rejectionStage === falloutStage);
  }
  if (department) {
    const dLower = String(department).trim().toLowerCase();
    list = list.filter((c) => (c.department || '').toLowerCase() === dLower);
  }
  if (panelId) {
    list = list.filter((c) => String(c.panelId || '') === String(panelId));
  }
  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    list = list.filter(
      (c) =>
        (c.studentName || '').toLowerCase().includes(q) ||
        (c.prn || '').toLowerCase().includes(q) ||
        (c.registrationCode || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
    );
  }

  return list;
};

const getOrCreateCandidateRecord = async (eventId, registrationId) => {
  const registration = await Registration.findOne({
    _id: registrationId,
    eventId,
  });
  if (!registration) {
    throw new AppError('Candidate registration not found for this event.', 404);
  }
  if (registration.registrationStatus === 'cancelled') {
    throw new AppError('Cannot process a cancelled registration.', 400);
  }

  let rec = await CandidateRecruitment.findOne({ eventId, registrationId });
  if (!rec) {
    rec = new CandidateRecruitment({
      eventId,
      registrationId,
      currentStage: 'registered',
    });
  }
  return rec;
};

const getEventRecruitment = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.eventId);
    if (!event) {
      return next(new AppError('Event not found.', 404));
    }

    const viewData = await buildRecruitmentViewData(event);
    const filtered = filterCandidates(viewData.candidates, req.query);

    res.status(200).json({
      success: true,
      data: {
        ...viewData,
        allCandidates: viewData.candidates,
        candidates: filtered,
      },
    });
  } catch (err) {
    next(err);
  }
};

const moveToAptitude = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.eventId);
    if (!event) return next(new AppError('Event not found.', 404));

    const { registrationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(registrationId)) {
      return next(new AppError('Invalid registrationId.', 400));
    }

    const rec = await getOrCreateCandidateRecord(event._id, registrationId);
    if (rec.currentStage !== 'registered') {
      return next(
        new AppError(`Candidate is already in ${rec.currentStage} stage.`, 400)
      );
    }

    const adminName = req.admin?.name || req.admin?.email || 'Admin';
    rec.currentStage = 'aptitude';
    rec.history.push({
      previousStage: 'registered',
      newStage: 'aptitude',
      action: 'move_to_aptitude',
      finalDecision: 'in_progress',
      note: String(req.body?.note || '').trim(),
      changedAt: new Date(),
      changedBy: req.admin?._id || null,
      changedByName: adminName,
    });

    await rec.save();

    res.status(200).json({
      success: true,
      message: 'Candidate moved to Aptitude stage.',
      data: { recruitment: rec },
    });
  } catch (err) {
    next(err);
  }
};

const submitAptitudeResult = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.eventId);
    if (!event) return next(new AppError('Event not found.', 404));

    const { registrationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(registrationId)) {
      return next(new AppError('Invalid registrationId.', 400));
    }

    const { score, result, note = '' } = req.body;
    if (!['pass', 'fail'].includes(result)) {
      return next(new AppError('Aptitude result must be pass or fail.', 400));
    }

    const numericScore =
      score !== undefined && score !== null && score !== '' ? Number(score) : null;
    if (numericScore !== null && !Number.isFinite(numericScore)) {
      return next(new AppError('Aptitude score must be a valid number.', 400));
    }

    const rec = await getOrCreateCandidateRecord(event._id, registrationId);
    if (rec.currentStage !== 'aptitude') {
      return next(
        new AppError(
          `Candidate must be in Aptitude stage to record aptitude results (current: ${rec.currentStage}).`,
          400
        )
      );
    }

    const now = new Date();
    const adminName = req.admin?.name || req.admin?.email || 'Admin';
    const prevStage = rec.currentStage;

    rec.aptitudeScore = numericScore;
    rec.aptitudeResult = result;
    rec.aptitudeMarkedAt = now;

    if (result === 'pass') {
      rec.currentStage = 'interview';
      rec.finalDecision = 'in_progress';
      rec.rejectionStage = '';
    } else {
      rec.currentStage = 'rejected';
      rec.finalDecision = 'rejected';
      rec.rejectionStage = 'aptitude';
    }

    rec.history.push({
      previousStage: prevStage,
      newStage: rec.currentStage,
      action: result === 'pass' ? 'aptitude_pass' : 'aptitude_fail',
      aptitudeScore: numericScore,
      aptitudeResult: result,
      finalDecision: rec.finalDecision,
      rejectionStage: rec.rejectionStage,
      note: String(note || '').trim(),
      changedAt: now,
      changedBy: req.admin?._id || null,
      changedByName: adminName,
    });

    await rec.save();

    res.status(200).json({
      success: true,
      message:
        result === 'pass'
          ? 'Candidate passed Aptitude and is shortlisted for Interview.'
          : 'Candidate marked Rejected at Aptitude stage.',
      data: { recruitment: rec },
    });
  } catch (err) {
    next(err);
  }
};

const assignInterviewPanel = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.eventId);
    if (!event) return next(new AppError('Event not found.', 404));

    const { registrationId } = req.params;
    const { panelId, interviewDate, note = '' } = req.body;

    if (!mongoose.Types.ObjectId.isValid(registrationId) || !mongoose.Types.ObjectId.isValid(panelId)) {
      return next(new AppError('Valid registrationId and panelId are required.', 400));
    }

    const rec = await getOrCreateCandidateRecord(event._id, registrationId);
    if (rec.currentStage !== 'interview' || rec.aptitudeResult !== 'pass') {
      return next(
        new AppError(
          'Only aptitude-shortlisted candidates in the Interview stage can be assigned an interview panel.',
          400
        )
      );
    }

    const panel = await InterviewPanel.findOne({ _id: panelId, eventId: event._id });
    if (!panel) {
      return next(new AppError('Interview panel not found for this event.', 404));
    }

    let parsedDate = panel.scheduledAt || null;
    if (interviewDate) {
      const d = new Date(interviewDate);
      if (Number.isNaN(d.getTime())) {
        return next(new AppError('Invalid interviewDate.', 400));
      }
      parsedDate = d;
    }

    const adminName = req.admin?.name || req.admin?.email || 'Admin';
    rec.panelId = panel._id;
    rec.interviewDate = parsedDate;

    rec.history.push({
      previousStage: 'interview',
      newStage: 'interview',
      action: 'assign_panel',
      panelId: panel._id,
      panelName: panel.name,
      finalDecision: rec.finalDecision,
      note: String(note || '').trim(),
      changedAt: new Date(),
      changedBy: req.admin?._id || null,
      changedByName: adminName,
    });

    await rec.save();

    res.status(200).json({
      success: true,
      message: `Assigned to ${panel.name}.`,
      data: { recruitment: rec },
    });
  } catch (err) {
    next(err);
  }
};

const submitInterviewEvaluation = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.eventId);
    if (!event) return next(new AppError('Event not found.', 404));

    const { registrationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(registrationId)) {
      return next(new AppError('Invalid registrationId.', 400));
    }

    const { score, feedback = '', remarks = '', decision } = req.body;
    if (!['selected', 'rejected'].includes(decision)) {
      return next(new AppError('Interview decision must be selected or rejected.', 400));
    }

    const numericScore =
      score !== undefined && score !== null && score !== '' ? Number(score) : null;
    if (numericScore !== null && !Number.isFinite(numericScore)) {
      return next(new AppError('Interview score must be a valid number.', 400));
    }

    const rec = await getOrCreateCandidateRecord(event._id, registrationId);
    if (rec.currentStage !== 'interview' || rec.aptitudeResult !== 'pass') {
      return next(
        new AppError(
          'Only aptitude-shortlisted candidates in the Interview stage can be evaluated.',
          400
        )
      );
    }

    const panel = rec.panelId
      ? await InterviewPanel.findById(rec.panelId).select('name').lean()
      : null;

    const now = new Date();
    const adminName = req.admin?.name || req.admin?.email || 'Admin';

    rec.interviewScore = numericScore;
    rec.interviewFeedback = String(feedback || '').trim();
    rec.interviewRemarks = String(remarks || '').trim();
    rec.interviewDecision = decision;
    rec.interviewEvaluatedAt = now;
    rec.currentStage = decision;
    rec.finalDecision = decision;
    rec.rejectionStage = decision === 'rejected' ? 'interview' : '';

    rec.history.push({
      previousStage: 'interview',
      newStage: decision,
      action: decision === 'selected' ? 'interview_selected' : 'interview_rejected',
      panelId: rec.panelId || null,
      panelName: panel?.name || '',
      interviewScore: numericScore,
      interviewFeedback: rec.interviewFeedback,
      finalDecision: decision,
      rejectionStage: rec.rejectionStage,
      note: rec.interviewRemarks,
      changedAt: now,
      changedBy: req.admin?._id || null,
      changedByName: adminName,
    });

    await rec.save();

    res.status(200).json({
      success: true,
      message:
        decision === 'selected'
          ? 'Candidate marked Selected.'
          : 'Candidate marked Rejected at Interview stage.',
      data: { recruitment: rec },
    });
  } catch (err) {
    next(err);
  }
};

const normalizePanelSlug = (val) =>
  String(val || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '')
    .replace(/^-+|-+$/g, '');

const sanitizeInterviewers = (interviewers) => {
  if (!Array.isArray(interviewers)) return [];
  return interviewers
    .map((i) => {
      const name = typeof i === 'string' ? i.trim() : String(i?.name || '').trim();
      return name ? { name } : null;
    })
    .filter(Boolean);
};

const sanitizeEvaluationCriteria = (criteria) => {
  if (!Array.isArray(criteria)) return [];
  return criteria
    .map((c) => {
      const label = typeof c === 'string' ? c.trim() : String(c?.label || '').trim();
      if (!label) return null;
      const rawMax = Number(c?.maxScore);
      const maxScore = Number.isFinite(rawMax) && rawMax >= 1 ? rawMax : 10;
      return { label, maxScore };
    })
    .filter(Boolean);
};

const sanitizeCriteriaScores = (criteriaScores) => {
  if (!Array.isArray(criteriaScores)) return [];
  return criteriaScores
    .map((c) => {
      const label = String(c?.label || '').trim();
      if (!label) return null;
      const score = Number(c?.score);
      if (!Number.isFinite(score)) return null;
      const maxScore = Number.isFinite(Number(c?.maxScore)) ? Number(c.maxScore) : 10;
      return { label, score, maxScore };
    })
    .filter(Boolean);
};

const createInterviewPanel = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.eventId);
    if (!event) return next(new AppError('Event not found.', 404));

    const { name, slug, password = '', interviewers = [], evaluationCriteria = [] } = req.body;
    if (!name || !String(name).trim()) {
      return next(new AppError('Panel name is required.', 400));
    }

    let finalSlug = normalizePanelSlug(slug);
    if (!finalSlug) {
      const totalPanels = await InterviewPanel.countDocuments({});
      let candidateNum = totalPanels + 1;
      while (await InterviewPanel.exists({ slug: `panel${candidateNum}` })) {
        candidateNum += 1;
      }
      finalSlug = `panel${candidateNum}`;
    }

    const cleanPassword = String(password || '').trim();
    const hashedPassword = cleanPassword ? await bcrypt.hash(cleanPassword, 10) : '';

    const panel = await InterviewPanel.create({
      eventId: event._id,
      name: String(name).trim(),
      slug: finalSlug,
      password: hashedPassword,
      interviewers: sanitizeInterviewers(interviewers),
      evaluationCriteria: sanitizeEvaluationCriteria(evaluationCriteria),
      createdBy: req.admin?._id || null,
    });

    res.status(201).json({
      success: true,
      message: 'Interview panel created.',
      data: { panel },
    });
  } catch (err) {
    if (err && err.code === 11000) {
      const field = err.keyPattern?.slug ? 'route slug' : 'name';
      return next(new AppError(`An interview panel with this ${field} already exists.`, 409));
    }
    next(err);
  }
};

const updateInterviewPanel = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.eventId);
    if (!event) return next(new AppError('Event not found.', 404));

    const panel = await InterviewPanel.findOne({
      _id: req.params.panelId,
      eventId: event._id,
    }).select('+password');
    if (!panel) return next(new AppError('Interview panel not found.', 404));

    const { name, slug, password, interviewers, evaluationCriteria } = req.body;
    if (name !== undefined && String(name).trim()) panel.name = String(name).trim();
    if (slug !== undefined) {
      const cleanSlug = normalizePanelSlug(slug);
      if (!cleanSlug) {
        return next(new AppError('Panel route slug cannot be empty.', 400));
      }
      panel.slug = cleanSlug;
    }
    if (password !== undefined && String(password).trim() !== '') {
      panel.password = await bcrypt.hash(String(password).trim(), 10);
    }
    if (Array.isArray(interviewers)) {
      panel.interviewers = sanitizeInterviewers(interviewers);
    }
    if (Array.isArray(evaluationCriteria)) {
      panel.evaluationCriteria = sanitizeEvaluationCriteria(evaluationCriteria);
    }

    await panel.save();

    res.status(200).json({
      success: true,
      message: 'Interview panel updated.',
      data: { panel },
    });
  } catch (err) {
    if (err && err.code === 11000) {
      const field = err.keyPattern?.slug ? 'route slug' : 'name';
      return next(new AppError(`An interview panel with this ${field} already exists.`, 409));
    }
    next(err);
  }
};

const deleteInterviewPanel = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.eventId);
    if (!event) return next(new AppError('Event not found.', 404));

    const panel = await InterviewPanel.findOneAndDelete({
      _id: req.params.panelId,
      eventId: event._id,
    });
    if (!panel) return next(new AppError('Interview panel not found.', 404));

    await CandidateRecruitment.updateMany(
      { eventId: event._id, panelId: panel._id },
      { $set: { panelId: null } }
    );

    res.status(200).json({
      success: true,
      message: 'Interview panel deleted.',
    });
  } catch (err) {
    next(err);
  }
};

const exportRecruitmentCsv = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.eventId);
    if (!event) return next(new AppError('Event not found.', 404));

    const { stage = 'all' } = req.query;
    const viewData = await buildRecruitmentViewData(event);
    const filtered = filterCandidates(viewData.candidates, { ...req.query, stage });

    const csv = buildRecruitmentCsv(filtered);
    const stageSlug = stage === 'all' ? 'all-candidates' : `${stage}-candidates`;
    const filename = `${event.slug}-recruitment-${stageSlug}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
};

const submitMemberFeedback = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.eventId);
    if (!event) return next(new AppError('Event not found.', 404));

    const { registrationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(registrationId)) {
      return next(new AppError('Invalid registrationId.', 400));
    }

    const {
      memberName,
      role = '',
      score,
      criteriaScores = [],
      verdict = 'neutral',
      feedback = '',
    } = req.body;
    if (!memberName || !String(memberName).trim()) {
      return next(new AppError('Panel member name is required.', 400));
    }
    if (!['select', 'reject', 'neutral'].includes(verdict)) {
      return next(new AppError('Verdict must be select, reject, or neutral.', 400));
    }

    const cleanCriteria = sanitizeCriteriaScores(criteriaScores);
    let numericScore =
      score !== undefined && score !== null && score !== '' ? Number(score) : null;
    if (numericScore === null && cleanCriteria.length > 0) {
      numericScore = cleanCriteria.reduce((acc, c) => acc + c.score, 0);
    }
    if (numericScore !== null && !Number.isFinite(numericScore)) {
      return next(new AppError('Score must be a valid number.', 400));
    }

    const rec = await getOrCreateCandidateRecord(event._id, registrationId);
    if (rec.currentStage !== 'interview' && rec.currentStage !== 'selected' && rec.currentStage !== 'rejected') {
      return next(new AppError('Candidate must be in Interview stage to add panel feedback.', 400));
    }

    rec.memberFeedbacks.push({
      memberName: String(memberName).trim(),
      role: String(role || '').trim(),
      score: numericScore,
      criteriaScores: cleanCriteria,
      verdict,
      feedback: String(feedback || '').trim(),
      submittedAt: new Date(),
    });

    const scores = rec.memberFeedbacks
      .map((m) => m.score)
      .filter((s) => s !== null && s !== undefined && Number.isFinite(Number(s)));
    if (scores.length > 0) {
      rec.interviewScore = Math.round((scores.reduce((a, b) => a + Number(b), 0) / scores.length) * 10) / 10;
    }

    await rec.save();

    res.status(200).json({
      success: true,
      message: 'Member feedback recorded.',
      data: { recruitment: rec },
    });
  } catch (err) {
    next(err);
  }
};

const bulkRecruitmentAction = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.eventId);
    if (!event) return next(new AppError('Event not found.', 404));

    const { registrationIds, action, panelId } = req.body;
    const allowedActions = [
      'move_to_aptitude',
      'aptitude_pass',
      'aptitude_fail',
      'assign_panel',
      'interview_selected',
      'interview_rejected',
    ];
    if (!Array.isArray(registrationIds) || registrationIds.length === 0) {
      return next(new AppError('Please select at least one candidate.', 400));
    }
    if (!allowedActions.includes(action)) {
      return next(new AppError('Invalid bulk action.', 400));
    }

    let targetPanel = null;
    if (action === 'assign_panel') {
      if (!mongoose.Types.ObjectId.isValid(panelId)) {
        return next(new AppError('Please select a valid interview panel.', 400));
      }
      targetPanel = await InterviewPanel.findOne({ _id: panelId, eventId: event._id }).lean();
      if (!targetPanel) {
        return next(new AppError('Interview panel not found for this event.', 404));
      }
    }

    const now = new Date();
    const adminName = req.admin?.name || req.admin?.email || 'Admin';
    let processedCount = 0;
    let skippedCount = 0;

    for (const regId of registrationIds) {
      if (!mongoose.Types.ObjectId.isValid(regId)) {
        skippedCount += 1;
        continue;
      }

      try {
        const rec = await getOrCreateCandidateRecord(event._id, regId);
        const prevStage = rec.currentStage;

        if (action === 'move_to_aptitude') {
          if (rec.currentStage !== 'registered') {
            skippedCount += 1;
            continue;
          }
          rec.currentStage = 'aptitude';
          rec.history.push({
            previousStage: prevStage,
            newStage: 'aptitude',
            action: 'move_to_aptitude',
            finalDecision: 'in_progress',
            changedAt: now,
            changedBy: req.admin?._id || null,
            changedByName: adminName,
          });
        } else if (action === 'aptitude_pass' || action === 'aptitude_fail') {
          if (rec.currentStage !== 'aptitude' && rec.currentStage !== 'registered') {
            skippedCount += 1;
            continue;
          }
          const isPass = action === 'aptitude_pass';
          rec.aptitudeResult = isPass ? 'pass' : 'fail';
          rec.aptitudeMarkedAt = now;
          rec.currentStage = isPass ? 'interview' : 'rejected';
          rec.finalDecision = isPass ? 'in_progress' : 'rejected';
          rec.rejectionStage = isPass ? '' : 'aptitude';
          rec.history.push({
            previousStage: prevStage,
            newStage: rec.currentStage,
            action,
            aptitudeResult: rec.aptitudeResult,
            finalDecision: rec.finalDecision,
            rejectionStage: rec.rejectionStage,
            changedAt: now,
            changedBy: req.admin?._id || null,
            changedByName: adminName,
          });
        } else if (action === 'assign_panel') {
          if (rec.currentStage !== 'interview' || rec.aptitudeResult !== 'pass') {
            skippedCount += 1;
            continue;
          }
          rec.panelId = targetPanel._id;
          if (targetPanel.scheduledAt) {
            rec.interviewDate = targetPanel.scheduledAt;
          }
          rec.history.push({
            previousStage: prevStage,
            newStage: 'interview',
            action: 'assign_panel',
            panelId: targetPanel._id,
            panelName: targetPanel.name,
            finalDecision: rec.finalDecision,
            changedAt: now,
            changedBy: req.admin?._id || null,
            changedByName: adminName,
          });
        } else if (action === 'interview_selected' || action === 'interview_rejected') {
          if (rec.currentStage === 'rejected' || rec.currentStage === 'selected') {
            skippedCount += 1;
            continue;
          }
          const isSelected = action === 'interview_selected';
          rec.interviewDecision = isSelected ? 'selected' : 'rejected';
          rec.interviewEvaluatedAt = now;
          rec.currentStage = isSelected ? 'selected' : 'rejected';
          rec.finalDecision = isSelected ? 'selected' : 'rejected';
          rec.rejectionStage = isSelected ? '' : prevStage === 'aptitude' ? 'aptitude' : 'interview';
          rec.history.push({
            previousStage: prevStage,
            newStage: rec.currentStage,
            action,
            finalDecision: rec.finalDecision,
            rejectionStage: rec.rejectionStage,
            changedAt: now,
            changedBy: req.admin?._id || null,
            changedByName: adminName,
          });
        }

        await rec.save();
        processedCount += 1;
      } catch {
        skippedCount += 1;
      }
    }

    res.status(200).json({
      success: true,
      message: `Updated ${processedCount} candidate(s)${skippedCount > 0 ? ` (${skippedCount} skipped)` : ''}.`,
      data: { processedCount, skippedCount },
    });
  } catch (err) {
    next(err);
  }
};

const protectPanelPortal = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return next(new AppError('Panel authentication required.', 401));
    }
    const token = authHeader.split(' ')[1];
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return next(new AppError('Server JWT configuration missing.', 500));
    }
    let decoded;
    try {
      decoded = jwt.verify(token, secret);
    } catch {
      return next(new AppError('Invalid or expired panel session. Please log in again.', 401));
    }
    if (
      decoded.type !== 'panel_member' ||
      decoded.slug !== normalizePanelSlug(req.params.slug)
    ) {
      return next(new AppError('Unauthorized for this panel.', 403));
    }
    req.panelUser = decoded;
    next();
  } catch (err) {
    next(err);
  }
};

const getPanelPortalInfo = async (req, res, next) => {
  try {
    const slug = normalizePanelSlug(req.params.slug);
    const panel = await InterviewPanel.findOne({ slug }).select('+password').lean();
    if (!panel) {
      return next(new AppError('Interview panel not found.', 404));
    }
    const event = await Event.findById(panel.eventId).select('title slug eventDate venue').lean();

    res.status(200).json({
      success: true,
      data: {
        panel: {
          _id: panel._id,
          name: panel.name,
          slug: panel.slug,
          requiresPassword: Boolean(panel.password),
          interviewers: (panel.interviewers || []).map((i) => ({ name: i.name })),
          evaluationCriteria: panel.evaluationCriteria || [],
        },
        event: {
          ...viewData.event,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

const loginPanelPortal = async (req, res, next) => {
  try {
    const slug = normalizePanelSlug(req.params.slug);
    const { password = '', memberName = '' } = req.body;

    const cleanMemberName = String(memberName || '').trim();
    if (!cleanMemberName) {
      return next(new AppError('Please enter or select your name.', 400));
    }

    const panel = await InterviewPanel.findOne({ slug }).select('+password').lean();
    if (!panel) {
      return next(new AppError('Interview panel not found.', 404));
    }

    if (panel.password) {
      const ok = await bcrypt.compare(String(password || ''), panel.password);
      if (!ok) {
        return next(new AppError('Incorrect panel password.', 401));
      }
    }

    const event = await Event.findById(panel.eventId).select('title slug').lean();

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return next(new AppError('Server JWT configuration missing.', 500));
    }

    const token = jwt.sign(
      {
        type: 'panel_member',
        panelId: String(panel._id),
        slug: panel.slug,
        eventId: String(panel.eventId),
        memberName: cleanMemberName,
      },
      secret,
      { expiresIn: '24h' }
    );

    res.status(200).json({
      success: true,
      message: `Signed in to ${panel.name} as ${cleanMemberName}.`,
      data: {
        token,
        memberName: cleanMemberName,
        panel: {
          _id: panel._id,
          name: panel.name,
          slug: panel.slug,
          requiresPassword: Boolean(panel.password),
          interviewers: (panel.interviewers || []).map((i) => ({ name: i.name })),
        },
        event: {
          ...viewData.event,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

const getPanelPortalCandidates = async (req, res, next) => {
  try {
    const slug = normalizePanelSlug(req.params.slug);
    const panel = await InterviewPanel.findOne({ slug }).select('+password').lean();
    if (!panel) return next(new AppError('Interview panel not found.', 404));

    const event = await Event.findById(panel.eventId);
    if (!event) return next(new AppError('Event not found.', 404));

    const viewData = await buildRecruitmentViewData(event);
    const assigned = viewData.candidates.filter(
      (c) => String(c.panelId || '') === String(panel._id)
    );

    res.status(200).json({
      success: true,
      data: {
        panel: {
          _id: panel._id,
          name: panel.name,
          slug: panel.slug,
          requiresPassword: Boolean(panel.password),
          interviewers: (panel.interviewers || []).map((i) => ({ name: i.name })),
          evaluationCriteria: panel.evaluationCriteria || [],
        },
        event: viewData.event,
        candidates: assigned,
      },
    });
  } catch (err) {
    next(err);
  }
};

const submitPanelPortalFeedback = async (req, res, next) => {
  try {
    const slug = normalizePanelSlug(req.params.slug);
    const panel = await InterviewPanel.findOne({ slug }).lean();
    if (!panel) return next(new AppError('Interview panel not found.', 404));

    const { registrationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(registrationId)) {
      return next(new AppError('Invalid registrationId.', 400));
    }

    const { score, criteriaScores = [], verdict = 'neutral', feedback = '' } = req.body;
    if (!['select', 'reject', 'neutral'].includes(verdict)) {
      return next(new AppError('Verdict must be select, reject, or neutral.', 400));
    }
    const cleanCriteria = sanitizeCriteriaScores(criteriaScores);
    let numericScore =
      score !== undefined && score !== null && score !== '' ? Number(score) : null;
    if (numericScore === null && cleanCriteria.length > 0) {
      numericScore = cleanCriteria.reduce((acc, c) => acc + c.score, 0);
    }
    if (numericScore !== null && !Number.isFinite(numericScore)) {
      return next(new AppError('Score must be a valid number.', 400));
    }

    const rec = await getOrCreateCandidateRecord(panel.eventId, registrationId);
    if (String(rec.panelId || '') !== String(panel._id)) {
      return next(new AppError('This candidate is not assigned to your panel.', 403));
    }

    const memberName = String(req.panelUser?.memberName || '').trim();
    const existingIdx = rec.memberFeedbacks.findIndex(
      (m) => m.memberName.toLowerCase() === memberName.toLowerCase()
    );

    const entry = {
      memberName,
      role: '',
      score: numericScore,
      criteriaScores: cleanCriteria,
      verdict,
      feedback: String(feedback || '').trim(),
      submittedAt: new Date(),
    };

    if (existingIdx >= 0) {
      rec.memberFeedbacks[existingIdx] = entry;
    } else {
      rec.memberFeedbacks.push(entry);
    }

    const scores = rec.memberFeedbacks
      .map((m) => m.score)
      .filter((s) => s !== null && s !== undefined && Number.isFinite(Number(s)));
    if (scores.length > 0) {
      rec.interviewScore =
        Math.round((scores.reduce((a, b) => a + Number(b), 0) / scores.length) * 10) / 10;
    }

    await rec.save();

    res.status(200).json({
      success: true,
      message: 'Evaluation saved under your profile.',
      data: { recruitment: rec },
    });
  } catch (err) {
    next(err);
  }
};

const undoRecruitmentStage = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.eventId);
    if (!event) return next(new AppError('Event not found.', 404));

    const { registrationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(registrationId)) {
      return next(new AppError('Invalid registrationId.', 400));
    }

    const { stage } = req.body;
    if (!['aptitude', 'interview'].includes(stage)) {
      return next(new AppError('Undo stage must be aptitude or interview.', 400));
    }

    const rec = await getOrCreateCandidateRecord(event._id, registrationId);
    const prevStage = rec.currentStage;
    const now = new Date();
    const adminName = req.admin?.name || req.admin?.email || 'Admin';

    if (stage === 'aptitude') {
      const canUndoAptitude =
        rec.currentStage === 'interview' ||
        (rec.currentStage === 'rejected' && rec.rejectionStage === 'aptitude');
      if (!canUndoAptitude) {
        return next(new AppError('Candidate cannot be reverted to Aptitude from current state.', 400));
      }
      rec.currentStage = 'aptitude';
      rec.aptitudeResult = 'pending';
      rec.aptitudeMarkedAt = null;
      rec.finalDecision = 'in_progress';
      rec.rejectionStage = '';
      rec.history.push({
        previousStage: prevStage,
        newStage: 'aptitude',
        action: 'aptitude_undo',
        aptitudeResult: 'pending',
        finalDecision: 'in_progress',
        rejectionStage: '',
        changedAt: now,
        changedBy: req.admin?._id || null,
        changedByName: adminName,
      });
    } else {
      const canUndoInterview =
        rec.currentStage === 'selected' ||
        (rec.currentStage === 'rejected' && rec.rejectionStage === 'interview');
      if (!canUndoInterview) {
        return next(new AppError('Candidate cannot be reverted to Interview from current state.', 400));
      }
      rec.currentStage = 'interview';
      rec.interviewDecision = 'pending';
      rec.interviewEvaluatedAt = null;
      rec.finalDecision = 'in_progress';
      rec.rejectionStage = '';
      rec.history.push({
        previousStage: prevStage,
        newStage: 'interview',
        action: 'interview_undo',
        finalDecision: 'in_progress',
        rejectionStage: '',
        changedAt: now,
        changedBy: req.admin?._id || null,
        changedByName: adminName,
      });
    }

    await rec.save();

    res.status(200).json({
      success: true,
      message: `Reverted candidate back to ${stage} stage.`,
      data: { recruitment: rec },
    });
  } catch (err) {
    next(err);
  }
};

const switchPanelPortalProfile = async (req, res, next) => {
  try {
    const slug = normalizePanelSlug(req.params.slug);
    const cleanMemberName = String(req.body?.memberName || '').trim();
    if (!cleanMemberName) {
      return next(new AppError('Please select or enter a member name.', 400));
    }

    const panel = await InterviewPanel.findOne({ slug }).lean();
    if (!panel) {
      return next(new AppError('Interview panel not found.', 404));
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return next(new AppError('Server JWT configuration missing.', 500));
    }

    const token = jwt.sign(
      {
        type: 'panel_member',
        panelId: String(panel._id),
        slug: panel.slug,
        eventId: String(panel.eventId),
        memberName: cleanMemberName,
      },
      secret,
      { expiresIn: '24h' }
    );

    res.status(200).json({
      success: true,
      message: `Switched profile to ${cleanMemberName}.`,
      data: {
        token,
        memberName: cleanMemberName,
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getEventRecruitment,
  moveToAptitude,
  submitAptitudeResult,
  assignInterviewPanel,
  submitInterviewEvaluation,
  submitMemberFeedback,
  undoRecruitmentStage,
  bulkRecruitmentAction,
  createInterviewPanel,
  updateInterviewPanel,
  deleteInterviewPanel,
  exportRecruitmentCsv,
  protectPanelPortal,
  getPanelPortalInfo,
  loginPanelPortal,
  switchPanelPortalProfile,
  getPanelPortalCandidates,
  submitPanelPortalFeedback,
};

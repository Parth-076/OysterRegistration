const mongoose = require('mongoose');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const AppError = require('../utils/AppError');
const {
  validateSubmissionAgainstForm,
  extractIdentityFields,
} = require('../services/formValidationService');
const { uploadBufferToCloudinary, deleteFromCloudinary } = require('../services/cloudinaryService');
const { buildRegistrationsCsv } = require('../utils/csvExport');
const { sendConfirmationEmail, triggerConfirmationEmailAsync } = require('../services/emailService');
const { generateReceiptPdfBuffer } = require('../services/receiptPdfService');

const findEventByIdOrSlug = async (idOrSlug) => {
  if (mongoose.Types.ObjectId.isValid(idOrSlug)) {
    const byId = await Event.findById(idOrSlug);
    if (byId) return byId;
  }
  return Event.findOne({ slug: String(idOrSlug).toLowerCase() });
};

const parseAnswersPayload = (req) => {
  if (req.body && req.body.answers) {
    if (typeof req.body.answers === 'string') {
      try {
        return JSON.parse(req.body.answers);
      } catch {
        throw new AppError('Invalid JSON format in answers payload.', 400);
      }
    }
    if (typeof req.body.answers === 'object') {
      return req.body.answers;
    }
  }

  // Fallback if form fields were submitted directly at top level
  const direct = { ...(req.body || {}) };
  delete direct.answers;
  return direct;
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const parseAndValidateTeamMembers = (
  rawTeamMembers,
  requiredAdditionalCount,
  leaderEmail = '',
  formFields = null
) => {
  let list = [];
  if (rawTeamMembers !== undefined && rawTeamMembers !== null && rawTeamMembers !== '') {
    if (typeof rawTeamMembers === 'string') {
      try {
        list = JSON.parse(rawTeamMembers);
      } catch {
        throw new AppError('Invalid JSON format in teamMembers payload.', 400);
      }
    } else if (Array.isArray(rawTeamMembers)) {
      list = rawTeamMembers;
    }
  }

  if (!Array.isArray(list) || list.length !== requiredAdditionalCount) {
    throw new AppError(
      `Please provide details for all ${requiredAdditionalCount} additional teammate${requiredAdditionalCount === 1 ? '' : 's'}.`,
      400
    );
  }

  const hasFormFields = Array.isArray(formFields) && formFields.length > 0;
  const hasEmailField = hasFormFields
    ? formFields.some((f) => f.type === 'email' || /email/i.test(f.label || ''))
    : true;
  const hasPrnField = hasFormFields
    ? formFields.some((f) => /\bprn\b|roll\s*no|enrollment|student\s*id/i.test(f.label || ''))
    : true;

  const seenEmails = new Set();
  if (leaderEmail) seenEmails.add(String(leaderEmail).toLowerCase().trim());

  const sanitized = [];
  for (let i = 0; i < list.length; i += 1) {
    const m = list[i] || {};
    const label = `Member #${i + 2}`;
    const memberAnswers = m.answers && typeof m.answers === 'object' ? m.answers : {};

    let name = String(m.name || '').trim();
    let email = String(m.email || '').toLowerCase().trim();
    let prn = String(m.prn || '').trim();

    if (hasFormFields) {
      const identity = extractIdentityFields(formFields, memberAnswers);
      if (!name && identity.studentName && identity.studentName !== 'Participant') {
        name = String(identity.studentName).trim();
      }
      if (!email && identity.email) {
        email = String(identity.email).toLowerCase().trim();
      }
      if (!prn) {
        const prnField = formFields.find((f) =>
          /\bprn\b|roll\s*no|enrollment|student\s*id/i.test(f.label || '')
        );
        if (prnField && memberAnswers[prnField.fieldId] !== undefined) {
          prn = String(memberAnswers[prnField.fieldId]).trim();
        }
      }
    }

    if (!name) {
      throw new AppError(`${label}: Name is required.`, 400);
    }
    if (hasEmailField) {
      if (!email || !EMAIL_REGEX.test(email)) {
        throw new AppError(`${label}: A valid email address is required.`, 400);
      }
      if (seenEmails.has(email)) {
        throw new AppError(`${label}: Duplicate email (${email}) in team members.`, 400);
      }
      seenEmails.add(email);
    } else if (email) {
      if (!EMAIL_REGEX.test(email)) {
        throw new AppError(`${label}: A valid email address is required.`, 400);
      }
      if (seenEmails.has(email)) {
        throw new AppError(`${label}: Duplicate email (${email}) in team members.`, 400);
      }
      seenEmails.add(email);
    }
    if (hasPrnField && !prn) {
      throw new AppError(`${label}: PRN is required.`, 400);
    }

    sanitized.push({
      name,
      email,
      prn,
      ...(Object.keys(memberAnswers).length > 0 ? { answers: memberAnswers } : {}),
    });
  }

  return sanitized;
};

const syncTeamMemberRegistrations = async ({ leaderReg, event }) => {
  if (!leaderReg || leaderReg.isTeamMemberEntry) return [];
  const members = Array.isArray(leaderReg.teamMembers) ? leaderReg.teamMembers : [];
  if (members.length === 0) return [];

  if (!leaderReg.teamGroupId) {
    const suffix = Math.random().toString(36).substring(2, 7).toUpperCase();
    const year = new Date().getFullYear();
    leaderReg.teamGroupId = `TEAM-${year}-${suffix}`;
    leaderReg.memberNumber = 1;
    if (typeof leaderReg.save === 'function') {
      await leaderReg.save();
    }
  }

  const createdChildren = [];
  for (let i = 0; i < members.length; i += 1) {
    const m = members[i] || {};
    const memberNumber = i + 2;

    const existing = await Registration.findOne({
      eventId: event._id,
      teamGroupId: leaderReg.teamGroupId,
      memberNumber,
    })
      .select('_id')
      .lean();
    if (existing) continue;

    // Avoid duplicate email crash if member email already registered independently
    const memberEmail = String(m.email || '').toLowerCase().trim();
    if (memberEmail) {
      const dupEmail = await Registration.findOne({ eventId: event._id, email: memberEmail })
        .select('_id')
        .lean();
      if (dupEmail) continue;
    }

    const child = await Registration.create({
      eventId: event._id,
      studentName: String(m.name || `Member ${memberNumber}`).trim(),
      email: memberEmail,
      answers: m.answers && typeof m.answers === 'object' ? m.answers : {},
      fieldSnapshots: leaderReg.fieldSnapshots || [],
      uploadedFiles: [],
      registrationStatus: 'confirmed',
      isPaidRegistration: Boolean(leaderReg.isPaidRegistration),
      pricingCategoryId: leaderReg.pricingCategoryId || '',
      pricingCategoryName: leaderReg.pricingCategoryName || '',
      entryType: leaderReg.entryType || '',
      teamSize: leaderReg.teamSize || members.length + 1,
      teamGroupId: leaderReg.teamGroupId,
      memberNumber,
      isTeamMemberEntry: true,
      feeAmount: 0,
      paymentStatus: leaderReg.paymentStatus || 'not_required',
      razorpayOrderId: leaderReg.razorpayOrderId || '',
      razorpayOrderIds: [],
      razorpayPaymentId: leaderReg.razorpayPaymentId || '',
      paidAt: leaderReg.paidAt || null,
      registeredAt: leaderReg.registeredAt || new Date(),
    });
    createdChildren.push(child);
  }

  return createdChildren;
};

const loadTeamRegistrations = async (registration) => {
  if (!registration?.teamGroupId || !registration?.eventId) return [];
  try {
    const docs = await Registration.find({
      eventId: registration.eventId,
      teamGroupId: registration.teamGroupId,
      registrationStatus: { $ne: 'cancelled' },
    })
      .sort({ memberNumber: 1 })
      .select('_id registrationCode studentName email memberNumber isTeamMemberEntry registrationStatus')
      .lean();
    return Array.isArray(docs) ? docs : [];
  } catch {
    return [];
  }
};

const formatRegistrationResponse = (registration, event, teamRegistrations = null) => ({
  _id: registration._id,
  registrationCode: registration.registrationCode,
  studentName: registration.studentName,
  email: registration.email,
  registrationStatus: registration.registrationStatus,
  registeredAt: registration.registeredAt,
  isPaidRegistration: registration.isPaidRegistration,
  pricingCategoryName: registration.pricingCategoryName,
  entryType: registration.entryType,
  teamSize: registration.teamSize,
  teamGroupId: registration.teamGroupId || '',
  memberNumber: registration.memberNumber || 1,
  isTeamMemberEntry: Boolean(registration.isTeamMemberEntry),
  teamMembers: Array.isArray(registration.teamMembers) ? registration.teamMembers : [],
  teamRegistrations: Array.isArray(teamRegistrations)
    ? teamRegistrations.map((m) => ({
        _id: m._id,
        registrationCode: m.registrationCode,
        studentName: m.studentName,
        email: m.email || '',
        memberNumber: m.memberNumber || 1,
        isTeamMemberEntry: Boolean(m.isTeamMemberEntry),
        registrationStatus: m.registrationStatus || 'confirmed',
      }))
    : [],
  feeAmount: registration.feeAmount,
  paymentStatus: registration.paymentStatus,
  razorpayOrderId: registration.razorpayOrderId,
  razorpayPaymentId: registration.razorpayPaymentId,
  paidAt: registration.paidAt,
  confirmationEmailSentAt: registration.confirmationEmailSentAt || null,
  confirmationEmailError: registration.confirmationEmailError || '',
  answers: registration.answers,
  uploadedFiles: registration.uploadedFiles,
  event: {
    _id: event._id,
    title: event.title,
    slug: event.slug,
    eventDate: event.eventDate,
    venue: event.venue,
    emailConfig: { enabled: Boolean(event.emailConfig?.enabled) },
    whatsappConfig:
      event.whatsappConfig?.enabled && event.whatsappConfig?.inviteLink
        ? { enabled: true, inviteLink: event.whatsappConfig.inviteLink }
        : { enabled: false, inviteLink: '' },
  },
});

const prepareRegistrationSubmission = async (req, { allowPendingRetry = false } = {}) => {
  const event = await findEventByIdOrSlug(req.params.id);

  if (!event || !event.isPublished) {
    throw new AppError('Event not found.', 404);
  }

  if (event.eventStatus !== 'upcoming') {
    throw new AppError(`Registrations are closed because this event is ${event.eventStatus}.`, 400);
  }

  if (event.registrationStatus !== 'open') {
    throw new AppError(
      event.registrationClosedMessage || 'Registration for this event is currently closed.',
      400
    );
  }

  if (new Date() > new Date(event.registrationDeadline)) {
    throw new AppError('The registration deadline for this event has passed.', 400);
  }

  if (event.maxParticipants > 0) {
    const currentCount = await Registration.countDocuments({
      eventId: event._id,
      registrationStatus: { $nin: ['cancelled', 'pending'] },
    });
    if (currentCount >= event.maxParticipants) {
      throw new AppError('Registration is full. Maximum participant capacity reached.', 409);
    }
  }

  const rawAnswers = parseAnswersPayload(req);
  const files = Array.isArray(req.files) ? req.files : [];

  const { isValid, errors, sanitizedAnswers, filesByFieldId } = validateSubmissionAgainstForm(
    event.formFields,
    rawAnswers,
    files
  );

  if (!isValid) {
    throw new AppError('Please fix the validation errors in your registration form.', 400, errors);
  }

  const { studentName, email } = extractIdentityFields(event.formFields, sanitizedAnswers);

  let existingPendingRegistration = null;
  if (email) {
    const existing = await Registration.findOne({ eventId: event._id, email });
    if (existing) {
      if (allowPendingRetry && existing.registrationStatus === 'pending' && existing.paymentStatus !== 'paid') {
        existingPendingRegistration = existing;
      } else {
        throw new AppError('You have already registered for this event with this email address.', 409);
      }
    }
  }

  let isPaidRegistration = false;
  let pricingCategoryId = '';
  let pricingCategoryName = '';
  let entryType = '';
  let teamSize = 1;
  let teamMembers = [];
  let feeAmount = 0;

  if (event.isPaid && Array.isArray(event.pricingCategories) && event.pricingCategories.length > 0) {
    const requestedCatId = String(req.body?.pricingCategoryId || '').trim();
    const matchedCat = event.pricingCategories.find((c) => c.categoryId === requestedCatId);
    if (!matchedCat) {
      throw new AppError('Please select a valid registration pricing category.', 400);
    }
    isPaidRegistration = true;
    pricingCategoryId = matchedCat.categoryId;
    pricingCategoryName = matchedCat.name;
    entryType = matchedCat.entryType;
    feeAmount = Number(matchedCat.fee) || 0;
    if (matchedCat.entryType === 'duo') {
      teamSize = 2;
    } else if (matchedCat.entryType === 'team') {
      const requestedSize = Number(req.body?.teamSize) || matchedCat.minTeamSize;
      if (
        !Number.isFinite(requestedSize) ||
        requestedSize < matchedCat.minTeamSize ||
        requestedSize > matchedCat.maxTeamSize
      ) {
        throw new AppError(
          `Team size for "${matchedCat.name}" must be between ${matchedCat.minTeamSize} and ${matchedCat.maxTeamSize}.`,
          400
        );
      }
      teamSize = requestedSize;
    }

    if (teamSize > 1) {
      teamMembers = parseAndValidateTeamMembers(
        req.body?.teamMembers,
        teamSize - 1,
        email,
        event.formFields
      );
    }
  }

  const uploadedFiles = [];
  for (const field of event.formFields) {
    if (field.type === 'file' && filesByFieldId[field.fieldId]) {
      const file = filesByFieldId[field.fieldId];
      const uploaded = await uploadBufferToCloudinary(file.buffer, {
        folder: `club-registration/submissions/${event.slug}`,
        originalName: file.originalname,
      });
      uploadedFiles.push({
        fieldId: field.fieldId,
        fieldLabel: field.label,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        url: uploaded.url,
        publicId: uploaded.publicId,
      });
      sanitizedAnswers[field.fieldId] = uploaded.url;
    }
  }

  const fieldSnapshots = event.formFields.map((f) => ({
    fieldId: f.fieldId,
    label: f.label,
    type: f.type,
  }));

  return {
    event,
    studentName,
    email,
    sanitizedAnswers,
    fieldSnapshots,
    uploadedFiles,
    isPaidRegistration,
    pricingCategoryId,
    pricingCategoryName,
    entryType,
    teamSize,
    teamMembers,
    feeAmount,
    existingPendingRegistration,
  };
};

const registerForEvent = async (req, res, next) => {
  try {
    const prepared = await prepareRegistrationSubmission(req, { allowPendingRetry: false });
    const {
      event,
      studentName,
      email,
      sanitizedAnswers,
      fieldSnapshots,
      uploadedFiles,
      isPaidRegistration,
      pricingCategoryId,
      pricingCategoryName,
      entryType,
      teamSize,
      teamMembers,
      feeAmount,
    } = prepared;

    if (event.isPaid && feeAmount > 0) {
      return next(
        new AppError('This is a paid event. Please complete payment to confirm your registration.', 400)
      );
    }

    const registration = await Registration.create({
      eventId: event._id,
      studentName,
      email,
      answers: sanitizedAnswers,
      fieldSnapshots,
      uploadedFiles,
      registrationStatus: 'confirmed',
      isPaidRegistration,
      pricingCategoryId,
      pricingCategoryName,
      entryType,
      teamSize,
      teamMembers,
      feeAmount,
      paymentStatus: 'not_required',
    });

    let teamRegs = [];
    if (teamMembers.length > 0) {
      await syncTeamMemberRegistrations({ leaderReg: registration, event });
      teamRegs = await loadTeamRegistrations(registration);
    }

    triggerConfirmationEmailAsync({ registration, event });

    res.status(201).json({
      success: true,
      message: 'Registration submitted successfully.',
      data: {
        registration: formatRegistrationResponse(registration, event, teamRegs),
      },
    });
  } catch (err) {
    next(err);
  }
};

const getEventRegistrationsQuery = (event, queryParams) => {
  const { search = '', status = '', department = '' } = queryParams;

  const mongoFilter = { eventId: event._id };
  if (status && ['confirmed', 'pending', 'waitlisted', 'cancelled'].includes(status)) {
    mongoFilter.registrationStatus = status;
  }

  return { mongoFilter, search: String(search).trim(), department: String(department).trim() };
};

const filterRegistrationsInMemory = (registrations, event, search, department) => {
  const deptFields = (event.formFields || []).filter((f) =>
    /department|branch|dept|stream/i.test(f.label)
  );

  // Discover all department options dynamically
  const deptOptionSet = new Set();
  for (const f of deptFields) {
    for (const opt of f.options || []) {
      if (opt) deptOptionSet.add(opt);
    }
  }
  for (const reg of registrations) {
    for (const f of deptFields) {
      const val = reg.answers?.[f.fieldId];
      if (typeof val === 'string' && val.trim()) {
        deptOptionSet.add(val.trim());
      }
    }
  }

  let filtered = registrations;

  if (department) {
    const deptLower = department.toLowerCase();
    filtered = filtered.filter((reg) =>
      deptFields.some((f) => {
        const val = reg.answers?.[f.fieldId];
        return typeof val === 'string' && val.toLowerCase() === deptLower;
      })
    );
  }

  if (search) {
    const q = search.toLowerCase();
    filtered = filtered.filter((reg) => {
      if ((reg.studentName || '').toLowerCase().includes(q)) return true;
      if ((reg.email || '').toLowerCase().includes(q)) return true;
      if ((reg.registrationCode || '').toLowerCase().includes(q)) return true;
      const ansValues = Object.values(reg.answers || {});
      return ansValues.some((v) => {
        if (Array.isArray(v)) return v.join(' ').toLowerCase().includes(q);
        return String(v ?? '').toLowerCase().includes(q);
      });
    });
  }

  return {
    filtered,
    departmentFieldLabel: deptFields[0]?.label || null,
    departmentOptions: Array.from(deptOptionSet).sort(),
  };
};

const getEventRegistrations = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.id);
    if (!event) {
      return next(new AppError('Event not found.', 404));
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
    const sortBy = ['registeredAt', 'studentName', 'email', 'registrationStatus'].includes(
      req.query.sortBy
    )
      ? req.query.sortBy
      : 'registeredAt';
    const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;

    const { mongoFilter, search, department } = getEventRegistrationsQuery(event, req.query);

    const allMatchingStatus = await Registration.find(mongoFilter)
      .sort({ [sortBy]: sortOrder })
      .lean();

    // Compute overall event stats across all registrations for this event
    const allForStats = await Registration.find({ eventId: event._id })
      .select('registrationStatus')
      .lean();
    const stats = {
      total: allForStats.length,
      active: allForStats.filter(
        (r) => r.registrationStatus !== 'cancelled' && r.registrationStatus !== 'pending'
      ).length,
      confirmed: allForStats.filter((r) => r.registrationStatus === 'confirmed').length,
      pending: allForStats.filter((r) => r.registrationStatus === 'pending').length,
      waitlisted: allForStats.filter((r) => r.registrationStatus === 'waitlisted').length,
      cancelled: allForStats.filter((r) => r.registrationStatus === 'cancelled').length,
    };

    const { filtered, departmentFieldLabel, departmentOptions } = filterRegistrationsInMemory(
      allMatchingStatus,
      event,
      search,
      department
    );

    const totalFiltered = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalFiltered / limit));
    const safePage = Math.min(page, totalPages);
    const startIdx = (safePage - 1) * limit;
    const paginated = filtered.slice(startIdx, startIdx + limit);

    res.status(200).json({
      success: true,
      data: {
        event: {
          ...event.toObject(),
          registrationCount: stats.active,
          availableSeats:
            event.maxParticipants > 0 ? Math.max(0, event.maxParticipants - stats.active) : null,
        },
        registrations: paginated,
        stats,
        departmentFieldLabel,
        departmentOptions,
        pagination: {
          page: safePage,
          limit,
          total: totalFiltered,
          totalPages,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

const exportEventRegistrationsCsv = async (req, res, next) => {
  try {
    const event = await findEventByIdOrSlug(req.params.id);
    if (!event) {
      return next(new AppError('Event not found.', 404));
    }

    const { mongoFilter, search, department } = getEventRegistrationsQuery(event, req.query);
    const rows = await Registration.find(mongoFilter).sort({ registeredAt: -1 }).lean();
    const { filtered } = filterRegistrationsInMemory(rows, event, search, department);

    const csvContent = buildRegistrationsCsv(event, filtered);
    const filename = `${event.slug}-registrations.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(csvContent);
  } catch (err) {
    next(err);
  }
};

const getAllRegistrations = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 15));
    const { search = '', status = '', eventId = '' } = req.query;

    const filter = {};
    if (status && ['confirmed', 'pending', 'waitlisted', 'cancelled'].includes(status)) {
      filter.registrationStatus = status;
    }
    if (eventId && mongoose.Types.ObjectId.isValid(eventId)) {
      filter.eventId = eventId;
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ studentName: regex }, { email: regex }, { registrationCode: regex }];
    }

    const [total, registrations] = await Promise.all([
      Registration.countDocuments(filter),
      Registration.find(filter)
        .populate('eventId', 'title slug eventDate venue')
        .sort({ registeredAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      data: {
        registrations,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

const getRegistrationById = async (req, res, next) => {
  try {
    const registration = await Registration.findById(req.params.id)
      .populate('eventId', 'title slug eventDate venue formFields')
      .lean();

    if (!registration) {
      return next(new AppError('Registration not found.', 404));
    }

    res.status(200).json({
      success: true,
      data: {
        registration,
      },
    });
  } catch (err) {
    next(err);
  }
};

const updateRegistrationStatus = async (req, res, next) => {
  try {
    const { registrationStatus, confirmUnpaidOverride = false } = req.body;
    const allowed = ['confirmed', 'pending', 'waitlisted', 'cancelled'];

    if (!registrationStatus || !allowed.includes(registrationStatus)) {
      return next(
        new AppError(`registrationStatus must be one of: ${allowed.join(', ')}`, 400)
      );
    }

    const existing = await Registration.findById(req.params.id);
    if (!existing) {
      return next(new AppError('Registration not found.', 404));
    }

    if (
      existing.isPaidRegistration &&
      existing.paymentStatus !== 'paid' &&
      registrationStatus === 'confirmed' &&
      confirmUnpaidOverride !== true
    ) {
      return next(
        new AppError(
          `Cannot confirm unpaid registration (payment status: ${existing.paymentStatus || 'pending'}). Verify payment with Razorpay first or explicitly confirm manual override.`,
          400
        )
      );
    }

    existing.registrationStatus = registrationStatus;
    await existing.save();
    const registration = await existing.populate('eventId', 'title slug eventDate venue formFields');

    res.status(200).json({
      success: true,
      message: 'Registration status updated.',
      data: {
        registration,
      },
    });
  } catch (err) {
    next(err);
  }
};

const deleteRegistration = async (req, res, next) => {
  try {
    const registration = await Registration.findById(req.params.id);
    if (!registration) {
      return next(new AppError('Registration not found.', 404));
    }

    for (const file of registration.uploadedFiles || []) {
      if (file.publicId) {
        await deleteFromCloudinary(file.publicId, 'raw');
      }
    }

    await registration.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Registration deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
};

const findRegistrationByEmailAndCode = async (rawEmail, rawCode) => {
  const email = String(rawEmail || '').toLowerCase().trim();
  const registrationCode = String(rawCode || '').toUpperCase().trim();

  if (!email || !registrationCode) {
    throw new AppError('Please enter both your email address and Registration ID.', 400);
  }

  const registration = await Registration.findOne({ email, registrationCode });
  if (!registration) {
    throw new AppError('No registration found matching that email and Registration ID.', 404);
  }

  const event = await Event.findById(registration.eventId);
  if (!event) {
    throw new AppError('Associated event was not found.', 404);
  }

  return { registration, event };
};

const lookupRegistrationPass = async (req, res, next) => {
  try {
    const { email, registrationCode } = req.body || {};
    const { registration, event } = await findRegistrationByEmailAndCode(email, registrationCode);
    const teamRegs = await loadTeamRegistrations(registration);

    res.status(200).json({
      success: true,
      data: {
        registration: formatRegistrationResponse(registration, event, teamRegs),
      },
    });
  } catch (err) {
    next(err);
  }
};

const downloadRegistrationReceipt = async (req, res, next) => {
  try {
    const { email, registrationCode } = req.query || {};
    const { registration, event } = await findRegistrationByEmailAndCode(email, registrationCode);
    const teamRegs = await loadTeamRegistrations(registration);

    const pdfBuffer = await generateReceiptPdfBuffer({ registration, event, teamRegistrations: teamRegs });
    const filename = `${registration.registrationCode || 'receipt'}-receipt.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(pdfBuffer);
  } catch (err) {
    next(err);
  }
};

const downloadAdminRegistrationReceipt = async (req, res, next) => {
  try {
    const registration = await Registration.findById(req.params.id);
    if (!registration) {
      return next(new AppError('Registration not found.', 404));
    }
    const event = await Event.findById(registration.eventId);
    if (!event) {
      return next(new AppError('Associated event not found.', 404));
    }
    const teamRegs = await loadTeamRegistrations(registration);

    const pdfBuffer = await generateReceiptPdfBuffer({ registration, event, teamRegistrations: teamRegs });
    const filename = `${registration.registrationCode || 'receipt'}-receipt.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(pdfBuffer);
  } catch (err) {
    next(err);
  }
};

const resendConfirmationEmail = async (req, res, next) => {
  try {
    const registration = await Registration.findById(req.params.id);
    if (!registration) {
      return next(new AppError('Registration not found.', 404));
    }
    const event = await Event.findById(registration.eventId);
    if (!event) {
      return next(new AppError('Associated event not found.', 404));
    }

    const result = await sendConfirmationEmail({ registration, event, force: true });
    if (!result.sent) {
      return next(
        new AppError(result.error || result.reason || 'Could not send confirmation email.', 400)
      );
    }

    res.status(200).json({
      success: true,
      message: `Confirmation email sent to ${registration.email}.`,
      data: { sentAt: result.sentAt },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  prepareRegistrationSubmission,
  formatRegistrationResponse,
  loadTeamRegistrations,
  syncTeamMemberRegistrations,
  parseAndValidateTeamMembers,
  registerForEvent,
  getEventRegistrations,
  exportEventRegistrationsCsv,
  getAllRegistrations,
  getRegistrationById,
  updateRegistrationStatus,
  deleteRegistration,
  lookupRegistrationPass,
  downloadRegistrationReceipt,
  downloadAdminRegistrationReceipt,
  resendConfirmationEmail,
};

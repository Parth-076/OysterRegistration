const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const Attendance = require('../models/Attendance');
const AttendanceHistory = require('../models/AttendanceHistory');
const InterviewPanel = require('../models/InterviewPanel');
const CandidateRecruitment = require('../models/CandidateRecruitment');
const Admin = require('../models/Admin');
const AppError = require('../utils/AppError');
const generateUniqueSlug = require('../utils/generateSlug');
const { uploadBufferToCloudinary, deleteFromCloudinary } = require('../services/cloudinaryService');

const tryAttachAdmin = async (req) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ') || !process.env.JWT_SECRET) {
      return null;
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    return await Admin.findById(decoded.id).select('_id role').lean();
  } catch {
    return null;
  }
};

const normalizeFormFields = (fieldsInput) => {
  if (!fieldsInput) return [];
  const parsed = typeof fieldsInput === 'string' ? JSON.parse(fieldsInput) : fieldsInput;
  if (!Array.isArray(parsed)) {
    throw new AppError('formFields must be an array.', 400);
  }

  return parsed.map((field, index) => {
    const cleanOptions = Array.isArray(field.options)
      ? field.options.map((opt) => String(opt).trim()).filter(Boolean)
      : typeof field.options === 'string'
        ? field.options.split(',').map((opt) => opt.trim()).filter(Boolean)
        : [];

    const cleanFileTypes = Array.isArray(field.allowedFileTypes)
      ? field.allowedFileTypes.map((t) => String(t).trim()).filter(Boolean)
      : typeof field.allowedFileTypes === 'string'
        ? field.allowedFileTypes.split(',').map((t) => t.trim()).filter(Boolean)
        : ['.pdf', '.png', '.jpg', '.jpeg'];

    const toNullableNum = (val) => {
      if (val === '' || val === null || val === undefined) return null;
      const n = Number(val);
      return Number.isFinite(n) ? n : null;
    };

    return {
      fieldId: String(field.fieldId || `field_${String(index + 1).padStart(3, '0')}`).trim(),
      type: field.type,
      label: String(field.label || `Field ${index + 1}`).trim(),
      placeholder: String(field.placeholder || '').trim(),
      required: Boolean(field.required),
      helpText: String(field.helpText || '').trim(),
      defaultValue: field.defaultValue ?? '',
      options: cleanOptions,
      minLength: toNullableNum(field.minLength),
      maxLength: toNullableNum(field.maxLength),
      min: toNullableNum(field.min),
      max: toNullableNum(field.max),
      allowedFileTypes: cleanFileTypes,
      maxFileSizeMB: Number(field.maxFileSizeMB) > 0 ? Number(field.maxFileSizeMB) : 5,
    };
  });
};

const attachRegistrationCounts = async (events) => {
  if (!events.length) return [];
  const eventIds = events.map((e) => e._id);
  const counts = await Registration.aggregate([
    {
      $match: {
        eventId: { $in: eventIds },
        registrationStatus: { $nin: ['cancelled', 'pending'] },
      },
    },
    {
      $group: {
        _id: '$eventId',
        count: { $sum: 1 },
      },
    },
  ]);

  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

  return events.map((event) => {
    const obj = typeof event.toObject === 'function' ? event.toObject() : { ...event };
    const registrationCount = countMap.get(String(obj._id)) || 0;
    const maxParticipants = Number(obj.maxParticipants) || 0;
    const availableSeats = maxParticipants > 0 ? Math.max(0, maxParticipants - registrationCount) : null;
    return {
      ...obj,
      registrationCount,
      availableSeats,
    };
  });
};

const sanitizeEventForCaller = (evt, isAdmin) => {
  if (isAdmin || !evt) return evt;
  return {
    ...evt,
    whatsappConfig: {
      enabled: Boolean(evt.whatsappConfig?.enabled),
      inviteLink: '',
    },
  };
};

const getEvents = async (req, res, next) => {
  try {
    const admin = await tryAttachAdmin(req);
    const { status, registrationStatus, search, includeUnpublished, featured } = req.query;

    const filter = {};
    if (!admin || includeUnpublished !== 'true') {
      filter.isPublished = true;
    }
    if (status && ['upcoming', 'completed', 'cancelled'].includes(status)) {
      filter.eventStatus = status;
    }
    if (registrationStatus && ['open', 'closed'].includes(registrationStatus)) {
      filter.registrationStatus = registrationStatus;
    }
    if (featured === 'true') {
      filter.isFeatured = true;
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: regex }, { venue: regex }, { description: regex }];
    }

    const events = await Event.find(filter).sort({ eventDate: 1, createdAt: -1 }).lean();
    const enriched = (await attachRegistrationCounts(events)).map((evt) =>
      sanitizeEventForCaller(evt, Boolean(admin))
    );

    res.status(200).json({
      success: true,
      count: enriched.length,
      data: {
        events: enriched,
      },
    });
  } catch (err) {
    next(err);
  }
};

const getEventBySlugOrId = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const admin = await tryAttachAdmin(req);

    const query = mongoose.Types.ObjectId.isValid(slug)
      ? { $or: [{ slug }, { _id: slug }] }
      : { slug: String(slug).toLowerCase() };

    const event = await Event.findOne(query).lean();

    if (!event || (!event.isPublished && !admin)) {
      return next(new AppError('Event not found.', 404));
    }

    const [enriched] = await attachRegistrationCounts([event]);

    res.status(200).json({
      success: true,
      data: {
        event: sanitizeEventForCaller(enriched, Boolean(admin)),
      },
    });
  } catch (err) {
    next(err);
  }
};

const normalizeWhatsappConfig = (raw) => {
  if (!raw) return { enabled: false, inviteLink: '' };
  const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
  const enabled = parsed.enabled === true || parsed.enabled === 'true';
  const inviteLink = String(parsed.inviteLink || '').trim();
  if (enabled) {
    const valid = /^https:\/\/(chat\.whatsapp\.com\/[A-Za-z0-9]+|wa\.me\/.+)/i.test(inviteLink);
    if (!valid) {
      throw new AppError(
        'Please provide a valid WhatsApp group invite link (e.g. https://chat.whatsapp.com/...).',
        400
      );
    }
  }
  return { enabled, inviteLink };
};

const normalizeEmailConfig = (raw) => {
  if (!raw) {
    return { enabled: false, includeQrPass: true, includeReceiptPdf: true, customMessage: '' };
  }
  const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
  return {
    enabled: parsed.enabled === true || parsed.enabled === 'true',
    includeQrPass: parsed.includeQrPass === undefined ? true : parsed.includeQrPass === true || parsed.includeQrPass === 'true',
    includeReceiptPdf:
      parsed.includeReceiptPdf === undefined
        ? true
        : parsed.includeReceiptPdf === true || parsed.includeReceiptPdf === 'true',
    customMessage: String(parsed.customMessage || '').trim().slice(0, 1000),
  };
};

const normalizePricingCategories = (raw, isPaidBool) => {
  if (!isPaidBool) return [];
  const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new AppError('Please add at least one pricing category for a paid event.', 400);
  }
  return parsed.map((cat, idx) => {
    const name = String(cat?.name || '').trim();
    if (!name) {
      throw new AppError(`Pricing category #${idx + 1} must have a category name.`, 400);
    }
    const entryType = ['solo', 'duo', 'team'].includes(cat?.entryType) ? cat.entryType : 'solo';
    const minTeamSize =
      entryType === 'team' ? Math.max(1, Number(cat?.minTeamSize) || 2) : entryType === 'duo' ? 2 : 1;
    const maxTeamSize =
      entryType === 'team'
        ? Math.max(minTeamSize, Number(cat?.maxTeamSize) || minTeamSize)
        : entryType === 'duo'
          ? 2
          : 1;
    const fee = Number(cat?.fee);
    if (!Number.isFinite(fee) || fee < 0) {
      throw new AppError(`Pricing category "${name}" must have a valid non-negative fee.`, 400);
    }
    return {
      categoryId: String(cat?.categoryId || `cat_${idx + 1}`).trim(),
      entryType,
      name,
      minTeamSize,
      maxTeamSize,
      fee,
    };
  });
};

const parseEventDatesArray = (input) => {
  if (!input) return [];
  const raw = typeof input === 'string' ? JSON.parse(input) : input;
  if (!Array.isArray(raw)) {
    throw new AppError('eventDates must be an array of valid dates.', 400);
  }
  const seen = new Set();
  const parsed = raw
    .filter(Boolean)
    .map((val) => {
      const d = new Date(val);
      if (Number.isNaN(d.getTime())) {
        throw new AppError('One or more eventDates are invalid.', 400);
      }
      return d;
    })
    .sort((a, b) => a.getTime() - b.getTime());

  const unique = [];
  for (const d of parsed) {
    const key = String(d.getTime());
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(d);
    }
  }
  return unique;
};

const createEvent = async (req, res, next) => {
  try {
    const {
      title,
      description,
      banner,
      bannerPublicId,
      eventDate,
      endDate,
      eventDates,
      attendanceMode,
      workflowType,
      registrationDeadline,
      venue,
      maxParticipants,
      registrationStatus,
      eventStatus,
      isPublished,
      isFeatured,
      formFields,
      whatsappConfig,
      emailConfig,
      isPaid,
      pricingCategories,
      registrationClosedMessage,
    } = req.body;

    const normalizedWhatsapp = normalizeWhatsappConfig(whatsappConfig);
    const normalizedEmail = normalizeEmailConfig(emailConfig);
    const isPaidBool = isPaid === true || isPaid === 'true';
    const normalizedPricing = normalizePricingCategories(pricingCategories, isPaidBool);
    const closedMsg =
      registrationClosedMessage !== undefined && String(registrationClosedMessage).trim()
        ? String(registrationClosedMessage).trim()
        : 'Registrations for this event are currently closed.';

    const normalizedEventDates = parseEventDatesArray(eventDates);

    if (!title || !description || (!eventDate && normalizedEventDates.length === 0) || !registrationDeadline || !venue) {
      return next(
        new AppError(
          'Title, description, event date(s), registration deadline, and venue are required.',
          400
        )
      );
    }

    const parsedEventDate = normalizedEventDates.length > 0 ? normalizedEventDates[0] : new Date(eventDate);
    const parsedDeadline = new Date(registrationDeadline);
    const parsedEndDate =
      normalizedEventDates.length > 0
        ? normalizedEventDates[normalizedEventDates.length - 1]
        : endDate
          ? new Date(endDate)
          : parsedEventDate;

    if (
      Number.isNaN(parsedEventDate.getTime()) ||
      Number.isNaN(parsedDeadline.getTime()) ||
      Number.isNaN(parsedEndDate.getTime())
    ) {
      return next(new AppError('Please provide valid dates for eventDate, endDate, and registrationDeadline.', 400));
    }

    if (parsedEndDate < parsedEventDate) {
      return next(new AppError('Event end date cannot be earlier than the event start date.', 400));
    }

    const totalDays =
      normalizedEventDates.length > 0
        ? normalizedEventDates.length
        : Event.computeTotalDays(parsedEventDate, parsedEndDate);
    const resolvedAttendanceMode =
      totalDays <= 1
        ? 'one_time'
        : ['one_time', 'daily'].includes(attendanceMode)
          ? attendanceMode
          : 'one_time';

    let finalBanner = banner ? String(banner).trim() : '';
    let finalBannerPublicId = bannerPublicId ? String(bannerPublicId).trim() : '';

    if (req.file) {
      const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
        folder: 'club-registration/banners',
        originalName: req.file.originalname,
        resourceType: 'image',
      });
      finalBanner = uploaded.url;
      finalBannerPublicId = uploaded.publicId;
    }

    const slug = await generateUniqueSlug(Event, title);
    const normalizedFields = normalizeFormFields(formFields);

    const featuredBool = isFeatured === true || isFeatured === 'true';
    if (featuredBool) {
      await Event.updateMany({ isFeatured: true }, { isFeatured: false });
    }

    const event = await Event.create({
      title: String(title).trim(),
      slug,
      description: String(description).trim(),
      banner: finalBanner,
      bannerPublicId: finalBannerPublicId,
      eventDate: parsedEventDate,
      endDate: parsedEndDate,
      eventDates: normalizedEventDates,
      totalDays,
      attendanceMode: resolvedAttendanceMode,
      workflowType: workflowType === 'recruitment' ? 'recruitment' : 'standard',
      registrationDeadline: parsedDeadline,
      venue: String(venue).trim(),
      maxParticipants: maxParticipants !== undefined && maxParticipants !== '' ? Number(maxParticipants) : 0,
      registrationStatus: registrationStatus || 'open',
      eventStatus: eventStatus || 'upcoming',
      isPublished: isPublished === undefined ? true : isPublished === true || isPublished === 'true',
      isFeatured: featuredBool,
      whatsappConfig: normalizedWhatsapp,
      emailConfig: normalizedEmail,
      isPaid: isPaidBool,
      pricingCategories: normalizedPricing,
      registrationClosedMessage: closedMsg,
      formFields: normalizedFields,
    });

    const [enriched] = await attachRegistrationCounts([event]);

    res.status(201).json({
      success: true,
      message: 'Event created successfully.',
      data: {
        event: enriched,
      },
    });
  } catch (err) {
    next(err);
  }
};

const updateEvent = async (req, res, next) => {
  try {
    const { id } = req.params;
    const event = await Event.findById(id);

    if (!event) {
      return next(new AppError('Event not found.', 404));
    }

    const {
      title,
      description,
      banner,
      bannerPublicId,
      eventDate,
      endDate,
      eventDates,
      attendanceMode,
      workflowType,
      registrationDeadline,
      venue,
      maxParticipants,
      registrationStatus,
      eventStatus,
      isPublished,
      isFeatured,
      formFields,
      whatsappConfig,
      emailConfig,
      isPaid,
      pricingCategories,
      registrationClosedMessage,
      regenerateSlug,
    } = req.body;

    if (title !== undefined) {
      event.title = String(title).trim();
      if (regenerateSlug === true || regenerateSlug === 'true') {
        event.slug = await generateUniqueSlug(Event, event.title, event._id);
      }
    }
    if (description !== undefined) event.description = String(description).trim();
    if (eventDates !== undefined) {
      const normalized = parseEventDatesArray(eventDates);
      event.eventDates = normalized;
      if (normalized.length > 0) {
        event.eventDate = normalized[0];
        event.endDate = normalized[normalized.length - 1];
        event.totalDays = normalized.length;
      }
    }
    if (eventDate !== undefined && (!eventDates || event.eventDates.length === 0)) {
      const d = new Date(eventDate);
      if (Number.isNaN(d.getTime())) return next(new AppError('Invalid eventDate.', 400));
      event.eventDate = d;
    }
    if (endDate !== undefined && (!eventDates || event.eventDates.length === 0)) {
      const d = endDate ? new Date(endDate) : event.eventDate;
      if (Number.isNaN(d.getTime())) return next(new AppError('Invalid endDate.', 400));
      if (d < event.eventDate) {
        return next(new AppError('Event end date cannot be earlier than the event start date.', 400));
      }
      event.endDate = d;
    }
    if (attendanceMode !== undefined) {
      if (!['one_time', 'daily'].includes(attendanceMode)) {
        return next(new AppError('attendanceMode must be one_time or daily.', 400));
      }
      event.attendanceMode = attendanceMode;
    }
    if (workflowType !== undefined) {
      if (!['standard', 'recruitment'].includes(workflowType)) {
        return next(new AppError('workflowType must be standard or recruitment.', 400));
      }
      event.workflowType = workflowType;
    }
    if (registrationDeadline !== undefined) {
      const d = new Date(registrationDeadline);
      if (Number.isNaN(d.getTime())) return next(new AppError('Invalid registrationDeadline.', 400));
      event.registrationDeadline = d;
    }
    if (venue !== undefined) event.venue = String(venue).trim();
    if (maxParticipants !== undefined) {
      event.maxParticipants = maxParticipants === '' ? 0 : Number(maxParticipants);
    }
    if (registrationStatus !== undefined) event.registrationStatus = registrationStatus;
    if (eventStatus !== undefined) event.eventStatus = eventStatus;
    if (isPublished !== undefined) {
      event.isPublished = isPublished === true || isPublished === 'true';
    }

    if (isFeatured !== undefined) {
      const featuredBool = isFeatured === true || isFeatured === 'true';
      if (featuredBool && !event.isFeatured) {
        await Event.updateMany({ _id: { $ne: event._id }, isFeatured: true }, { isFeatured: false });
      }
      event.isFeatured = featuredBool;
    }

    if (req.file) {
      if (event.bannerPublicId) {
        await deleteFromCloudinary(event.bannerPublicId, 'image');
      }
      const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
        folder: 'club-registration/banners',
        originalName: req.file.originalname,
        resourceType: 'image',
      });
      event.banner = uploaded.url;
      event.bannerPublicId = uploaded.publicId;
    } else if (banner !== undefined) {
      event.banner = String(banner).trim();
      if (bannerPublicId !== undefined) {
        event.bannerPublicId = String(bannerPublicId).trim();
      }
    }

    if (formFields !== undefined) {
      event.formFields = normalizeFormFields(formFields);
    }
    if (whatsappConfig !== undefined) {
      event.whatsappConfig = normalizeWhatsappConfig(whatsappConfig);
    }
    if (emailConfig !== undefined) {
      event.emailConfig = normalizeEmailConfig(emailConfig);
    }
    if (isPaid !== undefined) {
      const isPaidBool = isPaid === true || isPaid === 'true';
      event.isPaid = isPaidBool;
      event.pricingCategories = normalizePricingCategories(
        pricingCategories !== undefined ? pricingCategories : event.pricingCategories,
        isPaidBool
      );
    } else if (pricingCategories !== undefined && event.isPaid) {
      event.pricingCategories = normalizePricingCategories(pricingCategories, true);
    }
    if (registrationClosedMessage !== undefined) {
      event.registrationClosedMessage =
        String(registrationClosedMessage || '').trim() ||
        'Registrations for this event are currently closed.';
    }

    await event.save();
    const [enriched] = await attachRegistrationCounts([event]);

    res.status(200).json({
      success: true,
      message: 'Event updated successfully.',
      data: {
        event: enriched,
      },
    });
  } catch (err) {
    next(err);
  }
};

const deleteEvent = async (req, res, next) => {
  try {
    const { id } = req.params;
    const event = await Event.findById(id);

    if (!event) {
      return next(new AppError('Event not found.', 404));
    }

    const registrations = await Registration.find({ eventId: event._id }).select('uploadedFiles').lean();
    for (const reg of registrations) {
      for (const file of reg.uploadedFiles || []) {
        if (file.publicId) {
          await deleteFromCloudinary(file.publicId, 'raw');
        }
      }
    }

    if (event.bannerPublicId) {
      await deleteFromCloudinary(event.bannerPublicId, 'image');
    }

    await Registration.deleteMany({ eventId: event._id });
    await Attendance.deleteMany({ eventId: event._id });
    await AttendanceHistory.deleteMany({ eventId: event._id });
    await InterviewPanel.deleteMany({ eventId: event._id });
    await CandidateRecruitment.deleteMany({ eventId: event._id });
    await event.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Event and associated registrations deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
};

const cloneEvent = async (req, res, next) => {
  try {
    const source = await Event.findById(req.params.id).lean();
    if (!source) {
      return next(new AppError('Event not found.', 404));
    }

    const clonedTitle = `${source.title} (Copy)`.slice(0, 160);
    const slug = await generateUniqueSlug(Event, clonedTitle);

    const cloned = await Event.create({
      title: clonedTitle,
      slug,
      description: source.description,
      banner: source.banner || '',
      // Clear bannerPublicId so deleting the clone never deletes the original event's Cloudinary image
      bannerPublicId: '',
      eventDate: source.eventDate,
      endDate: source.endDate || source.eventDate,
      eventDates: Array.isArray(source.eventDates) ? source.eventDates : [],
      totalDays: source.totalDays || 1,
      attendanceMode: source.attendanceMode || 'one_time',
      closedAttendanceDays: [],
      registrationDeadline: source.registrationDeadline,
      venue: source.venue,
      maxParticipants: source.maxParticipants || 0,
      registrationStatus: 'open',
      workflowType: source.workflowType || 'standard',
      eventStatus: 'upcoming',
      isPublished: false,
      isFeatured: false,
      whatsappConfig: source.whatsappConfig
        ? {
            enabled: Boolean(source.whatsappConfig.enabled),
            inviteLink: source.whatsappConfig.inviteLink || '',
          }
        : { enabled: false, inviteLink: '' },
      emailConfig: source.emailConfig
        ? {
            enabled: Boolean(source.emailConfig.enabled),
            includeQrPass: source.emailConfig.includeQrPass !== false,
            includeReceiptPdf: source.emailConfig.includeReceiptPdf !== false,
            customMessage: source.emailConfig.customMessage || '',
          }
        : { enabled: false, includeQrPass: true, includeReceiptPdf: true, customMessage: '' },
      isPaid: Boolean(source.isPaid),
      pricingCategories: Array.isArray(source.pricingCategories)
        ? source.pricingCategories.map((c) => ({ ...c }))
        : [],
      registrationClosedMessage:
        source.registrationClosedMessage || 'Registrations for this event are currently closed.',
      formFields: Array.isArray(source.formFields)
        ? source.formFields.map((f) => ({
            ...f,
            options: Array.isArray(f.options) ? [...f.options] : [],
            allowedFileTypes: Array.isArray(f.allowedFileTypes) ? [...f.allowedFileTypes] : [],
          }))
        : [],
    });

    const [enriched] = await attachRegistrationCounts([cloned]);

    res.status(201).json({
      success: true,
      message: 'Event cloned as draft. Review dates before publishing.',
      data: {
        event: enriched,
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getEvents,
  getEventBySlugOrId,
  createEvent,
  updateEvent,
  deleteEvent,
  cloneEvent,
};

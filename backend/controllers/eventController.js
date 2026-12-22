const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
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
        registrationStatus: { $ne: 'cancelled' },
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
    const enriched = await attachRegistrationCounts(events);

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
        event: enriched,
      },
    });
  } catch (err) {
    next(err);
  }
};

const createEvent = async (req, res, next) => {
  try {
    const {
      title,
      description,
      banner,
      bannerPublicId,
      eventDate,
      registrationDeadline,
      venue,
      maxParticipants,
      registrationStatus,
      eventStatus,
      isPublished,
      isFeatured,
      formFields,
    } = req.body;

    if (!title || !description || !eventDate || !registrationDeadline || !venue) {
      return next(
        new AppError(
          'Title, description, event date, registration deadline, and venue are required.',
          400
        )
      );
    }

    const parsedEventDate = new Date(eventDate);
    const parsedDeadline = new Date(registrationDeadline);

    if (Number.isNaN(parsedEventDate.getTime()) || Number.isNaN(parsedDeadline.getTime())) {
      return next(new AppError('Please provide valid dates for eventDate and registrationDeadline.', 400));
    }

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
      registrationDeadline: parsedDeadline,
      venue: String(venue).trim(),
      maxParticipants: maxParticipants !== undefined && maxParticipants !== '' ? Number(maxParticipants) : 0,
      registrationStatus: registrationStatus || 'open',
      eventStatus: eventStatus || 'upcoming',
      isPublished: isPublished === undefined ? true : isPublished === true || isPublished === 'true',
      isFeatured: featuredBool,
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
      registrationDeadline,
      venue,
      maxParticipants,
      registrationStatus,
      eventStatus,
      isPublished,
      isFeatured,
      formFields,
      regenerateSlug,
    } = req.body;

    if (title !== undefined) {
      event.title = String(title).trim();
      if (regenerateSlug === true || regenerateSlug === 'true') {
        event.slug = await generateUniqueSlug(Event, event.title, event._id);
      }
    }
    if (description !== undefined) event.description = String(description).trim();
    if (eventDate !== undefined) {
      const d = new Date(eventDate);
      if (Number.isNaN(d.getTime())) return next(new AppError('Invalid eventDate.', 400));
      event.eventDate = d;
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
    await event.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Event and associated registrations deleted successfully.',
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
};

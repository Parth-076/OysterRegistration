const mongoose = require('mongoose');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const AppError = require('../utils/AppError');
const {
  prepareRegistrationSubmission,
  formatRegistrationResponse,
  loadTeamRegistrations,
  syncTeamMemberRegistrations,
} = require('./registrationController');
const {
  getRazorpayKeyId,
  createRazorpayOrder,
  fetchOrderPayments,
  verifyPaymentSignature,
  verifyWebhookSignature,
} = require('../services/razorpayService');
const { triggerConfirmationEmailAsync } = require('../services/emailService');

const createPaymentOrder = async (req, res, next) => {
  try {
    const prepared = await prepareRegistrationSubmission(req, { allowPendingRetry: true });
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
      existingPendingRegistration,
    } = prepared;

    if (!event.isPaid || !isPaidRegistration || feeAmount <= 0) {
      return next(new AppError('This event does not require payment. Use standard registration.', 400));
    }

    const receipt = `${event.slug}-${Date.now()}`;
    const order = await createRazorpayOrder({
      amountInRupees: feeAmount,
      receipt,
      notes: {
        eventId: String(event._id),
        eventSlug: event.slug,
        pricingCategoryId,
        studentEmail: email || '',
      },
    });

    let registration;
    if (existingPendingRegistration) {
      existingPendingRegistration.studentName = studentName;
      existingPendingRegistration.answers = sanitizedAnswers;
      existingPendingRegistration.fieldSnapshots = fieldSnapshots;
      existingPendingRegistration.uploadedFiles = uploadedFiles;
      existingPendingRegistration.isPaidRegistration = true;
      existingPendingRegistration.pricingCategoryId = pricingCategoryId;
      existingPendingRegistration.pricingCategoryName = pricingCategoryName;
      existingPendingRegistration.entryType = entryType;
      existingPendingRegistration.teamSize = teamSize;
      existingPendingRegistration.teamMembers = teamMembers;
      existingPendingRegistration.feeAmount = feeAmount;
      existingPendingRegistration.paymentStatus = 'pending';
      existingPendingRegistration.razorpayOrderId = order.id;
      const existingOrderIds = Array.isArray(existingPendingRegistration.razorpayOrderIds)
        ? existingPendingRegistration.razorpayOrderIds
        : [];
      existingPendingRegistration.razorpayOrderIds = Array.from(
        new Set([...existingOrderIds, existingPendingRegistration.razorpayOrderId, order.id].filter(Boolean))
      );
      existingPendingRegistration.razorpayPaymentId = '';
      existingPendingRegistration.razorpaySignature = '';
      registration = await existingPendingRegistration.save();
    } else {
      registration = await Registration.create({
        eventId: event._id,
        studentName,
        email,
        answers: sanitizedAnswers,
        fieldSnapshots,
        uploadedFiles,
        registrationStatus: 'pending',
        isPaidRegistration: true,
        pricingCategoryId,
        pricingCategoryName,
        entryType,
        teamSize,
        teamMembers,
        feeAmount,
        paymentStatus: 'pending',
        razorpayOrderId: order.id,
        razorpayOrderIds: [order.id],
      });
    }

    res.status(201).json({
      success: true,
      message: 'Payment order created.',
      data: {
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        keyId: getRazorpayKeyId(),
        registrationId: registration._id,
        registrationCode: registration.registrationCode,
        studentName: registration.studentName,
        email: registration.email,
        eventTitle: event.title,
        pricingCategoryName: registration.pricingCategoryName,
        feeAmount: registration.feeAmount,
      },
    });
  } catch (err) {
    next(err);
  }
};

const verifyPayment = async (req, res, next) => {
  try {
    const {
      registrationId,
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    } = req.body || {};

    if (!registrationId || !orderId || !paymentId || !signature) {
      return next(new AppError('Missing payment verification parameters.', 400));
    }

    const registration = await Registration.findById(registrationId);
    if (!registration) {
      return next(new AppError('Registration record not found.', 404));
    }

    const knownOrderIds = new Set(
      [registration.razorpayOrderId, ...(registration.razorpayOrderIds || [])].filter(Boolean)
    );
    if (!knownOrderIds.has(orderId)) {
      return next(new AppError('Order ID mismatch for this registration.', 400));
    }

    const event = await Event.findById(registration.eventId);
    if (!event) {
      return next(new AppError('Associated event not found.', 404));
    }

    // Idempotent return if already verified (e.g. by webhook or retry)
    if (registration.paymentStatus === 'paid' && registration.registrationStatus === 'confirmed') {
      const teamRegs = await loadTeamRegistrations(registration);
      return res.status(200).json({
        success: true,
        message: 'Payment verified and registration confirmed.',
        data: {
          registration: formatRegistrationResponse(registration, event, teamRegs),
        },
      });
    }

    const isSignatureValid = verifyPaymentSignature({ orderId, paymentId, signature });
    if (!isSignatureValid) {
      registration.paymentStatus = 'failed';
      await registration.save();
      return next(new AppError('Payment verification failed. Invalid signature.', 400));
    }

    registration.paymentStatus = 'paid';
    registration.registrationStatus = 'confirmed';
    registration.razorpayOrderId = orderId;
    registration.razorpayOrderIds = Array.from(knownOrderIds);
    registration.razorpayPaymentId = paymentId;
    registration.razorpaySignature = signature;
    registration.paidAt = new Date();
    await registration.save();

    let teamRegs = [];
    if (Array.isArray(registration.teamMembers) && registration.teamMembers.length > 0) {
      await syncTeamMemberRegistrations({ leaderReg: registration, event });
      teamRegs = await loadTeamRegistrations(registration);
    }

    triggerConfirmationEmailAsync({ registration, event });

    res.status(200).json({
      success: true,
      message: 'Payment verified and registration confirmed.',
      data: {
        registration: formatRegistrationResponse(registration, event, teamRegs),
      },
    });
  } catch (err) {
    next(err);
  }
};

const markPaymentCancelled = async (req, res, next) => {
  try {
    const { registrationId } = req.body || {};
    if (!registrationId) {
      return res.status(200).json({ success: true });
    }

    const registration = await Registration.findById(registrationId);
    if (registration && registration.paymentStatus === 'pending') {
      registration.paymentStatus = 'failed';
      await registration.save();
    }

    res.status(200).json({
      success: true,
      message: 'Payment marked as cancelled.',
    });
  } catch (err) {
    next(err);
  }
};

const handleRazorpayWebhook = async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const isValid = verifyWebhookSignature({
    rawBody: req.rawBody,
    signature,
  });

  if (!isValid) {
    return res.status(400).json({ success: false, message: 'Invalid webhook signature.' });
  }

  const eventType = req.body?.event;
  if (eventType === 'payment.captured' || eventType === 'order.paid') {
    const paymentEntity = req.body?.payload?.payment?.entity;
    const orderId = paymentEntity?.order_id;
    const paymentId = paymentEntity?.id;

    if (orderId) {
      const registration = await Registration.findOne({
        $or: [{ razorpayOrderId: orderId }, { razorpayOrderIds: orderId }],
      });
      if (registration && registration.paymentStatus !== 'paid') {
        registration.paymentStatus = 'paid';
        registration.registrationStatus = 'confirmed';
        registration.razorpayOrderId = orderId;
        if (paymentId) registration.razorpayPaymentId = paymentId;
        registration.paidAt = new Date();
        await registration.save();
        const event = await Event.findById(registration.eventId);
        if (event) {
          if (Array.isArray(registration.teamMembers) && registration.teamMembers.length > 0) {
            await syncTeamMemberRegistrations({ leaderReg: registration, event });
          }
          triggerConfirmationEmailAsync({ registration, event });
        }
      }
    }
  }

  return res.status(200).json({ received: true });
};

const computePaymentSummaryData = (registrations) => {
  let totalCollected = 0;
  let pendingAmount = 0;
  const counts = { total: 0, paid: 0, pending: 0, failed: 0, refunded: 0 };
  const categoryMap = new Map();
  const pendingItems = [];

  for (const reg of registrations) {
    // Skip child team member entries so revenue & order counts are never double-counted
    if (reg.isTeamMemberEntry) continue;
    const fee = Number(reg.feeAmount) || 0;
    const status = reg.paymentStatus || 'pending';
    counts.total += 1;

    if (status === 'paid') {
      counts.paid += 1;
      totalCollected += fee;
    } else if (status === 'failed') {
      counts.failed += 1;
    } else if (status === 'refunded') {
      counts.refunded += 1;
    } else {
      counts.pending += 1;
      pendingAmount += fee;
    }

    const evtObj = reg.eventId && typeof reg.eventId === 'object' ? reg.eventId : null;
    const eventIdStr = evtObj ? String(evtObj._id) : String(reg.eventId || '');
    const eventTitle = evtObj?.title || 'Event';
    const catKey = `${eventIdStr}:${reg.pricingCategoryId || reg.pricingCategoryName || 'default'}`;

    if (!categoryMap.has(catKey)) {
      categoryMap.set(catKey, {
        eventId: eventIdStr,
        eventTitle,
        categoryId: reg.pricingCategoryId || '',
        categoryName: reg.pricingCategoryName || 'General',
        entryType: reg.entryType || 'solo',
        paidCount: 0,
        pendingCount: 0,
        failedCount: 0,
        refundedCount: 0,
        totalCount: 0,
        collected: 0,
      });
    }
    const bucket = categoryMap.get(catKey);
    bucket.totalCount += 1;
    if (status === 'paid') {
      bucket.paidCount += 1;
      bucket.collected += fee;
    } else if (status === 'failed') {
      bucket.failedCount += 1;
    } else if (status === 'refunded') {
      bucket.refundedCount += 1;
    } else {
      bucket.pendingCount += 1;
    }

    if ((status === 'pending' || status === 'failed') && reg.razorpayOrderId && pendingItems.length < 50) {
      pendingItems.push({
        _id: reg._id,
        registrationCode: reg.registrationCode,
        studentName: reg.studentName,
        email: reg.email,
        eventId: eventIdStr,
        eventTitle,
        pricingCategoryName: reg.pricingCategoryName || 'Paid',
        feeAmount: fee,
        paymentStatus: status,
        registrationStatus: reg.registrationStatus,
        razorpayOrderId: reg.razorpayOrderId,
        razorpayPaymentId: reg.razorpayPaymentId || '',
        registeredAt: reg.registeredAt,
      });
    }
  }

  const byCategory = Array.from(categoryMap.values()).sort((a, b) => b.collected - a.collected);

  return {
    totalCollected,
    pendingAmount,
    counts,
    byCategory,
    pendingItems,
  };
};

const getPaymentSummary = async (req, res, next) => {
  try {
    const { eventId } = req.query;
    const filter = { isPaidRegistration: true, isTeamMemberEntry: { $ne: true } };

    if (eventId) {
      if (!mongoose.Types.ObjectId.isValid(eventId)) {
        return next(new AppError('Invalid eventId.', 400));
      }
      filter.eventId = eventId;
    }

    const registrations = await Registration.find(filter)
      .populate('eventId', 'title slug isPaid')
      .sort({ registeredAt: -1 })
      .lean();

    const summary = computePaymentSummaryData(registrations);

    res.status(200).json({
      success: true,
      data: summary,
    });
  } catch (err) {
    next(err);
  }
};

const reconcileRegistrationWithRazorpay = async (registration, event, fetchPaymentsFn = fetchOrderPayments) => {
  const orderIdsToCheck = Array.from(
    new Set([registration.razorpayOrderId, ...(registration.razorpayOrderIds || [])].filter(Boolean))
  );

  if (orderIdsToCheck.length === 0) {
    return {
      outcome: 'no_order',
      message: 'This registration does not have a Razorpay order ID to verify.',
    };
  }

  let latestAuthorized = null;
  let latestFailed = null;
  let sawAnyAttempt = false;

  for (const ordId of orderIdsToCheck) {
    const paymentsRes = await fetchPaymentsFn(ordId);
    const items = Array.isArray(paymentsRes?.items) ? paymentsRes.items : [];
    if (items.length > 0) sawAnyAttempt = true;

    const captured = items.find((p) => p.status === 'captured');
    if (captured) {
      const wasAlreadyPaid =
        registration.paymentStatus === 'paid' && registration.registrationStatus === 'confirmed';
      registration.paymentStatus = 'paid';
      registration.registrationStatus = 'confirmed';
      registration.razorpayOrderId = ordId;
      registration.razorpayPaymentId = captured.id;
      if (!registration.paidAt) {
        registration.paidAt = captured.created_at ? new Date(captured.created_at * 1000) : new Date();
      }
      await registration.save();
      if (!wasAlreadyPaid && event) {
        if (Array.isArray(registration.teamMembers) && registration.teamMembers.length > 0) {
          await syncTeamMemberRegistrations({ leaderReg: registration, event });
        }
        triggerConfirmationEmailAsync({ registration, event });
      }
      return {
        outcome: 'confirmed',
        orderId: ordId,
        paymentId: captured.id,
        message: `Payment ${captured.id} is captured in Razorpay. Registration confirmed!`,
      };
    }

    const authorized = items.find((p) => p.status === 'authorized');
    if (authorized && !latestAuthorized) {
      latestAuthorized = { ...authorized, orderId: ordId };
    }

    const failed = items.find((p) => p.status === 'failed');
    if (failed) {
      latestFailed = { ...failed, orderId: ordId };
    }
  }

  if (latestAuthorized) {
    return {
      outcome: 'authorized',
      orderId: latestAuthorized.orderId,
      paymentId: latestAuthorized.id,
      message: `Payment ${latestAuthorized.id} is authorized in Razorpay but not captured yet.`,
    };
  }

  if (sawAnyAttempt && latestFailed) {
    if (registration.paymentStatus === 'pending') {
      registration.paymentStatus = 'failed';
      await registration.save();
    }
    return {
      outcome: 'failed',
      orderId: latestFailed.orderId,
      paymentId: latestFailed.id,
      message: latestFailed.error_description || 'Latest payment attempt failed in Razorpay.',
    };
  }

  return {
    outcome: 'pending',
    message: 'No completed payment found in Razorpay for this order yet.',
  };
};

const syncPaymentWithRazorpay = async (req, res, next) => {
  try {
    const { registrationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(registrationId)) {
      return next(new AppError('Invalid registrationId.', 400));
    }

    const registration = await Registration.findById(registrationId);
    if (!registration) {
      return next(new AppError('Registration record not found.', 404));
    }

    const event = await Event.findById(registration.eventId);
    if (!event) {
      return next(new AppError('Associated event not found.', 404));
    }

    const result = await reconcileRegistrationWithRazorpay(registration, event);
    const teamRegs = await loadTeamRegistrations(registration);

    res.status(200).json({
      success: true,
      message: result.message,
      data: {
        sync: result,
        registration: formatRegistrationResponse(registration, event, teamRegs),
      },
    });
  } catch (err) {
    next(err);
  }
};

const syncAllPendingPayments = async (req, res, next) => {
  try {
    const eventId = req.body?.eventId || req.query?.eventId || '';
    const filter = {
      isPaidRegistration: true,
      isTeamMemberEntry: { $ne: true },
      paymentStatus: { $in: ['pending', 'failed'] },
      razorpayOrderId: { $ne: '' },
    };

    if (eventId) {
      if (!mongoose.Types.ObjectId.isValid(eventId)) {
        return next(new AppError('Invalid eventId.', 400));
      }
      filter.eventId = eventId;
    }

    const candidates = await Registration.find(filter).sort({ registeredAt: -1 }).limit(50);
    const eventIds = [...new Set(candidates.map((c) => String(c.eventId)))];
    const events = await Event.find({ _id: { $in: eventIds } });
    const eventMap = new Map(events.map((e) => [String(e._id), e]));

    const stats = { checked: candidates.length, confirmed: 0, authorized: 0, failed: 0, stillPending: 0, errors: 0 };

    for (const reg of candidates) {
      try {
        const evt = eventMap.get(String(reg.eventId));
        const resItem = await reconcileRegistrationWithRazorpay(reg, evt);
        if (resItem.outcome === 'confirmed') stats.confirmed += 1;
        else if (resItem.outcome === 'authorized') stats.authorized += 1;
        else if (resItem.outcome === 'failed') stats.failed += 1;
        else stats.stillPending += 1;
      } catch {
        stats.errors += 1;
      }
    }

    res.status(200).json({
      success: true,
      message: `Synced ${stats.checked} order(s): ${stats.confirmed} confirmed, ${stats.stillPending} pending, ${stats.failed} failed${stats.errors ? `, ${stats.errors} errors` : ''}.`,
      data: stats,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createPaymentOrder,
  verifyPayment,
  markPaymentCancelled,
  handleRazorpayWebhook,
  computePaymentSummaryData,
  reconcileRegistrationWithRazorpay,
  getPaymentSummary,
  syncPaymentWithRazorpay,
  syncAllPendingPayments,
};

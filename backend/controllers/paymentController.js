const Event = require('../models/Event');
const Registration = require('../models/Registration');
const AppError = require('../utils/AppError');
const {
  prepareRegistrationSubmission,
  formatRegistrationResponse,
} = require('./registrationController');
const {
  getRazorpayKeyId,
  createRazorpayOrder,
  verifyPaymentSignature,
  verifyWebhookSignature,
} = require('../services/razorpayService');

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
      existingPendingRegistration.feeAmount = feeAmount;
      existingPendingRegistration.paymentStatus = 'pending';
      existingPendingRegistration.razorpayOrderId = order.id;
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
        feeAmount,
        paymentStatus: 'pending',
        razorpayOrderId: order.id,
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

    if (registration.razorpayOrderId !== orderId) {
      return next(new AppError('Order ID mismatch for this registration.', 400));
    }

    const event = await Event.findById(registration.eventId);
    if (!event) {
      return next(new AppError('Associated event not found.', 404));
    }

    // Idempotent return if already verified (e.g. by webhook or retry)
    if (registration.paymentStatus === 'paid' && registration.registrationStatus === 'confirmed') {
      return res.status(200).json({
        success: true,
        message: 'Payment verified and registration confirmed.',
        data: {
          registration: formatRegistrationResponse(registration, event),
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
    registration.razorpayPaymentId = paymentId;
    registration.razorpaySignature = signature;
    registration.paidAt = new Date();
    await registration.save();

    res.status(200).json({
      success: true,
      message: 'Payment verified and registration confirmed.',
      data: {
        registration: formatRegistrationResponse(registration, event),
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
      const registration = await Registration.findOne({ razorpayOrderId: orderId });
      if (registration && registration.paymentStatus !== 'paid') {
        registration.paymentStatus = 'paid';
        registration.registrationStatus = 'confirmed';
        if (paymentId) registration.razorpayPaymentId = paymentId;
        registration.paidAt = new Date();
        await registration.save();
      }
    }
  }

  return res.status(200).json({ received: true });
};

module.exports = {
  createPaymentOrder,
  verifyPayment,
  markPaymentCancelled,
  handleRazorpayWebhook,
};

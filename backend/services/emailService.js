const nodemailer = require('nodemailer');
const Registration = require('../models/Registration');
const { generateRegistrationQrBuffer } = require('./qrService');
const { generateReceiptPdfBuffer } = require('./receiptPdfService');

const isPlaceholder = (value) =>
  !value ||
  value.includes('your_email@gmail.com') ||
  value.includes('your_app_password');

const isEmailConfigured = () => {
  const host = String(process.env.SMTP_HOST || '').trim();
  const user = String(process.env.SMTP_USER || '').trim();
  const pass = String(process.env.SMTP_PASS || '').trim();
  return Boolean(host) && !isPlaceholder(user) && !isPlaceholder(pass);
};

let cachedTransporter = null;
const getTransporter = () => {
  if (cachedTransporter) return cachedTransporter;
  const port = Number(process.env.SMTP_PORT) || 465;
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? String(process.env.SMTP_SECURE).toLowerCase() === 'true'
      : port === 465;

  cachedTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  return cachedTransporter;
};

const escapeHtml = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const formatDateTime = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const buildConfirmationEmailHtml = ({
  registration,
  event,
  clubName,
  includeQrPass,
  customMessage,
  passLookupUrl,
}) => {
  const teamMembers = Array.isArray(registration.teamMembers) ? registration.teamMembers : [];
  const hasWhatsapp = event.whatsappConfig?.enabled && event.whatsappConfig?.inviteLink;

  const teamRows = teamMembers
    .map(
      (m, idx) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #27272a;color:#a1a1aa;">#${idx + 2}</td>
        <td style="padding:8px;border-bottom:1px solid #27272a;color:#ffffff;font-weight:600;">${escapeHtml(m.name)}</td>
        <td style="padding:8px;border-bottom:1px solid #27272a;color:#f5a623;font-family:monospace;">${escapeHtml(m.prn)}</td>
        <td style="padding:8px;border-bottom:1px solid #27272a;color:#d4d4d8;">${escapeHtml(m.email)}</td>
      </tr>`
    )
    .join('');

  return `
  <div style="background:#09090b;color:#f4f4f5;font-family:Arial,Helvetica,sans-serif;padding:24px 12px;">
    <div style="max-width:600px;margin:0 auto;background:#0c0c0e;border:1px solid #27272a;border-radius:16px;overflow:hidden;">
      <div style="padding:24px 28px;border-bottom:2px solid #f5a623;background:#000000;">
        <div style="font-size:12px;letter-spacing:2px;color:#f5a623;font-weight:700;text-transform:uppercase;">${escapeHtml(clubName)}</div>
        <h1 style="margin:6px 0 0;font-size:22px;color:#ffffff;">Registration Confirmed!</h1>
      </div>

      <div style="padding:24px 28px;font-size:14px;line-height:1.6;color:#d4d4d8;">
        <p style="margin:0 0 14px;">Hi <strong style="color:#ffffff;">${escapeHtml(registration.studentName)}</strong>,</p>
        <p style="margin:0 0 18px;">You're confirmed for <strong style="color:#ffffff;">${escapeHtml(event.title)}</strong>. Keep your Registration ID and QR Pass handy for quick check-in at the venue.</p>

        ${
          customMessage
            ? `<div style="margin:0 0 18px;padding:12px 14px;border-left:3px solid #f5a623;background:#18181b;border-radius:6px;color:#f4f4f5;font-size:13px;">${escapeHtml(customMessage).replace(/\n/g, '<br/>')}</div>`
            : ''
        }

        <table style="width:100%;border-collapse:collapse;background:#141417;border:1px solid #27272a;border-radius:10px;margin-bottom:20px;font-size:13px;">
          <tr>
            <td style="padding:10px 14px;color:#a1a1aa;border-bottom:1px solid #27272a;">Registration ID</td>
            <td style="padding:10px 14px;color:#f5a623;font-family:monospace;font-weight:700;text-align:right;border-bottom:1px solid #27272a;">${escapeHtml(registration.registrationCode)}</td>
          </tr>
          <tr>
            <td style="padding:10px 14px;color:#a1a1aa;border-bottom:1px solid #27272a;">Event Date</td>
            <td style="padding:10px 14px;color:#ffffff;text-align:right;border-bottom:1px solid #27272a;">${escapeHtml(formatDateTime(event.eventDate))}</td>
          </tr>
          <tr>
            <td style="padding:10px 14px;color:#a1a1aa;border-bottom:1px solid #27272a;">Venue</td>
            <td style="padding:10px 14px;color:#ffffff;text-align:right;border-bottom:1px solid #27272a;">${escapeHtml(event.venue)}</td>
          </tr>
          ${
            registration.isPaidRegistration
              ? `
          <tr>
            <td style="padding:10px 14px;color:#a1a1aa;border-bottom:1px solid #27272a;">Category &amp; Fee</td>
            <td style="padding:10px 14px;color:#f5a623;font-weight:600;text-align:right;border-bottom:1px solid #27272a;">${escapeHtml(registration.pricingCategoryName)} — ₹${escapeHtml(registration.feeAmount)}</td>
          </tr>
          <tr>
            <td style="padding:10px 14px;color:#a1a1aa;border-bottom:1px solid #27272a;">Payment Status</td>
            <td style="padding:10px 14px;color:#34d399;font-weight:700;text-transform:uppercase;text-align:right;border-bottom:1px solid #27272a;">${escapeHtml(registration.paymentStatus)}</td>
          </tr>
          ${
            registration.razorpayPaymentId
              ? `<tr>
                  <td style="padding:10px 14px;color:#a1a1aa;">Razorpay Payment ID</td>
                  <td style="padding:10px 14px;color:#d4d4d8;font-family:monospace;text-align:right;">${escapeHtml(registration.razorpayPaymentId)}</td>
                </tr>`
              : ''
          }`
              : ''
          }
        </table>

        ${
          teamMembers.length > 0
            ? `
        <div style="margin-bottom:20px;">
          <div style="font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#f5a623;font-weight:700;margin-bottom:8px;">Team Members (${teamMembers.length + 1})</div>
          <table style="width:100%;border-collapse:collapse;font-size:12px;background:#141417;border:1px solid #27272a;border-radius:8px;">
            <tr>
              <th style="padding:8px;text-align:left;color:#71717a;border-bottom:1px solid #27272a;">#</th>
              <th style="padding:8px;text-align:left;color:#71717a;border-bottom:1px solid #27272a;">Name</th>
              <th style="padding:8px;text-align:left;color:#71717a;border-bottom:1px solid #27272a;">PRN</th>
              <th style="padding:8px;text-align:left;color:#71717a;border-bottom:1px solid #27272a;">Email</th>
            </tr>
            ${teamRows}
          </table>
        </div>`
            : ''
        }

        ${
          includeQrPass
            ? `
        <div style="text-align:center;margin:22px 0;padding:18px;background:#141417;border:1px solid #27272a;border-radius:12px;">
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:1.5px;color:#f5a623;font-weight:700;margin-bottom:10px;">Your Entry &amp; Attendance QR Pass</div>
          <img src="cid:okc-qr-pass" alt="QR Pass" style="width:200px;height:200px;border-radius:10px;background:#ffffff;padding:8px;" />
          <div style="font-size:12px;color:#a1a1aa;margin-top:8px;">Present this QR code at the event check-in desk.</div>
        </div>`
            : ''
        }

        <div style="text-align:center;margin-top:22px;">
          ${
            hasWhatsapp
              ? `<a href="${escapeHtml(event.whatsappConfig.inviteLink)}" style="display:inline-block;margin:6px;padding:11px 20px;background:#10b981;color:#000000;text-decoration:none;border-radius:8px;font-weight:700;font-size:13px;">Join WhatsApp Group</a>`
              : ''
          }
          <a href="${escapeHtml(passLookupUrl)}" style="display:inline-block;margin:6px;padding:11px 20px;background:#f5a623;color:#000000;text-decoration:none;border-radius:8px;font-weight:700;font-size:13px;">View Pass &amp; Receipt</a>
        </div>
      </div>

      <div style="padding:14px 28px;border-top:1px solid #27272a;text-align:center;font-size:11px;color:#71717a;">
        Sent by ${escapeHtml(clubName)} • Please do not share your QR pass publicly.
      </div>
    </div>
  </div>`;
};

const sendConfirmationEmail = async ({ registration, event, force = false }) => {
  const emailConfig = event.emailConfig || {};
  if (!force && !emailConfig.enabled) {
    return { sent: false, skipped: true, reason: 'Confirmation email is disabled for this event.' };
  }
  if (!registration.email) {
    return { sent: false, skipped: true, reason: 'Registration has no email address.' };
  }
  if (!force && registration.confirmationEmailSentAt) {
    return { sent: false, skipped: true, reason: 'Confirmation email already sent.' };
  }
  if (!isEmailConfigured()) {
    const reason = 'SMTP credentials are not configured in backend/.env.';
    await Registration.updateOne(
      { _id: registration._id },
      { confirmationEmailError: reason }
    ).catch(() => {});
    return { sent: false, skipped: true, reason };
  }

  const clubName = process.env.CLUB_NAME || 'Oyster Kode Club';
  const fromAddress = process.env.EMAIL_FROM || `${clubName} <${process.env.SMTP_USER}>`;
  const clientBase = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '');
  const passLookupUrl = `${clientBase}/my-pass?code=${encodeURIComponent(
    registration.registrationCode || ''
  )}&email=${encodeURIComponent(registration.email || '')}`;

  const includeQrPass = emailConfig.includeQrPass !== false;
  const includeReceiptPdf = emailConfig.includeReceiptPdf !== false;

  try {
    const qrBuffer =
      includeQrPass || includeReceiptPdf
        ? await generateRegistrationQrBuffer(registration, event)
        : null;

    const attachments = [];
    if (includeQrPass && qrBuffer) {
      attachments.push({
        filename: `${registration.registrationCode || 'qr-pass'}.png`,
        content: qrBuffer,
        contentType: 'image/png',
        cid: 'okc-qr-pass',
      });
    }
    if (includeReceiptPdf) {
      let teamRegistrations = [];
      if (registration.teamGroupId) {
        teamRegistrations = await Registration.find({
          eventId: event._id,
          teamGroupId: registration.teamGroupId,
          registrationStatus: { $ne: 'cancelled' },
        })
          .sort({ memberNumber: 1 })
          .lean()
          .catch(() => []);
      }
      const pdfBuffer = await generateReceiptPdfBuffer({
        registration,
        event,
        qrBuffer,
        teamRegistrations,
      });
      attachments.push({
        filename: `${registration.registrationCode || 'receipt'}-receipt.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf',
      });
    }

    const html = buildConfirmationEmailHtml({
      registration,
      event,
      clubName,
      includeQrPass,
      customMessage: emailConfig.customMessage || '',
      passLookupUrl,
    });

    const transporter = getTransporter();
    await transporter.sendMail({
      from: fromAddress,
      to: registration.email,
      subject: `Registration Confirmed: ${event.title} (${registration.registrationCode})`,
      html,
      attachments,
    });

    const sentAt = new Date();
    await Registration.updateOne(
      { _id: registration._id },
      { confirmationEmailSentAt: sentAt, confirmationEmailError: '' }
    ).catch(() => {});

    return { sent: true, sentAt };
  } catch (err) {
    const msg = err?.message || 'Failed to send confirmation email.';
    await Registration.updateOne(
      { _id: registration._id },
      { confirmationEmailError: msg }
    ).catch(() => {});
    return { sent: false, error: msg };
  }
};

const triggerConfirmationEmailAsync = ({ registration, event }) => {
  if (!event?.emailConfig?.enabled) return;
  // Intentionally non-blocking so registration/payment responses stay fast and resilient
  setImmediate(async () => {
    try {
      if (registration?.email && !registration.confirmationEmailSentAt) {
        await sendConfirmationEmail({ registration, event });
      }
      // Also send personal QR pass emails to any teammates with their own email address
      if (registration?.teamGroupId && !registration.isTeamMemberEntry) {
        const teammates = await Registration.find({
          eventId: event._id,
          teamGroupId: registration.teamGroupId,
          isTeamMemberEntry: true,
          registrationStatus: { $ne: 'cancelled' },
          email: { $type: 'string', $gt: '' },
        });
        for (const mate of teammates) {
          if (!mate.confirmationEmailSentAt && mate.email !== registration.email) {
            await sendConfirmationEmail({ registration: mate, event }).catch(() => {});
          }
        }
      }
    } catch {
      // Non-fatal
    }
  });
};

module.exports = {
  isEmailConfigured,
  sendConfirmationEmail,
  triggerConfirmationEmailAsync,
};

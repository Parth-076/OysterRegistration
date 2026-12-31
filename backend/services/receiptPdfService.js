const fs = require('fs');
const PDFDocument = require('pdfkit');
const { generateRegistrationQrBuffer, DEFAULT_LOGO_PATH } = require('./qrService');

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

const generateReceiptPdfBuffer = async ({ registration, event, qrBuffer = null }) => {
  const clubName = process.env.CLUB_NAME || 'Oyster Kode Club';
  const resolvedQr = qrBuffer || (await generateRegistrationQrBuffer(registration, event));

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 40, bottom: 0, left: 40, right: 40 },
    });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width;
    const contentWidth = pageWidth - 80;

    // Header band
    doc.rect(0, 0, pageWidth, 106).fill('#0c0c0e');
    doc.rect(0, 102, pageWidth, 4).fill('#f5a623');

    let headerTextX = 40;
    if (fs.existsSync(DEFAULT_LOGO_PATH)) {
      try {
        doc.image(DEFAULT_LOGO_PATH, 40, 26, { width: 50, height: 50 });
        headerTextX = 102;
      } catch {
        headerTextX = 40;
      }
    }

    doc
      .fillColor('#f5a623')
      .font('Helvetica-Bold')
      .fontSize(18)
      .text(clubName.toUpperCase(), headerTextX, 34);
    doc
      .fillColor('#d4d4d8')
      .font('Helvetica')
      .fontSize(10)
      .text('EVENT REGISTRATION & PAYMENT RECEIPT', headerTextX, 58);

    // Registration code badge on top right
    const badgeW = 165;
    const badgeX = pageWidth - 40 - badgeW;
    doc.roundedRect(badgeX, 32, badgeW, 42, 6).fill('#1c1c21');
    doc.fillColor('#a1a1aa').font('Helvetica').fontSize(8).text('REGISTRATION ID', badgeX + 12, 40);
    doc
      .fillColor('#f5a623')
      .font('Courier-Bold')
      .fontSize(12)
      .text(registration.registrationCode || '—', badgeX + 12, 53);

    let y = 130;

    // Event Title & Summary Card
    doc
      .roundedRect(40, y, contentWidth, 92, 8)
      .lineWidth(1)
      .strokeColor('#e4e4e7')
      .fillAndStroke('#fafafa', '#e4e4e7');

    doc.fillColor('#71717a').font('Helvetica-Bold').fontSize(8).text('EVENT', 56, y + 14);
    doc
      .fillColor('#111827')
      .font('Helvetica-Bold')
      .fontSize(15)
      .text(event.title || 'Event', 56, y + 26, { width: contentWidth - 32 });

    const metaY = y + 54;
    doc.fillColor('#71717a').font('Helvetica-Bold').fontSize(8).text('DATE & TIME', 56, metaY);
    doc.fillColor('#18181b').font('Helvetica').fontSize(10).text(formatDateTime(event.eventDate), 56, metaY + 12);

    doc.fillColor('#71717a').font('Helvetica-Bold').fontSize(8).text('VENUE', 260, metaY);
    doc
      .fillColor('#18181b')
      .font('Helvetica')
      .fontSize(10)
      .text(event.venue || '—', 260, metaY + 12, { width: contentWidth - 236 });

    y += 110;

    // Participant Details & QR side by side
    const leftWidth = contentWidth - 190;
    const qrBoxX = 40 + leftWidth + 16;
    const qrBoxW = 174;
    const detailHeight = registration.isPaidRegistration ? 198 : 148;

    doc
      .roundedRect(40, y, leftWidth, detailHeight, 8)
      .lineWidth(1)
      .strokeColor('#e4e4e7')
      .fillAndStroke('#ffffff', '#e4e4e7');

    doc
      .fillColor('#f5a623')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('PARTICIPANT & STATUS', 56, y + 14);

    let rowY = y + 34;
    const drawRow = (label, value, mono = false) => {
      doc.fillColor('#71717a').font('Helvetica').fontSize(8.5).text(label, 56, rowY, { width: 110 });
      doc
        .fillColor('#111827')
        .font(mono ? 'Courier-Bold' : 'Helvetica-Bold')
        .fontSize(9.5)
        .text(String(value || '—'), 168, rowY, { width: leftWidth - 140 });
      rowY += 20;
    };

    drawRow('Name', registration.studentName);
    drawRow('Email', registration.email);
    drawRow('Registration Status', String(registration.registrationStatus || '').toUpperCase());
    drawRow('Registered At', formatDateTime(registration.registeredAt));

    if (registration.isPaidRegistration) {
      const entryLabel =
        registration.entryType === 'team'
          ? `Team (${registration.teamSize} members)`
          : registration.entryType === 'duo'
            ? 'Duo (2 members)'
            : 'Solo';
      drawRow('Category', `${registration.pricingCategoryName || 'Paid'} — ${entryLabel}`);
      drawRow('Amount Paid', `INR ${Number(registration.feeAmount || 0).toFixed(2)}`, true);
      drawRow('Payment Status', String(registration.paymentStatus || 'pending').toUpperCase());
      if (registration.razorpayPaymentId) {
        drawRow('Razorpay Payment ID', registration.razorpayPaymentId, true);
      }
    }

    // QR Code card on right
    doc
      .roundedRect(qrBoxX, y, qrBoxW, detailHeight, 8)
      .lineWidth(1)
      .strokeColor('#e4e4e7')
      .fillAndStroke('#ffffff', '#e4e4e7');

    doc
      .fillColor('#18181b')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('ENTRY QR PASS', qrBoxX, y + 14, { width: qrBoxW, align: 'center' });

    if (resolvedQr) {
      const qrSize = Math.min(126, detailHeight - 60);
      doc.image(resolvedQr, qrBoxX + (qrBoxW - qrSize) / 2, y + 32, {
        width: qrSize,
        height: qrSize,
      });
    }

    doc
      .fillColor('#71717a')
      .font('Helvetica')
      .fontSize(7.5)
      .text('Show at check-in desk for instant attendance', qrBoxX + 10, y + detailHeight - 24, {
        width: qrBoxW - 20,
        align: 'center',
      });

    y += detailHeight + 18;

    // Team Members section if duo/team
    const teamMembers = Array.isArray(registration.teamMembers) ? registration.teamMembers : [];
    if (teamMembers.length > 0) {
      const fieldsForPrn = [
        ...(Array.isArray(event.formFields) ? event.formFields : []),
        ...(Array.isArray(registration.fieldSnapshots) ? registration.fieldSnapshots : []),
      ];
      let leaderPrn = '—';
      const leaderAnswers = registration.answers || {};
      for (const f of fieldsForPrn) {
        if (/\bprn\b|roll\s*no|enrollment|student\s*id/i.test(f.label || '')) {
          const val = leaderAnswers[f.fieldId];
          if (val !== undefined && val !== null && String(val).trim() !== '') {
            leaderPrn = String(val).trim();
            break;
          }
        }
      }

      doc
        .fillColor('#18181b')
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(`Team Members (${teamMembers.length + 1})`, 40, y);
      y += 18;

      const allMembers = [
        { role: 'Leader (#1)', name: registration.studentName, email: registration.email, prn: leaderPrn },
        ...teamMembers.map((m, idx) => ({
          role: `Member #${idx + 2}`,
          name: m.name,
          email: m.email,
          prn: m.prn || '—',
        })),
      ];

      doc.rect(40, y, contentWidth, 22).fill('#f4f4f5');
      doc.fillColor('#52525b').font('Helvetica-Bold').fontSize(8);
      doc.text('ROLE', 50, y + 7, { width: 80 });
      doc.text('NAME', 130, y + 7, { width: 140 });
      doc.text('PRN', 270, y + 7, { width: 90 });
      doc.text('EMAIL', 360, y + 7, { width: contentWidth - 330 });
      y += 22;

      for (const member of allMembers) {
        doc
          .rect(40, y, contentWidth, 22)
          .lineWidth(0.5)
          .strokeColor('#e4e4e7')
          .stroke();
        doc.fillColor('#52525b').font('Helvetica').fontSize(8.5);
        doc.text(member.role, 50, y + 7, { width: 80 });
        doc.fillColor('#111827').font('Helvetica-Bold').text(member.name || '—', 130, y + 7, { width: 135 });
        doc.font('Courier').text(member.prn || '—', 270, y + 7, { width: 85 });
        doc.font('Helvetica').text(member.email || '—', 360, y + 7, { width: contentWidth - 330 });
        y += 22;
      }

      y += 18;
    }

    // WhatsApp group note
    if (event.whatsappConfig?.enabled && event.whatsappConfig?.inviteLink) {
      doc
        .roundedRect(40, y, contentWidth, 44, 6)
        .fillAndStroke('#ecfdf5', '#a7f3d0');
      doc
        .fillColor('#065f46')
        .font('Helvetica-Bold')
        .fontSize(9)
        .text('Event WhatsApp Group:', 54, y + 10);
      doc
        .fillColor('#047857')
        .font('Helvetica')
        .fontSize(8.5)
        .text(event.whatsappConfig.inviteLink, 54, y + 23, {
          link: event.whatsappConfig.inviteLink,
          underline: true,
          width: contentWidth - 28,
        });
      y += 60;
    }

    // Footer
    const footerY = doc.page.height - 46;
    doc
      .moveTo(40, footerY)
      .lineTo(pageWidth - 40, footerY)
      .lineWidth(0.5)
      .strokeColor('#e4e4e7')
      .stroke();
    doc
      .fillColor('#71717a')
      .font('Helvetica')
      .fontSize(8)
      .text(
        `This is a system-generated receipt from ${clubName}. Generated on ${formatDateTime(new Date())}.`,
        40,
        footerY + 10,
        { width: contentWidth, align: 'center', lineBreak: false }
      );

    doc.end();
  });
};

module.exports = {
  generateReceiptPdfBuffer,
};

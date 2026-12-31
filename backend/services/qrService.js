const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');
const { PNG } = require('pngjs');

const DEFAULT_LOGO_PATH = path.resolve(__dirname, '../../frontend/public/logo4.png');

const buildQrPayloadString = (registration, event) =>
  JSON.stringify({
    t: 'OKC_PASS',
    rid: String(registration._id),
    rc: registration.registrationCode || '',
    eid: String(event._id || registration.eventId),
    n: registration.studentName || '',
    e: registration.email || '',
  });

const compositeLogoOntoQr = (qrBuffer, logoPath = DEFAULT_LOGO_PATH) => {
  if (!fs.existsSync(logoPath)) {
    return qrBuffer;
  }

  const qrPng = PNG.sync.read(qrBuffer);
  const logoPng = PNG.sync.read(fs.readFileSync(logoPath));

  const qrSize = qrPng.width;
  const logoBoxSize = Math.round(qrSize * 0.22);
  const pad = Math.max(6, Math.round(qrSize * 0.02));
  const totalBox = logoBoxSize + pad * 2;
  const startX = Math.floor((qrSize - totalBox) / 2);
  const startY = Math.floor((qrSize - totalBox) / 2);
  const radius = Math.round(totalBox * 0.16);
  const borderWidth = 2;

  const isInsideRoundedRect = (x, y, rx, ry, w, h, r) => {
    if (x < rx || x >= rx + w || y < ry || y >= ry + h) return false;
    const innerLeft = rx + r;
    const innerRight = rx + w - r - 1;
    const innerTop = ry + r;
    const innerBottom = ry + h - r - 1;
    const cx = x < innerLeft ? innerLeft : x > innerRight ? innerRight : x;
    const cy = y < innerTop ? innerTop : y > innerBottom ? innerBottom : y;
    const dx = x - cx;
    const dy = y - cy;
    return dx * dx + dy * dy <= r * r;
  };

  // Draw rounded white badge with subtle amber border
  for (let y = startY; y < startY + totalBox; y += 1) {
    for (let x = startX; x < startX + totalBox; x += 1) {
      if (!isInsideRoundedRect(x, y, startX, startY, totalBox, totalBox, radius)) {
        continue;
      }
      const isBorder = !isInsideRoundedRect(
        x,
        y,
        startX + borderWidth,
        startY + borderWidth,
        totalBox - borderWidth * 2,
        totalBox - borderWidth * 2,
        Math.max(1, radius - borderWidth)
      );
      const idx = (qrPng.width * y + x) << 2;
      if (isBorder) {
        // #f5a623 blended softly with white
        qrPng.data[idx] = 248;
        qrPng.data[idx + 1] = 205;
        qrPng.data[idx + 2] = 135;
        qrPng.data[idx + 3] = 255;
      } else {
        qrPng.data[idx] = 255;
        qrPng.data[idx + 1] = 255;
        qrPng.data[idx + 2] = 255;
        qrPng.data[idx + 3] = 255;
      }
    }
  }

  // Bilinear-ish box sample logo onto center of QR
  const logoOffsetX = startX + pad;
  const logoOffsetY = startY + pad;
  for (let dy = 0; dy < logoBoxSize; dy += 1) {
    const srcY = Math.min(logoPng.height - 1, Math.floor((dy / logoBoxSize) * logoPng.height));
    for (let dx = 0; dx < logoBoxSize; dx += 1) {
      const srcX = Math.min(logoPng.width - 1, Math.floor((dx / logoBoxSize) * logoPng.width));
      const srcIdx = (logoPng.width * srcY + srcX) << 2;
      const alpha = logoPng.data[srcIdx + 3] / 255;
      if (alpha <= 0) continue;

      const dstIdx = (qrPng.width * (logoOffsetY + dy) + (logoOffsetX + dx)) << 2;
      qrPng.data[dstIdx] = Math.round(logoPng.data[srcIdx] * alpha + qrPng.data[dstIdx] * (1 - alpha));
      qrPng.data[dstIdx + 1] = Math.round(
        logoPng.data[srcIdx + 1] * alpha + qrPng.data[dstIdx + 1] * (1 - alpha)
      );
      qrPng.data[dstIdx + 2] = Math.round(
        logoPng.data[srcIdx + 2] * alpha + qrPng.data[dstIdx + 2] * (1 - alpha)
      );
      qrPng.data[dstIdx + 3] = 255;
    }
  }

  return PNG.sync.write(qrPng);
};

const generateRegistrationQrBuffer = async (registration, event) => {
  const payload = buildQrPayloadString(registration, event);
  const baseBuffer = await QRCode.toBuffer(payload, {
    type: 'png',
    width: 420,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });

  try {
    return compositeLogoOntoQr(baseBuffer);
  } catch {
    return baseBuffer;
  }
};

module.exports = {
  buildQrPayloadString,
  generateRegistrationQrBuffer,
  DEFAULT_LOGO_PATH,
};

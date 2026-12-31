import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Download, QrCode } from 'lucide-react';

export default function RegistrationQrPass({
  registration,
  event,
  showDownloadQr = true,
  onDownloadReceipt = null,
  downloadingReceipt = false,
}) {
  const canvasRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!registration?._id || !event?._id || !canvasRef.current) return;
    let cancelled = false;

    const payload = JSON.stringify({
      t: 'OKC_PASS',
      rid: registration._id,
      rc: registration.registrationCode,
      eid: event._id,
      n: registration.studentName || '',
      e: registration.email || '',
    });

    const drawQrWithLogo = async () => {
      const canvas = canvasRef.current;
      const size = 240;

      await QRCode.toCanvas(canvas, payload, {
        width: size,
        margin: 2,
        errorCorrectionLevel: 'H',
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      });

      if (cancelled) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setReady(true);
        return;
      }

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (cancelled) return;
        const logoBoxSize = Math.round(size * 0.24);
        const pad = 5;
        const totalBox = logoBoxSize + pad * 2;
        const x = Math.round((size - totalBox) / 2);
        const y = Math.round((size - totalBox) / 2);
        const radius = 12;

        // Draw subtle rounded white backing so the logo blends cleanly into the QR
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + totalBox - radius, y);
        ctx.quadraticCurveTo(x + totalBox, y, x + totalBox, y + radius);
        ctx.lineTo(x + totalBox, y + totalBox - radius);
        ctx.quadraticCurveTo(x + totalBox, y + totalBox, x + totalBox - radius, y + totalBox);
        ctx.lineTo(x + radius, y + totalBox);
        ctx.quadraticCurveTo(x, y + totalBox, x, y + totalBox - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();

        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(245, 166, 35, 0.45)';
        ctx.stroke();

        ctx.clip();
        ctx.drawImage(img, x + pad, y + pad, logoBoxSize, logoBoxSize);
        ctx.restore();
        setReady(true);
      };
      img.onerror = () => {
        if (!cancelled) setReady(true);
      };
      img.src = '/logo4.png';
    };

    drawQrWithLogo();

    return () => {
      cancelled = true;
    };
  }, [registration, event]);

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const url = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${registration.registrationCode || 'event-pass'}-qr.png`;
    a.click();
  };

  return (
    <div className="bg-[#1c1c21] border border-white/10 rounded-xl p-5 flex flex-col sm:flex-row items-center gap-5">
      <div className="p-2.5 rounded-2xl bg-white shadow-lg shrink-0">
        <canvas ref={canvasRef} className="block rounded-lg" />
      </div>

      <div className="flex-1 text-center sm:text-left space-y-2.5">
        <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-[#f5a623]">
          <QrCode className="h-3.5 w-3.5" />
          Entry &amp; Attendance QR Pass
        </div>
        <p className="text-xs text-zinc-300 leading-relaxed">
          Show this QR code at the event check-in desk for instant attendance marking.
        </p>
        {onDownloadReceipt ? (
          <button
            type="button"
            onClick={onDownloadReceipt}
            disabled={downloadingReceipt}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#f5a623]/50 bg-[#f5a623]/10 text-xs font-semibold text-[#f5a623] hover:bg-[#f5a623] hover:text-black transition-colors cursor-pointer disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" />
            {downloadingReceipt ? 'Generating PDF...' : 'Download Receipt PDF'}
          </button>
        ) : (
          showDownloadQr &&
          ready && (
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/15 bg-black text-xs font-semibold text-white hover:border-[#f5a623] hover:text-[#f5a623] transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download QR Pass
            </button>
          )
        )}
      </div>
    </div>
  );
}

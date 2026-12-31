import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Download, QrCode, Users } from 'lucide-react';

function SingleQrCanvas({ member, event, size = 200, onCanvasReady }) {
  const canvasRef = useRef(null);
  const onCanvasReadyRef = useRef(onCanvasReady);
  onCanvasReadyRef.current = onCanvasReady;

  useEffect(() => {
    if (!member?._id || !event?._id || !canvasRef.current) return;
    let cancelled = false;

    const payload = JSON.stringify({
      t: 'OKC_PASS',
      rid: member._id,
      rc: member.registrationCode,
      eid: event._id,
      n: member.studentName || '',
      e: member.email || '',
    });

    const drawQrWithLogo = async () => {
      const canvas = canvasRef.current;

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
        if (onCanvasReadyRef.current) onCanvasReadyRef.current(canvas);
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
        if (onCanvasReadyRef.current) onCanvasReadyRef.current(canvas);
      };
      img.onerror = () => {
        if (!cancelled && onCanvasReadyRef.current) onCanvasReadyRef.current(canvas);
      };
      img.src = '/logo4.png';
    };

    drawQrWithLogo();

    return () => {
      cancelled = true;
    };
  }, [member?._id, member?.registrationCode, member?.studentName, member?.email, event?._id, size]);

  return (
    <div className="p-2.5 rounded-2xl bg-white shadow-lg shrink-0 inline-block">
      <canvas ref={canvasRef} className="block rounded-lg" />
    </div>
  );
}

export default function RegistrationQrPass({
  registration,
  event,
  showDownloadQr = true,
  onDownloadReceipt = null,
  downloadingReceipt = false,
}) {
  const [singleCanvas, setSingleCanvas] = useState(null);
  const [teamCanvases, setTeamCanvases] = useState({});

  const teamMembersList =
    Array.isArray(registration?.teamRegistrations) && registration.teamRegistrations.length > 1
      ? registration.teamRegistrations
      : null;

  const handleDownloadCanvas = (canvas, code) => {
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${code || 'event-pass'}-qr.png`;
    a.click();
  };

  if (teamMembersList) {
    return (
      <div className="bg-[#1c1c21] border border-white/10 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-[#f5a623]">
              <Users className="h-3.5 w-3.5" />
              Individual Entry QR Passes ({teamMembersList.length} members)
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Each member has a unique QR pass — scan each member individually at check-in.
            </p>
          </div>
          {onDownloadReceipt && (
            <button
              type="button"
              onClick={onDownloadReceipt}
              disabled={downloadingReceipt}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#f5a623]/50 bg-[#f5a623]/10 text-xs font-semibold text-[#f5a623] hover:bg-[#f5a623] hover:text-black transition-colors cursor-pointer disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              {downloadingReceipt ? 'Generating PDF...' : 'Download Receipt PDF'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {teamMembersList.map((member, idx) => (
            <div
              key={member._id}
              className="rounded-xl border border-white/10 bg-black p-4 flex flex-col items-center text-center gap-2.5"
            >
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[#f5a623]/15 text-[#f5a623] border border-[#f5a623]/40">
                {(member.memberNumber || idx + 1) === 1
                  ? 'Member #1 (Leader)'
                  : `Member #${member.memberNumber || idx + 1}`}
              </span>
              <div className="text-sm font-bold text-white leading-tight">
                {member.studentName}
              </div>
              <SingleQrCanvas
                member={member}
                event={event}
                size={168}
                onCanvasReady={(canvas) =>
                  setTeamCanvases((prev) => ({ ...prev, [member._id]: canvas }))
                }
              />
              <span className="font-mono text-xs text-zinc-400">{member.registrationCode}</span>
              {showDownloadQr && teamCanvases[member._id] && (
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadCanvas(teamCanvases[member._id], member.registrationCode)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-[#141417] text-[11px] font-semibold text-white hover:border-[#f5a623] hover:text-[#f5a623] transition-colors cursor-pointer"
                >
                  <Download className="h-3 w-3" />
                  Download QR
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#1c1c21] border border-white/10 rounded-xl p-5 flex flex-col sm:flex-row items-center gap-5">
      <SingleQrCanvas
        member={registration}
        event={event}
        size={240}
        onCanvasReady={setSingleCanvas}
      />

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
          singleCanvas && (
            <button
              type="button"
              onClick={() => handleDownloadCanvas(singleCanvas, registration.registrationCode)}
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

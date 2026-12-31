import { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { CheckCircle2, AlertTriangle, Info, ImagePlus } from 'lucide-react';
import { markStudentAttendance } from '../../services/attendanceService';
import { getErrorMessage } from '../../services/api';

const VIBRATION_PATTERNS = {
  success: [120],
  info: [80, 60, 80],
  error: [150, 70, 150, 70, 150],
};

export const triggerScanVibration = (type) => {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(VIBRATION_PATTERNS[type] || [100]);
    }
  } catch {
    // Unsupported or blocked — ignore cleanly
  }
};

export default function QrScannerView({
  eventId,
  selectedDay = 1,
  active = true,
  onMarked,
  onScanResult,
  minHeightClass = 'min-h-[280px]',
}) {
  const rawId = useId();
  const readerElementId = `okc-qr-reader-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const fileReaderId = `okc-qr-file-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const scannerRef = useRef(null);
  const fileInputRef = useRef(null);
  const processingRef = useRef(false);
  const lastScanRef = useRef({ text: '', time: 0 });
  const popupTimerRef = useRef(null);
  const onMarkedRef = useRef(onMarked);
  const onScanResultRef = useRef(onScanResult);

  onMarkedRef.current = onMarked;
  onScanResultRef.current = onScanResult;

  const [cameraError, setCameraError] = useState('');
  const [starting, setStarting] = useState(false);
  const [scanPopup, setScanPopup] = useState(null);
  const [recentCount, setRecentCount] = useState(0);

  const showPopup = (type, title, subtitle = '') => {
    triggerScanVibration(type);
    if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
    const payload = { type, title, subtitle, id: Date.now(), time: new Date() };
    setScanPopup(payload);
    if (onScanResultRef.current) {
      onScanResultRef.current(payload);
    }
    popupTimerRef.current = setTimeout(() => {
      setScanPopup(null);
    }, 2400);
  };

  const processDecodedText = async (decodedText, force = false) => {
    const now = Date.now();
    if (processingRef.current) return;
    if (
      !force &&
      lastScanRef.current.text === decodedText &&
      now - lastScanRef.current.time < 2200
    ) {
      return;
    }

    processingRef.current = true;
    lastScanRef.current = { text: decodedText, time: now };

    try {
      let parsed = null;
      try {
        parsed = JSON.parse(decodedText);
      } catch {
        parsed = null;
      }

      if (!parsed || parsed.t !== 'OKC_PASS' || !parsed.rid) {
        showPopup('error', 'Invalid QR Code', 'Not a valid Oyster Kode Club event pass.');
        return;
      }

      if (parsed.eid && String(parsed.eid) !== String(eventId)) {
        showPopup(
          'error',
          'Wrong Event Pass',
          `${parsed.n || 'This pass'} is registered for a different event.`
        );
        return;
      }

      const res = await markStudentAttendance(eventId, {
        registrationId: parsed.rid,
        day: selectedDay,
        status: 'present',
      });

      const studentName = res?.data?.studentName || parsed.n || 'Participant';
      setRecentCount((c) => c + 1);
      showPopup('success', studentName, `Marked Present${parsed.rc ? ` • ${parsed.rc}` : ''}`);
      if (onMarkedRef.current) onMarkedRef.current();
    } catch (err) {
      const status = err?.response?.status;
      const msg = getErrorMessage(err, 'Failed to mark attendance.');
      if (status === 409) {
        let name = 'Participant';
        try {
          name = JSON.parse(decodedText)?.n || name;
        } catch {
          // ignore
        }
        showPopup('info', name, 'Already marked for this session.');
      } else {
        showPopup('error', 'Scan Failed', msg);
      }
    } finally {
      setTimeout(() => {
        processingRef.current = false;
      }, 900);
    }
  };

  useEffect(() => {
    if (!active || !eventId) return;

    let unmounted = false;
    setCameraError('');
    setScanPopup(null);
    setRecentCount(0);
    setStarting(true);

    const startScanner = async () => {
      await new Promise((r) => setTimeout(r, 150));
      if (unmounted) return;

      if (typeof window !== 'undefined' && window.isSecureContext === false) {
        setStarting(false);
        setCameraError(
          'Live camera is blocked on non-HTTPS URLs by mobile browsers. Open via HTTPS/localhost or use the "Scan from Photo / Image" button below.'
        );
        return;
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setStarting(false);
        setCameraError(
          'Camera API is unavailable in this browser. Use the "Scan from Photo / Image" button below.'
        );
        return;
      }

      try {
        const html5QrCode = new Html5Qrcode(readerElementId);
        scannerRef.current = html5QrCode;
        const scanConfig = { fps: 12, qrbox: { width: 240, height: 240 } };

        try {
          await html5QrCode.start(
            { facingMode: 'environment' },
            scanConfig,
            (text) => processDecodedText(text),
            () => {}
          );
        } catch {
          // Fallback to any available camera (useful for laptops/webcams)
          const cameras = await Html5Qrcode.getCameras().catch(() => []);
          if (!cameras || cameras.length === 0) {
            throw new Error(
              'No camera detected or camera permission was denied. Allow camera permission or use "Scan from Photo / Image" below.'
            );
          }
          await html5QrCode.start(
            cameras[0].id,
            scanConfig,
            (text) => processDecodedText(text),
            () => {}
          );
        }

        if (!unmounted) setStarting(false);
      } catch (err) {
        if (!unmounted) {
          setStarting(false);
          setCameraError(
            err?.message ||
              'Unable to access camera. Allow camera permission or use "Scan from Photo / Image" below.'
          );
        }
      }
    };

    startScanner();

    return () => {
      unmounted = true;
      if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance) {
        instance
          .stop()
          .then(() => instance.clear())
          .catch(() => {});
      }
    };
  }, [active, eventId, selectedDay, readerElementId]);

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const fileScanner = new Html5Qrcode(fileReaderId);
      const decodedText = await fileScanner.scanFile(file, false);
      fileScanner.clear();
      await processDecodedText(decodedText, true);
    } catch {
      showPopup('error', 'No QR Found', 'Could not read a QR code from that image.');
    }
  };

  return (
    <div className="space-y-4">
      <div id={fileReaderId} className="hidden" />

      <div className="flex items-center justify-end">
        <span className="font-mono text-xs text-orange-400 font-bold">
          Scanned: {recentCount}
        </span>
      </div>

      <div
        className={`relative rounded-xl overflow-hidden border border-white/15 bg-black ${minHeightClass} flex items-center justify-center`}
      >
        <div id={readerElementId} className="w-full" />

        {starting && !cameraError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/80 text-xs text-white/70">
            <div className="h-6 w-6 rounded-full border-2 border-white/20 border-t-orange-500 animate-spin" />
            <span>Starting camera...</span>
          </div>
        )}

        {scanPopup && (
          <div className="absolute inset-x-4 bottom-4 z-20 pointer-events-none">
            <div
              className={`rounded-xl border px-4 py-3 shadow-2xl flex items-center gap-3 backdrop-blur-md ${
                scanPopup.type === 'success'
                  ? 'bg-emerald-950/95 border-emerald-500 text-white'
                  : scanPopup.type === 'info'
                    ? 'bg-amber-950/95 border-amber-500 text-white'
                    : 'bg-rose-950/95 border-rose-500 text-white'
              }`}
            >
              {scanPopup.type === 'success' ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-400 shrink-0" />
              ) : scanPopup.type === 'info' ? (
                <Info className="h-6 w-6 text-amber-400 shrink-0" />
              ) : (
                <AlertTriangle className="h-6 w-6 text-rose-400 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{scanPopup.title}</p>
                {scanPopup.subtitle && (
                  <p className="text-xs opacity-85 truncate">{scanPopup.subtitle}</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {cameraError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {cameraError}
        </div>
      )}

      <div className="flex items-center justify-center">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleImageUpload}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/20 bg-[#141417] text-xs font-semibold text-white hover:border-orange-500 hover:text-orange-400 transition-colors cursor-pointer"
        >
          <ImagePlus className="h-4 w-4" />
          Scan from Photo / Image
        </button>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import Modal from '../common/Modal';
import { markStudentAttendance } from '../../services/attendanceService';
import { getErrorMessage } from '../../services/api';

const READER_ELEMENT_ID = 'okc-qr-attendance-reader';

export default function QrAttendanceScannerModal({
  isOpen,
  onClose,
  eventId,
  eventTitle,
  selectedDay,
  isDaily,
  onMarked,
}) {
  const scannerRef = useRef(null);
  const processingRef = useRef(false);
  const lastScanRef = useRef({ text: '', time: 0 });
  const popupTimerRef = useRef(null);

  const [cameraError, setCameraError] = useState('');
  const [starting, setStarting] = useState(false);
  const [scanPopup, setScanPopup] = useState(null); // { type: 'success'|'info'|'error', title, subtitle }
  const [recentCount, setRecentCount] = useState(0);

  const showPopup = (type, title, subtitle = '') => {
    if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
    setScanPopup({ type, title, subtitle, id: Date.now() });
    popupTimerRef.current = setTimeout(() => {
      setScanPopup(null);
    }, 2400);
  };

  useEffect(() => {
    if (!isOpen) return;

    let unmounted = false;
    setCameraError('');
    setScanPopup(null);
    setRecentCount(0);
    setStarting(true);

    const startScanner = async () => {
      // Wait a tick for Modal DOM to mount READER_ELEMENT_ID
      await new Promise((r) => setTimeout(r, 150));
      if (unmounted) return;

      try {
        const html5QrCode = new Html5Qrcode(READER_ELEMENT_ID);
        scannerRef.current = html5QrCode;

        const onDecodeSuccess = async (decodedText) => {
          const now = Date.now();
          if (processingRef.current) return;
          if (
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
            showPopup(
              'success',
              studentName,
              `Marked Present${parsed.rc ? ` • ${parsed.rc}` : ''}`
            );
            if (onMarked) onMarked();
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

        await html5QrCode.start(
          { facingMode: 'environment' },
          { fps: 12, qrbox: { width: 240, height: 240 } },
          onDecodeSuccess,
          () => {}
        );
        if (!unmounted) setStarting(false);
      } catch (err) {
        if (!unmounted) {
          setStarting(false);
          setCameraError(
            err?.message ||
              'Unable to access camera. Please allow camera permissions and ensure HTTPS or localhost.'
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
  }, [isOpen, eventId, selectedDay, onMarked]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Scan QR for Attendance"
      subtitle={`${eventTitle || 'Event'} • ${isDaily ? `Day ${selectedDay}` : 'Check-in'}`}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between text-xs text-white/70 bg-black border border-white/15 rounded-xl px-4 py-2.5">
          <span className="inline-flex items-center gap-2">
            <Camera className="h-4 w-4 text-orange-500" />
            Scanner stays active for continuous check-in
          </span>
          <span className="font-mono text-orange-400 font-bold">
            Scanned: {recentCount}
          </span>
        </div>

        <div className="relative rounded-xl overflow-hidden border border-white/15 bg-black min-h-[280px] flex items-center justify-center">
          <div id={READER_ELEMENT_ID} className="w-full" />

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
      </div>
    </Modal>
  );
}

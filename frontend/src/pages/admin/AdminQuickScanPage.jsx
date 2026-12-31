import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  QrCode,
  Calendar,
  ExternalLink,
  CheckCircle2,
  Info,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import { fetchEvents } from '../../services/eventService';
import { fetchEventAttendance } from '../../services/attendanceService';
import { getErrorMessage } from '../../services/api';
import { formatDate } from '../../utils/dateUtils';
import QrScannerView from '../../components/admin/QrScannerView';
import LoadingState from '../../components/common/LoadingState';
import ErrorBanner from '../../components/common/ErrorBanner';
import EmptyState from '../../components/common/EmptyState';

const toLocalDayKey = (value) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

const pickDefaultEventAndDay = (events) => {
  if (!events.length) return { eventId: '', day: 1, reason: '' };
  const todayKey = toLocalDayKey(new Date());

  // 1. Prefer an active upcoming event happening today
  for (const evt of events) {
    if (evt.eventStatus !== 'upcoming') continue;
    const dates =
      Array.isArray(evt.eventDates) && evt.eventDates.length > 0
        ? evt.eventDates
        : [evt.eventDate];
    const matchIdx = dates.findIndex((d) => toLocalDayKey(d) === todayKey);
    if (matchIdx !== -1) {
      return {
        eventId: evt._id,
        day: evt.attendanceMode === 'daily' ? matchIdx + 1 : 1,
        reason: "Auto-selected today's event",
      };
    }
  }

  // 2. Fallback to nearest upcoming event
  const upcoming = events.find((e) => e.eventStatus === 'upcoming');
  if (upcoming) {
    return {
      eventId: upcoming._id,
      day: 1,
      reason: 'Auto-selected next upcoming event',
    };
  }

  // 3. Fallback to first event
  return {
    eventId: events[0]._id,
    day: 1,
    reason: '',
  };
};

export default function AdminQuickScanPage() {
  const [events, setEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [error, setError] = useState('');

  const [selectedEventId, setSelectedEventId] = useState('');
  const [selectedDay, setSelectedDay] = useState(1);
  const [autoPickNote, setAutoPickNote] = useState('');

  const [attendanceInfo, setAttendanceInfo] = useState(null);
  const [recentScans, setRecentScans] = useState([]);

  const loadEvents = useCallback(async () => {
    setLoadingEvents(true);
    setError('');
    try {
      const list = await fetchEvents({ includeUnpublished: 'true' });
      setEvents(list || []);
      const picked = pickDefaultEventAndDay(list || []);
      setSelectedEventId(picked.eventId);
      setSelectedDay(picked.day);
      setAutoPickNote(picked.reason);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load events for QR check-in.'));
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const loadAttendanceMeta = useCallback(async () => {
    if (!selectedEventId) return;
    try {
      const data = await fetchEventAttendance(selectedEventId, { day: selectedDay });
      setAttendanceInfo(data);
    } catch {
      setAttendanceInfo(null);
    }
  }, [selectedEventId, selectedDay]);

  useEffect(() => {
    loadAttendanceMeta();
  }, [loadAttendanceMeta]);

  const handleEventChange = (nextEventId) => {
    setSelectedEventId(nextEventId);
    setSelectedDay(1);
    setAutoPickNote('');
    setRecentScans([]);
  };

  const handleScanResult = useCallback((scan) => {
    setRecentScans((prev) => [scan, ...prev].slice(0, 12));
  }, []);

  const selectedEvent = events.find((e) => e._id === selectedEventId) || null;
  const isDaily = selectedEvent?.attendanceMode === 'daily';
  const totalDays =
    Array.isArray(selectedEvent?.eventDates) && selectedEvent.eventDates.length > 0
      ? selectedEvent.eventDates.length
      : Math.max(1, Number(selectedEvent?.totalDays) || 1);
  const isDayClosed = Boolean(attendanceInfo?.isDayClosed);
  const summary = attendanceInfo?.summary || null;

  if (loadingEvents) {
    return <LoadingState label="Preparing quick QR check-in..." />;
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <QrCode className="h-6 w-6 text-orange-500" />
            Quick QR Check-In
          </h1>
          <p className="text-sm text-white/60 mt-1">
            {autoPickNote
              ? `${autoPickNote}. Camera opens immediately for fast door check-in.`
              : 'Select an event and scan participant QR passes continuously.'}
          </p>
        </div>

        {selectedEvent && (
          <Link
            to={`/admin/events/${selectedEvent._id}`}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/20 bg-black text-xs font-medium text-white hover:border-orange-500 hover:text-orange-400 transition-colors"
          >
            Open Full Attendance
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={loadEvents} />}

      {events.length === 0 ? (
        <EmptyState
          title="No events available"
          description="Create an event first before using QR check-in."
          icon={QrCode}
        />
      ) : (
        <>
          {/* Event & Day Selector + Live Counters */}
          <div className="bg-black border border-white/15 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className={isDaily && totalDays > 1 ? 'sm:col-span-8' : 'sm:col-span-12'}>
                <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1.5">
                  Active Event
                </label>
                <select
                  value={selectedEventId}
                  onChange={(e) => handleEventChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-lg bg-[#141417] text-white focus:outline-none focus:border-orange-500"
                >
                  {events.map((evt) => (
                    <option key={evt._id} value={evt._id}>
                      {evt.title} — {formatDate(evt.eventDate)}
                      {evt.eventStatus !== 'upcoming' ? ` (${evt.eventStatus})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {isDaily && totalDays > 1 && (
                <div className="sm:col-span-4">
                  <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1.5">
                    Event Day
                  </label>
                  <select
                    value={selectedDay}
                    onChange={(e) => {
                      setSelectedDay(Number(e.target.value));
                      setRecentScans([]);
                    }}
                    className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-lg bg-[#141417] text-white focus:outline-none focus:border-orange-500"
                  >
                    {Array.from({ length: totalDays }, (_, i) => i + 1).map((d) => (
                      <option key={d} value={d}>
                        Day {d}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {selectedEvent && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10 text-xs">
                <span className="inline-flex items-center gap-1.5 text-white/65">
                  <Calendar className="h-3.5 w-3.5 text-orange-500" />
                  {formatDate(selectedEvent.eventDate)} • {selectedEvent.venue}
                </span>
                {summary && (
                  <div className="flex items-center gap-4 font-mono">
                    <span className="text-emerald-400 font-bold">
                      Present: {summary.present ?? 0}
                    </span>
                    <span className="text-white/70">
                      Total: {summary.registered ?? summary.activeRegistrations ?? 0}
                    </span>
                    <span className="text-orange-400 font-bold">
                      {summary.attendancePercentage ?? 0}%
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Scanner Area */}
          <div className="bg-black border border-white/15 rounded-xl p-4 sm:p-6">
            {isDayClosed ? (
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-6 text-center space-y-2">
                <Lock className="h-6 w-6 text-amber-400 mx-auto" />
                <p className="text-sm font-semibold text-white">
                  {isDaily ? `Day ${selectedDay} attendance is closed` : 'Attendance is closed'}
                </p>
                <p className="text-xs text-white/70">
                  Reopen attendance from the event management page to resume QR scanning.
                </p>
              </div>
            ) : (
              <QrScannerView
                key={`${selectedEventId}:${selectedDay}`}
                eventId={selectedEventId}
                selectedDay={selectedDay}
                active={Boolean(selectedEventId)}
                onMarked={loadAttendanceMeta}
                onScanResult={handleScanResult}
                minHeightClass="min-h-[340px]"
              />
            )}
          </div>

          {/* Recent Scans Feed */}
          <div className="bg-black border border-white/15 rounded-xl p-4 sm:p-5 space-y-3">
            <h2 className="text-xs font-mono uppercase tracking-wider text-white/60">
              Recent Scans This Session ({recentScans.length})
            </h2>
            {recentScans.length === 0 ? (
              <p className="text-xs text-white/45 py-4 text-center border border-dashed border-white/15 rounded-lg">
                Point the camera at a participant&rsquo;s QR pass to mark attendance instantly.
              </p>
            ) : (
              <div className="divide-y divide-white/10">
                {recentScans.map((scan) => (
                  <div key={scan.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {scan.type === 'success' ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      ) : scan.type === 'info' ? (
                        <Info className="h-4 w-4 text-amber-400 shrink-0" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <span className="font-semibold text-white block truncate">{scan.title}</span>
                        {scan.subtitle && (
                          <span className="text-[11px] text-white/55 block truncate">
                            {scan.subtitle}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-white/45 shrink-0">
                      {scan.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

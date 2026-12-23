import { useEffect, useState } from 'react';
import { Clock, History, UserCheck } from 'lucide-react';
import Modal from '../common/Modal';
import Badge from '../common/Badge';
import LoadingState from '../common/LoadingState';
import ErrorBanner from '../common/ErrorBanner';
import { fetchStudentAttendanceHistory } from '../../services/attendanceService';
import { getErrorMessage } from '../../services/api';
import { formatDate, formatDateTime } from '../../utils/dateUtils';

const formatStatusLabel = (status) => {
  if (status === 'present') return 'Present';
  if (status === 'absent') return 'Absent';
  return 'Not Marked';
};

const formatActionLabel = (action) => {
  const labels = {
    mark_present: 'Marked Present',
    mark_absent: 'Marked Absent',
    correct: 'Attendance Corrected',
    auto_absent_on_close: 'Auto-Marked Absent (Day Closed)',
    reopen_day: 'Day Reopened',
  };
  return labels[action] || action;
};

export default function AttendanceHistoryModal({ isOpen, onClose, eventId, student }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !eventId || !student?._id) return;
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetchStudentAttendanceHistory(eventId, student._id);
        if (active) setData(res);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Unable to load attendance history.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [isOpen, eventId, student?._id]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={student ? `Attendance History — ${student.studentName}` : 'Attendance History'}
      subtitle={
        student
          ? `${student.registrationCode}${student.prn ? ` • PRN: ${student.prn}` : ''}`
          : ''
      }
      maxWidth="max-w-2xl"
    >
      {loading ? (
        <LoadingState label="Loading attendance history..." />
      ) : error ? (
        <ErrorBanner message={error} />
      ) : data ? (
        <div className="space-y-6">
          {/* Student Overview */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#1c1c21] border border-white/10 rounded-xl p-4 text-xs">
            <div>
              <span className="block text-zinc-400 uppercase tracking-wider text-[10px]">
                Registration Status
              </span>
              <span className="font-semibold text-white mt-1 inline-block">
                {data.student.registrationStatus === 'cancelled' ? 'Cancelled' : 'Registered'}
              </span>
            </div>
            <div>
              <span className="block text-zinc-400 uppercase tracking-wider text-[10px]">
                Attendance Mode
              </span>
              <span className="font-semibold text-[#f5a623] mt-1 inline-block uppercase">
                {data.attendanceMode === 'daily' ? 'Daily Attendance' : 'One-Time Attendance'}
              </span>
            </div>
            <div>
              <span className="block text-zinc-400 uppercase tracking-wider text-[10px]">
                Department
              </span>
              <span className="font-medium text-white mt-1 inline-block">
                {data.student.department || '—'}
              </span>
            </div>
          </div>

          {/* Per-Day Status */}
          <div>
            <h3 className="text-xs font-mono uppercase tracking-widest text-zinc-400 mb-3">
              {data.attendanceMode === 'daily' ? 'Daily Attendance Summary' : 'Event Check-In Status'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {data.daySummaries.map((d) => (
                <div
                  key={d.day}
                  className="border border-white/10 bg-[#1c1c21]/70 rounded-xl p-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <span className="block text-xs font-semibold text-white">
                      {data.attendanceMode === 'daily' ? `Day ${d.day}` : 'Event Check-In'}
                      {d.date && (
                        <span className="text-zinc-400 font-normal ml-1.5">
                          ({formatDate(d.date)})
                        </span>
                      )}
                    </span>
                    <span className="block text-[11px] text-zinc-400 mt-0.5">
                      {d.markedAt ? `Marked: ${formatDateTime(d.markedAt)}` : 'Not marked yet'}
                    </span>
                    {d.lastModifiedAt && d.lastModifiedAt !== d.markedAt && (
                      <span className="block text-[10px] text-zinc-500">
                        Modified: {formatDateTime(d.lastModifiedAt)}
                      </span>
                    )}
                  </div>
                  <Badge
                    variant={
                      d.status === 'present'
                        ? 'solid'
                        : d.status === 'absent'
                          ? 'dashed'
                          : 'outline'
                    }
                  >
                    {formatStatusLabel(d.status)}
                  </Badge>
                </div>
              ))}
            </div>
          </div>

          {/* Immutable Audit Trail */}
          <div>
            <h3 className="text-xs font-mono uppercase tracking-widest text-zinc-400 mb-3 flex items-center gap-1.5">
              <History className="h-3.5 w-3.5 text-[#f5a623]" />
              Audit &amp; Correction History ({data.history.length})
            </h3>

            {data.history.length === 0 ? (
              <p className="text-xs text-zinc-500 italic py-4 text-center border border-dashed border-white/10 rounded-xl">
                No attendance actions recorded yet.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {data.history.map((entry) => (
                  <div
                    key={entry._id}
                    className="border border-white/10 bg-[#1c1c21]/50 rounded-xl p-3 text-xs space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-white">
                        {formatActionLabel(entry.action)}
                        {data.attendanceMode === 'daily' && ` • Day ${entry.eventDay}`}
                      </span>
                      <span className="text-[11px] text-zinc-400 inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatDateTime(entry.changedAt)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="text-zinc-400">
                        {formatStatusLabel(entry.previousStatus)}
                      </span>
                      <span className="text-zinc-500">&rarr;</span>
                      <span className="font-semibold text-[#f5a623]">
                        {formatStatusLabel(entry.newStatus)}
                      </span>
                      {entry.changedByName && (
                        <span className="text-zinc-400 inline-flex items-center gap-1 ml-auto">
                          <UserCheck className="h-3 w-3 text-zinc-500" />
                          {entry.changedByName}
                        </span>
                      )}
                    </div>

                    {entry.note && (
                      <p className="text-[11px] text-zinc-300 bg-black/40 border border-white/5 rounded-lg px-2.5 py-1.5">
                        Note: {entry.note}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

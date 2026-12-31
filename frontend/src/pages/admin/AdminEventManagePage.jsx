import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  History,
  Lock,
  MapPin,
  QrCode,
  Search,
  Unlock,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  closeAttendanceDay,
  downloadAttendanceCsv,
  fetchEventAttendance,
  markStudentAttendance,
  reopenAttendanceDay,
} from '../../services/attendanceService';
import {
  fetchRegistrationById,
  updateRegistrationStatus,
} from '../../services/registrationService';
import { updateEvent } from '../../services/eventService';
import { getErrorMessage } from '../../services/api';
import { useDebounce } from '../../hooks/useDebounce';
import { formatDate, formatDateTime } from '../../utils/dateUtils';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import LoadingState from '../../components/common/LoadingState';
import ErrorBanner from '../../components/common/ErrorBanner';
import EmptyState from '../../components/common/EmptyState';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Modal from '../../components/common/Modal';
import RegistrationDetailModal from '../../components/admin/RegistrationDetailModal';
import AttendanceHistoryModal from '../../components/admin/AttendanceHistoryModal';
import RecruitmentDashboard from '../../components/admin/RecruitmentDashboard';
import QrAttendanceScannerModal from '../../components/admin/QrAttendanceScannerModal';
import PaymentRevenuePanel from '../../components/admin/PaymentRevenuePanel';

const STAGES = [
  {
    key: 'registered',
    title: 'Registered',
    subtitle: 'All active registered students',
    activeClass: 'border-orange-500 bg-orange-500/12',
    countClass: 'text-white',
  },
  {
    key: 'checked_in',
    title: 'Checked In',
    subtitle: 'Marked present',
    activeClass: 'border-emerald-400 bg-emerald-500/12',
    countClass: 'text-emerald-400',
  },
  {
    key: 'absent',
    title: 'Absent',
    subtitle: 'Marked or closed absent',
    activeClass: 'border-amber-400 bg-amber-500/12',
    countClass: 'text-amber-400',
  },
  {
    key: 'cancelled',
    title: 'Cancelled',
    subtitle: 'Registration cancelled',
    activeClass: 'border-rose-400 bg-rose-500/12',
    countClass: 'text-rose-400',
  },
];

const getStatusBadge = (status, regStatus) => {
  if (regStatus === 'cancelled') return { label: 'Cancelled', variant: 'subtle' };
  if (status === 'present') return { label: 'Present', variant: 'solid' };
  if (status === 'absent') return { label: 'Absent', variant: 'dashed' };
  return { label: 'Not Marked', variant: 'outline' };
};

export default function AdminEventManagePage() {
  const { id } = useParams();

  const [selectedDay, setSelectedDay] = useState(1);
  const [selectedStage, setSelectedStage] = useState('registered');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Search, filters & sort
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [attendanceFilter, setAttendanceFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [sortBy, setSortBy] = useState('registeredAt');
  const [sortOrder, setSortOrder] = useState('desc');

  // Action states
  const [busyId, setBusyId] = useState(null);
  const [exportingKey, setExportingKey] = useState('');
  const [toast, setToast] = useState(null);

  // Modals & dialogs
  const [selectedRegistration, setSelectedRegistration] = useState(null);
  const [historyStudent, setHistoryStudent] = useState(null);
  const [correctionTarget, setCorrectionTarget] = useState(null);
  const [correctionStatus, setCorrectionStatus] = useState('present');
  const [correctionNote, setCorrectionNote] = useState('');
  const [savingCorrection, setSavingCorrection] = useState(false);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancellingReg, setCancellingReg] = useState(false);

  const [dayActionConfirm, setDayActionConfirm] = useState(null); // 'close' | 'reopen' | null
  const [processingDay, setProcessingDay] = useState(false);
  const [togglingReg, setTogglingReg] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const loadData = useCallback(async (silent = false) => {
    if (!id) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await fetchEventAttendance(id, {
        day: selectedDay,
        search: debouncedSearch,
        attendanceStatus: attendanceFilter,
        department: departmentFilter,
        sortBy,
        sortOrder,
      });
      setData(res);
      if (res.selectedDay !== selectedDay) {
        setSelectedDay(res.selectedDay);
      }
    } catch (err) {
      if (!silent) {
        setError(getErrorMessage(err, 'Unable to load event students & attendance.'));
      } else {
        showToast(getErrorMessage(err, 'Could not refresh attendance.'), 'error');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [id, selectedDay, debouncedSearch, attendanceFilter, departmentFilter, sortBy, sortOrder, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortOrder('asc');
    }
  };

  const handleOpenDetails = async (student) => {
    try {
      const full = await fetchRegistrationById(student._id);
      setSelectedRegistration(full);
    } catch {
      setSelectedRegistration(student);
    }
  };

  const handleToggleAttendance = async (student) => {
    if (student.registrationStatus === 'cancelled' || isDayClosed) return;
    const nextStatus = student.attendanceStatus === 'present' ? 'absent' : 'present';
    const isCorrection = Boolean(student.isMarked);
    setBusyId(student._id);
    try {
      const res = await markStudentAttendance(id, {
        registrationId: student._id,
        day: selectedDay,
        status: nextStatus,
        isCorrection,
      });
      showToast(res.message || `Marked ${nextStatus}`);
      await loadData(true);
    } catch (err) {
      showToast(getErrorMessage(err, 'Could not update attendance.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const openCorrection = (student) => {
    setCorrectionTarget(student);
    setCorrectionStatus(student.attendanceStatus === 'present' ? 'absent' : 'present');
    setCorrectionNote('');
  };

  const handleSaveCorrection = async (e) => {
    e.preventDefault();
    if (!correctionTarget) return;
    setSavingCorrection(true);
    try {
      const res = await markStudentAttendance(id, {
        registrationId: correctionTarget._id,
        day: selectedDay,
        status: correctionStatus,
        isCorrection: true,
        note: correctionNote,
      });
      showToast(res.message || 'Attendance corrected.');
      setCorrectionTarget(null);
      await loadData(true);
    } catch (err) {
      showToast(getErrorMessage(err, 'Correction failed.'), 'error');
    } finally {
      setSavingCorrection(false);
    }
  };

  const handleCancelRegistration = async () => {
    if (!cancelTarget) return;
    setCancellingReg(true);
    try {
      await updateRegistrationStatus(cancelTarget._id, 'cancelled');
      showToast(`Cancelled registration for ${cancelTarget.studentName}.`);
      setCancelTarget(null);
      await loadData(true);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to cancel registration.'), 'error');
    } finally {
      setCancellingReg(false);
    }
  };

  const handleDayAction = async () => {
    if (!dayActionConfirm) return;
    setProcessingDay(true);
    try {
      const res =
        dayActionConfirm === 'close'
          ? await closeAttendanceDay(id, selectedDay)
          : await reopenAttendanceDay(id, selectedDay);
      showToast(res.message);
      setDayActionConfirm(null);
      await loadData(true);
    } catch (err) {
      showToast(getErrorMessage(err, 'Action failed.'), 'error');
    } finally {
      setProcessingDay(false);
    }
  };

  const handleToggleEventRegistration = async () => {
    if (!eventInfo) return;
    const isCurrentlyOpen = eventInfo.registrationStatus !== 'closed';
    const nextStatus = isCurrentlyOpen ? 'closed' : 'open';
    setTogglingReg(true);
    try {
      await updateEvent(id, { registrationStatus: nextStatus });
      showToast(
        nextStatus === 'open' ? 'Event registrations opened.' : 'Event registrations closed.'
      );
      await loadData(true);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update registration status.'), 'error');
    } finally {
      setTogglingReg(false);
    }
  };

  const handleExport = async (type, stage = selectedStage) => {
    const key = `${type}:${stage}`;
    setExportingKey(key);
    try {
      const response = await downloadAttendanceCsv(id, {
        type,
        stage,
        day: selectedDay,
        search: debouncedSearch,
        attendanceStatus: attendanceFilter,
        department: departmentFilter,
        sortBy,
        sortOrder,
      });
      const disposition = response.headers?.['content-disposition'] || '';
      const match = /filename="?([^"]+)"?/i.exec(disposition);
      const filename = match ? match[1] : `attendance-${type}-${stage}.csv`;

      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast(`Exported ${filename}`);
    } catch (err) {
      showToast(getErrorMessage(err, 'CSV export failed.'), 'error');
    } finally {
      setExportingKey('');
    }
  };

  const stageStudents = useMemo(() => {
    const all = data?.students || [];
    const registered = all.filter(
      (s) => s.registrationStatus !== 'cancelled' && s.registrationStatus !== 'pending'
    );
    const checked_in = registered.filter((s) => s.attendanceStatus === 'present');
    const absent = registered.filter((s) => s.attendanceStatus === 'absent');
    const cancelled = all.filter((s) => s.registrationStatus === 'cancelled');
    return { registered, checked_in, absent, cancelled };
  }, [data?.students]);

  const activeList = stageStudents[selectedStage] || [];
  const activeStageMeta = STAGES.find((s) => s.key === selectedStage) || STAGES[0];

  const eventInfo = data?.event;
  const summary = data?.summary;
  const isDaily = eventInfo?.attendanceMode === 'daily';
  const isMultiDay = (eventInfo?.totalDays || 1) > 1;
  const isDayClosed = Boolean(data?.isDayClosed);

  const stageCounts = {
    registered: summary?.registered ?? summary?.activeRegistrations ?? 0,
    checked_in: summary?.present ?? 0,
    absent: summary?.absent ?? 0,
    cancelled: summary?.cancelled ?? 0,
  };

  if (loading && !data) {
    return <LoadingState label="Loading event management..." />;
  }

  if (error && !data) {
    return (
      <div className="space-y-4">
        <Link to="/admin/events" className="inline-flex items-center gap-1.5 text-xs text-white/60 hover:text-orange-500">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Events
        </Link>
        <ErrorBanner message={error} onRetry={loadData} />
      </div>
    );
  }

  if (eventInfo?.workflowType === 'recruitment') {
    return <RecruitmentDashboard eventId={id} />;
  }

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border shadow-2xl text-xs font-semibold flex items-center gap-2 backdrop-blur-md ${
            toast.type === 'error'
              ? 'bg-rose-950/90 border-rose-500/40 text-rose-200'
              : 'bg-black border-orange-500/40 text-white'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-orange-500 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div>
          <Link
            to="/admin/events"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-white/60 hover:text-orange-500 mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Events
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-white tracking-tight">{eventInfo?.title}</h1>
            <Badge variant={eventInfo?.registrationStatus === 'closed' ? 'dashed' : 'solid'}>
              {eventInfo?.registrationStatus === 'closed'
                ? 'Registration Closed'
                : 'Registration Open'}
            </Badge>
            <Badge variant="dark">
              {isDaily
                ? `Daily Attendance (${eventInfo?.totalDays} Days)`
                : 'One-Time Attendance'}
            </Badge>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-5 text-xs text-white/60">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-orange-500" />
              {formatDateTime(eventInfo?.eventDate)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-orange-400" />
              {eventInfo?.venue}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={eventInfo?.registrationStatus === 'closed' ? 'primary' : 'danger'}
            loading={togglingReg}
            onClick={handleToggleEventRegistration}
          >
            {eventInfo?.registrationStatus === 'closed' ? (
              <>
                <Unlock className="h-3.5 w-3.5" />
                Open Registration
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" />
                Close Registration
              </>
            )}
          </Button>
          <Link
            to={`/events/${eventInfo?.slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-white/15 rounded-lg bg-black text-white hover:border-orange-500"
          >
            Public Page
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <Link
            to={`/admin/events/${eventInfo?._id}/edit`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-white/15 rounded-lg bg-black text-white hover:border-orange-500"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit Event &amp; Form
          </Link>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {eventInfo?.isPaid && (
        <PaymentRevenuePanel
          eventId={id}
          title="Event Revenue & Payment Reconciliation"
          onSynced={() => loadData(true)}
        />
      )}

      {/* Compact Control Bar: Days, Close/Reopen, Exports, & Stats */}
      {eventInfo && summary && (
        <div className="bg-black border border-white/15 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {isDaily ? (
                eventInfo.days?.map((d) => (
                  <button
                    key={d.day}
                    type="button"
                    onClick={() => setSelectedDay(d.day)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      d.day === selectedDay
                        ? 'bg-orange-500 text-black border-orange-500'
                        : 'bg-black text-white/80 border-white/15 hover:border-orange-500'
                    }`}
                  >
                    <span>Day {d.day}</span>
                    {d.date && (
                      <span className="text-[10px] opacity-80">({formatDate(d.date)})</span>
                    )}
                    {d.isClosed && <Lock className="h-3 w-3" />}
                  </button>
                ))
              ) : (
                <span className="text-xs text-white/60">
                  {isMultiDay
                    ? `${eventInfo.totalDays}-day event • Single check-in valid for all days`
                    : 'Single-day event • One-time check-in'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="primary"
                disabled={isDayClosed}
                onClick={() => setScannerOpen(true)}
              >
                <QrCode className="h-3.5 w-3.5" />
                Scan QR
              </Button>

              <Button
                size="sm"
                variant={isDayClosed ? 'secondary' : 'danger'}
                onClick={() => setDayActionConfirm(isDayClosed ? 'reopen' : 'close')}
              >
                {isDayClosed ? (
                  <>
                    <Unlock className="h-3.5 w-3.5" />
                    {isDaily ? `Reopen Day ${selectedDay}` : 'Reopen Attendance'}
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    {isDaily ? `Close Day ${selectedDay}` : 'Close Attendance'}
                  </>
                )}
              </Button>

              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleExport('all', 'all')}
                loading={exportingKey === 'all:all'}
              >
                <Download className="h-3.5 w-3.5" />
                Export All
              </Button>

              <Button
                size="sm"
                variant="primary"
                onClick={() => handleExport('complete_report', 'all')}
                loading={exportingKey === 'complete_report:all'}
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Complete Report
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-white/15 text-xs text-white/60">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              <span>
                Not Marked: <strong className="text-white font-mono">{summary.notMarked}</strong>
              </span>
              <span>
                Attendance %:{' '}
                <strong className="text-orange-500 font-mono">{summary.attendancePercentage}%</strong>
              </span>
              {isMultiDay && (
                <>
                  <span>
                    Unique Attended:{' '}
                    <strong className="text-white font-mono">
                      {summary.uniqueStudentsAttended}
                    </strong>
                  </span>
                  <span>
                    Attended All Days:{' '}
                    <strong className="text-emerald-400 font-mono">
                      {summary.attendedAllDays}
                    </strong>
                  </span>
                  <span>
                    Missed 1+ Days:{' '}
                    <strong className="text-amber-400 font-mono">
                      {summary.missedOneOrMoreDays}
                    </strong>
                  </span>
                </>
              )}
            </div>
            {isDayClosed && (
              <span className="text-rose-300 font-medium inline-flex items-center gap-1">
                <Lock className="h-3 w-3" />
                {isDaily ? `Day ${selectedDay} is closed` : 'Attendance is closed'}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Horizontal 4-Stage Pipeline Tabs (Counts Only) */}
      <div
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
        role="tablist"
        aria-label="Attendance pipeline stages"
      >
        {STAGES.map((stage) => {
          const isActive = selectedStage === stage.key;
          const count = stageCounts[stage.key] ?? 0;
          return (
            <button
              key={stage.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setSelectedStage(stage.key)}
              className={`text-left rounded-xl border p-4 transition-all cursor-pointer ${
                isActive
                  ? `${stage.activeClass} shadow-lg`
                  : 'border-white/15 bg-black hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-white">{stage.title}</span>
                <span className={`text-2xl font-extrabold font-mono ${stage.countClass}`}>
                  {count}
                </span>
              </div>
              <p className="text-[11px] text-white/60 mt-1">{stage.subtitle}</p>
            </button>
          );
        })}
      </div>

      {/* Search, Filters & Stage CSV Export */}
      <div className="bg-black border border-white/15 rounded-xl p-3.5 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-white/60 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${activeStageMeta.title} by name, PRN, or email...`}
            className="w-full pl-9 pr-3 py-2 text-sm border border-white/20 bg-black text-white placeholder:text-white/45 rounded-lg focus:outline-none focus:border-orange-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedStage === 'registered' && (
            <select
              value={attendanceFilter}
              onChange={(e) => setAttendanceFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-white/20 rounded-lg bg-black text-white focus:outline-none focus:border-orange-500"
            >
              <option value="">All Attendance Statuses</option>
              <option value="present">Present</option>
              <option value="absent">Absent</option>
            </select>
          )}

          {data?.departmentOptions?.length > 0 && (
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-white/20 rounded-lg bg-black text-white focus:outline-none focus:border-orange-500"
            >
              <option value="">All Departments</option>
              {data.departmentOptions.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          )}

          <Button
            size="sm"
            variant="secondary"
            onClick={() => handleExport('stage', selectedStage)}
            loading={exportingKey === `stage:${selectedStage}`}
          >
            <Download className="h-3.5 w-3.5" />
            Export {activeStageMeta.title} CSV
          </Button>
        </div>
      </div>

      {/* Unified Clean Students & Attendance Table (No Registration ID column) */}
      <div className="bg-black border border-white/15 rounded-xl overflow-hidden">
        {loading ? (
          <LoadingState label="Loading students..." />
        ) : activeList.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title={`No students in ${activeStageMeta.title}`}
              description="Adjust your search or filters, or select another pipeline stage above."
              icon={Users}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-black border-b border-white/15 text-xs uppercase text-white/60">
                <tr>
                  <th className="px-5 py-3.5 font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                    >
                      Student Name
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-5 py-3.5 font-medium">PRN</th>
                  <th className="px-5 py-3.5 font-medium">Contact</th>
                  <th className="px-5 py-3.5 font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort('registeredAt')}
                      className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                    >
                      Registered
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-5 py-3.5 font-medium">Attendance</th>
                  <th className="px-5 py-3.5 font-medium text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {activeList.map((student) => {
                  const statusInfo = getStatusBadge(
                    student.attendanceStatus,
                    student.registrationStatus
                  );
                  const isBusy = busyId === student._id;
                  const isCancelled = student.registrationStatus === 'cancelled';

                  return (
                    <tr
                      key={student._id}
                      onClick={() => handleOpenDetails(student)}
                      className={`hover:bg-white/[0.03] cursor-pointer ${
                        student.isTeamMemberEntry ? 'bg-white/[0.015]' : ''
                      }`}
                    >
                      <td
                        className={`px-5 py-3.5 font-medium text-white ${
                          student.isTeamMemberEntry
                            ? 'pl-9 border-l-2 border-orange-500/60'
                            : ''
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span>{student.studentName}</span>
                          {student.teamGroupId && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono uppercase border ${
                                student.isTeamMemberEntry
                                  ? 'bg-white/5 text-white/65 border-white/15'
                                  : 'bg-orange-500/12 text-orange-400 border-orange-500/35'
                              }`}
                            >
                              {student.entryType === 'duo' ? 'Duo' : 'Team'} • #{student.memberNumber || 1}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-orange-500">
                        {student.prn || '—'}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-white/80">
                        <span className="block truncate max-w-[200px]">
                          {student.email || '—'}
                        </span>
                        <span className="block text-white/60">
                          {student.phone || '—'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-white/60 whitespace-nowrap">
                        {formatDateTime(student.registeredAt)}
                      </td>
                      <td
                        className="px-5 py-3.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex flex-col items-start gap-1">
                          {isCancelled || isDayClosed ? (
                            <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleAttendance(student)}
                              title={
                                student.attendanceStatus === 'present'
                                  ? 'Click to mark Absent'
                                  : 'Click to mark Present'
                              }
                              className="cursor-pointer disabled:opacity-50 transition-transform active:scale-95"
                            >
                              <Badge
                                variant={statusInfo.variant}
                                className="hover:ring-2 hover:ring-orange-500/50"
                              >
                                {isBusy ? 'Saving...' : statusInfo.label}
                              </Badge>
                            </button>
                          )}
                          {student.markedAt && (
                            <span className="text-[10px] text-white/60 whitespace-nowrap">
                              {formatDateTime(student.markedAt)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td
                        className="px-5 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(student)}
                          className="text-xs font-semibold text-orange-500 hover:text-orange-400 cursor-pointer"
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Registration Details Modal */}
      <RegistrationDetailModal
        isOpen={Boolean(selectedRegistration)}
        onClose={() => setSelectedRegistration(null)}
        registration={selectedRegistration}
        eventFields={eventInfo?.formFields || null}
        onUpdated={(updated) => {
          setSelectedRegistration(updated);
          loadData();
        }}
        onDeleted={() => {
          setSelectedRegistration(null);
          loadData();
        }}
      />

      {/* Attendance History Modal */}
      <AttendanceHistoryModal
        isOpen={Boolean(historyStudent)}
        onClose={() => setHistoryStudent(null)}
        eventId={id}
        student={historyStudent}
      />

      {/* Correct Attendance Modal */}
      <Modal
        isOpen={Boolean(correctionTarget)}
        onClose={() => setCorrectionTarget(null)}
        title="Correct Attendance"
        subtitle={
          correctionTarget
            ? `${correctionTarget.studentName}${isDaily ? ` • Day ${selectedDay}` : ''}`
            : ''
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveCorrection} className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            {['present', 'absent'].map((st) => (
              <label
                key={st}
                className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer text-sm font-medium ${
                  correctionStatus === st
                    ? 'border-orange-500 bg-orange-500/10 text-white'
                    : 'border-white/15 bg-black text-white/80'
                }`}
              >
                <input
                  type="radio"
                  name="correctionStatus"
                  value={st}
                  checked={correctionStatus === st}
                  onChange={() => setCorrectionStatus(st)}
                  className="accent-orange-500"
                />
                <span className="capitalize">{st}</span>
              </label>
            ))}
          </div>

          <textarea
            rows={2}
            value={correctionNote}
            onChange={(e) => setCorrectionNote(e.target.value)}
            placeholder="Optional reason (saved in attendance history)..."
            className="w-full px-3 py-2 text-sm border border-white/20 bg-black text-white placeholder:text-white/45 rounded-lg focus:outline-none focus:border-orange-500"
          />

          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setCorrectionTarget(null)}
              disabled={savingCorrection}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingCorrection}>
              Save Correction
            </Button>
          </div>
        </form>
      </Modal>

      {/* Cancel Registration Confirm */}
      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelRegistration}
        title="Cancel Student Registration"
        message={`Cancel ${cancelTarget?.studentName}'s registration? They will be moved to Cancelled and excluded from active attendance marking while preserving historical records.`}
        confirmLabel="Cancel Registration"
        loading={cancellingReg}
      />

      {/* Close / Reopen Day Confirm */}
      <ConfirmDialog
        isOpen={Boolean(dayActionConfirm)}
        onClose={() => setDayActionConfirm(null)}
        onConfirm={handleDayAction}
        title={
          dayActionConfirm === 'close'
            ? isDaily
              ? `Close Day ${selectedDay} Attendance`
              : 'Close Event Attendance'
            : isDaily
              ? `Reopen Day ${selectedDay} Attendance`
              : 'Reopen Event Attendance'
        }
        message={
          dayActionConfirm === 'close'
            ? `Unmarked registered students for ${
                isDaily ? `Day ${selectedDay}` : 'this event'
              } will be marked Absent. You can reopen it later if needed.`
            : 'Reopening allows organizers to mark and correct attendance again.'
        }
        confirmLabel={dayActionConfirm === 'close' ? 'Close Attendance' : 'Reopen Attendance'}
        loading={processingDay}
      />
      <QrAttendanceScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        eventId={id}
        eventTitle={eventInfo?.title}
        selectedDay={selectedDay}
        isDaily={isDaily}
        onMarked={() => loadAttendance(true)}
      />
    </div>
  );
}

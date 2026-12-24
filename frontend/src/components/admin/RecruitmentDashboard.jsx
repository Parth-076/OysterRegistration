import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  Lock,
  MapPin,
  MessageSquare,
  RotateCcw,
  Search,
  Unlock,
  Users,
} from 'lucide-react';
import {
  assignInterviewPanel,
  bulkRecruitmentAction,
  downloadRecruitmentCsv,
  fetchEventRecruitment,
  moveToAptitude,
  submitAptitudeResult,
  submitInterviewEvaluation,
  submitMemberFeedback,
  undoRecruitmentStage,
} from '../../services/recruitmentService';
import { markStudentAttendance } from '../../services/attendanceService';
import { updateEvent } from '../../services/eventService';
import { getErrorMessage } from '../../services/api';
import { useDebounce } from '../../hooks/useDebounce';
import { formatDateTime } from '../../utils/dateUtils';
import Badge from '../common/Badge';
import Button from '../common/Button';
import LoadingState from '../common/LoadingState';
import ErrorBanner from '../common/ErrorBanner';
import EmptyState from '../common/EmptyState';
import Modal from '../common/Modal';
import InterviewPanelsModal from './InterviewPanelsModal';
import CandidateProfileModal from './CandidateProfileModal';

const STAGES = [
  { key: 'registered', title: 'Registered', subtitle: 'All candidates & overview' },
  { key: 'aptitude', title: 'Aptitude', subtitle: 'Screening test' },
  { key: 'interview', title: 'Interview', subtitle: 'Shortlisted candidates' },
  { key: 'selected', title: 'Selected', subtitle: 'Final offers' },
  { key: 'rejected', title: 'Rejected', subtitle: 'Aptitude / Interview fallout' },
];

const STAGE_LABEL = {
  registered: 'Registered',
  aptitude: 'Aptitude',
  interview: 'Interview',
  selected: 'Selected',
  rejected: 'Rejected',
};

const STAGE_ORDER = {
  registered: 1,
  aptitude: 2,
  interview: 3,
  selected: 4,
  rejected: 5,
};

const VERDICT_META = {
  selected: { label: 'Selected', variant: 'solid' },
  rejected: { label: 'Rejected', variant: 'dashed' },
  recommended: { label: 'Recommended', variant: 'solid' },
  not_recommended: { label: 'Not Recommended', variant: 'dashed' },
  mixed: { label: 'Mixed', variant: 'outline' },
  pending: { label: 'Pending', variant: 'subtle' },
};

export default function RecruitmentDashboard({ eventId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const [selectedStage, setSelectedStage] = useState('registered');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 200);

  // Overview filters (in Registered)
  const [filterStage, setFilterStage] = useState('');
  const [filterDecision, setFilterDecision] = useState('');
  const [filterFallout, setFilterFallout] = useState('');
  const [filterDept, setFilterDept] = useState('');
  const [filterPanel, setFilterPanel] = useState('');
  const [interviewPanelFilter, setInterviewPanelFilter] = useState('');

  // Sorting
  const [sortBy, setSortBy] = useState('registeredAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [showAllInStage, setShowAllInStage] = useState(false);

  // Bulk selection
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  // Action & modal states
  const [togglingReg, setTogglingReg] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [attBusyId, setAttBusyId] = useState(null);
  const [exportingKey, setExportingKey] = useState('');
  const [panelsOpen, setPanelsOpen] = useState(false);
  const [profileCandidate, setProfileCandidate] = useState(null);

  // Member Feedback Breakdown Modal (Interview stage)
  const [feedbackCandidateId, setFeedbackCandidateId] = useState(null);
  const [mfName, setMfName] = useState('');
  const [mfRole, setMfRole] = useState('');
  const [mfScore, setMfScore] = useState('');
  const [mfVerdict, setMfVerdict] = useState('select');
  const [mfFeedback, setMfFeedback] = useState('');
  const [savingMf, setSavingMf] = useState(false);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const loadData = useCallback(
    async (silent = false) => {
      if (!eventId) return;
      if (!silent) setLoading(true);
      setError('');
      try {
        const res = await fetchEventRecruitment(eventId);
        setData(res);
      } catch (err) {
        if (!silent) {
          setError(getErrorMessage(err, 'Unable to load recruitment dashboard.'));
        } else {
          showToast(getErrorMessage(err, 'Failed to refresh recruitment data.'), 'error');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [eventId, showToast]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Clear selection when switching stage
  useEffect(() => {
    setSelectedIds([]);
  }, [selectedStage]);

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortOrder('asc');
    }
  };

  const handleToggleRegistration = async () => {
    if (!data?.event) return;
    const nextStatus = data.event.registrationStatus === 'closed' ? 'open' : 'closed';
    setTogglingReg(true);
    try {
      await updateEvent(eventId, { registrationStatus: nextStatus });
      showToast(nextStatus === 'open' ? 'Registrations opened.' : 'Registrations closed.');
      await loadData(true);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update registration status.'), 'error');
    } finally {
      setTogglingReg(false);
    }
  };

  const handleToggleAttendance = async (candidate) => {
    const nextStatus = candidate.attendanceStatus === 'present' ? 'absent' : 'present';
    const isCorrection = Boolean(candidate.isAttendanceMarked);
    setAttBusyId(candidate._id);
    try {
      const res = await markStudentAttendance(eventId, {
        registrationId: candidate._id,
        day: 1,
        status: nextStatus,
        isCorrection,
      });
      showToast(
        nextStatus === 'present'
          ? `${candidate.studentName} marked Present (kept in Registered & added to Aptitude).`
          : res.message || `Marked ${nextStatus}`
      );
      await loadData(true);
    } catch (err) {
      showToast(getErrorMessage(err, 'Could not update attendance.'), 'error');
    } finally {
      setAttBusyId(null);
    }
  };

  const handleMoveToAptitude = async (candidate) => {
    setBusyId(candidate._id);
    try {
      const res = await moveToAptitude(eventId, candidate._id);
      showToast(res.message);
      await loadData(true);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to move candidate.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDirectAptitude = async (candidate, result) => {
    setBusyId(candidate._id);
    try {
      const res = await submitAptitudeResult(eventId, candidate._id, { result });
      showToast(res.message);
      await loadData(true);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update aptitude status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleInlineAssignPanel = async (candidate, panelId) => {
    if (!panelId) return;
    setBusyId(candidate._id);
    try {
      const res = await assignInterviewPanel(eventId, candidate._id, { panelId });
      showToast(res.message);
      await loadData(true);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to assign panel.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDirectInterviewDecision = async (candidate, decision) => {
    setBusyId(candidate._id);
    try {
      const res = await submitInterviewEvaluation(eventId, candidate._id, {
        score: candidate.avgInterviewScore ?? candidate.interviewScore ?? null,
        feedback: candidate.interviewFeedback || '',
        decision,
      });
      showToast(res.message);
      await loadData(true);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to record decision.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddMemberFeedback = async (e) => {
    e.preventDefault();
    if (!feedbackCandidateId || !mfName.trim()) return;
    setSavingMf(true);
    try {
      const res = await submitMemberFeedback(eventId, feedbackCandidateId, {
        memberName: mfName.trim(),
        role: mfRole.trim(),
        score: mfScore,
        verdict: mfVerdict,
        feedback: mfFeedback.trim(),
      });
      showToast(res.message);
      setMfName('');
      setMfRole('');
      setMfScore('');
      setMfVerdict('select');
      setMfFeedback('');
      await loadData(true);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to save member feedback.'), 'error');
    } finally {
      setSavingMf(false);
    }
  };

  const handleBulkAction = async (action) => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await bulkRecruitmentAction(eventId, {
        registrationIds: selectedIds,
        action,
      });
      showToast(res.message);
      setSelectedIds([]);
      await loadData(true);
    } catch (err) {
      showToast(getErrorMessage(err, 'Bulk action failed.'), 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleUndoStage = async (candidate, stage) => {
    setBusyId(candidate._id);
    try {
      const res = await undoRecruitmentStage(eventId, candidate._id, { stage });
      showToast(res.message);
      await loadData(true);
    } catch (err) {
      showToast(getErrorMessage(err, 'Undo failed.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleExport = async (stage) => {
    setExportingKey(stage);
    try {
      const params = {
        stage: stage === 'registered' ? 'all' : stage,
        search: debouncedSearch,
      };
      if (stage === 'registered') {
        if (filterDecision) params.finalDecision = filterDecision;
        if (filterFallout) params.falloutStage = filterFallout;
        if (filterDept) params.department = filterDept;
        if (filterPanel) params.panelId = filterPanel;
      }
      const response = await downloadRecruitmentCsv(eventId, params);
      const disposition = response.headers?.['content-disposition'] || '';
      const match = /filename="?([^"]+)"?/i.exec(disposition);
      const filename = match ? match[1] : `recruitment-${stage}.csv`;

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

  const allCandidates = data?.allCandidates || [];

  const visibleCandidates = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const filtered = allCandidates.filter((c) => {
      if (selectedStage === 'aptitude') {
        const inAptitudeHistory =
          c.currentStage === 'aptitude' ||
          c.aptitudeResult === 'pass' ||
          c.aptitudeResult === 'fail' ||
          c.rejectionStage === 'aptitude';
        if (!inAptitudeHistory) return false;
        if (!showAllInStage && c.currentStage !== 'aptitude') return false;
      } else if (selectedStage === 'interview') {
        const inInterviewHistory =
          c.currentStage === 'interview' ||
          c.currentStage === 'selected' ||
          c.rejectionStage === 'interview';
        if (!inInterviewHistory) return false;
        if (interviewPanelFilter === 'unassigned' && c.panelId) return false;
        if (
          interviewPanelFilter &&
          interviewPanelFilter !== 'unassigned' &&
          String(c.panelId || '') !== String(interviewPanelFilter)
        ) {
          return false;
        }
      } else if (selectedStage !== 'registered' && c.currentStage !== selectedStage) {
        return false;
      }
      if (selectedStage === 'registered') {
        const hasOverviewFilter = Boolean(
          filterStage || filterDecision || filterFallout || filterPanel
        );
        if (!showAllInStage && !hasOverviewFilter && c.currentStage !== 'registered') {
          return false;
        }
        if (filterStage && c.currentStage !== filterStage) return false;
        if (filterDecision && c.finalDecision !== filterDecision) return false;
        if (filterFallout && c.rejectionStage !== filterFallout) return false;
        if (filterDept && (c.department || '').toLowerCase() !== filterDept.toLowerCase()) {
          return false;
        }
        if (filterPanel && String(c.panelId || '') !== String(filterPanel)) return false;
      }
      if (q) {
        return (
          (c.studentName || '').toLowerCase().includes(q) ||
          (c.prn || '').toLowerCase().includes(q) ||
          (c.registrationCode || '').toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q)
        );
      }
      return true;
    });

    const dir = sortOrder === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sortBy === 'name') {
        return dir * (a.studentName || '').localeCompare(b.studentName || '');
      }
      if (sortBy === 'prn') {
        return (
          dir *
          String(a.prn || '').localeCompare(String(b.prn || ''), undefined, { numeric: true })
        );
      }
      if (sortBy === 'panel') {
        const pa = a.panelName || '\uffff';
        const pb = b.panelName || '\uffff';
        return dir * pa.localeCompare(pb);
      }
      if (sortBy === 'stage') {
        return dir * ((STAGE_ORDER[a.currentStage] || 0) - (STAGE_ORDER[b.currentStage] || 0));
      }
      const ta = new Date(a.registeredAt || 0).getTime();
      const tb = new Date(b.registeredAt || 0).getTime();
      return dir * (ta - tb);
    });
  }, [
    allCandidates,
    selectedStage,
    debouncedSearch,
    filterStage,
    filterDecision,
    filterFallout,
    filterDept,
    filterPanel,
    interviewPanelFilter,
    sortBy,
    sortOrder,
    showAllInStage,
  ]);

  const feedbackCandidate = useMemo(
    () => allCandidates.find((c) => String(c._id) === String(feedbackCandidateId)) || null,
    [allCandidates, feedbackCandidateId]
  );

  const visibleIds = useMemo(() => visibleCandidates.map((c) => String(c._id)), [visibleCandidates]);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visibleIds);
    }
  };

  const toggleRowSelect = (id) => {
    const strId = String(id);
    setSelectedIds((prev) =>
      prev.includes(strId) ? prev.filter((item) => item !== strId) : [...prev, strId]
    );
  };

  if (loading && !data) {
    return <LoadingState label="Loading recruitment dashboard..." />;
  }

  if (error && !data) {
    return (
      <div className="space-y-4">
        <Link
          to="/admin/events"
          className="inline-flex items-center gap-1.5 text-xs text-white/60 hover:text-orange-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Events
        </Link>
        <ErrorBanner message={error} onRetry={loadData} />
      </div>
    );
  }

  const eventInfo = data?.event;
  const summary = data?.summary;
  const panels = data?.panels || [];

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border shadow-2xl text-xs font-semibold flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-black border-rose-500 text-rose-300'
              : 'bg-black border-orange-500 text-white'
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
            className="inline-flex items-center gap-1.5 text-xs font-medium text-white/60 hover:text-orange-400 mb-2"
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
            <Badge variant="dark">Recruitment Process</Badge>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-5 text-xs text-white/60">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-orange-500" />
              {formatDateTime(eventInfo?.eventDate)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-orange-500" />
              {eventInfo?.venue}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={eventInfo?.registrationStatus === 'closed' ? 'primary' : 'danger'}
            loading={togglingReg}
            onClick={handleToggleRegistration}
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-white/20 rounded-lg bg-black text-white hover:border-orange-500"
          >
            Public Page
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <Link
            to={`/admin/events/${eventInfo?._id}/edit`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-white/20 rounded-lg bg-black text-white hover:border-orange-500"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit Event &amp; Form
          </Link>
        </div>
      </div>

      {/* 6 Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Total Registered', value: summary.totalRegistered, color: 'text-white' },
            { label: 'Aptitude Appeared', value: summary.aptitudeAppeared, color: 'text-white' },
            { label: 'Aptitude Shortlisted', value: summary.aptitudeShortlisted, color: 'text-orange-400' },
            { label: 'Interviewed', value: summary.interviewed, color: 'text-orange-400' },
            { label: 'Selected', value: summary.selected, color: 'text-emerald-400' },
            { label: 'Rejected', value: summary.rejected, color: 'text-rose-400' },
          ].map((c) => (
            <div key={c.label} className="bg-black border border-white/15 rounded-xl p-4">
              <span className="text-[11px] uppercase tracking-wider text-white/60 block">
                {c.label}
              </span>
              <p className={`text-2xl font-bold font-mono mt-1.5 ${c.color}`}>{c.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Horizontal 5-Stage Pipeline (Stage Names + Counts Only) */}
      <div
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3"
        role="tablist"
        aria-label="Recruitment pipeline stages"
      >
        {STAGES.map((st) => {
          const isActive = selectedStage === st.key;
          let remainingCount = summary?.stageCounts?.[st.key] ?? 0;
          let allCount = remainingCount;
          if (st.key === 'registered') {
            remainingCount = allCandidates.filter((c) => c.currentStage === 'registered').length;
            allCount = allCandidates.length;
          } else if (st.key === 'aptitude') {
            remainingCount = allCandidates.filter((c) => c.currentStage === 'aptitude').length;
            allCount = allCandidates.filter(
              (c) =>
                c.currentStage === 'aptitude' ||
                c.aptitudeResult === 'pass' ||
                c.aptitudeResult === 'fail' ||
                c.rejectionStage === 'aptitude'
            ).length;
          } else if (st.key === 'interview') {
            remainingCount = allCandidates.filter((c) => c.currentStage === 'interview').length;
            allCount = allCandidates.filter(
              (c) =>
                c.currentStage === 'interview' ||
                c.currentStage === 'selected' ||
                c.rejectionStage === 'interview'
            ).length;
          } else {
            remainingCount = allCandidates.filter((c) => c.currentStage === st.key).length;
            allCount = remainingCount;
          }
          return (
            <button
              key={st.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setSelectedStage(st.key)}
              className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                isActive
                  ? 'border-orange-500 bg-orange-500/10'
                  : 'border-white/15 bg-black hover:border-white/35'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-white">{st.title}</span>
                <span className="text-xl font-extrabold font-mono text-orange-500">
                  {remainingCount}
                  <span className="text-xs font-normal text-white/50"> / {allCount}</span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 mt-1">
                <p className="text-[11px] text-white/55">{st.subtitle}</p>
                <span className="text-[10px] font-mono text-white/60 shrink-0">
                  Rem {remainingCount} • All {allCount}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Search, Integrated Overview Filters (in Registered), Sort & CSV Export */}
      <div className="bg-black border border-white/15 rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search in ${STAGE_LABEL[selectedStage]} by name, PRN, ID, or email...`}
              className="w-full pl-9 pr-3 py-2 text-sm border border-white/20 bg-black text-white placeholder:text-white/35 rounded-lg focus:outline-none focus:border-orange-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(selectedStage === 'registered' || selectedStage === 'aptitude') && (
              <button
                type="button"
                onClick={() => setShowAllInStage((prev) => !prev)}
                className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  showAllInStage
                    ? 'border-orange-500 bg-orange-500/15 text-orange-400'
                    : 'border-white/20 bg-black text-white/80 hover:border-orange-500 hover:text-white'
                }`}
              >
                {showAllInStage ? 'Showing All' : 'Show All Candidates'}
              </button>
            )}

            {selectedStage === 'interview' && (
              <select
                value={interviewPanelFilter}
                onChange={(e) => setInterviewPanelFilter(e.target.value)}
                aria-label="Filter by interview panel"
                className="px-3 py-2 text-xs border border-white/20 rounded-lg bg-black text-white focus:outline-none focus:border-orange-500"
              >
                <option value="">All Panels</option>
                <option value="unassigned">Unassigned</option>
                {panels.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}

            <select
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [field, dir] = e.target.value.split(':');
                setSortBy(field);
                setSortOrder(dir);
              }}
              className="px-3 py-2 text-xs border border-white/20 rounded-lg bg-black text-white focus:outline-none focus:border-orange-500"
            >
              <option value="registeredAt:desc">Newest Registered</option>
              <option value="registeredAt:asc">Oldest Registered</option>
              <option value="name:asc">Name (A → Z)</option>
              <option value="name:desc">Name (Z → A)</option>
              <option value="prn:asc">PRN (Low → High)</option>
              <option value="prn:desc">PRN (High → Low)</option>
              <option value="stage:asc">Stage Order</option>
            </select>

            <Button
              size="sm"
              variant="primary"
              onClick={() => handleExport(selectedStage)}
              loading={exportingKey === selectedStage}
            >
              <Download className="h-3.5 w-3.5" />
              Export {STAGE_LABEL[selectedStage]} CSV
            </Button>
          </div>
        </div>

        {selectedStage === 'registered' && (
          <div className="flex flex-wrap items-center gap-2.5 pt-2.5 border-t border-white/15">
            <select
              value={filterStage}
              onChange={(e) => setFilterStage(e.target.value)}
              className="px-3 py-1.5 text-xs border border-white/20 rounded-lg bg-black text-white focus:outline-none focus:border-orange-500"
            >
              <option value="">All Stages</option>
              {STAGES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.title}
                </option>
              ))}
            </select>

            <select
              value={filterDecision}
              onChange={(e) => setFilterDecision(e.target.value)}
              className="px-3 py-1.5 text-xs border border-white/20 rounded-lg bg-black text-white focus:outline-none focus:border-orange-500"
            >
              <option value="">All Final Statuses</option>
              <option value="in_progress">In Progress</option>
              <option value="selected">Selected</option>
              <option value="rejected">Rejected</option>
            </select>

            <select
              value={filterFallout}
              onChange={(e) => setFilterFallout(e.target.value)}
              className="px-3 py-1.5 text-xs border border-white/20 rounded-lg bg-black text-white focus:outline-none focus:border-orange-500"
            >
              <option value="">All Fallout Stages</option>
              <option value="aptitude">Fallout: Aptitude</option>
              <option value="interview">Fallout: Interview</option>
            </select>

            {data?.departmentOptions?.length > 0 && (
              <select
                value={filterDept}
                onChange={(e) => setFilterDept(e.target.value)}
                className="px-3 py-1.5 text-xs border border-white/20 rounded-lg bg-black text-white focus:outline-none focus:border-orange-500"
              >
                <option value="">All Departments</option>
                {data.departmentOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            )}

            {panels.length > 0 && (
              <select
                value={filterPanel}
                onChange={(e) => setFilterPanel(e.target.value)}
                className="px-3 py-1.5 text-xs border border-white/20 rounded-lg bg-black text-white focus:outline-none focus:border-orange-500"
              >
                <option value="">All Panels</option>
                {panels.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {/* Mass Selection Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="bg-black border border-orange-500 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <span className="px-2 py-0.5 rounded bg-orange-500 text-black font-mono">
              {selectedIds.length}
            </span>
            <span>candidate(s) selected</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedStage === 'registered' && (
              <Button
                size="sm"
                variant="secondary"
                loading={bulkBusy}
                onClick={() => handleBulkAction('move_to_aptitude')}
              >
                Move to Aptitude
              </Button>
            )}
            {selectedStage === 'aptitude' && (
              <Button
                size="sm"
                variant="primary"
                loading={bulkBusy}
                onClick={() => handleBulkAction('aptitude_pass')}
              >
                Shortlist to Interview
              </Button>
            )}
            <Button
              size="sm"
              variant="primary"
              loading={bulkBusy}
              onClick={() => handleBulkAction('interview_selected')}
            >
              Promote to Selected
            </Button>
            <Button
              size="sm"
              variant="danger"
              loading={bulkBusy}
              onClick={() =>
                handleBulkAction(
                  selectedStage === 'aptitude' ? 'aptitude_fail' : 'interview_rejected'
                )
              }
            >
              Reject
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={bulkBusy}
              onClick={() => setSelectedIds([])}
            >
              Clear
            </Button>
          </div>
        </div>
      )}

      {/* Unified Stage Table */}
      <div className="bg-black border border-white/15 rounded-xl overflow-hidden">
        {visibleCandidates.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title={`No candidates in ${STAGE_LABEL[selectedStage]}`}
              description="Adjust your search/filters or select another stage above."
              icon={Users}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full table-fixed text-left text-sm">
              <thead className="bg-white/[0.04] border-b border-white/15 text-xs uppercase text-white/60">
                <tr>
                  <th className="pl-4 pr-2 py-3.5 w-10">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                      aria-label="Select all visible candidates"
                      className="accent-orange-500 h-4 w-4 cursor-pointer"
                    />
                  </th>
                  <th className="px-4 py-3.5 w-[240px] font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                    >
                      Candidate
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3.5 w-[130px] font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort('prn')}
                      className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                    >
                      PRN
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>

                  {selectedStage === 'registered' && (
                    <th className="px-4 py-3.5 w-[120px] font-medium">Attendance</th>
                  )}

                  {selectedStage === 'registered' && (
                    <>
                      <th className="px-4 py-3.5 font-medium">Aptitude</th>
                      <th className="px-4 py-3.5 font-medium">Panel</th>
                      <th className="px-4 py-3.5 font-medium">Final Status</th>
                      <th className="px-4 py-3.5 font-medium">Fallout Stage</th>
                    </>
                  )}

                  {selectedStage === 'interview' && (
                    <>
                      <th className="px-4 py-3.5 font-medium">
                        <button
                          type="button"
                          onClick={() => handleSort('panel')}
                          className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                        >
                          Assigned Panel
                          <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="px-4 py-3.5 font-medium">Overall Verdict</th>
                      <th className="px-4 py-3.5 font-medium">Avg Score</th>
                      <th className="px-4 py-3.5 font-medium">Member Feedback</th>
                    </>
                  )}

                  {(selectedStage === 'selected' || selectedStage === 'rejected') && (
                    <th className="px-4 py-3.5 font-medium">Stage Info</th>
                  )}

                  <th className="px-4 py-3.5 font-medium text-right">
                    {selectedStage === 'interview' ? 'Decision' : 'Actions'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {visibleCandidates.map((c) => {
                  const isBusy = busyId === c._id;
                  const isAttBusy = attBusyId === c._id;
                  const isPresent = c.attendanceStatus === 'present';
                  const isChecked = selectedIds.includes(String(c._id));
                  const verdictInfo = VERDICT_META[c.overallVerdict] || VERDICT_META.pending;

                  return (
                    <tr
                      key={c._id}
                      className={`hover:bg-white/[0.04] ${isChecked ? 'bg-orange-500/[0.05]' : ''}`}
                    >
                      <td className="pl-4 pr-2 py-3.5">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleRowSelect(c._id)}
                          aria-label={`Select ${c.studentName}`}
                          className="accent-orange-500 h-4 w-4 cursor-pointer"
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => setProfileCandidate(c)}
                          className="text-left group cursor-pointer"
                        >
                          <span className="block font-semibold text-white group-hover:text-orange-400">
                            {c.studentName}
                          </span>
                          <span className="block text-[11px] text-white/55">
                            {c.email || c.phone || '—'}
                          </span>
                        </button>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-orange-400">
                        {c.prn || '—'}
                      </td>

                      {selectedStage === 'registered' && (
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            disabled={isAttBusy}
                            onClick={() => handleToggleAttendance(c)}
                            title={isPresent ? 'Click to mark Absent' : 'Click to mark Present'}
                            className="cursor-pointer disabled:opacity-50 active:scale-95 transition-transform"
                          >
                            <Badge
                              variant={isPresent ? 'solid' : 'dashed'}
                              className="hover:ring-2 hover:ring-orange-500/50"
                            >
                              {isAttBusy ? 'Saving...' : isPresent ? 'Present' : 'Absent'}
                            </Badge>
                          </button>
                        </td>
                      )}

                      {selectedStage === 'registered' && (
                        <>
                          <td className="px-4 py-3.5 text-xs text-white/80 uppercase">
                            {c.aptitudeResult}
                            {c.aptitudeScore !== null ? ` (${c.aptitudeScore})` : ''}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-white/75">
                            {c.panelName || '—'}
                          </td>
                          <td className="px-4 py-3.5">
                            <Badge
                              variant={
                                c.finalDecision === 'selected'
                                  ? 'solid'
                                  : c.finalDecision === 'rejected'
                                    ? 'dashed'
                                    : 'subtle'
                              }
                            >
                              {c.finalDecision === 'in_progress'
                                ? 'In Progress'
                                : c.finalDecision === 'selected'
                                  ? 'Selected'
                                  : 'Rejected'}
                            </Badge>
                          </td>
                          <td className="px-4 py-3.5 text-xs font-semibold text-rose-400">
                            {c.rejectionStage ? STAGE_LABEL[c.rejectionStage] : '—'}
                          </td>
                        </>
                      )}

                      {selectedStage === 'interview' && (
                        <>
                          <td className="px-4 py-3.5">
                            <select
                              value={c.panelId || ''}
                              disabled={isBusy}
                              onChange={(e) => handleInlineAssignPanel(c, e.target.value)}
                              className="px-2.5 py-1.5 text-xs border border-white/20 rounded-lg bg-black text-white focus:outline-none focus:border-orange-500 max-w-[190px]"
                            >
                              <option value="">Assign Panel...</option>
                              {panels.map((p) => (
                                <option key={p._id} value={p._id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3.5">
                            <Badge variant={verdictInfo.variant}>{verdictInfo.label}</Badge>
                          </td>
                          <td className="px-4 py-3.5 font-mono text-xs text-white">
                            {c.avgInterviewScore !== null && c.avgInterviewScore !== undefined
                              ? c.avgInterviewScore
                              : '—'}
                          </td>
                          <td className="px-4 py-3.5">
                            <button
                              type="button"
                              onClick={() => setFeedbackCandidateId(c._id)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-white/20 rounded-lg bg-black text-white hover:border-orange-500 hover:text-orange-400 cursor-pointer"
                            >
                              <MessageSquare className="h-3.5 w-3.5 text-orange-500" />
                              Read &amp; Breakdown ({c.memberFeedbacks?.length || 0})
                            </button>
                          </td>
                        </>
                      )}

                      {selectedStage === 'selected' && (
                        <td className="px-4 py-3.5 text-xs text-white/75">
                          <Badge variant="solid">Selected</Badge>
                          <span className="block text-white/60 mt-1">
                            Avg Score: {c.avgInterviewScore ?? c.interviewScore ?? '—'}
                          </span>
                        </td>
                      )}

                      {selectedStage === 'rejected' && (
                        <td className="px-4 py-3.5 text-xs">
                          <Badge variant="dashed">
                            Fallout: {STAGE_LABEL[c.rejectionStage] || '—'}
                          </Badge>
                        </td>
                      )}

                      <td className="px-4 py-3.5 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {selectedStage === 'registered' && c.currentStage === 'registered' && (
                            <Button
                              size="sm"
                              variant="primary"
                              loading={isBusy}
                              onClick={() => handleMoveToAptitude(c)}
                            >
                              Move to Aptitude
                            </Button>
                          )}

                          {selectedStage === 'aptitude' &&
                            (c.currentStage === 'aptitude' ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="primary"
                                  loading={isBusy}
                                  onClick={() => handleDirectAptitude(c, 'pass')}
                                >
                                  Shortlist
                                </Button>
                                <Button
                                  size="sm"
                                  variant="danger"
                                  disabled={isBusy}
                                  onClick={() => handleDirectAptitude(c, 'fail')}
                                >
                                  Reject
                                </Button>
                              </>
                            ) : (
                              <>
                                <Badge variant={c.aptitudeResult === 'pass' ? 'solid' : 'dashed'}>
                                  {c.aptitudeResult === 'pass' ? 'Shortlisted' : 'Rejected'}
                                </Badge>
                                {(c.currentStage === 'interview' ||
                                  (c.currentStage === 'rejected' &&
                                    c.rejectionStage === 'aptitude')) && (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    loading={isBusy}
                                    onClick={() => handleUndoStage(c, 'aptitude')}
                                    title="Undo and move back to Aptitude"
                                  >
                                    <RotateCcw className="h-3 w-3" />
                                    Undo
                                  </Button>
                                )}
                              </>
                            ))}

                          {selectedStage === 'interview' &&
                            (c.currentStage === 'interview' ? (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleDirectInterviewDecision(c, 'selected')}
                                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 disabled:opacity-50 cursor-pointer transition-colors"
                                >
                                  Select Final
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleDirectInterviewDecision(c, 'rejected')}
                                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-rose-500/40 bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 disabled:opacity-50 cursor-pointer transition-colors"
                                >
                                  Reject
                                </button>
                              </>
                            ) : (
                              <>
                                <span
                                  className={`px-3 py-1 text-xs font-semibold rounded-full border ${
                                    c.currentStage === 'selected'
                                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                                      : 'border-rose-500/40 bg-rose-500/15 text-rose-400'
                                  }`}
                                >
                                  {c.currentStage === 'selected' ? 'Selected' : 'Rejected'}
                                </span>
                                {(c.currentStage === 'selected' ||
                                  (c.currentStage === 'rejected' &&
                                    c.rejectionStage === 'interview')) && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleUndoStage(c, 'interview')}
                                    title="Undo and move back to Interview"
                                    className="px-2.5 py-1 text-xs font-medium rounded-lg border border-white/20 bg-white/[0.04] text-white/75 hover:text-white hover:border-white/40 disabled:opacity-50 cursor-pointer transition-colors"
                                  >
                                    Undo
                                  </button>
                                )}
                              </>
                            ))}

                          {selectedStage !== 'interview' && (
                            <button
                              type="button"
                              onClick={() => setProfileCandidate(c)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-orange-400 hover:text-orange-300 border border-white/20 rounded-lg cursor-pointer"
                            >
                              Profile
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modals */}
      <InterviewPanelsModal
        isOpen={panelsOpen}
        onClose={() => setPanelsOpen(false)}
        eventId={eventId}
        panels={panels}
        onChanged={() => loadData(true)}
      />

      <CandidateProfileModal
        isOpen={Boolean(profileCandidate)}
        onClose={() => setProfileCandidate(null)}
        candidate={profileCandidate}
      />

      {/* Member Feedback Read & Breakdown Modal */}
      <Modal
        isOpen={Boolean(feedbackCandidate)}
        onClose={() => setFeedbackCandidateId(null)}
        title={
          feedbackCandidate
            ? `Member Feedback — ${feedbackCandidate.studentName}`
            : 'Member Feedback'
        }
        subtitle={
          feedbackCandidate
            ? `Panel: ${feedbackCandidate.panelName || 'Unassigned'} • Avg Score: ${
                feedbackCandidate.avgInterviewScore ?? '—'
              }`
            : ''
        }
        maxWidth="max-w-2xl"
      >
        {feedbackCandidate && (
          <div className="space-y-6">
            {/* Existing Feedback Breakdown */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-mono uppercase tracking-wider text-white/60">
                Panel Member Breakdown ({feedbackCandidate.memberFeedbacks?.length || 0})
              </h3>
              {!feedbackCandidate.memberFeedbacks?.length ? (
                <p className="text-xs text-white/50 border border-dashed border-white/15 rounded-xl p-4 text-center">
                  No panel member feedback recorded yet. Add one below.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {feedbackCandidate.memberFeedbacks.map((mf, idx) => (
                    <div
                      key={mf._id || idx}
                      className="border border-white/15 rounded-xl p-3.5 bg-black space-y-1.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-white">{mf.memberName}</span>
                          {mf.role && <span className="text-white/55 ml-1.5">({mf.role})</span>}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-orange-400 font-semibold">
                            Score: {mf.score !== null && mf.score !== undefined ? mf.score : '—'}
                          </span>
                          <Badge
                            variant={
                              mf.verdict === 'select'
                                ? 'solid'
                                : mf.verdict === 'reject'
                                  ? 'dashed'
                                  : 'outline'
                            }
                          >
                            {mf.verdict}
                          </Badge>
                        </div>
                      </div>
                      {mf.criteriaScores?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {mf.criteriaScores.map((cs, cIdx) => (
                            <span
                              key={cIdx}
                              className="px-2 py-0.5 rounded bg-white/[0.06] border border-white/15 text-[11px] text-white/80 font-mono"
                            >
                              {cs.label}: {cs.score}/{cs.maxScore}
                            </span>
                          ))}
                        </div>
                      )}
                      {mf.feedback && <p className="text-white/80 leading-relaxed">{mf.feedback}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add Member Feedback Form */}
            <form
              onSubmit={handleAddMemberFeedback}
              className="border border-white/15 rounded-xl p-4 space-y-3 bg-black"
            >
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
                Add Panel Member Feedback
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={mfName}
                  onChange={(e) => setMfName(e.target.value)}
                  placeholder="Member Name *"
                  required
                  className="px-3 py-2 text-xs border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
                />
                <input
                  type="text"
                  value={mfRole}
                  onChange={(e) => setMfRole(e.target.value)}
                  placeholder="Role (optional)"
                  className="px-3 py-2 text-xs border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
                />
                <input
                  type="number"
                  value={mfScore}
                  onChange={(e) => setMfScore(e.target.value)}
                  placeholder="Score (e.g. 85)"
                  className="px-3 py-2 text-xs border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { key: 'select', label: 'Select' },
                  { key: 'neutral', label: 'Neutral' },
                  { key: 'reject', label: 'Reject' },
                ].map((opt) => (
                  <label
                    key={opt.key}
                    className={`flex items-center justify-center gap-2 p-2 rounded-lg border cursor-pointer text-xs font-medium ${
                      mfVerdict === opt.key
                        ? 'border-orange-500 bg-orange-500/10 text-white'
                        : 'border-white/15 bg-black text-white/70'
                    }`}
                  >
                    <input
                      type="radio"
                      name="mfVerdict"
                      value={opt.key}
                      checked={mfVerdict === opt.key}
                      onChange={() => setMfVerdict(opt.key)}
                      className="accent-orange-500"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>

              <textarea
                rows={2}
                value={mfFeedback}
                onChange={(e) => setMfFeedback(e.target.value)}
                placeholder="Detailed feedback..."
                className="w-full px-3 py-2 text-xs border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
              />

              <div className="flex justify-end">
                <Button type="submit" size="sm" loading={savingMf}>
                  Save Member Feedback
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}

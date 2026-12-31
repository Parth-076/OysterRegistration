import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Lock,
  UserCheck,
  LogOut,
  Search,
  MessageSquare,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Award,
  Eye,
} from 'lucide-react';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import CandidateProfileModal from '../../components/admin/CandidateProfileModal';
import LoadingState from '../../components/common/LoadingState';
import ErrorBanner from '../../components/common/ErrorBanner';
import EmptyState from '../../components/common/EmptyState';
import {
  fetchPanelPortalCandidates,
  fetchPanelPortalInfo,
  loginPanelPortal,
  switchPanelPortalProfile,
  submitPanelPortalFeedback,
} from '../../services/recruitmentService';
import { getErrorMessage } from '../../services/api';

const VERDICT_META = {
  selected: { label: 'Selected', variant: 'solid' },
  rejected: { label: 'Rejected', variant: 'dashed' },
  recommended: { label: 'Recommended', variant: 'solid' },
  not_recommended: { label: 'Not Recommended', variant: 'dashed' },
  mixed: { label: 'Mixed', variant: 'subtle' },
  pending: { label: 'Pending', variant: 'outline' },
};

export default function PanelPortalPage() {
  const { slug } = useParams();

  const tokenKey = `panel_token_${slug}`;
  const memberKey = `panel_member_${slug}`;

  const [panelInfo, setPanelInfo] = useState(null);
  const [eventInfo, setEventInfo] = useState(null);
  const [loadingInfo, setLoadingInfo] = useState(true);
  const [notFoundError, setNotFoundError] = useState('');

  const [token, setToken] = useState(() => sessionStorage.getItem(tokenKey) || '');
  const [memberName, setMemberName] = useState(() => sessionStorage.getItem(memberKey) || '');

  // Login form state
  const [loginName, setLoginName] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Workspace state
  const [candidates, setCandidates] = useState([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState(null);

  // Evaluation modal state
  const [activeCandidateId, setActiveCandidateId] = useState(null);
  const [profileCandidate, setProfileCandidate] = useState(null);
  const [score, setScore] = useState('');
  const [criteriaInputs, setCriteriaInputs] = useState([]);
  const [verdict, setVerdict] = useState('select');
  const [feedback, setFeedback] = useState('');
  const [savingEval, setSavingEval] = useState(false);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadInfo = useCallback(async () => {
    setLoadingInfo(true);
    setNotFoundError('');
    try {
      const res = await fetchPanelPortalInfo(slug);
      setPanelInfo(res.panel);
      setEventInfo(res.event);
      if (res.panel?.interviewers?.length > 0 && !loginName) {
        setLoginName(res.panel.interviewers[0].name);
      }
    } catch (err) {
      setNotFoundError(getErrorMessage(err, 'Interview panel not found.'));
    } finally {
      setLoadingInfo(false);
    }
  }, [slug]);

  const loadCandidates = useCallback(
    async (activeToken) => {
      if (!activeToken) return;
      setLoadingCandidates(true);
      setWorkspaceError('');
      try {
        const res = await fetchPanelPortalCandidates(slug, activeToken);
        setPanelInfo((prev) => ({ ...(prev || {}), ...res.panel }));
        setEventInfo(res.event);
        setCandidates(res.candidates || []);
      } catch (err) {
        const msg = getErrorMessage(err, 'Failed to load assigned candidates.');
        if (err?.response?.status === 401 || err?.response?.status === 403) {
          sessionStorage.removeItem(tokenKey);
          sessionStorage.removeItem(memberKey);
          setToken('');
          setMemberName('');
          setLoginError(msg);
        } else {
          setWorkspaceError(msg);
        }
      } finally {
        setLoadingCandidates(false);
      }
    },
    [slug, tokenKey, memberKey]
  );

  useEffect(() => {
    setToken(sessionStorage.getItem(tokenKey) || '');
    setMemberName(sessionStorage.getItem(memberKey) || '');
    loadInfo();
  }, [slug, tokenKey, memberKey, loadInfo]);

  useEffect(() => {
    if (token) {
      loadCandidates(token);
    }
  }, [token, loadCandidates]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!loginName.trim()) {
      setLoginError('Please select or enter your name.');
      return;
    }
    setLoggingIn(true);
    setLoginError('');
    try {
      const res = await loginPanelPortal(slug, {
        memberName: loginName.trim(),
        password: loginPassword,
      });
      sessionStorage.setItem(tokenKey, res.token);
      sessionStorage.setItem(memberKey, res.memberName);
      setToken(res.token);
      setMemberName(res.memberName);
      setLoginPassword('');
    } catch (err) {
      setLoginError(getErrorMessage(err, 'Failed to sign in to panel.'));
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem(tokenKey);
    sessionStorage.removeItem(memberKey);
    setToken('');
    setMemberName('');
    setCandidates([]);
    loadInfo();
  };

  const handleSwitchProfile = async (nextMemberName) => {
    if (!nextMemberName || nextMemberName === memberName) return;
    try {
      const res = await switchPanelPortalProfile(slug, { memberName: nextMemberName }, token);
      sessionStorage.setItem(tokenKey, res.token);
      sessionStorage.setItem(memberKey, res.memberName);
      setToken(res.token);
      setMemberName(res.memberName);
      showToast(`Switched profile to ${res.memberName}.`);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to switch profile.'), 'error');
    }
  };

  const openEvaluationModal = (candidate) => {
    setActiveCandidateId(candidate._id);
    const mine = (candidate.memberFeedbacks || []).find(
      (m) => m.memberName.toLowerCase() === memberName.toLowerCase()
    );
    const panelCriteria = panelInfo?.evaluationCriteria || [];
    if (panelCriteria.length > 0) {
      setCriteriaInputs(
        panelCriteria.map((c) => {
          const existing = (mine?.criteriaScores || []).find(
            (cs) => cs.label.toLowerCase() === c.label.toLowerCase()
          );
          return {
            label: c.label,
            maxScore: c.maxScore ?? 10,
            score:
              existing && existing.score !== null && existing.score !== undefined
                ? String(existing.score)
                : '',
          };
        })
      );
    } else {
      setCriteriaInputs([]);
    }

    if (mine) {
      setScore(mine.score !== null && mine.score !== undefined ? String(mine.score) : '');
      setVerdict(mine.verdict || 'select');
      setFeedback(mine.feedback || '');
    } else {
      setScore('');
      setVerdict('select');
      setFeedback('');
    }
  };

  const handleSaveEvaluation = async (e) => {
    e.preventDefault();
    if (!activeCandidateId) return;
    setSavingEval(true);
    try {
      const cleanCriteria = criteriaInputs
        .filter((c) => c.score !== '' && Number.isFinite(Number(c.score)))
        .map((c) => ({
          label: c.label,
          maxScore: Number(c.maxScore) || 10,
          score: Number(c.score),
        }));

      const finalScore =
        cleanCriteria.length > 0
          ? cleanCriteria.reduce((acc, c) => acc + c.score, 0)
          : score === ''
            ? null
            : Number(score);

      await submitPanelPortalFeedback(
        slug,
        activeCandidateId,
        {
          score: finalScore,
          criteriaScores: cleanCriteria,
          verdict,
          feedback,
        },
        token
      );
      showToast('Marks & feedback saved under your profile.');
      setActiveCandidateId(null);
      await loadCandidates(token);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to save evaluation.'), 'error');
    } finally {
      setSavingEval(false);
    }
  };

  const activeCandidate = useMemo(
    () => candidates.find((c) => String(c._id) === String(activeCandidateId)) || null,
    [candidates, activeCandidateId]
  );

  const filteredCandidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return candidates;
    return candidates.filter(
      (c) =>
        (c.studentName || '').toLowerCase().includes(q) ||
        (c.prn || '').toLowerCase().includes(q) ||
        (c.registrationCode || '').toLowerCase().includes(q) ||
        (c.department || '').toLowerCase().includes(q)
    );
  }, [candidates, search]);

  if (loadingInfo) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-6">
        <LoadingState label="Loading interview panel..." />
      </div>
    );
  }

  if (notFoundError) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full border border-white/15 rounded-2xl p-8 bg-black text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-orange-500/10 border border-orange-500/30 flex items-center justify-center mx-auto">
            <AlertTriangle className="h-6 w-6 text-orange-500" />
          </div>
          <h1 className="text-xl font-bold text-white">Panel Not Found</h1>
          <p className="text-sm text-white/65">{notFoundError}</p>
          <Link
            to="/"
            className="inline-flex items-center justify-center px-4 py-2 text-xs font-semibold rounded-lg bg-orange-500 text-black hover:bg-orange-400"
          >
            Go to Home
          </Link>
        </div>
      </div>
    );
  }

  if (!token) {
    const members = panelInfo?.interviewers || [];
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full border border-white/15 rounded-2xl p-7 bg-black space-y-6 shadow-2xl">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-1 rounded-md bg-orange-500/15 border border-orange-500/40 text-orange-400 font-mono text-xs">
                /{panelInfo?.slug}
              </span>
              {panelInfo?.requiresPassword && (
                <span className="inline-flex items-center gap-1 text-[11px] text-white/55">
                  <Lock className="h-3 w-3 text-orange-500" />
                  Protected
                </span>
              )}
            </div>
            <h1 className="text-2xl font-bold text-white pt-2">{panelInfo?.name}</h1>
            {eventInfo?.title && (
              <p className="text-xs text-white/60">{eventInfo.title}</p>
            )}
          </div>

          {loginError && <ErrorBanner message={loginError} />}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <label className="block text-xs font-medium text-white/80">
                Select Your Name *
              </label>
              {members.length > 0 ? (
                <select
                  value={loginName}
                  onChange={(e) => setLoginName(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm border border-white/20 bg-black text-white rounded-xl focus:outline-none focus:border-orange-500"
                >
                  <option value="">-- Select your name --</option>
                  {members.map((m) => (
                    <option key={m.name} value={m.name}>
                      {m.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={loginName}
                  onChange={(e) => setLoginName(e.target.value)}
                  placeholder="Your full name (used for marking)"
                  required
                  className="w-full px-3.5 py-2.5 text-sm border border-white/20 bg-black text-white placeholder:text-white/35 rounded-xl focus:outline-none focus:border-orange-500"
                />
              )}
            </div>

            {panelInfo?.requiresPassword && (
              <div>
                <label className="block text-xs font-medium text-white/80 mb-1.5">
                  Panel Password *
                </label>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter panel password"
                  required
                  className="w-full px-3.5 py-2.5 text-sm border border-white/20 bg-black text-white placeholder:text-white/35 rounded-xl focus:outline-none focus:border-orange-500"
                />
              </div>
            )}

            <Button type="submit" className="w-full" loading={loggingIn}>
              <UserCheck className="h-4 w-4" />
              Enter {panelInfo?.name}
            </Button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">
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

      {/* Top Bar */}
      <header className="border-b border-white/15 bg-black sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-0.5 rounded bg-orange-500 text-black font-mono text-xs font-bold">
                /{panelInfo?.slug}
              </span>
              <h1 className="text-lg sm:text-xl font-bold text-white">{panelInfo?.name}</h1>
            </div>
            {eventInfo?.title && (
              <p className="text-xs text-white/55 mt-0.5">{eventInfo.title}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-orange-500/40 bg-orange-500/10 text-xs">
              <UserCheck className="h-3.5 w-3.5 text-orange-500" />
              <span className="text-white/70">Profile:</span>
              <span className="font-bold text-white">{memberName}</span>
            </div>
            <Button
              size="sm"
              variant="secondary"
              loading={loadingCandidates}
              onClick={() => loadCandidates(token)}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            <Button size="sm" variant="ghost" onClick={handleLogout}>
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {workspaceError && <ErrorBanner message={workspaceError} />}

        {/* Search & Count */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-black border border-white/15 rounded-xl p-4">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search assigned candidates by name, PRN, or department..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-white/20 bg-black text-white placeholder:text-white/35 rounded-lg focus:outline-none focus:border-orange-500"
            />
          </div>
          <div className="text-xs text-white/70 font-mono">
            Assigned Candidates:{' '}
            <span className="text-orange-400 font-bold">{filteredCandidates.length}</span>
          </div>
        </div>

        {/* Candidates Table */}
        <div className="bg-black border border-white/15 rounded-xl overflow-hidden">
          {filteredCandidates.length === 0 ? (
            <div className="p-8">
              <EmptyState
                title="No candidates assigned to this panel yet"
                description="Once the organizer assigns candidates to this panel, they will appear here for evaluation."
                icon={Award}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/[0.04] border-b border-white/15 text-xs uppercase text-white/60">
                  <tr>
                    <th className="px-4 py-3.5 font-medium">Candidate</th>
                    <th className="px-4 py-3.5 font-medium">PRN</th>
                    <th className="px-4 py-3.5 font-medium">Department</th>
                    <th className="px-4 py-3.5 font-medium">Your Marks</th>
                    <th className="px-4 py-3.5 font-medium">Avg Score</th>
                    <th className="px-4 py-3.5 font-medium">Overall Verdict</th>
                    <th className="px-4 py-3.5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredCandidates.map((c) => {
                    const myEval = (c.memberFeedbacks || []).find(
                      (m) => m.memberName.toLowerCase() === memberName.toLowerCase()
                    );
                    const verdictInfo = VERDICT_META[c.overallVerdict] || VERDICT_META.pending;

                    return (
                      <tr key={c._id} className="hover:bg-white/[0.04]">
                        <td className="px-4 py-3.5">
                          <span className="block font-semibold text-white">{c.studentName}</span>
                          <span className="block text-[11px] text-white/55">
                            {c.email || c.phone || '—'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-orange-400">
                          {c.prn || '—'}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-white/75">
                          {c.department || '—'}
                          {c.academicYear ? ` • ${c.academicYear}` : ''}
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          {myEval ? (
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-white">
                                {myEval.score !== null && myEval.score !== undefined
                                  ? myEval.score
                                  : '—'}
                              </span>
                              <Badge
                                variant={
                                  myEval.verdict === 'select'
                                    ? 'solid'
                                    : myEval.verdict === 'reject'
                                      ? 'dashed'
                                      : 'outline'
                                }
                              >
                                {myEval.verdict}
                              </Badge>
                            </div>
                          ) : (
                            <span className="text-white/40">Not marked</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-white">
                          {c.avgInterviewScore !== null && c.avgInterviewScore !== undefined
                            ? c.avgInterviewScore
                            : '—'}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={verdictInfo.variant}>{verdictInfo.label}</Badge>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => setProfileCandidate(c)}
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View Profile
                            </Button>
                            <Button
                              size="sm"
                              variant={myEval ? 'secondary' : 'primary'}
                              onClick={() => openEvaluationModal(c)}
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                              {myEval ? 'Edit Marks' : 'Assign Marks'}
                            </Button>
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
      </main>

      {/* Evaluation Modal */}
      <Modal
        isOpen={Boolean(activeCandidate)}
        onClose={() => setActiveCandidateId(null)}
        title={activeCandidate ? `Evaluate — ${activeCandidate.studentName}` : 'Evaluate'}
        subtitle={
          activeCandidate
            ? `PRN: ${activeCandidate.prn || '—'} • Grading as: ${memberName}`
            : ''
        }
        maxWidth="max-w-xl"
      >
        {activeCandidate && (
          <div className="space-y-5">
            <form onSubmit={handleSaveEvaluation} className="space-y-4">
              {criteriaInputs.length > 0 ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-white/80">
                      Scoring Criteria
                    </label>
                    <span className="text-xs font-mono text-orange-400 font-semibold">
                      Total:{' '}
                      {criteriaInputs.reduce(
                        (acc, c) => acc + (c.score !== '' && Number.isFinite(Number(c.score)) ? Number(c.score) : 0),
                        0
                      )}{' '}
                      /{' '}
                      {criteriaInputs.reduce((acc, c) => acc + (Number(c.maxScore) || 10), 0)}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {criteriaInputs.map((crit, idx) => (
                      <div key={crit.label}>
                        <label className="block text-[11px] text-white/70 mb-1">
                          {crit.label} (Max {crit.maxScore})
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={crit.maxScore}
                          step="0.5"
                          value={crit.score}
                          onChange={(e) =>
                            setCriteriaInputs((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, score: e.target.value } : item
                              )
                            )
                          }
                          placeholder={`0 - ${crit.maxScore}`}
                          className="w-full px-3 py-2 text-sm font-mono border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-white/80 mb-1">
                    Score (out of 100)
                  </label>
                  <input
                    type="number"
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                    placeholder="e.g. 85"
                    className="w-full px-3 py-2 text-sm border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-white/80 mb-1.5">
                  Your Verdict
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: 'select', label: 'Select' },
                    { key: 'neutral', label: 'Neutral' },
                    { key: 'reject', label: 'Reject' },
                  ].map((opt) => (
                    <label
                      key={opt.key}
                      className={`flex items-center justify-center gap-2 p-2.5 rounded-lg border cursor-pointer text-xs font-medium ${
                        verdict === opt.key
                          ? 'border-orange-500 bg-orange-500/15 text-white'
                          : 'border-white/15 bg-black text-white/70'
                      }`}
                    >
                      <input
                        type="radio"
                        name="panelVerdict"
                        value={opt.key}
                        checked={verdict === opt.key}
                        onChange={() => setVerdict(opt.key)}
                        className="accent-orange-500"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-white/80 mb-1">
                  Feedback / Remarks
                </label>
                <textarea
                  rows={3}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Technical skills, communication, strengths, concerns..."
                  className="w-full px-3 py-2 text-sm border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setActiveCandidateId(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={savingEval}>
                  Save Evaluation
                </Button>
              </div>
            </form>

            {activeCandidate.memberFeedbacks?.length > 0 && (
              <div className="pt-4 border-t border-white/15 space-y-2">
                <h4 className="text-xs font-mono uppercase tracking-wider text-white/60">
                  All Panel Feedback ({activeCandidate.memberFeedbacks.length})
                </h4>
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {activeCandidate.memberFeedbacks.map((mf, i) => (
                    <div
                      key={mf._id || i}
                      className="border border-white/15 rounded-lg p-3 text-xs space-y-1 bg-black"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white">{mf.memberName}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-orange-400">
                            Score: {mf.score ?? '—'}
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
                        <div className="flex flex-wrap gap-1.5 pt-1">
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
                      {mf.feedback && <p className="text-white/75">{mf.feedback}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <CandidateProfileModal
        isOpen={Boolean(profileCandidate)}
        onClose={() => setProfileCandidate(null)}
        candidate={profileCandidate}
        formFields={eventInfo?.formFields || []}
        mode="form_only"
      />
    </div>
  );
}

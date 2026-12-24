import { Clock, History, Users } from 'lucide-react';
import Modal from '../common/Modal';
import Badge from '../common/Badge';
import { formatDateTime } from '../../utils/dateUtils';

const STAGE_LABEL = {
  registered: 'Registered',
  aptitude: 'Aptitude',
  interview: 'Interview',
  selected: 'Selected',
  rejected: 'Rejected',
};

const ACTION_LABEL = {
  move_to_aptitude: 'Moved to Aptitude',
  aptitude_pass: 'Aptitude Passed (Shortlisted)',
  aptitude_fail: 'Aptitude Failed (Rejected)',
  assign_panel: 'Interview Panel Assigned',
  interview_selected: 'Final Selection',
  interview_rejected: 'Rejected at Interview',
};

export default function CandidateProfileModal({ isOpen, onClose, candidate }) {
  if (!candidate) return null;

  const history = [...(candidate.history || [])].reverse();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={candidate.studentName}
      subtitle={`${candidate.registrationCode}${candidate.prn ? ` • PRN: ${candidate.prn}` : ''}`}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-6">
        {/* Candidate Details Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border border-white/15 rounded-xl p-4 bg-black text-xs">
          <div>
            <span className="text-white/50 block text-[10px] uppercase">Email</span>
            <span className="text-white font-medium break-all">{candidate.email || '—'}</span>
          </div>
          <div>
            <span className="text-white/50 block text-[10px] uppercase">Phone</span>
            <span className="text-white font-medium">{candidate.phone || '—'}</span>
          </div>
          <div>
            <span className="text-white/50 block text-[10px] uppercase">Department</span>
            <span className="text-white font-medium">{candidate.department || '—'}</span>
          </div>
          <div>
            <span className="text-white/50 block text-[10px] uppercase">Academic Year</span>
            <span className="text-white font-medium">{candidate.academicYear || '—'}</span>
          </div>
          <div>
            <span className="text-white/50 block text-[10px] uppercase">Registered At</span>
            <span className="text-white/80">{formatDateTime(candidate.registeredAt)}</span>
          </div>
          <div>
            <span className="text-white/50 block text-[10px] uppercase">Current Stage</span>
            <div className="mt-1">
              <Badge variant={candidate.currentStage === 'selected' ? 'solid' : 'outline'}>
                {STAGE_LABEL[candidate.currentStage] || candidate.currentStage}
              </Badge>
            </div>
          </div>
          <div>
            <span className="text-white/50 block text-[10px] uppercase">Final Decision</span>
            <span className="text-orange-400 font-semibold capitalize mt-1 inline-block">
              {candidate.finalDecision.replace('_', ' ')}
            </span>
          </div>
          <div>
            <span className="text-white/50 block text-[10px] uppercase">Fallout Stage</span>
            <span className="text-rose-400 font-semibold mt-1 inline-block">
              {candidate.rejectionStage ? STAGE_LABEL[candidate.rejectionStage] : '—'}
            </span>
          </div>
        </div>

        {/* Stage Evaluations */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="border border-white/15 rounded-xl p-4 bg-black space-y-2">
            <h3 className="text-xs font-mono uppercase tracking-wider text-orange-400">
              Aptitude Evaluation
            </h3>
            <div className="text-xs space-y-1 text-white/80">
              <p>
                Result:{' '}
                <strong className="uppercase text-white">{candidate.aptitudeResult}</strong>
              </p>
              <p>
                Score:{' '}
                <strong className="font-mono text-white">
                  {candidate.aptitudeScore !== null ? candidate.aptitudeScore : '—'}
                </strong>
              </p>
              {candidate.aptitudeMarkedAt && (
                <p className="text-white/50">
                  Evaluated: {formatDateTime(candidate.aptitudeMarkedAt)}
                </p>
              )}
            </div>
          </div>

          <div className="border border-white/15 rounded-xl p-4 bg-black space-y-2">
            <h3 className="text-xs font-mono uppercase tracking-wider text-orange-400">
              Interview &amp; Panel
            </h3>
            <div className="text-xs space-y-1 text-white/80">
              <p>
                Panel:{' '}
                <strong className="text-white">{candidate.panelName || 'Not assigned'}</strong>
              </p>
              {candidate.panelInterviewers?.length > 0 && (
                <p className="text-white/60 inline-flex items-center gap-1">
                  <Users className="h-3 w-3 text-orange-500" />
                  {candidate.panelInterviewers.map((i) => i.name).join(', ')}
                </p>
              )}
              <p>
                Score:{' '}
                <strong className="font-mono text-white">
                  {candidate.interviewScore !== null ? candidate.interviewScore : '—'}
                </strong>
              </p>
              {candidate.interviewFeedback && (
                <p className="text-white/75 pt-1">Feedback: {candidate.interviewFeedback}</p>
              )}
              {candidate.interviewRemarks && (
                <p className="text-white/60">Remarks: {candidate.interviewRemarks}</p>
              )}
            </div>
          </div>
        </div>

        {/* Recruitment History */}
        <div>
          <h3 className="text-xs font-mono uppercase tracking-wider text-white/60 mb-3 flex items-center gap-1.5">
            <History className="h-3.5 w-3.5 text-orange-500" />
            Recruitment History ({history.length})
          </h3>

          {history.length === 0 ? (
            <p className="text-xs text-white/50 border border-dashed border-white/15 rounded-xl p-4 text-center">
              Candidate is at Registered stage. No transitions recorded yet.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {history.map((h, idx) => (
                <div
                  key={idx}
                  className="border border-white/15 rounded-xl p-3 text-xs space-y-1 bg-black"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-white">
                      {ACTION_LABEL[h.action] || h.action}
                    </span>
                    <span className="text-[11px] text-white/55 inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDateTime(h.changedAt)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-white/70">
                    <span>{STAGE_LABEL[h.previousStage] || h.previousStage}</span>
                    <span>&rarr;</span>
                    <span className="text-orange-400 font-semibold">
                      {STAGE_LABEL[h.newStage] || h.newStage}
                    </span>
                    {h.panelName && <span>• Panel: {h.panelName}</span>}
                    {h.changedByName && <span className="ml-auto">by {h.changedByName}</span>}
                  </div>
                  {h.note && <p className="text-[11px] text-white/60">Note: {h.note}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

import { Clock, ExternalLink, FileText, History, Users } from 'lucide-react';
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

export default function CandidateProfileModal({
  isOpen,
  onClose,
  candidate,
  formFields = [],
  mode = 'full',
}) {
  if (!candidate) return null;

  const isFormOnly = mode === 'form_only';

  const history = [...(candidate.history || [])].reverse();
  const uploadedFiles = candidate.uploadedFiles || [];
  const fileMap = new Map(uploadedFiles.map((f) => [f.fieldId, f]));

  const fieldsSource =
    formFields?.length > 0 ? formFields : candidate.fieldSnapshots || [];
  const renderedIds = new Set();
  const responseEntries = fieldsSource.map((field) => {
    renderedIds.add(field.fieldId);
    return {
      fieldId: field.fieldId,
      label: field.label,
      type: field.type,
      value: candidate.answers?.[field.fieldId],
      file: fileMap.get(field.fieldId) || null,
    };
  });

  Object.entries(candidate.answers || {}).forEach(([fieldId, value]) => {
    if (!renderedIds.has(fieldId)) {
      const snap = (candidate.fieldSnapshots || []).find((s) => s.fieldId === fieldId);
      responseEntries.push({
        fieldId,
        label: snap?.label || fieldId,
        type: snap?.type || 'text',
        value,
        file: fileMap.get(fieldId) || null,
      });
    }
  });

  const renderFieldValue = (entry) => {
    if (entry.file?.url) {
      return (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-white/80 truncate">{entry.file.originalName || 'Uploaded Document'}</span>
          <a
            href={entry.file.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-orange-500/50 bg-orange-500/10 text-xs font-semibold text-orange-400 hover:bg-orange-500 hover:text-black transition-colors"
          >
            <ExternalLink className="h-3 w-3" />
            Open
          </a>
        </div>
      );
    }

    if (entry.value === undefined || entry.value === null || entry.value === '') {
      return <span className="text-white/40 italic">Not provided</span>;
    }

    if (typeof entry.value === 'boolean') {
      return entry.value ? 'Yes' : 'No';
    }

    if (Array.isArray(entry.value)) {
      return entry.value.join(', ');
    }

    if (typeof entry.value === 'string' && /^https?:\/\//i.test(entry.value)) {
      return (
        <a
          href={entry.value}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-orange-500/50 bg-orange-500/10 text-xs font-semibold text-orange-400 hover:bg-orange-500 hover:text-black transition-colors"
        >
          <ExternalLink className="h-3 w-3" />
          Open
        </a>
      );
    }

    return <span className="whitespace-pre-wrap break-words">{String(entry.value)}</span>;
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={candidate.studentName}
      subtitle={`${candidate.registrationCode}${candidate.prn ? ` • PRN: ${candidate.prn}` : ''}`}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-6">
        {!isFormOnly && (
          <>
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
          </>
        )}

        {/* Uploaded Documents */}
        {!isFormOnly && uploadedFiles.length > 0 && (
          <div>
            <h3 className="text-xs font-mono uppercase tracking-wider text-white/60 mb-3 flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 text-orange-500" />
              Uploaded Documents ({uploadedFiles.length})
            </h3>
            <div className="space-y-2">
              {uploadedFiles.map((file, idx) => (
                <div
                  key={`${file.fieldId}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-3 border border-white/15 rounded-xl px-4 py-2.5 bg-black"
                >
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold text-white">
                      {file.fieldLabel || file.fieldId}
                    </span>
                    <span className="block text-[11px] text-white/55 truncate">
                      {file.originalName}
                    </span>
                  </div>
                  <a
                    href={file.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500 text-black text-xs font-semibold hover:bg-orange-400 transition-colors shrink-0"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Document
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Complete Form Responses */}
        {responseEntries.length > 0 ? (
          <div>
            <h3 className="text-xs font-mono uppercase tracking-wider text-white/60 mb-3">
              Complete Registration Details
            </h3>
            <div className="divide-y divide-white/10 border border-white/15 rounded-xl overflow-hidden bg-black">
              {responseEntries.map((entry) => (
                <div key={entry.fieldId} className="px-4 py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
                  <div className="sm:col-span-5">
                    <span className="font-semibold text-white/85">{entry.label}</span>
                  </div>
                  <div className="sm:col-span-7 text-white">{renderFieldValue(entry)}</div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          isFormOnly && (
            <p className="text-xs text-white/50 border border-dashed border-white/15 rounded-xl p-4 text-center">
              No registration form responses recorded for this candidate.
            </p>
          )
        )}

        {/* Recruitment History */}
        {!isFormOnly && (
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
        )}
      </div>
    </Modal>
  );
}

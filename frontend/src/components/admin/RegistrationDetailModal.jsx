import { useEffect, useState } from 'react';
import { ExternalLink, FileText, Trash2, Check } from 'lucide-react';
import Modal from '../common/Modal';
import Badge from '../common/Badge';
import Button from '../common/Button';
import ConfirmDialog from '../common/ConfirmDialog';
import ErrorBanner from '../common/ErrorBanner';
import { formatDateTime } from '../../utils/dateUtils';
import {
  deleteRegistration,
  updateRegistrationStatus,
} from '../../services/registrationService';
import { getErrorMessage } from '../../services/api';

export default function RegistrationDetailModal({
  isOpen,
  onClose,
  registration,
  eventFields = null,
  onUpdated,
  onDeleted,
}) {
  const [status, setStatus] = useState(registration?.registrationStatus || 'confirmed');
  const [updating, setUpdating] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    if (registration) {
      setStatus(registration.registrationStatus || 'confirmed');
      setError('');
      setSavedMsg('');
    }
  }, [registration]);

  if (!registration) return null;

  // Build unified list of fields dynamically from event.formFields + any snapshot fields
  const fieldsSource =
    eventFields || registration.eventId?.formFields || registration.fieldSnapshots || [];

  const fileMap = new Map((registration.uploadedFiles || []).map((f) => [f.fieldId, f]));

  const renderedFieldIds = new Set();
  const dynamicEntries = fieldsSource.map((field) => {
    renderedFieldIds.add(field.fieldId);
    return {
      fieldId: field.fieldId,
      label: field.label,
      type: field.type,
      value: registration.answers?.[field.fieldId],
      file: fileMap.get(field.fieldId) || null,
    };
  });

  // Include any extra answer keys that are not in fieldsSource (historical resilience)
  Object.entries(registration.answers || {}).forEach(([fieldId, value]) => {
    if (!renderedFieldIds.has(fieldId)) {
      const snap = (registration.fieldSnapshots || []).find((s) => s.fieldId === fieldId);
      dynamicEntries.push({
        fieldId,
        label: snap?.label || fieldId,
        type: snap?.type || 'text',
        value,
        file: fileMap.get(fieldId) || null,
      });
    }
  });

  const handleStatusUpdate = async () => {
    setUpdating(true);
    setError('');
    setSavedMsg('');
    try {
      const updated = await updateRegistrationStatus(registration._id, status);
      setSavedMsg('Status updated.');
      if (onUpdated) onUpdated(updated);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      await deleteRegistration(registration._id);
      setConfirmDeleteOpen(false);
      if (onDeleted) onDeleted(registration._id);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const renderAnswerValue = (entry) => {
    if (entry.file) {
      return (
        <a
          href={entry.file.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 px-3 py-1.5 border border-white/15 rounded-lg text-xs font-medium text-white hover:border-orange-500 bg-black"
        >
          <FileText className="h-3.5 w-3.5 text-orange-500" />
          <span>{entry.file.originalName}</span>
          <ExternalLink className="h-3 w-3 text-white/60" />
        </a>
      );
    }

    if (entry.value === undefined || entry.value === null || entry.value === '') {
      return <span className="text-white/45 italic">Not provided</span>;
    }

    if (Array.isArray(entry.value)) {
      return entry.value.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {entry.value.map((item, idx) => (
            <Badge key={idx} variant="subtle">
              {item}
            </Badge>
          ))}
        </div>
      ) : (
        <span className="text-white/45 italic">None selected</span>
      );
    }

    if (typeof entry.value === 'boolean') {
      return <span>{entry.value ? 'Yes' : 'No'}</span>;
    }

    return <span className="whitespace-pre-wrap break-words">{String(entry.value)}</span>;
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={`Registration ${registration.registrationCode || ''}`}
        subtitle={
          registration.eventId?.title
            ? `Event: ${registration.eventId.title}`
            : `Submitted ${formatDateTime(registration.registeredAt)}`
        }
        maxWidth="max-w-2xl"
      >
        <div className="space-y-6">
          {error && <ErrorBanner message={error} />}
          {savedMsg && (
            <div className="border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 rounded-lg text-xs font-medium text-emerald-200 flex items-center gap-2">
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              {savedMsg}
            </div>
          )}

          {/* Standard Student Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-black border border-white/15 rounded-xl p-4 text-sm">
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-white/60">
                Student Name
              </span>
              <span className="font-semibold text-white">{registration.studentName || '—'}</span>
            </div>
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-white/60">
                Email Address
              </span>
              <span className="font-medium text-white">{registration.email || '—'}</span>
            </div>
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-white/60">
                Registration ID
              </span>
              <span className="font-mono text-xs text-orange-500">
                {registration.registrationCode || registration._id}
              </span>
            </div>
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-white/60">
                Registered At
              </span>
              <span className="text-white/80">{formatDateTime(registration.registeredAt)}</span>
            </div>
            {registration.isPaidRegistration && (
              <>
                <div>
                  <span className="block text-[11px] uppercase tracking-wider text-white/60">
                    Category &amp; Fee
                  </span>
                  <span className="font-semibold text-orange-400">
                    {registration.pricingCategoryName || 'Paid'} — ₹{registration.feeAmount ?? 0}
                    {registration.entryType === 'team' ? ` (Team of ${registration.teamSize})` : ''}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] uppercase tracking-wider text-white/60">
                    Payment Status
                  </span>
                  <span className="inline-flex items-center gap-2 font-mono text-xs uppercase text-emerald-300">
                    {registration.paymentStatus || 'pending'}
                    {registration.razorpayPaymentId && (
                      <span className="text-white/50">({registration.razorpayPaymentId})</span>
                    )}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Dynamic Submitted Form Answers */}
          <div>
            <h3 className="text-xs font-mono uppercase tracking-widest text-white/60 mb-3">
              Submitted Form Responses
            </h3>

            {dynamicEntries.length === 0 ? (
              <p className="text-sm text-white/45 italic">No form responses recorded.</p>
            ) : (
              <div className="divide-y divide-white/10 border border-white/15 rounded-xl overflow-hidden bg-black">
                {dynamicEntries.map((entry) => (
                  <div key={entry.fieldId} className="px-4 py-3 grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-5">
                      <span className="block text-xs font-semibold text-white/90">
                        {entry.label}
                      </span>
                      <span className="text-[10px] font-mono uppercase text-white/45">
                        {entry.type}
                      </span>
                    </div>
                    <div className="sm:col-span-7 text-sm text-white">
                      {renderAnswerValue(entry)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Status Update & Delete */}
          <div className="pt-4 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-white/60">Status:</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="px-3 py-1.5 text-sm border border-white/20 rounded-lg bg-black text-white focus:outline-none focus:border-orange-500"
              >
                <option value="confirmed">Confirmed</option>
                <option value="pending">Pending</option>
                <option value="waitlisted">Waitlisted</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <Button
                size="sm"
                variant="secondary"
                onClick={handleStatusUpdate}
                loading={updating}
                disabled={status === registration.registrationStatus}
              >
                Update
              </Button>
            </div>

            <Button
              size="sm"
              variant="danger"
              onClick={() => setConfirmDeleteOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Registration
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete Registration"
        message={`Permanently remove ${registration.studentName}'s registration (${registration.registrationCode})? This cannot be undone.`}
        confirmLabel="Delete Registration"
        loading={deleting}
      />
    </>
  );
}

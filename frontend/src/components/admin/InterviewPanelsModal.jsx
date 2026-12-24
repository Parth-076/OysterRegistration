import { useState } from 'react';
import { Plus, Trash2, Users, Edit3, Lock, Copy, Check, ExternalLink } from 'lucide-react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import ErrorBanner from '../common/ErrorBanner';
import {
  createInterviewPanel,
  deleteInterviewPanel,
  updateInterviewPanel,
} from '../../services/recruitmentService';
import { getErrorMessage } from '../../services/api';

const sanitizeSlug = (val) =>
  String(val || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '')
    .replace(/^-+|-+$/g, '');

export default function InterviewPanelsModal({
  isOpen,
  onClose,
  eventId,
  panels = [],
  recruitmentEvents = [],
  onChangeEvent,
  onChanged,
}) {
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [password, setPassword] = useState('');
  const [members, setMembers] = useState([{ name: '' }]);
  const [criteria, setCriteria] = useState([
    { label: 'Communication', maxScore: 10 },
    { label: 'Technical', maxScore: 10 },
  ]);

  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [copiedSlug, setCopiedSlug] = useState('');
  const [error, setError] = useState('');

  const suggestedSlug = `panel${panels.length + 1}`;

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setSlug('');
    setPassword('');
    setMembers([{ name: '' }]);
    setCriteria([
      { label: 'Communication', maxScore: 10 },
      { label: 'Technical', maxScore: 10 },
    ]);
    setError('');
  };

  const startEdit = (panel) => {
    setEditingId(panel._id);
    setName(panel.name || '');
    setSlug(panel.slug || '');
    setPassword('');
    setMembers(
      panel.interviewers?.length > 0
        ? panel.interviewers.map((i) => ({ name: i.name || '' }))
        : [{ name: '' }]
    );
    setCriteria(
      panel.evaluationCriteria?.length > 0
        ? panel.evaluationCriteria.map((c) => ({
            label: c.label || '',
            maxScore: c.maxScore ?? 10,
          }))
        : []
    );
    setError('');
  };

  const handleCopyUrl = (panelSlug) => {
    const url = `${window.location.origin}/${panelSlug}`;
    navigator.clipboard?.writeText(url);
    setCopiedSlug(panelSlug);
    setTimeout(() => setCopiedSlug(''), 1800);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Panel name is required.');
      return;
    }
    const finalSlug = sanitizeSlug(slug || suggestedSlug);
    if (!finalSlug) {
      setError('Panel route slug is required (e.g. panel1).');
      return;
    }
    if (!editingId && !password.trim()) {
      setError('Please set a password for this panel.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = {
        name: name.trim(),
        slug: finalSlug,
        interviewers: members
          .map((m) => ({ name: m.name.trim() }))
          .filter((m) => m.name),
        evaluationCriteria: criteria
          .map((c) => ({
            label: c.label.trim(),
            maxScore: Number(c.maxScore) >= 1 ? Number(c.maxScore) : 10,
          }))
          .filter((c) => c.label),
      };
      if (password.trim()) {
        payload.password = password.trim();
      }

      if (editingId) {
        await updateInterviewPanel(eventId, editingId, payload);
      } else {
        await createInterviewPanel(eventId, payload);
      }
      resetForm();
      if (onChanged) await onChanged();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save panel.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (panelId) => {
    setDeletingId(panelId);
    setError('');
    try {
      await deleteInterviewPanel(eventId, panelId);
      if (editingId === panelId) resetForm();
      if (onChanged) await onChanged();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete panel.'));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Dynamic Interview Panel Builder"
      subtitle="Create password-protected panel routes (/panel1, /panel2) and add panel members"
      maxWidth="max-w-3xl"
    >
      <div className="space-y-6">
        {error && <ErrorBanner message={error} />}

        {recruitmentEvents.length > 1 && onChangeEvent && (
          <div className="flex flex-wrap items-center justify-between gap-3 border border-white/15 rounded-xl px-4 py-3 bg-white/[0.03]">
            <span className="text-xs font-medium text-white/75">Recruitment Event:</span>
            <select
              value={eventId}
              onChange={(e) => {
                resetForm();
                onChangeEvent(e.target.value);
              }}
              className="px-3 py-1.5 text-xs border border-white/20 rounded-lg bg-black text-white focus:outline-none focus:border-orange-500"
            >
              {recruitmentEvents.map((ev) => (
                <option key={ev._id} value={ev._id}>
                  {ev.title}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Existing Panels */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-mono uppercase tracking-wider text-white/60">
            Configured Panels ({panels.length})
          </h3>
          {panels.length === 0 ? (
            <p className="text-xs text-white/50 border border-dashed border-white/15 rounded-xl p-4 text-center">
              No interview panels created yet. Build one below.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {panels.map((p) => {
                const panelSlug = p.slug || 'panel1';
                return (
                  <div
                    key={p._id}
                    className="border border-white/15 bg-black rounded-xl p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-white">{p.name}</h4>
                        <p className="text-[11px] text-orange-400 font-mono">
                          {p.candidateCount || 0} candidate(s) assigned
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(p)}
                          className="p-1.5 border border-white/15 rounded-lg text-white/70 hover:border-orange-500 hover:text-orange-400 cursor-pointer"
                          title="Edit panel"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === p._id}
                          onClick={() => handleDelete(p._id)}
                          className="p-1.5 border border-white/15 rounded-lg text-white/70 hover:border-rose-500 hover:text-rose-400 cursor-pointer"
                          title="Delete panel"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 bg-white/[0.04] border border-white/10 rounded-lg px-2.5 py-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-mono text-orange-400">
                        <span>/{panelSlug}</span>
                        {p.hasPassword && (
                          <Lock className="h-3 w-3 text-white/60" title="Password protected" />
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(panelSlug)}
                          className="inline-flex items-center gap-1 text-[11px] text-white/75 hover:text-orange-400 cursor-pointer"
                        >
                          {copiedSlug === panelSlug ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-400" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy URL
                            </>
                          )}
                        </button>
                        <a
                          href={`/${panelSlug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-orange-400 hover:underline"
                        >
                          Open
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>

                    {p.interviewers?.length > 0 && (
                      <div className="pt-1.5 border-t border-white/10 text-[11px] text-white/75 flex items-start gap-1.5">
                        <Users className="h-3.5 w-3.5 text-orange-500 shrink-0 mt-0.5" />
                        <span>{p.interviewers.map((i) => i.name).join(', ')}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Dynamic Panel Form Builder */}
        <form
          onSubmit={handleSave}
          className="border border-white/15 rounded-xl p-4 space-y-4 bg-black"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              {editingId ? 'Edit Panel Configuration' : 'Build New Panel'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-orange-400 hover:underline cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-white/75 mb-1">
                Panel Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Panel 1"
                className="w-full px-3 py-2 text-xs border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-white/75 mb-1">
                Direct Route Slug *
              </label>
              <div className="flex items-center border border-white/20 rounded-lg bg-black focus-within:border-orange-500 overflow-hidden">
                <span className="px-2.5 py-2 text-xs font-mono text-white/50 bg-white/[0.04] border-r border-white/15">
                  /
                </span>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(sanitizeSlug(e.target.value))}
                  placeholder={suggestedSlug}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-black text-orange-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-white/75 mb-1">
                {editingId ? 'New Password (optional)' : 'Panel Password *'}
              </label>
              <input
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={editingId ? 'Leave blank to keep current' : 'Set login password'}
                className="w-full px-3 py-2 text-xs border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
                required={!editingId}
              />
            </div>
          </div>

          {/* Dynamic Members List (Name Only) */}
          <div className="space-y-2.5 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-medium text-white/75">
                Panel Members ({members.length})
              </label>
              <button
                type="button"
                onClick={() => setMembers((prev) => [...prev, { name: '' }])}
                className="inline-flex items-center gap-1 text-xs font-semibold text-orange-400 hover:text-orange-300 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Member
              </button>
            </div>

            <div className="space-y-2">
              {members.map((member, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-white/40 w-6 text-right">
                    #{idx + 1}
                  </span>
                  <input
                    type="text"
                    value={member.name}
                    onChange={(e) =>
                      setMembers((prev) =>
                        prev.map((item, i) => (i === idx ? { name: e.target.value } : item))
                      )
                    }
                    placeholder="Member full name (e.g. Rohan Sharma)"
                    className="flex-1 px-3 py-2 text-xs border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
                  />
                  {members.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setMembers((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-2 border border-white/15 rounded-lg text-white/60 hover:text-rose-400 hover:border-rose-500 cursor-pointer"
                      title="Remove member"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Dynamic Evaluation Criteria Fields */}
          <div className="space-y-2.5 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-medium text-white/75">
                Interviewer Scoring Fields ({criteria.length})
              </label>
              <button
                type="button"
                onClick={() => setCriteria((prev) => [...prev, { label: '', maxScore: 10 }])}
                className="inline-flex items-center gap-1 text-xs font-semibold text-orange-400 hover:text-orange-300 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Scoring Field
              </button>
            </div>

            {criteria.length === 0 ? (
              <p className="text-[11px] text-white/45">
                No custom fields — interviewers will enter a single overall score.
              </p>
            ) : (
              <div className="space-y-2">
                {criteria.map((field, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={field.label}
                      onChange={(e) =>
                        setCriteria((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, label: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Field name (e.g. Communication, Technical)"
                      className="flex-1 px-3 py-2 text-xs border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
                    />
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-white/50">Max:</span>
                      <input
                        type="number"
                        min={1}
                        value={field.maxScore}
                        onChange={(e) =>
                          setCriteria((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, maxScore: e.target.value } : item
                            )
                          )
                        }
                        className="w-20 px-2.5 py-2 text-xs font-mono border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setCriteria((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-2 border border-white/15 rounded-lg text-white/60 hover:text-rose-400 hover:border-rose-500 cursor-pointer"
                      title="Remove field"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end pt-1">
            <Button type="submit" loading={saving}>
              {editingId ? 'Update Panel' : 'Create Panel'}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}

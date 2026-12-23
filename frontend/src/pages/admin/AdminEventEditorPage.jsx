import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Eye,
  FileText,
  MapPin,
  Save,
  Sliders,
  Upload,
  Users,
} from 'lucide-react';
import {
  createEvent,
  fetchEventBySlugOrId,
  updateEvent,
  uploadBannerImage,
} from '../../services/eventService';
import { getErrorMessage } from '../../services/api';
import { formatDateTime, toDateTimeLocalValue } from '../../utils/dateUtils';
import FormBuilder from '../../components/form/FormBuilder';
import FormRenderer from '../../components/form/FormRenderer';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingState from '../../components/common/LoadingState';

const DEFAULT_FORM_FIELDS = [
  {
    fieldId: 'field_001',
    type: 'text',
    label: 'Full Name',
    placeholder: 'Enter your full name',
    required: true,
    minLength: 2,
    maxLength: 100,
  },
  {
    fieldId: 'field_002',
    type: 'email',
    label: 'Email Address',
    placeholder: 'student@college.edu',
    required: true,
  },
  {
    fieldId: 'field_003',
    type: 'dropdown',
    label: 'Department',
    required: true,
    options: ['Computer Science', 'Information Technology', 'Electronics', 'Mechanical', 'Civil'],
  },
];

export default function AdminEventEditorPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('details'); // 'details' | 'builder' | 'preview'
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [formState, setFormState] = useState({
    title: '',
    description: '',
    banner: '',
    bannerPublicId: '',
    eventDate: '',
    registrationDeadline: '',
    venue: '',
    maxParticipants: 0,
    registrationStatus: 'open',
    eventStatus: 'upcoming',
    isPublished: true,
    isFeatured: false,
  });

  const [formFields, setFormFields] = useState(isEditing ? [] : DEFAULT_FORM_FIELDS);

  useEffect(() => {
    if (!isEditing) return;

    const loadEvent = async () => {
      setLoading(true);
      setError('');
      try {
        const evt = await fetchEventBySlugOrId(id);
        setFormState({
          title: evt.title || '',
          description: evt.description || '',
          banner: evt.banner || '',
          bannerPublicId: evt.bannerPublicId || '',
          eventDate: toDateTimeLocalValue(evt.eventDate),
          registrationDeadline: toDateTimeLocalValue(evt.registrationDeadline),
          venue: evt.venue || '',
          maxParticipants: evt.maxParticipants ?? 0,
          registrationStatus: evt.registrationStatus || 'open',
          eventStatus: evt.eventStatus || 'upcoming',
          isPublished: evt.isPublished !== false,
          isFeatured: Boolean(evt.isFeatured),
        });
        setFormFields(evt.formFields || []);
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to load event for editing.'));
      } finally {
        setLoading(false);
      }
    };

    loadEvent();
  }, [id, isEditing]);

  const handleBannerUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBanner(true);
    setError('');
    try {
      const uploaded = await uploadBannerImage(file);
      setFormState((prev) => ({
        ...prev,
        banner: uploaded.url,
        bannerPublicId: uploaded.publicId || '',
      }));
    } catch (err) {
      setError(getErrorMessage(err, 'Banner upload failed.'));
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleSave = async (overridePublish = null) => {
    setError('');
    setSuccessMsg('');

    if (
      !formState.title.trim() ||
      !formState.description.trim() ||
      !formState.eventDate ||
      !formState.registrationDeadline ||
      !formState.venue.trim()
    ) {
      setActiveTab('details');
      setError('Please complete all required event details (title, description, dates, and venue).');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...formState,
        isPublished: overridePublish !== null ? overridePublish : formState.isPublished,
        maxParticipants: Number(formState.maxParticipants) || 0,
        eventDate: new Date(formState.eventDate).toISOString(),
        registrationDeadline: new Date(formState.registrationDeadline).toISOString(),
        formFields,
      };

      if (isEditing) {
        const updated = await updateEvent(id, payload);
        setFormState((prev) => ({ ...prev, isPublished: updated.isPublished }));
        setSuccessMsg('Event and registration form saved.');
      } else {
        const created = await createEvent(payload);
        navigate(`/admin/events/${created._id}/edit`, { replace: true });
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to save event.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingState label="Loading event editor..." />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <Link
            to="/admin/events"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-[#f5a623] mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Events
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-white tracking-tight">
              {isEditing ? 'Edit Event & Form' : 'Create New Event'}
            </h1>
            {!formState.isPublished && <Badge variant="dashed">Draft</Badge>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            onClick={() => handleSave(false)}
            loading={saving}
          >
            Save as Draft
          </Button>
          <Button
            variant="primary"
            onClick={() => handleSave(true)}
            loading={saving}
          >
            <Save className="h-4 w-4" />
            {isEditing ? 'Save & Publish' : 'Publish Event'}
          </Button>
        </div>
      </div>

      {error && <ErrorBanner message={error} />}
      {successMsg && (
        <div className="border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 rounded-xl text-sm text-emerald-200">
          {successMsg}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="border-b border-white/10 flex items-center gap-2 overflow-x-auto">
        {[
          { key: 'details', label: '1. Event Details', icon: FileText },
          {
            key: 'builder',
            label: `2. Dynamic Form Builder (${formFields.length})`,
            icon: Sliders,
          },
          { key: 'preview', label: '3. Preview Before Publishing', icon: Eye },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'border-[#f5a623] text-white'
                  : 'border-transparent text-zinc-400 hover:text-white'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-[#f5a623]' : ''}`} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: EVENT DETAILS */}
      {activeTab === 'details' && (
        <div className="bg-[#141417] border border-white/10 rounded-xl p-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-zinc-300 mb-1.5">
                  Event Name *
                </label>
                <input
                  type="text"
                  value={formState.title}
                  onChange={(e) => setFormState((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Annual Systems & AI Hackathon 2026"
                  className="w-full px-3.5 py-2.5 text-sm border border-white/12 bg-[#1c1c21] text-white placeholder:text-zinc-500 rounded-lg focus:outline-none focus:border-[#f5a623]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-zinc-300 mb-1.5">
                  Event Description *
                </label>
                <textarea
                  rows={5}
                  value={formState.description}
                  onChange={(e) => setFormState((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Describe the event agenda, eligibility, rules, and outcomes..."
                  className="w-full px-3.5 py-2.5 text-sm border border-white/12 bg-[#1c1c21] text-white placeholder:text-zinc-500 rounded-lg focus:outline-none focus:border-[#f5a623]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-zinc-300 mb-1.5">
                    Event Date &amp; Time *
                  </label>
                  <input
                    type="datetime-local"
                    value={formState.eventDate}
                    onChange={(e) => setFormState((p) => ({ ...p, eventDate: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm border border-white/12 bg-[#1c1c21] text-white rounded-lg focus:outline-none focus:border-[#f5a623]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-zinc-300 mb-1.5">
                    Registration Deadline *
                  </label>
                  <input
                    type="datetime-local"
                    value={formState.registrationDeadline}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, registrationDeadline: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-white/12 bg-[#1c1c21] text-white rounded-lg focus:outline-none focus:border-[#f5a623]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-zinc-300 mb-1.5">
                    Venue *
                  </label>
                  <input
                    type="text"
                    value={formState.venue}
                    onChange={(e) => setFormState((p) => ({ ...p, venue: e.target.value }))}
                    placeholder="e.g. Main Engineering Auditorium"
                    className="w-full px-3.5 py-2.5 text-sm border border-white/12 bg-[#1c1c21] text-white placeholder:text-zinc-500 rounded-lg focus:outline-none focus:border-[#f5a623]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-zinc-300 mb-1.5">
                    Maximum Participants (0 = Unlimited)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formState.maxParticipants}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, maxParticipants: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-white/12 bg-[#1c1c21] text-white rounded-lg focus:outline-none focus:border-[#f5a623]"
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 space-y-5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-zinc-300 mb-1.5">
                  Event Banner Image
                </label>

                <div className="aspect-[16/9] border border-white/10 rounded-xl bg-black overflow-hidden mb-3 flex items-center justify-center">
                  {formState.banner ? (
                    <img
                      src={formState.banner}
                      alt="Event banner preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-xs text-zinc-500">No banner image</span>
                  )}
                </div>

                <label className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium border border-white/15 rounded-lg bg-[#1c1c21] text-white hover:border-[#f5a623] cursor-pointer mb-2">
                  <Upload className="h-3.5 w-3.5 text-[#f5a623]" />
                  {uploadingBanner ? 'Uploading to Cloudinary...' : 'Upload Banner Image'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleBannerUpload}
                    disabled={uploadingBanner}
                    className="sr-only"
                  />
                </label>

                <input
                  type="url"
                  value={formState.banner}
                  onChange={(e) => setFormState((p) => ({ ...p, banner: e.target.value }))}
                  placeholder="Or paste image URL..."
                  className="w-full px-3 py-2 text-xs border border-white/12 bg-[#1c1c21] text-white placeholder:text-zinc-500 rounded-lg focus:outline-none focus:border-[#f5a623]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-zinc-300 mb-1.5">
                    Registration
                  </label>
                  <select
                    value={formState.registrationStatus}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, registrationStatus: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-white/12 rounded-lg bg-[#1c1c21] text-white focus:outline-none focus:border-[#f5a623]"
                  >
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-zinc-300 mb-1.5">
                    Event Status
                  </label>
                  <select
                    value={formState.eventStatus}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, eventStatus: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-white/12 rounded-lg bg-[#1c1c21] text-white focus:outline-none focus:border-[#f5a623]"
                  >
                    <option value="upcoming">Upcoming</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center justify-between px-3.5 py-2.5 border border-white/10 rounded-xl bg-[#1c1c21] cursor-pointer">
                <div>
                  <span className="block text-xs font-semibold text-white">Feature in Hero</span>
                  <span className="block text-[11px] text-zinc-400">
                    Highlight on public homepage banner
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={formState.isFeatured}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, isFeatured: e.target.checked }))
                  }
                  className="accent-[#f5a623] h-4 w-4"
                />
              </label>
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 flex justify-end">
            <Button variant="secondary" onClick={() => setActiveTab('builder')}>
              Next: Configure Registration Form &rarr;
            </Button>
          </div>
        </div>
      )}

      {/* TAB 2: DYNAMIC FORM BUILDER */}
      {activeTab === 'builder' && (
        <FormBuilder
          fields={formFields}
          onChange={setFormFields}
          onSaveForm={isEditing ? () => handleSave(null) : null}
          savingForm={saving}
        />
      )}

      {/* TAB 3: PREVIEW BEFORE PUBLISHING */}
      {activeTab === 'preview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-[#141417] border border-white/10 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-[#1c1c21] border-b border-white/10 text-[11px] font-mono uppercase tracking-wider text-zinc-400">
              Event Card &amp; Details Preview
            </div>
            {formState.banner && (
              <div className="aspect-[16/9] bg-black border-b border-white/10">
                <img
                  src={formState.banner}
                  alt={formState.title || 'Preview'}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Badge variant={formState.registrationStatus === 'open' ? 'solid' : 'outline'}>
                  {formState.registrationStatus}
                </Badge>
                <Badge variant="subtle">{formState.eventStatus}</Badge>
              </div>
              <h2 className="text-xl font-bold text-white">
                {formState.title || 'Untitled Event'}
              </h2>
              <p className="text-sm text-zinc-400 whitespace-pre-line">
                {formState.description || 'Event description will appear here.'}
              </p>
              <div className="pt-3 border-t border-white/10 space-y-2 text-xs text-zinc-300">
                <div className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-[#f5a623]" />
                  <span>{formatDateTime(formState.eventDate)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-[#e91e8c]" />
                  <span>{formState.venue || 'Venue TBD'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="h-3.5 w-3.5 text-[#f5a623]" />
                  <span>
                    {Number(formState.maxParticipants) > 0
                      ? `${formState.maxParticipants} max participants`
                      : 'Unlimited capacity'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#141417] border border-white/10 rounded-xl overflow-hidden">
            <div className="px-6 py-3 bg-[#1c1c21] border-b border-white/10 flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                Live Student Registration Form Preview
              </span>
              <Badge variant="subtle">{formFields.length} Fields</Badge>
            </div>
            <div className="p-6">
              <FormRenderer fields={formFields} previewMode theme="dark" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

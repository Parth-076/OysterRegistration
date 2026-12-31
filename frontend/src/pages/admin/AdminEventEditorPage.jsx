import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Eye,
  FileText,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Plus,
  Save,
  Settings2,
  Sliders,
  Trash2,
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
    type: 'number',
    label: 'PRN',
    placeholder: 'Enter your PRN',
    required: true,
  },
  {
    fieldId: 'field_003',
    type: 'number',
    label: 'Mobile Number',
    placeholder: 'Enter your 10-digit mobile number',
    required: true,
  },
  {
    fieldId: 'field_004',
    type: 'dropdown',
    label: 'Department',
    required: true,
    options: [
      'Computer Science',
      'Information Technology',
      'Electronics and Telecommunication',
      'Robotics and Automation',
      'Mechatronics',
      'Mechanical',
      'Civil',
      'other',
    ],
  },
];

export default function AdminEventEditorPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('details'); // 'details' | 'builder' | 'registration' | 'preview'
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
    eventDates: [''],
    workflowType: 'standard',
    attendanceMode: 'one_time',
    registrationDeadline: '',
    venue: '',
    maxParticipants: 0,
    registrationStatus: 'open',
    eventStatus: 'upcoming',
    isPublished: true,
    isFeatured: false,
    whatsappConfig: {
      enabled: false,
      inviteLink: '',
    },
    emailConfig: {
      enabled: false,
      includeQrPass: true,
      includeReceiptPdf: true,
      customMessage: '',
    },
    isPaid: false,
    pricingCategories: [],
    registrationClosedMessage: 'Registrations for this event are currently closed.',
  });

  const computedDays = Math.max(1, formState.eventDates.length);

  const [formFields, setFormFields] = useState(isEditing ? [] : DEFAULT_FORM_FIELDS);

  useEffect(() => {
    if (!isEditing) return;

    const loadEvent = async () => {
      setLoading(true);
      setError('');
      try {
        const evt = await fetchEventBySlugOrId(id);
        const loadedDates =
          Array.isArray(evt.eventDates) && evt.eventDates.length > 0
            ? evt.eventDates.map((d) => toDateTimeLocalValue(d))
            : [toDateTimeLocalValue(evt.eventDate)];
        setFormState({
          title: evt.title || '',
          description: evt.description || '',
          banner: evt.banner || '',
          bannerPublicId: evt.bannerPublicId || '',
          eventDate: loadedDates[0] || toDateTimeLocalValue(evt.eventDate),
          eventDates: loadedDates,
          workflowType: evt.workflowType || 'standard',
          attendanceMode: evt.attendanceMode || 'one_time',
          registrationDeadline: toDateTimeLocalValue(evt.registrationDeadline),
          venue: evt.venue || '',
          maxParticipants: evt.maxParticipants ?? 0,
          registrationStatus: evt.registrationStatus || 'open',
          eventStatus: evt.eventStatus || 'upcoming',
          isPublished: evt.isPublished !== false,
          isFeatured: Boolean(evt.isFeatured),
          whatsappConfig: {
            enabled: Boolean(evt.whatsappConfig?.enabled),
            inviteLink: evt.whatsappConfig?.inviteLink || '',
          },
          emailConfig: {
            enabled: Boolean(evt.emailConfig?.enabled),
            includeQrPass: evt.emailConfig?.includeQrPass !== false,
            includeReceiptPdf: evt.emailConfig?.includeReceiptPdf !== false,
            customMessage: evt.emailConfig?.customMessage || '',
          },
          isPaid: Boolean(evt.isPaid),
          pricingCategories: Array.isArray(evt.pricingCategories)
            ? evt.pricingCategories.map((c, idx) => ({
                categoryId: c.categoryId || `cat_${idx + 1}`,
                entryType: ['solo', 'duo', 'team'].includes(c.entryType) ? c.entryType : 'solo',
                name: c.name || '',
                minTeamSize: c.minTeamSize ?? 2,
                maxTeamSize: c.maxTeamSize ?? 4,
                fee: c.fee ?? 0,
              }))
            : [],
          registrationClosedMessage:
            evt.registrationClosedMessage || 'Registrations for this event are currently closed.',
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

    const cleanDates = formState.eventDates.filter(Boolean);
    if (
      !formState.title.trim() ||
      !formState.description.trim() ||
      cleanDates.length === 0 ||
      !formState.registrationDeadline ||
      !formState.venue.trim()
    ) {
      setActiveTab('details');
      setError('Please complete all required event details (title, description, at least one event date, deadline, and venue).');
      return;
    }

    if (formState.whatsappConfig?.enabled) {
      const link = String(formState.whatsappConfig.inviteLink || '').trim();
      const validWa = /^https:\/\/(chat\.whatsapp\.com\/[A-Za-z0-9]+|wa\.me\/.+)/i.test(link);
      if (!validWa) {
        setActiveTab('registration');
        setError(
          'Please enter a valid WhatsApp group invite link (e.g. https://chat.whatsapp.com/...) or disable the WhatsApp group option.'
        );
        return;
      }
    }

    if (formState.isPaid) {
      if (!formState.pricingCategories.length) {
        setActiveTab('registration');
        setError('Please add at least one pricing category for a paid event.');
        return;
      }
      for (let i = 0; i < formState.pricingCategories.length; i += 1) {
        const cat = formState.pricingCategories[i];
        if (!String(cat.name || '').trim()) {
          setActiveTab('registration');
          setError(`Pricing category #${i + 1} requires a category name.`);
          return;
        }
        const feeNum = Number(cat.fee);
        if (!Number.isFinite(feeNum) || feeNum < 0) {
          setActiveTab('registration');
          setError(`Pricing category "${cat.name}" must have a valid fee.`);
          return;
        }
      }
    }

    setSaving(true);
    try {
      const isoDates = cleanDates.map((d) => new Date(d).toISOString());
      const payload = {
        ...formState,
        isPublished: overridePublish !== null ? overridePublish : formState.isPublished,
        maxParticipants: Number(formState.maxParticipants) || 0,
        eventDate: isoDates[0],
        eventDates: isoDates,
        attendanceMode: computedDays <= 1 ? 'one_time' : formState.attendanceMode,
        registrationDeadline: new Date(formState.registrationDeadline).toISOString(),
        formFields,
      };

      if (isEditing) {
        const updated = await updateEvent(id, payload);
        const updatedDates =
          Array.isArray(updated.eventDates) && updated.eventDates.length > 0
            ? updated.eventDates.map((d) => toDateTimeLocalValue(d))
            : [toDateTimeLocalValue(updated.eventDate)];
        setFormState((prev) => ({
          ...prev,
          isPublished: updated.isPublished,
          attendanceMode: updated.attendanceMode || prev.attendanceMode,
          eventDate: updatedDates[0] || prev.eventDate,
          eventDates: updatedDates,
        }));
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
            className="inline-flex items-center gap-1.5 text-xs font-medium text-white/60 hover:text-orange-500 mb-2"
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
      <div className="border-b border-white/15 flex items-center gap-2 overflow-x-auto">
        {[
          { key: 'details', label: '1. Event Details', icon: FileText },
          {
            key: 'builder',
            label: `2. Dynamic Form Builder (${formFields.length})`,
            icon: Sliders,
          },
          {
            key: 'registration',
            label: '3. Registration Configuration',
            icon: Settings2,
          },
          { key: 'preview', label: '4. Preview Before Publishing', icon: Eye },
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
                  ? 'border-orange-500 text-white'
                  : 'border-transparent text-white/60 hover:text-white'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-orange-500' : ''}`} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: EVENT DETAILS */}
      {activeTab === 'details' && (
        <div className="bg-black border border-white/15 rounded-xl p-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-white/80 mb-1.5">
                  Event Name *
                </label>
                <input
                  type="text"
                  value={formState.title}
                  onChange={(e) => setFormState((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Annual Systems & AI Hackathon 2026"
                  className="w-full px-3.5 py-2.5 text-sm border border-white/20 bg-black text-white placeholder:text-white/45 rounded-lg focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-white/80 mb-1.5">
                  Event Description *
                </label>
                <textarea
                  rows={5}
                  value={formState.description}
                  onChange={(e) => setFormState((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Describe the event agenda, eligibility, rules, and outcomes..."
                  className="w-full px-3.5 py-2.5 text-sm border border-white/20 bg-black text-white placeholder:text-white/45 rounded-lg focus:outline-none focus:border-orange-500"
                />
              </div>

              {/* Dynamic Event Dates + Registration Deadline */}
              <div className="space-y-4">
                <div className="border border-white/15 rounded-xl bg-black p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wide text-white/80">
                        Event Dates *
                      </label>
                      <p className="text-[11px] text-white/60">
                        Add one date for a single-day event, or add any custom dates (e.g. two weekends = 4 days).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setFormState((p) => {
                          const last = p.eventDates.filter(Boolean).slice(-1)[0];
                          let nextVal = '';
                          if (last) {
                            const d = new Date(last);
                            if (!Number.isNaN(d.getTime())) {
                              d.setDate(d.getDate() + 1);
                              nextVal = toDateTimeLocalValue(d.toISOString());
                            }
                          }
                          return {
                            ...p,
                            eventDates: [...p.eventDates, nextVal],
                          };
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-orange-500/40 bg-orange-500/10 text-orange-500 hover:bg-orange-500/20 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Event Day
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {formState.eventDates.map((dateVal, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="text-xs font-mono text-white/60 w-12 shrink-0">
                          Day {idx + 1}
                        </span>
                        <input
                          type="datetime-local"
                          value={dateVal}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFormState((p) => {
                              const next = [...p.eventDates];
                              next[idx] = val;
                              return {
                                ...p,
                                eventDates: next,
                                eventDate: next[0] || '',
                              };
                            });
                          }}
                          className="flex-1 px-3 py-2 text-sm border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
                        />
                        {formState.eventDates.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setFormState((p) => {
                                const next = p.eventDates.filter((_, i) => i !== idx);
                                return {
                                  ...p,
                                  eventDates: next,
                                  eventDate: next[0] || '',
                                };
                              })
                            }
                            className="p-2 border border-white/20 rounded-lg text-white/60 hover:text-rose-300 hover:border-rose-400 cursor-pointer"
                            title="Remove day"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-white/80 mb-1.5">
                    Registration Deadline *
                  </label>
                  <input
                    type="datetime-local"
                    value={formState.registrationDeadline}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, registrationDeadline: e.target.value }))
                    }
                    className="w-full sm:max-w-sm px-3.5 py-2.5 text-sm border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              {/* Event Workflow Selection */}
              <div className="border border-white/15 rounded-xl bg-black p-4 space-y-3">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-white">
                    Event Workflow
                  </h3>
                  <p className="text-[11px] text-white/60 mt-0.5">
                    Choose whether this event uses standard attendance or the multi-stage recruitment pipeline.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label
                    className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      formState.workflowType === 'standard'
                        ? 'border-orange-500 bg-orange-500/10'
                        : 'border-white/15 bg-black hover:border-white/30'
                    }`}
                  >
                    <input
                      type="radio"
                      name="workflowType"
                      value="standard"
                      checked={formState.workflowType === 'standard'}
                      onChange={() => setFormState((p) => ({ ...p, workflowType: 'standard' }))}
                      className="accent-orange-500 mt-0.5"
                    />
                    <div>
                      <span className="block text-xs font-semibold text-white">
                        Standard Event
                      </span>
                      <span className="block text-[11px] text-white/60 mt-0.5">
                        One-time or daily attendance tracking &amp; check-ins.
                      </span>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      formState.workflowType === 'recruitment'
                        ? 'border-orange-500 bg-orange-500/10'
                        : 'border-white/15 bg-black hover:border-white/30'
                    }`}
                  >
                    <input
                      type="radio"
                      name="workflowType"
                      value="recruitment"
                      checked={formState.workflowType === 'recruitment'}
                      onChange={() => setFormState((p) => ({ ...p, workflowType: 'recruitment' }))}
                      className="accent-orange-500 mt-0.5"
                    />
                    <div>
                      <span className="block text-xs font-semibold text-white">
                        Standard Recruitment Process
                      </span>
                      <span className="block text-[11px] text-white/60 mt-0.5">
                        Aptitude screening, interview panels, selection &amp; fallout tracking.
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Attendance Configuration (Standard Events) */}
              {formState.workflowType === 'standard' && (
              <div className="border border-white/15 rounded-xl bg-black p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-white">
                      Attendance Configuration
                    </h3>
                    <p className="text-[11px] text-white/60 mt-0.5">
                      {computedDays > 1
                        ? `Multi-day event detected (${computedDays} days). Choose how organizers mark attendance.`
                        : 'Single-day event uses One-Time Attendance by default.'}
                    </p>
                  </div>
                  <Badge variant="dark">
                    {computedDays} {computedDays === 1 ? 'Day' : 'Days'}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label
                    className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      (computedDays <= 1 ? 'one_time' : formState.attendanceMode) === 'one_time'
                        ? 'border-orange-500 bg-orange-500/10'
                        : 'border-white/15 bg-black hover:border-white/25'
                    }`}
                  >
                    <input
                      type="radio"
                      name="attendanceMode"
                      value="one_time"
                      checked={(computedDays <= 1 ? 'one_time' : formState.attendanceMode) === 'one_time'}
                      onChange={() => setFormState((p) => ({ ...p, attendanceMode: 'one_time' }))}
                      className="accent-orange-500 mt-0.5"
                    />
                    <div>
                      <span className="block text-xs font-semibold text-white">
                        One-Time Attendance
                      </span>
                      <span className="block text-[11px] text-white/60 mt-0.5">
                        Student checks in once; valid for the entire event.
                      </span>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-3 p-3 rounded-lg border transition-colors ${
                      computedDays <= 1
                        ? 'border-white/5 bg-black opacity-50 cursor-not-allowed'
                        : formState.attendanceMode === 'daily'
                          ? 'border-orange-500 bg-orange-500/10 cursor-pointer'
                          : 'border-white/15 bg-black hover:border-white/25 cursor-pointer'
                    }`}
                  >
                    <input
                      type="radio"
                      name="attendanceMode"
                      value="daily"
                      disabled={computedDays <= 1}
                      checked={computedDays > 1 && formState.attendanceMode === 'daily'}
                      onChange={() => setFormState((p) => ({ ...p, attendanceMode: 'daily' }))}
                      className="accent-orange-500 mt-0.5"
                    />
                    <div>
                      <span className="block text-xs font-semibold text-white">
                        Daily Attendance
                      </span>
                      <span className="block text-[11px] text-white/60 mt-0.5">
                        Separate check-in &amp; history for each event day.
                      </span>
                    </div>
                  </label>
                </div>
              </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-white/80 mb-1.5">
                    Venue *
                  </label>
                  <input
                    type="text"
                    value={formState.venue}
                    onChange={(e) => setFormState((p) => ({ ...p, venue: e.target.value }))}
                    placeholder="e.g. Main Engineering Auditorium"
                    className="w-full px-3.5 py-2.5 text-sm border border-white/20 bg-black text-white placeholder:text-white/45 rounded-lg focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-white/80 mb-1.5">
                    Maximum Participants (0 = Unlimited)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formState.maxParticipants}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, maxParticipants: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 space-y-5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-white/80 mb-1.5">
                  Event Banner Image
                </label>

                <div className="aspect-[16/9] border border-white/15 rounded-xl bg-black overflow-hidden mb-3 flex items-center justify-center">
                  {formState.banner ? (
                    <img
                      src={formState.banner}
                      alt="Event banner preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-xs text-white/45">No banner image</span>
                  )}
                </div>

                <label className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium border border-white/15 rounded-lg bg-black text-white hover:border-orange-500 cursor-pointer mb-2">
                  <Upload className="h-3.5 w-3.5 text-orange-500" />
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
                  className="w-full px-3 py-2 text-xs border border-white/20 bg-black text-white placeholder:text-white/45 rounded-lg focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-white/80 mb-1.5">
                    Registration
                  </label>
                  <select
                    value={formState.registrationStatus}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, registrationStatus: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-white/20 rounded-lg bg-black text-white focus:outline-none focus:border-orange-500"
                  >
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-white/80 mb-1.5">
                    Event Status
                  </label>
                  <select
                    value={formState.eventStatus}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, eventStatus: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-white/20 rounded-lg bg-black text-white focus:outline-none focus:border-orange-500"
                  >
                    <option value="upcoming">Upcoming</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center justify-between px-3.5 py-2.5 border border-white/15 rounded-xl bg-black cursor-pointer">
                <div>
                  <span className="block text-xs font-semibold text-white">Feature in Hero</span>
                  <span className="block text-[11px] text-white/60">
                    Highlight on public homepage banner
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={formState.isFeatured}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, isFeatured: e.target.checked }))
                  }
                  className="accent-orange-500 h-4 w-4"
                />
              </label>
            </div>
          </div>

          <div className="pt-4 border-t border-white/15 flex justify-end">
            <Button variant="secondary" onClick={() => setActiveTab('builder')}>
              Next: Configure Registration Form &rarr;
            </Button>
          </div>
        </div>
      )}

      {/* TAB 2: DYNAMIC FORM BUILDER */}
      {activeTab === 'builder' && (
        <div className="space-y-4">
          <FormBuilder
            fields={formFields}
            onChange={setFormFields}
            onSaveForm={isEditing ? () => handleSave(null) : null}
            savingForm={saving}
          />
          <div className="flex justify-between pt-2">
            <Button variant="ghost" onClick={() => setActiveTab('details')}>
              &larr; Back: Event Details
            </Button>
            <Button variant="secondary" onClick={() => setActiveTab('registration')}>
              Next: Registration Configuration &rarr;
            </Button>
          </div>
        </div>
      )}

      {/* TAB 3: REGISTRATION CONFIGURATION */}
      {activeTab === 'registration' && (
        <div className="space-y-6">
          {/* A. WhatsApp Group Configuration */}
          <div className="bg-black border border-white/15 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <MessageCircle className="h-4 w-4 text-orange-500" />
                  A. WhatsApp Group Configuration
                </h2>
                <p className="text-xs text-white/60 mt-0.5">
                  Show a &ldquo;Join WhatsApp Group&rdquo; button on the confirmation screen after registration.
                </p>
              </div>
              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(formState.whatsappConfig?.enabled)}
                  onChange={(e) =>
                    setFormState((p) => ({
                      ...p,
                      whatsappConfig: { ...p.whatsappConfig, enabled: e.target.checked },
                    }))
                  }
                  className="accent-orange-500 h-4 w-4"
                />
                <span className="text-xs font-semibold text-white">
                  {formState.whatsappConfig?.enabled ? 'Enabled' : 'Disabled'}
                </span>
              </label>
            </div>

            {formState.whatsappConfig?.enabled && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-white/80 mb-1.5">
                  WhatsApp Group Invite Link *
                </label>
                <input
                  type="url"
                  value={formState.whatsappConfig.inviteLink}
                  onChange={(e) =>
                    setFormState((p) => ({
                      ...p,
                      whatsappConfig: { ...p.whatsappConfig, inviteLink: e.target.value },
                    }))
                  }
                  placeholder="https://chat.whatsapp.com/..."
                  className="w-full px-3.5 py-2.5 text-sm border border-white/20 bg-black text-white placeholder:text-white/40 rounded-lg focus:outline-none focus:border-orange-500"
                />
                <p className="text-[11px] text-white/50 mt-1">
                  Must be a valid HTTPS WhatsApp invite link (e.g. https://chat.whatsapp.com/AbCdEf123).
                </p>
              </div>
            )}
          </div>

          {/* B. Dynamic Registration Fees */}
          <div className="bg-black border border-white/15 rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white">
                  B. Dynamic Registration Fees
                </h2>
                <p className="text-xs text-white/60 mt-0.5">
                  Configure free registration or multiple Solo / Team pricing categories.
                </p>
              </div>

              <div className="inline-flex border border-white/20 rounded-lg overflow-hidden bg-black">
                <button
                  type="button"
                  onClick={() => setFormState((p) => ({ ...p, isPaid: false }))}
                  className={`px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                    !formState.isPaid
                      ? 'bg-orange-500 text-black'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  No (Free Registration)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFormState((p) => ({
                      ...p,
                      isPaid: true,
                      pricingCategories:
                        p.pricingCategories.length > 0
                          ? p.pricingCategories
                          : [
                              {
                                categoryId: `cat_${Date.now()}`,
                                entryType: 'solo',
                                name: 'Individual Entry',
                                minTeamSize: 1,
                                maxTeamSize: 1,
                                fee: 100,
                              },
                            ],
                    }))
                  }
                  className={`px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                    formState.isPaid
                      ? 'bg-orange-500 text-black'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  Yes (Paid Event)
                </button>
              </div>
            </div>

            {formState.isPaid && (
              <div className="space-y-4 pt-2 border-t border-white/15">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono uppercase tracking-wider text-white/65">
                    Pricing Categories ({formState.pricingCategories.length})
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setFormState((p) => ({
                        ...p,
                        pricingCategories: [
                          ...p.pricingCategories,
                          {
                            categoryId: `cat_${Date.now()}_${p.pricingCategories.length + 1}`,
                            entryType: 'solo',
                            name: '',
                            minTeamSize: 2,
                            maxTeamSize: 4,
                            fee: 0,
                          },
                        ],
                      }))
                    }
                  >
                    <Plus className="h-3.5 w-3.5 text-orange-500" />
                    Add Pricing Category
                  </Button>
                </div>

                {formState.pricingCategories.length === 0 ? (
                  <p className="text-xs text-white/50 border border-dashed border-white/15 rounded-xl p-4 text-center">
                    No pricing categories added. Click &ldquo;Add Pricing Category&rdquo; above.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {formState.pricingCategories.map((cat, idx) => (
                      <div
                        key={cat.categoryId || idx}
                        className="border border-white/15 rounded-xl p-4 bg-white/[0.02] space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono text-orange-400 font-semibold">
                            Category #{idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setFormState((p) => ({
                                ...p,
                                pricingCategories: p.pricingCategories.filter((_, i) => i !== idx),
                              }))
                            }
                            className="p-1.5 border border-white/15 rounded-lg text-white/60 hover:text-rose-400 hover:border-rose-500 cursor-pointer"
                            title="Delete category"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                          <div className="sm:col-span-3">
                            <label className="block text-[11px] font-medium text-white/70 mb-1">
                              Entry Type
                            </label>
                            <select
                              value={cat.entryType}
                              onChange={(e) => {
                                const nextType = e.target.value;
                                setFormState((p) => ({
                                  ...p,
                                  pricingCategories: p.pricingCategories.map((item, i) =>
                                    i === idx
                                      ? {
                                          ...item,
                                          entryType: nextType,
                                          minTeamSize:
                                            nextType === 'team'
                                              ? Math.max(2, Number(item.minTeamSize) || 2)
                                              : nextType === 'duo'
                                                ? 2
                                                : 1,
                                          maxTeamSize:
                                            nextType === 'team'
                                              ? Math.max(2, Number(item.maxTeamSize) || 4)
                                              : nextType === 'duo'
                                                ? 2
                                                : 1,
                                        }
                                      : item
                                  ),
                                }));
                              }}
                              className="w-full px-3 py-2 text-xs border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
                            >
                              <option value="solo">Solo</option>
                              <option value="duo">Duo</option>
                              <option value="team">Team</option>
                            </select>
                          </div>

                          <div className={cat.entryType === 'team' ? 'sm:col-span-4' : 'sm:col-span-6'}>
                            <label className="block text-[11px] font-medium text-white/70 mb-1">
                              Category Name *
                            </label>
                            <input
                              type="text"
                              value={cat.name}
                              onChange={(e) =>
                                setFormState((p) => ({
                                  ...p,
                                  pricingCategories: p.pricingCategories.map((item, i) =>
                                    i === idx ? { ...item, name: e.target.value } : item
                                  ),
                                }))
                              }
                              placeholder={cat.entryType === 'team' ? 'e.g. Squad Pass' : 'e.g. Solo Pass'}
                              className="w-full px-3 py-2 text-xs border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
                            />
                          </div>

                          {cat.entryType === 'team' && (
                            <>
                              <div className="sm:col-span-1">
                                <label className="block text-[11px] font-medium text-white/70 mb-1">
                                  Min
                                </label>
                                <input
                                  type="number"
                                  min="1"
                                  value={cat.minTeamSize}
                                  onChange={(e) =>
                                    setFormState((p) => ({
                                      ...p,
                                      pricingCategories: p.pricingCategories.map((item, i) =>
                                        i === idx ? { ...item, minTeamSize: e.target.value } : item
                                      ),
                                    }))
                                  }
                                  className="w-full px-2.5 py-2 text-xs font-mono border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
                                />
                              </div>
                              <div className="sm:col-span-1">
                                <label className="block text-[11px] font-medium text-white/70 mb-1">
                                  Max
                                </label>
                                <input
                                  type="number"
                                  min="1"
                                  value={cat.maxTeamSize}
                                  onChange={(e) =>
                                    setFormState((p) => ({
                                      ...p,
                                      pricingCategories: p.pricingCategories.map((item, i) =>
                                        i === idx ? { ...item, maxTeamSize: e.target.value } : item
                                      ),
                                    }))
                                  }
                                  className="w-full px-2.5 py-2 text-xs font-mono border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
                                />
                              </div>
                            </>
                          )}

                          <div className="sm:col-span-3">
                            <label className="block text-[11px] font-medium text-white/70 mb-1">
                              Fee (₹) *
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={cat.fee}
                              onChange={(e) =>
                                setFormState((p) => ({
                                  ...p,
                                  pricingCategories: p.pricingCategories.map((item, i) =>
                                    i === idx ? { ...item, fee: e.target.value } : item
                                  ),
                                }))
                              }
                              placeholder="0"
                              className="w-full px-3 py-2 text-xs font-mono border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* C. Automated Confirmation Email Configuration */}
          <div className="bg-black border border-white/15 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Mail className="h-4 w-4 text-orange-500" />
                  C. Confirmation Email Configuration
                </h2>
                <p className="text-xs text-white/60 mt-0.5">
                  Automatically email confirmed participants their Registration ID, embedded QR pass, Receipt PDF, and WhatsApp link.
                </p>
              </div>
              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(formState.emailConfig?.enabled)}
                  onChange={(e) =>
                    setFormState((p) => ({
                      ...p,
                      emailConfig: { ...p.emailConfig, enabled: e.target.checked },
                    }))
                  }
                  className="accent-orange-500 h-4 w-4"
                />
                <span className="text-xs font-semibold text-white">
                  {formState.emailConfig?.enabled ? 'Enabled' : 'Disabled'}
                </span>
              </label>
            </div>

            {formState.emailConfig?.enabled && (
              <div className="space-y-4 pt-2 border-t border-white/10">
                <div className="flex flex-wrap gap-6">
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-white/85 select-none">
                    <input
                      type="checkbox"
                      checked={formState.emailConfig.includeQrPass !== false}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          emailConfig: { ...p.emailConfig, includeQrPass: e.target.checked },
                        }))
                      }
                      className="accent-orange-500 h-4 w-4"
                    />
                    Include Embedded QR Pass Image
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-white/85 select-none">
                    <input
                      type="checkbox"
                      checked={formState.emailConfig.includeReceiptPdf !== false}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          emailConfig: { ...p.emailConfig, includeReceiptPdf: e.target.checked },
                        }))
                      }
                      className="accent-orange-500 h-4 w-4"
                    />
                    Attach Receipt PDF
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-white/80 mb-1.5">
                    Custom Email Note (Optional)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={formState.emailConfig.customMessage || ''}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        emailConfig: { ...p.emailConfig, customMessage: e.target.value },
                      }))
                    }
                    placeholder="e.g. Please bring your college ID card and laptop charger. Reporting time is 9:00 AM."
                    className="w-full px-3.5 py-2.5 text-sm border border-white/20 bg-black text-white placeholder:text-white/40 rounded-lg focus:outline-none focus:border-orange-500"
                  />
                </div>

                <p className="text-[11px] text-white/50">
                  Requires SMTP credentials (<code className="font-mono text-orange-400">SMTP_HOST</code>,{' '}
                  <code className="font-mono text-orange-400">SMTP_USER</code>,{' '}
                  <code className="font-mono text-orange-400">SMTP_PASS</code>) configured in{' '}
                  <code className="font-mono">backend/.env</code>. Registration still succeeds cleanly if SMTP is not set up yet.
                </p>
              </div>
            )}
          </div>

          {/* D. Registration Closed Message Configuration */}
          <div className="bg-black border border-white/15 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Lock className="h-4 w-4 text-orange-500" />
                D. Registration Closed Configuration
              </h2>
              <p className="text-xs text-white/60 mt-0.5">
                Customize the message shown to students when registration for this event is closed.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-white/80 mb-1.5">
                Registration Closed Message
              </label>
              <textarea
                rows={2}
                value={formState.registrationClosedMessage}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, registrationClosedMessage: e.target.value }))
                }
                placeholder="Registrations for this event are currently closed."
                className="w-full px-3.5 py-2.5 text-sm border border-white/20 bg-black text-white placeholder:text-white/40 rounded-lg focus:outline-none focus:border-orange-500"
              />
            </div>
          </div>

          <div className="flex justify-between pt-2">
            <Button variant="ghost" onClick={() => setActiveTab('builder')}>
              &larr; Back: Form Builder
            </Button>
            <Button variant="secondary" onClick={() => setActiveTab('preview')}>
              Next: Preview Before Publishing &rarr;
            </Button>
          </div>
        </div>
      )}

      {/* TAB 4: PREVIEW BEFORE PUBLISHING */}
      {activeTab === 'preview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-black border border-white/15 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-black border-b border-white/15 text-[11px] font-mono uppercase tracking-wider text-white/60">
              Event Card &amp; Details Preview
            </div>
            {formState.banner && (
              <div className="aspect-[16/9] bg-black border-b border-white/15">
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
              <p className="text-sm text-white/60 whitespace-pre-line">
                {formState.description || 'Event description will appear here.'}
              </p>
              <div className="pt-3 border-t border-white/15 space-y-2 text-xs text-white/80">
                <div className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-orange-500" />
                  <span>{formatDateTime(formState.eventDate)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-orange-400" />
                  <span>{formState.venue || 'Venue TBD'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="h-3.5 w-3.5 text-orange-500" />
                  <span>
                    {Number(formState.maxParticipants) > 0
                      ? `${formState.maxParticipants} max participants`
                      : 'Unlimited capacity'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-black border border-white/15 rounded-xl overflow-hidden">
            <div className="px-6 py-3 bg-black border-b border-white/15 flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase tracking-wider text-white/60">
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

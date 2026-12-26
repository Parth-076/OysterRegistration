import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, CheckCircle2, MapPin, AlertTriangle, RotateCw, MessageCircle, Users } from 'lucide-react';
import { fetchEventBySlugOrId } from '../../services/eventService';
import { submitEventRegistration } from '../../services/registrationService';
import { getErrorMessage } from '../../services/api';
import { formatDateTime, isEventRegistrationOpen } from '../../utils/dateUtils';
import FormRenderer from '../../components/form/FormRenderer';

function DarkClubWrapper({ children }) {
  return (
    <div className="min-h-screen bg-black text-[#f0eff4] relative overflow-x-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(ellipse 90% 55% at 50% 0%, rgba(245, 166, 35, 0.08) 0%, rgba(233, 30, 140, 0.04) 45%, transparent 80%)',
        }}
      />
      <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="flex items-center gap-2.5 mb-8">
          <img src="/logo4.png" alt="Oyster Kode Club" className="w-8 h-8 object-contain" />
          <span
            className="text-xs font-extrabold uppercase tracking-[0.1em] bg-clip-text text-transparent"
            style={{
              backgroundImage: 'linear-gradient(135deg, #f5a623 0%, #f0603a 50%, #e91e8c 100%)',
            }}
          >
            Oyster Kode Club
          </span>
        </div>
        {children}
      </div>
    </div>
  );
}

function DarkErrorBox({ message, onRetry }) {
  return (
    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3.5 flex items-center justify-between gap-4 text-sm text-rose-200">
      <div className="flex items-center gap-2.5">
        <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-white/15 bg-[#1c1c21] text-white hover:border-[#f5a623] transition-colors shrink-0 cursor-pointer"
        >
          <RotateCw className="h-3.5 w-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}

export default function EventRegisterPage() {
  const { slug } = useParams();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [confirmation, setConfirmation] = useState(null);
  const [selectedCatId, setSelectedCatId] = useState('');
  const [teamSize, setTeamSize] = useState(2);

  const loadEvent = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await fetchEventBySlugOrId(slug);
      setEvent(data);
      if (data?.isPaid && Array.isArray(data.pricingCategories) && data.pricingCategories.length > 0) {
        const first = data.pricingCategories[0];
        setSelectedCatId(first.categoryId);
        setTeamSize(
          first.entryType === 'team' ? first.minTeamSize || 2 : first.entryType === 'duo' ? 2 : 1
        );
      }
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Unable to load registration form.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvent();
  }, [slug]);

  const selectedCategory =
    event?.isPaid && Array.isArray(event.pricingCategories)
      ? event.pricingCategories.find((c) => c.categoryId === selectedCatId) ||
        event.pricingCategories[0] ||
        null
      : null;

  const handleRegistrationSubmit = async (answers, filesMap) => {
    setSubmitting(true);
    setSubmitError('');
    setFieldErrors({});

    try {
      const extra = {};
      if (event?.isPaid && selectedCategory) {
        extra.pricingCategoryId = selectedCategory.categoryId;
        extra.teamSize =
          selectedCategory.entryType === 'team'
            ? teamSize
            : selectedCategory.entryType === 'duo'
              ? 2
              : 1;
      }
      const reg = await submitEventRegistration(event._id, answers, filesMap, extra);
      setConfirmation(reg);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSubmitError(getErrorMessage(err, 'Could not submit registration.'));
      if (err?.response?.data?.errors) {
        setFieldErrors(err.response.data.errors);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <DarkClubWrapper>
        <div className="rounded-2xl border border-neutral-800 bg-black p-12 flex flex-col items-center justify-center gap-3 text-sm text-zinc-400">
          <div className="h-6 w-6 rounded-full border-2 border-white/20 border-t-[#f5a623] animate-spin" />
          <span>Loading registration form...</span>
        </div>
      </DarkClubWrapper>
    );
  }

  if (loadError || !event) {
    return (
      <DarkClubWrapper>
        <div className="space-y-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-400 hover:text-[#f5a623] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Events
          </Link>
          <DarkErrorBox message={loadError || 'Event not found.'} onRetry={loadEvent} />
        </div>
      </DarkClubWrapper>
    );
  }

  const regState = isEventRegistrationOpen(event);

  if (confirmation) {
    return (
      <DarkClubWrapper>
        <div className="rounded-2xl border border-neutral-800 bg-black p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="flex items-center gap-3.5">
            <div
              className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0 text-white shadow-[0_4px_16px_rgba(245,166,35,0.35)]"
              style={{
                background: 'linear-gradient(135deg, #f5a623 0%, #f0603a 50%, #e91e8c 100%)',
              }}
            >
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xs font-mono uppercase tracking-widest text-[#f5a623]">
                Registration Confirmed
              </span>
              <h1 className="text-2xl font-bold text-white">You&rsquo;re registered!</h1>
            </div>
          </div>

          <p className="text-sm text-zinc-300 leading-relaxed">
            Your registration for <strong className="text-white">{event.title}</strong> has been
            recorded. Save your registration reference ID below.
          </p>

          <div className="bg-[#1c1c21] border border-white/10 rounded-xl p-4 sm:p-5 space-y-3 text-sm">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 border-b border-white/10 pb-2.5">
              <span className="text-xs sm:text-sm text-zinc-400">Registration ID</span>
              <span className="font-mono font-bold text-[#f5a623] break-all">
                {confirmation.registrationCode}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 border-b border-white/10 pb-2.5 sm:border-b-0 sm:pb-0">
              <span className="text-xs sm:text-sm text-zinc-400">Participant</span>
              <span className="font-medium text-white break-words">{confirmation.studentName}</span>
            </div>
            {confirmation.email && (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 border-b border-white/10 pb-2.5 sm:border-b-0 sm:pb-0">
                <span className="text-xs sm:text-sm text-zinc-400">Email</span>
                <span className="font-medium text-white break-all sm:text-right">
                  {confirmation.email}
                </span>
              </div>
            )}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 border-b border-white/10 pb-2.5 sm:border-b-0 sm:pb-0">
              <span className="text-xs sm:text-sm text-zinc-400">Status</span>
              <span className="self-start sm:self-auto px-2.5 py-0.5 text-xs font-semibold uppercase rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                {confirmation.registrationStatus}
              </span>
            </div>
            {confirmation.isPaidRegistration && (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 border-b border-white/10 pb-2.5 sm:border-b-0 sm:pb-0">
                <span className="text-xs sm:text-sm text-zinc-400">Category &amp; Fee</span>
                <span className="font-medium text-[#f5a623]">
                  {confirmation.pricingCategoryName} (
                  {confirmation.entryType === 'team'
                    ? `Team of ${confirmation.teamSize}`
                    : confirmation.entryType === 'duo'
                      ? 'Duo'
                      : 'Solo'}
                  ) — ₹{confirmation.feeAmount}
                </span>
              </div>
            )}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 border-b border-white/10 pb-2.5 sm:border-b-0 sm:pb-0">
              <span className="text-xs sm:text-sm text-zinc-400">Event Date</span>
              <span className="font-medium text-white">{formatDateTime(event.eventDate)}</span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <span className="text-xs sm:text-sm text-zinc-400">Venue</span>
              <span className="font-medium text-white break-words">{event.venue}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-2">
            {confirmation.event?.whatsappConfig?.enabled &&
              confirmation.event?.whatsappConfig?.inviteLink && (
                <a
                  href={confirmation.event.whatsappConfig.inviteLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-emerald-500 text-black hover:bg-emerald-400 transition-colors text-center"
                >
                  <MessageCircle className="h-4 w-4" />
                  Join WhatsApp Group
                </a>
              )}
            <Link
              to={`/events/${event.slug}`}
              className="px-4 py-2.5 text-sm font-medium border border-white/15 bg-[#1c1c21] rounded-xl text-white hover:border-[#f5a623] transition-colors text-center"
            >
              Back to Event
            </Link>
            <Link
              to="/"
              className="px-5 py-2.5 text-sm font-semibold rounded-xl text-white transition-opacity hover:opacity-90 text-center"
              style={{
                background: 'linear-gradient(135deg, #f5a623 0%, #f0603a 50%, #e91e8c 100%)',
              }}
            >
              Explore More Events
            </Link>
          </div>
        </div>
      </DarkClubWrapper>
    );
  }

  return (
    <DarkClubWrapper>
      <Link
        to={`/events/${event.slug}`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400 hover:text-[#f5a623] transition-colors mb-6"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Event Details
      </Link>

      <div className="rounded-2xl border border-neutral-800 bg-black overflow-hidden shadow-2xl">
        <div className="p-6 sm:p-8 border-b border-neutral-800 bg-black">
          <div className="flex flex-wrap items-center gap-2.5 mb-3">
            <span className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider rounded-full bg-[#f5a623]/12 text-[#f5a623] border border-[#f5a623]/30">
              Event Registration
            </span>
            {!regState.open && (
              <span className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30">
                {regState.reason}
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            {event.title}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-5 text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#f5a623]" />
              {formatDateTime(event.eventDate)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#e91e8c]" />
              {event.venue}
            </span>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {!regState.open ? (
            <DarkErrorBox
              message={
                event.registrationStatus === 'closed' && event.registrationClosedMessage
                  ? event.registrationClosedMessage
                  : `Registrations cannot be submitted right now: ${regState.reason}.`
              }
            />
          ) : (
            <>
              {submitError && <DarkErrorBox message={submitError} />}

              {event.isPaid && event.pricingCategories?.length > 0 && (
                <div className="rounded-xl border border-white/15 bg-[#141417] p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Select Registration Category &amp; Fee
                      </h3>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Choose your entry type to calculate the applicable registration fee.
                      </p>
                    </div>
                    {selectedCategory && (
                      <span className="px-3 py-1 rounded-lg bg-[#f5a623]/15 border border-[#f5a623]/40 text-[#f5a623] font-mono text-sm font-bold">
                        Total Fee: ₹{selectedCategory.fee}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {event.pricingCategories.map((cat) => {
                      const active = selectedCategory?.categoryId === cat.categoryId;
                      return (
                        <button
                          key={cat.categoryId}
                          type="button"
                          onClick={() => {
                            setSelectedCatId(cat.categoryId);
                            setTeamSize(
                              cat.entryType === 'team'
                                ? cat.minTeamSize || 2
                                : cat.entryType === 'duo'
                                  ? 2
                                  : 1
                            );
                          }}
                          className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                            active
                              ? 'border-[#f5a623] bg-[#f5a623]/10'
                              : 'border-white/15 bg-black hover:border-white/30'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-white">{cat.name}</span>
                            <span className="font-mono text-sm font-bold text-[#f5a623]">
                              ₹{cat.fee}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-xs text-zinc-400">
                            <Users className="h-3.5 w-3.5 text-[#f5a623]" />
                            <span>
                              {cat.entryType === 'team'
                                ? `Team (${cat.minTeamSize}–${cat.maxTeamSize} members)`
                                : cat.entryType === 'duo'
                                  ? 'Duo Entry (2 members)'
                                  : 'Solo Entry (1 member)'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {selectedCategory?.entryType === 'team' && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-white/10">
                      <label className="text-xs font-medium text-zinc-300">
                        Team Size ({selectedCategory.minTeamSize} to {selectedCategory.maxTeamSize}{' '}
                        members)
                      </label>
                      <input
                        type="number"
                        min={selectedCategory.minTeamSize}
                        max={selectedCategory.maxTeamSize}
                        value={teamSize}
                        onChange={(e) => setTeamSize(Number(e.target.value))}
                        className="w-full sm:w-28 px-3 py-1.5 text-sm font-mono border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-[#f5a623]"
                      />
                    </div>
                  )}
                </div>
              )}

              <FormRenderer
                fields={event.formFields || []}
                onSubmit={handleRegistrationSubmit}
                externalErrors={fieldErrors}
                submitting={submitting}
                submitLabel="Complete Registration"
                theme="dark"
              />
            </>
          )}
        </div>
      </div>
    </DarkClubWrapper>
  );
}

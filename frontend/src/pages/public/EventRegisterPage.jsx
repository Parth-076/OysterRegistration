import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, CheckCircle2, MapPin } from 'lucide-react';
import { fetchEventBySlugOrId } from '../../services/eventService';
import { submitEventRegistration } from '../../services/registrationService';
import { getErrorMessage } from '../../services/api';
import { formatDateTime, isEventRegistrationOpen } from '../../utils/dateUtils';
import FormRenderer from '../../components/form/FormRenderer';
import LoadingState from '../../components/common/LoadingState';
import ErrorBanner from '../../components/common/ErrorBanner';
import Badge from '../../components/common/Badge';

export default function EventRegisterPage() {
  const { slug } = useParams();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [confirmation, setConfirmation] = useState(null);

  const loadEvent = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await fetchEventBySlugOrId(slug);
      setEvent(data);
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Unable to load registration form.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvent();
  }, [slug]);

  const handleRegistrationSubmit = async (answers, filesMap) => {
    setSubmitting(true);
    setSubmitError('');
    setFieldErrors({});

    try {
      const reg = await submitEventRegistration(event._id, answers, filesMap);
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
      <div className="max-w-3xl mx-auto px-4 py-16">
        <LoadingState label="Loading registration form..." />
      </div>
    );
  }

  if (loadError || !event) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 space-y-4">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-neutral-600 hover:text-black">
          <ArrowLeft className="h-4 w-4" />
          Back to Events
        </Link>
        <ErrorBanner message={loadError || 'Event not found.'} onRetry={loadEvent} />
      </div>
    );
  }

  const regState = isEventRegistrationOpen(event);

  if (confirmation) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-14">
        <div className="bg-white border border-black rounded-md p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 bg-black text-white rounded-md flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xs font-mono uppercase tracking-widest text-neutral-500">
                Registration Confirmed
              </span>
              <h1 className="text-2xl font-bold text-black">You’re registered!</h1>
            </div>
          </div>

          <p className="text-sm text-neutral-600 leading-relaxed">
            Your registration for <strong className="text-black">{event.title}</strong> has been
            recorded. Save your registration reference ID below.
          </p>

          <div className="bg-neutral-50 border border-neutral-200 rounded-md p-5 space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-2.5">
              <span className="text-neutral-500">Registration ID</span>
              <span className="font-mono font-bold text-black">{confirmation.registrationCode}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-500">Participant</span>
              <span className="font-medium text-black">{confirmation.studentName}</span>
            </div>
            {confirmation.email && (
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">Email</span>
                <span className="font-medium text-black">{confirmation.email}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-neutral-500">Status</span>
              <Badge variant="solid">{confirmation.registrationStatus}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-500">Event Date</span>
              <span className="font-medium text-black">{formatDateTime(event.eventDate)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-500">Venue</span>
              <span className="font-medium text-black">{event.venue}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              to={`/events/${event.slug}`}
              className="px-4 py-2.5 text-sm font-medium border border-neutral-300 rounded-md text-black hover:border-black"
            >
              Back to Event
            </Link>
            <Link
              to="/"
              className="px-4 py-2.5 text-sm font-medium bg-black text-white rounded-md hover:bg-neutral-800"
            >
              Explore More Events
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <Link
        to={`/events/${event.slug}`}
        className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-neutral-600 hover:text-black mb-6"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Event Details
      </Link>

      <div className="bg-white border border-neutral-200 rounded-md overflow-hidden">
        <div className="bg-black text-white p-6 sm:p-8 border-b border-neutral-800">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <Badge variant="outline" className="border-neutral-700 bg-neutral-900 text-white">
              Event Registration
            </Badge>
            {!regState.open && <Badge variant="dashed">{regState.reason}</Badge>}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{event.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-5 text-xs text-neutral-300">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-neutral-400" />
              {formatDateTime(event.eventDate)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-neutral-400" />
              {event.venue}
            </span>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {!regState.open ? (
            <ErrorBanner
              message={`Registrations cannot be submitted right now: ${regState.reason}.`}
            />
          ) : (
            <>
              {submitError && <ErrorBanner message={submitError} />}
              <FormRenderer
                fields={event.formFields || []}
                onSubmit={handleRegistrationSubmit}
                externalErrors={fieldErrors}
                submitting={submitting}
                submitLabel="Complete Registration"
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

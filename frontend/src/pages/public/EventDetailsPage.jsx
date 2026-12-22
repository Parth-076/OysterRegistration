import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Calendar, Clock, MapPin, Users, ArrowLeft, ArrowRight, FileCheck } from 'lucide-react';
import { fetchEventBySlugOrId } from '../../services/eventService';
import { getErrorMessage } from '../../services/api';
import { formatDateTime, isEventRegistrationOpen } from '../../utils/dateUtils';
import Badge from '../../components/common/Badge';
import LoadingState from '../../components/common/LoadingState';
import ErrorBanner from '../../components/common/ErrorBanner';

export default function EventDetailsPage() {
  const { slug } = useParams();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadEvent = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchEventBySlugOrId(slug);
      setEvent(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load event details.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvent();
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16">
        <LoadingState label="Loading event details..." />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 space-y-4">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-neutral-600 hover:text-black">
          <ArrowLeft className="h-4 w-4" />
          Back to Events
        </Link>
        <ErrorBanner message={error || 'Event not found.'} onRetry={loadEvent} />
      </div>
    );
  }

  const regState = isEventRegistrationOpen(event);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-neutral-600 hover:text-black mb-6"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All Events
      </Link>

      <div className="bg-white border border-neutral-200 rounded-md overflow-hidden">
        {event.banner && (
          <div className="aspect-[21/9] bg-neutral-100 border-b border-neutral-200 overflow-hidden">
            <img
              src={event.banner}
              alt={event.title}
              className="w-full h-full object-cover grayscale contrast-110"
            />
          </div>
        )}

        <div className="p-6 sm:p-10">
          <div className="flex flex-wrap items-center gap-2.5 mb-4">
            <Badge variant={regState.open ? 'solid' : 'outline'}>
              {regState.open ? 'Registration Open' : regState.reason}
            </Badge>
            <Badge variant="subtle">{event.eventStatus}</Badge>
          </div>

          <h1 className="text-2xl sm:text-4xl font-bold text-black tracking-tight">
            {event.title}
          </h1>

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-6">
              <div>
                <h2 className="text-xs font-mono uppercase tracking-widest text-neutral-500 mb-2">
                  About This Event
                </h2>
                <p className="text-sm sm:text-base text-neutral-700 leading-relaxed whitespace-pre-line">
                  {event.description}
                </p>
              </div>

              <div className="border-t border-neutral-200 pt-5">
                <h3 className="text-xs font-mono uppercase tracking-widest text-neutral-500 mb-2">
                  Registration Requirements
                </h3>
                <p className="text-sm text-neutral-600 inline-flex items-center gap-2">
                  <FileCheck className="h-4 w-4 text-black shrink-0" />
                  <span>
                    This event has a custom registration form with{' '}
                    <strong className="text-black">{event.formFields?.length || 0}</strong>{' '}
                    configured field{(event.formFields?.length || 0) === 1 ? '' : 's'}.
                  </span>
                </p>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="bg-neutral-50 border border-neutral-200 rounded-md p-6 space-y-5">
                <h2 className="text-xs font-mono uppercase tracking-widest text-neutral-500">
                  Schedule & Capacity
                </h2>

                <div className="space-y-4 text-sm">
                  <div className="flex items-start gap-3">
                    <Calendar className="h-4 w-4 text-black shrink-0 mt-0.5" />
                    <div>
                      <span className="block text-xs text-neutral-500">Event Date & Time</span>
                      <span className="font-medium text-black">{formatDateTime(event.eventDate)}</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Clock className="h-4 w-4 text-black shrink-0 mt-0.5" />
                    <div>
                      <span className="block text-xs text-neutral-500">Registration Deadline</span>
                      <span className="font-medium text-black">
                        {formatDateTime(event.registrationDeadline)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <MapPin className="h-4 w-4 text-black shrink-0 mt-0.5" />
                    <div>
                      <span className="block text-xs text-neutral-500">Venue</span>
                      <span className="font-medium text-black">{event.venue}</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Users className="h-4 w-4 text-black shrink-0 mt-0.5" />
                    <div>
                      <span className="block text-xs text-neutral-500">Availability</span>
                      {event.maxParticipants > 0 ? (
                        <span className="font-medium text-black">
                          {event.availableSeats ?? event.maxParticipants} of {event.maxParticipants}{' '}
                          seats remaining
                        </span>
                      ) : (
                        <span className="font-medium text-black">
                          Unlimited ({event.registrationCount || 0} registered)
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  {regState.open ? (
                    <Link
                      to={`/events/${event.slug}/register`}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-black text-white text-sm font-semibold rounded-md hover:bg-neutral-800 transition-colors"
                    >
                      Register Now
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="w-full px-5 py-3 bg-neutral-200 text-neutral-500 text-sm font-semibold rounded-md cursor-not-allowed"
                    >
                      {regState.reason}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

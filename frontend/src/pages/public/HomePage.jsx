import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, ArrowRight, Search, Terminal, Layers, Users } from 'lucide-react';
import { fetchEvents } from '../../services/eventService';
import { getErrorMessage } from '../../services/api';
import { formatDate, isEventRegistrationOpen } from '../../utils/dateUtils';
import EventCard from '../../components/public/EventCard';
import Badge from '../../components/common/Badge';
import LoadingState from '../../components/common/LoadingState';
import ErrorBanner from '../../components/common/ErrorBanner';
import EmptyState from '../../components/common/EmptyState';

export default function HomePage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('upcoming');
  const [search, setSearch] = useState('');

  const loadEvents = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchEvents();
      setEvents(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load events.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  const heroEvent = useMemo(() => {
    const featured = events.find((e) => e.isFeatured && e.eventStatus === 'upcoming');
    if (featured) return featured;
    const nextUpcoming = events.find((e) => e.eventStatus === 'upcoming');
    return nextUpcoming || events[0] || null;
  }, [events]);

  const filteredEvents = useMemo(() => {
    return events.filter((evt) => {
      if (statusFilter !== 'all' && evt.eventStatus !== statusFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          evt.title.toLowerCase().includes(q) ||
          evt.venue.toLowerCase().includes(q) ||
          evt.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [events, statusFilter, search]);

  const heroRegState = heroEvent ? isEventRegistrationOpen(heroEvent) : { open: false };

  return (
    <div>
      {/* HERO SECTION */}
      <section className="bg-black text-white border-b border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          {heroEvent ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-7 space-y-6">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="px-2.5 py-1 text-[11px] font-mono uppercase tracking-widest bg-white text-black rounded-xs">
                    {heroEvent.isFeatured ? 'Featured Event' : 'Upcoming Event'}
                  </span>
                  <span className="text-xs font-mono text-neutral-400 uppercase tracking-wider">
                    {heroRegState.open ? 'Registrations Open' : heroRegState.reason}
                  </span>
                </div>

                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.1] text-white">
                  {heroEvent.title}
                </h1>

                <p className="text-base text-neutral-300 leading-relaxed max-w-2xl">
                  {heroEvent.description}
                </p>

                <div className="flex flex-wrap items-center gap-6 text-sm text-neutral-300 pt-1">
                  <span className="inline-flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-neutral-400" />
                    {formatDate(heroEvent.eventDate)}
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-neutral-400" />
                    {heroEvent.venue}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {heroRegState.open ? (
                    <Link
                      to={`/events/${heroEvent.slug}/register`}
                      className="inline-flex items-center gap-2 px-6 py-3 bg-white text-black text-sm font-semibold rounded-md hover:bg-neutral-200 transition-colors"
                    >
                      Register Now
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <Link
                      to={`/events/${heroEvent.slug}`}
                      className="inline-flex items-center gap-2 px-6 py-3 bg-white text-black text-sm font-semibold rounded-md hover:bg-neutral-200 transition-colors"
                    >
                      View Event Details
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  )}

                  <Link
                    to={`/events/${heroEvent.slug}`}
                    className="inline-flex items-center gap-2 px-5 py-3 border border-neutral-700 text-white text-sm font-medium rounded-md hover:border-white transition-colors"
                  >
                    Event Details
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="aspect-[4/3] rounded-md overflow-hidden border border-neutral-800 bg-neutral-900">
                  {heroEvent.banner ? (
                    <img
                      src={heroEvent.banner}
                      alt={heroEvent.title}
                      className="w-full h-full object-cover grayscale contrast-125"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-8 text-center">
                      <span className="font-mono text-xs uppercase tracking-widest text-neutral-500">
                        {heroEvent.title}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="max-w-3xl space-y-5 py-6">
              <Badge variant="outline" className="border-neutral-700 bg-neutral-900 text-white">
                Campus Technical Collective
              </Badge>
              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight leading-tight">
                Engineering, Design & Technical Workshops.
              </h1>
              <p className="text-base text-neutral-300 leading-relaxed">
                Explore upcoming club sessions, competitions, and hands-on workshops. Select any
                event below to review schedules and submit your registration.
              </p>
              <a
                href="#events"
                className="inline-flex items-center gap-2 px-6 py-3 bg-white text-black text-sm font-semibold rounded-md hover:bg-neutral-200 transition-colors"
              >
                Browse Events
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          )}
        </div>
      </section>

      {/* EVENTS LISTING SECTION */}
      <section id="events" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-neutral-500 mb-1.5">
              Event Calendar
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-black tracking-tight">
              Upcoming & Club Events
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search events or venue..."
                className="pl-9 pr-3 py-2 text-sm border border-neutral-300 rounded-md bg-white text-black focus:outline-none focus:border-black w-full sm:w-64"
              />
            </div>

            <div className="inline-flex border border-neutral-300 rounded-md overflow-hidden bg-white">
              {[
                { key: 'upcoming', label: 'Upcoming' },
                { key: 'all', label: 'All' },
                { key: 'completed', label: 'Past' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                    statusFilter === tab.key
                      ? 'bg-black text-white'
                      : 'text-neutral-600 hover:text-black hover:bg-neutral-50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <LoadingState label="Loading club events..." />
        ) : error ? (
          <ErrorBanner message={error} onRetry={loadEvents} />
        ) : filteredEvents.length === 0 ? (
          <EmptyState
            title="No events match your filter"
            description="Check back soon for new workshops, hackathons, and technical sessions."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredEvents.map((event) => (
              <EventCard key={event._id} event={event} />
            ))}
          </div>
        )}
      </section>

      {/* ABOUT THE CLUB SECTION */}
      <section id="about" className="bg-neutral-50 border-t border-neutral-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-mono uppercase tracking-widest text-neutral-500 mb-1.5">
              About the Society
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-black tracking-tight">
              Built by students for practical technical craft.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-neutral-600 leading-relaxed">
              APEX Society brings together engineers, designers, and researchers across campus
              departments to collaborate on open-source software, hardware systems, and design reviews.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white border border-neutral-200 rounded-md p-6 space-y-3">
              <div className="h-9 w-9 border border-neutral-300 rounded-md flex items-center justify-center">
                <Terminal className="h-4 w-4 text-black" />
              </div>
              <h3 className="text-base font-semibold text-black">Technical Bootcamps</h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Structured hands-on sessions covering systems programming, full-stack web
                engineering, cloud deployment, and security fundamentals.
              </p>
            </div>

            <div className="bg-white border border-neutral-200 rounded-md p-6 space-y-3">
              <div className="h-9 w-9 border border-neutral-300 rounded-md flex items-center justify-center">
                <Layers className="h-4 w-4 text-black" />
              </div>
              <h3 className="text-base font-semibold text-black">Flagship Hackathons</h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Semester-wide team sprints judged on engineering rigor, usability, and working
                deployments with mentorship from senior alumni.
              </p>
            </div>

            <div className="bg-white border border-neutral-200 rounded-md p-6 space-y-3">
              <div className="h-9 w-9 border border-neutral-300 rounded-md flex items-center justify-center">
                <Users className="h-4 w-4 text-black" />
              </div>
              <h3 className="text-base font-semibold text-black">Cross-Department Guilds</h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Open to students across Computer Science, IT, Electronics, Mechanical, Civil, and
                Design cohorts with weekly lab hours.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { fetchEvents } from '../../services/eventService';
import { getErrorMessage } from '../../services/api';
import { isEventRegistrationOpen } from '../../utils/dateUtils';
import EventCard from '../../components/public/EventCard';
import DottedSurface from '../../components/public/DottedSurface';
import LoadingState from '../../components/common/LoadingState';
import ErrorBanner from '../../components/common/ErrorBanner';
import EmptyState from '../../components/common/EmptyState';
import styles from './HomePage.module.css';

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
      {/* HERO SECTION (OysterReg) */}
      <section className={styles.hero}>
        <DottedSurface />
        <div className={styles.glowOverlay} aria-hidden="true" />

        <div className={styles.logoRow}>
          <img
            src="/logo4.png"
            alt="Oyster Kode Club logo"
            className={styles.logo}
          />
          <span className={styles.clubLabel}>Oyster Kode Club</span>
        </div>

        <h1 className={styles.headline}>
          Build.
          <br />
          <span className={styles.headlineGradient}>Collaborate.</span>
          <br />
          Innovate.
        </h1>

        <p className={styles.tagline}>
          {heroEvent
            ? `${heroEvent.title} — ${heroRegState.open ? 'Registrations Open' : heroRegState.reason}.`
            : 'Oyster Kode Club — Technical Events & Registrations.'}
        </p>

        <div className={styles.actions}>
          {heroEvent && heroRegState.open ? (
            <Link
              to={`/events/${heroEvent.slug}/register`}
              className={`${styles.btn} ${styles.btnPrimary}`}
            >
              Register Now
            </Link>
          ) : (
            <a href="#events" className={`${styles.btn} ${styles.btnPrimary}`}>
              Explore Events
            </a>
          )}
          <Link to="/about" className={`${styles.btn} ${styles.btnOutline}`}>
            About Us
          </Link>
          <Link to="/my-pass" className={`${styles.btn} ${styles.btnOutline}`}>
            My Pass
          </Link>
        </div>

        <div className={styles.socialBar} aria-label="Social media links">
          <a
            href="https://www.instagram.com/oyster_kode/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Follow Oyster Kode Club on Instagram"
            className={styles.socialLink}
          >
            <img
              src="/instagram-logo-instagram-icon-transparent-free-png.webp"
              alt="Instagram"
              className={styles.socialIcon}
            />
          </a>
          <a
            href="https://www.linkedin.com/in/oyster-kode-club/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Connect with Oyster Kode Club on LinkedIn"
            className={styles.socialLink}
          >
            <img
              src="/linkedin-logo-linkedin-icon-transparent-free-png.webp"
              alt="LinkedIn"
              className={styles.socialIcon}
            />
          </a>
        </div>
      </section>

      {/* EVENTS LISTING SECTION */}
      <section id="events" className="bg-black text-[#f0eff4] border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-[#f5a623] mb-1.5">
              Event Calendar
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Upcoming &amp; Club Events
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search events or venue..."
                className="pl-9 pr-3 py-2 text-sm border border-white/15 rounded-lg bg-[#141417] text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#f5a623] w-full sm:w-64"
              />
            </div>

            <div className="grid grid-cols-3 sm:inline-flex w-full sm:w-auto border border-white/15 rounded-lg overflow-hidden bg-[#141417]">
              {[
                { key: 'upcoming', label: 'Upcoming' },
                { key: 'all', label: 'All' },
                { key: 'completed', label: 'Past' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3.5 py-2 text-xs font-semibold text-center cursor-pointer transition-colors ${
                    statusFilter === tab.key
                      ? 'bg-gradient-to-r from-[#f5a623] via-[#f0603a] to-[#e91e8c] text-white'
                      : 'text-zinc-400 hover:text-white hover:bg-white/5'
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
        </div>
      </section>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Search,
  Users,
  Edit3,
  Trash2,
  ExternalLink,
  Calendar,
} from 'lucide-react';
import { deleteEvent, fetchEvents } from '../../services/eventService';
import { getErrorMessage } from '../../services/api';
import { formatDate } from '../../utils/dateUtils';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import LoadingState from '../../components/common/LoadingState';
import ErrorBanner from '../../components/common/ErrorBanner';
import EmptyState from '../../components/common/EmptyState';
import ConfirmDialog from '../../components/common/ConfirmDialog';

export default function AdminEventsPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadEvents = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchEvents({ includeUnpublished: 'true' });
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

  const filteredEvents = useMemo(() => {
    return events.filter((evt) => {
      if (statusFilter !== 'all' && evt.eventStatus !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          evt.title.toLowerCase().includes(q) ||
          evt.venue.toLowerCase().includes(q) ||
          evt.slug.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [events, statusFilter, search]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteEvent(deleteTarget._id);
      setEvents((prev) => prev.filter((e) => e._id !== deleteTarget._id));
      setDeleteTarget(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Events Management</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Create events, design custom registration forms, and manage participants.
          </p>
        </div>

        <Link
          to="/admin/events/new"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-white text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity shadow-[0_2px_14px_rgba(245,166,35,0.25)]"
          style={{
            background: 'linear-gradient(135deg, #f5a623 0%, #f0603a 50%, #e91e8c 100%)',
          }}
        >
          <Plus className="h-4 w-4" />
          Create Event
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#141417] border border-white/10 rounded-xl p-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, slug, or venue..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-white/12 bg-[#1c1c21] text-white placeholder:text-zinc-500 rounded-lg focus:outline-none focus:border-[#f5a623]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {['all', 'upcoming', 'completed', 'cancelled'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-semibold uppercase rounded-lg border cursor-pointer transition-colors ${
                statusFilter === status
                  ? 'bg-gradient-to-r from-[#f5a623] via-[#f0603a] to-[#e91e8c] text-white border-transparent'
                  : 'bg-[#1c1c21] text-zinc-400 border-white/12 hover:border-[#f5a623] hover:text-white'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadEvents} />}

      {loading ? (
        <LoadingState label="Loading events..." />
      ) : filteredEvents.length === 0 ? (
        <EmptyState
          title="No events found"
          description="Create your first club event and design a custom registration form."
          icon={Calendar}
          action={
            <Link
              to="/admin/events/new"
              className="inline-flex items-center gap-2 px-4 py-2 text-white text-xs font-semibold rounded-lg"
              style={{
                background: 'linear-gradient(135deg, #f5a623 0%, #f0603a 50%, #e91e8c 100%)',
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Create Event
            </Link>
          }
        />
      ) : (
        <div className="bg-[#141417] border border-white/10 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#1c1c21] border-b border-white/10 text-xs uppercase text-zinc-400">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Event</th>
                  <th className="px-5 py-3.5 font-medium">Date</th>
                  <th className="px-5 py-3.5 font-medium">Status</th>
                  <th className="px-5 py-3.5 font-medium">Registrations</th>
                  <th className="px-5 py-3.5 font-medium">Form Fields</th>
                  <th className="px-5 py-3.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredEvents.map((event) => (
                  <tr key={event._id} className="hover:bg-white/[0.03]">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-11 w-16 rounded-lg border border-white/10 bg-black overflow-hidden shrink-0">
                          {event.banner ? (
                            <img
                              src={event.banner}
                              alt={event.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[10px] font-mono text-zinc-500">
                              IMG
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link
                            to={`/admin/events/${event._id}`}
                            className="font-semibold text-white hover:text-[#f5a623] block truncate max-w-xs transition-colors"
                          >
                            {event.title}
                          </Link>
                          <div className="flex items-center gap-2 mt-0.5 text-xs text-zinc-400">
                            <span className="truncate max-w-[200px]">{event.venue}</span>
                            {!event.isPublished && <Badge variant="dashed">Draft</Badge>}
                            {event.isFeatured && <Badge variant="subtle">Hero</Badge>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs text-zinc-300 whitespace-nowrap">
                      {formatDate(event.eventDate)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-col items-start gap-1">
                        <Badge variant={event.registrationStatus === 'open' ? 'solid' : 'outline'}>
                          {event.registrationStatus}
                        </Badge>
                        <span className="text-[11px] uppercase text-zinc-400">
                          {event.eventStatus}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-white whitespace-nowrap">
                      {event.registrationCount || 0}
                      {event.maxParticipants > 0 ? ` / ${event.maxParticipants}` : ' (Unlimited)'}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-zinc-300">
                      {event.formFields?.length || 0} fields
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/admin/events/${event._id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-white/15 rounded-lg hover:border-[#f5a623] text-white bg-[#1c1c21]"
                          title="Manage students & attendance"
                        >
                          <Users className="h-3.5 w-3.5" />
                          Manage
                        </Link>
                        <Link
                          to={`/admin/events/${event._id}/edit`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-white/15 rounded-lg hover:border-[#f5a623] text-white bg-[#1c1c21]"
                          title="Edit event & form builder"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </Link>
                        {event.isPublished && (
                          <Link
                            to={`/events/${event.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 border border-white/15 rounded-lg hover:border-[#f5a623] text-zinc-400 hover:text-white bg-[#1c1c21]"
                            title="Open public page"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(event)}
                          className="p-1.5 border border-white/15 rounded-lg hover:border-rose-400 text-zinc-400 hover:text-rose-300 bg-[#1c1c21] cursor-pointer"
                          title="Delete event"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Event"
        message={`Delete "${deleteTarget?.title}" and all of its associated student registrations? This action cannot be undone.`}
        confirmLabel="Delete Event"
        loading={deleting}
      />
    </div>
  );
}

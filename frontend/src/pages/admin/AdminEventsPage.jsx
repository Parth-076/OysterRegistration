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
          <h1 className="text-2xl font-bold text-black tracking-tight">Events Management</h1>
          <p className="text-sm text-neutral-600 mt-1">
            Create events, design custom registration forms, and manage participants.
          </p>
        </div>

        <Link
          to="/admin/events/new"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-black text-white text-sm font-medium rounded-md hover:bg-neutral-800 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Create Event
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white border border-neutral-200 rounded-md p-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, slug, or venue..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-neutral-300 rounded-md focus:outline-none focus:border-black"
          />
        </div>

        <div className="flex items-center gap-2">
          {['all', 'upcoming', 'completed', 'cancelled'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium uppercase rounded-md border cursor-pointer transition-colors ${
                statusFilter === status
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-neutral-600 border-neutral-300 hover:border-black'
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
              className="inline-flex items-center gap-2 px-4 py-2 bg-black text-white text-xs font-medium rounded-md"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Event
            </Link>
          }
        />
      ) : (
        <div className="bg-white border border-neutral-200 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-xs uppercase text-neutral-500">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Event</th>
                  <th className="px-5 py-3.5 font-medium">Date</th>
                  <th className="px-5 py-3.5 font-medium">Status</th>
                  <th className="px-5 py-3.5 font-medium">Registrations</th>
                  <th className="px-5 py-3.5 font-medium">Form Fields</th>
                  <th className="px-5 py-3.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {filteredEvents.map((event) => (
                  <tr key={event._id} className="hover:bg-neutral-50">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-11 w-16 rounded border border-neutral-200 bg-neutral-100 overflow-hidden shrink-0">
                          {event.banner ? (
                            <img
                              src={event.banner}
                              alt={event.title}
                              className="w-full h-full object-cover grayscale"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[10px] font-mono text-neutral-400">
                              IMG
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link
                            to={`/admin/events/${event._id}`}
                            className="font-semibold text-black hover:underline block truncate max-w-xs"
                          >
                            {event.title}
                          </Link>
                          <div className="flex items-center gap-2 mt-0.5 text-xs text-neutral-500">
                            <span className="truncate max-w-[200px]">{event.venue}</span>
                            {!event.isPublished && <Badge variant="dashed">Draft</Badge>}
                            {event.isFeatured && <Badge variant="subtle">Hero</Badge>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs text-neutral-700 whitespace-nowrap">
                      {formatDate(event.eventDate)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-col items-start gap-1">
                        <Badge variant={event.registrationStatus === 'open' ? 'solid' : 'outline'}>
                          {event.registrationStatus}
                        </Badge>
                        <span className="text-[11px] uppercase text-neutral-500">
                          {event.eventStatus}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-black whitespace-nowrap">
                      {event.registrationCount || 0}
                      {event.maxParticipants > 0 ? ` / ${event.maxParticipants}` : ' (Unlimited)'}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-neutral-700">
                      {event.formFields?.length || 0} fields
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/admin/events/${event._id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-neutral-300 rounded hover:border-black text-black bg-white"
                          title="Manage registered students"
                        >
                          <Users className="h-3.5 w-3.5" />
                          Students
                        </Link>
                        <Link
                          to={`/admin/events/${event._id}/edit`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-neutral-300 rounded hover:border-black text-black bg-white"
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
                            className="p-1.5 border border-neutral-300 rounded hover:border-black text-neutral-600 hover:text-black bg-white"
                            title="Open public page"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(event)}
                          className="p-1.5 border border-neutral-300 rounded hover:border-black text-neutral-600 hover:text-black bg-white cursor-pointer"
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

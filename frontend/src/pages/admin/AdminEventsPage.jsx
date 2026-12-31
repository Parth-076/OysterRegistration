import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Users,
  Edit3,
  Trash2,
  ExternalLink,
  Calendar,
  Copy,
} from 'lucide-react';
import { cloneEvent, deleteEvent, fetchEvents } from '../../services/eventService';
import { fetchEventRecruitment } from '../../services/recruitmentService';
import { getErrorMessage } from '../../services/api';
import { formatDate } from '../../utils/dateUtils';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import LoadingState from '../../components/common/LoadingState';
import ErrorBanner from '../../components/common/ErrorBanner';
import EmptyState from '../../components/common/EmptyState';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import InterviewPanelsModal from '../../components/admin/InterviewPanelsModal';

export default function AdminEventsPage() {
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [cloningId, setCloningId] = useState('');

  // Interview Panels modal state
  const [panelsModalOpen, setPanelsModalOpen] = useState(false);
  const [panelEventId, setPanelEventId] = useState('');
  const [panelList, setPanelList] = useState([]);
  const [loadingPanels, setLoadingPanels] = useState(false);

  const recruitmentEvents = useMemo(
    () => events.filter((e) => e.workflowType === 'recruitment'),
    [events]
  );

  const loadPanelsForEvent = async (targetEventId) => {
    if (!targetEventId) return;
    setLoadingPanels(true);
    try {
      const res = await fetchEventRecruitment(targetEventId);
      setPanelList(res.panels || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load interview panels.'));
    } finally {
      setLoadingPanels(false);
    }
  };

  const handleOpenPanels = async () => {
    if (recruitmentEvents.length === 0) {
      setError('Create a Recruitment Process event first to configure interview panels.');
      return;
    }
    const targetId = panelEventId && recruitmentEvents.some((e) => e._id === panelEventId)
      ? panelEventId
      : recruitmentEvents[0]._id;
    setPanelEventId(targetId);
    setPanelsModalOpen(true);
    await loadPanelsForEvent(targetId);
  };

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

  const handleCloneEvent = async (evt) => {
    setCloningId(evt._id);
    setError('');
    try {
      const cloned = await cloneEvent(evt._id);
      navigate(`/admin/events/${cloned._id}/edit`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to clone event.'));
    } finally {
      setCloningId('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Events Management</h1>
          <p className="text-sm text-white/60 mt-1">
            Create events, design custom registration forms, and manage participants.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            onClick={handleOpenPanels}
            loading={loadingPanels && !panelsModalOpen}
          >
            <Users className="h-4 w-4 text-orange-500" />
            Interview Panels
          </Button>
          <Link
            to="/admin/events/new"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-orange-500 text-black text-sm font-semibold rounded-lg hover:bg-orange-400 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Create Event
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-black border border-white/15 rounded-xl p-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="h-4 w-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, slug, or venue..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-white/20 bg-black text-white placeholder:text-white/35 rounded-lg focus:outline-none focus:border-orange-500"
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
                  ? 'bg-orange-500 text-black border-orange-500'
                  : 'bg-black text-white/70 border-white/20 hover:border-orange-500 hover:text-white'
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
              className="inline-flex items-center gap-2 px-4 py-2 bg-orange-500 text-black text-xs font-semibold rounded-lg hover:bg-orange-400"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Event
            </Link>
          }
        />
      ) : (
        <div className="bg-black border border-white/15 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/[0.04] border-b border-white/15 text-xs uppercase text-white/60">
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
                  <tr key={event._id} className="hover:bg-white/[0.04]">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-11 w-16 rounded-lg border border-white/15 bg-black overflow-hidden shrink-0">
                          {event.banner ? (
                            <img
                              src={event.banner}
                              alt={event.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[10px] font-mono text-white/40">
                              IMG
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link
                            to={`/admin/events/${event._id}`}
                            className="font-semibold text-white hover:text-orange-400 block truncate max-w-xs transition-colors"
                          >
                            {event.title}
                          </Link>
                          <div className="flex items-center gap-2 mt-0.5 text-xs text-white/55">
                            <span className="truncate max-w-[200px]">{event.venue}</span>
                            {!event.isPublished && <Badge variant="dashed">Draft</Badge>}
                            {event.isFeatured && <Badge variant="subtle">Hero</Badge>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs text-white/80 whitespace-nowrap">
                      {formatDate(event.eventDate)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-col items-start gap-1">
                        <Badge variant={event.registrationStatus === 'open' ? 'solid' : 'outline'}>
                          {event.registrationStatus}
                        </Badge>
                        <span className="text-[11px] uppercase text-white/55">
                          {event.eventStatus}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-white whitespace-nowrap">
                      {event.registrationCount || 0}
                      {event.maxParticipants > 0 ? ` / ${event.maxParticipants}` : ' (Unlimited)'}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-white/75">
                      {event.formFields?.length || 0} fields
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/admin/events/${event._id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-white/20 rounded-lg hover:border-orange-500 hover:text-orange-400 text-white bg-black"
                          title="Manage students & attendance"
                        >
                          <Users className="h-3.5 w-3.5" />
                          Manage
                        </Link>
                        <Link
                          to={`/admin/events/${event._id}/edit`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-white/20 rounded-lg hover:border-orange-500 hover:text-orange-400 text-white bg-black"
                          title="Edit event & form builder"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleCloneEvent(event)}
                          disabled={cloningId === event._id}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-white/20 rounded-lg hover:border-orange-500 hover:text-orange-400 text-white bg-black cursor-pointer disabled:opacity-50"
                          title="Clone event as draft"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          {cloningId === event._id ? 'Cloning...' : 'Clone'}
                        </button>
                        {event.isPublished && (
                          <Link
                            to={`/events/${event.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 border border-white/20 rounded-lg hover:border-orange-500 text-white/60 hover:text-orange-400 bg-black"
                            title="Open public page"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(event)}
                          className="p-1.5 border border-white/20 rounded-lg hover:border-rose-500 text-white/60 hover:text-rose-400 bg-black cursor-pointer"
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

      {panelEventId && (
        <InterviewPanelsModal
          isOpen={panelsModalOpen}
          onClose={() => setPanelsModalOpen(false)}
          eventId={panelEventId}
          panels={panelList}
          recruitmentEvents={recruitmentEvents}
          onChangeEvent={async (newEventId) => {
            setPanelEventId(newEventId);
            await loadPanelsForEvent(newEventId);
          }}
          onChanged={() => loadPanelsForEvent(panelEventId)}
        />
      )}
    </div>
  );
}

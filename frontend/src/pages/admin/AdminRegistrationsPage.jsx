import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Users } from 'lucide-react';
import { fetchEvents } from '../../services/eventService';
import {
  fetchAllRegistrations,
  fetchRegistrationById,
} from '../../services/registrationService';
import { getErrorMessage } from '../../services/api';
import { useDebounce } from '../../hooks/useDebounce';
import { formatDateTime } from '../../utils/dateUtils';
import Badge from '../../components/common/Badge';
import LoadingState from '../../components/common/LoadingState';
import ErrorBanner from '../../components/common/ErrorBanner';
import EmptyState from '../../components/common/EmptyState';
import Pagination from '../../components/common/Pagination';
import RegistrationDetailModal from '../../components/admin/RegistrationDetailModal';

export default function AdminRegistrationsPage() {
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [eventFilter, setEventFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedRegistration, setSelectedRegistration] = useState(null);

  useEffect(() => {
    fetchEvents({ includeUnpublished: 'true' })
      .then(setEvents)
      .catch(() => {});
  }, []);

  const loadRegistrations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAllRegistrations({
        page,
        limit: 15,
        search: debouncedSearch,
        eventId: eventFilter,
        status: statusFilter,
      });
      setRegistrations(data.registrations);
      setPagination(data.pagination);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load registrations.'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, eventFilter, statusFilter]);

  useEffect(() => {
    loadRegistrations();
  }, [loadRegistrations]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, eventFilter, statusFilter]);

  const handleOpenDetails = async (reg) => {
    try {
      const full = await fetchRegistrationById(reg._id);
      setSelectedRegistration(full);
    } catch {
      setSelectedRegistration(reg);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-black tracking-tight">All Registrations</h1>
        <p className="text-sm text-neutral-600 mt-1">
          Centralized view of student submissions across every club event.
        </p>
      </div>

      <div className="bg-white border border-neutral-200 rounded-md p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name, email, or registration ID..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-neutral-300 rounded-md focus:outline-none focus:border-black"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-neutral-300 rounded-md bg-white text-black focus:outline-none focus:border-black max-w-[240px]"
          >
            <option value="">All Events</option>
            {events.map((evt) => (
              <option key={evt._id} value={evt._id}>
                {evt.title}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-neutral-300 rounded-md bg-white text-black focus:outline-none focus:border-black"
          >
            <option value="">All Statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="pending">Pending</option>
            <option value="waitlisted">Waitlisted</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadRegistrations} />}

      <div className="bg-white border border-neutral-200 rounded-md overflow-hidden">
        {loading ? (
          <LoadingState label="Loading registrations..." />
        ) : registrations.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No registrations found"
              description="No student registrations match the selected filters."
              icon={Users}
            />
          </div>
        ) : (
          <div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-xs uppercase text-neutral-500">
                  <tr>
                    <th className="px-5 py-3.5 font-medium">Registration ID</th>
                    <th className="px-5 py-3.5 font-medium">Student</th>
                    <th className="px-5 py-3.5 font-medium">Event</th>
                    <th className="px-5 py-3.5 font-medium">Status</th>
                    <th className="px-5 py-3.5 font-medium">Date</th>
                    <th className="px-5 py-3.5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {registrations.map((reg) => (
                    <tr
                      key={reg._id}
                      onClick={() => handleOpenDetails(reg)}
                      className="hover:bg-neutral-50 cursor-pointer"
                    >
                      <td className="px-5 py-3.5 font-mono text-xs text-black">
                        {reg.registrationCode}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="block font-medium text-black">{reg.studentName}</span>
                        <span className="block text-xs text-neutral-500">{reg.email || '—'}</span>
                      </td>
                      <td className="px-5 py-3.5">
                        {reg.eventId ? (
                          <Link
                            to={`/admin/events/${reg.eventId._id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="font-medium text-black hover:underline"
                          >
                            {reg.eventId.title}
                          </Link>
                        ) : (
                          <span className="text-neutral-400">Deleted Event</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge
                          variant={reg.registrationStatus === 'confirmed' ? 'solid' : 'outline'}
                        >
                          {reg.registrationStatus}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-neutral-600">
                        {formatDateTime(reg.registeredAt)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenDetails(reg);
                          }}
                          className="text-xs font-semibold text-black underline underline-offset-4 cursor-pointer"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-5 pb-4">
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                total={pagination.total}
                limit={pagination.limit}
                onPageChange={setPage}
              />
            </div>
          </div>
        )}
      </div>

      <RegistrationDetailModal
        isOpen={Boolean(selectedRegistration)}
        onClose={() => setSelectedRegistration(null)}
        registration={selectedRegistration}
        onUpdated={(updated) => {
          setSelectedRegistration(updated);
          loadRegistrations();
        }}
        onDeleted={() => {
          setSelectedRegistration(null);
          loadRegistrations();
        }}
      />
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Edit3,
  ExternalLink,
  Search,
  ArrowUpDown,
  Users,
  Calendar,
  MapPin,
} from 'lucide-react';
import {
  downloadEventRegistrationsCsv,
  fetchEventRegistrations,
} from '../../services/registrationService';
import { getErrorMessage } from '../../services/api';
import { useDebounce } from '../../hooks/useDebounce';
import { formatDateTime } from '../../utils/dateUtils';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import LoadingState from '../../components/common/LoadingState';
import ErrorBanner from '../../components/common/ErrorBanner';
import EmptyState from '../../components/common/EmptyState';
import Pagination from '../../components/common/Pagination';
import RegistrationDetailModal from '../../components/admin/RegistrationDetailModal';

export default function AdminEventManagePage() {
  const { id } = useParams();

  const [event, setEvent] = useState(null);
  const [registrations, setRegistrations] = useState([]);
  const [stats, setStats] = useState(null);
  const [departmentOptions, setDepartmentOptions] = useState([]);
  const [departmentFieldLabel, setDepartmentFieldLabel] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [sortBy, setSortBy] = useState('registeredAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [selectedRegistration, setSelectedRegistration] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchEventRegistrations(id, {
        page,
        limit: 10,
        search: debouncedSearch,
        status: statusFilter,
        department: departmentFilter,
        sortBy,
        sortOrder,
      });

      setEvent(data.event);
      setRegistrations(data.registrations);
      setStats(data.stats);
      setDepartmentOptions(data.departmentOptions || []);
      setDepartmentFieldLabel(data.departmentFieldLabel);
      setPagination(data.pagination);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load event registrations.'));
    } finally {
      setLoading(false);
    }
  }, [id, page, debouncedSearch, statusFilter, departmentFilter, sortBy, sortOrder]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, departmentFilter]);

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortOrder('asc');
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const response = await downloadEventRegistrationsCsv(id, {
        search: debouncedSearch,
        status: statusFilter,
        department: departmentFilter,
      });
      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${event?.slug || 'event'}-registrations.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to export CSV.'));
    } finally {
      setExporting(false);
    }
  };

  if (loading && !event) {
    return <LoadingState label="Loading event management..." />;
  }

  if (error && !event) {
    return (
      <div className="space-y-4">
        <Link to="/admin/events" className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-[#f5a623]">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Events
        </Link>
        <ErrorBanner message={error} onRetry={loadData} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div>
          <Link
            to="/admin/events"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-[#f5a623] mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Events
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-white tracking-tight">{event?.title}</h1>
            <Badge variant={event?.registrationStatus === 'open' ? 'solid' : 'outline'}>
              {event?.registrationStatus}
            </Badge>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-5 text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#f5a623]" />
              {formatDateTime(event?.eventDate)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#e91e8c]" />
              {event?.venue}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {event?.isPublished && (
            <Link
              to={`/events/${event.slug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-white/15 rounded-lg bg-[#1c1c21] text-white hover:border-[#f5a623]"
            >
              Public Page
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
          <Link
            to={`/admin/events/${event?._id}/edit`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-white/15 rounded-lg bg-[#1c1c21] text-white hover:border-[#f5a623]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit Event &amp; Form
          </Link>
          <Button size="sm" onClick={handleExportCsv} loading={exporting}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#141417] border border-white/10 rounded-xl p-4">
          <span className="text-xs uppercase tracking-wider text-zinc-400">
            Total Active Registrations
          </span>
          <p className="text-2xl font-bold font-mono text-white mt-1.5">{stats?.active ?? 0}</p>
        </div>

        <div className="bg-[#141417] border border-white/10 rounded-xl p-4">
          <span className="text-xs uppercase tracking-wider text-zinc-400">Available Seats</span>
          <p className="text-2xl font-bold font-mono text-white mt-1.5">
            {event?.maxParticipants > 0 ? event.availableSeats : 'Unlimited'}
          </p>
        </div>

        <div className="bg-[#141417] border border-white/10 rounded-xl p-4">
          <span className="text-xs uppercase tracking-wider text-zinc-400">
            Confirmed / Pending
          </span>
          <p className="text-2xl font-bold font-mono text-white mt-1.5">
            {stats?.confirmed ?? 0}{' '}
            <span className="text-sm font-normal text-zinc-400">/ {stats?.pending ?? 0}</span>
          </p>
        </div>

        <div className="bg-[#141417] border border-white/10 rounded-xl p-4">
          <span className="text-xs uppercase tracking-wider text-zinc-400">
            Registration Status
          </span>
          <p className="text-lg font-bold uppercase text-[#f5a623] mt-2">
            {event?.registrationStatus}
          </p>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {/* Search & Filters */}
      <div className="bg-[#141417] border border-white/10 rounded-xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name, email, ID, or any form answer..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-white/12 bg-[#1c1c21] text-white placeholder:text-zinc-500 rounded-lg focus:outline-none focus:border-[#f5a623]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {departmentOptions.length > 0 && (
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-white/12 rounded-lg bg-[#1c1c21] text-white focus:outline-none focus:border-[#f5a623]"
            >
              <option value="">All {departmentFieldLabel || 'Departments'}</option>
              {departmentOptions.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          )}

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-white/12 rounded-lg bg-[#1c1c21] text-white focus:outline-none focus:border-[#f5a623]"
          >
            <option value="">All Statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="pending">Pending</option>
            <option value="waitlisted">Waitlisted</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-[#141417] border border-white/10 rounded-xl overflow-hidden">
        {loading ? (
          <LoadingState label="Loading registered students..." />
        ) : registrations.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No matching registrations"
              description="Adjust your search or filters, or share the public registration link with students."
              icon={Users}
            />
          </div>
        ) : (
          <div className="p-4 sm:p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#1c1c21] border-b border-white/10 text-xs uppercase text-zinc-400">
                  <tr>
                    <th className="px-5 py-3.5 font-medium">Registration ID</th>
                    <th className="px-5 py-3.5 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort('studentName')}
                        className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                      >
                        Student Name
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-5 py-3.5 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort('email')}
                        className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                      >
                        Email
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-5 py-3.5 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort('registeredAt')}
                        className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                      >
                        Registration Date
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-5 py-3.5 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort('registrationStatus')}
                        className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                      >
                        Status
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-5 py-3.5 font-medium text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {registrations.map((reg) => (
                    <tr
                      key={reg._id}
                      onClick={() => setSelectedRegistration(reg)}
                      className="hover:bg-white/[0.03] cursor-pointer"
                    >
                      <td className="px-5 py-3.5 font-mono text-xs text-[#f5a623]">
                        {reg.registrationCode}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-white">{reg.studentName}</td>
                      <td className="px-5 py-3.5 text-zinc-400">{reg.email || '—'}</td>
                      <td className="px-5 py-3.5 text-xs text-zinc-400">
                        {formatDateTime(reg.registeredAt)}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge
                          variant={reg.registrationStatus === 'confirmed' ? 'solid' : 'outline'}
                        >
                          {reg.registrationStatus}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedRegistration(reg);
                          }}
                          className="text-xs font-semibold text-[#f5a623] hover:text-[#e91e8c] cursor-pointer"
                        >
                          Inspect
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
        eventFields={event?.formFields || null}
        onUpdated={(updated) => {
          setSelectedRegistration(updated);
          loadData();
        }}
        onDeleted={() => {
          setSelectedRegistration(null);
          loadData();
        }}
      />
    </div>
  );
}

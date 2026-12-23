import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CheckCircle2, Users, Clock, Plus, ArrowRight } from 'lucide-react';
import { fetchDashboardStats } from '../../services/dashboardService';
import { getErrorMessage } from '../../services/api';
import { formatDate, formatDateTime } from '../../utils/dateUtils';
import LoadingState from '../../components/common/LoadingState';
import ErrorBanner from '../../components/common/ErrorBanner';
import Badge from '../../components/common/Badge';
import EmptyState from '../../components/common/EmptyState';

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchDashboardStats();
      setData(res);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load dashboard metrics.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  if (loading) {
    return <LoadingState label="Loading dashboard overview..." />;
  }

  if (error) {
    return <ErrorBanner message={error} onRetry={loadStats} />;
  }

  const stats = data?.stats || {};
  const recentRegistrations = data?.recentRegistrations || [];
  const registrationsByEvent = data?.registrationsByEvent || [];
  const registrationsTimeline = data?.registrationsTimeline || [];

  const maxEventCount = Math.max(1, ...registrationsByEvent.map((e) => e.count));
  const maxTimelineCount = Math.max(1, ...registrationsTimeline.map((t) => t.count));

  const statCards = [
    { label: 'Total Events', value: stats.totalEvents ?? 0, icon: CalendarDays },
    { label: 'Active Events', value: stats.activeEvents ?? 0, icon: CheckCircle2 },
    { label: 'Total Registrations', value: stats.totalRegistrations ?? 0, icon: Users },
    { label: 'Upcoming Events', value: stats.upcomingEvents ?? 0, icon: Clock },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Dashboard Overview</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Real-time summary of club events and student registrations.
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

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-[#141417] border border-white/10 rounded-xl p-5 flex items-start justify-between"
            >
              <div>
                <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                  {card.label}
                </span>
                <p className="text-3xl font-bold text-white mt-2 font-mono">{card.value}</p>
              </div>
              <div className="h-9 w-9 rounded-lg border border-white/10 bg-[#1c1c21] flex items-center justify-center">
                <Icon className="h-4 w-4 text-[#f5a623]" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#141417] border border-white/10 rounded-xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-sm font-semibold text-white">Registrations by Event</h2>
              <p className="text-xs text-zinc-400">Top active events by participant count</p>
            </div>
          </div>

          {registrationsByEvent.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              No event registration data available yet.
            </div>
          ) : (
            <div className="space-y-3.5">
              {registrationsByEvent.map((item) => {
                const widthPct = Math.max(4, Math.round((item.count / maxEventCount) * 100));
                return (
                  <div key={item.eventId} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <Link
                        to={`/admin/events/${item.eventId}`}
                        className="font-medium text-white hover:text-[#f5a623] truncate pr-4 transition-colors"
                      >
                        {item.title}
                      </Link>
                      <span className="font-mono text-zinc-300 shrink-0">
                        {item.count}
                        {item.maxParticipants > 0 ? ` / ${item.maxParticipants}` : ''}
                      </span>
                    </div>
                    <div className="h-2.5 bg-[#1c1c21] rounded-full overflow-hidden border border-white/10">
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${widthPct}%`,
                          background: 'linear-gradient(90deg, #f5a623 0%, #f0603a 50%, #e91e8c 100%)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-[#141417] border border-white/10 rounded-xl p-6">
          <div className="mb-5">
            <h2 className="text-sm font-semibold text-white">14-Day Registration Activity</h2>
            <p className="text-xs text-zinc-400">Daily student registration volume</p>
          </div>

          {registrationsTimeline.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              No registrations recorded in the last 14 days.
            </div>
          ) : (
            <div className="h-44 flex items-end gap-2 pt-4 border-b border-white/10 pb-2">
              {registrationsTimeline.map((point) => {
                const heightPct = Math.max(10, Math.round((point.count / maxTimelineCount) * 100));
                return (
                  <div
                    key={point.date}
                    className="flex-1 flex flex-col items-center justify-end gap-1.5 h-full group"
                    title={`${point.date}: ${point.count} registration(s)`}
                  >
                    <span className="text-[10px] font-mono text-zinc-300">{point.count}</span>
                    <div
                      className="w-full max-w-[32px] rounded-t-sm transition-all opacity-90 group-hover:opacity-100"
                      style={{
                        height: `${heightPct}%`,
                        background: 'linear-gradient(180deg, #f5a623 0%, #e91e8c 100%)',
                      }}
                    />
                    <span className="text-[10px] font-mono text-zinc-500 truncate max-w-full">
                      {point.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Registrations Table */}
      <div className="bg-[#141417] border border-white/10 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Recent Registrations</h2>
            <p className="text-xs text-zinc-400">Latest student submissions across all events</p>
          </div>
          <Link
            to="/admin/registrations"
            className="text-xs font-semibold text-[#f5a623] hover:text-[#e91e8c] inline-flex items-center gap-1 transition-colors"
          >
            View All
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentRegistrations.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No registrations yet"
              description="Once students register for your published events, recent submissions will appear here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#1c1c21] border-b border-white/10 text-xs uppercase text-zinc-400">
                <tr>
                  <th className="px-6 py-3 font-medium">ID</th>
                  <th className="px-6 py-3 font-medium">Student</th>
                  <th className="px-6 py-3 font-medium">Event</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {recentRegistrations.map((reg) => (
                  <tr key={reg._id} className="hover:bg-white/[0.03]">
                    <td className="px-6 py-3.5 font-mono text-xs text-[#f5a623]">
                      {reg.registrationCode}
                    </td>
                    <td className="px-6 py-3.5">
                      <span className="block font-medium text-white">{reg.studentName}</span>
                      <span className="block text-xs text-zinc-400">{reg.email || '—'}</span>
                    </td>
                    <td className="px-6 py-3.5">
                      {reg.eventId ? (
                        <Link
                          to={`/admin/events/${reg.eventId._id}`}
                          className="text-white hover:text-[#f5a623] font-medium transition-colors"
                        >
                          {reg.eventId.title}
                        </Link>
                      ) : (
                        <span className="text-zinc-500">Deleted Event</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5">
                      <Badge variant={reg.registrationStatus === 'confirmed' ? 'solid' : 'outline'}>
                        {reg.registrationStatus}
                      </Badge>
                    </td>
                    <td className="px-6 py-3.5 text-xs text-zinc-400">
                      {formatDateTime(reg.registeredAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

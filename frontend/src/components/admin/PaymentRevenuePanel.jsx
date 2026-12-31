import { useCallback, useEffect, useState } from 'react';
import {
  IndianRupee,
  RefreshCw,
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import {
  fetchPaymentSummary,
  syncAllPendingPayments,
  syncPaymentWithRazorpay,
} from '../../services/paymentService';
import { getErrorMessage } from '../../services/api';
import { formatDateTime } from '../../utils/dateUtils';
import Button from '../common/Button';
import Badge from '../common/Badge';

const formatInr = (amount) =>
  new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);

export default function PaymentRevenuePanel({ eventId = '', title = 'Revenue & Payment Reconciliation', onSynced }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncingId, setSyncingId] = useState('');
  const [feedback, setFeedback] = useState(null); // { type: 'success'|'info'|'error', text }

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchPaymentSummary(eventId);
      setSummary(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load payment summary.'));
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const handleSyncSingle = async (registrationId) => {
    setSyncingId(registrationId);
    setFeedback(null);
    try {
      const res = await syncPaymentWithRazorpay(registrationId);
      const outcome = res?.data?.sync?.outcome;
      setFeedback({
        type: outcome === 'confirmed' ? 'success' : outcome === 'failed' ? 'error' : 'info',
        text: res?.message || 'Payment status synced with Razorpay.',
      });
      await loadSummary();
      if (outcome === 'confirmed' && onSynced) onSynced();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getErrorMessage(err, 'Failed to sync payment with Razorpay.'),
      });
    } finally {
      setSyncingId('');
    }
  };

  const handleSyncAll = async () => {
    setSyncingAll(true);
    setFeedback(null);
    try {
      const res = await syncAllPendingPayments(eventId);
      setFeedback({
        type: res?.data?.confirmed > 0 ? 'success' : 'info',
        text: res?.message || 'Pending payments synced with Razorpay.',
      });
      await loadSummary();
      if (res?.data?.confirmed > 0 && onSynced) onSynced();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getErrorMessage(err, 'Failed to sync pending payments.'),
      });
    } finally {
      setSyncingAll(false);
    }
  };

  if (loading && !summary) {
    return (
      <div className="bg-black border border-white/15 rounded-xl p-6 text-xs text-white/60 flex items-center gap-2.5">
        <div className="h-4 w-4 rounded-full border-2 border-white/20 border-t-orange-500 animate-spin" />
        <span>Loading payment &amp; revenue summary...</span>
      </div>
    );
  }

  if (error && !summary) {
    return (
      <div className="bg-black border border-rose-500/30 rounded-xl p-4 text-xs text-rose-300 flex items-center justify-between gap-3">
        <span>{error}</span>
        <Button size="sm" variant="secondary" onClick={loadSummary}>
          Retry
        </Button>
      </div>
    );
  }

  const counts = summary?.counts || { total: 0, paid: 0, pending: 0, failed: 0, refunded: 0 };
  const byCategory = summary?.byCategory || [];
  const pendingItems = summary?.pendingItems || [];
  const maxCategoryCollected = Math.max(1, ...byCategory.map((c) => Number(c.collected) || 0));

  return (
    <div className="bg-black border border-white/15 rounded-xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
            <IndianRupee className="h-4 w-4 text-orange-500" />
            {title}
          </h2>
          <p className="text-xs text-white/60 mt-0.5">
            Track collected fees, category breakdown, and verify pending orders directly with Razorpay.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="ghost" onClick={loadSummary} loading={loading}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          {pendingItems.length > 0 && (
            <Button size="sm" variant="primary" onClick={handleSyncAll} loading={syncingAll}>
              <RefreshCw className={`h-3.5 w-3.5 ${syncingAll ? 'animate-spin' : ''}`} />
              Sync All Pending ({pendingItems.length})
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-3.5 py-2.5 text-xs flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : feedback.type === 'error'
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="border border-orange-500/30 bg-orange-500/10 rounded-xl p-4">
          <span className="text-[11px] uppercase tracking-wider text-orange-300 block">
            Total Collected
          </span>
          <p className="text-2xl font-bold font-mono text-white mt-1.5">
            ₹{formatInr(summary?.totalCollected)}
          </p>
        </div>

        <div className="border border-white/15 bg-white/[0.02] rounded-xl p-4">
          <span className="text-[11px] uppercase tracking-wider text-emerald-400 inline-flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Paid
          </span>
          <p className="text-2xl font-bold font-mono text-white mt-1.5">{counts.paid}</p>
        </div>

        <div className="border border-white/15 bg-white/[0.02] rounded-xl p-4">
          <span className="text-[11px] uppercase tracking-wider text-amber-400 inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            Pending
          </span>
          <p className="text-2xl font-bold font-mono text-white mt-1.5">{counts.pending}</p>
          {summary?.pendingAmount > 0 && (
            <span className="text-[10px] font-mono text-white/50">
              ₹{formatInr(summary.pendingAmount)} awaiting
            </span>
          )}
        </div>

        <div className="border border-white/15 bg-white/[0.02] rounded-xl p-4">
          <span className="text-[11px] uppercase tracking-wider text-rose-400 inline-flex items-center gap-1">
            <XCircle className="h-3.5 w-3.5" />
            Failed
          </span>
          <p className="text-2xl font-bold font-mono text-white mt-1.5">{counts.failed}</p>
          {counts.refunded > 0 && (
            <span className="text-[10px] font-mono text-white/50">{counts.refunded} refunded</span>
          )}
        </div>
      </div>

      {/* Category-Wise Breakdown */}
      <div>
        <h3 className="text-xs font-mono uppercase tracking-wider text-white/60 mb-3">
          Category-Wise Revenue Breakdown
        </h3>
        {byCategory.length === 0 ? (
          <p className="text-xs text-white/45 border border-dashed border-white/15 rounded-xl p-4 text-center">
            No paid registrations recorded yet.
          </p>
        ) : (
          <div className="space-y-3">
            {byCategory.map((cat) => {
              const widthPct = cat.collected > 0 ? Math.max(4, Math.round((cat.collected / maxCategoryCollected) * 100)) : 0;
              return (
                <div
                  key={`${cat.eventId}-${cat.categoryId || cat.categoryName}`}
                  className="border border-white/10 rounded-lg p-3 bg-white/[0.02] space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-semibold text-white">{cat.categoryName}</span>
                      <span className="ml-2 uppercase text-[10px] font-mono text-white/50">
                        {cat.entryType}
                      </span>
                      {!eventId && (
                        <span className="ml-2 text-white/45">• {cat.eventTitle}</span>
                      )}
                    </div>
                    <div className="font-mono text-right">
                      <span className="font-bold text-orange-400">₹{formatInr(cat.collected)}</span>
                      <span className="text-white/50 ml-2 text-[11px]">
                        ({cat.paidCount} paid / {cat.pendingCount} pending / {cat.failedCount} failed)
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-orange-500 transition-all"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pending / Failed Reconciliation Table */}
      {pendingItems.length > 0 && (
        <div>
          <h3 className="text-xs font-mono uppercase tracking-wider text-white/60 mb-3">
            Pending &amp; Failed Orders — Verify with Razorpay ({pendingItems.length})
          </h3>
          <div className="overflow-x-auto border border-white/15 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/[0.04] border-b border-white/15 text-[11px] uppercase text-white/60">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Participant</th>
                  {!eventId && <th className="px-4 py-2.5 font-medium">Event</th>}
                  <th className="px-4 py-2.5 font-medium">Order ID</th>
                  <th className="px-4 py-2.5 font-medium">Fee</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {pendingItems.map((item) => (
                  <tr key={item._id} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-2.5">
                      <span className="block font-semibold text-white">{item.studentName}</span>
                      <span className="block text-[11px] text-white/50">
                        {item.email || item.registrationCode} • {formatDateTime(item.registeredAt)}
                      </span>
                    </td>
                    {!eventId && (
                      <td className="px-4 py-2.5 text-white/80 max-w-[160px] truncate">
                        {item.eventTitle}
                      </td>
                    )}
                    <td className="px-4 py-2.5 font-mono text-[11px] text-white/70">
                      {item.razorpayOrderId}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-orange-400">
                      ₹{formatInr(item.feeAmount)}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge variant={item.paymentStatus === 'failed' ? 'dashed' : 'outline'}>
                        {item.paymentStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={syncingId === item._id}
                        onClick={() => handleSyncSingle(item._id)}
                      >
                        <RefreshCw className="h-3 w-3" />
                        Verify / Sync
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

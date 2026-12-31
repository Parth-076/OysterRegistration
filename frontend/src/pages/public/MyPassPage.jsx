import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Download,
  MapPin,
  MessageCircle,
  QrCode,
  Search,
  AlertTriangle,
  Users,
  CreditCard,
} from 'lucide-react';
import {
  downloadRegistrationReceipt,
  lookupRegistrationPass,
} from '../../services/registrationService';
import { getErrorMessage } from '../../services/api';
import { formatDateTime } from '../../utils/dateUtils';
import RegistrationQrPass from '../../components/common/RegistrationQrPass';

export default function MyPassPage() {
  const [searchParams] = useSearchParams();
  const initialEmail = searchParams.get('email') || '';
  const initialCode = searchParams.get('code') || '';

  const [email, setEmail] = useState(initialEmail);
  const [registrationCode, setRegistrationCode] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [registration, setRegistration] = useState(null);
  const [downloadingReceipt, setDownloadingReceipt] = useState(false);

  const performLookup = useCallback(async (targetEmail, targetCode) => {
    const cleanEmail = String(targetEmail || '').trim();
    const cleanCode = String(targetCode || '').trim().toUpperCase();
    if (!cleanEmail || !cleanCode) {
      setError('Please enter both your email address and Registration ID.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const reg = await lookupRegistrationPass({
        email: cleanEmail,
        registrationCode: cleanCode,
      });
      setRegistration(reg);
    } catch (err) {
      setRegistration(null);
      setError(
        getErrorMessage(err, 'No registration found matching that email and Registration ID.')
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialEmail && initialCode) {
      performLookup(initialEmail, initialCode);
    }
  }, [initialEmail, initialCode, performLookup]);

  const handleSubmit = (e) => {
    e.preventDefault();
    performLookup(email, registrationCode);
  };

  const handleDownloadReceipt = async () => {
    if (!registration) return;
    setDownloadingReceipt(true);
    setError('');
    try {
      const response = await downloadRegistrationReceipt({
        email: registration.email,
        registrationCode: registration.registrationCode,
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${registration.registrationCode}-receipt.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not download receipt PDF.'));
    } finally {
      setDownloadingReceipt(false);
    }
  };

  const eventInfo = registration?.event || {};
  const paymentBadgeColor =
    registration?.paymentStatus === 'paid'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      : registration?.paymentStatus === 'failed'
        ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
        : 'bg-amber-500/15 text-amber-300 border-amber-500/30';

  return (
    <div className="min-h-screen bg-black text-[#f0eff4] relative overflow-x-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(ellipse 90% 55% at 50% 0%, rgba(245, 166, 35, 0.08) 0%, rgba(233, 30, 140, 0.04) 45%, transparent 80%)',
        }}
      />

      <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/logo4.png" alt="Oyster Kode Club" className="w-8 h-8 object-contain" />
            <span
              className="text-xs font-extrabold uppercase tracking-[0.1em] bg-clip-text text-transparent"
              style={{
                backgroundImage: 'linear-gradient(135deg, #f5a623 0%, #f0603a 50%, #e91e8c 100%)',
              }}
            >
              Oyster Kode Club
            </span>
          </div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400 hover:text-[#f5a623] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Events
          </Link>
        </div>

        <div className="rounded-2xl border border-neutral-800 bg-black p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-xl bg-[#f5a623]/15 border border-[#f5a623]/40 flex items-center justify-center shrink-0">
              <QrCode className="h-5 w-5 text-[#f5a623]" />
            </div>
            <div>
              <span className="text-xs font-mono uppercase tracking-widest text-[#f5a623]">
                Self-Service Portal
              </span>
              <h1 className="text-2xl font-bold text-white">Retrieve My QR Pass &amp; Receipt</h1>
              <p className="text-sm text-zinc-400 mt-1">
                Enter the email address and Registration ID from your confirmation screen or email to view your pass, payment status, WhatsApp link, and PDF receipt.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5">
              <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1.5">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@college.edu"
                className="w-full px-3.5 py-2.5 text-sm border border-white/20 bg-[#141417] text-white placeholder:text-zinc-500 rounded-lg focus:outline-none focus:border-[#f5a623]"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1.5">
                Registration ID *
              </label>
              <input
                type="text"
                required
                value={registrationCode}
                onChange={(e) => setRegistrationCode(e.target.value.toUpperCase())}
                placeholder="REG-2026-ABC12"
                className="w-full px-3.5 py-2.5 text-sm font-mono uppercase border border-white/20 bg-[#141417] text-white placeholder:text-zinc-500 rounded-lg focus:outline-none focus:border-[#f5a623]"
              />
            </div>
            <div className="sm:col-span-3 flex items-end">
              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#f5a623] text-black text-sm font-bold hover:bg-[#fbbf24] transition-colors cursor-pointer disabled:opacity-60"
              >
                <Search className="h-4 w-4" />
                {loading ? 'Searching...' : 'Find Pass'}
              </button>
            </div>
          </form>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 flex items-center gap-2.5 text-sm text-rose-200">
              <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {registration && (
            <div className="space-y-5 pt-4 border-t border-white/10">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#f5a623]">
                    {registration.registrationCode}
                  </span>
                  <h2 className="text-xl font-bold text-white mt-0.5">{eventInfo.title}</h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-zinc-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#f5a623]" />
                      {formatDateTime(eventInfo.eventDate)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#e91e8c]" />
                      {eventInfo.venue}
                    </span>
                  </div>
                </div>
                <span className="px-3 py-1 text-xs font-semibold uppercase rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  {registration.registrationStatus}
                </span>
              </div>

              <div className="bg-[#1c1c21] border border-white/10 rounded-xl p-4 sm:p-5 space-y-3 text-sm">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <span className="text-xs text-zinc-400">Participant</span>
                  <span className="font-medium text-white">{registration.studentName}</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <span className="text-xs text-zinc-400">Email</span>
                  <span className="font-medium text-white break-all">{registration.email}</span>
                </div>
                {registration.isPaidRegistration && (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 border-t border-white/10 pt-2.5">
                      <span className="text-xs text-zinc-400 inline-flex items-center gap-1.5">
                        <CreditCard className="h-3.5 w-3.5 text-[#f5a623]" />
                        Category &amp; Fee
                      </span>
                      <span className="font-medium text-[#f5a623]">
                        {registration.pricingCategoryName} (
                        {registration.entryType === 'team'
                          ? `Team of ${registration.teamSize}`
                          : registration.entryType === 'duo'
                            ? 'Duo'
                            : 'Solo'}
                        ) — ₹{registration.feeAmount}
                      </span>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                      <span className="text-xs text-zinc-400">Payment Status</span>
                      <span className={`self-start sm:self-auto px-2.5 py-0.5 text-xs font-semibold uppercase rounded-full border ${paymentBadgeColor}`}>
                        {registration.paymentStatus}
                      </span>
                    </div>
                    {registration.razorpayPaymentId && (
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                        <span className="text-xs text-zinc-400">Razorpay Payment ID</span>
                        <span className="font-mono text-xs text-emerald-300 break-all">
                          {registration.razorpayPaymentId}
                        </span>
                      </div>
                    )}
                  </>
                )}
              </div>

              {registration.registrationStatus !== 'cancelled' && (
                <RegistrationQrPass registration={registration} event={eventInfo} />
              )}

              {Array.isArray(registration.teamMembers) && registration.teamMembers.length > 0 && (
                <div className="bg-[#1c1c21] border border-white/10 rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-[#f5a623]">
                    <Users className="h-3.5 w-3.5" />
                    Team Members ({registration.teamMembers.length + 1} total)
                  </div>
                  <div className="divide-y divide-white/10 text-xs">
                    {registration.teamMembers.map((m, idx) => (
                      <div
                        key={`${m.email}-${idx}`}
                        className="py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
                      >
                        <div>
                          <span className="text-zinc-400 mr-1.5">#{idx + 2}</span>
                          <span className="font-semibold text-white">{m.name}</span>
                          <span className="ml-2 font-mono text-[#f5a623]">{m.prn}</span>
                        </div>
                        <span className="text-zinc-400 break-all">{m.email}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleDownloadReceipt}
                  disabled={downloadingReceipt}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl border border-[#f5a623]/40 bg-[#f5a623]/10 text-[#f5a623] hover:bg-[#f5a623] hover:text-black transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Download className="h-4 w-4" />
                  {downloadingReceipt ? 'Generating PDF...' : 'Download Receipt PDF'}
                </button>

                {eventInfo.whatsappConfig?.enabled && eventInfo.whatsappConfig?.inviteLink && (
                  <a
                    href={eventInfo.whatsappConfig.inviteLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-emerald-500 text-black hover:bg-emerald-400 transition-colors"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Join WhatsApp Group
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

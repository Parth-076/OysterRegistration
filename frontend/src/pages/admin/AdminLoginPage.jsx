import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Lock, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage } from '../../services/api';
import Button from '../../components/common/Button';
import ErrorBanner from '../../components/common/ErrorBanner';

export default function AdminLoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const redirectTo = location.state?.from?.pathname || '/admin';

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-black text-[#f0eff4] relative overflow-hidden flex flex-col justify-center py-12 px-4 sm:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(ellipse 90% 55% at 50% 0%, rgba(245, 166, 35, 0.08) 0%, rgba(233, 30, 140, 0.04) 45%, transparent 80%)',
        }}
      />
      <div className="relative z-10 sm:mx-auto sm:w-full sm:max-w-md">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-[#f5a623] mb-8 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Public Website
        </Link>

        <div className="bg-[#141417]/90 backdrop-blur-xl border border-white/10 rounded-2xl p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div
              className="h-10 w-10 text-white rounded-xl flex items-center justify-center shrink-0 shadow-[0_4px_14px_rgba(245,166,35,0.3)]"
              style={{
                background: 'linear-gradient(135deg, #f5a623 0%, #f0603a 50%, #e91e8c 100%)',
              }}
            >
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Administrator Sign In</h1>
              <p className="text-xs text-zinc-400">
                Restricted access for Oyster Kode Club coordinators
              </p>
            </div>
          </div>

          {error && (
            <div className="mb-5">
              <ErrorBanner message={error} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-semibold uppercase tracking-wide text-zinc-300 mb-1.5">
                Email Address
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@club.edu"
                className="w-full px-3.5 py-2.5 text-sm border border-white/12 rounded-lg bg-[#1c1c21] text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#f5a623]"
                required
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-semibold uppercase tracking-wide text-zinc-300 mb-1.5">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 py-2.5 text-sm border border-white/12 rounded-lg bg-[#1c1c21] text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#f5a623]"
                required
              />
            </div>

            <Button type="submit" loading={submitting} className="w-full py-2.5 mt-2">
              Sign In to Dashboard
            </Button>
          </form>

          <p className="mt-6 pt-5 border-t border-white/10 text-xs text-zinc-400 leading-relaxed">
            Admin accounts are provisioned via secure CLI seeding (`npm run seed:admin`). Public
            account registration is disabled.
          </p>
        </div>
      </div>
    </div>
  );
}

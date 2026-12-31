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
    <div className="min-h-screen bg-black text-white relative overflow-hidden flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="relative z-10 sm:mx-auto sm:w-full sm:max-w-md">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-white/60 hover:text-orange-400 mb-8 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Public Website
        </Link>

        <div className="bg-black border border-white/20 rounded-xl p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-10 w-10 bg-orange-500 text-black rounded-lg flex items-center justify-center shrink-0">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Administrator Sign In</h1>
              <p className="text-xs text-white/60">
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
              <label htmlFor="admin-email" className="block text-xs font-semibold uppercase tracking-wide text-white/80 mb-1.5">
                Email Address
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="oysterkode@ritindia.edu"
                className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-lg bg-black text-white placeholder:text-white/35 focus:outline-none focus:border-orange-500"
                required
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-semibold uppercase tracking-wide text-white/80 mb-1.5">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-lg bg-black text-white placeholder:text-white/35 focus:outline-none focus:border-orange-500"
                required
              />
            </div>

            <Button type="submit" loading={submitting} className="w-full py-2.5 mt-2">
              Sign In to Dashboard
            </Button>
          </form>

          <p className="mt-6 pt-5 border-t border-white/15 text-xs text-white/55 leading-relaxed">
            Admin accounts are provisioned via secure CLI seeding (`npm run seed:admin`). Public
            account registration is disabled.
          </p>
        </div>
      </div>
    </div>
  );
}

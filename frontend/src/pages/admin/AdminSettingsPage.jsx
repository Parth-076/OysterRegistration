import { useState } from 'react';
import { Check } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { updateAdminSettings } from '../../services/authService';
import { getErrorMessage } from '../../services/api';
import Button from '../../components/common/Button';
import ErrorBanner from '../../components/common/ErrorBanner';

export default function AdminSettingsPage() {
  const { admin, setAdmin } = useAuth();
  const [name, setName] = useState(admin?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword && newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSaving(true);
    try {
      const payload = { name: name.trim() };
      if (newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }
      const updated = await updateAdminSettings(payload);
      setAdmin(updated);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess('Administrator profile settings updated.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Settings</h1>
        <p className="text-sm text-white/60 mt-1">
          Manage your administrator profile and security credentials.
        </p>
      </div>

      {error && <ErrorBanner message={error} />}
      {success && (
        <div className="border border-orange-500/40 bg-orange-500/10 px-4 py-3 rounded-xl flex items-center gap-2 text-sm text-orange-300">
          <Check className="h-4 w-4 shrink-0 text-orange-400" />
          <span>{success}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-black border border-white/15 rounded-xl p-6 space-y-5"
      >
        <div>
          <h2 className="text-sm font-semibold text-white uppercase tracking-wide mb-4">
            Profile Information
          </h2>
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-xs font-medium text-white/75 mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-white/20 bg-black text-white rounded-lg focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-white/75 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={admin?.email || ''}
                disabled
                className="w-full px-3 py-2 text-sm border border-white/10 bg-white/5 text-white/45 rounded-lg cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-white/75 mb-1.5">
                Role
              </label>
              <input
                type="text"
                value={admin?.role || 'admin'}
                disabled
                className="w-full px-3 py-2 text-sm border border-white/10 bg-white/5 text-white/45 rounded-lg uppercase cursor-not-allowed"
              />
            </div>
          </div>
        </div>

        <div className="pt-5 border-t border-white/15">
          <h2 className="text-sm font-semibold text-white uppercase tracking-wide mb-4">
            Change Password
          </h2>
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-xs font-medium text-white/75 mb-1.5">
                Current Password
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Required only when changing password"
                className="w-full px-3 py-2 text-sm border border-white/20 bg-black text-white placeholder:text-white/35 rounded-lg focus:outline-none focus:border-orange-500"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-white/75 mb-1.5">
                  New Password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  className="w-full px-3 py-2 text-sm border border-white/20 bg-black text-white placeholder:text-white/35 rounded-lg focus:outline-none focus:border-orange-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-white/75 mb-1.5">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="w-full px-3 py-2 text-sm border border-white/20 bg-black text-white placeholder:text-white/35 rounded-lg focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <Button type="submit" loading={saving}>
            Save Changes
          </Button>
        </div>
      </form>
    </div>
  );
}

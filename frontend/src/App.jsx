import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/common/ProtectedRoute';

import PublicLayout from './layouts/PublicLayout';
import AdminLayout from './layouts/AdminLayout';

import HomePage from './pages/public/HomePage';
import AboutUsPage from './pages/public/AboutUsPage';
import EventDetailsPage from './pages/public/EventDetailsPage';
import EventRegisterPage from './pages/public/EventRegisterPage';
import MyPassPage from './pages/public/MyPassPage';
import PanelPortalPage from './pages/public/PanelPortalPage';

import AdminLoginPage from './pages/admin/AdminLoginPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminEventsPage from './pages/admin/AdminEventsPage';
import AdminEventEditorPage from './pages/admin/AdminEventEditorPage';
import AdminEventManagePage from './pages/admin/AdminEventManagePage';
import AdminRegistrationsPage from './pages/admin/AdminRegistrationsPage';
import AdminSettingsPage from './pages/admin/AdminSettingsPage';
import AdminQuickScanPage from './pages/admin/AdminQuickScanPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Facing Website */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/events/:slug" element={<EventDetailsPage />} />
          </Route>

          {/* Standalone Club-Themed Pages (deep black, no Oyster Kode Club header/footer) */}
          <Route path="/about" element={<AboutUsPage />} />
          <Route path="/why-join-us" element={<AboutUsPage />} />
          <Route path="/events/:slug/register" element={<EventRegisterPage />} />
          <Route path="/my-pass" element={<MyPassPage />} />

          {/* Admin Authentication */}
          <Route path="/admin/login" element={<AdminLoginPage />} />

          {/* Protected Admin Dashboard */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminDashboardPage />} />
            <Route path="events" element={<AdminEventsPage />} />
            <Route path="events/new" element={<AdminEventEditorPage />} />
            <Route path="events/:id" element={<AdminEventManagePage />} />
            <Route path="events/:id/edit" element={<AdminEventEditorPage />} />
            <Route path="scan" element={<AdminQuickScanPage />} />
            <Route path="registrations" element={<AdminRegistrationsPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>

          {/* Direct Interview Panel Portal (no admin login required, e.g. /panel1, /panel2) */}
          <Route path="/panel/:slug" element={<PanelPortalPage />} />
          <Route path="/:slug" element={<PanelPortalPage />} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

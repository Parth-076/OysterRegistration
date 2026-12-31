import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarDays,
  PlusSquare,
  QrCode,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const CLUB_NAME = 'Oyster Kode Club';

const navItems = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/scan', label: 'Scan QR', icon: QrCode, end: true },
  { to: '/admin/events', label: 'Events', icon: CalendarDays, end: false },
  { to: '/admin/events/new', label: 'Create Event', icon: PlusSquare, end: true },
  { to: '/admin/registrations', label: 'Registrations', icon: Users, end: true },
  { to: '/admin/settings', label: 'Settings', icon: Settings, end: true },
];

export default function AdminLayout() {
  const { admin, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-black text-white">
      <div className="px-5 h-16 border-b border-white/15 flex items-center justify-between">
        <Link to="/admin" className="flex items-center gap-2.5" onClick={() => setSidebarOpen(false)}>
          <img src="/logo4.png" alt="Oyster Kode Club" className="h-7 w-7 object-contain" />
          <div>
            <span className="block text-xs font-extrabold tracking-wider uppercase text-white">
              {CLUB_NAME}
            </span>
            <span className="block text-[10px] text-orange-500 font-medium">Admin Console</span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1 text-white/60 hover:text-white cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                  isActive
                    ? 'bg-orange-500 text-black font-semibold'
                    : 'text-white/70 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/15 space-y-2">
        <Link
          to="/"
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between px-3 py-2 rounded-lg text-xs text-white/80 hover:bg-white/5 hover:text-white transition-colors"
        >
          <span>View Public Site</span>
          <ExternalLink className="h-3.5 w-3.5 text-orange-500" />
        </Link>

        <div className="px-3 py-2 border-t border-white/15">
          <p className="text-xs font-medium text-white truncate">{admin?.name}</p>
          <p className="text-[11px] text-white/55 truncate">{admin?.email}</p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-white/70 hover:bg-white/5 hover:text-orange-400 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-black text-white flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-white/15 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/80"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-10 border-r border-white/15">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden h-14 bg-black border-b border-white/15 px-4 flex items-center justify-between sticky top-0 z-30">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="p-2 -ml-2 text-white hover:bg-white/10 rounded-lg cursor-pointer"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-xs font-bold uppercase tracking-wider text-white">{CLUB_NAME} Admin</span>
          <Link
            to="/admin/scan"
            className="p-2 -mr-2 text-orange-400 hover:bg-white/10 rounded-lg"
            aria-label="Quick Scan QR"
            title="Quick Scan QR"
          >
            <QrCode className="h-5 w-5" />
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

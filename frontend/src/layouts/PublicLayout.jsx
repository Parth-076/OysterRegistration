import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, X, ArrowUpRight, Mail, MapPin, Clock } from 'lucide-react';

const CLUB_NAME = import.meta.env.VITE_CLUB_NAME || 'APEX SOCIETY';

export default function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const isHome = pathname === '/';

  return (
    <div className="min-h-screen flex flex-col bg-white text-black">
      {!isHome && (
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="h-9 w-9 bg-black text-white flex items-center justify-center rounded-sm font-mono text-sm font-bold tracking-tighter">
              AX
            </div>
            <div>
              <span className="block text-sm font-bold tracking-wider uppercase text-black">
                {CLUB_NAME}
              </span>
              <span className="block text-[11px] text-neutral-500 leading-none">
                Student Chapter
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `transition-colors ${
                  isActive ? 'text-black font-semibold' : 'text-neutral-600 hover:text-black'
                }`
              }
            >
              Events
            </NavLink>
            <NavLink
              to="/about"
              className={({ isActive }) =>
                `transition-colors ${
                  isActive ? 'text-black font-semibold' : 'text-neutral-600 hover:text-black'
                }`
              }
            >
              About
            </NavLink>
            <a href="/#contact" className="text-neutral-600 hover:text-black transition-colors">
              Contact
            </a>
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 border border-black rounded-md text-xs font-medium text-black hover:bg-black hover:text-white transition-colors"
            >
              Admin Portal
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </nav>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-md border border-neutral-300 text-black hover:border-black cursor-pointer"
            aria-label="Toggle navigation"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {menuOpen && (
          <div className="md:hidden border-t border-neutral-200 bg-white px-4 py-4 space-y-3 text-sm">
            <Link
              to="/"
              onClick={() => setMenuOpen(false)}
              className="block py-1.5 font-medium text-black"
            >
              Events
            </Link>
            <Link
              to="/about"
              onClick={() => setMenuOpen(false)}
              className="block py-1.5 text-neutral-600"
            >
              About
            </Link>
            <a
              href="/#contact"
              onClick={() => setMenuOpen(false)}
              className="block py-1.5 text-neutral-600"
            >
              Contact
            </a>
            <Link
              to="/admin"
              onClick={() => setMenuOpen(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-black rounded-md text-xs font-medium text-black"
            >
              Admin Portal
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
        </header>
      )}

      <main className="flex-1">
        <Outlet />
      </main>

      {!isHome && (
        <footer id="contact" className="bg-black text-white border-t border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="h-8 w-8 bg-white text-black flex items-center justify-center rounded-sm font-mono text-xs font-bold">
                  AX
                </div>
                <span className="text-sm font-bold tracking-wider uppercase">{CLUB_NAME}</span>
              </div>
              <p className="text-sm text-neutral-400 leading-relaxed max-w-sm">
                A student-led engineering and design collective organizing technical symposia,
                workshops, and campus hackathons throughout the academic year.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-widest text-neutral-400 mb-4">
                Contact Information
              </h3>
              <ul className="space-y-3 text-sm text-neutral-300">
                <li className="flex items-start gap-2.5">
                  <MapPin className="h-4 w-4 text-neutral-400 shrink-0 mt-0.5" />
                  <span>Room 302, Student Innovation Center, Engineering Block</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 text-neutral-400 shrink-0" />
                  <a href="mailto:hello@apexsociety.edu" className="hover:text-white underline underline-offset-4">
                    hello@apexsociety.edu
                  </a>
                </li>
                <li className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 text-neutral-400 shrink-0" />
                  <span>Mon – Fri, 10:00 AM – 5:30 PM</span>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-widest text-neutral-400 mb-4">
                Navigation
              </h3>
              <ul className="space-y-2.5 text-sm text-neutral-300">
                <li>
                  <Link to="/" className="hover:text-white transition-colors">
                    Upcoming Events
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="hover:text-white transition-colors">
                    About the Club
                  </Link>
                </li>
                <li>
                  <Link to="/admin/login" className="hover:text-white transition-colors">
                    Coordinator Login
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-neutral-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs text-neutral-500">
            <p>&copy; {new Date().getFullYear()} {CLUB_NAME}. All rights reserved.</p>
            <p>Built for student event operations & registration management.</p>
          </div>
        </div>
        </footer>
      )}
    </div>
  );
}

import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, X, ArrowUpRight, Mail, MapPin, Clock } from 'lucide-react';

const CLUB_NAME = 'Oyster Kode Club';

export default function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const isHome = pathname === '/';

  return (
    <div className="min-h-screen flex flex-col bg-black text-[#f0eff4]">
      {!isHome && (
        <header className="sticky top-0 z-40 bg-black/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 group">
            <img src="/logo4.png" alt="Oyster Kode Club" className="h-9 w-9 object-contain" />
            <div>
              <span
                className="block text-sm font-extrabold tracking-wider uppercase bg-clip-text text-transparent"
                style={{
                  backgroundImage: 'linear-gradient(135deg, #f5a623 0%, #f0603a 50%, #e91e8c 100%)',
                }}
              >
                {CLUB_NAME}
              </span>
              <span className="block text-[11px] text-zinc-400 leading-none">
                Events &amp; Registrations
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `transition-colors ${
                  isActive ? 'text-white font-semibold' : 'text-zinc-400 hover:text-white'
                }`
              }
            >
              Events
            </NavLink>
            <NavLink
              to="/about"
              className={({ isActive }) =>
                `transition-colors ${
                  isActive ? 'text-white font-semibold' : 'text-zinc-400 hover:text-white'
                }`
              }
            >
              About
            </NavLink>
            <NavLink
              to="/my-pass"
              className={({ isActive }) =>
                `transition-colors ${
                  isActive ? 'text-white font-semibold' : 'text-zinc-400 hover:text-white'
                }`
              }
            >
              My Pass
            </NavLink>
            <a href="/#contact" className="text-zinc-400 hover:text-white transition-colors">
              Contact
            </a>
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 border border-[#f5a623]/40 rounded-lg text-xs font-semibold text-white hover:border-[#e91e8c] hover:bg-[#e91e8c]/10 transition-colors"
            >
              Admin Portal
              <ArrowUpRight className="h-3.5 w-3.5 text-[#f5a623]" />
            </Link>
          </nav>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg border border-white/15 text-white hover:border-[#f5a623] cursor-pointer"
            aria-label="Toggle navigation"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {menuOpen && (
          <div className="md:hidden border-t border-white/10 bg-[#0c0c0e] px-4 py-4 space-y-3 text-sm">
            <Link
              to="/"
              onClick={() => setMenuOpen(false)}
              className="block py-1.5 font-medium text-white"
            >
              Events
            </Link>
            <Link
              to="/about"
              onClick={() => setMenuOpen(false)}
              className="block py-1.5 text-zinc-400 hover:text-white"
            >
              About
            </Link>
            <Link
              to="/my-pass"
              onClick={() => setMenuOpen(false)}
              className="block py-1.5 text-zinc-400 hover:text-white"
            >
              My Pass
            </Link>
            <a
              href="/#contact"
              onClick={() => setMenuOpen(false)}
              className="block py-1.5 text-zinc-400 hover:text-white"
            >
              Contact
            </a>
            <Link
              to="/admin"
              onClick={() => setMenuOpen(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#f5a623]/40 rounded-lg text-xs font-semibold text-white"
            >
              Admin Portal
              <ArrowUpRight className="h-3.5 w-3.5 text-[#f5a623]" />
            </Link>
          </div>
        )}
        </header>
      )}

      <main className="flex-1">
        <Outlet />
      </main>

      {!isHome && (
        <footer id="contact" className="bg-black text-white border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <img src="/logo4.png" alt="Oyster Kode Club" className="h-8 w-8 object-contain" />
                <span
                  className="text-sm font-extrabold tracking-wider uppercase bg-clip-text text-transparent"
                  style={{
                    backgroundImage: 'linear-gradient(135deg, #f5a623 0%, #f0603a 50%, #e91e8c 100%)',
                  }}
                >
                  {CLUB_NAME}
                </span>
              </div>
              <p className="text-sm text-zinc-400 leading-relaxed max-w-sm">
                More than a coding club — a launchpad for the next generation of builders.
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
                  <a href="mailto:oysterkode@ritindia.edu" className="hover:text-white underline underline-offset-4">
                    oysterkode@ritindia.edu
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
                  <Link to="/my-pass" className="hover:text-white transition-colors">
                    Retrieve My Pass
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

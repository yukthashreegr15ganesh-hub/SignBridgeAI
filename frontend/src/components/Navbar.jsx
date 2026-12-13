import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Hand, Menu, X } from 'lucide-react';

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/studio', label: 'Live Studio' },
  { to: '/upload', label: 'Image Sign' },
  { to: '/text-builder', label: 'Text Builder' },
  { to: '/learning', label: 'Learning Centre' },
  { to: '/history', label: 'History' },
  { to: '/analytics', label: 'Analytics' },
  { to: '/settings', label: 'Settings' },
  { to: '/about', label: 'About Model' },
];

export default function Navbar({ backendStatus = 'checking' }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const badgeStyle =
    backendStatus === 'healthy'
      ? 'bg-teal-50 text-teal-700 border-teal-200'
      : backendStatus === 'offline'
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-slate-50 text-slate-600 border-slate-200';

  const badgeLabel =
    backendStatus === 'healthy'
      ? 'API Connected'
      : backendStatus === 'offline'
        ? 'API Offline'
        : 'Checking API...';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <span className="w-9 h-9 rounded-xl gradient-cyan-btn text-white flex items-center justify-center shadow-sm">
              <Hand className="w-5 h-5" />
            </span>
            <div className="leading-tight">
              <span className="block font-bold text-slate-900 text-sm sm:text-base tracking-tight whitespace-nowrap">
                SignBridge AI
              </span>
              <span className="hidden 2xl:block text-[11px] text-slate-500 font-medium">
                Sign Beyond Words.
              </span>
            </div>
          </Link>

          <nav aria-label="Primary Navigation" className="hidden xl:flex items-center gap-0.5">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `px-2 py-1.5 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-sky-50 text-sky-700'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border whitespace-nowrap ${badgeStyle}`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  backendStatus === 'healthy'
                    ? 'bg-teal-500'
                    : backendStatus === 'offline'
                      ? 'bg-amber-500'
                      : 'bg-slate-400'
                }`}
              />
              {badgeLabel}
            </span>

            <button
              type="button"
              onClick={() => setMobileOpen((p) => !p)}
              className="xl:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {mobileOpen && (
        <div className="xl:hidden border-t border-slate-200 bg-white px-4 py-3">
          <nav aria-label="Mobile Navigation" className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-sky-50 text-sky-700 border border-sky-200'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}

import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X, PhoneCall, ExternalLink, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BUSINESS_INFO } from '../lib/constants';

export interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
}

interface PortalLayoutProps {
  portalTitle: string;
  roleBadge: string;
  navItems: NavItem[];
}

export function PortalLayout({ portalTitle, roleBadge, navItems }: PortalLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate('/staff/login');
  };

  return (
    <div className="flex min-h-screen bg-ekvant-surface">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-ekvant-navy text-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
          <Link to="/" className="flex items-center gap-2.5">
            <img
              src={BUSINESS_INFO.logoPath}
              alt={BUSINESS_INFO.name}
              className="h-10 w-auto rounded-lg bg-white p-1"
            />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-300 hover:bg-white/10 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-white/10 px-4 py-3">
          <span className="inline-block rounded-full bg-ekvant-cyan/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-ekvant-cyan">
            {roleBadge}
          </span>
          <p className="mt-1 truncate text-sm font-semibold text-white">{profile?.full_name}</p>
          <p className="text-xs text-slate-300">{profile?.mobile}</p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-ekvant-royal text-white shadow-sm ring-1 ring-ekvant-cyan/40'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-white/10 p-3 space-y-2">
          <Link
            to="/"
            className="flex items-center justify-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Public Website
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/30"
          >
            <LogOut className="h-4 w-4" />
            Secure Logout
          </button>
          <p className="pt-1 text-center text-[10px] text-slate-400">
            {BUSINESS_INFO.footerBranding}
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-bold text-ekvant-navy sm:text-lg">{portalTitle}</h1>
              <p className="text-xs text-slate-500">{BUSINESS_INFO.location}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {profile?.role === 'owner_admin' && (
              <Link
                to="/admin/settings#password"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-ekvant-navy hover:bg-slate-50"
              >
                <KeyRound className="h-3.5 w-3.5 text-ekvant-royal" />
                <span className="hidden sm:inline">Change Password</span>
              </Link>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              Live Sync
            </span>
            <a
              href={`tel:${BUSINESS_INFO.phone}`}
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-ekvant-royal hover:bg-slate-50 sm:inline-flex"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              {BUSINESS_INFO.phone}
            </a>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

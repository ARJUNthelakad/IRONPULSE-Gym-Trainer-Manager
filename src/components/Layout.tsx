import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Activity,
  CalendarCheck,
  CreditCard,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Plus,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useGym } from '../context/GymContext';
import { computeFeeStatus } from '../utils/gymLogic';
import { ClientFormModal } from './ClientFormModal';

interface LayoutProps {
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/clients', label: 'Clients', icon: Users, end: false },
  { to: '/fees', label: 'Fees & Billing', icon: CreditCard, end: false },
  { to: '/attendance', label: 'Attendance & QR', icon: CalendarCheck, end: false },
  { to: '/reminders', label: 'WhatsApp Hub', icon: MessageSquare, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
];

function getPageTitle(pathname: string): { section: string; sub?: string } {
  if (pathname === '/') return { section: 'Dashboard' };
  if (pathname.startsWith('/clients/')) return { section: 'Clients', sub: 'Athlete Profile' };
  if (pathname.startsWith('/clients')) return { section: 'Clients' };
  if (pathname.startsWith('/fees')) return { section: 'Fees & Billing' };
  if (pathname.startsWith('/attendance')) return { section: 'Attendance & QR' };
  if (pathname.startsWith('/reminders')) return { section: 'WhatsApp Hub' };
  if (pathname.startsWith('/settings')) return { section: 'Settings' };
  return { section: 'Dashboard' };
}

export function Layout({ children }: LayoutProps) {
  const { state, todayISO, toast, dismissToast } = useGym();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [addClientOpen, setAddClientOpen] = useState(false);

  const overdueCount = state.clients.filter(
    (c) => c.status === 'active' && computeFeeStatus(c.nextDueDate, todayISO) === 'overdue'
  ).length;

  const breadcrumb = getPageTitle(location.pathname);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-[var(--border-hairline)]">
          <NavLink
            to="/"
            className="flex items-center gap-2.5 font-display font-extrabold tracking-tight text-lg text-[var(--text-primary)] whitespace-nowrap shrink-0"
          >
            <span className="w-7 h-7 rounded-md bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            </span>
            <span>IRONPULSE</span>
          </NavLink>
        </div>

        <nav aria-label="Main navigation" className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </span>
              {to === '/fees' && overdueCount > 0 && (
                <span className="font-mono text-xs font-semibold text-[var(--status-overdue)]">
                  {overdueCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="px-6 py-4 border-t border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
          <div className="font-medium text-[var(--text-primary)] truncate">
            {state.settings.trainerName}
          </div>
          <div className="truncate mt-0.5">{state.settings.gymName}</div>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] bg-[var(--bg-surface)] border-r border-[var(--border-hairline)] flex flex-col h-full">
            <div className="h-14 px-5 flex items-center justify-between border-b border-[var(--border-hairline)]">
              <span className="flex items-center gap-2 font-display font-extrabold tracking-tight text-base">
                <span className="w-6 h-6 rounded-md bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center justify-center">
                  <Activity className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                </span>
                IRONPULSE
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav aria-label="Mobile navigation" className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3 py-3 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                    }`
                  }
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </span>
                  {to === '/fees' && overdueCount > 0 && (
                    <span className="font-mono text-xs font-semibold text-[var(--status-overdue)]">
                      {overdueCount}
                    </span>
                  )}
                </NavLink>
              ))}
            </nav>
            <div className="px-5 py-4 border-t border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
              <div className="font-medium text-[var(--text-primary)] truncate">
                {state.settings.trainerName}
              </div>
              <div className="truncate mt-0.5">{state.settings.gymName}</div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
        <header className="h-14 lg:h-16 sticky top-0 z-30 bg-[var(--bg-canvas)]/95 backdrop-blur-sm border-b border-[var(--border-hairline)] px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-[var(--text-muted)] hidden sm:inline truncate">
                {state.settings.gymName}
              </span>
              <span className="text-[var(--text-muted)] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-display font-semibold text-[var(--text-primary)] truncate">
                {breadcrumb.section}
              </span>
              {breadcrumb.sub && (
                <>
                  <span className="text-[var(--text-muted)]" aria-hidden="true">
                    /
                  </span>
                  <span className="text-[var(--text-secondary)] truncate">{breadcrumb.sub}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setAddClientOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Add Client</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 lg:px-8 py-6 lg:py-8 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Global Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg px-4 py-3 flex items-center justify-between gap-4 shadow-lg"
        >
          <span className="text-sm text-[var(--text-primary)]">{toast.message}</span>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {addClientOpen && (
        <ClientFormModal
          onClose={() => setAddClientOpen(false)}
        />
      )}
    </div>
  );
}

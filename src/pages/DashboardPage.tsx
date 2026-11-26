import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, CreditCard, ExternalLink, QrCode } from 'lucide-react';
import { useGym } from '../context/GymContext';
import type { Client } from '../types/gym';
import {
  buildMonthlyTrend,
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  calculateDashboardMetrics,
  computeFeeStatus,
  formatCurrency,
  formatShortDate,
  getDaysOverdueOrRemaining,
  getInitials,
} from '../utils/gymLogic';
import { RevenueTrendChart } from '../components/PerformanceChart';
import { PaymentModal } from '../components/PaymentModal';
import { QrPassModal } from '../components/QrPassModal';

export function DashboardPage() {
  const { state, todayISO, toggleAttendance, showToast } = useGym();
  const [payingClient, setPayingClient] = useState<Client | null>(null);
  const [qrClient, setQrClient] = useState<Client | null>(null);

  const metrics = useMemo(
    () => calculateDashboardMetrics(state.clients, state.payments, state.attendance, todayISO),
    [state.clients, state.payments, state.attendance, todayISO]
  );

  const trendData = useMemo(
    () => buildMonthlyTrend(state.payments, state.attendance, todayISO, 6),
    [state.payments, state.attendance, todayISO]
  );

  const actionQueue = useMemo(() => {
    return state.clients
      .filter((c) => c.status === 'active')
      .map((client) => ({
        client,
        status: computeFeeStatus(client.nextDueDate, todayISO),
        daysDiff: getDaysOverdueOrRemaining(client.nextDueDate, todayISO),
      }))
      .filter((item) => item.status === 'overdue' || item.status === 'due_soon')
      .sort((a, b) => a.daysDiff - b.daysDiff);
  }, [state.clients, todayISO]);

  const todayPresentIds = useMemo(
    () => new Set(state.attendance.filter((a) => a.date === todayISO).map((a) => a.clientId)),
    [state.attendance, todayISO]
  );

  const activeClients = useMemo(
    () => state.clients.filter((c) => c.status === 'active'),
    [state.clients]
  );

  const overdueTemplate =
    state.templates.find((t) => t.category === 'overdue') ?? state.templates[0];
  const dueSoonTemplate =
    state.templates.find((t) => t.category === 'due_soon') ?? state.templates[0];

  const handleQuickToggleCheckIn = (client: Client) => {
    const nowPresent = toggleAttendance(client.id, todayISO, 'manual');
    showToast(
      nowPresent ? `${client.name} checked in for today.` : `Removed ${client.name}'s check-in.`,
      'info'
    );
  };

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-[var(--text-primary)]">
            Training Floor Overview
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Daily collections, attendance compliance, and upcoming member renewals.
          </p>
        </div>
        <div className="text-xs font-mono text-[var(--text-muted)]">
          Today · {formatShortDate(todayISO)}
        </div>
      </div>

      {/* 4-Column KPI Strip — Single-elevation bordered strip */}
      <section aria-label="Key metrics" className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            Monthly Revenue
          </div>
          <div className="mt-2 font-mono font-bold text-xl sm:text-3xl tabular-nums text-[var(--text-primary)]">
            {formatCurrency(metrics.monthlyRevenue, state.settings.currency)}
          </div>
          <div className="mt-1.5 text-xs text-[var(--text-secondary)]">
            Current billing month
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            Overdue Fees
          </div>
          <div className="mt-2 font-mono font-bold text-xl sm:text-3xl tabular-nums text-[var(--status-overdue)]">
            {formatCurrency(metrics.overdueAmount, state.settings.currency)}
          </div>
          <div className="mt-1.5 text-xs text-[var(--text-secondary)] flex items-center gap-1.5 flex-wrap">
            <span className="font-mono tabular-nums">{metrics.overdueCount} overdue</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{metrics.dueSoonCount} due soon</span>
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            Today&apos;s Attendance
          </div>
          <div className="mt-2 font-mono font-bold text-xl sm:text-3xl tabular-nums text-[var(--text-primary)]">
            {metrics.todayCheckIns}
            <span className="text-sm sm:text-base font-normal text-[var(--text-muted)]">
              /{metrics.activeClients}
            </span>
          </div>
          <div className="mt-1.5 text-xs text-[var(--text-secondary)]">
            <span className="font-mono tabular-nums text-[var(--accent)]">
              {metrics.attendanceRateToday}%
            </span>{' '}
            checked in today
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            Active Roster
          </div>
          <div className="mt-2 font-mono font-bold text-xl sm:text-3xl tabular-nums text-[var(--text-primary)]">
            {metrics.activeClients}
          </div>
          <div className="mt-1.5 text-xs text-[var(--text-secondary)]">
            {metrics.totalClients - metrics.activeClients}{' '}
            {metrics.totalClients - metrics.activeClients === 1
              ? 'paused membership'
              : 'paused memberships'}
          </div>
        </div>
      </section>

      {/* Main Two-Column Grid: Chart + Action Queue */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Revenue & Session Chart */}
        <section className="xl:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-6 flex flex-col justify-between">
          <RevenueTrendChart data={trendData} currency={state.settings.currency} />
        </section>

        {/* Priority Fee Follow-Up Queue */}
        <section className="xl:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl flex flex-col">
          <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display font-semibold text-base text-[var(--text-primary)]">
                Fee Action Queue
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Overdue and upcoming renewals requiring follow-up
              </p>
            </div>
            <Link
              to="/fees"
              className="text-xs font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>All Fees</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          {actionQueue.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--text-muted)] my-auto">
              All active memberships are paid and up to date.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)] flex-1">
              {actionQueue.slice(0, 5).map(({ client, status, daysDiff }) => {
                const tpl = status === 'overdue' ? overdueTemplate : dueSoonTemplate;
                const waUrl = tpl
                  ? buildWhatsAppUrl(
                      client.phone,
                      buildWhatsAppMessage(tpl.body, client, state.settings),
                      state.settings.countryCode
                    )
                  : '#';

                return (
                  <li
                    key={client.id}
                    className="px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-[var(--bg-subtle)]/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/clients/${client.id}`}
                        className="font-medium text-sm text-[var(--text-primary)] hover:text-[var(--accent)] truncate block"
                      >
                        {client.name}
                      </Link>
                      <div className="text-xs mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`font-medium ${
                            status === 'overdue'
                              ? 'text-[var(--status-overdue)]'
                              : 'text-[var(--status-warning)]'
                          }`}
                        >
                          {status === 'overdue'
                            ? `${Math.abs(daysDiff)}d overdue`
                            : daysDiff === 0
                              ? 'Due today'
                              : `Due in ${daysDiff}d`}
                        </span>
                        <span className="text-[var(--text-muted)]" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                          {formatCurrency(client.monthlyFee, state.settings.currency)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Send WhatsApp reminder to ${client.name}`}
                        className="px-2.5 py-1.5 rounded-md text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <span>WhatsApp</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                      <button
                        type="button"
                        onClick={() => setPayingClient(client)}
                        aria-label={`Record payment for ${client.name}`}
                        className="px-2.5 py-1.5 rounded-md text-xs font-semibold bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <CreditCard className="w-3 h-3" aria-hidden="true" />
                        <span>Pay</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Today's Floor Check-In Strip */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-semibold text-base text-[var(--text-primary)]">
              Today&apos;s Floor Roll Call
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Tap any active athlete to toggle attendance or open their QR membership pass
            </p>
          </div>
          <Link
            to="/attendance"
            className="text-xs font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>Open QR Check-In Desk</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-xs font-medium text-[var(--text-muted)]">
                <th className="py-3 px-6">Client</th>
                <th className="py-3 px-4">Plan & Goal</th>
                <th className="py-3 px-4">Check-In Status</th>
                <th className="py-3 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] text-sm">
              {activeClients.slice(0, 6).map((client) => {
                const isPresent = todayPresentIds.has(client.id);
                const todayLog = state.attendance.find(
                  (a) => a.clientId === client.id && a.date === todayISO
                );

                return (
                  <tr
                    key={client.id}
                    className="hover:bg-[var(--bg-subtle)]/50 transition-colors"
                  >
                    <td className="py-3 px-6">
                      <div className="flex items-center gap-3">
                        <span className="w-8 h-8 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-display font-bold flex items-center justify-center text-[var(--text-primary)] shrink-0">
                          {getInitials(client.name)}
                        </span>
                        <div className="min-w-0">
                          <Link
                            to={`/clients/${client.id}`}
                            className="font-medium text-[var(--text-primary)] hover:text-[var(--accent)] block truncate"
                          >
                            {client.name}
                          </Link>
                          <span className="text-xs font-mono text-[var(--text-muted)]">
                            {client.memberCode}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-[var(--text-primary)] text-sm">{client.plan}</div>
                      <div className="text-xs text-[var(--text-muted)]">{client.goal}</div>
                    </td>
                    <td className="py-3 px-4">
                      {isPresent ? (
                        <span className="text-xs font-medium text-[var(--status-paid)] font-mono">
                          Present · {todayLog?.checkInTime ?? 'Logged'}
                        </span>
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">Not checked in</span>
                      )}
                    </td>
                    <td className="py-3 px-6 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setQrClient(client)}
                          aria-label={`View QR pass for ${client.name}`}
                          className="p-2 rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickToggleCheckIn(client)}
                          aria-label={
                            isPresent
                              ? `Undo check-in for ${client.name}`
                              : `Check in ${client.name}`
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                            isPresent
                              ? 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                              : 'bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)]'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isPresent ? 'Checked In' : 'Check In'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {payingClient && (
        <PaymentModal client={payingClient} onClose={() => setPayingClient(null)} />
      )}
      {qrClient && <QrPassModal client={qrClient} onClose={() => setQrClient(null)} />}
    </div>
  );
}

import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, ExternalLink, Search } from 'lucide-react';
import { useGym } from '../context/GymContext';
import type { Client, FeeStatus } from '../types/gym';
import {
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  computeFeeStatus,
  formatCurrency,
  formatDisplayDate,
  getDaysOverdueOrRemaining,
  getFeeStatusLabel,
} from '../utils/gymLogic';
import { PaymentModal } from '../components/PaymentModal';

type FeeFilter = 'all' | FeeStatus;

export function FeesPage() {
  const { state, todayISO } = useGym();
  const [filter, setFilter] = useState<FeeFilter>('all');
  const [search, setSearch] = useState('');
  const [payingClient, setPayingClient] = useState<Client | null>(null);

  const activeClientsWithBilling = useMemo(() => {
    return state.clients
      .filter((c) => c.status === 'active')
      .map((client) => ({
        client,
        status: computeFeeStatus(client.nextDueDate, todayISO),
        daysDiff: getDaysOverdueOrRemaining(client.nextDueDate, todayISO),
      }))
      .sort((a, b) => a.daysDiff - b.daysDiff);
  }, [state.clients, todayISO]);

  const summary = useMemo(() => {
    const currentMonthPrefix = todayISO.slice(0, 7);
    const collectedThisMonth = state.payments
      .filter((p) => p.date.startsWith(currentMonthPrefix))
      .reduce((sum, p) => sum + p.amount, 0);

    let overdueTotal = 0;
    let dueSoonTotal = 0;
    let overdueCount = 0;
    let dueSoonCount = 0;
    let paidCount = 0;

    for (const row of activeClientsWithBilling) {
      if (row.status === 'overdue') {
        overdueTotal += row.client.monthlyFee;
        overdueCount += 1;
      } else if (row.status === 'due_soon') {
        dueSoonTotal += row.client.monthlyFee;
        dueSoonCount += 1;
      } else {
        paidCount += 1;
      }
    }

    return {
      collectedThisMonth,
      overdueTotal,
      dueSoonTotal,
      overdueCount,
      dueSoonCount,
      paidCount,
    };
  }, [state.payments, activeClientsWithBilling, todayISO]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeClientsWithBilling.filter(({ client, status }) => {
      if (filter !== 'all' && status !== filter) return false;
      if (!q) return true;
      return (
        client.name.toLowerCase().includes(q) ||
        client.memberCode.toLowerCase().includes(q) ||
        client.plan.toLowerCase().includes(q)
      );
    });
  }, [activeClientsWithBilling, filter, search]);

  const overdueTemplate =
    state.templates.find((t) => t.category === 'overdue') ?? state.templates[0];
  const dueSoonTemplate =
    state.templates.find((t) => t.category === 'due_soon') ?? state.templates[0];

  const clientMap = useMemo(
    () => new Map(state.clients.map((c) => [c.id, c])),
    [state.clients]
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
          Fees & Billing Ledger
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Collect monthly renewals, monitor overdue dues, and send instant WhatsApp billing reminders.
        </p>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-5">
          <div className="text-xs text-[var(--text-muted)]">Collected This Month</div>
          <div className="mt-2 font-mono font-bold text-2xl tabular-nums text-[var(--status-paid)]">
            {formatCurrency(summary.collectedThisMonth, state.settings.currency)}
          </div>
          <div className="mt-1.5 text-xs text-[var(--text-secondary)]">
            {summary.paidCount} clients paid ahead
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-5">
          <div className="text-xs text-[var(--text-muted)]">Overdue Balance</div>
          <div className="mt-2 font-mono font-bold text-2xl tabular-nums text-[var(--status-overdue)]">
            {formatCurrency(summary.overdueTotal, state.settings.currency)}
          </div>
          <div className="mt-1.5 text-xs text-[var(--text-secondary)]">
            {summary.overdueCount} active clients past due
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-5">
          <div className="text-xs text-[var(--text-muted)]">Due Within 5 Days</div>
          <div className="mt-2 font-mono font-bold text-2xl tabular-nums text-[var(--status-warning)]">
            {formatCurrency(summary.dueSoonTotal, state.settings.currency)}
          </div>
          <div className="mt-1.5 text-xs text-[var(--text-secondary)]">
            {summary.dueSoonCount} upcoming renewals
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Filter billing status"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] self-start"
        >
          {(
            [
              { id: 'all', label: `All (${activeClientsWithBilling.length})` },
              { id: 'overdue', label: `Overdue (${summary.overdueCount})` },
              { id: 'due_soon', label: `Due Soon (${summary.dueSoonCount})` },
              { id: 'paid', label: `Paid (${summary.paidCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                filter === tab.id
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search
            className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="fees-search" className="sr-only">
            Search billing records
          </label>
          <input
            id="fees-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search client or plan..."
            className="w-full pl-10 pr-4 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>
      </div>

      {/* Billing Ledger Table */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl overflow-hidden">
        {filteredRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-[var(--text-muted)]">
            No clients match this billing filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-xs font-medium text-[var(--text-muted)]">
                  <th className="py-3.5 px-6">Client</th>
                  <th className="py-3.5 px-4">Plan</th>
                  <th className="py-3.5 px-4 text-right">Monthly Fee</th>
                  <th className="py-3.5 px-4">Due Date & Status</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] text-sm">
                {filteredRows.map(({ client, status, daysDiff }) => {
                  const tpl = status === 'overdue' ? overdueTemplate : dueSoonTemplate;
                  const waUrl = tpl
                    ? buildWhatsAppUrl(
                        client.phone,
                        buildWhatsAppMessage(tpl.body, client, state.settings),
                        state.settings.countryCode
                      )
                    : '#';

                  return (
                    <tr
                      key={client.id}
                      className="hover:bg-[var(--bg-subtle)]/50 transition-colors"
                    >
                      <td className="py-3.5 px-6">
                        <Link
                          to={`/clients/${client.id}`}
                          className="font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] block"
                        >
                          {client.name}
                        </Link>
                        <span className="text-xs font-mono text-[var(--text-muted)]">
                          {client.memberCode} · {client.phone}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-[var(--text-secondary)]">{client.plan}</td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums">
                        {formatCurrency(client.monthlyFee, state.settings.currency)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div
                          className={`text-xs font-semibold ${
                            status === 'overdue'
                              ? 'text-[var(--status-overdue)]'
                              : status === 'due_soon'
                                ? 'text-[var(--status-warning)]'
                                : 'text-[var(--status-paid)]'
                          }`}
                        >
                          {getFeeStatusLabel(status)}
                          {status === 'overdue' && ` (${Math.abs(daysDiff)}d late)`}
                          {status === 'due_soon' &&
                            (daysDiff === 0 ? ' (Today)' : ` (In ${daysDiff}d)`)}
                        </div>
                        <div className="text-xs font-mono text-[var(--text-muted)] mt-0.5">
                          {formatDisplayDate(client.nextDueDate)}
                        </div>
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <div className="inline-flex items-center gap-2">
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Send WhatsApp reminder to ${client.name}`}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <span>Remind</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                          <button
                            type="button"
                            onClick={() => setPayingClient(client)}
                            aria-label={`Record payment for ${client.name}`}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Record Payment</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Transactions */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <h2 className="font-display font-semibold text-base">Recent Payment Receipts</h2>
          <span className="text-xs font-mono text-[var(--text-muted)]">
            {state.payments.length} logged
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-xs font-medium text-[var(--text-muted)]">
                <th className="py-3 px-6">Date</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Billing Period</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-6 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {state.payments.slice(0, 10).map((pay) => {
                const client = clientMap.get(pay.clientId);
                return (
                  <tr key={pay.id}>
                    <td className="py-3 px-6 font-mono text-xs text-[var(--text-secondary)]">
                      {formatDisplayDate(pay.date)}
                    </td>
                    <td className="py-3 px-4 font-medium">
                      {client ? (
                        <Link to={`/clients/${client.id}`} className="hover:text-[var(--accent)]">
                          {client.name}
                        </Link>
                      ) : (
                        'Removed Client'
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--text-secondary)]">
                      {pay.periodLabel}
                      {pay.notes ? ` · ${pay.notes}` : ''}
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--text-muted)]">{pay.method}</td>
                    <td className="py-3 px-6 text-right font-mono font-semibold tabular-nums text-[var(--status-paid)]">
                      {formatCurrency(pay.amount, state.settings.currency)}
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
    </div>
  );
}

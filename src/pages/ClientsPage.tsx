import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit2, Plus, QrCode, Search, Trash2 } from 'lucide-react';
import { useGym } from '../context/GymContext';
import type { Client } from '../types/gym';
import {
  calculateAttendanceRate,
  computeFeeStatus,
  formatCurrency,
  formatDisplayDate,
  getFeeStatusLabel,
  getInitials,
} from '../utils/gymLogic';
import { ClientFormModal } from '../components/ClientFormModal';
import { QrPassModal } from '../components/QrPassModal';

type RosterFilter = 'all' | 'active' | 'overdue' | 'paused';

export function ClientsPage() {
  const { state, todayISO, deleteClient } = useGym();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<RosterFilter>('all');
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [addingNew, setAddingNew] = useState(false);
  const [qrClient, setQrClient] = useState<Client | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Client | null>(null);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.clients.filter((client) => {
      const feeStatus = computeFeeStatus(client.nextDueDate, todayISO);
      if (filter === 'active' && client.status !== 'active') return false;
      if (filter === 'paused' && client.status !== 'paused') return false;
      if (filter === 'overdue' && (client.status !== 'active' || feeStatus !== 'overdue')) {
        return false;
      }

      if (!q) return true;
      return (
        client.name.toLowerCase().includes(q) ||
        client.memberCode.toLowerCase().includes(q) ||
        client.plan.toLowerCase().includes(q) ||
        client.phone.toLowerCase().includes(q) ||
        client.goal.toLowerCase().includes(q)
      );
    });
  }, [state.clients, search, filter, todayISO]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
            Client Roster
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Manage memberships, training plans, QR passes, and individual athlete performance.
          </p>
        </div>
        <div className="text-xs font-mono text-[var(--text-muted)]">
          Showing {filteredClients.length} of {state.clients.length} clients
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Filter clients"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] self-start"
        >
          {(
            [
              { id: 'all', label: 'All Clients' },
              { id: 'active', label: 'Active' },
              { id: 'overdue', label: 'Overdue Fees' },
              { id: 'paused', label: 'Paused' },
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

        <div className="relative w-full md:w-80">
          <Search
            className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="client-search" className="sr-only">
            Search clients by name, code, phone, or plan
          </label>
          <input
            id="client-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, code, phone, or plan..."
            className="w-full pl-10 pr-4 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>
      </div>

      {/* Client Table */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl overflow-hidden">
        {filteredClients.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              No clients match the current filter.
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Clear your search filter or add a new client to the roster.
            </p>
            <button
              type="button"
              onClick={() => setAddingNew(true)}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add First Client</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-xs font-medium text-[var(--text-muted)]">
                  <th className="py-3.5 px-6">Client</th>
                  <th className="py-3.5 px-4">Plan & Fee</th>
                  <th className="py-3.5 px-4">Fee Status</th>
                  <th className="py-3.5 px-4 text-right">30d Consistency</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] text-sm">
                {filteredClients.map((client) => {
                  const feeStatus = computeFeeStatus(client.nextDueDate, todayISO);
                  const att = calculateAttendanceRate(client.id, state.attendance, 30, todayISO);

                  return (
                    <tr
                      key={client.id}
                      className="hover:bg-[var(--bg-subtle)]/50 transition-colors"
                    >
                      <td className="py-3.5 px-6">
                        <div className="flex items-center gap-3">
                          <span className="w-9 h-9 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-display font-bold flex items-center justify-center shrink-0">
                            {getInitials(client.name)}
                          </span>
                          <div className="min-w-0">
                            <Link
                              to={`/clients/${client.id}`}
                              className="font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] block truncate"
                            >
                              {client.name}
                            </Link>
                            <div className="text-xs text-[var(--text-muted)] flex items-center gap-1.5 mt-0.5">
                              <span className="font-mono">{client.memberCode}</span>
                              <span aria-hidden="true">·</span>
                              <span>{client.phone}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="text-[var(--text-primary)] font-medium">{client.plan}</div>
                        <div className="text-xs text-[var(--text-muted)] font-mono tabular-nums mt-0.5">
                          {formatCurrency(client.monthlyFee, state.settings.currency)}/mo · {client.goal}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {client.status === 'paused' ? (
                          <span className="text-xs font-medium text-[var(--text-muted)]">
                            Paused Membership
                          </span>
                        ) : (
                          <div>
                            <div
                              className={`text-xs font-semibold ${
                                feeStatus === 'overdue'
                                  ? 'text-[var(--status-overdue)]'
                                  : feeStatus === 'due_soon'
                                    ? 'text-[var(--status-warning)]'
                                    : 'text-[var(--status-paid)]'
                              }`}
                            >
                              {getFeeStatusLabel(feeStatus)}
                            </div>
                            <div className="text-xs text-[var(--text-muted)] font-mono mt-0.5">
                              Due {formatDisplayDate(client.nextDueDate)}
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                          {att.ratePct}%
                        </div>
                        <div className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
                          {att.sessions} sessions
                        </div>
                      </td>

                      <td className="py-3.5 px-6 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/clients/${client.id}`}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] whitespace-nowrap"
                          >
                            Profile
                          </Link>
                          <button
                            type="button"
                            onClick={() => setQrClient(client)}
                            aria-label={`Show QR pass for ${client.name}`}
                            className="p-2 rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingClient(client)}
                            aria-label={`Edit ${client.name}`}
                            className="p-2 rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(client)}
                            aria-label={`Delete ${client.name}`}
                            className="p-2 rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--status-overdue)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

      {addingNew && <ClientFormModal onClose={() => setAddingNew(false)} />}
      {editingClient && (
        <ClientFormModal client={editingClient} onClose={() => setEditingClient(null)} />
      )}
      {qrClient && <QrPassModal client={qrClient} onClose={() => setQrClient(null)} />}

      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-client-title"
        >
          <div className="w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-6">
            <h2 id="delete-client-title" className="font-display font-bold text-base">
              Remove {confirmDelete.name}?
            </h2>
            <p className="text-sm text-[var(--text-secondary)] mt-2">
              This removes the client profile along with their attendance, performance logs, and
              payment records.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-3.5 py-2 rounded-lg text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteClient(confirmDelete.id);
                  setConfirmDelete(null);
                }}
                className="px-3.5 py-2 rounded-lg text-sm font-semibold bg-[var(--status-overdue)] text-white hover:opacity-90 cursor-pointer"
              >
                Remove Client
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

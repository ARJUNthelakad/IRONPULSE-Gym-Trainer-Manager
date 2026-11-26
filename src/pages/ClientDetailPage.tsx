import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CreditCard, Edit2, ExternalLink, Plus, QrCode, Trash2 } from 'lucide-react';
import { useGym } from '../context/GymContext';
import {
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  calculateAttendanceRate,
  calculatePerformanceSummary,
  computeFeeStatus,
  formatCurrency,
  formatDisplayDate,
  getFeeStatusLabel,
  getInitials,
} from '../utils/gymLogic';
import { AthleteProgressChart } from '../components/PerformanceChart';
import { ClientFormModal } from '../components/ClientFormModal';
import { PaymentModal } from '../components/PaymentModal';
import { QrPassModal } from '../components/QrPassModal';
import { QRCodeGenerator } from '../components/QRCodeGenerator';

type MetricKey = 'weightKg' | 'benchKg' | 'squatKg' | 'deadliftKg';

export function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { state, todayISO, addPerformanceEntry, deletePerformanceEntry, showToast } = useGym();

  const client = state.clients.find((c) => c.id === id);

  const [selectedMetric, setSelectedMetric] = useState<MetricKey>('weightKg');
  const [editOpen, setEditOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  // Performance log form state
  const [logDate, setLogDate] = useState(todayISO);
  const [weightKg, setWeightKg] = useState('');
  const [bodyFatPct, setBodyFatPct] = useState('');
  const [benchKg, setBenchKg] = useState('');
  const [squatKg, setSquatKg] = useState('');
  const [deadliftKg, setDeadliftKg] = useState('');
  const [perfNotes, setPerfNotes] = useState('');
  const [perfError, setPerfError] = useState('');

  const clientPayments = useMemo(
    () =>
      state.payments
        .filter((p) => p.clientId === id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.payments, id]
  );

  const clientAttendance = useMemo(
    () =>
      state.attendance
        .filter((a) => a.clientId === id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.attendance, id]
  );

  const clientPerformance = useMemo(
    () =>
      state.performance
        .filter((e) => e.clientId === id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.performance, id]
  );

  if (!client) {
    return (
      <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-10 text-center">
        <h1 className="font-display font-bold text-xl">Client Not Found</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-2">
          This client profile may have been removed from the roster.
        </p>
        <Link
          to="/clients"
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Clients</span>
        </Link>
      </div>
    );
  }

  const feeStatus = computeFeeStatus(client.nextDueDate, todayISO);
  const attendance30 = calculateAttendanceRate(client.id, state.attendance, 30, todayISO);
  const perfSummary = calculatePerformanceSummary(clientPerformance);

  const defaultTemplate =
    state.templates.find((t) =>
      feeStatus === 'overdue' ? t.category === 'overdue' : t.category === 'due_soon'
    ) ?? state.templates[0];

  const waUrl = defaultTemplate
    ? buildWhatsAppUrl(
        client.phone,
        buildWhatsAppMessage(defaultTemplate.body, client, state.settings),
        state.settings.countryCode
      )
    : '#';

  const handleLogPerformance = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Number(weightKg);
    if (!Number.isFinite(w) || w <= 20 || w > 300) {
      setPerfError('Enter a valid bodyweight in kg (20–300).');
      return;
    }

    const parseOpt = (val: string): number | null => {
      if (!val.trim()) return null;
      const num = Number(val);
      return Number.isFinite(num) && num >= 0 ? num : null;
    };

    addPerformanceEntry({
      clientId: client.id,
      date: logDate,
      weightKg: w,
      bodyFatPct: parseOpt(bodyFatPct),
      benchKg: parseOpt(benchKg),
      squatKg: parseOpt(squatKg),
      deadliftKg: parseOpt(deadliftKg),
      notes: perfNotes.trim(),
    });

    setWeightKg('');
    setBodyFatPct('');
    setBenchKg('');
    setSquatKg('');
    setDeadliftKg('');
    setPerfNotes('');
    setPerfError('');
  };

  const metricLabelMap: Record<MetricKey, string> = {
    weightKg: 'Bodyweight (kg)',
    benchKg: 'Bench Press PR (kg)',
    squatKg: 'Back Squat PR (kg)',
    deadliftKg: 'Deadlift PR (kg)',
  };

  return (
    <div className="space-y-8">
      {/* Back link & Athlete Header */}
      <div>
        <Link
          to="/clients"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] mb-4"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Client Roster</span>
        </Link>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-14 h-14 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] font-display font-extrabold text-lg flex items-center justify-center shrink-0">
              {getInitials(client.name)}
            </div>
            <div className="min-w-0">
              <h1 className="font-display font-bold text-2xl text-[var(--text-primary)] truncate">
                {client.name}
              </h1>
              <div className="text-xs text-[var(--text-secondary)] mt-1 flex flex-wrap items-center gap-2">
                <span className="font-mono text-[var(--accent)] font-semibold">
                  {client.memberCode}
                </span>
                <span aria-hidden="true">·</span>
                <span>{client.plan}</span>
                <span aria-hidden="true">·</span>
                <span>{client.phone}</span>
                {client.email && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{client.email}</span>
                  </>
                )}
              </div>
              {client.notes && (
                <p className="text-xs text-[var(--text-muted)] mt-2 max-w-2xl">
                  {client.notes}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
              <span>QR Pass</span>
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setPayOpen(true)}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Record Payment</span>
            </button>
          </div>
        </div>
      </div>

      {/* Athlete Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-4">
          <div className="text-xs text-[var(--text-muted)]">Billing Status</div>
          <div
            className={`mt-1.5 font-display font-bold text-lg ${
              feeStatus === 'overdue'
                ? 'text-[var(--status-overdue)]'
                : feeStatus === 'due_soon'
                  ? 'text-[var(--status-warning)]'
                  : 'text-[var(--status-paid)]'
            }`}
          >
            {getFeeStatusLabel(feeStatus)}
          </div>
          <div className="text-xs font-mono text-[var(--text-muted)] mt-1">
            {formatCurrency(client.monthlyFee, state.settings.currency)} · Due{' '}
            {formatDisplayDate(client.nextDueDate)}
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-4">
          <div className="text-xs text-[var(--text-muted)]">30-Day Consistency</div>
          <div className="mt-1.5 font-mono font-bold text-lg tabular-nums">
            {attendance30.ratePct}%
          </div>
          <div className="text-xs font-mono text-[var(--text-muted)] mt-1">
            {attendance30.sessions} / {attendance30.target} target sessions
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-4">
          <div className="text-xs text-[var(--text-muted)]">Latest Bodyweight</div>
          <div className="mt-1.5 font-mono font-bold text-lg tabular-nums">
            {perfSummary.latestWeight !== null ? `${perfSummary.latestWeight} kg` : '—'}
          </div>
          <div className="text-xs font-mono text-[var(--text-muted)] mt-1">
            {perfSummary.weightDelta !== null
              ? `${perfSummary.weightDelta > 0 ? '+' : ''}${perfSummary.weightDelta} kg since baseline`
              : 'No measurements logged'}
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-4">
          <div className="text-xs text-[var(--text-muted)]">Strength Total (S/B/D)</div>
          <div className="mt-1.5 font-mono font-bold text-lg tabular-nums text-[var(--accent)]">
            {perfSummary.totalLiftPR !== null ? `${perfSummary.totalLiftPR} kg` : '—'}
          </div>
          <div className="text-xs font-mono text-[var(--text-muted)] mt-1">
            {perfSummary.bestSquat ?? '—'} / {perfSummary.bestBench ?? '—'} /{' '}
            {perfSummary.bestDeadlift ?? '—'} kg
          </div>
        </div>
      </div>

      {/* Performance Progression + Log Form */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-semibold text-base">Performance Progression</h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Track bodyweight changes and compound lift personal records
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] self-start">
              {(
                [
                  { id: 'weightKg', label: 'Weight' },
                  { id: 'benchKg', label: 'Bench' },
                  { id: 'squatKg', label: 'Squat' },
                  { id: 'deadliftKg', label: 'Deadlift' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedMetric(tab.id)}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    selectedMetric === tab.id
                      ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <AthleteProgressChart
            entries={clientPerformance}
            metric={selectedMetric}
            label={metricLabelMap[selectedMetric]}
          />

          {/* Performance History Table */}
          <div className="border-t border-[var(--border-hairline)] pt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="text-[var(--text-muted)] border-b border-[var(--border-hairline)]">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 px-2 text-right">Weight</th>
                  <th className="py-2 px-2 text-right">Body Fat</th>
                  <th className="py-2 px-2 text-right">Bench</th>
                  <th className="py-2 px-2 text-right">Squat</th>
                  <th className="py-2 px-2 text-right">Deadlift</th>
                  <th className="py-2 pl-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] font-mono tabular-nums">
                {clientPerformance.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center font-sans text-[var(--text-muted)]">
                      No performance logs yet. Record the first assessment on the right.
                    </td>
                  </tr>
                ) : (
                  clientPerformance.map((entry) => (
                    <tr key={entry.id}>
                      <td className="py-2.5 pr-3 text-[var(--text-secondary)]">
                        {formatDisplayDate(entry.date)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-semibold">
                        {entry.weightKg} kg
                      </td>
                      <td className="py-2.5 px-2 text-right text-[var(--text-secondary)]">
                        {entry.bodyFatPct !== null ? `${entry.bodyFatPct}%` : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        {entry.benchKg !== null ? `${entry.benchKg} kg` : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        {entry.squatKg !== null ? `${entry.squatKg} kg` : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        {entry.deadliftKg !== null ? `${entry.deadliftKg} kg` : '—'}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => deletePerformanceEntry(entry.id)}
                          aria-label={`Delete performance entry from ${entry.date}`}
                          className="p-1 text-[var(--text-muted)] hover:text-[var(--status-overdue)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Add Performance Assessment Form */}
        <section className="xl:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-6">
          <h2 className="font-display font-semibold text-base">Log Performance Check-In</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Record weigh-in, body composition, and 1RM strength PRs
          </p>

          <form onSubmit={handleLogPerformance} className="mt-4 space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="perf-date" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Date
                </label>
                <input
                  id="perf-date"
                  type="date"
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="perf-weight" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Bodyweight (kg) *
                </label>
                <input
                  id="perf-weight"
                  type="number"
                  step="0.1"
                  value={weightKg}
                  onChange={(e) => {
                    setWeightKg(e.target.value);
                    setPerfError('');
                  }}
                  placeholder="76.5"
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            {perfError && (
              <p role="alert" className="text-xs text-[var(--status-overdue)]">
                {perfError}
              </p>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="perf-bf" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Body Fat %
                </label>
                <input
                  id="perf-bf"
                  type="number"
                  step="0.1"
                  value={bodyFatPct}
                  onChange={(e) => setBodyFatPct(e.target.value)}
                  placeholder="15.0"
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="perf-bench" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Bench (kg)
                </label>
                <input
                  id="perf-bench"
                  type="number"
                  step="0.5"
                  value={benchKg}
                  onChange={(e) => setBenchKg(e.target.value)}
                  placeholder="95"
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="perf-squat" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Squat (kg)
                </label>
                <input
                  id="perf-squat"
                  type="number"
                  step="0.5"
                  value={squatKg}
                  onChange={(e) => setSquatKg(e.target.value)}
                  placeholder="135"
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="perf-deadlift" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Deadlift (kg)
                </label>
                <input
                  id="perf-deadlift"
                  type="number"
                  step="0.5"
                  value={deadliftKg}
                  onChange={(e) => setDeadliftKg(e.target.value)}
                  placeholder="165"
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label htmlFor="perf-notes" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Session Notes
              </label>
              <input
                id="perf-notes"
                type="text"
                value={perfNotes}
                onChange={(e) => setPerfNotes(e.target.value)}
                placeholder="e.g. Clean bar speed on top set"
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Log Measurement</span>
            </button>
          </form>
        </section>
      </div>

      {/* Member QR Pass, Payment Ledger & Attendance History */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
            <h2 className="font-display font-semibold text-base">Member QR Pass</h2>
            <span className="text-xs font-mono text-[var(--accent)]">{client.memberCode}</span>
          </div>
          <div className="p-6">
            <QRCodeGenerator
              client={client}
              gymName={state.settings.gymName}
              countryCode={state.settings.countryCode}
              size={176}
              compact
              onStatusMessage={showToast}
            />
          </div>
        </section>

        <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
            <h2 className="font-display font-semibold text-base">Payment History</h2>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              {clientPayments.length} receipts
            </span>
          </div>
          {clientPayments.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--text-muted)]">
              No payments logged for this client yet.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)] text-sm">
              {clientPayments.slice(0, 8).map((pay) => (
                <li key={pay.id} className="px-6 py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-[var(--text-primary)]">{pay.periodLabel}</div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {formatDisplayDate(pay.date)} · {pay.method}
                      {pay.notes ? ` · ${pay.notes}` : ''}
                    </div>
                  </div>
                  <div className="font-mono font-semibold tabular-nums text-[var(--status-paid)]">
                    {formatCurrency(pay.amount, state.settings.currency)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
            <h2 className="font-display font-semibold text-base">Recent Check-Ins</h2>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              {clientAttendance.length} total
            </span>
          </div>
          {clientAttendance.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--text-muted)]">
              No check-ins recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)] text-sm">
              {clientAttendance.slice(0, 8).map((att) => (
                <li key={att.id} className="px-6 py-3 flex items-center justify-between gap-4">
                  <div className="font-mono text-xs text-[var(--text-primary)]">
                    {formatDisplayDate(att.date)}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] font-mono">
                    {att.checkInTime} · {att.source === 'qr' ? 'QR Pass' : 'Manual'}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {editOpen && <ClientFormModal client={client} onClose={() => setEditOpen(false)} />}
      {payOpen && <PaymentModal client={client} onClose={() => setPayOpen(false)} />}
      {qrOpen && <QrPassModal client={client} onClose={() => setQrOpen(false)} />}
    </div>
  );
}

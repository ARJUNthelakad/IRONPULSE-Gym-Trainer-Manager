import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Check, QrCode, ScanLine } from 'lucide-react';
import { useGym } from '../context/GymContext';
import type { Client } from '../types/gym';
import {
  calculateAttendanceRate,
  formatDisplayDate,
  getInitials,
  parseClientQrInput,
} from '../utils/gymLogic';
import { QrPassModal } from '../components/QrPassModal';
import { QrScannerModal } from '../components/QrScannerModal';

export function AttendancePage() {
  const { state, todayISO, toggleAttendance, markPresent, showToast } = useGym();
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [qrInput, setQrInput] = useState('');
  const [qrFeedback, setQrFeedback] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [qrClient, setQrClient] = useState<Client | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  const activeClients = useMemo(
    () => state.clients.filter((c) => c.status === 'active'),
    [state.clients]
  );

  const dateLogs = useMemo(() => {
    const map = new Map<string, { time: string; source: 'manual' | 'qr' }>();
    for (const rec of state.attendance) {
      if (rec.date === selectedDate) {
        map.set(rec.clientId, { time: rec.checkInTime, source: rec.source });
      }
    }
    return map;
  }, [state.attendance, selectedDate]);

  const presentCount = activeClients.filter((c) => dateLogs.has(c.id)).length;
  const attendancePct =
    activeClients.length > 0 ? Math.round((presentCount / activeClients.length) * 100) : 0;

  const leaderboard = useMemo(() => {
    return activeClients
      .map((client) => ({
        client,
        stats: calculateAttendanceRate(client.id, state.attendance, 30, todayISO),
      }))
      .sort((a, b) => b.stats.sessions - a.stats.sessions);
  }, [activeClients, state.attendance, todayISO]);

  const handleQrScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const matched = parseClientQrInput(qrInput, state.clients);
    if (!matched) {
      setQrFeedback({
        tone: 'error',
        text: `No member found for "${qrInput.trim()}". Try a member code like IP-101 or QR payload.`,
      });
      return;
    }

    const added = markPresent(matched.id, selectedDate, 'qr');
    setQrInput('');
    if (added) {
      setQrFeedback({
        tone: 'ok',
        text: `${matched.name} (${matched.memberCode}) checked in via QR for ${formatDisplayDate(selectedDate)}.`,
      });
      showToast(`${matched.name} checked in via QR.`);
    } else {
      setQrFeedback({
        tone: 'ok',
        text: `${matched.name} (${matched.memberCode}) is already marked present on ${formatDisplayDate(selectedDate)}.`,
      });
    }
  };

  const handleToggle = (client: Client) => {
    const nowPresent = toggleAttendance(client.id, selectedDate, 'manual');
    showToast(
      nowPresent
        ? `${client.name} marked present.`
        : `Removed ${client.name}'s attendance for ${formatDisplayDate(selectedDate)}.`,
      'info'
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
            Attendance & QR Check-In
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Scan member QR passes with your camera, mark daily floor attendance, and monitor 30-day consistency.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <label htmlFor="attendance-date" className="text-xs font-medium text-[var(--text-muted)]">
            Date
          </label>
          <input
            id="attendance-date"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm font-mono text-[var(--text-primary)]"
          />
        </div>
      </div>

      {/* Quick QR Scanner / Member Code Check-In Desk */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display font-semibold text-base flex items-center gap-2">
              <ScanLine className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
              <span>Instant QR Pass / Code Check-In</span>
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Launch the camera QR scanner or enter a member code (e.g. IP-103) and press Enter.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <div className="flex items-center gap-5 text-xs font-mono">
              <div>
                <span className="text-[var(--text-muted)]">Present: </span>
                <span className="font-bold text-[var(--text-primary)] tabular-nums">
                  {presentCount}/{activeClients.length}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Rate: </span>
                <span className="font-bold text-[var(--accent)] tabular-nums">{attendancePct}%</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              <span>Scan QR Camera</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleQrScanSubmit} className="mt-4 flex flex-col sm:flex-row gap-3">
          <label htmlFor="qr-code-input" className="sr-only">
            QR payload or Member Code
          </label>
          <input
            id="qr-code-input"
            type="text"
            value={qrInput}
            onChange={(e) => {
              setQrInput(e.target.value);
              setQrFeedback(null);
            }}
            placeholder="Scan QR payload or enter code (e.g. IP-103, IP-105)..."
            className="flex-1 px-4 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg text-sm font-semibold border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors whitespace-nowrap cursor-pointer"
          >
            Check In Code
          </button>
        </form>

        {qrFeedback && (
          <p
            role="status"
            className={`mt-3 text-xs font-medium ${
              qrFeedback.tone === 'ok'
                ? 'text-[var(--status-paid)]'
                : 'text-[var(--status-overdue)]'
            }`}
          >
            {qrFeedback.text}
          </p>
        )}
      </section>

      {/* Main Split: Daily Register + 30-Day Consistency */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-8 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
            <h2 className="font-display font-semibold text-base">
              Daily Roll Call · {formatDisplayDate(selectedDate)}
            </h2>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              {presentCount} checked in
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-xs font-medium text-[var(--text-muted)]">
                  <th className="py-3 px-6">Client</th>
                  <th className="py-3 px-4">Plan</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] text-sm">
                {activeClients.map((client) => {
                  const log = dateLogs.get(client.id);
                  const isPresent = Boolean(log);

                  return (
                    <tr
                      key={client.id}
                      className="hover:bg-[var(--bg-subtle)]/50 transition-colors"
                    >
                      <td className="py-3 px-6">
                        <div className="flex items-center gap-3">
                          <span className="w-8 h-8 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-display font-bold flex items-center justify-center shrink-0">
                            {getInitials(client.name)}
                          </span>
                          <div>
                            <Link
                              to={`/clients/${client.id}`}
                              className="font-medium text-[var(--text-primary)] hover:text-[var(--accent)] block"
                            >
                              {client.name}
                            </Link>
                            <span className="text-xs font-mono text-[var(--text-muted)]">
                              {client.memberCode}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-xs text-[var(--text-secondary)]">
                        {client.plan}
                      </td>

                      <td className="py-3 px-4">
                        {isPresent ? (
                          <span className="text-xs font-medium text-[var(--status-paid)] font-mono">
                            Present · {log?.time} · {log?.source === 'qr' ? 'QR' : 'Manual'}
                          </span>
                        ) : (
                          <span className="text-xs text-[var(--text-muted)]">Absent</span>
                        )}
                      </td>

                      <td className="py-3 px-6 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setQrClient(client)}
                            aria-label={`Open QR pass for ${client.name}`}
                            className="p-2 rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                          >
                            <QrCode className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggle(client)}
                            aria-label={
                              isPresent
                                ? `Mark ${client.name} absent`
                                : `Mark ${client.name} present`
                            }
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                              isPresent
                                ? 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                : 'bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)]'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{isPresent ? 'Present' : 'Check In'}</span>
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

        {/* 30-Day Consistency Leaderboard */}
        <section className="xl:col-span-4 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--border-hairline)]">
            <h2 className="font-display font-semibold text-base">30-Day Consistency</h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Target cadence: 4 training sessions per week
            </p>
          </div>
          <ul className="divide-y divide-[var(--border-hairline)]">
            {leaderboard.map(({ client, stats }) => (
              <li key={client.id} className="px-6 py-3.5">
                <div className="flex items-center justify-between text-sm">
                  <Link
                    to={`/clients/${client.id}`}
                    className="font-medium text-[var(--text-primary)] hover:text-[var(--accent)] truncate"
                  >
                    {client.name}
                  </Link>
                  <span className="font-mono text-xs tabular-nums text-[var(--text-secondary)] shrink-0 ml-2">
                    {stats.sessions} sessions · {stats.ratePct}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--accent)]"
                    style={{ width: `${stats.ratePct}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {qrClient && <QrPassModal client={qrClient} onClose={() => setQrClient(null)} />}
      {scannerOpen && (
        <QrScannerModal
          selectedDate={selectedDate}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </div>
  );
}

import React, { useRef, useState } from 'react';
import { Download, Moon, RotateCcw, Sun, Upload } from 'lucide-react';
import { useGym } from '../context/GymContext';
import type { GymSettings } from '../types/gym';

export function SettingsPage() {
  const { state, updateSettings, exportStateJson, importStateJson, resetDemoData, showToast } =
    useGym();

  const [gymName, setGymName] = useState(state.settings.gymName);
  const [trainerName, setTrainerName] = useState(state.settings.trainerName);
  const [currency, setCurrency] = useState<GymSettings['currency']>(state.settings.currency);
  const [countryCode, setCountryCode] = useState(state.settings.countryCode);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importError, setImportError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      gymName: gymName.trim() || 'IRONPULSE Performance Lab',
      trainerName: trainerName.trim() || 'Head Coach',
      currency,
      countryCode: countryCode.replace(/\D/g, '') || '91',
    });
  };

  const handleExportJson = () => {
    const json = exportStateJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ironpulse-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON downloaded.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    const reader = new FileReader();
    reader.onload = () => {
      const result = importStateJson(String(reader.result ?? ''));
      if (!result.ok && result.error) {
        setImportError(result.error);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
          Studio Settings
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Configure gym branding, billing currency, WhatsApp country prefix, appearance, and backups.
        </p>
      </div>

      {/* Studio Identity & Billing */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-6">
        <h2 className="font-display font-semibold text-base">Gym Profile & Defaults</h2>
        <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-gym-name" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Gym / Studio Name
              </label>
              <input
                id="set-gym-name"
                type="text"
                value={gymName}
                onChange={(e) => setGymName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm"
              />
            </div>

            <div>
              <label htmlFor="set-trainer-name" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Lead Trainer Name
              </label>
              <input
                id="set-trainer-name"
                type="text"
                value={trainerName}
                onChange={(e) => setTrainerName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm"
              />
            </div>

            <div>
              <label htmlFor="set-currency" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Currency Symbol
              </label>
              <select
                id="set-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as GymSettings['currency'])}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm"
              >
                <option value="₹">INR (₹)</option>
                <option value="$">USD ($)</option>
                <option value="€">EUR (€)</option>
                <option value="£">GBP (£)</option>
              </select>
            </div>

            <div>
              <label htmlFor="set-country-code" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Default WhatsApp Country Code
              </label>
              <input
                id="set-country-code"
                type="text"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                placeholder="91"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm font-mono"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
            >
              Save Studio Profile
            </button>
          </div>
        </form>
      </section>

      {/* Automated WhatsApp Payment Reminders */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display font-semibold text-base">
              Automated WhatsApp Payment Reminders
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Automatically trigger and queue renewal reminders before each client&apos;s payment due date.
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 text-sm font-medium cursor-pointer select-none shrink-0">
            <input
              type="checkbox"
              checked={state.settings.autoReminderEnabled}
              onChange={(e) => updateSettings({ autoReminderEnabled: e.target.checked })}
              className="w-4 h-4 rounded accent-[var(--accent)]"
            />
            <span>{state.settings.autoReminderEnabled ? 'Enabled' : 'Paused'}</span>
          </label>
        </div>

        <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label
            htmlFor="set-reminder-days"
            className="text-xs font-medium text-[var(--text-secondary)]"
          >
            Trigger reminder before payment date
          </label>
          <select
            id="set-reminder-days"
            value={state.settings.reminderDaysBeforeDue}
            onChange={(e) => updateSettings({ reminderDaysBeforeDue: Number(e.target.value) })}
            className="px-3.5 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm font-mono text-[var(--text-primary)] self-start sm:self-auto"
          >
            <option value={1}>1 day before due date</option>
            <option value={2}>2 days before due date (Default)</option>
            <option value={3}>3 days before due date</option>
            <option value={5}>5 days before due date</option>
          </select>
        </div>
      </section>

      {/* Appearance */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-semibold text-base">Interface Theme</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Switch between Obsidian Dark (default) and Daylight mode.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] self-start">
          <button
            type="button"
            onClick={() => updateSettings({ theme: 'dark' })}
            className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              state.settings.theme === 'dark'
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <Moon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Dark</span>
          </button>
          <button
            type="button"
            onClick={() => updateSettings({ theme: 'light' })}
            className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              state.settings.theme === 'light'
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <Sun className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Light</span>
          </button>
        </div>
      </section>

      {/* Data Backup & Reset */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-6 space-y-4">
        <div>
          <h2 className="font-display font-semibold text-base">Local Data & Backups</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            All client records, fees, attendance, and performance logs persist locally in your
            browser. Export JSON snapshots anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="px-4 py-2 rounded-lg text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export JSON Backup</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 rounded-lg text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Restore Backup</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="px-4 py-2 rounded-lg text-xs font-medium border border-[var(--border-hairline)] text-[var(--status-overdue)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Demo Data</span>
          </button>
        </div>

        {importError && (
          <p role="alert" className="text-xs text-[var(--status-overdue)]">
            {importError}
          </p>
        )}
      </section>

      {confirmReset && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-demo-title"
        >
          <div className="w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-6">
            <h2 id="reset-demo-title" className="font-display font-bold text-base">
              Reset Demo Dataset?
            </h2>
            <p className="text-sm text-[var(--text-secondary)] mt-2">
              This will replace your current local roster, payments, attendance, and logs with the
              fresh IRONPULSE sample dataset.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3.5 py-2 rounded-lg text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setConfirmReset(false);
                }}
                className="px-3.5 py-2 rounded-lg text-sm font-semibold bg-[var(--status-overdue)] text-white hover:opacity-90 cursor-pointer"
              >
                Reset Data
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

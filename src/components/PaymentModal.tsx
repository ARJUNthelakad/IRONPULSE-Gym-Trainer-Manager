import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useGym } from '../context/GymContext';
import type { Client, PaymentMethod } from '../types/gym';
import { addMonthsISO, formatCurrency } from '../utils/gymLogic';

interface PaymentModalProps {
  client: Client;
  onClose: () => void;
}

const METHODS: PaymentMethod[] = ['UPI', 'Card', 'Cash', 'Bank Transfer'];

export function PaymentModal({ client, onClose }: PaymentModalProps) {
  const { recordPayment, state, todayISO } = useGym();
  const [amount, setAmount] = useState(String(client.monthlyFee));
  const [date, setDate] = useState(todayISO);
  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [nextDueDate, setNextDueDate] = useState(addMonthsISO(todayISO, 1));
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter a valid payment amount greater than 0.');
      return;
    }
    recordPayment({
      clientId: client.id,
      amount: numericAmount,
      date,
      method,
      nextDueDate,
      notes: notes.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
    >
      <div className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div>
            <h2 id="payment-modal-title" className="font-display font-bold text-lg">
              Record Fee Payment
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {client.name} · {client.plan}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment modal"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="pay-amount" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Amount Collected ({state.settings.currency})
            </label>
            <input
              id="pay-amount"
              type="number"
              min="1"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setError('');
              }}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm font-mono tabular-nums text-[var(--text-primary)]"
            />
            {error && (
              <p role="alert" className="mt-1 text-xs text-[var(--status-overdue)]">
                {error}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="pay-date" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Payment Date
              </label>
              <input
                id="pay-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm font-mono text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label htmlFor="pay-method" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Method
              </label>
              <select
                id="pay-method"
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)]"
              >
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="pay-next-due" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Next Due Date
            </label>
            <input
              id="pay-next-due"
              type="date"
              value={nextDueDate}
              onChange={(e) => setNextDueDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm font-mono text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label htmlFor="pay-notes" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Reference / Notes
            </label>
            <input
              id="pay-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. UPI ref #4821"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              Confirm {formatCurrency(Number(amount) || 0, state.settings.currency)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

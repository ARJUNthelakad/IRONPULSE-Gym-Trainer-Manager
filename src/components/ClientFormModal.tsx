import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useGym } from '../context/GymContext';
import type { Client, ClientStatus, MembershipPlan } from '../types/gym';
import { addMonthsISO, validateClientInput, type ValidationErrors } from '../utils/gymLogic';

const PLANS: { label: MembershipPlan; defaultFee: number }[] = [
  { label: 'Monthly Strength', defaultFee: 2800 },
  { label: 'Quarterly Transform', defaultFee: 4200 },
  { label: 'Personal Training 1-on-1', defaultFee: 6500 },
  { label: 'Athletic Conditioning', defaultFee: 3800 },
  { label: 'Annual Pro', defaultFee: 3200 },
];

interface ClientFormModalProps {
  client?: Client;
  onClose: () => void;
  onSaved?: (client: Client) => void;
}

export function ClientFormModal({ client, onClose, onSaved }: ClientFormModalProps) {
  const { addClient, updateClient, todayISO, state } = useGym();
  const isEditing = Boolean(client);

  const [name, setName] = useState(client?.name ?? '');
  const [phone, setPhone] = useState(client?.phone ?? '');
  const [email, setEmail] = useState(client?.email ?? '');
  const [goal, setGoal] = useState(client?.goal ?? 'Strength & Conditioning');
  const [plan, setPlan] = useState<MembershipPlan>(client?.plan ?? 'Monthly Strength');
  const [monthlyFee, setMonthlyFee] = useState(String(client?.monthlyFee ?? 2800));
  const [nextDueDate, setNextDueDate] = useState(
    client?.nextDueDate ?? addMonthsISO(todayISO, 1)
  );
  const [status, setStatus] = useState<ClientStatus>(client?.status ?? 'active');
  const [notes, setNotes] = useState(client?.notes ?? '');
  const [errors, setErrors] = useState<ValidationErrors>({});

  const handlePlanChange = (nextPlan: MembershipPlan) => {
    setPlan(nextPlan);
    if (!isEditing) {
      const matched = PLANS.find((p) => p.label === nextPlan);
      if (matched) setMonthlyFee(String(matched.defaultFee));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateClientInput({
      name,
      phone,
      email,
      goal,
      monthlyFee,
      nextDueDate,
    });

    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }

    if (client) {
      const updated: Client = {
        ...client,
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        goal: goal.trim() || 'General Fitness',
        plan,
        monthlyFee: Number(monthlyFee),
        nextDueDate,
        status,
        notes: notes.trim(),
      };
      updateClient(client.id, updated);
      onSaved?.(updated);
      onClose();
    } else {
      const created = addClient({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        goal: goal.trim() || 'General Fitness',
        plan,
        monthlyFee: Number(monthlyFee),
        joinDate: todayISO,
        nextDueDate,
        status,
        notes: notes.trim(),
      });
      onSaved?.(created);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="client-form-title"
    >
      <div className="w-full max-w-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <h2 id="client-form-title" className="font-display font-bold text-lg">
            {isEditing ? `Edit ${client?.name}` : 'Add New Client'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close client form"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="client-name" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Full Name *
              </label>
              <input
                id="client-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                placeholder="e.g. Rohan Kulkarni"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              {errors.name && (
                <p role="alert" className="mt-1 text-xs text-[var(--status-overdue)]">
                  {errors.name}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="client-phone" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                WhatsApp Phone *
              </label>
              <input
                id="client-phone"
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setErrors((prev) => ({ ...prev, phone: undefined }));
                }}
                placeholder="+91 98765 43210"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              {errors.phone && (
                <p role="alert" className="mt-1 text-xs text-[var(--status-overdue)]">
                  {errors.phone}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="client-email" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Email
              </label>
              <input
                id="client-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrors((prev) => ({ ...prev, email: undefined }));
                }}
                placeholder="client@example.com"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              {errors.email && (
                <p role="alert" className="mt-1 text-xs text-[var(--status-overdue)]">
                  {errors.email}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="client-plan" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Membership Plan
              </label>
              <select
                id="client-plan"
                value={plan}
                onChange={(e) => handlePlanChange(e.target.value as MembershipPlan)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)]"
              >
                {PLANS.map((p) => (
                  <option key={p.label} value={p.label}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="client-fee" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Monthly Fee ({state.settings.currency}) *
              </label>
              <input
                id="client-fee"
                type="number"
                min="1"
                value={monthlyFee}
                onChange={(e) => {
                  setMonthlyFee(e.target.value);
                  setErrors((prev) => ({ ...prev, monthlyFee: undefined }));
                }}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm font-mono tabular-nums text-[var(--text-primary)]"
              />
              {errors.monthlyFee && (
                <p role="alert" className="mt-1 text-xs text-[var(--status-overdue)]">
                  {errors.monthlyFee}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="client-due-date" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Next Fee Due Date *
              </label>
              <input
                id="client-due-date"
                type="date"
                value={nextDueDate}
                onChange={(e) => {
                  setNextDueDate(e.target.value);
                  setErrors((prev) => ({ ...prev, nextDueDate: undefined }));
                }}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm font-mono text-[var(--text-primary)]"
              />
              {errors.nextDueDate && (
                <p role="alert" className="mt-1 text-xs text-[var(--status-overdue)]">
                  {errors.nextDueDate}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="client-status" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Status
              </label>
              <select
                id="client-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ClientStatus)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)]"
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="client-goal" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Primary Training Goal
              </label>
              <input
                id="client-goal"
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="e.g. Hypertrophy, Fat Loss, Marathon Strength"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="client-notes" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Coaching Notes
              </label>
              <textarea
                id="client-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Slot preferences, injury history, progression notes..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] resize-none"
              />
            </div>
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
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
            >
              {isEditing ? 'Save Changes' : 'Save Client'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

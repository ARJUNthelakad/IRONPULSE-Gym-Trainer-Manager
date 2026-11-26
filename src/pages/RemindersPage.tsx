import React, { useMemo, useState } from 'react';
import { Check, Clock, Copy, ExternalLink, Save } from 'lucide-react';
import { useGym } from '../context/GymContext';
import {
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  computeFeeStatus,
  formatCurrency,
  formatDisplayDate,
  getAutoReminderSchedule,
  getDaysSinceLastCheckIn,
} from '../utils/gymLogic';

type QueueMode = 'priority' | 'all';

const TEMPLATE_TOKENS = ['{name}', '{amount}', '{dueDate}', '{plan}', '{gymName}', '{trainerName}'];

export function RemindersPage() {
  const {
    state,
    todayISO,
    updateTemplate,
    logReminderSent,
    markAutoReminderDispatched,
    dispatchAllQueuedAutoReminders,
    updateSettings,
    showToast,
  } = useGym();
  const [queueMode, setQueueMode] = useState<QueueMode>('priority');

  const priorityQueue = useMemo(() => {
    return state.clients
      .filter((c) => c.status === 'active')
      .map((client) => {
        const feeStatus = computeFeeStatus(client.nextDueDate, todayISO);
        const daysAway = getDaysSinceLastCheckIn(client.id, state.attendance, todayISO);
        let reason: 'overdue' | 'due_soon' | 'attendance' | 'routine' = 'routine';
        let reasonText = 'Routine check-in';

        if (feeStatus === 'overdue') {
          reason = 'overdue';
          reasonText = `Overdue fee · ${formatCurrency(client.monthlyFee, state.settings.currency)}`;
        } else if (feeStatus === 'due_soon') {
          reason = 'due_soon';
          reasonText = `Due ${formatDisplayDate(client.nextDueDate)}`;
        } else if (daysAway === null || daysAway >= 5) {
          reason = 'attendance';
          reasonText =
            daysAway === null ? 'No recent check-ins' : `No check-in for ${daysAway} days`;
        }

        return { client, reason, reasonText };
      })
      .sort((a, b) => {
        const rank = { overdue: 0, due_soon: 1, attendance: 2, routine: 3 };
        return rank[a.reason] - rank[b.reason];
      });
  }, [state.clients, state.attendance, state.settings.currency, todayISO]);

  const visibleQueue = useMemo(
    () =>
      queueMode === 'priority'
        ? priorityQueue.filter((item) => item.reason !== 'routine')
        : priorityQueue,
    [priorityQueue, queueMode]
  );

  const [selectedClientId, setSelectedClientId] = useState<string>(
    () => visibleQueue[0]?.client.id ?? state.clients[0]?.id ?? ''
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    () => state.templates[0]?.id ?? ''
  );
  const [draftBody, setDraftBody] = useState<string>(
    () => state.templates[0]?.body ?? ''
  );
  const [copied, setCopied] = useState(false);

  const selectedClient =
    state.clients.find((c) => c.id === selectedClientId) ?? visibleQueue[0]?.client ?? state.clients[0];
  const selectedTemplate =
    state.templates.find((t) => t.id === selectedTemplateId) ?? state.templates[0];

  const handleSelectClient = (clientId: string, suggestedCategory?: 'overdue' | 'due_soon' | 'attendance' | 'routine') => {
    setSelectedClientId(clientId);
    if (suggestedCategory && suggestedCategory !== 'routine') {
      const matchingTemplate = state.templates.find((t) => t.category === suggestedCategory);
      if (matchingTemplate) {
        setSelectedTemplateId(matchingTemplate.id);
        setDraftBody(matchingTemplate.body);
      }
    }
  };

  const handleSelectTemplate = (templateId: string) => {
    setSelectedTemplateId(templateId);
    const tpl = state.templates.find((t) => t.id === templateId);
    if (tpl) setDraftBody(tpl.body);
  };

  const handleInsertToken = (token: string) => {
    setDraftBody((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${token}`);
  };

  const previewMessage = selectedClient
    ? buildWhatsAppMessage(draftBody, selectedClient, state.settings)
    : '';

  const waUrl = selectedClient
    ? buildWhatsAppUrl(selectedClient.phone, previewMessage, state.settings.countryCode)
    : '#';

  const handleCopyMessage = async () => {
    if (!previewMessage) return;
    try {
      await navigator.clipboard.writeText(previewMessage);
      setCopied(true);
      showToast('Message copied to clipboard.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Copy unavailable in this browser context.', 'info');
    }
  };

  const handleMarkSent = () => {
    if (!selectedClient || !selectedTemplate) return;
    logReminderSent(selectedClient.id, selectedTemplate.id, previewMessage);
  };

  const clientMap = useMemo(
    () => new Map(state.clients.map((c) => [c.id, c])),
    [state.clients]
  );

  const dueSoonTemplate =
    state.templates.find((t) => t.category === 'due_soon') ?? state.templates[0];

  const autoSchedule = useMemo(
    () =>
      getAutoReminderSchedule(
        state.clients,
        state.reminderLogs,
        todayISO,
        state.settings.reminderDaysBeforeDue
      ),
    [state.clients, state.reminderLogs, todayISO, state.settings.reminderDaysBeforeDue]
  );

  const pendingAutoCount = useMemo(
    () => autoSchedule.filter((item) => item.status === 'pending_auto').length,
    [autoSchedule]
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
          WhatsApp Reminder Hub
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Automatic pre-due payment reminders ({state.settings.reminderDaysBeforeDue} days before due date) and customizable WhatsApp follow-ups.
        </p>
      </div>

      {/* Automated Pre-Due Reminder Rule & Schedule */}
      <section
        aria-label="Automated WhatsApp reminder schedule"
        className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display font-semibold text-base flex items-center gap-2 text-[var(--text-primary)]">
              <Clock className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
              <span>
                Auto-Reminder Schedule ({state.settings.reminderDaysBeforeDue}{' '}
                {state.settings.reminderDaysBeforeDue === 1 ? 'Day' : 'Days'} Before Payment Date)
              </span>
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Automatically triggers renewal reminders {state.settings.reminderDaysBeforeDue}{' '}
              {state.settings.reminderDaysBeforeDue === 1 ? 'day' : 'days'} prior to every active
              member&apos;s due date with cycle deduplication.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={state.settings.autoReminderEnabled}
                onChange={(e) => updateSettings({ autoReminderEnabled: e.target.checked })}
                className="w-4 h-4 rounded accent-[var(--accent)]"
              />
              <span>Auto-Trigger Active</span>
            </label>

            <label htmlFor="hub-reminder-days" className="sr-only">
              Days before payment date
            </label>
            <select
              id="hub-reminder-days"
              value={state.settings.reminderDaysBeforeDue}
              onChange={(e) => updateSettings({ reminderDaysBeforeDue: Number(e.target.value) })}
              className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-mono text-[var(--text-primary)]"
            >
              <option value={1}>1d before</option>
              <option value={2}>2d before</option>
              <option value={3}>3d before</option>
              <option value={5}>5d before</option>
            </select>

            {pendingAutoCount > 0 && state.settings.autoReminderEnabled && (
              <button
                type="button"
                onClick={dispatchAllQueuedAutoReminders}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer whitespace-nowrap"
              >
                Mark All Dispatched ({pendingAutoCount})
              </button>
            )}
          </div>
        </div>

        {!state.settings.autoReminderEnabled ? (
          <div className="px-6 py-5 text-xs text-[var(--text-muted)]">
            Automatic pre-due reminders are currently paused. Enable &ldquo;Auto-Trigger Active&rdquo; above to automatically queue WhatsApp reminders{' '}
            {state.settings.reminderDaysBeforeDue} days before each client&apos;s payment date.
          </div>
        ) : autoSchedule.length === 0 ? (
          <div className="px-6 py-5 text-xs text-[var(--text-muted)]">
            No upcoming payment dates scheduled for active clients.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-xs font-medium text-[var(--text-muted)]">
                  <th className="py-3 px-6">Client</th>
                  <th className="py-3 px-4">Payment Due Date</th>
                  <th className="py-3 px-4">Auto-Trigger Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {autoSchedule.slice(0, 5).map(({ client, triggerDate, daysUntilDue, status }) => {
                  const autoMsg = dueSoonTemplate
                    ? buildWhatsAppMessage(dueSoonTemplate.body, client, state.settings)
                    : '';
                  const autoWaUrl = buildWhatsAppUrl(
                    client.phone,
                    autoMsg,
                    state.settings.countryCode
                  );

                  return (
                    <tr
                      key={client.id}
                      data-testid={`auto-schedule-row-${client.memberCode}`}
                      className="hover:bg-[var(--bg-subtle)]/50 transition-colors"
                    >
                      <td className="py-3 px-6">
                        <div className="font-medium text-[var(--text-primary)]">{client.name}</div>
                        <div className="text-xs font-mono text-[var(--text-muted)]">
                          {formatCurrency(client.monthlyFee, state.settings.currency)} · {client.plan}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[var(--text-secondary)]">
                        {formatDisplayDate(client.nextDueDate)}
                        <span className="text-[var(--text-muted)] ml-1.5">
                          ({daysUntilDue === 0 ? 'Today' : `in ${daysUntilDue}d`})
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[var(--text-primary)]">
                        {formatDisplayDate(triggerDate)}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium">
                        {status === 'dispatched' ? (
                          <span className="text-[var(--status-paid)]">Dispatched</span>
                        ) : status === 'pending_auto' ? (
                          <span className="text-[var(--accent)]">
                            Auto-Triggered · Ready for WhatsApp
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">
                            Scheduled ({state.settings.reminderDaysBeforeDue}d prior)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-6 text-right">
                        {status === 'pending_auto' ? (
                          <a
                            href={autoWaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              dueSoonTemplate &&
                              markAutoReminderDispatched(
                                client.id,
                                client.nextDueDate,
                                autoMsg,
                                dueSoonTemplate.id
                              )
                            }
                            aria-label={`Send auto-triggered WhatsApp reminder to ${client.name}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] whitespace-nowrap"
                          >
                            <span>Send WhatsApp</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        ) : status === 'dispatched' ? (
                          <span className="text-xs text-[var(--text-muted)] font-mono">Sent</span>
                        ) : (
                          <span className="text-xs text-[var(--text-muted)] font-mono">Waiting</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Client Follow-Up Queue */}
        <section className="xl:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
            <h2 className="font-display font-semibold text-base">Follow-Up Queue</h2>
            <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setQueueMode('priority')}
                className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer whitespace-nowrap ${
                  queueMode === 'priority'
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Priority
              </button>
              <button
                type="button"
                onClick={() => setQueueMode('all')}
                className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer whitespace-nowrap ${
                  queueMode === 'all'
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                All Active
              </button>
            </div>
          </div>

          {visibleQueue.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--text-muted)]">
              No overdue fees or inactive alerts right now. Switch to &ldquo;All Active&rdquo; to
              message any client.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)] max-h-[520px] overflow-y-auto">
              {visibleQueue.map(({ client, reason, reasonText }) => {
                const isSelected = selectedClient?.id === client.id;
                return (
                  <li key={client.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectClient(client.id, reason)}
                      className={`w-full text-left px-5 py-3.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--accent-soft)]'
                          : 'hover:bg-[var(--bg-subtle)]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-[var(--text-primary)] truncate">
                          {client.name}
                        </span>
                        <span className="text-xs font-mono text-[var(--text-muted)] shrink-0">
                          {client.memberCode}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                        <span
                          className={
                            reason === 'overdue'
                              ? 'text-[var(--status-overdue)] font-medium'
                              : reason === 'due_soon'
                                ? 'text-[var(--status-warning)] font-medium'
                                : 'text-[var(--text-secondary)]'
                          }
                        >
                          {reasonText}
                        </span>
                        <span className="text-[var(--text-muted)] font-mono truncate">
                          {client.phone}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right: Template Composer & Live WhatsApp Preview */}
        <section className="xl:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-6 space-y-5">
          <div className="space-y-3">
            <div>
              <h2 className="font-display font-semibold text-base text-[var(--text-primary)]">
                Message Composer
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {selectedClient
                  ? `Composing for ${selectedClient.name} · ${selectedClient.phone}`
                  : 'Select a client from the queue'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] w-fit max-w-full">
              {state.templates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    selectedTemplate?.id === tpl.id
                      ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tpl.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="wa-template-body" className="text-xs font-medium text-[var(--text-secondary)]">
                Template Text
              </label>
              <button
                type="button"
                onClick={() => selectedTemplate && updateTemplate(selectedTemplate.id, draftBody)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Save Template Default</span>
              </button>
            </div>
            <textarea
              id="wa-template-body"
              rows={4}
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] leading-relaxed"
            />
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-[var(--text-muted)] mr-1">Insert variable:</span>
              {TEMPLATE_TOKENS.map((token) => (
                <button
                  key={token}
                  type="button"
                  onClick={() => handleInsertToken(token)}
                  className="px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
                >
                  {token}
                </button>
              ))}
            </div>
          </div>

          {/* Live Interpolated Preview */}
          <div className="pt-4 border-t border-[var(--border-hairline)]">
            <div className="text-xs font-medium text-[var(--text-muted)] mb-2">
              Live WhatsApp Preview
            </div>
            <div
              data-testid="whatsapp-preview"
              className="p-4 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed"
            >
              {previewMessage || 'Select a client to preview the personalized message.'}
            </div>
          </div>

          {/* Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleCopyMessage}
                disabled={!selectedClient}
                className="px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Text'}</span>
              </button>
              <button
                type="button"
                onClick={handleMarkSent}
                disabled={!selectedClient}
                className="px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mark Sent</span>
              </button>
            </div>

            {selectedClient && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleMarkSent}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span>Open in WhatsApp</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            )}
          </div>
        </section>
      </div>

      {/* Sent Reminder Log */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <h2 className="font-display font-semibold text-base">Sent Reminder History</h2>
          <span className="text-xs font-mono text-[var(--text-muted)]" data-testid="reminder-log-count">
            {state.reminderLogs.length} logged
          </span>
        </div>
        {state.reminderLogs.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--text-muted)]">
            No WhatsApp reminders logged yet.
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-hairline)]">
            {state.reminderLogs.slice(0, 10).map((log) => {
              const client = clientMap.get(log.clientId);
              return (
                <li key={log.id} className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--text-primary)] flex items-center gap-2 flex-wrap">
                      <span>{client?.name ?? 'Client'}</span>
                      <span className="text-[var(--text-muted)]" aria-hidden="true">·</span>
                      <span className="text-xs font-mono text-[var(--text-muted)]">
                        {log.mode === 'auto'
                          ? log.deliveryStatus === 'sent'
                            ? `Auto (${state.settings.reminderDaysBeforeDue}d prior) · Dispatched`
                            : `Auto (${state.settings.reminderDaysBeforeDue}d prior) · Queued`
                          : 'Manual · Sent'}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5 max-w-2xl">
                      {log.message}
                    </p>
                  </div>
                  <div className="text-xs font-mono text-[var(--text-muted)] shrink-0">
                    {new Intl.DateTimeFormat('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    }).format(new Date(log.sentAt))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

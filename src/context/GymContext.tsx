import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createSeedState } from '../data/seedData';
import type {
  AttendanceRecord,
  Client,
  GymSettings,
  GymState,
  PaymentMethod,
  PaymentRecord,
  PerformanceEntry,
  ReminderLog,
  ReminderTemplate,
} from '../types/gym';
import {
  addMonthsISO,
  buildWhatsAppMessage,
  generateMemberCode,
  getClientsDueForAutoReminder,
  getTodayISO,
} from '../utils/gymLogic';

const STORAGE_KEY = 'ironpulse_gym_manager_v1';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
}

interface GymContextValue {
  state: GymState;
  todayISO: string;
  toast: ToastState | null;
  showToast: (message: string, tone?: ToastState['tone']) => void;
  dismissToast: () => void;
  addClient: (input: Omit<Client, 'id' | 'memberCode' | 'lastPaidDate'>) => Client;
  updateClient: (id: string, updates: Partial<Client>) => void;
  deleteClient: (id: string) => void;
  recordPayment: (params: {
    clientId: string;
    amount: number;
    date: string;
    method: PaymentMethod;
    nextDueDate: string;
    notes: string;
  }) => PaymentRecord;
  toggleAttendance: (clientId: string, dateISO: string, source?: 'manual' | 'qr') => boolean;
  markPresent: (clientId: string, dateISO: string, source: 'manual' | 'qr') => boolean;
  addPerformanceEntry: (entry: Omit<PerformanceEntry, 'id'>) => PerformanceEntry;
  deletePerformanceEntry: (id: string) => void;
  updateTemplate: (id: string, body: string) => void;
  logReminderSent: (clientId: string, templateId: string, message: string) => ReminderLog;
  markAutoReminderDispatched: (clientId: string, dueDateForCycle: string, message: string, templateId: string) => void;
  dispatchAllQueuedAutoReminders: () => number;
  updateSettings: (updates: Partial<GymSettings>) => void;
  exportStateJson: () => string;
  importStateJson: (raw: string) => { ok: boolean; error?: string };
  resetDemoData: () => void;
}

const GymContext = createContext<GymContextValue | null>(null);

function loadInitialState(): GymState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as Partial<GymState>;
    if (!Array.isArray(parsed.clients) || !parsed.settings) {
      return createSeedState();
    }
    const seed = createSeedState();
    return {
      clients: parsed.clients,
      payments: Array.isArray(parsed.payments) ? parsed.payments : seed.payments,
      attendance: Array.isArray(parsed.attendance) ? parsed.attendance : seed.attendance,
      performance: Array.isArray(parsed.performance) ? parsed.performance : seed.performance,
      templates: Array.isArray(parsed.templates) && parsed.templates.length > 0 ? parsed.templates : seed.templates,
      reminderLogs: Array.isArray(parsed.reminderLogs) ? parsed.reminderLogs : [],
      settings: { ...seed.settings, ...parsed.settings },
    };
  } catch {
    return createSeedState();
  }
}

export function GymProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GymState>(loadInitialState);
  const [toast, setToast] = useState<ToastState | null>(null);
  const todayISO = useMemo(() => getTodayISO(), []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues in constrained environments
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
      root.setAttribute('data-theme', 'dark');
    } else {
      root.classList.remove('dark');
      root.setAttribute('data-theme', 'light');
    }
  }, [state.settings.theme]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Automatic WhatsApp reminder engine: triggers N days (default: 2) before each active client's payment date
  useEffect(() => {
    if (!state.settings.autoReminderEnabled) return;
    const dueClients = getClientsDueForAutoReminder(
      state.clients,
      state.reminderLogs,
      todayISO,
      state.settings.reminderDaysBeforeDue
    );
    if (dueClients.length === 0) return;

    const template =
      state.templates.find((t) => t.category === 'due_soon') ?? state.templates[0];
    if (!template) return;

    const nowIso = new Date().toISOString();
    const newLogs: ReminderLog[] = dueClients.map((client, idx) => ({
      id: `rem-auto-${Date.now()}-${idx}`,
      clientId: client.id,
      templateId: template.id,
      message: buildWhatsAppMessage(template.body, client, state.settings),
      sentAt: nowIso,
      channel: 'whatsapp',
      mode: 'auto',
      dueDateForCycle: client.nextDueDate,
      deliveryStatus: 'queued',
    }));

    setState((prev) => ({
      ...prev,
      reminderLogs: [...newLogs, ...prev.reminderLogs],
    }));
  }, [
    state.clients,
    state.reminderLogs,
    state.settings,
    state.templates,
    todayISO,
  ]);

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'success') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const addClient = useCallback(
    (input: Omit<Client, 'id' | 'memberCode' | 'lastPaidDate'>): Client => {
      let created!: Client;
      setState((prev) => {
        const newClient: Client = {
          ...input,
          id: `cli-${Date.now()}`,
          memberCode: generateMemberCode(prev.clients),
          lastPaidDate: null,
        };
        created = newClient;
        return {
          ...prev,
          clients: [newClient, ...prev.clients],
        };
      });
      showToast(`Added ${input.name} to client roster.`);
      return created;
    },
    [showToast]
  );

  const updateClient = useCallback(
    (id: string, updates: Partial<Client>) => {
      setState((prev) => ({
        ...prev,
        clients: prev.clients.map((c) => (c.id === id ? { ...c, ...updates } : c)),
      }));
      showToast('Client profile updated.');
    },
    [showToast]
  );

  const deleteClient = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        clients: prev.clients.filter((c) => c.id !== id),
        payments: prev.payments.filter((p) => p.clientId !== id),
        attendance: prev.attendance.filter((a) => a.clientId !== id),
        performance: prev.performance.filter((e) => e.clientId !== id),
        reminderLogs: prev.reminderLogs.filter((r) => r.clientId !== id),
      }));
      showToast('Client removed from roster.', 'info');
    },
    [showToast]
  );

  const recordPayment = useCallback(
    ({
      clientId,
      amount,
      date,
      method,
      nextDueDate,
      notes,
    }: {
      clientId: string;
      amount: number;
      date: string;
      method: PaymentMethod;
      nextDueDate: string;
      notes: string;
    }): PaymentRecord => {
      const dt = new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, 1));
      const periodLabel = new Intl.DateTimeFormat('en-US', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(dt);

      const newPayment: PaymentRecord = {
        id: `pay-${Date.now()}`,
        clientId,
        amount,
        date,
        method,
        periodLabel,
        notes,
      };

      setState((prev) => ({
        ...prev,
        payments: [newPayment, ...prev.payments],
        clients: prev.clients.map((c) =>
          c.id === clientId
            ? {
                ...c,
                lastPaidDate: date,
                nextDueDate: nextDueDate || addMonthsISO(date, 1),
              }
            : c
        ),
      }));

      showToast('Fee payment recorded and next due date updated.');
      return newPayment;
    },
    [showToast]
  );

  const toggleAttendance = useCallback(
    (clientId: string, dateISO: string, source: 'manual' | 'qr' = 'manual'): boolean => {
      let isNowPresent = false;
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      setState((prev) => {
        const existing = prev.attendance.find(
          (a) => a.clientId === clientId && a.date === dateISO
        );
        if (existing) {
          isNowPresent = false;
          return {
            ...prev,
            attendance: prev.attendance.filter((a) => a.id !== existing.id),
          };
        }
        isNowPresent = true;
        const record: AttendanceRecord = {
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          clientId,
          date: dateISO,
          checkInTime: timeStr,
          source,
        };
        return {
          ...prev,
          attendance: [record, ...prev.attendance],
        };
      });
      return isNowPresent;
    },
    []
  );

  const markPresent = useCallback(
    (clientId: string, dateISO: string, source: 'manual' | 'qr'): boolean => {
      let added = false;
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      setState((prev) => {
        const exists = prev.attendance.some(
          (a) => a.clientId === clientId && a.date === dateISO
        );
        if (exists) return prev;
        added = true;
        const record: AttendanceRecord = {
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          clientId,
          date: dateISO,
          checkInTime: timeStr,
          source,
        };
        return {
          ...prev,
          attendance: [record, ...prev.attendance],
        };
      });
      return added;
    },
    []
  );

  const addPerformanceEntry = useCallback(
    (entry: Omit<PerformanceEntry, 'id'>): PerformanceEntry => {
      const created: PerformanceEntry = {
        ...entry,
        id: `perf-${Date.now()}`,
      };
      setState((prev) => ({
        ...prev,
        performance: [created, ...prev.performance],
      }));
      showToast('Performance metrics logged.');
      return created;
    },
    [showToast]
  );

  const deletePerformanceEntry = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        performance: prev.performance.filter((e) => e.id !== id),
      }));
      showToast('Performance entry deleted.', 'info');
    },
    [showToast]
  );

  const updateTemplate = useCallback(
    (id: string, body: string) => {
      setState((prev) => ({
        ...prev,
        templates: prev.templates.map((t) => (t.id === id ? { ...t, body } : t)),
      }));
      showToast('Reminder template saved.');
    },
    [showToast]
  );

  const logReminderSent = useCallback(
    (clientId: string, templateId: string, message: string): ReminderLog => {
      const log: ReminderLog = {
        id: `rem-${Date.now()}`,
        clientId,
        templateId,
        message,
        sentAt: new Date().toISOString(),
        channel: 'whatsapp',
        mode: 'manual',
        deliveryStatus: 'sent',
      };
      setState((prev) => ({
        ...prev,
        reminderLogs: [log, ...prev.reminderLogs],
      }));
      showToast('WhatsApp reminder logged as sent.');
      return log;
    },
    [showToast]
  );

  const markAutoReminderDispatched = useCallback(
    (clientId: string, dueDateForCycle: string, message: string, templateId: string) => {
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const existingIdx = prev.reminderLogs.findIndex(
          (l) =>
            l.clientId === clientId &&
            l.mode === 'auto' &&
            l.dueDateForCycle === dueDateForCycle
        );
        if (existingIdx >= 0) {
          const updated = prev.reminderLogs.map((l, idx) =>
            idx === existingIdx
              ? { ...l, message, sentAt: nowIso, deliveryStatus: 'sent' as const }
              : l
          );
          return { ...prev, reminderLogs: updated };
        }
        const created: ReminderLog = {
          id: `rem-auto-${Date.now()}`,
          clientId,
          templateId,
          message,
          sentAt: nowIso,
          channel: 'whatsapp',
          mode: 'auto',
          dueDateForCycle,
          deliveryStatus: 'sent',
        };
        return { ...prev, reminderLogs: [created, ...prev.reminderLogs] };
      });
      showToast('Automated WhatsApp reminder marked as dispatched.');
    },
    [showToast]
  );

  const dispatchAllQueuedAutoReminders = useCallback((): number => {
    let count = 0;
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const updated = prev.reminderLogs.map((log) => {
        if (log.mode === 'auto' && log.deliveryStatus === 'queued') {
          count += 1;
          return { ...log, deliveryStatus: 'sent' as const, sentAt: nowIso };
        }
        return log;
      });
      return count > 0 ? { ...prev, reminderLogs: updated } : prev;
    });
    if (count > 0) {
      showToast(`Dispatched ${count} scheduled WhatsApp ${count === 1 ? 'reminder' : 'reminders'}.`);
    }
    return count;
  }, [showToast]);

  const updateSettings = useCallback(
    (updates: Partial<GymSettings>) => {
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...updates },
      }));
      showToast('Settings updated.');
    },
    [showToast]
  );

  const exportStateJson = useCallback(() => JSON.stringify(state, null, 2), [state]);

  const importStateJson = useCallback(
    (raw: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(raw) as Partial<GymState>;
        if (!Array.isArray(parsed.clients) || !parsed.settings) {
          return { ok: false, error: 'Invalid backup file: missing clients or settings.' };
        }
        setState((prev) => ({
          clients: parsed.clients ?? prev.clients,
          payments: Array.isArray(parsed.payments) ? parsed.payments : [],
          attendance: Array.isArray(parsed.attendance) ? parsed.attendance : [],
          performance: Array.isArray(parsed.performance) ? parsed.performance : [],
          templates: Array.isArray(parsed.templates) && parsed.templates.length > 0 ? parsed.templates : prev.templates,
          reminderLogs: Array.isArray(parsed.reminderLogs) ? parsed.reminderLogs : [],
          settings: { ...prev.settings, ...parsed.settings },
        }));
        showToast('Backup restored successfully.');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not parse JSON backup file.' };
      }
    },
    [showToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedState();
    setState(fresh);
    showToast('Demo dataset restored.', 'info');
  }, [showToast]);

  const value = useMemo<GymContextValue>(
    () => ({
      state,
      todayISO,
      toast,
      showToast,
      dismissToast,
      addClient,
      updateClient,
      deleteClient,
      recordPayment,
      toggleAttendance,
      markPresent,
      addPerformanceEntry,
      deletePerformanceEntry,
      updateTemplate,
      logReminderSent,
      markAutoReminderDispatched,
      dispatchAllQueuedAutoReminders,
      updateSettings,
      exportStateJson,
      importStateJson,
      resetDemoData,
    }),
    [
      state,
      todayISO,
      toast,
      showToast,
      dismissToast,
      addClient,
      updateClient,
      deleteClient,
      recordPayment,
      toggleAttendance,
      markPresent,
      addPerformanceEntry,
      deletePerformanceEntry,
      updateTemplate,
      logReminderSent,
      markAutoReminderDispatched,
      dispatchAllQueuedAutoReminders,
      updateSettings,
      exportStateJson,
      importStateJson,
      resetDemoData,
    ]
  );

  return <GymContext.Provider value={value}>{children}</GymContext.Provider>;
}

export function useGym(): GymContextValue {
  const ctx = useContext(GymContext);
  if (!ctx) throw new Error('useGym must be used within GymProvider');
  return ctx;
}

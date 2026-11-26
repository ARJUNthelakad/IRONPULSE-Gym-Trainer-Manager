import type {
  AttendanceRecord,
  Client,
  FeeStatus,
  GymSettings,
  PaymentRecord,
  PerformanceEntry,
} from '../types/gym';

export function getTodayISO(referenceDate: Date = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(referenceDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function addMonthsISO(dateISO: string, months: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + months, d));
  return dt.toISOString().slice(0, 10);
}

export function diffDaysISO(fromISO: string, toISO: string): number {
  const [y1, m1, d1] = fromISO.split('-').map(Number);
  const [y2, m2, d2] = toISO.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / (1000 * 60 * 60 * 24));
}

export function formatDisplayDate(dateISO: string): string {
  if (!dateISO) return '—';
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatShortDate(dateISO: string): string {
  if (!dateISO) return '—';
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatCurrency(amount: number, currency: GymSettings['currency']): string {
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return `${currency}${formatted}`;
}

export function computeFeeStatus(nextDueDate: string, todayISO: string): FeeStatus {
  const daysUntilDue = diffDaysISO(todayISO, nextDueDate);
  if (daysUntilDue < 0) return 'overdue';
  if (daysUntilDue <= 5) return 'due_soon';
  return 'paid';
}

export function getDaysOverdueOrRemaining(nextDueDate: string, todayISO: string): number {
  return diffDaysISO(todayISO, nextDueDate);
}

export function getFeeStatusLabel(status: FeeStatus): string {
  switch (status) {
    case 'paid':
      return 'Paid';
    case 'due_soon':
      return 'Due Soon';
    case 'overdue':
      return 'Overdue';
  }
}

export interface DashboardMetrics {
  activeClients: number;
  totalClients: number;
  monthlyRevenue: number;
  overdueAmount: number;
  overdueCount: number;
  dueSoonCount: number;
  todayCheckIns: number;
  attendanceRateToday: number;
}

export function calculateDashboardMetrics(
  clients: Client[],
  payments: PaymentRecord[],
  attendance: AttendanceRecord[],
  todayISO: string
): DashboardMetrics {
  const activeClientsList = clients.filter((c) => c.status === 'active');
  const currentMonthPrefix = todayISO.slice(0, 7);

  const monthlyRevenue = payments
    .filter((p) => p.date.startsWith(currentMonthPrefix))
    .reduce((sum, p) => sum + p.amount, 0);

  let overdueAmount = 0;
  let overdueCount = 0;
  let dueSoonCount = 0;

  for (const client of activeClientsList) {
    const status = computeFeeStatus(client.nextDueDate, todayISO);
    if (status === 'overdue') {
      overdueCount += 1;
      overdueAmount += client.monthlyFee;
    } else if (status === 'due_soon') {
      dueSoonCount += 1;
    }
  }

  const todayPresentSet = new Set(
    attendance.filter((a) => a.date === todayISO).map((a) => a.clientId)
  );
  const todayCheckIns = todayPresentSet.size;
  const attendanceRateToday =
    activeClientsList.length > 0
      ? Math.round((todayCheckIns / activeClientsList.length) * 100)
      : 0;

  return {
    activeClients: activeClientsList.length,
    totalClients: clients.length,
    monthlyRevenue,
    overdueAmount,
    overdueCount,
    dueSoonCount,
    todayCheckIns,
    attendanceRateToday,
  };
}

export interface MonthlyRevenuePoint {
  monthKey: string; // YYYY-MM
  label: string;
  revenue: number;
  checkIns: number;
}

export function buildMonthlyTrend(
  payments: PaymentRecord[],
  attendance: AttendanceRecord[],
  todayISO: string,
  monthsCount: number = 6
): MonthlyRevenuePoint[] {
  const [year, month] = todayISO.split('-').map(Number);
  const points: MonthlyRevenuePoint[] = [];

  for (let i = monthsCount - 1; i >= 0; i--) {
    const dt = new Date(Date.UTC(year, month - 1 - i, 1));
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const key = `${y}-${m}`;
    const label = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      timeZone: 'UTC',
    }).format(dt);

    const revenue = payments
      .filter((p) => p.date.startsWith(key))
      .reduce((sum, p) => sum + p.amount, 0);

    const checkIns = attendance.filter((a) => a.date.startsWith(key)).length;

    points.push({ monthKey: key, label, revenue, checkIns });
  }

  return points;
}

export function calculateAttendanceRate(
  clientId: string,
  attendance: AttendanceRecord[],
  daysWindow: number,
  todayISO: string
): { sessions: number; target: number; ratePct: number } {
  const startISO = addDaysISO(todayISO, -(daysWindow - 1));
  const uniqueDates = new Set(
    attendance
      .filter((a) => a.clientId === clientId && a.date >= startISO && a.date <= todayISO)
      .map((a) => a.date)
  );
  // Target training cadence: 4 sessions per week (~17 in 30 days)
  const target = Math.max(1, Math.round((daysWindow / 7) * 4));
  const sessions = uniqueDates.size;
  const ratePct = Math.min(100, Math.round((sessions / target) * 100));
  return { sessions, target, ratePct };
}

export function getDaysSinceLastCheckIn(
  clientId: string,
  attendance: AttendanceRecord[],
  todayISO: string
): number | null {
  const dates = attendance
    .filter((a) => a.clientId === clientId && a.date <= todayISO)
    .map((a) => a.date)
    .sort();
  if (dates.length === 0) return null;
  const lastDate = dates[dates.length - 1];
  return diffDaysISO(lastDate, todayISO);
}

export function sanitizePhoneForWhatsApp(phone: string, defaultCountryCode: string = '91'): string {
  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  if (hasPlus) return digits;
  if (digits.length === 10) return `${defaultCountryCode.replace(/\D/g, '')}${digits}`;
  return digits;
}

export function buildWhatsAppMessage(
  templateBody: string,
  client: Client,
  settings: GymSettings
): string {
  return templateBody
    .replaceAll('{name}', client.name.split(' ')[0])
    .replaceAll('{fullName}', client.name)
    .replaceAll('{amount}', formatCurrency(client.monthlyFee, settings.currency))
    .replaceAll('{dueDate}', formatDisplayDate(client.nextDueDate))
    .replaceAll('{plan}', client.plan)
    .replaceAll('{gymName}', settings.gymName)
    .replaceAll('{trainerName}', settings.trainerName);
}

export function buildWhatsAppUrl(
  phone: string,
  message: string,
  defaultCountryCode: string = '91'
): string {
  const normalizedPhone = sanitizePhoneForWhatsApp(phone, defaultCountryCode);
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${normalizedPhone}?text=${encoded}`;
}

export function calculatePerformanceSummary(entries: PerformanceEntry[]): {
  latestWeight: number | null;
  weightDelta: number | null;
  bestBench: number | null;
  bestSquat: number | null;
  bestDeadlift: number | null;
  totalLiftPR: number | null;
} {
  if (entries.length === 0) {
    return {
      latestWeight: null,
      weightDelta: null,
      bestBench: null,
      bestSquat: null,
      bestDeadlift: null,
      totalLiftPR: null,
    };
  }
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const first = sorted[0];
  const latest = sorted[sorted.length - 1];
  const weightDelta =
    sorted.length >= 2 ? Number((latest.weightKg - first.weightKg).toFixed(1)) : 0;

  const maxOf = (vals: Array<number | null>): number | null => {
    const nums = vals.filter((v): v is number => v !== null && !Number.isNaN(v));
    return nums.length > 0 ? Math.max(...nums) : null;
  };

  const bestBench = maxOf(sorted.map((e) => e.benchKg));
  const bestSquat = maxOf(sorted.map((e) => e.squatKg));
  const bestDeadlift = maxOf(sorted.map((e) => e.deadliftKg));
  const totalLiftPR =
    bestBench !== null || bestSquat !== null || bestDeadlift !== null
      ? (bestBench ?? 0) + (bestSquat ?? 0) + (bestDeadlift ?? 0)
      : null;

  return {
    latestWeight: latest.weightKg,
    weightDelta,
    bestBench,
    bestSquat,
    bestDeadlift,
    totalLiftPR,
  };
}

export function buildClientQrPayload(client: Client): string {
  return `IRONPULSE:CHECKIN:${client.memberCode}:${client.id}`;
}

export function parseClientQrInput(rawInput: string, clients: Client[]): Client | null {
  const cleaned = rawInput.trim();
  if (!cleaned) return null;
  const upper = cleaned.toUpperCase();

  if (upper.startsWith('IRONPULSE:CHECKIN:')) {
    const parts = cleaned.split(':');
    const code = parts[2]?.toUpperCase();
    const id = parts[3];
    return (
      clients.find(
        (c) => c.id === id || c.memberCode.toUpperCase() === code
      ) ?? null
    );
  }

  return (
    clients.find(
      (c) =>
        c.memberCode.toUpperCase() === upper ||
        c.id.toLowerCase() === cleaned.toLowerCase() ||
        c.name.toLowerCase() === cleaned.toLowerCase()
    ) ?? null
  );
}

export interface ClientFormInput {
  name: string;
  phone: string;
  email: string;
  goal: string;
  monthlyFee: number | string;
  nextDueDate: string;
}

export interface ValidationErrors {
  name?: string;
  phone?: string;
  email?: string;
  monthlyFee?: string;
  nextDueDate?: string;
}

export function validateClientInput(input: ClientFormInput): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!input.name.trim() || input.name.trim().length < 2) {
    errors.name = 'Enter the client full name (at least 2 characters).';
  }
  const phoneDigits = input.phone.replace(/\D/g, '');
  if (phoneDigits.length < 8) {
    errors.phone = 'Enter a valid WhatsApp phone number (at least 8 digits).';
  }
  if (input.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Enter a valid email address or leave blank.';
  }
  const feeNum = Number(input.monthlyFee);
  if (!Number.isFinite(feeNum) || feeNum <= 0) {
    errors.monthlyFee = 'Monthly fee must be greater than 0.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.nextDueDate)) {
    errors.nextDueDate = 'Select a valid next due date.';
  }
  return errors;
}

export function generateMemberCode(existingClients: Client[]): string {
  const used = new Set(existingClients.map((c) => c.memberCode.toUpperCase()));
  for (let i = existingClients.length + 101; i < 9999; i++) {
    const candidate = `IP-${i}`;
    if (!used.has(candidate)) return candidate;
  }
  return `IP-${Date.now().toString().slice(-4)}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'IP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface LastScanRecord {
  payload: string;
  timestampMs: number;
}

export type QrScanEvaluation =
  | { kind: 'ignored_cooldown' }
  | { kind: 'unrecognized'; raw: string; message: string }
  | { kind: 'already_present'; client: Client; feeStatus: FeeStatus; message: string }
  | { kind: 'checked_in'; client: Client; feeStatus: FeeStatus; message: string };

export function evaluateQrScanResult(
  rawPayload: string,
  clients: Client[],
  presentClientIds: Set<string>,
  todayISO: string,
  lastScan: LastScanRecord | null,
  nowMs: number,
  cooldownMs: number = 2500
): QrScanEvaluation {
  const trimmed = rawPayload.trim();
  if (!trimmed) {
    return { kind: 'unrecognized', raw: '', message: 'Empty QR payload detected.' };
  }

  if (
    lastScan &&
    lastScan.payload === trimmed &&
    nowMs - lastScan.timestampMs < cooldownMs
  ) {
    return { kind: 'ignored_cooldown' };
  }

  const client = parseClientQrInput(trimmed, clients);
  if (!client) {
    return {
      kind: 'unrecognized',
      raw: trimmed,
      message: `Unrecognized QR code ("${trimmed.slice(0, 36)}"). Expected an IRONPULSE member pass.`,
    };
  }

  const feeStatus = computeFeeStatus(client.nextDueDate, todayISO);

  if (presentClientIds.has(client.id)) {
    return {
      kind: 'already_present',
      client,
      feeStatus,
      message: `${client.name} (${client.memberCode}) is already checked in for this date.`,
    };
  }

  return {
    kind: 'checked_in',
    client,
    feeStatus,
    message: `${client.name} (${client.memberCode}) checked in successfully.`,
  };
}

export function buildQrPassFilename(client: Client): string {
  const slug = client.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${client.memberCode.toLowerCase()}-${slug || 'member'}-qr-pass.png`;
}

export function buildQrShareMessage(client: Client, gymName: string): string {
  const firstName = client.name.trim().split(/\s+/)[0] || client.name;
  return `Hi ${firstName}, here is your ${gymName} check-in pass. Show your QR pass or Member ID (${client.memberCode}) at the front desk for instant attendance check-in.`;
}

export interface AutoReminderScheduleItem {
  client: Client;
  triggerDate: string; // YYYY-MM-DD (nextDueDate - daysBeforeDue)
  daysUntilDue: number;
  status: 'pending_auto' | 'dispatched' | 'scheduled';
}

export function getClientsDueForAutoReminder(
  clients: Client[],
  reminderLogs: Array<{ clientId: string; mode?: 'manual' | 'auto'; dueDateForCycle?: string }>,
  todayISO: string,
  daysBeforeDue: number = 2
): Client[] {
  const leadDays = Math.max(1, Math.round(daysBeforeDue));
  return clients.filter((client) => {
    if (client.status !== 'active') return false;
    const daysUntilDue = diffDaysISO(todayISO, client.nextDueDate);
    // Trigger starting exactly `leadDays` before payment date (e.g. 2 days before due date through due date)
    if (daysUntilDue < 0 || daysUntilDue > leadDays) return false;

    const alreadyTriggeredForCycle = reminderLogs.some(
      (log) =>
        log.clientId === client.id &&
        log.mode === 'auto' &&
        log.dueDateForCycle === client.nextDueDate
    );
    return !alreadyTriggeredForCycle;
  });
}

export function getAutoReminderSchedule(
  clients: Client[],
  reminderLogs: Array<{
    clientId: string;
    mode?: 'manual' | 'auto';
    dueDateForCycle?: string;
    deliveryStatus?: 'queued' | 'sent';
  }>,
  todayISO: string,
  daysBeforeDue: number = 2
): AutoReminderScheduleItem[] {
  const leadDays = Math.max(1, Math.round(daysBeforeDue));
  return clients
    .filter((c) => c.status === 'active')
    .map((client) => {
      const daysUntilDue = diffDaysISO(todayISO, client.nextDueDate);
      const triggerDate = addDaysISO(client.nextDueDate, -leadDays);
      const cycleLog = reminderLogs.find(
        (log) =>
          log.clientId === client.id &&
          log.mode === 'auto' &&
          log.dueDateForCycle === client.nextDueDate
      );

      let status: AutoReminderScheduleItem['status'] = 'scheduled';
      if (cycleLog?.deliveryStatus === 'sent') {
        status = 'dispatched';
      } else if (cycleLog?.deliveryStatus === 'queued' || (daysUntilDue >= 0 && daysUntilDue <= leadDays)) {
        status = 'pending_auto';
      }

      return {
        client,
        triggerDate,
        daysUntilDue,
        status,
      };
    })
    .filter((item) => item.daysUntilDue >= 0)
    .sort((a, b) => a.daysUntilDue - b.daysUntilDue);
}




export type MembershipPlan =
  | 'Monthly Strength'
  | 'Quarterly Transform'
  | 'Personal Training 1-on-1'
  | 'Athletic Conditioning'
  | 'Annual Pro';

export type ClientStatus = 'active' | 'paused';

export type FeeStatus = 'paid' | 'due_soon' | 'overdue';

export type PaymentMethod = 'UPI' | 'Card' | 'Cash' | 'Bank Transfer';

export interface Client {
  id: string;
  memberCode: string;
  name: string;
  phone: string;
  email: string;
  goal: string;
  plan: MembershipPlan;
  monthlyFee: number;
  joinDate: string; // YYYY-MM-DD
  nextDueDate: string; // YYYY-MM-DD
  lastPaidDate: string | null; // YYYY-MM-DD
  status: ClientStatus;
  notes: string;
}

export interface PaymentRecord {
  id: string;
  clientId: string;
  amount: number;
  date: string; // YYYY-MM-DD
  method: PaymentMethod;
  periodLabel: string;
  notes: string;
}

export interface AttendanceRecord {
  id: string;
  clientId: string;
  date: string; // YYYY-MM-DD
  checkInTime: string; // HH:mm
  source: 'manual' | 'qr';
}

export interface PerformanceEntry {
  id: string;
  clientId: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  bodyFatPct: number | null;
  benchKg: number | null;
  squatKg: number | null;
  deadliftKg: number | null;
  notes: string;
}

export interface ReminderTemplate {
  id: string;
  name: string;
  category: 'overdue' | 'due_soon' | 'attendance';
  body: string;
}

export interface ReminderLog {
  id: string;
  clientId: string;
  templateId: string;
  message: string;
  sentAt: string; // ISO string
  channel: 'whatsapp';
  mode?: 'manual' | 'auto';
  dueDateForCycle?: string; // YYYY-MM-DD payment date this auto-reminder belongs to
  deliveryStatus?: 'queued' | 'sent';
}

export interface GymSettings {
  gymName: string;
  trainerName: string;
  currency: '₹' | '$' | '€' | '£';
  countryCode: string;
  theme: 'dark' | 'light';
  autoReminderEnabled: boolean;
  reminderDaysBeforeDue: number;
}

export interface GymState {
  clients: Client[];
  payments: PaymentRecord[];
  attendance: AttendanceRecord[];
  performance: PerformanceEntry[];
  templates: ReminderTemplate[];
  reminderLogs: ReminderLog[];
  settings: GymSettings;
}

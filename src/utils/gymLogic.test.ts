import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClientQrPayload,
  buildMonthlyTrend,
  buildQrPassFilename,
  buildQrShareMessage,
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  calculateAttendanceRate,
  calculateDashboardMetrics,
  calculatePerformanceSummary,
  computeFeeStatus,
  evaluateQrScanResult,
  getAutoReminderSchedule,
  getClientsDueForAutoReminder,
  parseClientQrInput,
  sanitizePhoneForWhatsApp,
  validateClientInput,
} from './gymLogic';
import type { AttendanceRecord, Client, GymSettings, PaymentRecord, PerformanceEntry } from '../types/gym';

const sampleSettings: GymSettings = {
  gymName: 'IRONPULSE Performance Lab',
  trainerName: 'Vikram Nair',
  currency: '₹',
  countryCode: '91',
  theme: 'dark',
  autoReminderEnabled: true,
  reminderDaysBeforeDue: 2,
};

const sampleClients: Client[] = [
  {
    id: 'c1',
    memberCode: 'IP-101',
    name: 'Aarav Mehta',
    phone: '9876543210',
    email: 'aarav@example.com',
    goal: 'Hypertrophy',
    plan: 'Personal Training 1-on-1',
    monthlyFee: 6500,
    joinDate: '2026-06-01',
    nextDueDate: '2026-11-18',
    lastPaidDate: '2026-10-18',
    status: 'active',
    notes: '',
  },
  {
    id: 'c2',
    memberCode: 'IP-102',
    name: 'Diya Sharma',
    phone: '+91 98201 11223',
    email: 'diya@example.com',
    goal: 'Fat Loss',
    plan: 'Quarterly Transform',
    monthlyFee: 3500,
    joinDate: '2026-07-10',
    nextDueDate: '2026-11-25',
    lastPaidDate: '2026-10-25',
    status: 'active',
    notes: '',
  },
  {
    id: 'c3',
    memberCode: 'IP-103',
    name: 'Kabir Verma',
    phone: '9988776655',
    email: 'kabir@example.com',
    goal: 'Strength',
    plan: 'Monthly Strength',
    monthlyFee: 2500,
    joinDate: '2026-08-01',
    nextDueDate: '2026-12-10',
    lastPaidDate: '2026-11-10',
    status: 'active',
    notes: '',
  },
];

test('computeFeeStatus classifies overdue, due_soon, and paid accurately', () => {
  const today = '2026-11-22';
  assert.equal(computeFeeStatus('2026-11-18', today), 'overdue');
  assert.equal(computeFeeStatus('2026-11-22', today), 'due_soon');
  assert.equal(computeFeeStatus('2026-11-27', today), 'due_soon');
  assert.equal(computeFeeStatus('2026-11-28', today), 'paid');
});

test('calculateDashboardMetrics computes revenue, overdue total, and check-ins', () => {
  const today = '2026-11-22';
  const payments: PaymentRecord[] = [
    { id: 'p1', clientId: 'c3', amount: 2500, date: '2026-11-10', method: 'UPI', periodLabel: 'Nov 2026', notes: '' },
    { id: 'p2', clientId: 'c2', amount: 3500, date: '2026-11-02', method: 'Card', periodLabel: 'Nov 2026', notes: '' },
    { id: 'p3', clientId: 'c1', amount: 6500, date: '2026-10-18', method: 'UPI', periodLabel: 'Oct 2026', notes: '' },
  ];
  const attendance: AttendanceRecord[] = [
    { id: 'a1', clientId: 'c1', date: '2026-11-22', checkInTime: '06:30', source: 'qr' },
    { id: 'a2', clientId: 'c2', date: '2026-11-22', checkInTime: '07:15', source: 'manual' },
  ];

  const metrics = calculateDashboardMetrics(sampleClients, payments, attendance, today);
  assert.equal(metrics.activeClients, 3);
  assert.equal(metrics.monthlyRevenue, 6000);
  assert.equal(metrics.overdueCount, 1);
  assert.equal(metrics.overdueAmount, 6500);
  assert.equal(metrics.dueSoonCount, 1);
  assert.equal(metrics.todayCheckIns, 2);
  assert.equal(metrics.attendanceRateToday, 67);
});

test('WhatsApp message interpolation and URL generation work cleanly', () => {
  const template = 'Hi {name}, your {plan} fee of {amount} at {gymName} was due on {dueDate}.';
  const msg = buildWhatsAppMessage(template, sampleClients[0], sampleSettings);
  assert.equal(
    msg,
    'Hi Aarav, your Personal Training 1-on-1 fee of ₹6,500 at IRONPULSE Performance Lab was due on Nov 18, 2026.'
  );
  assert.equal(sanitizePhoneForWhatsApp('9876543210', '91'), '919876543210');
  assert.equal(sanitizePhoneForWhatsApp('+91 98201 11223', '91'), '919820111223');

  const url = buildWhatsAppUrl(sampleClients[0].phone, msg, '91');
  assert.ok(url.startsWith('https://wa.me/919876543210?text='));
  assert.ok(url.includes(encodeURIComponent('Aarav')));
});

test('QR payload encoding and parsing resolves matching client', () => {
  const payload = buildClientQrPayload(sampleClients[1]);
  assert.equal(payload, 'IRONPULSE:CHECKIN:IP-102:c2');
  assert.equal(parseClientQrInput(payload, sampleClients)?.id, 'c2');
  assert.equal(parseClientQrInput('ip-101', sampleClients)?.id, 'c1');
  assert.equal(parseClientQrInput('UNKNOWN', sampleClients), null);
});

test('calculateAttendanceRate and buildMonthlyTrend aggregate accurately', () => {
  const today = '2026-11-22';
  const attendance: AttendanceRecord[] = [
    { id: 'a1', clientId: 'c1', date: '2026-11-22', checkInTime: '07:00', source: 'qr' },
    { id: 'a2', clientId: 'c1', date: '2026-11-20', checkInTime: '07:00', source: 'qr' },
    { id: 'a3', clientId: 'c1', date: '2026-11-18', checkInTime: '07:00', source: 'manual' },
    { id: 'a4', clientId: 'c1', date: '2026-11-16', checkInTime: '07:00', source: 'manual' },
  ];
  const rate = calculateAttendanceRate('c1', attendance, 7, today);
  assert.equal(rate.sessions, 4);
  assert.equal(rate.ratePct, 100);

  const trend = buildMonthlyTrend([], attendance, today, 3);
  assert.equal(trend.length, 3);
  assert.equal(trend[2].monthKey, '2026-11');
  assert.equal(trend[2].checkIns, 4);
});

test('calculatePerformanceSummary tracks weight delta and lift PRs', () => {
  const entries: PerformanceEntry[] = [
    { id: 'e1', clientId: 'c1', date: '2026-09-01', weightKg: 82.5, bodyFatPct: 19, benchKg: 80, squatKg: 110, deadliftKg: 130, notes: '' },
    { id: 'e2', clientId: 'c1', date: '2026-11-20', weightKg: 78.2, bodyFatPct: 15.4, benchKg: 95, squatKg: 125, deadliftKg: 155, notes: '' },
  ];
  const summary = calculatePerformanceSummary(entries);
  assert.equal(summary.latestWeight, 78.2);
  assert.equal(summary.weightDelta, -4.3);
  assert.equal(summary.bestBench, 95);
  assert.equal(summary.totalLiftPR, 375);
});

test('validateClientInput catches invalid fields and accepts valid data', () => {
  const invalid = validateClientInput({
    name: 'A',
    phone: '123',
    email: 'bad-email',
    goal: '',
    monthlyFee: 0,
    nextDueDate: 'invalid',
  });
  assert.ok(invalid.name);
  assert.ok(invalid.phone);
  assert.ok(invalid.email);
  assert.ok(invalid.monthlyFee);
  assert.ok(invalid.nextDueDate);

  const valid = validateClientInput({
    name: 'Rohan Kulkarni',
    phone: '+91 9876543210',
    email: 'rohan@ironpulse.fit',
    goal: 'Strength',
    monthlyFee: 4500,
    nextDueDate: '2026-12-22',
  });
  assert.equal(Object.keys(valid).length, 0);
});

test('evaluateQrScanResult handles check-in, cooldown, duplicates, and unknown codes', () => {
  const today = '2026-11-22';
  const present = new Set<string>(['c2']);
  const payloadC1 = buildClientQrPayload(sampleClients[0]);
  const payloadC2 = buildClientQrPayload(sampleClients[1]);

  // First valid scan for c1 (overdue client)
  const first = evaluateQrScanResult(payloadC1, sampleClients, present, today, null, 10000);
  assert.equal(first.kind, 'checked_in');
  if (first.kind === 'checked_in') {
    assert.equal(first.client.id, 'c1');
    assert.equal(first.feeStatus, 'overdue');
  }

  // Same QR within 2.5s cooldown is suppressed
  const cooldown = evaluateQrScanResult(
    payloadC1,
    sampleClients,
    present,
    today,
    { payload: payloadC1, timestampMs: 10000 },
    11500
  );
  assert.equal(cooldown.kind, 'ignored_cooldown');

  // Already checked-in client returns already_present
  const duplicate = evaluateQrScanResult(payloadC2, sampleClients, present, today, null, 15000);
  assert.equal(duplicate.kind, 'already_present');

  // Unrecognized external QR payload
  const unknown = evaluateQrScanResult('https://example.com/random', sampleClients, present, today, null, 20000);
  assert.equal(unknown.kind, 'unrecognized');
});

test('buildQrPassFilename and buildQrShareMessage produce clean shareable metadata', () => {
  const filename = buildQrPassFilename(sampleClients[0]);
  assert.equal(filename, 'ip-101-aarav-mehta-qr-pass.png');

  const msg = buildQrShareMessage(sampleClients[0], sampleSettings.gymName);
  assert.ok(msg.includes('Hi Aarav'));
  assert.ok(msg.includes('IP-101'));
  assert.ok(msg.includes(sampleSettings.gymName));
});

test('getClientsDueForAutoReminder triggers exactly 2 days before payment date and deduplicates cycles', () => {
  // On 2026-11-23, sampleClients[1] (nextDueDate: 2026-11-25) is exactly 2 days before payment date
  const twoDaysBefore = '2026-11-23';
  const threeDaysBefore = '2026-11-22';

  // 3 days before due date should NOT trigger for 2-day window
  const tooEarly = getClientsDueForAutoReminder(sampleClients, [], threeDaysBefore, 2);
  assert.equal(tooEarly.length, 0);

  // 2 days before due date SHOULD trigger for Diya (c2)
  const dueNow = getClientsDueForAutoReminder(sampleClients, [], twoDaysBefore, 2);
  assert.equal(dueNow.length, 1);
  assert.equal(dueNow[0].id, 'c2');

  // Once logged for that dueDateForCycle, it should NOT trigger again
  const afterTriggered = getClientsDueForAutoReminder(
    sampleClients,
    [{ clientId: 'c2', mode: 'auto', dueDateForCycle: '2026-11-25' }],
    twoDaysBefore,
    2
  );
  assert.equal(afterTriggered.length, 0);

  // Schedule shows exact trigger date (2026-11-23) and dispatched status
  const schedule = getAutoReminderSchedule(
    sampleClients,
    [{ clientId: 'c2', mode: 'auto', dueDateForCycle: '2026-11-25', deliveryStatus: 'sent' }],
    twoDaysBefore,
    2
  );
  const diyaSchedule = schedule.find((s) => s.client.id === 'c2');
  assert.ok(diyaSchedule);
  assert.equal(diyaSchedule.triggerDate, '2026-11-23');
  assert.equal(diyaSchedule.status, 'dispatched');
});




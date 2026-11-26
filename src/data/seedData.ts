import type {
  AttendanceRecord,
  Client,
  GymState,
  PaymentRecord,
  PerformanceEntry,
  ReminderLog,
  ReminderTemplate,
} from '../types/gym';
import { addDaysISO, addMonthsISO, getTodayISO } from '../utils/gymLogic';

export function createSeedState(referenceDate: Date = new Date()): GymState {
  const today = getTodayISO(referenceDate);

  const clients: Client[] = [
    {
      id: 'cli-1',
      memberCode: 'IP-101',
      name: 'Aarav Mehta',
      phone: '+91 98201 44510',
      email: 'aarav.mehta@gmail.com',
      goal: 'Hypertrophy & Upper Strength',
      plan: 'Personal Training 1-on-1',
      monthlyFee: 6500,
      joinDate: addMonthsISO(today, -6),
      nextDueDate: addDaysISO(today, -4),
      lastPaidDate: addDaysISO(today, -34),
      status: 'active',
      notes: 'Trains 6:30 AM slot. Focus on shoulder stability before heavy pressing.',
    },
    {
      id: 'cli-2',
      memberCode: 'IP-102',
      name: 'Priya Nair',
      phone: '+91 98450 22918',
      email: 'priya.nair@outlook.com',
      goal: 'Body Recomposition',
      plan: 'Quarterly Transform',
      monthlyFee: 4200,
      joinDate: addMonthsISO(today, -5),
      nextDueDate: addDaysISO(today, 2),
      lastPaidDate: addDaysISO(today, -28),
      status: 'active',
      notes: 'Consistent 5x/week. High compliance on progressive overload.',
    },
    {
      id: 'cli-3',
      memberCode: 'IP-103',
      name: 'Rohan Deshmukh',
      phone: '+91 97690 88214',
      email: 'rohan.d@proton.me',
      goal: 'Powerlifting Total',
      plan: 'Athletic Conditioning',
      monthlyFee: 3800,
      joinDate: addMonthsISO(today, -8),
      nextDueDate: addDaysISO(today, -7),
      lastPaidDate: addDaysISO(today, -37),
      status: 'active',
      notes: 'Targeting 180 kg deadlift by quarter end. Prefers evening sessions.',
    },
    {
      id: 'cli-4',
      memberCode: 'IP-104',
      name: 'Ananya Iyer',
      phone: '+91 99001 73642',
      email: 'ananya.iyer@gmail.com',
      goal: 'Half-Marathon Strength',
      plan: 'Monthly Strength',
      monthlyFee: 2800,
      joinDate: addMonthsISO(today, -4),
      nextDueDate: addDaysISO(today, 14),
      lastPaidDate: addDaysISO(today, -16),
      status: 'active',
      notes: 'Unilateral lower-body block + core endurance twice a week.',
    },
    {
      id: 'cli-5',
      memberCode: 'IP-105',
      name: 'Siddharth Kapoor',
      phone: '+91 98111 50923',
      email: 'sid.kapoor@gmail.com',
      goal: 'Fat Loss (-8 kg)',
      plan: 'Personal Training 1-on-1',
      monthlyFee: 6500,
      joinDate: addMonthsISO(today, -3),
      nextDueDate: addDaysISO(today, 1),
      lastPaidDate: addDaysISO(today, -29),
      status: 'active',
      notes: 'Travel schedule on Thursdays; compensates with Saturday morning conditioning.',
    },
    {
      id: 'cli-6',
      memberCode: 'IP-106',
      name: 'Meera Krishnan',
      phone: '+91 98862 31405',
      email: 'meera.k@workmail.in',
      goal: 'Core & Mobility',
      plan: 'Annual Pro',
      monthlyFee: 3200,
      joinDate: addMonthsISO(today, -7),
      nextDueDate: addDaysISO(today, 22),
      lastPaidDate: addDaysISO(today, -8),
      status: 'active',
      notes: 'Recovered from knee strain; full squat depth cleared.',
    },
    {
      id: 'cli-7',
      memberCode: 'IP-107',
      name: 'Devansh Verma',
      phone: '+91 96194 67321',
      email: 'devansh.v@gmail.com',
      goal: 'Lean Muscle Gain',
      plan: 'Monthly Strength',
      monthlyFee: 2800,
      joinDate: addMonthsISO(today, -2),
      nextDueDate: addDaysISO(today, -2),
      lastPaidDate: addDaysISO(today, -32),
      status: 'active',
      notes: 'Missed last 6 days — check in via WhatsApp to reschedule week.',
    },
    {
      id: 'cli-8',
      memberCode: 'IP-108',
      name: 'Kavya Joshi',
      phone: '+91 98233 94112',
      email: 'kavya.joshi@gmail.com',
      goal: 'Athletic Conditioning',
      plan: 'Quarterly Transform',
      monthlyFee: 4200,
      joinDate: addMonthsISO(today, -5),
      nextDueDate: addDaysISO(today, 18),
      lastPaidDate: addDaysISO(today, -12),
      status: 'active',
      notes: 'Strong kettlebell and sled work. Ready to progress barbell bench.',
    },
    {
      id: 'cli-9',
      memberCode: 'IP-109',
      name: 'Arjun Malhotra',
      phone: '+91 98330 12049',
      email: 'arjun.m@gmail.com',
      goal: 'Strength Maintenance',
      plan: 'Annual Pro',
      monthlyFee: 3200,
      joinDate: addMonthsISO(today, -9),
      nextDueDate: addDaysISO(today, 4),
      lastPaidDate: addDaysISO(today, -26),
      status: 'active',
      notes: 'Early bird 5:45 AM check-in via QR pass.',
    },
    {
      id: 'cli-10',
      memberCode: 'IP-110',
      name: 'Neha Kulkarni',
      phone: '+91 97655 41890',
      email: 'neha.k@gmail.com',
      goal: 'Post-Travel Reset',
      plan: 'Monthly Strength',
      monthlyFee: 2800,
      joinDate: addMonthsISO(today, -4),
      nextDueDate: addDaysISO(today, 19),
      lastPaidDate: addDaysISO(today, -11),
      status: 'paused',
      notes: 'Membership paused for 2 weeks while abroad.',
    },
  ];

  // Build 6 months of deterministic payment history
  const methods: PaymentRecord['method'][] = ['UPI', 'Card', 'Bank Transfer', 'Cash'];
  const payments: PaymentRecord[] = [];
  let paySeq = 1;

  for (let m = 5; m >= 0; m--) {
    const monthAnchor = addMonthsISO(today, -m);
    const monthPrefix = monthAnchor.slice(0, 7);
    const monthDate = new Date(Date.UTC(Number(monthPrefix.slice(0, 4)), Number(monthPrefix.slice(5, 7)) - 1, 1));
    const periodLabel = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(monthDate);

    clients.forEach((client, idx) => {
      // Skip overdue clients in current month so monthly numbers match overdue queue
      if (m === 0 && (client.id === 'cli-1' || client.id === 'cli-3' || client.id === 'cli-7' || client.id === 'cli-2' || client.id === 'cli-5')) {
        return;
      }
      // Newer clients weren't joined 5 months ago
      if (m >= 4 && (client.id === 'cli-5' || client.id === 'cli-7')) {
        return;
      }
      const dayNum = Math.min(25, 2 + ((idx * 3 + m) % 20));
      const payDate = `${monthPrefix}-${String(dayNum).padStart(2, '0')}`;
      if (payDate > today) return;

      payments.push({
        id: `pay-${paySeq++}`,
        clientId: client.id,
        amount: client.monthlyFee,
        date: payDate,
        method: methods[(idx + m) % methods.length],
        periodLabel,
        notes: m === 0 ? 'Cleared on schedule' : 'Monthly renewal',
      });
    });
  }

  // Deterministic attendance over the last 180 days (full 6-month trend)
  const attendance: AttendanceRecord[] = [];
  let attSeq = 1;
  const checkInTimes = ['05:50', '06:30', '07:15', '08:05', '17:30', '18:15', '19:00', '19:45'];

  for (let d = 179; d >= 0; d--) {
    const dateISO = addDaysISO(today, -d);
    clients.forEach((client, idx) => {
      if (dateISO < client.joinDate) return;
      if (client.status === 'paused' && d < 12) return;
      // Devansh (cli-7) inactive for last 6 days to populate inactive WhatsApp reminder queue
      if (client.id === 'cli-7' && d < 6) return;

      // Deterministic check-in cadence per client (~4 sessions/week)
      const hash = (d * 7 + idx * 13) % 10;
      const threshold = idx % 3 === 0 ? 6 : idx % 2 === 0 ? 5 : 4;
      const presentToday =
        d === 0
          ? ['cli-1', 'cli-2', 'cli-4', 'cli-6', 'cli-8', 'cli-9'].includes(client.id)
          : hash < threshold;

      if (presentToday) {
        attendance.push({
          id: `att-${attSeq++}`,
          clientId: client.id,
          date: dateISO,
          checkInTime: checkInTimes[idx % checkInTimes.length],
          source: (d + idx) % 3 === 0 ? 'qr' : 'manual',
        });
      }
    });
  }

  // Performance & strength PR progression logs
  const performance: PerformanceEntry[] = [
    // Aarav Mehta
    { id: 'perf-1', clientId: 'cli-1', date: addDaysISO(today, -90), weightKg: 74.2, bodyFatPct: 16.5, benchKg: 75, squatKg: 105, deadliftKg: 130, notes: 'Baseline intake assessment' },
    { id: 'perf-2', clientId: 'cli-1', date: addDaysISO(today, -60), weightKg: 75.6, bodyFatPct: 15.9, benchKg: 82.5, squatKg: 115, deadliftKg: 142.5, notes: 'Clean lean bulk, strong bench progression' },
    { id: 'perf-3', clientId: 'cli-1', date: addDaysISO(today, -30), weightKg: 76.8, bodyFatPct: 15.2, benchKg: 87.5, squatKg: 122.5, deadliftKg: 150, notes: 'Hit 5x5 @ 80kg effortlessly' },
    { id: 'perf-4', clientId: 'cli-1', date: addDaysISO(today, -4), weightKg: 77.4, bodyFatPct: 14.8, benchKg: 92.5, squatKg: 130, deadliftKg: 160, notes: 'New 1RM PR across all three lifts' },

    // Priya Nair
    { id: 'perf-5', clientId: 'cli-2', date: addDaysISO(today, -85), weightKg: 66.8, bodyFatPct: 27.4, benchKg: 32.5, squatKg: 55, deadliftKg: 70, notes: 'Initial mobility and strength test' },
    { id: 'perf-6', clientId: 'cli-2', date: addDaysISO(today, -50), weightKg: 64.9, bodyFatPct: 25.1, benchKg: 37.5, squatKg: 65, deadliftKg: 82.5, notes: 'Improved hip hinge mechanics' },
    { id: 'perf-7', clientId: 'cli-2', date: addDaysISO(today, -15), weightKg: 63.1, bodyFatPct: 23.0, benchKg: 42.5, squatKg: 72.5, deadliftKg: 92.5, notes: 'Down 3.7kg while adding 22.5kg to deadlift' },

    // Rohan Deshmukh
    { id: 'perf-8', clientId: 'cli-3', date: addDaysISO(today, -75), weightKg: 84.5, bodyFatPct: 18.2, benchKg: 95, squatKg: 135, deadliftKg: 160, notes: 'Pre-peaking volume cycle' },
    { id: 'perf-9', clientId: 'cli-3', date: addDaysISO(today, -35), weightKg: 84.0, bodyFatPct: 17.5, benchKg: 100, squatKg: 145, deadliftKg: 170, notes: 'Paused squats paid off out of the hole' },
    { id: 'perf-10', clientId: 'cli-3', date: addDaysISO(today, -8), weightKg: 83.6, bodyFatPct: 17.0, benchKg: 105, squatKg: 152.5, deadliftKg: 177.5, notes: '2.5kg shy of 180kg deadlift goal' },

    // Siddharth Kapoor
    { id: 'perf-11', clientId: 'cli-5', date: addDaysISO(today, -70), weightKg: 94.4, bodyFatPct: 26.8, benchKg: 60, squatKg: 80, deadliftKg: 100, notes: 'Starting fat loss phase' },
    { id: 'perf-12', clientId: 'cli-5', date: addDaysISO(today, -35), weightKg: 90.8, bodyFatPct: 24.4, benchKg: 67.5, squatKg: 90, deadliftKg: 115, notes: 'Consistent protein & step count' },
    { id: 'perf-13', clientId: 'cli-5', date: addDaysISO(today, -6), weightKg: 88.2, bodyFatPct: 22.6, benchKg: 72.5, squatKg: 97.5, deadliftKg: 125, notes: 'Down 6.2kg total' },

    // Kavya Joshi
    { id: 'perf-14', clientId: 'cli-8', date: addDaysISO(today, -60), weightKg: 61.5, bodyFatPct: 22.8, benchKg: 40, squatKg: 67.5, deadliftKg: 85, notes: 'Conditioning benchmark' },
    { id: 'perf-15', clientId: 'cli-8', date: addDaysISO(today, -10), weightKg: 60.8, bodyFatPct: 21.2, benchKg: 47.5, squatKg: 77.5, deadliftKg: 97.5, notes: 'Stronger lockout on deadlift' },
  ];

  const templates: ReminderTemplate[] = [
    {
      id: 'tpl-overdue',
      name: 'Overdue Fee Notice',
      category: 'overdue',
      body: 'Hi {name}, friendly reminder from {gymName} that your {plan} membership fee of {amount} was due on {dueDate}. Please clear it at your next session or via UPI so your training schedule stays uninterrupted. — {trainerName}',
    },
    {
      id: 'tpl-due-soon',
      name: 'Upcoming Renewal',
      category: 'due_soon',
      body: 'Hey {name}, your {plan} renewal ({amount}) at {gymName} is coming up on {dueDate}. Let me know if you want to keep the same slot or adjust your plan this cycle. — {trainerName}',
    },
    {
      id: 'tpl-checkin',
      name: 'Missed Sessions Check-In',
      category: 'attendance',
      body: 'Hey {name}, missed seeing you on the floor at {gymName} this week! Everything good? Reply with a time that works tomorrow and I will lock in your session. — {trainerName}',
    },
  ];

  const reminderLogs: ReminderLog[] = [
    {
      id: 'rem-1',
      clientId: 'cli-3',
      templateId: 'tpl-overdue',
      message: 'Hi Rohan, friendly reminder from IRONPULSE Performance Lab that your Athletic Conditioning membership fee of ₹3,800 was due.',
      sentAt: new Date(referenceDate.getTime() - 1000 * 60 * 60 * 28).toISOString(),
      channel: 'whatsapp',
    },
  ];

  return {
    clients,
    payments,
    attendance,
    performance,
    templates,
    reminderLogs,
    settings: {
      gymName: 'IRONPULSE Performance Lab',
      trainerName: 'Coach Vikram',
      currency: '₹',
      countryCode: '91',
      theme: 'dark',
      autoReminderEnabled: true,
      reminderDaysBeforeDue: 2,
    },
  };
}

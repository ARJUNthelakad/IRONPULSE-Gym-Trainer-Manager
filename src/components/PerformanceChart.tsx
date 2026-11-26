import React from 'react';
import type { GymSettings, PerformanceEntry } from '../types/gym';
import { formatCurrency, formatShortDate, type MonthlyRevenuePoint } from '../utils/gymLogic';

interface RevenueChartProps {
  data: MonthlyRevenuePoint[];
  currency: GymSettings['currency'];
}

export function RevenueTrendChart({ data, currency }: RevenueChartProps) {
  const maxRevenue = Math.max(...data.map((d) => d.revenue), 1000);
  const maxCheckIns = Math.max(...data.map((d) => d.checkIns), 10);

  return (
    <div className="w-full">
      <div className="flex items-center justify-between gap-4 mb-5">
        <div>
          <h2 className="font-display font-semibold text-base text-[var(--text-primary)]">
            Revenue & Session Volume
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            6-month fee collections alongside total logged check-ins
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-[var(--text-muted)] shrink-0">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[var(--accent)]" aria-hidden="true" />
            Revenue
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[var(--border-strong)]" aria-hidden="true" />
            Sessions
          </span>
        </div>
      </div>

      <div className="grid grid-cols-6 gap-3 items-end h-48 pt-6">
        {data.map((point) => {
          const revPct = Math.max(8, Math.round((point.revenue / maxRevenue) * 100));
          const attPct = Math.max(8, Math.round((point.checkIns / maxCheckIns) * 100));
          return (
            <div key={point.monthKey} className="flex flex-col items-center h-full justify-end gap-2">
              <div className="text-[11px] font-mono tabular-nums text-[var(--text-secondary)]">
                {formatCurrency(point.revenue, currency)}
              </div>
              <div className="w-full flex items-end justify-center gap-1.5 flex-1 min-h-0">
                <div
                  className="w-4 sm:w-5 rounded-t bg-[var(--accent)] transition-opacity hover:opacity-85"
                  style={{ height: `${revPct}%` }}
                  title={`${point.label}: ${formatCurrency(point.revenue, currency)} collected`}
                />
                <div
                  className="w-2.5 sm:w-3 rounded-t bg-[var(--border-strong)] transition-opacity hover:opacity-85"
                  style={{ height: `${attPct}%` }}
                  title={`${point.label}: ${point.checkIns} sessions logged`}
                />
              </div>
              <div className="text-xs text-[var(--text-muted)] font-medium">
                {point.label}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface AthleteProgressChartProps {
  entries: PerformanceEntry[];
  metric: 'weightKg' | 'benchKg' | 'squatKg' | 'deadliftKg';
  label: string;
}

export function AthleteProgressChart({ entries, metric, label }: AthleteProgressChartProps) {
  const sorted = [...entries]
    .filter((e) => e[metric] !== null && e[metric] !== undefined)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (sorted.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-sm text-[var(--text-muted)] border border-dashed border-[var(--border-hairline)] rounded-lg">
        No {label.toLowerCase()} measurements recorded yet.
      </div>
    );
  }

  const values = sorted.map((e) => Number(e[metric]));
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const pad = Math.max(2, (maxVal - minVal) * 0.25);
  const low = minVal - pad;
  const high = maxVal + pad;
  const range = high - low || 1;

  const width = 560;
  const height = 180;
  const padX = 36;
  const padY = 22;

  const coords = sorted.map((entry, idx) => {
    const x =
      sorted.length === 1
        ? width / 2
        : padX + (idx / (sorted.length - 1)) * (width - padX * 2);
    const val = Number(entry[metric]);
    const y = height - padY - ((val - low) / range) * (height - padY * 2);
    return { x, y, val, date: entry.date };
  });

  const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(' ');

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-48 min-w-[320px]"
        role="img"
        aria-label={`${label} progression chart`}
      >
        {[0, 0.5, 1].map((ratio) => {
          const y = padY + ratio * (height - padY * 2);
          const tickVal = (high - ratio * range).toFixed(1);
          return (
            <g key={ratio}>
              <line
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="var(--border-hairline)"
                strokeWidth="1"
              />
              <text
                x={padX - 6}
                y={y + 4}
                textAnchor="end"
                fill="var(--text-muted)"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {tickVal}
              </text>
            </g>
          );
        })}

        {coords.length > 1 && (
          <polyline
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePoints}
          />
        )}

        {coords.map((pt) => (
          <g key={pt.date}>
            <circle
              cx={pt.x}
              cy={pt.y}
              r="4.5"
              fill="var(--bg-surface)"
              stroke="var(--accent)"
              strokeWidth="2.5"
            />
            <text
              x={pt.x}
              y={pt.y - 10}
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="10.5"
              fontWeight="600"
              fontFamily="JetBrains Mono, monospace"
            >
              {pt.val}
            </text>
            <text
              x={pt.x}
              y={height - 4}
              textAnchor="middle"
              fill="var(--text-muted)"
              fontSize="10"
            >
              {formatShortDate(pt.date)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

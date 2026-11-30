import { ChartConfiguration, ChartType } from 'chart.js';
import { CANOPIUS_CHART_PALETTE, CANOPIUS_CHART_PALETTE_DARK } from '../components/ChartCard';
import { EnrichedComplaint } from '../types/complaints';

export function groupCount(
  records: EnrichedComplaint[],
  keyFn: (c: EnrichedComplaint) => string,
  limit = 10
): Array<{ label: string; count: number }> {
  const counts = new Map<string, number>();
  for (const r of records) {
    const k = keyFn(r) || 'Unclassified';
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export function buildBarChart(
  items: Array<{ label: string; count: number }>,
  datasetLabel: string,
  isDark: boolean,
  horizontal = false,
  colorIndex = 0
): ChartConfiguration<ChartType> | null {
  if (items.length === 0) return null;
  const palette = isDark ? CANOPIUS_CHART_PALETTE_DARK : CANOPIUS_CHART_PALETTE;
  const color = palette[colorIndex % palette.length];
  return {
    type: 'bar',
    data: {
      labels: items.map((i) => i.label),
      datasets: [
        {
          label: datasetLabel,
          data: items.map((i) => i.count),
          backgroundColor: color,
          borderRadius: 4,
          maxBarThickness: 32,
        },
      ],
    },
    options: {
      indexAxis: horizontal ? 'y' : 'x',
      plugins: { legend: { display: false } },
      scales: horizontal
        ? { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false } } }
        : { y: { beginAtZero: true, ticks: { precision: 0 } } },
    },
  };
}

export function buildDoughnutChart(
  items: Array<{ label: string; count: number }>,
  isDark: boolean
): ChartConfiguration<ChartType> | null {
  if (items.length === 0) return null;
  const palette = isDark ? CANOPIUS_CHART_PALETTE_DARK : CANOPIUS_CHART_PALETTE;
  const cfg: ChartConfiguration<'doughnut'> = {
    type: 'doughnut',
    data: {
      labels: items.map((i) => i.label),
      datasets: [
        {
          data: items.map((i) => i.count),
          backgroundColor: items.map((_, idx) => palette[idx % palette.length]),
          borderWidth: 2,
          borderColor: isDark ? '#111C33' : '#FFFFFF',
        },
      ],
    },
    options: {
      cutout: '62%',
    },
  };
  return cfg as ChartConfiguration<ChartType>;
}

export function getSortedMonths(records: EnrichedComplaint[]): string[] {
  const set = new Set<string>();
  for (const r of records) {
    if (r.date_received && r.date_received.length >= 7) {
      set.add(r.date_received.slice(0, 7));
    }
    if (r.date_resolved && r.date_resolved.length >= 7) {
      set.add(r.date_resolved.slice(0, 7));
    }
  }
  return Array.from(set).sort();
}

export function getReceivedMonths(records: EnrichedComplaint[]): string[] {
  const set = new Set<string>();
  for (const r of records) {
    if (r.date_received && r.date_received.length >= 7) {
      set.add(r.date_received.slice(0, 7));
    }
  }
  return Array.from(set).sort();
}

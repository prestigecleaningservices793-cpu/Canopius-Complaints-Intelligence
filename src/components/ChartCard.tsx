import React, { useEffect, useRef } from 'react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  ChartConfiguration,
  ChartType,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Title,
  Tooltip,
} from 'chart.js';

Chart.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  DoughnutController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Title,
  Filler
);

export const CANOPIUS_CHART_PALETTE = [
  '#E50070', // Canopius Magenta
  '#101B35', // Deep Navy
  '#F58220', // Orange
  '#FFC928', // Yellow
  '#2563EB', // Cobalt Blue
  '#0D9488', // Teal
  '#64748B', // Slate
  '#9333EA', // Violet
];

export const CANOPIUS_CHART_PALETTE_DARK = [
  '#E50070', // Canopius Magenta
  '#60A5FA', // Bright Navy/Blue for dark canvas contrast
  '#F58220', // Orange
  '#FFC928', // Yellow
  '#2DD4BF', // Teal
  '#A78BFA', // Soft Violet
  '#94A3B8', // Slate
  '#FB7185', // Rose
];

interface ChartCardProps {
  title: string;
  subtitle?: string;
  config: ChartConfiguration<ChartType> | null;
  isDark: boolean;
  heightClass?: string;
  emptyMessage?: string;
  headerRight?: React.ReactNode;
}

export const ChartCard: React.FC<ChartCardProps> = ({
  title,
  subtitle,
  config,
  isDark,
  heightClass = 'h-64',
  emptyMessage = 'No records match the active filter selection.',
  headerRight,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    if (!canvasRef.current || !config) return;

    const textColor = isDark ? '#CBD5E1' : '#334155';
    const gridColor = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)';
    const tooltipBg = isDark ? '#0F172A' : '#101B35';

    const mergedOptions: Record<string, unknown> = {
      responsive: true,
      maintainAspectRatio: false,
      animation: {
        duration: 220,
      },
      ...(config.options ?? {}),
      plugins: {
        legend: {
          position: 'bottom' as const,
          labels: {
            color: textColor,
            boxWidth: 10,
            boxHeight: 10,
            padding: 14,
            font: {
              family: "'DM Sans', system-ui, sans-serif",
              size: 11,
            },
          },
          ...(config.options?.plugins?.legend ?? {}),
        },
        tooltip: {
          backgroundColor: tooltipBg,
          titleColor: '#FFFFFF',
          bodyColor: '#E2E8F0',
          padding: 10,
          cornerRadius: 6,
          titleFont: {
            family: "'Plus Jakarta Sans', system-ui, sans-serif",
            size: 12,
            weight: 'bold' as const,
          },
          bodyFont: {
            family: "'IBM Plex Mono', monospace",
            size: 11,
          },
          ...(config.options?.plugins?.tooltip ?? {}),
        },
      },
    };

    // Apply theme grid & tick colors safely if scales exist
    if (config.type !== 'doughnut' && config.type !== 'pie') {
      const existingScales = ((config.options as { scales?: Record<string, Record<string, unknown>> } | undefined)?.scales ??
        {}) as Record<string, Record<string, unknown>>;
      const patchedScales: Record<string, unknown> = {};
      const scaleKeys = Object.keys(existingScales).length > 0 ? Object.keys(existingScales) : ['x', 'y'];

      for (const key of scaleKeys) {
        const s = existingScales[key] ?? {};
        const existingTicks = (s.ticks as Record<string, unknown>) ?? {};
        const existingGrid = (s.grid as Record<string, unknown>) ?? {};
        patchedScales[key] = {
          ...s,
          ticks: {
            color: textColor,
            font: {
              family: "'DM Sans', system-ui, sans-serif",
              size: 11,
            },
            ...existingTicks,
          },
          grid: {
            color: key === 'x' && config.type === 'bar' ? 'transparent' : gridColor,
            ...existingGrid,
          },
        };
      }
      mergedOptions.scales = patchedScales;
    }

    chartRef.current = new Chart(canvasRef.current, {
      ...config,
      options: mergedOptions as ChartConfiguration['options'],
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [config, isDark]);

  return (
    <section className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 p-5 flex flex-col">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[#101B35] dark:text-slate-100 leading-snug">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
              {subtitle}
            </p>
          )}
        </div>
        {headerRight && <div className="shrink-0">{headerRight}</div>}
      </div>

      {!config ? (
        <div className={`${heightClass} flex items-center justify-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg px-4 text-center`}>
          <p className="text-xs text-slate-500 dark:text-slate-400">{emptyMessage}</p>
        </div>
      ) : (
        <div className={`relative w-full ${heightClass}`}>
          <canvas ref={canvasRef} />
        </div>
      )}
    </section>
  );
};

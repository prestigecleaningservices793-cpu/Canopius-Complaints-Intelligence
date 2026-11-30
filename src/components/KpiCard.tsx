import React from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { KpiMetricWithComparison } from '../types/complaints';

interface KpiCardProps {
  label: string;
  metric: KpiMetricWithComparison;
  /** Whether an increase is positive (e.g. Compliance, CSAT) or negative (e.g. Overdue, Resolution Time) */
  higherIsBetter?: 'positive' | 'negative' | 'neutral';
  tone?: 'default' | 'magenta' | 'warning' | 'danger' | 'success';
  periodComparisonLabel?: string | null;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  metric,
  higherIsBetter = 'neutral',
  tone = 'default',
  periodComparisonLabel,
}) => {
  const valueToneClass =
    tone === 'magenta'
      ? 'text-[#E50070] dark:text-[#FF4D9E]'
      : tone === 'warning'
        ? 'text-[#D97706] dark:text-[#F58220]'
        : tone === 'danger'
          ? 'text-[#DC2626] dark:text-[#F87171]'
          : tone === 'success'
            ? 'text-[#16A34A] dark:text-[#4ADE80]'
            : 'text-[#101B35] dark:text-white';

  let deltaColor = 'text-slate-500 dark:text-slate-400';
  if (metric.trendDirection === 'up') {
    deltaColor =
      higherIsBetter === 'positive'
        ? 'text-[#16A34A] dark:text-[#4ADE80]'
        : higherIsBetter === 'negative'
          ? 'text-[#DC2626] dark:text-[#F87171]'
          : 'text-[#101B35] dark:text-slate-200';
  } else if (metric.trendDirection === 'down') {
    deltaColor =
      higherIsBetter === 'positive'
        ? 'text-[#DC2626] dark:text-[#F87171]'
        : higherIsBetter === 'negative'
          ? 'text-[#16A34A] dark:text-[#4ADE80]'
          : 'text-[#101B35] dark:text-slate-200';
  }

  return (
    <div className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-2.5">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300 leading-snug">
          {label}
        </span>
      </div>

      <div className={`text-2xl font-bold tracking-tight tabular-nums font-display ${valueToneClass}`}>
        {metric.formatted}
      </div>

      <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-col gap-1">
        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums leading-tight">
          {metric.basis}
        </div>
        {metric.changePct !== null ? (
          <div className={`flex items-center gap-1 text-[11px] font-medium tabular-nums ${deltaColor}`}>
            {metric.trendDirection === 'up' && <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />}
            {metric.trendDirection === 'down' && <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />}
            {metric.trendDirection === 'flat' && <Minus className="w-3.5 h-3.5 shrink-0" />}
            <span>
              {metric.changePct > 0 ? `+${metric.changePct.toFixed(1)}%` : `${metric.changePct.toFixed(1)}%`} vs prior period
            </span>
          </div>
        ) : (
          <div className="text-[11px] text-slate-400 dark:text-slate-500 leading-tight">
            {periodComparisonLabel
              ? 'Select a bounded period for period-over-period delta'
              : 'No prior equivalent period in filter range'}
          </div>
        )}
      </div>
    </div>
  );
};

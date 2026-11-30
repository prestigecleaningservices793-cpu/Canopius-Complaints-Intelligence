import React, { useMemo } from 'react';
import { AlertCircle, CheckSquare } from 'lucide-react';
import { getReceivedMonths, groupCount } from '../engine/chartBuilders';
import { EnrichedComplaint, FairValueWatchlistItem, ManagementInsightItem, RootCauseInvestigationItem } from '../types/complaints';

interface ManagementInsightsTabProps {
  filtered: EnrichedComplaint[];
  watchlist: FairValueWatchlistItem[];
  rootCauses: RootCauseInvestigationItem[];
  sufficientData: boolean;
  insufficientReason: string | null;
  insights: ManagementInsightItem[];
}

export const ManagementInsightsTab: React.FC<ManagementInsightsTabProps> = ({
  filtered,
  watchlist,
  rootCauses,
  sufficientData,
  insufficientReason,
  insights,
}) => {
  const topFiveSummaries = useMemo(() => {
    const months = getReceivedMonths(filtered);
    const recentMonths = months.slice(-5).map((m) => ({
      month: m,
      count: filtered.filter((c) => c.date_received?.startsWith(m)).length,
    }));

    const topProducts = watchlist.slice(0, 5);
    const topCategories = rootCauses.slice(0, 5);
    const topTeams = groupCount(filtered, (c) => c.assigned_team, 5);

    return { recentMonths, topProducts, topCategories, topTeams };
  }, [filtered, watchlist, rootCauses]);

  if (!sufficientData) {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-[#101B35] dark:text-white">
            Management Insights & Action Priorities
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Evidence-based findings generated dynamically from the active filtered datasets.
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 p-10 text-center max-w-2xl mx-auto">
          <AlertCircle className="w-8 h-8 text-[#F58220] mx-auto mb-3" />
          <h3 className="text-sm font-bold text-[#101B35] dark:text-white">
            Insufficient Evidence for Management Conclusions
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
            {insufficientReason}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-[#101B35] dark:text-white text-balance">
          Management Insights & Evidence-Based Recommendations
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Dynamically calculated across {filtered.length} filtered complaints. Every finding links directly to observed denominators and KPI evidence.
        </p>
      </div>

      {/* Top 5 Rankings Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 p-4">
          <h3 className="text-xs font-semibold text-[#101B35] dark:text-white mb-3">
            01. Top Five Recent Monthly Trends
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {topFiveSummaries.recentMonths.map((m) => (
              <div key={m.month} className="py-2 flex items-center justify-between">
                <span className="font-mono text-slate-600 dark:text-slate-300">{m.month}</span>
                <span className="font-mono font-semibold tabular-nums text-[#101B35] dark:text-white">
                  {m.count} complaints
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 p-4">
          <h3 className="text-xs font-semibold text-[#101B35] dark:text-white mb-3">
            02. Top Five Products Requiring Attention
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {topFiveSummaries.topProducts.map((p) => (
              <div key={p.productId} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium text-[#101B35] dark:text-white truncate">{p.productName}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{p.riskTier}</div>
                </div>
                <span className="font-mono font-semibold tabular-nums text-[#E50070] shrink-0">
                  {p.complaintRatePer1000 !== null ? `${p.complaintRatePer1000.toFixed(1)} / 1k` : `${p.complaintCount} cases`}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 p-4">
          <h3 className="text-xs font-semibold text-[#101B35] dark:text-white mb-3">
            03. Top Five Recurring Categories
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {topFiveSummaries.topCategories.map((c) => (
              <div key={c.category} className="py-2 flex items-center justify-between gap-2">
                <span className="text-[#101B35] dark:text-white truncate">{c.category}</span>
                <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200 shrink-0">
                  {c.frequency} ({c.sharePct.toFixed(1)}%)
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Structured 6-Part Management Findings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {insights.map((ins) => (
          <article
            key={ins.id}
            className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                <span className="font-medium text-[#E50070] dark:text-[#FF4D9E]">{ins.section}</span>
                <span
                  className={`font-semibold ${
                    ins.priorityLevel === 'High'
                      ? 'text-[#DC2626] dark:text-[#F87171]'
                      : ins.priorityLevel === 'Medium'
                        ? 'text-[#D97706] dark:text-[#F58220]'
                        : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {ins.priorityLevel} Priority
                </span>
              </div>

              <h3 className="text-sm font-bold text-[#101B35] dark:text-white leading-snug">
                {ins.title}
              </h3>

              <dl className="mt-3 space-y-2.5 text-xs">
                <div>
                  <dt className="font-semibold text-[#101B35] dark:text-slate-200">What happened?</dt>
                  <dd className="text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">{ins.whatHappened}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#101B35] dark:text-slate-200">Supporting evidence</dt>
                  <dd className="text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums leading-relaxed">
                    {ins.supportingEvidence}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#101B35] dark:text-slate-200">Why does it matter?</dt>
                  <dd className="text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">{ins.whyItMatters}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#101B35] dark:text-slate-200">What should management investigate?</dt>
                  <dd className="text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">{ins.whatToInvestigate}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#101B35] dark:text-slate-200">Recommended action</dt>
                  <dd className="text-slate-700 dark:text-slate-200 mt-0.5 leading-relaxed">{ins.recommendedAction}</dd>
                </div>
              </dl>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <CheckSquare className="w-3.5 h-3.5 text-[#E50070] shrink-0" />
              <span>
                KPI to monitor: <strong className="text-[#101B35] dark:text-slate-200">{ins.kpiToMonitor}</strong>
              </span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

import React, { useMemo } from 'react';
import { ChartConfiguration, ChartType } from 'chart.js';
import { Download, Info } from 'lucide-react';
import { CANOPIUS_CHART_PALETTE, CANOPIUS_CHART_PALETTE_DARK, ChartCard } from '../components/ChartCard';
import { buildBarChart, getReceivedMonths, groupCount } from '../engine/chartBuilders';
import { EnrichedComplaint, RootCauseInvestigationItem } from '../types/complaints';
import { downloadCsvFile } from '../utils/csvExport';

interface RootCauseTabProps {
  filtered: EnrichedComplaint[];
  rootCauses: RootCauseInvestigationItem[];
  eventsLoaded: boolean;
  isDark: boolean;
}

export const RootCauseTab: React.FC<RootCauseTabProps> = ({
  filtered,
  rootCauses,
  eventsLoaded,
  isDark,
}) => {
  const charts = useMemo(() => {
    const palette = isDark ? CANOPIUS_CHART_PALETTE_DARK : CANOPIUS_CHART_PALETTE;

    // 1. Pareto Chart (Category Frequency + Cumulative %)
    const paretoChart: ChartConfiguration<ChartType> | null =
      rootCauses.length === 0
        ? null
        : {
            type: 'bar',
            data: {
              labels: rootCauses.map((r) => r.category),
              datasets: [
                {
                  type: 'bar',
                  label: 'Complaint Count',
                  data: rootCauses.map((r) => r.frequency),
                  backgroundColor: palette[1],
                  borderRadius: 4,
                  yAxisID: 'y',
                },
                {
                  type: 'line',
                  label: 'Cumulative Share (%)',
                  data: rootCauses.map((r) => Math.round(r.cumulativePct * 10) / 10),
                  borderColor: palette[0],
                  backgroundColor: palette[0],
                  tension: 0.2,
                  pointRadius: 3.5,
                  yAxisID: 'y1',
                },
              ],
            },
            options: {
              scales: {
                y: {
                  beginAtZero: true,
                  position: 'left',
                  ticks: { precision: 0 },
                },
                y1: {
                  beginAtZero: true,
                  max: 100,
                  position: 'right',
                  grid: { drawOnChartArea: false },
                  ticks: {
                    callback: (v) => `${v}%`,
                  },
                },
              },
            },
          };

    // 2. Complaint subcategory analysis
    const bySubcategory = buildBarChart(
      groupCount(filtered, (c) => c.complaint_subcategory, 10),
      'Complaints',
      isDark,
      true,
      0
    );

    // 3. Root cause distribution
    const byRootCause = buildBarChart(
      groupCount(filtered, (c) => c.root_cause_category, 10),
      'Complaints',
      isDark,
      true,
      2
    );

    // 4. Reopened complaint analysis (by category)
    const reopenedOnly = filtered.filter((c) => c.reopened);
    const reopenedByCat = buildBarChart(
      groupCount(reopenedOnly, (c) => c.complaint_category, 8),
      'Reopened Cases',
      isDark,
      true,
      0
    );

    // 5. Escalation analysis (by category)
    const escalatedOnly = filtered.filter((c) => c.escalated);
    const escalatedByCat = buildBarChart(
      groupCount(escalatedOnly, (c) => c.complaint_category, 8),
      'Escalated Cases',
      isDark,
      true,
      2
    );

    // 6. Complaint trends by region
    const topRegions = groupCount(filtered, (c) => c.region, 5).map((x) => x.label);
    const months = getReceivedMonths(filtered);
    const trendsByRegion: ChartConfiguration<ChartType> | null =
      months.length === 0 || topRegions.length === 0
        ? null
        : {
            type: 'line',
            data: {
              labels: months,
              datasets: topRegions.map((reg, idx) => ({
                label: reg,
                data: months.map(
                  (m) =>
                    filtered.filter((c) => c.region === reg && c.date_received?.startsWith(m)).length
                ),
                borderColor: palette[idx % palette.length],
                tension: 0.25,
                pointRadius: 2,
                fill: false,
              })),
            },
            options: {
              scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
            },
          };

    // 7. Workflow stage delays (avg waiting_time_hours from complaint_events)
    // 8. Workflow handoff analysis (avg handoff_count by stage)
    const stageStats = new Map<string, { waitSum: number; handoffSum: number; count: number }>();
    for (const c of filtered) {
      for (const ev of c.events) {
        const cur = stageStats.get(ev.workflow_stage) ?? { waitSum: 0, handoffSum: 0, count: 0 };
        cur.waitSum += ev.waiting_time_hours ?? 0;
        cur.handoffSum += ev.handoff_count ?? 0;
        cur.count += 1;
        stageStats.set(ev.workflow_stage, cur);
      }
    }

    const stageRows = Array.from(stageStats.entries())
      .map(([stage, v]) => ({
        stage,
        avgWait: Math.round((v.waitSum / v.count) * 10) / 10,
        avgHandoffs: Math.round((v.handoffSum / v.count) * 100) / 100,
      }))
      .sort((a, b) => b.avgWait - a.avgWait);

    const delaysByStage: ChartConfiguration<ChartType> | null =
      stageRows.length === 0
        ? null
        : {
            type: 'bar',
            data: {
              labels: stageRows.map((s) => s.stage),
              datasets: [
                {
                  label: 'Mean Waiting Hours',
                  data: stageRows.map((s) => s.avgWait),
                  backgroundColor: stageRows.map((s) => (s.avgWait > 48 ? '#E50070' : palette[1])),
                  borderRadius: 4,
                  maxBarThickness: 28,
                },
              ],
            },
            options: {
              indexAxis: 'y',
              plugins: { legend: { display: false } },
              scales: { x: { beginAtZero: true }, y: { grid: { display: false } } },
            },
          };

    const handoffsByStage: ChartConfiguration<ChartType> | null =
      stageRows.length === 0
        ? null
        : {
            type: 'bar',
            data: {
              labels: stageRows.map((s) => s.stage),
              datasets: [
                {
                  label: 'Mean Handoffs per Stage Event',
                  data: stageRows.map((s) => s.avgHandoffs),
                  backgroundColor: palette[2],
                  borderRadius: 4,
                  maxBarThickness: 28,
                },
              ],
            },
            options: {
              indexAxis: 'y',
              plugins: { legend: { display: false } },
              scales: { x: { beginAtZero: true }, y: { grid: { display: false } } },
            },
          };

    return {
      paretoChart,
      bySubcategory,
      byRootCause,
      reopenedByCat,
      escalatedByCat,
      trendsByRegion,
      delaysByStage,
      handoffsByStage,
    };
  }, [filtered, rootCauses, isDark]);

  const handleExportRootCause = () => {
    const headers = [
      'Complaint Category',
      'Frequency',
      'Share %',
      'Cumulative %',
      'Affected Products',
      'Main Contributing Patterns',
      'Supporting Evidence',
      'Potential Root Cause',
      'Recommended Investigation',
      'Suggested Corrective Action',
    ];
    const rows = rootCauses.map((r) => [
      r.category,
      r.frequency,
      r.sharePct.toFixed(1),
      r.cumulativePct.toFixed(1),
      r.affectedProducts.join('; '),
      r.mainContributingPatterns,
      r.supportingEvidence,
      r.potentialRootCause,
      r.recommendedInvestigation,
      r.suggestedCorrectiveAction,
    ]);
    downloadCsvFile('canopius_root_cause_investigation.csv', headers, rows);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-[#101B35] dark:text-white text-balance">
          Root Cause & Operational Friction Analysis
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Pareto concentration, subcategory drivers, reopened/escalated hotspots, and workflow stage wait delays.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C33] p-4 flex items-start gap-3 text-xs text-slate-600 dark:text-slate-300">
        <Info className="w-4 h-4 text-[#E50070] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-[#101B35] dark:text-white">Analytical Transparency Principle:</strong>{' '}
          Associations shown across categories, products, teams, and workflow stages represent observed statistical correlations and operational patterns—never proven causation. Case-file sampling is required to confirm root cause before structural process changes.
        </p>
      </div>

      {/* Pareto & Root Cause Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Complaint Category Pareto Chart"
          subtitle="Category frequency (bars) and cumulative contribution % (line)"
          config={charts.paretoChart}
          isDark={isDark}
          heightClass="h-72"
        />
        <ChartCard
          title="Root Cause Category Distribution"
          subtitle="Tagged operational root causes ranked by complaint count"
          config={charts.byRootCause}
          isDark={isDark}
          heightClass="h-72"
        />
      </div>

      {/* Subcategories & Regional Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Top 10 Complaint Subcategories"
          subtitle="Granular issue drivers within active filter selection"
          config={charts.bySubcategory}
          isDark={isDark}
          heightClass="h-72"
        />
        <ChartCard
          title="Complaint Trends by Region"
          subtitle="Monthly intake across underwriting geographies"
          config={charts.trendsByRegion}
          isDark={isDark}
          heightClass="h-72"
        />
      </div>

      {/* Workflow Delays & Handoffs from complaint_events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Resolution Delays by Workflow Stage"
          subtitle="Mean waiting time (hours) from joined complaint_events.csv"
          config={charts.delaysByStage}
          isDark={isDark}
          heightClass="h-72"
          emptyMessage={
            eventsLoaded
              ? 'No workflow events joined to the filtered complaints.'
              : 'Upload complaint_events.csv to analyse workflow stage delays.'
          }
        />
        <ChartCard
          title="Workflow Handoff Analysis by Stage"
          subtitle="Mean team/role handoff count per workflow stage event"
          config={charts.handoffsByStage}
          isDark={isDark}
          heightClass="h-72"
          emptyMessage={
            eventsLoaded
              ? 'No workflow handoff events joined to filtered complaints.'
              : 'Upload complaint_events.csv to analyse workflow handoffs.'
          }
        />
      </div>

      {/* Reopened & Escalated Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Reopened Complaint Analysis"
          subtitle="Categories with highest reopened case volume"
          config={charts.reopenedByCat}
          isDark={isDark}
          heightClass="h-64"
          emptyMessage="No reopened complaints in active filter selection."
        />
        <ChartCard
          title="Escalation Analysis by Category"
          subtitle="Categories driving escalated case volume"
          config={charts.escalatedByCat}
          isDark={isDark}
          heightClass="h-64"
          emptyMessage="No escalated complaints in active filter selection."
        />
      </div>

      {/* Root Cause Investigation Table */}
      <section className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#101B35] dark:text-white">
              Root Cause Investigation Register
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Transparent evidence-led investigation hypotheses ranked by category share.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportRootCause}
            disabled={rootCauses.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-[#101B35] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export Investigation CSV
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 dark:text-slate-300">Complaint Category</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-600 dark:text-slate-300">Freq. (Cum %)</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 dark:text-slate-300">Affected Products</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 dark:text-slate-300">Main Contributing Patterns</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 dark:text-slate-300">Supporting Evidence</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 dark:text-slate-300">Potential Root Cause</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 dark:text-slate-300">Recommended Investigation</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 dark:text-slate-300">Suggested Corrective Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {rootCauses.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                    No records match active filters.
                  </td>
                </tr>
              ) : (
                rootCauses.map((r) => (
                  <tr key={r.category} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 align-top">
                    <td className="px-3 py-3 font-semibold text-[#101B35] dark:text-white max-w-[160px]">
                      {r.category}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-[#E50070]">{r.frequency}</span>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {r.sharePct.toFixed(1)}% · Cum {r.cumulativePct.toFixed(0)}%
                      </div>
                    </td>
                    <td className="px-3 py-3 text-slate-600 dark:text-slate-300 max-w-[170px]">
                      {r.affectedProducts.join(', ')}
                    </td>
                    <td className="px-3 py-3 text-slate-600 dark:text-slate-300 max-w-[200px]">
                      {r.mainContributingPatterns}
                    </td>
                    <td className="px-3 py-3 text-slate-600 dark:text-slate-300 max-w-[200px] tabular-nums">
                      {r.supportingEvidence}
                    </td>
                    <td className="px-3 py-3 text-slate-600 dark:text-slate-300 max-w-[190px]">
                      {r.potentialRootCause}
                    </td>
                    <td className="px-3 py-3 text-slate-600 dark:text-slate-300 max-w-[200px]">
                      {r.recommendedInvestigation}
                    </td>
                    <td className="px-3 py-3 text-slate-700 dark:text-slate-200 max-w-[210px]">
                      {r.suggestedCorrectiveAction}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

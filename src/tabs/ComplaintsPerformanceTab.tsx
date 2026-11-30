import React, { useMemo, useState } from 'react';
import { ChartConfiguration, ChartType } from 'chart.js';
import { ArrowUpDown, Download, Eye, Search } from 'lucide-react';
import { CANOPIUS_CHART_PALETTE, CANOPIUS_CHART_PALETTE_DARK, ChartCard } from '../components/ChartCard';
import { KpiCard } from '../components/KpiCard';
import { buildBarChart, getReceivedMonths, groupCount } from '../engine/chartBuilders';
import { ComputedKpis } from '../engine/kpiEngine';
import { EnrichedComplaint } from '../types/complaints';
import { downloadCsvFile } from '../utils/csvExport';

interface ComplaintsPerformanceTabProps {
  filtered: EnrichedComplaint[];
  kpis: ComputedKpis;
  previousPeriodLabel: string | null;
  isDark: boolean;
  onInspectComplaint: (c: EnrichedComplaint) => void;
}

type SortKey =
  | 'complaint_id'
  | 'date_received'
  | 'product_name'
  | 'complaint_category'
  | 'region'
  | 'priority'
  | 'complaint_status'
  | 'assigned_team'
  | 'date_resolved'
  | 'elapsedDays'
  | 'targetPerformance'
  | 'escalated'
  | 'complaint_outcome';

export const ComplaintsPerformanceTab: React.FC<ComplaintsPerformanceTabProps> = ({
  filtered,
  kpis,
  previousPeriodLabel,
  isDark,
  onInspectComplaint,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('date_received');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const charts = useMemo(() => {
    const palette = isDark ? CANOPIUS_CHART_PALETTE_DARK : CANOPIUS_CHART_PALETTE;

    // 1. Resolution time distribution (resolved complaints only)
    const resolvedWithDays = filtered.filter((c) => c.isResolved && c.resolution_days !== null);
    const resBuckets = [
      { label: '0–5 days', count: 0 },
      { label: '6–15 days', count: 0 },
      { label: '16–30 days', count: 0 },
      { label: '31–56 days', count: 0 },
      { label: '>56 days', count: 0 },
    ];
    for (const c of resolvedWithDays) {
      const d = c.resolution_days as number;
      if (d <= 5) resBuckets[0].count++;
      else if (d <= 15) resBuckets[1].count++;
      else if (d <= 30) resBuckets[2].count++;
      else if (d <= 56) resBuckets[3].count++;
      else resBuckets[4].count++;
    }
    const resolutionDistribution =
      resolvedWithDays.length === 0 ? null : buildBarChart(resBuckets, 'Resolved Cases', isDark, false, 1);

    // 2. Complaints by severity
    const bySeverity = buildBarChart(groupCount(filtered, (c) => c.priority), 'Complaints', isDark, false, 2);

    // 3. Complaints by handling team
    const byTeam = buildBarChart(groupCount(filtered, (c) => c.assigned_team), 'Complaints', isDark, true, 0);

    // 4. Complaints by product
    const byProduct = buildBarChart(groupCount(filtered, (c) => c.product_name, 10), 'Complaints', isDark, true, 4);

    // 5. Complaints by complaint category
    const byCategory = buildBarChart(
      groupCount(filtered, (c) => c.complaint_category),
      'Complaints',
      isDark,
      true,
      5
    );

    // 6. Complaint ageing analysis (open complaints only)
    const openWithAge = filtered.filter((c) => c.isOpen && c.elapsedDays !== null);
    const ageBuckets = [
      { label: '0–7 days', count: 0 },
      { label: '8–15 days', count: 0 },
      { label: '16–30 days', count: 0 },
      { label: '31–56 days', count: 0 },
      { label: '>56 days', count: 0 },
    ];
    for (const c of openWithAge) {
      const d = c.elapsedDays as number;
      if (d <= 7) ageBuckets[0].count++;
      else if (d <= 15) ageBuckets[1].count++;
      else if (d <= 30) ageBuckets[2].count++;
      else if (d <= 56) ageBuckets[3].count++;
      else ageBuckets[4].count++;
    }
    const ageingAnalysis: ChartConfiguration<ChartType> | null =
      openWithAge.length === 0
        ? null
        : {
            type: 'bar',
            data: {
              labels: ageBuckets.map((b) => b.label),
              datasets: [
                {
                  label: 'Open Complaints',
                  data: ageBuckets.map((b) => b.count),
                  backgroundColor: ['#0D9488', '#FFC928', '#F58220', '#E50070', '#DC2626'],
                  borderRadius: 4,
                  maxBarThickness: 34,
                },
              ],
            },
            options: {
              plugins: { legend: { display: false } },
              scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
            },
          };

    // 7. Monthly resolution performance (avg resolution days by resolution month)
    const resMonthStats = new Map<string, { sum: number; count: number }>();
    for (const c of resolvedWithDays) {
      if (!c.date_resolved) continue;
      const ym = c.date_resolved.slice(0, 7);
      const cur = resMonthStats.get(ym) ?? { sum: 0, count: 0 };
      cur.sum += c.resolution_days as number;
      cur.count += 1;
      resMonthStats.set(ym, cur);
    }
    const resMonths = Array.from(resMonthStats.keys()).sort();
    const monthlyResolutionPerf: ChartConfiguration<ChartType> | null =
      resMonths.length === 0
        ? null
        : {
            type: 'line',
            data: {
              labels: resMonths,
              datasets: [
                {
                  label: 'Avg Resolution Days',
                  data: resMonths.map((m) => {
                    const s = resMonthStats.get(m)!;
                    return Math.round((s.sum / s.count) * 10) / 10;
                  }),
                  borderColor: palette[0],
                  backgroundColor: isDark ? 'rgba(229, 0, 112, 0.14)' : 'rgba(229, 0, 112, 0.08)',
                  fill: true,
                  tension: 0.25,
                },
              ],
            },
            options: {
              scales: { y: { beginAtZero: true } },
            },
          };

    // 8. Resolution target performance
    const targetPerfCounts = [
      { label: 'Within Target', count: filtered.filter((c) => c.targetPerformance === 'Within Target').length },
      { label: 'Breached Target', count: filtered.filter((c) => c.targetPerformance === 'Breached Target').length },
      {
        label: 'Open - Within Target',
        count: filtered.filter((c) => c.targetPerformance === 'Open - Within Target').length,
      },
      { label: 'Open - Overdue', count: filtered.filter((c) => c.targetPerformance === 'Open - Overdue').length },
    ].filter((i) => i.count > 0);
    const targetPerfDoughnut: ChartConfiguration<'doughnut'> | null =
      targetPerfCounts.length === 0
        ? null
        : {
            type: 'doughnut',
            data: {
              labels: targetPerfCounts.map((i) => i.label),
              datasets: [
                {
                  data: targetPerfCounts.map((i) => i.count),
                  backgroundColor: targetPerfCounts.map((i) =>
                    i.label === 'Within Target'
                      ? '#16A34A'
                      : i.label === 'Breached Target'
                        ? '#E50070'
                        : i.label === 'Open - Within Target'
                          ? '#2563EB'
                          : '#DC2626'
                  ),
                  borderWidth: 2,
                  borderColor: isDark ? '#111C33' : '#FFFFFF',
                },
              ],
            },
            options: { cutout: '60%' },
          };
    const targetPerformanceChart = targetPerfDoughnut as ChartConfiguration<ChartType> | null;

    // 9. Escalation trends by received month
    const recMonths = getReceivedMonths(filtered);
    const escTrendChart: ChartConfiguration<ChartType> | null =
      recMonths.length === 0
        ? null
        : {
            type: 'line',
            data: {
              labels: recMonths,
              datasets: [
                {
                  label: 'Escalation Rate (%)',
                  data: recMonths.map((m) => {
                    const monthRows = filtered.filter((c) => c.date_received?.startsWith(m));
                    if (monthRows.length === 0) return 0;
                    const esc = monthRows.filter((c) => c.escalated).length;
                    return Math.round((esc / monthRows.length) * 1000) / 10;
                  }),
                  borderColor: palette[2],
                  tension: 0.25,
                  pointRadius: 3,
                },
              ],
            },
            options: {
              scales: {
                y: {
                  beginAtZero: true,
                  ticks: {
                    callback: (v) => `${v}%`,
                  },
                },
              },
            },
          };

    return {
      resolutionDistribution,
      bySeverity,
      byTeam,
      byProduct,
      byCategory,
      ageingAnalysis,
      monthlyResolutionPerf,
      targetPerformanceChart,
      escTrendChart,
    };
  }, [filtered, isDark]);

  // Register Search & Sort
  const searchedAndSorted = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = q
      ? filtered.filter(
          (c) =>
            c.complaint_id.toLowerCase().includes(q) ||
            c.product_name.toLowerCase().includes(q) ||
            c.complaint_category.toLowerCase().includes(q) ||
            c.region.toLowerCase().includes(q) ||
            c.assigned_team.toLowerCase().includes(q) ||
            c.complaint_status.toLowerCase().includes(q) ||
            c.complaint_outcome.toLowerCase().includes(q)
        )
      : [...filtered];

    list.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av === bv) return 0;
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortAsc ? av - bv : bv - av;
      }
      if (typeof av === 'boolean' && typeof bv === 'boolean') {
        return sortAsc ? Number(av) - Number(bv) : Number(bv) - Number(av);
      }
      return sortAsc
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });

    return list;
  }, [filtered, searchTerm, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(searchedAndSorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = searchedAndSorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
    setPage(1);
  };

  const handleExportRegister = () => {
    const headers = [
      'Complaint ID',
      'Date Received',
      'Product',
      'Complaint Category',
      'Region',
      'Priority',
      'Status',
      'Assigned Team',
      'Resolution Date',
      'Resolution / Elapsed Days',
      'Target Days',
      'Target Performance',
      'Escalation',
      'Outcome',
    ];
    const rows = searchedAndSorted.map((c) => [
      c.complaint_id,
      c.date_received ?? '',
      c.product_name,
      c.complaint_category,
      c.region,
      c.priority,
      c.complaint_status,
      c.assigned_team,
      c.date_resolved ?? '',
      c.elapsedDays ?? '',
      c.resolution_target_days ?? '',
      c.targetPerformance,
      c.escalated ? 'Yes' : 'No',
      c.complaint_outcome,
    ]);
    downloadCsvFile('canopius_complaints_register_filtered.csv', headers, rows);
  };

  const renderSortHeader = (label: string, key: SortKey, alignRight = false) => (
    <th className={`px-3 py-2.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap ${alignRight ? 'text-right' : 'text-left'}`}>
      <button
        type="button"
        onClick={() => toggleSort(key)}
        className={`inline-flex items-center gap-1 hover:text-[#E50070] transition-colors ${alignRight ? 'flex-row-reverse' : ''}`}
      >
        <span>{label}</span>
        <ArrowUpDown className={`w-3 h-3 ${sortKey === key ? 'text-[#E50070]' : 'opacity-40'}`} />
      </button>
    </th>
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-[#101B35] dark:text-white text-balance">
          Complaints Performance & Register
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Handling efficiency, SLA adherence, ageing backlog, and case-level workflow inspection.
        </p>
      </div>

      {/* Five KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard
          label="Avg Acknowledgement Time"
          metric={kpis.avgAcknowledgementTime}
          higherIsBetter="negative"
          periodComparisonLabel={previousPeriodLabel}
        />
        <KpiCard
          label="Avg Resolution Time"
          metric={kpis.avgResolutionTime}
          higherIsBetter="negative"
          periodComparisonLabel={previousPeriodLabel}
        />
        <KpiCard
          label="Overdue Open Complaints"
          metric={kpis.overdueComplaints}
          higherIsBetter="negative"
          tone={kpis.overdueComplaints.numerator > 0 ? 'danger' : 'default'}
          periodComparisonLabel={previousPeriodLabel}
        />
        <KpiCard
          label="Reopened Complaints"
          metric={kpis.reopenedComplaints}
          higherIsBetter="negative"
          tone="warning"
          periodComparisonLabel={previousPeriodLabel}
        />
        <KpiCard
          label="Escalated Complaints"
          metric={kpis.escalatedComplaints}
          higherIsBetter="negative"
          tone="magenta"
          periodComparisonLabel={previousPeriodLabel}
        />
      </div>

      {/* Charts Grid (9 charts) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard
          title="Resolution Time Distribution"
          subtitle="Resolved complaint volume across turnaround buckets"
          config={charts.resolutionDistribution}
          isDark={isDark}
        />
        <ChartCard
          title="Complaint Ageing Analysis (Open Cases)"
          subtitle="Elapsed days since receipt for unresolved cases"
          config={charts.ageingAnalysis}
          isDark={isDark}
          emptyMessage="No open complaints match the active filters."
        />
        <ChartCard
          title="Resolution Target Performance"
          subtitle="Resolved adherence & open target status"
          config={charts.targetPerformanceChart}
          isDark={isDark}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard
          title="Monthly Resolution Performance"
          subtitle="Mean days to resolve by resolution month"
          config={charts.monthlyResolutionPerf}
          isDark={isDark}
        />
        <ChartCard
          title="Escalation Trends"
          subtitle="Share of monthly intake escalated"
          config={charts.escTrendChart}
          isDark={isDark}
        />
        <ChartCard
          title="Complaints by Severity"
          subtitle="Volume split by assigned priority"
          config={charts.bySeverity}
          isDark={isDark}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard
          title="Complaints by Handling Team"
          subtitle="Workload distribution across operational units"
          config={charts.byTeam}
          isDark={isDark}
        />
        <ChartCard
          title="Complaints by Product"
          subtitle="Top 10 products by filtered complaint volume"
          config={charts.byProduct}
          isDark={isDark}
        />
        <ChartCard
          title="Complaints by Complaint Category"
          subtitle="Category breakdown within active filter scope"
          config={charts.byCategory}
          isDark={isDark}
        />
      </div>

      {/* Searchable, Sortable Complaints Register */}
      <section className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#101B35] dark:text-white">
              Complaints Register ({searchedAndSorted.length} matching records)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select any complaint row to inspect linked product metadata, feedback, and workflow event history.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                placeholder="Search ID, product, team, region..."
                aria-label="Search Complaints Register"
                className="pl-8 pr-3 py-1.5 w-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A] text-xs text-[#101B35] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#E50070]/40"
              />
            </div>

            <button
              type="button"
              onClick={handleExportRegister}
              disabled={searchedAndSorted.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-[#101B35] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800">
              <tr>
                {renderSortHeader('Complaint ID', 'complaint_id')}
                {renderSortHeader('Date Received', 'date_received')}
                {renderSortHeader('Product', 'product_name')}
                {renderSortHeader('Category', 'complaint_category')}
                {renderSortHeader('Region', 'region')}
                {renderSortHeader('Priority', 'priority')}
                {renderSortHeader('Status', 'complaint_status')}
                {renderSortHeader('Assigned Team', 'assigned_team')}
                {renderSortHeader('Resolved Date', 'date_resolved')}
                {renderSortHeader('Time (d)', 'elapsedDays', true)}
                {renderSortHeader('Target Perf.', 'targetPerformance')}
                {renderSortHeader('Escalation', 'escalated')}
                {renderSortHeader('Outcome', 'complaint_outcome')}
                <th className="px-3 py-2.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 text-right">
                  Inspect
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={14} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                    No complaint records match your current filters or search query.
                  </td>
                </tr>
              ) : (
                pagedRows.map((c) => (
                  <tr
                    key={c.complaint_id}
                    onClick={() => onInspectComplaint(c)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <td className="px-3 py-2.5 font-mono font-semibold text-[#E50070] whitespace-nowrap">
                      {c.complaint_id}
                    </td>
                    <td className="px-3 py-2.5 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {c.date_received ?? '—'}
                    </td>
                    <td className="px-3 py-2.5 text-[#101B35] dark:text-slate-100 max-w-[170px] truncate">
                      {c.product_name}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300 max-w-[170px] truncate">
                      {c.complaint_category}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {c.region}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap font-medium">
                      <span
                        className={
                          c.priority === 'Critical'
                            ? 'text-[#DC2626] dark:text-[#F87171]'
                            : c.priority === 'High'
                              ? 'text-[#D97706] dark:text-[#F58220]'
                              : 'text-slate-700 dark:text-slate-300'
                        }
                      >
                        {c.priority}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-700 dark:text-slate-200">
                      {c.complaint_status}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300 max-w-[150px] truncate">
                      {c.assigned_team}
                    </td>
                    <td className="px-3 py-2.5 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {c.date_resolved ?? '—'}
                    </td>
                    <td className="px-3 py-2.5 font-mono tabular-nums text-right text-[#101B35] dark:text-slate-100 whitespace-nowrap">
                      {c.elapsedDays !== null ? `${c.elapsedDays}d` : '—'}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span
                        className={
                          c.targetPerformance === 'Within Target'
                            ? 'text-[#16A34A] dark:text-[#4ADE80] font-medium'
                            : c.targetPerformance === 'Open - Overdue' || c.targetPerformance === 'Breached Target'
                              ? 'text-[#DC2626] dark:text-[#F87171] font-medium'
                              : 'text-slate-600 dark:text-slate-400'
                        }
                      >
                        {c.targetPerformance}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {c.escalated ? 'Escalated' : 'Standard'}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-700 dark:text-slate-200">
                      {c.complaint_outcome}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onInspectComplaint(c);
                        }}
                        aria-label={`Inspect ${c.complaint_id}`}
                        className="inline-flex items-center gap-1 text-[#E50070] hover:underline font-medium"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="tabular-nums">
            Showing {searchedAndSorted.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–
            {Math.min(safePage * pageSize, searchedAndSorted.length)} of {searchedAndSorted.length} complaints
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="px-3 py-1 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Previous
            </button>
            <span className="tabular-nums font-medium text-[#101B35] dark:text-slate-200">
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="px-3 py-1 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

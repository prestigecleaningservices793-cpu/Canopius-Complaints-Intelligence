import React, { useMemo } from 'react';
import { ChartConfiguration, ChartType } from 'chart.js';
import { CANOPIUS_CHART_PALETTE, CANOPIUS_CHART_PALETTE_DARK, ChartCard } from '../components/ChartCard';
import { KpiCard } from '../components/KpiCard';
import { buildBarChart, buildDoughnutChart, getSortedMonths, groupCount } from '../engine/chartBuilders';
import { ComputedKpis } from '../engine/kpiEngine';
import { EnrichedComplaint } from '../types/complaints';

interface ExecutiveOverviewTabProps {
  filtered: EnrichedComplaint[];
  kpis: ComputedKpis;
  previousPeriodLabel: string | null;
  isDark: boolean;
}

export const ExecutiveOverviewTab: React.FC<ExecutiveOverviewTabProps> = ({
  filtered,
  kpis,
  previousPeriodLabel,
  isDark,
}) => {
  const charts = useMemo(() => {
    const palette = isDark ? CANOPIUS_CHART_PALETTE_DARK : CANOPIUS_CHART_PALETTE;
    const months = getSortedMonths(filtered);

    // 1. Monthly complaints received vs resolved
    const receivedByMonth = new Map<string, number>();
    const resolvedByMonth = new Map<string, number>();
    for (const c of filtered) {
      if (c.date_received) {
        const ym = c.date_received.slice(0, 7);
        receivedByMonth.set(ym, (receivedByMonth.get(ym) ?? 0) + 1);
      }
      if (c.isResolved && c.date_resolved) {
        const ym = c.date_resolved.slice(0, 7);
        resolvedByMonth.set(ym, (resolvedByMonth.get(ym) ?? 0) + 1);
      }
    }

    const monthlyRecVsRes: ChartConfiguration<ChartType> | null =
      months.length === 0
        ? null
        : {
            type: 'bar',
            data: {
              labels: months,
              datasets: [
                {
                  label: 'Complaints Received',
                  data: months.map((m) => receivedByMonth.get(m) ?? 0),
                  backgroundColor: palette[1],
                  borderRadius: 4,
                },
                {
                  label: 'Complaints Resolved',
                  data: months.map((m) => resolvedByMonth.get(m) ?? 0),
                  backgroundColor: palette[0],
                  borderRadius: 4,
                },
              ],
            },
            options: {
              scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
            },
          };

    // 2. Complaints by product category
    const byProductCategory = buildBarChart(
      groupCount(filtered, (c) => c.product_category),
      'Complaints',
      isDark,
      true,
      0
    );

    // 3. Complaints by complaint reason
    const byReason = buildBarChart(
      groupCount(filtered, (c) => c.complaint_category),
      'Complaints',
      isDark,
      true,
      1
    );

    // 4. Complaints by region
    const byRegion = buildBarChart(
      groupCount(filtered, (c) => c.region),
      'Complaints',
      isDark,
      false,
      2
    );

    // 5. Complaints by outcome
    const byOutcome = buildDoughnutChart(groupCount(filtered, (c) => c.complaint_outcome), isDark);

    // 6. Open vs Closed complaints
    const openClosedCounts = [
      { label: 'Resolved / Closed', count: filtered.filter((c) => c.isResolved).length },
      { label: 'Open / In Progress', count: filtered.filter((c) => c.isOpen).length },
    ].filter((i) => i.count > 0);
    const openVsClosed = buildDoughnutChart(openClosedCounts, isDark);

    // 7. Complaints by priority
    const priorityOrder = ['Critical', 'High', 'Medium', 'Low'];
    const prioMap = new Map<string, number>();
    for (const c of filtered) {
      prioMap.set(c.priority, (prioMap.get(c.priority) ?? 0) + 1);
    }
    const prioItems = priorityOrder
      .filter((p) => (prioMap.get(p) ?? 0) > 0)
      .map((p) => ({ label: p, count: prioMap.get(p) ?? 0 }));
    for (const [k, v] of prioMap.entries()) {
      if (!priorityOrder.includes(k)) prioItems.push({ label: k, count: v });
    }
    const byPriority: ChartConfiguration<ChartType> | null =
      prioItems.length === 0
        ? null
        : {
            type: 'bar',
            data: {
              labels: prioItems.map((i) => i.label),
              datasets: [
                {
                  label: 'Complaints',
                  data: prioItems.map((i) => i.count),
                  backgroundColor: prioItems.map((i) =>
                    i.label === 'Critical'
                      ? '#DC2626'
                      : i.label === 'High'
                        ? '#F58220'
                        : i.label === 'Medium'
                          ? '#FFC928'
                          : palette[1]
                  ),
                  borderRadius: 4,
                  maxBarThickness: 36,
                },
              ],
            },
            options: {
              plugins: { legend: { display: false } },
              scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
            },
          };

    // 8. Complaint trends over time (Monthly Intake + 3-period moving average)
    const recMonths = Array.from(receivedByMonth.keys()).sort();
    const recVals = recMonths.map((m) => receivedByMonth.get(m) ?? 0);
    const movingAvg = recVals.map((_, idx) => {
      const start = Math.max(0, idx - 2);
      const slice = recVals.slice(start, idx + 1);
      return Math.round((slice.reduce((a, b) => a + b, 0) / slice.length) * 10) / 10;
    });

    const trendOverTime: ChartConfiguration<ChartType> | null =
      recMonths.length === 0
        ? null
        : {
            type: 'line',
            data: {
              labels: recMonths,
              datasets: [
                {
                  label: 'Monthly Intake',
                  data: recVals,
                  borderColor: palette[0],
                  backgroundColor: isDark ? 'rgba(229, 0, 112, 0.14)' : 'rgba(229, 0, 112, 0.08)',
                  fill: true,
                  tension: 0.25,
                  pointRadius: 3,
                },
                {
                  label: '3-Month Rolling Mean',
                  data: movingAvg,
                  borderColor: palette[2],
                  borderDash: [5, 4],
                  fill: false,
                  tension: 0.25,
                  pointRadius: 2,
                },
              ],
            },
            options: {
              scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
            },
          };

    return {
      monthlyRecVsRes,
      byProductCategory,
      byReason,
      byRegion,
      byOutcome,
      openVsClosed,
      byPriority,
      trendOverTime,
    };
  }, [filtered, isDark]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-[#101B35] dark:text-white text-balance">
            Executive Overview
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Consolidated complaints volume, SLA compliance, and customer satisfaction indicators.
          </p>
        </div>
        {previousPeriodLabel && (
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Comparison basis: {previousPeriodLabel}
          </div>
        )}
      </div>

      {/* Six KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <KpiCard
          label="Total Complaints Received"
          metric={kpis.totalComplaints}
          higherIsBetter="negative"
          tone="default"
          periodComparisonLabel={previousPeriodLabel}
        />
        <KpiCard
          label="Complaints Resolved"
          metric={kpis.resolvedComplaints}
          higherIsBetter="positive"
          tone="success"
          periodComparisonLabel={previousPeriodLabel}
        />
        <KpiCard
          label="Open Complaints"
          metric={kpis.openComplaints}
          higherIsBetter="negative"
          tone="warning"
          periodComparisonLabel={previousPeriodLabel}
        />
        <KpiCard
          label="Resolution Target Compliance"
          metric={kpis.resolutionCompliance}
          higherIsBetter="positive"
          tone="magenta"
          periodComparisonLabel={previousPeriodLabel}
        />
        <KpiCard
          label="Average Resolution Time"
          metric={kpis.avgResolutionTime}
          higherIsBetter="negative"
          tone="default"
          periodComparisonLabel={previousPeriodLabel}
        />
        <KpiCard
          label="Average Customer Satisfaction"
          metric={kpis.avgSatisfaction}
          higherIsBetter="positive"
          tone="default"
          periodComparisonLabel={previousPeriodLabel}
        />
      </div>

      {/* Primary Time Series Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Monthly Complaints Received vs Resolved"
          subtitle="Intake count by receipt month compared against closures by resolution month"
          config={charts.monthlyRecVsRes}
          isDark={isDark}
          heightClass="h-72"
        />
        <ChartCard
          title="Complaint Trends Over Time"
          subtitle="Monthly complaint intake with 3-month rolling average trajectory"
          config={charts.trendOverTime}
          isDark={isDark}
          heightClass="h-72"
        />
      </div>

      {/* Category & Product Breakdown Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Complaints by Product Category"
          subtitle="Distinct valid complaints grouped by insurance product category"
          config={charts.byProductCategory}
          isDark={isDark}
          heightClass="h-72"
        />
        <ChartCard
          title="Complaints by Complaint Reason"
          subtitle="Primary complaint categories ranked by volume"
          config={charts.byReason}
          isDark={isDark}
          heightClass="h-72"
        />
      </div>

      {/* Regional, Outcome, Open/Closed & Priority Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        <ChartCard
          title="Complaints by Region"
          subtitle="Geographic distribution across underwriting regions"
          config={charts.byRegion}
          isDark={isDark}
          heightClass="h-64"
        />
        <ChartCard
          title="Complaints by Outcome"
          subtitle="Final resolution outcome breakdown"
          config={charts.byOutcome}
          isDark={isDark}
          heightClass="h-64"
        />
        <ChartCard
          title="Open vs Closed Complaints"
          subtitle="Current active backlog vs resolved cases"
          config={charts.openVsClosed}
          isDark={isDark}
          heightClass="h-64"
        />
        <ChartCard
          title="Complaints by Priority"
          subtitle="Case distribution by assigned severity tier"
          config={charts.byPriority}
          isDark={isDark}
          heightClass="h-64"
        />
      </div>
    </div>
  );
};

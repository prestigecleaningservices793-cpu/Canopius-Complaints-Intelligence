import React, { useMemo } from 'react';
import { ChartConfiguration, ChartType } from 'chart.js';
import { AlertTriangle, Download, Info } from 'lucide-react';
import { CANOPIUS_CHART_PALETTE, CANOPIUS_CHART_PALETTE_DARK, ChartCard } from '../components/ChartCard';
import { buildBarChart, getReceivedMonths, groupCount } from '../engine/chartBuilders';
import { EnrichedComplaint, FairValueWatchlistItem, InsuranceProductRecord } from '../types/complaints';
import { downloadCsvFile } from '../utils/csvExport';

interface FairValueTabProps {
  filtered: EnrichedComplaint[];
  products: InsuranceProductRecord[];
  watchlist: FairValueWatchlistItem[];
  productsLoaded: boolean;
  isDark: boolean;
}

export const FairValueTab: React.FC<FairValueTabProps> = ({
  filtered,
  products,
  watchlist,
  productsLoaded,
  isDark,
}) => {
  const charts = useMemo(() => {
    const palette = isDark ? CANOPIUS_CHART_PALETTE_DARK : CANOPIUS_CHART_PALETTE;

    // 1. Complaints by insurance product
    const byProduct = buildBarChart(
      groupCount(filtered, (c) => c.product_name, 10),
      'Complaints',
      isDark,
      true,
      0
    );

    // 2. Complaints by product category
    const byProdCategory = buildBarChart(
      groupCount(filtered, (c) => c.product_category, 10),
      'Complaints',
      isDark,
      true,
      1
    );

    // 3. Complaint frequency by customer segment (from joined products)
    const bySegment = buildBarChart(
      groupCount(filtered, (c) => c.product?.customer_segment ?? 'Unmatched / Unknown Segment', 10),
      'Complaints',
      isDark,
      false,
      2
    );

    // 4. Product-related complaint trends (Top 4 products monthly)
    const top4Prods = groupCount(filtered, (c) => c.product_name, 4).map((x) => x.label);
    const months = getReceivedMonths(filtered);
    const productTrends: ChartConfiguration<ChartType> | null =
      months.length === 0 || top4Prods.length === 0
        ? null
        : {
            type: 'line',
            data: {
              labels: months,
              datasets: top4Prods.map((prodName, idx) => ({
                label: prodName,
                data: months.map(
                  (m) =>
                    filtered.filter((c) => c.product_name === prodName && c.date_received?.startsWith(m))
                      .length
                ),
                borderColor: palette[idx % palette.length],
                tension: 0.25,
                pointRadius: 2.5,
                fill: false,
              })),
            },
            options: {
              scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
            },
          };

    // 5. Complaint outcomes by product (stacked bar for resolved cases)
    const prodNames = groupCount(filtered, (c) => c.product_name, 8).map((x) => x.label);
    const outcomes = ['Upheld', 'Partially Upheld', 'Not Upheld', 'Withdrawn'];
    const outcomeColors = ['#E50070', '#F58220', '#101B35', '#94A3B8'];
    const outcomesByProduct: ChartConfiguration<ChartType> | null =
      prodNames.length === 0
        ? null
        : {
            type: 'bar',
            data: {
              labels: prodNames,
              datasets: outcomes.map((out, idx) => ({
                label: out,
                data: prodNames.map(
                  (p) =>
                    filtered.filter(
                      (c) => c.product_name === p && c.isResolved && c.complaint_outcome === out
                    ).length
                ),
                backgroundColor: isDark && idx === 2 ? '#60A5FA' : outcomeColors[idx],
              })),
            },
            options: {
              scales: {
                x: { stacked: true },
                y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } },
              },
            },
          };

    // 6. Customer satisfaction by product
    const csatItems = watchlist
      .filter((w) => w.avgSatisfaction !== null)
      .sort((a, b) => (a.avgSatisfaction ?? 5) - (b.avgSatisfaction ?? 5));
    const csatByProduct: ChartConfiguration<ChartType> | null =
      csatItems.length === 0
        ? null
        : {
            type: 'bar',
            data: {
              labels: csatItems.map((i) => i.productName),
              datasets: [
                {
                  label: 'Mean CSAT (1–5)',
                  data: csatItems.map((i) => Number((i.avgSatisfaction as number).toFixed(2))),
                  backgroundColor: csatItems.map((i) =>
                    (i.avgSatisfaction ?? 5) < 3.2 ? '#E50070' : (i.avgSatisfaction ?? 5) < 3.7 ? '#F58220' : '#0D9488'
                  ),
                  borderRadius: 4,
                  maxBarThickness: 28,
                },
              ],
            },
            options: {
              indexAxis: 'y',
              plugins: { legend: { display: false } },
              scales: {
                x: { min: 0, max: 5 },
                y: { grid: { display: false } },
              },
            },
          };

    // 7. Repeated complaint themes (feedback themes + complaint subcategories)
    const themeCounts = new Map<string, number>();
    for (const c of filtered) {
      if (c.feedback?.feedback_theme) {
        themeCounts.set(c.feedback.feedback_theme, (themeCounts.get(c.feedback.feedback_theme) ?? 0) + 1);
      }
    }
    const themeItems = Array.from(themeCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
    const repeatedThemes = buildBarChart(themeItems, 'Survey Responses', isDark, true, 3);

    // 8. Complaint rate per 1,000 policies by product
    const rateItems = watchlist
      .filter((w) => w.complaintRatePer1000 !== null)
      .sort((a, b) => (b.complaintRatePer1000 ?? 0) - (a.complaintRatePer1000 ?? 0));
    const complaintRateChart: ChartConfiguration<ChartType> | null =
      rateItems.length === 0
        ? null
        : {
            type: 'bar',
            data: {
              labels: rateItems.map((i) => i.productName),
              datasets: [
                {
                  label: 'Complaints per 1,000 Policies',
                  data: rateItems.map((i) => i.complaintRatePer1000 as number),
                  backgroundColor: rateItems.map((i) =>
                    (i.complaintRatePer1000 ?? 0) >= 15 ? '#E50070' : palette[1]
                  ),
                  borderRadius: 4,
                  maxBarThickness: 28,
                },
              ],
            },
            options: {
              indexAxis: 'y',
              plugins: { legend: { display: false } },
              scales: {
                x: { beginAtZero: true },
                y: { grid: { display: false } },
              },
            },
          };

    return {
      byProduct,
      byProdCategory,
      bySegment,
      productTrends,
      outcomesByProduct,
      csatByProduct,
      repeatedThemes,
      complaintRateChart,
    };
  }, [filtered, watchlist, isDark]);

  const handleExportWatchlist = () => {
    const headers = [
      'Product ID',
      'Product Name',
      'Product Category',
      'Customer Segment',
      'Risk Tier',
      'Complaint Count',
      'Policy Count',
      'Complaint Rate per 1000 Policies',
      'Mean CSAT',
      'Main Complaint Category',
      'Supporting Evidence',
      'Recommended Investigation',
    ];
    const rows = watchlist.map((w) => [
      w.productId,
      w.productName,
      w.productCategory,
      w.customerSegment,
      w.riskTier,
      w.complaintCount,
      w.policyCount ?? '',
      w.complaintRatePer1000 ?? '',
      w.avgSatisfaction !== null ? w.avgSatisfaction.toFixed(2) : '',
      w.mainComplaintCategory,
      w.supportingEvidence,
      w.recommendedInvestigation,
    ]);
    downloadCsvFile('canopius_fair_value_watchlist.csv', headers, rows);
  };

  const highCount = watchlist.filter((w) => w.riskTier === 'High Priority Review').length;
  const elevatedCount = watchlist.filter((w) => w.riskTier === 'Elevated Watch').length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-[#101B35] dark:text-white text-balance">
          Fair Value Assessment Indicators
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Product-level complaint rates per 1,000 policies, outcome distributions, and customer satisfaction triggers.
        </p>
      </div>

      {/* Mandatory Methodological Scope Notice */}
      <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-4 flex items-start gap-3 text-xs text-amber-950 dark:text-amber-100">
        <Info className="w-4 h-4 text-[#F58220] shrink-0 mt-0.5" />
        <div className="space-y-1 leading-relaxed">
          <div className="font-semibold">
            Scope Clarification: Investigation Triggers Only — Not a Complete Fair Value Assessment
          </div>
          <p className="text-amber-900/90 dark:text-amber-200/90">
            Complaint indicators highlighted below act as early-warning investigation triggers, not proof that an insurance product provides poor value. A complete regulatory Fair Value Assessment requires combining complaints metrics with claims loss ratios, commission/distribution costs, cancellation rates, and target market testing.
          </p>
        </div>
      </div>

      {!productsLoaded && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C33] p-4 flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
          <AlertTriangle className="w-4 h-4 text-[#F58220] shrink-0" />
          <span>
            <strong>insurance_products.csv</strong> is not currently loaded ({products.length} product rows). Policy counts, customer segments, and complaint rates per 1,000 policies require the products dataset.
          </span>
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Complaint Rate per 1,000 Policies by Product"
          subtitle="Formula: (Product Complaints / Product Policy Count) × 1,000 · Magenta indicates ≥15.0 threshold"
          config={charts.complaintRateChart}
          isDark={isDark}
          heightClass="h-72"
          emptyMessage="Upload insurance_products.csv with valid policy_count values to compute complaint rates."
        />
        <ChartCard
          title="Customer Satisfaction (CSAT) by Product"
          subtitle="Mean 1–5 feedback score across linked survey responses"
          config={charts.csatByProduct}
          isDark={isDark}
          heightClass="h-72"
          emptyMessage="No customer_feedback.csv scores linked to filtered products."
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Complaints by Insurance Product"
          subtitle="Absolute complaint volume by product name"
          config={charts.byProduct}
          isDark={isDark}
          heightClass="h-72"
        />
        <ChartCard
          title="Product-Related Complaint Trends"
          subtitle="Monthly intake trajectory for top 4 products"
          config={charts.productTrends}
          isDark={isDark}
          heightClass="h-72"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Complaint Outcomes by Product"
          subtitle="Stacked outcome mix for resolved complaints per product"
          config={charts.outcomesByProduct}
          isDark={isDark}
          heightClass="h-72"
        />
        <ChartCard
          title="Complaint Frequency by Customer Segment"
          subtitle="Joined from insurance_products.csv customer_segment"
          config={charts.bySegment}
          isDark={isDark}
          heightClass="h-72"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Complaints by Product Category"
          subtitle="Volume aggregated at product category tier"
          config={charts.byProdCategory}
          isDark={isDark}
          heightClass="h-64"
        />
        <ChartCard
          title="Repeated Customer Feedback Themes"
          subtitle="Most frequent themes logged in customer_feedback.csv"
          config={charts.repeatedThemes}
          isDark={isDark}
          heightClass="h-64"
          emptyMessage="No customer feedback themes recorded in active scope."
        />
      </div>

      {/* Fair Value Investigation Watchlist Table */}
      <section className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#101B35] dark:text-white">
              Fair Value Investigation Watchlist
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {highCount} High Priority Review · {elevatedCount} Elevated Watch · Evaluated using complaint density (≥15/1k), CSAT (&lt;3.2), 90-day trend (+20%), adverse outcomes (≥55%), and communication share (≥25%).
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportWatchlist}
            disabled={watchlist.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-[#101B35] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export Watchlist CSV
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 dark:text-slate-300">Product Name</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 dark:text-slate-300">Watch Tier</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-600 dark:text-slate-300">Complaints</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-600 dark:text-slate-300">Policies</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-600 dark:text-slate-300">Rate / 1k</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 dark:text-slate-300">Main Category</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 dark:text-slate-300">Supporting Evidence & Triggers</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-600 dark:text-slate-300">Recommended Investigation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {watchlist.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                    No product complaint records match the active filter selection.
                  </td>
                </tr>
              ) : (
                watchlist.map((w) => (
                  <tr key={w.productId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 align-top">
                    <td className="px-3 py-3">
                      <div className="font-semibold text-[#101B35] dark:text-white">{w.productName}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {w.productId} · {w.customerSegment}
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap font-semibold">
                      <span
                        className={
                          w.riskTier === 'High Priority Review'
                            ? 'text-[#DC2626] dark:text-[#F87171]'
                            : w.riskTier === 'Elevated Watch'
                              ? 'text-[#D97706] dark:text-[#F58220]'
                              : 'text-[#16A34A] dark:text-[#4ADE80]'
                        }
                      >
                        {w.riskTier}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums font-semibold">
                      {w.complaintCount}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {w.policyCount !== null ? w.policyCount.toLocaleString() : 'N/A'}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums font-semibold text-[#E50070] dark:text-[#FF4D9E]">
                      {w.complaintRatePer1000 !== null ? w.complaintRatePer1000.toFixed(1) : 'N/A'}
                    </td>
                    <td className="px-3 py-3 text-slate-700 dark:text-slate-200 max-w-[160px]">
                      {w.mainComplaintCategory}
                    </td>
                    <td className="px-3 py-3 text-slate-600 dark:text-slate-300 max-w-[260px] space-y-1">
                      <div className="tabular-nums">{w.supportingEvidence}</div>
                      {w.triggerReasons.length > 0 && (
                        <div className="text-[11px] text-[#D97706] dark:text-[#F58220] font-medium">
                          Triggers: {w.triggerReasons.join('; ')}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-slate-600 dark:text-slate-300 max-w-[260px] leading-relaxed">
                      {w.recommendedInvestigation}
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

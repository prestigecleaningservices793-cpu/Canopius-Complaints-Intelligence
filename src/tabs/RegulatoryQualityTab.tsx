import React, { useMemo, useState } from 'react';
import { ChartConfiguration, ChartType } from 'chart.js';
import { ArrowRight, CheckCircle2, Download, FileText, Info, Search, Workflow } from 'lucide-react';
import { CANOPIUS_CHART_PALETTE, CANOPIUS_CHART_PALETTE_DARK, ChartCard } from '../components/ChartCard';
import { ComputedKpis } from '../engine/kpiEngine';
import { DataIssueSeverity, DataQualitySummary, EnrichedComplaint } from '../types/complaints';
import { downloadCsvFile, downloadTextFile } from '../utils/csvExport';

interface RegulatoryQualityTabProps {
  filtered: EnrichedComplaint[];
  kpis: ComputedKpis;
  periodLabel: string;
  qualitySummary: DataQualitySummary;
  isDark: boolean;
}

export const RegulatoryQualityTab: React.FC<RegulatoryQualityTabProps> = ({
  filtered,
  kpis,
  periodLabel,
  qualitySummary,
  isDark,
}) => {
  const [issueSearch, setIssueSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | DataIssueSeverity>('all');

  const outcomeRows = useMemo(() => {
    const resolved = filtered.filter((c) => c.isResolved);
    const outcomes = ['Upheld', 'Partially Upheld', 'Not Upheld', 'Withdrawn', 'Pending'];
    return outcomes
      .map((outcome) => {
        const subset = filtered.filter((c) => c.complaint_outcome === outcome);
        const compSum = subset.reduce((s, c) => s + (c.compensation_amount ?? 0), 0);
        return {
          outcome,
          count: subset.length,
          shareOfTotal: filtered.length > 0 ? (subset.length / filtered.length) * 100 : 0,
          shareOfResolved:
            resolved.length > 0 && outcome !== 'Pending'
              ? (subset.filter((c) => c.isResolved).length / resolved.length) * 100
              : null,
          compensationTotal: compSum,
        };
      })
      .filter((r) => r.count > 0);
  }, [filtered]);

  const categoryPackRows = useMemo(() => {
    const map = new Map<string, EnrichedComplaint[]>();
    for (const c of filtered) {
      const arr = map.get(c.complaint_category) ?? [];
      arr.push(c);
      map.set(c.complaint_category, arr);
    }
    return Array.from(map.entries())
      .map(([category, list]) => {
        const resolved = list.filter((c) => c.isResolved).length;
        const open = list.filter((c) => c.isOpen).length;
        const escalated = list.filter((c) => c.escalated).length;
        const upheld = list.filter(
          (c) => c.complaint_outcome === 'Upheld' || c.complaint_outcome === 'Partially Upheld'
        ).length;
        return {
          category,
          received: list.length,
          resolved,
          open,
          escalated,
          upheldOrPartial: upheld,
        };
      })
      .sort((a, b) => b.received - a.received);
  }, [filtered]);

  const productRelatedCount = useMemo(
    () =>
      filtered.filter(
        (c) =>
          c.complaint_category === 'Coverage & Wordings Dispute' ||
          c.complaint_category === 'Sales & Product Fair Value' ||
          c.complaint_category === 'Policy Administration & Renewals'
      ).length,
    [filtered]
  );

  const qualityCharts = useMemo(() => {
    const palette = isDark ? CANOPIUS_CHART_PALETTE_DARK : CANOPIUS_CHART_PALETTE;
    const fieldEntries = Object.entries(qualitySummary.issuesByField)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);

    const issuesByFieldChart: ChartConfiguration<ChartType> | null =
      fieldEntries.length === 0
        ? null
        : {
            type: 'bar',
            data: {
              labels: fieldEntries.map(([k]) => k),
              datasets: [
                {
                  label: 'Issues Detected',
                  data: fieldEntries.map(([, v]) => v),
                  backgroundColor: palette[0],
                  borderRadius: 4,
                  maxBarThickness: 28,
                },
              ],
            },
            options: {
              indexAxis: 'y',
              plugins: { legend: { display: false } },
              scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false } } },
            },
          };

    const typeEntries = Object.entries(qualitySummary.issuesByType)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);

    const issuesByTypeChart: ChartConfiguration<ChartType> | null =
      typeEntries.length === 0
        ? null
        : {
            type: 'bar',
            data: {
              labels: typeEntries.map(([k]) => k),
              datasets: [
                {
                  label: 'Issue Count',
                  data: typeEntries.map(([, v]) => v),
                  backgroundColor: palette[2],
                  borderRadius: 4,
                  maxBarThickness: 28,
                },
              ],
            },
            options: {
              indexAxis: 'y',
              plugins: { legend: { display: false } },
              scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false } } },
            },
          };

    return { issuesByFieldChart, issuesByTypeChart };
  }, [qualitySummary, isDark]);

  const filteredIssues = useMemo(() => {
    const q = issueSearch.trim().toLowerCase();
    return qualitySummary.issues.filter((issue) => {
      if (severityFilter !== 'all' && issue.severity !== severityFilter) return false;
      if (!q) return true;
      return (
        issue.recordId.toLowerCase().includes(q) ||
        issue.field.toLowerCase().includes(q) ||
        issue.issueType.toLowerCase().includes(q) ||
        issue.description.toLowerCase().includes(q) ||
        issue.dataset.toLowerCase().includes(q)
      );
    });
  }, [qualitySummary.issues, issueSearch, severityFilter]);

  const handleExportRegulatoryPackCsv = () => {
    const headers = [
      'Metric Group',
      'Indicator',
      'Value',
      'Numerator / Count',
      'Denominator / Basis',
    ];
    const rows: Array<Array<string | number>> = [
      ['Volume', 'Reporting Period', periodLabel, filtered.length, 'Active filter window'],
      ['Volume', 'Complaints Received', kpis.totalComplaints.formatted, kpis.totalComplaints.numerator, kpis.totalComplaints.basis],
      ['Volume', 'Complaints Resolved', kpis.resolvedComplaints.formatted, kpis.resolvedComplaints.numerator, kpis.resolvedComplaints.basis],
      ['Volume', 'Complaints Outstanding (Open)', kpis.openComplaints.formatted, kpis.openComplaints.numerator, kpis.openComplaints.basis],
      ['Timeliness', 'Resolution Target Compliance', kpis.resolutionCompliance.formatted, kpis.resolutionCompliance.numerator, kpis.resolutionCompliance.basis],
      ['Timeliness', 'Average Resolution Days', kpis.avgResolutionTime.formatted, kpis.avgResolutionTime.numerator, kpis.avgResolutionTime.basis],
      ['Timeliness', 'Open Overdue Complaints', kpis.overdueComplaints.formatted, kpis.overdueComplaints.numerator, kpis.overdueComplaints.basis],
      ['Governance', 'Escalated Complaints', kpis.escalatedComplaints.formatted, kpis.escalatedComplaints.numerator, kpis.escalatedComplaints.basis],
      ['Governance', 'Product-Related Complaints (Wordings/Admin/Fair Value)', productRelatedCount, productRelatedCount, `${filtered.length} total complaints`],
      ['Data Quality', 'Reporting Completeness %', `${qualitySummary.completenessPct.toFixed(1)}%`, qualitySummary.validComplaintRecords, `${qualitySummary.complaintsProcessed} raw complaint rows`],
      ...outcomeRows.map((o) => [
        'Outcomes',
        o.outcome,
        `${o.shareOfTotal.toFixed(1)}%`,
        o.count,
        `£${o.compensationTotal.toLocaleString()} redress`,
      ]),
    ];
    downloadCsvFile('canopius_illustrative_management_reporting_pack.csv', headers, rows);
  };

  const handleExportHtmlPack = () => {
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Canopius Complaints Intelligence — Executive Reporting Pack (Simulated)</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #101B35; margin: 36px; line-height: 1.5; }
  h1 { color: #101B35; border-bottom: 3px solid #E50070; padding-bottom: 8px; }
  .notice { background: #FFFBEB; border: 1px solid #F58220; padding: 12px 16px; border-radius: 8px; font-size: 13px; margin: 16px 0; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 20px 0; }
  .box { border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px; }
  .lbl { font-size: 12px; color: #64748B; }
  .val { font-size: 22px; font-weight: 700; color: #101B35; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
  th, td { border-bottom: 1px solid #E2E8F0; padding: 8px 10px; text-align: left; }
  th { background: #F8FAFC; }
</style>
</head>
<body>
  <h1>Canopius Complaints Intelligence — Executive Reporting Pack</h1>
  <p><strong>Reporting Period:</strong> ${periodLabel} · <strong>Generated:</strong> ${new Date().toISOString().slice(0, 10)}</p>
  <div class="notice">
    <strong>Simulated Learning Data & Illustrative Indicators Only:</strong> This management summary contains synthetic learning data and illustrative FCA-style metrics. It does not represent actual Canopius company figures or formal regulatory submissions.
  </div>
  <div class="grid">
    <div class="box"><div class="lbl">Complaints Received</div><div class="val">${kpis.totalComplaints.formatted}</div></div>
    <div class="box"><div class="lbl">Complaints Resolved</div><div class="val">${kpis.resolvedComplaints.formatted}</div></div>
    <div class="box"><div class="lbl">Open Outstanding</div><div class="val">${kpis.openComplaints.formatted}</div></div>
    <div class="box"><div class="lbl">Target Compliance</div><div class="val">${kpis.resolutionCompliance.formatted}</div></div>
  </div>
  <h2>Category Summary</h2>
  <table>
    <thead><tr><th>Category</th><th>Received</th><th>Resolved</th><th>Open</th><th>Escalated</th><th>Upheld / Partial</th></tr></thead>
    <tbody>
      ${categoryPackRows
        .map(
          (r) =>
            `<tr><td>${r.category}</td><td>${r.received}</td><td>${r.resolved}</td><td>${r.open}</td><td>${r.escalated}</td><td>${r.upheldOrPartial}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>
  <h2>Data Governance Summary</h2>
  <p>Processed ${qualitySummary.totalRecordsProcessed} total rows · Valid distinct complaints: ${qualitySummary.validComplaintRecords} · Completeness: ${qualitySummary.completenessPct.toFixed(1)}% · Logged issues: ${qualitySummary.issues.length}</p>
</body>
</html>`;
    downloadTextFile('canopius_executive_reporting_pack.html', html);
  };

  const handleExportIssuesCsv = () => {
    const headers = ['Dataset', 'Row', 'Record ID', 'Field', 'Issue Type', 'Severity', 'Description', 'Raw Value'];
    const rows = filteredIssues.map((i) => [
      i.dataset,
      i.rowIndex,
      i.recordId,
      i.field,
      i.issueType,
      i.severity,
      i.description,
      i.rawValue,
    ]);
    downloadCsvFile('canopius_data_quality_issue_register.csv', headers, rows);
  };

  const pipelineSteps = [
    {
      step: '01. CSV Import',
      detail: `${qualitySummary.totalRecordsProcessed.toLocaleString()} raw rows ingested`,
    },
    {
      step: '02. Data Validation',
      detail: `${qualitySummary.issues.length} schema & integrity checks logged`,
    },
    {
      step: '03. Data Cleansing',
      detail: `${qualitySummary.duplicateRecords} duplicates & ${qualitySummary.invalidComplaintRecords} invalid rows isolated`,
    },
    {
      step: '04. Data Transformation',
      detail: `Joined on complaint_id & product_id`,
    },
    {
      step: '05. KPI Calculation',
      detail: `${filtered.length} filtered distinct complaints evaluated`,
    },
    {
      step: '06. Dashboard Refresh',
      detail: `All 6 workspaces synchronized`,
    },
    {
      step: '07. Management Reporting',
      detail: `CSV & Executive HTML packs ready`,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#101B35] dark:text-white text-balance">
            Regulatory Reporting & Data Quality Governance
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Illustrative management reporting pack, schema validation metrics, and automated ETL pipeline overview.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportRegulatoryPackCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-[#101B35] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export Reporting Pack CSV
          </button>
          <button
            type="button"
            onClick={handleExportHtmlPack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E50070] text-white text-xs font-semibold hover:bg-[#c80062] transition-colors whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            Export Executive HTML Pack
          </button>
        </div>
      </div>

      {/* Illustrative Regulatory Disclaimer */}
      <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-4 flex items-start gap-3 text-xs text-amber-950 dark:text-amber-100">
        <Info className="w-4 h-4 text-[#F58220] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Illustrative Management & Regulatory Indicators Only:</strong> Figures below follow internal analytical definitions for reporting period <strong>{periodLabel}</strong>. FCA-style complaint indicators are illustrative only and do not satisfy official regulatory reporting requirements without verified statutory definitions, DISP eligibility tagging, and formal governance sign-off.
        </p>
      </div>

      {/* Section A: Reporting Workspace */}
      <section className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-sm font-semibold text-[#101B35] dark:text-white">
              Management Reporting Pack Summary
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Active period: {periodLabel}
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            Reporting Completeness: <strong className="text-[#16A34A] dark:text-[#4ADE80]">{qualitySummary.completenessPct.toFixed(1)}%</strong>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0F172A]">
            <div className="text-slate-500 dark:text-slate-400">Received</div>
            <div className="text-lg font-bold tabular-nums mt-0.5">{kpis.totalComplaints.formatted}</div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0F172A]">
            <div className="text-slate-500 dark:text-slate-400">Resolved</div>
            <div className="text-lg font-bold tabular-nums mt-0.5 text-[#16A34A] dark:text-[#4ADE80]">
              {kpis.resolvedComplaints.formatted}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0F172A]">
            <div className="text-slate-500 dark:text-slate-400">Outstanding</div>
            <div className="text-lg font-bold tabular-nums mt-0.5 text-[#D97706] dark:text-[#F58220]">
              {kpis.openComplaints.formatted}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0F172A]">
            <div className="text-slate-500 dark:text-slate-400">Target SLA %</div>
            <div className="text-lg font-bold tabular-nums mt-0.5 text-[#E50070]">
              {kpis.resolutionCompliance.formatted}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0F172A]">
            <div className="text-slate-500 dark:text-slate-400">Mean Res.</div>
            <div className="text-lg font-bold tabular-nums mt-0.5">{kpis.avgResolutionTime.formatted}</div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0F172A]">
            <div className="text-slate-500 dark:text-slate-400">Product-Related</div>
            <div className="text-lg font-bold tabular-nums mt-0.5">{productRelatedCount}</div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0F172A]">
            <div className="text-slate-500 dark:text-slate-400">Escalations</div>
            <div className="text-lg font-bold tabular-nums mt-0.5">{kpis.escalatedComplaints.numerator}</div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0F172A]">
            <div className="text-slate-500 dark:text-slate-400">Overdue Open</div>
            <div className="text-lg font-bold tabular-nums mt-0.5 text-[#DC2626] dark:text-[#F87171]">
              {kpis.overdueComplaints.numerator}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
          <div>
            <h4 className="text-xs font-semibold text-[#101B35] dark:text-white mb-2">
              Outcomes & Redress Summary
            </h4>
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-50 dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600 dark:text-slate-300">Outcome</th>
                    <th className="px-3 py-2 text-right font-semibold text-slate-600 dark:text-slate-300">Count</th>
                    <th className="px-3 py-2 text-right font-semibold text-slate-600 dark:text-slate-300">% Total</th>
                    <th className="px-3 py-2 text-right font-semibold text-slate-600 dark:text-slate-300">Redress (£)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {outcomeRows.map((o) => (
                    <tr key={o.outcome}>
                      <td className="px-3 py-2 font-medium">{o.outcome}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{o.count}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{o.shareOfTotal.toFixed(1)}%</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        £{o.compensationTotal.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-[#101B35] dark:text-white mb-2">
              Category Breakdown for Management Pack
            </h4>
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-50 dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600 dark:text-slate-300">Category</th>
                    <th className="px-3 py-2 text-right font-semibold text-slate-600 dark:text-slate-300">Rec.</th>
                    <th className="px-3 py-2 text-right font-semibold text-slate-600 dark:text-slate-300">Res.</th>
                    <th className="px-3 py-2 text-right font-semibold text-slate-600 dark:text-slate-300">Open</th>
                    <th className="px-3 py-2 text-right font-semibold text-slate-600 dark:text-slate-300">Upheld/Part</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {categoryPackRows.map((r) => (
                    <tr key={r.category}>
                      <td className="px-3 py-2 font-medium truncate max-w-[180px]">{r.category}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{r.received}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{r.resolved}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{r.open}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{r.upheldOrPartial}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Section B: Data Quality Workspace */}
      <section className="space-y-4">
        <div>
          <h3 className="text-base font-bold text-[#101B35] dark:text-white">
            Data Quality Governance Workspace
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Automated detection of duplicate IDs, invalid dates, incomplete resolutions, missing fields, and unmatched relational keys.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          <div className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 p-3.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Rows Processed</div>
            <div className="text-xl font-bold tabular-nums mt-1">{qualitySummary.totalRecordsProcessed.toLocaleString()}</div>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 p-3.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Valid Complaints</div>
            <div className="text-xl font-bold tabular-nums mt-1 text-[#16A34A] dark:text-[#4ADE80]">
              {qualitySummary.validComplaintRecords}
            </div>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 p-3.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Invalid / Excluded</div>
            <div className="text-xl font-bold tabular-nums mt-1 text-[#DC2626] dark:text-[#F87171]">
              {qualitySummary.invalidComplaintRecords}
            </div>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 p-3.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Duplicate Records</div>
            <div className="text-xl font-bold tabular-nums mt-1 text-[#D97706] dark:text-[#F58220]">
              {qualitySummary.duplicateRecords}
            </div>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 p-3.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Missing Values</div>
            <div className="text-xl font-bold tabular-nums mt-1">{qualitySummary.missingValuesCount}</div>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 p-3.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Unmatched Products</div>
            <div className="text-xl font-bold tabular-nums mt-1">{qualitySummary.unmatchedProductIds}</div>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 p-3.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Data Completeness</div>
            <div className="text-xl font-bold tabular-nums mt-1 text-[#E50070]">
              {qualitySummary.completenessPct.toFixed(1)}%
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <ChartCard
            title="Data Quality Issues by Field"
            subtitle="Columns generating schema, format, or relational anomalies"
            config={qualityCharts.issuesByFieldChart}
            isDark={isDark}
            heightClass="h-64"
            emptyMessage="No field-level data quality issues detected."
          />
          <ChartCard
            title="Data Quality Issues by Anomaly Type"
            subtitle="Breakdown across duplicate, date, status, and join checks"
            config={qualityCharts.issuesByTypeChart}
            isDark={isDark}
            heightClass="h-64"
            emptyMessage="All datasets passed validation checks with zero issues."
          />
        </div>

        {/* Data Quality Issue Register */}
        <div className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-[#101B35] dark:text-white">
                Data Quality Issue Register ({filteredIssues.length} issues)
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Critical rows are isolated from KPI denominators to prevent silent metric corruption.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={issueSearch}
                  onChange={(e) => setIssueSearch(e.target.value)}
                  placeholder="Search ID, field, issue type..."
                  aria-label="Search Data Quality Issues"
                  className="pl-8 pr-3 py-1.5 w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A] text-xs text-[#101B35] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#E50070]/40"
                />
              </div>
              <select
                aria-label="Filter by Issue Severity"
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value as 'all' | DataIssueSeverity)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A] px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Severities</option>
                <option value="Critical">Critical</option>
                <option value="Warning">Warning</option>
                <option value="Info">Info</option>
              </select>
              <button
                type="button"
                onClick={handleExportIssuesCsv}
                disabled={filteredIssues.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export Issues CSV
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 sticky top-0">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-slate-600 dark:text-slate-300">Dataset</th>
                  <th className="px-3 py-2 text-right font-semibold text-slate-600 dark:text-slate-300">Row</th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-600 dark:text-slate-300">Record ID</th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-600 dark:text-slate-300">Field</th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-600 dark:text-slate-300">Issue Type</th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-600 dark:text-slate-300">Severity</th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-600 dark:text-slate-300">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredIssues.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                      No data quality issues match your search criteria.
                    </td>
                  </tr>
                ) : (
                  filteredIssues.slice(0, 100).map((issue) => (
                    <tr key={issue.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2 font-mono text-slate-600 dark:text-slate-300">{issue.dataset}.csv</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{issue.rowIndex}</td>
                      <td className="px-3 py-2 font-mono font-semibold text-[#101B35] dark:text-white">
                        {issue.recordId}
                      </td>
                      <td className="px-3 py-2 font-mono text-[#E50070]">{issue.field}</td>
                      <td className="px-3 py-2 font-medium">{issue.issueType}</td>
                      <td className="px-3 py-2 font-semibold">
                        <span
                          className={
                            issue.severity === 'Critical'
                              ? 'text-[#DC2626] dark:text-[#F87171]'
                              : issue.severity === 'Warning'
                                ? 'text-[#D97706] dark:text-[#F58220]'
                                : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {issue.severity}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{issue.description}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section C: Reporting Automation Pipeline */}
      <section className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Workflow className="w-4 h-4 text-[#E50070]" />
          <h3 className="text-sm font-semibold text-[#101B35] dark:text-white">
            Automated Reporting & ETL Process Pipeline
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
          {pipelineSteps.map((s, idx) => (
            <div
              key={s.step}
              className="relative rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F172A] p-3 flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-[#101B35] dark:text-white">{s.step}</span>
                {idx < pipelineSteps.length - 1 ? (
                  <ArrowRight className="w-3.5 h-3.5 text-[#E50070] hidden lg:block shrink-0" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                )}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400 tabular-nums leading-snug">
                {s.detail}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs">
          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
            <div className="font-semibold text-[#101B35] dark:text-white">Eliminate Manual VLOOKUP Joins</div>
            <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              Standardising relational joins on <code className="font-mono">complaint_id</code> and{' '}
              <code className="font-mono">product_id</code> via Power Query or Python scripts removes recurring spreadsheet copy-paste reconciliation errors.
            </p>
          </div>
          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
            <div className="font-semibold text-[#101B35] dark:text-white">Automated Schema & Date Gatekeeping</div>
            <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              Enforcing pre-ingestion checks for duplicate IDs, malformed calendar dates, and missing categories prevents silent KPI distortion before board packs are compiled.
            </p>
          </div>
          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
            <div className="font-semibold text-[#101B35] dark:text-white">One-Click Management Pack Outputs</div>
            <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              Parameterised reporting periods and automated CSV/HTML exports reduce monthly pack preparation from hours of manual formatting to repeatable verification.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

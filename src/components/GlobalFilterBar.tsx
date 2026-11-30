import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Filter, RotateCcw } from 'lucide-react';
import { EnrichedComplaint, GlobalFilters, ReportingPeriodPreset } from '../types/complaints';
import { createDefaultFilters } from '../engine/kpiEngine';

interface GlobalFilterBarProps {
  records: EnrichedComplaint[];
  appliedFilters: GlobalFilters;
  periodLabel: string;
  onApply: (next: GlobalFilters) => void;
  onReset: () => void;
}

function uniqueSorted(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b));
}

export const GlobalFilterBar: React.FC<GlobalFilterBarProps> = ({
  records,
  appliedFilters,
  periodLabel,
  onApply,
  onReset,
}) => {
  const [draft, setDraft] = useState<GlobalFilters>(appliedFilters);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    setDraft(appliedFilters);
  }, [appliedFilters]);

  const options = useMemo(() => {
    const productCategories = uniqueSorted(records.map((r) => r.product_category));
    const productNames = uniqueSorted(
      records
        .filter((r) => draft.productCategory === 'all' || r.product_category === draft.productCategory)
        .map((r) => r.product_name)
    );
    const complaintCategories = uniqueSorted(records.map((r) => r.complaint_category));
    const complaintSubcategories = uniqueSorted(
      records
        .filter((r) => draft.complaintCategory === 'all' || r.complaint_category === draft.complaintCategory)
        .map((r) => r.complaint_subcategory)
    );
    const regions = uniqueSorted(records.map((r) => r.region));
    const statuses = uniqueSorted(records.map((r) => r.complaint_status));
    const outcomes = uniqueSorted(records.map((r) => r.complaint_outcome));
    const priorities = uniqueSorted(records.map((r) => r.priority));
    const teams = uniqueSorted(records.map((r) => r.assigned_team));
    const rootCauses = uniqueSorted(records.map((r) => r.root_cause_category));

    return {
      productCategories,
      productNames,
      complaintCategories,
      complaintSubcategories,
      regions,
      statuses,
      outcomes,
      priorities,
      teams,
      rootCauses,
    };
  }, [records, draft.productCategory, draft.complaintCategory]);

  const activeIndicators = useMemo(() => {
    const list: string[] = [];
    if (appliedFilters.reportingPeriod !== 'all') list.push(`Period: ${periodLabel}`);
    if (appliedFilters.dateFrom || appliedFilters.dateTo) {
      list.push(`Dates: ${appliedFilters.dateFrom || 'Start'} – ${appliedFilters.dateTo || 'Latest'}`);
    }
    if (appliedFilters.productCategory !== 'all') list.push(`Product Category: ${appliedFilters.productCategory}`);
    if (appliedFilters.productName !== 'all') list.push(`Product: ${appliedFilters.productName}`);
    if (appliedFilters.complaintCategory !== 'all') list.push(`Category: ${appliedFilters.complaintCategory}`);
    if (appliedFilters.complaintSubcategory !== 'all')
      list.push(`Subcategory: ${appliedFilters.complaintSubcategory}`);
    if (appliedFilters.region !== 'all') list.push(`Region: ${appliedFilters.region}`);
    if (appliedFilters.complaintStatus !== 'all') list.push(`Status: ${appliedFilters.complaintStatus}`);
    if (appliedFilters.complaintOutcome !== 'all') list.push(`Outcome: ${appliedFilters.complaintOutcome}`);
    if (appliedFilters.priority !== 'all') list.push(`Priority: ${appliedFilters.priority}`);
    if (appliedFilters.assignedTeam !== 'all') list.push(`Team: ${appliedFilters.assignedTeam}`);
    if (appliedFilters.rootCauseCategory !== 'all') list.push(`Root Cause: ${appliedFilters.rootCauseCategory}`);
    if (appliedFilters.escalationStatus !== 'all') {
      list.push(
        `Escalation: ${appliedFilters.escalationStatus === 'escalated' ? 'Escalated Only' : 'Non-Escalated'}`
      );
    }
    return list;
  }, [appliedFilters, periodLabel]);

  const hasPendingChanges = JSON.stringify(draft) !== JSON.stringify(appliedFilters);

  const selectClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-2.5 py-2 text-xs text-[#101B35] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#E50070]/40';
  const labelClass = 'block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1 truncate';

  const handleReset = () => {
    const def = createDefaultFilters();
    setDraft(def);
    onReset();
  };

  return (
    <section
      aria-label="Global Dashboard Filters"
      className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 p-4 mb-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <Filter className="w-3.5 h-3.5 text-[#E50070] shrink-0" />
          <span className="font-semibold text-[#101B35] dark:text-white">Shared Filters</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">Reporting window: {periodLabel}</span>
          {activeIndicators.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#E50070] dark:text-[#FF4D9E] tabular-nums">
                {activeIndicators.length} active
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAdvanced((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            {showAdvanced ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                Fewer Filters
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                All 13 Filters
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Filters
          </button>

          <button
            type="button"
            onClick={() => onApply(draft)}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              hasPendingChanges
                ? 'bg-[#E50070] text-white hover:bg-[#c80062]'
                : 'bg-[#101B35] text-white hover:bg-[#1a2b52] dark:bg-[#E50070] dark:hover:bg-[#c80062]'
            }`}
          >
            Apply Filters
          </button>
        </div>
      </div>

      {/* Primary Row: Core 6 filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div>
          <label htmlFor="flt-period" className={labelClass}>
            Reporting Period
          </label>
          <select
            id="flt-period"
            value={draft.reportingPeriod}
            onChange={(e) => {
              const nextPeriod = e.target.value as ReportingPeriodPreset;
              setDraft((d) => ({
                ...d,
                reportingPeriod: nextPeriod,
                dateFrom: nextPeriod === 'custom' ? d.dateFrom : '',
                dateTo: nextPeriod === 'custom' ? d.dateTo : '',
              }));
            }}
            className={selectClass}
          >
            <option value="all">All Available Periods</option>
            <option value="last_30">Last 30 Days</option>
            <option value="last_90">Last 90 Days</option>
            <option value="last_180">Last 6 Months</option>
            <option value="last_365">Last 12 Months</option>
            <option value="ytd">Year to Date</option>
            <option value="custom">Custom Date Range</option>
          </select>
        </div>

        <div>
          <label htmlFor="flt-prod-cat" className={labelClass}>
            Product Category
          </label>
          <select
            id="flt-prod-cat"
            value={draft.productCategory}
            onChange={(e) =>
              setDraft((d) => ({ ...d, productCategory: e.target.value, productName: 'all' }))
            }
            className={selectClass}
          >
            <option value="all">All Categories</option>
            {options.productCategories.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="flt-prod-name" className={labelClass}>
            Product Name
          </label>
          <select
            id="flt-prod-name"
            value={draft.productName}
            onChange={(e) => setDraft((d) => ({ ...d, productName: e.target.value }))}
            className={selectClass}
          >
            <option value="all">All Products</option>
            {options.productNames.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="flt-cmp-cat" className={labelClass}>
            Complaint Category
          </label>
          <select
            id="flt-cmp-cat"
            value={draft.complaintCategory}
            onChange={(e) =>
              setDraft((d) => ({
                ...d,
                complaintCategory: e.target.value,
                complaintSubcategory: 'all',
              }))
            }
            className={selectClass}
          >
            <option value="all">All Categories</option>
            {options.complaintCategories.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="flt-region" className={labelClass}>
            Region
          </label>
          <select
            id="flt-region"
            value={draft.region}
            onChange={(e) => setDraft((d) => ({ ...d, region: e.target.value }))}
            className={selectClass}
          >
            <option value="all">All Regions</option>
            {options.regions.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="flt-status" className={labelClass}>
            Complaint Status
          </label>
          <select
            id="flt-status"
            value={draft.complaintStatus}
            onChange={(e) => setDraft((d) => ({ ...d, complaintStatus: e.target.value }))}
            className={selectClass}
          >
            <option value="all">All Statuses</option>
            {options.statuses.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Expanded Row: Remaining 7 filters + Date Received Range */}
      {(showAdvanced || draft.reportingPeriod === 'custom') && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label htmlFor="flt-date-from" className={labelClass}>
              Date Received From
            </label>
            <input
              id="flt-date-from"
              type="date"
              value={draft.dateFrom}
              onChange={(e) =>
                setDraft((d) => ({ ...d, reportingPeriod: 'custom', dateFrom: e.target.value }))
              }
              className={`${selectClass} tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor="flt-date-to" className={labelClass}>
              Date Received To
            </label>
            <input
              id="flt-date-to"
              type="date"
              value={draft.dateTo}
              onChange={(e) =>
                setDraft((d) => ({ ...d, reportingPeriod: 'custom', dateTo: e.target.value }))
              }
              className={`${selectClass} tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor="flt-subcat" className={labelClass}>
              Complaint Subcategory
            </label>
            <select
              id="flt-subcat"
              value={draft.complaintSubcategory}
              onChange={(e) => setDraft((d) => ({ ...d, complaintSubcategory: e.target.value }))}
              className={selectClass}
            >
              <option value="all">All Subcategories</option>
              {options.complaintSubcategories.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="flt-outcome" className={labelClass}>
              Complaint Outcome
            </label>
            <select
              id="flt-outcome"
              value={draft.complaintOutcome}
              onChange={(e) => setDraft((d) => ({ ...d, complaintOutcome: e.target.value }))}
              className={selectClass}
            >
              <option value="all">All Outcomes</option>
              {options.outcomes.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="flt-priority" className={labelClass}>
              Priority
            </label>
            <select
              id="flt-priority"
              value={draft.priority}
              onChange={(e) => setDraft((d) => ({ ...d, priority: e.target.value }))}
              className={selectClass}
            >
              <option value="all">All Priorities</option>
              {options.priorities.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="flt-team" className={labelClass}>
              Assigned Team
            </label>
            <select
              id="flt-team"
              value={draft.assignedTeam}
              onChange={(e) => setDraft((d) => ({ ...d, assignedTeam: e.target.value }))}
              className={selectClass}
            >
              <option value="all">All Teams</option>
              {options.teams.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="flt-root" className={labelClass}>
              Root Cause & Escalation
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                id="flt-root"
                aria-label="Root Cause Category"
                value={draft.rootCauseCategory}
                onChange={(e) => setDraft((d) => ({ ...d, rootCauseCategory: e.target.value }))}
                className={selectClass}
              >
                <option value="all">All Causes</option>
                {options.rootCauses.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
              <select
                id="flt-esc"
                aria-label="Escalation Status"
                value={draft.escalationStatus}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    escalationStatus: e.target.value as GlobalFilters['escalationStatus'],
                  }))
                }
                className={selectClass}
              >
                <option value="all">All Esc.</option>
                <option value="escalated">Escalated</option>
                <option value="non_escalated">Non-Esc.</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Active Filter Summary Line (unboxed text with typographic separators per Zero-Pill rule) */}
      {activeIndicators.length > 0 && (
        <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-medium text-[#101B35] dark:text-white">Active scope:</span>
          {activeIndicators.map((ind, idx) => (
            <React.Fragment key={ind}>
              {idx > 0 && <span aria-hidden="true" className="text-slate-400">·</span>}
              <span>{ind}</span>
            </React.Fragment>
          ))}
        </div>
      )}
    </section>
  );
};

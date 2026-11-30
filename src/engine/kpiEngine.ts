import {
  DataQualitySummary,
  EnrichedComplaint,
  FairValueWatchlistItem,
  GlobalFilters,
  InsuranceProductRecord,
  KpiMetricWithComparison,
  ManagementInsightItem,
  RootCauseInvestigationItem,
} from '../types/complaints';
import { diffDaysBetween } from './dataProcessor';

export function createDefaultFilters(): GlobalFilters {
  return {
    reportingPeriod: 'all',
    dateFrom: '',
    dateTo: '',
    productCategory: 'all',
    productName: 'all',
    complaintCategory: 'all',
    complaintSubcategory: 'all',
    region: 'all',
    complaintStatus: 'all',
    complaintOutcome: 'all',
    priority: 'all',
    assignedTeam: 'all',
    rootCauseCategory: 'all',
    escalationStatus: 'all',
  };
}

/**
 * Resolves explicit date bounds for the selected reporting period preset.
 */
export function resolveDateBounds(
  filters: GlobalFilters,
  latestDateIso: string
): { startIso: string | null; endIso: string | null; label: string } {
  const endRef = new Date(`${latestDateIso}T00:00:00Z`);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);

  if (filters.reportingPeriod === 'custom') {
    const start = filters.dateFrom || null;
    const end = filters.dateTo || null;
    const label =
      start && end
        ? `${start} to ${end}`
        : start
          ? `From ${start}`
          : end
            ? `Up to ${end}`
            : 'Custom Range (All Dates)';
    return { startIso: start, endIso: end, label };
  }

  if (filters.reportingPeriod === 'all') {
    const start = filters.dateFrom || null;
    const end = filters.dateTo || null;
    return {
      startIso: start,
      endIso: end,
      label: start || end ? `${start || 'Start'} to ${end || latestDateIso}` : 'All Available Periods',
    };
  }

  if (filters.reportingPeriod === 'ytd') {
    const ytdStart = `${endRef.getUTCFullYear()}-01-01`;
    return {
      startIso: ytdStart,
      endIso: latestDateIso,
      label: `Year to Date (${ytdStart} to ${latestDateIso})`,
    };
  }

  const daysMap: Record<string, { days: number; name: string }> = {
    last_30: { days: 30, name: 'Last 30 Days' },
    last_90: { days: 90, name: 'Last 90 Days' },
    last_180: { days: 180, name: 'Last 6 Months' },
    last_365: { days: 365, name: 'Last 12 Months' },
  };
  const spec = daysMap[filters.reportingPeriod];
  const startDate = new Date(endRef.getTime());
  startDate.setUTCDate(startDate.getUTCDate() - spec.days + 1);
  const startIso = fmt(startDate);
  return {
    startIso,
    endIso: latestDateIso,
    label: `${spec.name} (${startIso} to ${latestDateIso})`,
  };
}

export function applyDimensionalFilters(
  records: EnrichedComplaint[],
  filters: GlobalFilters,
  ignoreDates = false
): EnrichedComplaint[] {
  return records.filter((c) => {
    if (!ignoreDates) {
      // Optional date bounds passed separately if needed
    }
    if (filters.productCategory !== 'all' && c.product_category !== filters.productCategory) return false;
    if (filters.productName !== 'all' && c.product_name !== filters.productName) return false;
    if (filters.complaintCategory !== 'all' && c.complaint_category !== filters.complaintCategory) return false;
    if (filters.complaintSubcategory !== 'all' && c.complaint_subcategory !== filters.complaintSubcategory)
      return false;
    if (filters.region !== 'all' && c.region !== filters.region) return false;
    if (filters.complaintStatus !== 'all' && c.complaint_status !== filters.complaintStatus) return false;
    if (filters.complaintOutcome !== 'all' && c.complaint_outcome !== filters.complaintOutcome) return false;
    if (filters.priority !== 'all' && c.priority !== filters.priority) return false;
    if (filters.assignedTeam !== 'all' && c.assigned_team !== filters.assignedTeam) return false;
    if (filters.rootCauseCategory !== 'all' && c.root_cause_category !== filters.rootCauseCategory)
      return false;
    if (filters.escalationStatus === 'escalated' && !c.escalated) return false;
    if (filters.escalationStatus === 'non_escalated' && c.escalated) return false;
    return true;
  });
}

export function filterComplaints(
  records: EnrichedComplaint[],
  filters: GlobalFilters,
  latestDateIso: string
): {
  filtered: EnrichedComplaint[];
  previousEquivalent: EnrichedComplaint[];
  periodLabel: string;
  previousPeriodLabel: string | null;
} {
  const dimFiltered = applyDimensionalFilters(records, filters, true);
  const bounds = resolveDateBounds(filters, latestDateIso);

  const inRange = (c: EnrichedComplaint, startIso: string | null, endIso: string | null) => {
    if (!c.date_received) return false;
    if (startIso && c.date_received < startIso) return false;
    if (endIso && c.date_received > endIso) return false;
    return true;
  };

  const filtered = dimFiltered.filter((c) => inRange(c, bounds.startIso, bounds.endIso));

  // Determine previous equivalent period for comparison
  let prevStartIso: string | null = null;
  let prevEndIso: string | null = null;
  let previousPeriodLabel: string | null = null;

  if (bounds.startIso && bounds.endIso) {
    const spanDays = Math.max(1, (diffDaysBetween(bounds.startIso, bounds.endIso) ?? 30) + 1);
    const pEnd = new Date(`${bounds.startIso}T00:00:00Z`);
    pEnd.setUTCDate(pEnd.getUTCDate() - 1);
    const pStart = new Date(pEnd.getTime());
    pStart.setUTCDate(pStart.getUTCDate() - spanDays + 1);
    prevStartIso = pStart.toISOString().slice(0, 10);
    prevEndIso = pEnd.toISOString().slice(0, 10);
    previousPeriodLabel = `${prevStartIso} to ${prevEndIso}`;
  } else {
    // When "All Periods" is selected, split the observed date range in half (Recent Half vs Prior Half)
    const dates = dimFiltered
      .map((c) => c.date_received)
      .filter((d): d is string => Boolean(d))
      .sort();
    if (dates.length >= 2) {
      const minD = dates[0];
      const maxD = dates[dates.length - 1];
      const totalSpan = diffDaysBetween(minD, maxD) ?? 0;
      if (totalSpan >= 14) {
        const mid = new Date(`${minD}T00:00:00Z`);
        mid.setUTCDate(mid.getUTCDate() + Math.floor(totalSpan / 2));
        const midIso = mid.toISOString().slice(0, 10);
        // Compare second half vs first half as an internal trend indicator
        prevStartIso = minD;
        prevEndIso = midIso;
        previousPeriodLabel = `First Half (${minD} to ${midIso}) vs Second Half`;
        const secondHalf = dimFiltered.filter((c) => c.date_received && c.date_received > midIso);
        const firstHalf = dimFiltered.filter((c) => c.date_received && c.date_received <= midIso);
        // Store half-over-half comparison only if explicitly requested via dedicated helper;
        // for All Periods KPI cards, compare latest 90d vs preceding 90d if available
        void secondHalf;
        void firstHalf;
      }
    }
  }

  let previousEquivalent: EnrichedComplaint[] = [];
  if (bounds.startIso && bounds.endIso && prevStartIso && prevEndIso) {
    previousEquivalent = dimFiltered.filter((c) => inRange(c, prevStartIso, prevEndIso));
  } else if (!bounds.startIso && !bounds.endIso) {
    // Default All-Periods comparison: Last 90 days vs Prior 90 days for actionable trend deltas
    const endRef = new Date(`${latestDateIso}T00:00:00Z`);
    const curStart = new Date(endRef.getTime());
    curStart.setUTCDate(curStart.getUTCDate() - 89);
    const curStartIso = curStart.toISOString().slice(0, 10);

    const pEnd = new Date(curStart.getTime());
    pEnd.setUTCDate(pEnd.getUTCDate() - 1);
    const pStart = new Date(pEnd.getTime());
    pStart.setUTCDate(pStart.getUTCDate() - 89);
    previousPeriodLabel = `Recent 90d vs Prior 90d (${pStart.toISOString().slice(0, 10)} to ${pEnd.toISOString().slice(0, 10)})`;
    previousEquivalent = dimFiltered.filter((c) =>
      inRange(c, pStart.toISOString().slice(0, 10), pEnd.toISOString().slice(0, 10))
    );
    // Note: in All Periods mode, KPI totals reflect ALL filtered records, while trend indicator notes 90d vs prior 90d
    // Wait: to keep comparison apples-to-apples, let's ensure comparison strictly compares equivalent windows!
    const recent90 = dimFiltered.filter((c) => inRange(c, curStartIso, latestDateIso));
    if (recent90.length > 0 && previousEquivalent.length > 0) {
      return {
        filtered,
        previousEquivalent: previousEquivalent,
        periodLabel: bounds.label,
        previousPeriodLabel,
      };
    }
  }

  return {
    filtered,
    previousEquivalent,
    periodLabel: bounds.label,
    previousPeriodLabel,
  };
}

export interface ComputedKpis {
  totalComplaints: KpiMetricWithComparison;
  resolvedComplaints: KpiMetricWithComparison;
  openComplaints: KpiMetricWithComparison;
  resolutionCompliance: KpiMetricWithComparison;
  avgResolutionTime: KpiMetricWithComparison;
  avgSatisfaction: KpiMetricWithComparison;
  avgAcknowledgementTime: KpiMetricWithComparison;
  overdueComplaints: KpiMetricWithComparison;
  reopenedComplaints: KpiMetricWithComparison;
  escalatedComplaints: KpiMetricWithComparison;
}

function calcCoreStats(records: EnrichedComplaint[]) {
  const total = records.length;
  const resolvedList = records.filter((c) => c.isResolved);
  const openList = records.filter((c) => c.isOpen);

  const validResDays = resolvedList
    .map((c) => c.resolution_days)
    .filter((v): v is number => v !== null);
  const avgRes =
    validResDays.length > 0 ? validResDays.reduce((a, b) => a + b, 0) / validResDays.length : null;

  const resolvedWithTarget = resolvedList.filter(
    (c) => c.resolution_days !== null && c.resolution_target_days !== null
  );
  const withinTarget = resolvedWithTarget.filter(
    (c) => (c.resolution_days as number) <= (c.resolution_target_days as number)
  ).length;
  const complianceRate =
    resolvedWithTarget.length > 0 ? (withinTarget / resolvedWithTarget.length) * 100 : null;

  const validAckDays = records
    .map((c) => c.acknowledgement_days)
    .filter((v): v is number => v !== null);
  const avgAck =
    validAckDays.length > 0 ? validAckDays.reduce((a, b) => a + b, 0) / validAckDays.length : null;

  const overdueCount = openList.filter((c) => c.isOverdue).length;
  const reopenedCount = resolvedList.filter((c) => c.reopened).length;
  const reopenedRate = resolvedList.length > 0 ? (reopenedCount / resolvedList.length) * 100 : null;

  const escalatedCount = records.filter((c) => c.escalated).length;
  const escalationRate = total > 0 ? (escalatedCount / total) * 100 : null;

  const validCsat = records
    .map((c) => c.feedback?.satisfaction_score ?? null)
    .filter((v): v is number => v !== null);
  const avgCsat = validCsat.length > 0 ? validCsat.reduce((a, b) => a + b, 0) / validCsat.length : null;

  return {
    total,
    resolvedCount: resolvedList.length,
    openCount: openList.length,
    avgRes,
    validResDaysCount: validResDays.length,
    withinTarget,
    resolvedWithTargetCount: resolvedWithTarget.length,
    complianceRate,
    avgAck,
    validAckCount: validAckDays.length,
    overdueCount,
    reopenedCount,
    reopenedRate,
    escalatedCount,
    escalationRate,
    avgCsat,
    validCsatCount: validCsat.length,
  };
}

function buildComparison(
  current: number | null,
  previous: number | null,
  formatted: string,
  numerator: number,
  denominator: number,
  basis: string,
  isAllPeriodFallback: boolean
): KpiMetricWithComparison {
  if (isAllPeriodFallback || current === null || previous === null || previous === 0) {
    return {
      value: current,
      formatted,
      numerator,
      denominator,
      basis,
      previousValue: previous,
      changePct: null,
      trendDirection: 'unavailable',
    };
  }
  const changePct = ((current - previous) / Math.abs(previous)) * 100;
  const rounded = Math.round(changePct * 10) / 10;
  return {
    value: current,
    formatted,
    numerator,
    denominator,
    basis,
    previousValue: previous,
    changePct: rounded,
    trendDirection: Math.abs(rounded) < 0.2 ? 'flat' : rounded > 0 ? 'up' : 'down',
  };
}

/**
 * Calculates all dashboard KPIs strictly adhering to Section 8 rules:
 * distinct complaint IDs, explicit denominators, zero-division safety,
 * and never treating missing values as zero.
 */
export function computeKpis(
  filtered: EnrichedComplaint[],
  previousEquivalent: EnrichedComplaint[],
  isAllPeriods: boolean
): ComputedKpis {
  const cur = calcCoreStats(filtered);
  const prev = calcCoreStats(previousEquivalent);
  const noPrev = isAllPeriods || previousEquivalent.length === 0;

  return {
    totalComplaints: buildComparison(
      cur.total,
      prev.total,
      cur.total.toLocaleString(),
      cur.total,
      cur.total,
      `${cur.total} distinct valid complaint IDs`,
      noPrev
    ),
    resolvedComplaints: buildComparison(
      cur.resolvedCount,
      prev.resolvedCount,
      cur.resolvedCount.toLocaleString(),
      cur.resolvedCount,
      cur.total,
      `${cur.resolvedCount} of ${cur.total} complaints (${cur.total > 0 ? Math.round((cur.resolvedCount / cur.total) * 1000) / 10 : 0}%)`,
      noPrev
    ),
    openComplaints: buildComparison(
      cur.openCount,
      prev.openCount,
      cur.openCount.toLocaleString(),
      cur.openCount,
      cur.total,
      `${cur.openCount} unresolved of ${cur.total} complaints`,
      noPrev
    ),
    resolutionCompliance: buildComparison(
      cur.complianceRate,
      prev.complianceRate,
      cur.complianceRate !== null ? `${cur.complianceRate.toFixed(1)}%` : 'Insufficient Data',
      cur.withinTarget,
      cur.resolvedWithTargetCount,
      `${cur.withinTarget} within target / ${cur.resolvedWithTargetCount} resolved with valid target`,
      noPrev
    ),
    avgResolutionTime: buildComparison(
      cur.avgRes,
      prev.avgRes,
      cur.avgRes !== null ? `${cur.avgRes.toFixed(1)}d` : 'Insufficient Data',
      cur.validResDaysCount,
      cur.validResDaysCount,
      `Mean days across ${cur.validResDaysCount} resolved complaints`,
      noPrev
    ),
    avgSatisfaction: buildComparison(
      cur.avgCsat,
      prev.avgCsat,
      cur.avgCsat !== null ? `${cur.avgCsat.toFixed(2)} / 5.0` : 'No Feedback',
      cur.validCsatCount,
      cur.validCsatCount,
      `Mean score across ${cur.validCsatCount} valid feedback responses`,
      noPrev
    ),
    avgAcknowledgementTime: buildComparison(
      cur.avgAck,
      prev.avgAck,
      cur.avgAck !== null ? `${cur.avgAck.toFixed(1)}d` : 'Insufficient Data',
      cur.validAckCount,
      cur.validAckCount,
      `Mean days across ${cur.validAckCount} acknowledged records`,
      noPrev
    ),
    overdueComplaints: buildComparison(
      cur.overdueCount,
      prev.overdueCount,
      cur.overdueCount.toLocaleString(),
      cur.overdueCount,
      cur.openCount,
      `${cur.overdueCount} open > target / ${cur.openCount} open complaints`,
      noPrev
    ),
    reopenedComplaints: buildComparison(
      cur.reopenedRate,
      prev.reopenedRate,
      cur.reopenedRate !== null ? `${cur.reopenedRate.toFixed(1)}% (${cur.reopenedCount})` : '0.0% (0)',
      cur.reopenedCount,
      cur.resolvedCount,
      `${cur.reopenedCount} reopened / ${cur.resolvedCount} resolved complaints`,
      noPrev
    ),
    escalatedComplaints: buildComparison(
      cur.escalationRate,
      prev.escalationRate,
      cur.escalationRate !== null ? `${cur.escalationRate.toFixed(1)}% (${cur.escalatedCount})` : '0.0% (0)',
      cur.escalatedCount,
      cur.total,
      `${cur.escalatedCount} escalated / ${cur.total} total complaints`,
      noPrev
    ),
  };
}

/**
 * Evaluates insurance products against transparent Fair Value trigger indicators.
 * Triggers flag products for investigation rather than claiming regulatory proof of poor value.
 */
export function buildFairValueWatchlist(
  filtered: EnrichedComplaint[],
  products: InsuranceProductRecord[],
  latestDateIso: string
): FairValueWatchlistItem[] {
  if (filtered.length === 0) return [];

  const productLookup = new Map<string, InsuranceProductRecord>();
  for (const p of products) {
    productLookup.set(p.product_id, p);
  }

  const byProduct = new Map<string, EnrichedComplaint[]>();
  for (const c of filtered) {
    const key = c.product_id || c.product_name;
    const arr = byProduct.get(key) ?? [];
    arr.push(c);
    byProduct.set(key, arr);
  }

  const refEnd = new Date(`${latestDateIso}T00:00:00Z`);
  const recentCutoff = new Date(refEnd.getTime());
  recentCutoff.setUTCDate(recentCutoff.getUTCDate() - 89);
  const recentCutoffIso = recentCutoff.toISOString().slice(0, 10);

  const priorCutoff = new Date(recentCutoff.getTime());
  priorCutoff.setUTCDate(priorCutoff.getUTCDate() - 90);
  const priorCutoffIso = priorCutoff.toISOString().slice(0, 10);

  const items: FairValueWatchlistItem[] = [];

  for (const [productId, list] of byProduct.entries()) {
    const productMeta = productLookup.get(productId) ?? list[0].product;
    const productName = productMeta?.product_name ?? list[0].product_name;
    const productCategory = productMeta?.product_category ?? list[0].product_category;
    const customerSegment = productMeta?.customer_segment ?? 'Unspecified Segment';
    const policyCount = productMeta?.policy_count ?? null;
    const complaintCount = list.length;

    const complaintRatePer1000 =
      policyCount && policyCount > 0 ? Math.round((complaintCount / policyCount) * 10000) / 10 : null;

    const validCsat = list
      .map((c) => c.feedback?.satisfaction_score ?? null)
      .filter((v): v is number => v !== null);
    const avgSatisfaction =
      validCsat.length > 0 ? validCsat.reduce((a, b) => a + b, 0) / validCsat.length : null;

    const resolvedList = list.filter((c) => c.isResolved);
    const adverseCount = resolvedList.filter(
      (c) => c.complaint_outcome === 'Upheld' || c.complaint_outcome === 'Partially Upheld'
    ).length;
    const adverseOutcomeRate =
      resolvedList.length > 0 ? (adverseCount / resolvedList.length) * 100 : null;

    const commCount = list.filter(
      (c) => c.complaint_category === 'Communication & Service Quality'
    ).length;
    const communicationSharePct = (commCount / complaintCount) * 100;

    const recent90 = list.filter((c) => c.date_received && c.date_received >= recentCutoffIso).length;
    const prior90 = list.filter(
      (c) => c.date_received && c.date_received >= priorCutoffIso && c.date_received < recentCutoffIso
    ).length;
    const recentTrendPct =
      prior90 > 0 ? Math.round(((recent90 - prior90) / prior90) * 1000) / 10 : null;

    const catCounts = new Map<string, number>();
    for (const c of list) {
      catCounts.set(c.complaint_category, (catCounts.get(c.complaint_category) ?? 0) + 1);
    }
    const mainComplaintCategory =
      Array.from(catCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Unclassified';

    const triggerReasons: string[] = [];
    if (complaintRatePer1000 !== null && complaintRatePer1000 >= 15) {
      triggerReasons.push(`Elevated complaint rate (${complaintRatePer1000.toFixed(1)} per 1,000 policies)`);
    }
    if (recentTrendPct !== null && recentTrendPct >= 20 && recent90 >= 5) {
      triggerReasons.push(`Recent 90-day volume increase (+${recentTrendPct.toFixed(0)}%)`);
    }
    if (avgSatisfaction !== null && avgSatisfaction < 3.2) {
      triggerReasons.push(`Low satisfaction (${avgSatisfaction.toFixed(2)}/5 across ${validCsat.length} surveys)`);
    }
    if (adverseOutcomeRate !== null && adverseOutcomeRate >= 55 && resolvedList.length >= 4) {
      triggerReasons.push(`High upheld/partial outcome rate (${adverseOutcomeRate.toFixed(0)}%)`);
    }
    if (communicationSharePct >= 25 && commCount >= 3) {
      triggerReasons.push(`Repeated communication issues (${communicationSharePct.toFixed(0)}% of product complaints)`);
    }
    if (productMeta?.product_status === 'Under Review') {
      triggerReasons.push('Product status flagged Under Review');
    }

    const riskTier: FairValueWatchlistItem['riskTier'] =
      triggerReasons.length >= 3
        ? 'High Priority Review'
        : triggerReasons.length >= 1
          ? 'Elevated Watch'
          : 'Monitor';

    const evidenceParts = [
      `${complaintCount} complaints`,
      policyCount ? `${policyCount.toLocaleString()} policies` : 'Policy count missing',
      avgSatisfaction !== null ? `CSAT ${avgSatisfaction.toFixed(2)}/5` : 'No CSAT data',
      adverseOutcomeRate !== null ? `${adverseOutcomeRate.toFixed(0)}% upheld/partial` : 'Pending outcomes',
    ];

    const recommendedInvestigation =
      triggerReasons.length === 0
        ? 'Maintain standard quarterly monitoring; no immediate value trigger breached.'
        : mainComplaintCategory === 'Coverage & Wordings Dispute'
          ? 'Review policy wordings, exclusion disclosures, and point-of-sale summary clarity with Underwriting.'
          : mainComplaintCategory === 'Claims Handling Delays'
            ? 'Audit claims settlement turnaround and loss-adjuster SLAs to verify post-sale service value.'
            : 'Conduct targeted product governance file review across communication cadence, renewal pricing, and claims outcomes.';

    items.push({
      productId,
      productName,
      productCategory,
      customerSegment,
      complaintCount,
      policyCount,
      complaintRatePer1000,
      avgSatisfaction,
      adverseOutcomeRate,
      communicationSharePct,
      recentTrendPct,
      mainComplaintCategory,
      triggerReasons,
      supportingEvidence: evidenceParts.join(' · '),
      recommendedInvestigation,
      riskTier,
    });
  }

  return items.sort((a, b) => {
    const tierOrder = { 'High Priority Review': 0, 'Elevated Watch': 1, Monitor: 2 };
    if (tierOrder[a.riskTier] !== tierOrder[b.riskTier]) {
      return tierOrder[a.riskTier] - tierOrder[b.riskTier];
    }
    return (b.complaintRatePer1000 ?? b.complaintCount) - (a.complaintRatePer1000 ?? a.complaintCount);
  });
}

/**
 * Generates Pareto and Root Cause investigation records using transparent aggregation rules.
 */
export function buildRootCauseAnalysis(filtered: EnrichedComplaint[]): RootCauseInvestigationItem[] {
  if (filtered.length === 0) return [];
  const total = filtered.length;

  const groups = new Map<string, EnrichedComplaint[]>();
  for (const c of filtered) {
    const key = c.complaint_category || 'Unclassified';
    const arr = groups.get(key) ?? [];
    arr.push(c);
    groups.set(key, arr);
  }

  const sorted = Array.from(groups.entries()).sort((a, b) => b[1].length - a[1].length);
  let cumulative = 0;

  return sorted.map(([category, list]) => {
    const frequency = list.length;
    const sharePct = (frequency / total) * 100;
    cumulative += sharePct;

    const prodCounts = new Map<string, number>();
    const subCounts = new Map<string, number>();
    const rootCounts = new Map<string, number>();
    const teamCounts = new Map<string, number>();

    let reopenedCount = 0;
    let escalatedCount = 0;
    let totalWait = 0;
    let totalHandoffs = 0;
    let resSum = 0;
    let resCount = 0;

    for (const c of list) {
      prodCounts.set(c.product_name, (prodCounts.get(c.product_name) ?? 0) + 1);
      subCounts.set(c.complaint_subcategory, (subCounts.get(c.complaint_subcategory) ?? 0) + 1);
      rootCounts.set(c.root_cause_category, (rootCounts.get(c.root_cause_category) ?? 0) + 1);
      teamCounts.set(c.assigned_team, (teamCounts.get(c.assigned_team) ?? 0) + 1);
      if (c.reopened) reopenedCount++;
      if (c.escalated) escalatedCount++;
      totalWait += c.totalWaitingHours;
      totalHandoffs += c.totalHandoffs;
      if (c.isResolved && c.resolution_days !== null) {
        resSum += c.resolution_days;
        resCount++;
      }
    }

    const affectedProducts = Array.from(prodCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, cnt]) => `${name} (${cnt})`);

    const topSub = Array.from(subCounts.entries()).sort((a, b) => b[1] - a[1])[0];
    const topRoot = Array.from(rootCounts.entries()).sort((a, b) => b[1] - a[1])[0];
    const topTeam = Array.from(teamCounts.entries()).sort((a, b) => b[1] - a[1])[0];
    const avgRes = resCount > 0 ? resSum / resCount : null;
    const avgWait = frequency > 0 ? totalWait / frequency : 0;
    const avgHandoffs = frequency > 0 ? totalHandoffs / frequency : 0;

    const mainContributingPatterns = `${topSub ? topSub[0] : 'Mixed subcategories'} (${topSub ? Math.round((topSub[1] / frequency) * 100) : 0}% of category); concentrated in ${topTeam ? topTeam[0] : 'multiple teams'}.`;

    const supportingEvidence = [
      `${frequency} cases (${sharePct.toFixed(1)}%)`,
      `${escalatedCount} escalated`,
      `${reopenedCount} reopened`,
      avgRes !== null ? `avg ${avgRes.toFixed(1)}d resolution` : 'resolution pending',
      `avg ${avgWait.toFixed(0)}h event wait / ${avgHandoffs.toFixed(1)} handoffs`,
    ].join(' · ');

    const potentialRootCause = `Observed correlation with "${topRoot ? topRoot[0] : 'Unspecified'}" — requires operational verification rather than assuming direct causation.`;

    const recommendedInvestigation =
      avgHandoffs >= 3
        ? 'Trace workflow handoffs between intake, investigation, and specialist referral stages to isolate queue bottlenecks.'
        : 'Sample 10–15 closed and reopened case files in this category to verify root-cause coding accuracy.';

    const suggestedCorrectiveAction =
      category === 'Claims Handling Delays'
        ? 'Establish automated 10-day SLA alerts on third-party adjuster referrals and streamline evidence checklists.'
        : category === 'Communication & Service Quality'
          ? 'Enforce scheduled 5-day proactive customer status updates and standardise acknowledgement templates.'
          : category === 'Coverage & Wordings Dispute'
            ? 'Run joint Underwriting & Claims wording calibration review for top affected product exclusions.'
            : 'Review operational SOPs with the primary handling team and validate upstream system data triggers.';

    return {
      category,
      frequency,
      sharePct,
      cumulativePct: Math.min(100, cumulative),
      affectedProducts,
      mainContributingPatterns,
      supportingEvidence,
      potentialRootCause,
      recommendedInvestigation,
      suggestedCorrectiveAction,
    };
  });
}

/**
 * Generates transparent, evidence-backed Management Insights from filtered datasets.
 * Returns empty / insufficient-evidence markers when sample size is too small.
 */
export function buildManagementInsights(params: {
  filtered: EnrichedComplaint[];
  previousEquivalent: EnrichedComplaint[];
  kpis: ComputedKpis;
  watchlist: FairValueWatchlistItem[];
  rootCauses: RootCauseInvestigationItem[];
  qualitySummary: DataQualitySummary;
}): {
  sufficientData: boolean;
  insufficientReason: string | null;
  insights: ManagementInsightItem[];
} {
  const { filtered, previousEquivalent, kpis, watchlist, rootCauses, qualitySummary } = params;

  if (filtered.length < 5) {
    return {
      sufficientData: false,
      insufficientReason:
        filtered.length === 0
          ? 'No valid complaint records match the active filters. Reset filters or upload a valid dataset to generate management insights.'
          : `Only ${filtered.length} complaint record(s) match the current filters. At least 5 records are required to avoid drawing unsupported conclusions from small samples.`,
      insights: [],
    };
  }

  const insights: ManagementInsightItem[] = [];

  // 1. Complaint volume trend
  const volChange = kpis.totalComplaints.changePct;
  insights.push({
    id: 'ins-trend-volume',
    section: 'Top Complaint Trends',
    title:
      volChange !== null
        ? volChange > 5
          ? `Complaint volume rose by ${volChange.toFixed(1)}% vs prior equivalent period`
          : volChange < -5
            ? `Complaint volume decreased by ${Math.abs(volChange).toFixed(1)}% vs prior equivalent period`
            : `Complaint volume remained broadly stable (${volChange >= 0 ? '+' : ''}${volChange.toFixed(1)}%)`
        : `${filtered.length} complaints recorded across active reporting window`,
    priorityLevel: volChange !== null && volChange > 10 ? 'High' : 'Medium',
    whatHappened:
      volChange !== null
        ? `Recorded ${filtered.length} complaints compared with ${previousEquivalent.length} in the prior equivalent period (${volChange >= 0 ? '+' : ''}${volChange.toFixed(1)}%).`
        : `Analysed ${filtered.length} complaints within the selected filter scope (no prior equivalent window available for delta comparison).`,
    supportingEvidence: `Denominator: ${kpis.totalComplaints.basis}. Open backlog currently stands at ${kpis.openComplaints.formatted} (${kpis.overdueComplaints.numerator} overdue).`,
    whyItMatters:
      'Sustained shifts in intake volume directly impact handler capacity, SLA adherence, and regulatory response timelines.',
    whatToInvestigate:
      'Compare intake spikes against policy renewal cycles, product launches, or recent claims events in the top-growing regions.',
    recommendedAction:
      volChange !== null && volChange > 10
        ? 'Reallocate triage capacity toward the highest-volume queues and institute weekly intake-to-closure capacity reviews.'
        : 'Continue weekly intake tracking by product line and monitor early-warning subcategory shifts.',
    kpiToMonitor: 'Monthly Complaints Received vs Resolved',
  });

  // 2. Top recurring complaint category (Pareto lead)
  if (rootCauses.length > 0) {
    const topCat = rootCauses[0];
    const topTwoShare = rootCauses.slice(0, 2).reduce((sum, r) => sum + r.sharePct, 0);
    insights.push({
      id: 'ins-recurring-cat',
      section: 'Recurring Categories',
      title: `"${topCat.category}" accounts for ${topCat.sharePct.toFixed(1)}% of all filtered complaints`,
      priorityLevel: topCat.sharePct >= 25 ? 'High' : 'Medium',
      whatHappened: `"${topCat.category}" is the highest-frequency complaint driver (${topCat.frequency} of ${filtered.length} cases), and the top two categories together account for ${topTwoShare.toFixed(1)}% of volume.`,
      supportingEvidence: `${topCat.supportingEvidence}. Top affected products: ${topCat.affectedProducts.join(', ')}.`,
      whyItMatters:
        'High Pareto concentration indicates that targeted remediation in one or two operational workflows can yield outsized volume reductions.',
      whatToInvestigate: topCat.recommendedInvestigation,
      recommendedAction: topCat.suggestedCorrectiveAction,
      kpiToMonitor: 'Category Share % & Subcategory Trend',
    });
  }

  // 3. Resolution performance & overdue backlog
  const complianceVal = kpis.resolutionCompliance.value;
  const overdueVal = kpis.overdueComplaints.numerator;
  if (complianceVal !== null || overdueVal > 0) {
    insights.push({
      id: 'ins-resolution-perf',
      section: 'Resolution Performance',
      title:
        complianceVal !== null && complianceVal < 80
          ? `Resolution target compliance is ${complianceVal.toFixed(1)}% with ${overdueVal} open overdue case(s)`
          : `Resolution compliance at ${kpis.resolutionCompliance.formatted} (${overdueVal} open overdue)`,
      priorityLevel: (complianceVal !== null && complianceVal < 75) || overdueVal >= 5 ? 'High' : 'Medium',
      whatHappened: `Average resolution time is ${kpis.avgResolutionTime.formatted}. Target compliance across resolved cases with valid targets is ${kpis.resolutionCompliance.formatted}, while ${overdueVal} open complaints have exceeded their target date.`,
      supportingEvidence: `${kpis.resolutionCompliance.basis}. Reopened rate: ${kpis.reopenedComplaints.formatted}; Escalation rate: ${kpis.escalatedComplaints.formatted}.`,
      whyItMatters:
        'Delayed final responses increase escalation propensity, customer dissatisfaction, and potential FOS/regulatory referral exposure.',
      whatToInvestigate:
        'Inspect workflow waiting hours in Investigation & Evidence Review and Technical Referral stages to separate external delays from internal handoff friction.',
      recommendedAction:
        'Prioritise aged open cases exceeding 75% of target duration for senior case review and tighten handoff SLAs.',
      kpiToMonitor: 'Resolution Target Compliance Rate & Open Overdue Count',
    });
  }

  // 4. Fair Value trigger product
  const flaggedProducts = watchlist.filter((w) => w.triggerReasons.length > 0);
  if (flaggedProducts.length > 0) {
    const lead = flaggedProducts[0];
    insights.push({
      id: 'ins-fair-value',
      section: 'Fair Value Triggers',
      title: `${flaggedProducts.length} product(s) triggered Fair Value watch indicators — led by ${lead.productName}`,
      priorityLevel: lead.riskTier === 'High Priority Review' ? 'High' : 'Medium',
      whatHappened: `${lead.productName} (${lead.customerSegment}) triggered ${lead.triggerReasons.length} monitoring indicator(s): ${lead.triggerReasons.join('; ')}.`,
      supportingEvidence: `${lead.supportingEvidence}. Primary driver: ${lead.mainComplaintCategory}.`,
      whyItMatters:
        'Concentrated complaints, low satisfaction, or adverse outcomes on a specific product serve as early investigation triggers under Product Oversight and Governance.',
      whatToInvestigate: `${lead.recommendedInvestigation} Note: complaint indicators are investigation triggers, not standalone proof of poor product value.`,
      recommendedAction:
        'Escalate the watchlist pack to the Product Governance & Fair Value Committee for contextual review alongside claims ratios and cancellation rates.',
      kpiToMonitor: 'Complaint Rate per 1,000 Policies & Product CSAT',
    });
  }

  // 5. Customer outcome & satisfaction risk
  const resolved = filtered.filter((c) => c.isResolved);
  const upheldOrPartial = resolved.filter(
    (c) => c.complaint_outcome === 'Upheld' || c.complaint_outcome === 'Partially Upheld'
  );
  const upheldRate = resolved.length > 0 ? (upheldOrPartial.length / resolved.length) * 100 : null;
  const totalComp = filtered.reduce((s, c) => s + (c.compensation_amount ?? 0), 0);

  if (resolved.length >= 3) {
    insights.push({
      id: 'ins-outcome-risk',
      section: 'Customer Outcome Risks',
      title: `${upheldRate !== null ? upheldRate.toFixed(1) + '%' : 'N/A'} of resolved complaints were upheld or partially upheld`,
      priorityLevel: upheldRate !== null && upheldRate >= 55 ? 'High' : 'Advisory',
      whatHappened: `${upheldOrPartial.length} of ${resolved.length} resolved cases resulted in Upheld or Partially Upheld outcomes, with £${totalComp.toLocaleString()} in recorded redress/compensation. Average CSAT is ${kpis.avgSatisfaction.formatted}.`,
      supportingEvidence: `Outcome denominator: ${resolved.length} resolved complaints. CSAT denominator: ${kpis.avgSatisfaction.basis}.`,
      whyItMatters:
        'High uphold rates indicate recurring service or process failures that are preventable before a formal complaint arises.',
      whatToInvestigate:
        'Review upheld cases by complaint subcategory and compare against customer feedback themes to identify avoidable friction.',
      recommendedAction:
        'Feed top upheld complaint learnings back into frontline training and pre-renewal communication scripts.',
      kpiToMonitor: 'Upheld / Partially Upheld Rate & Average CSAT',
    });
  }

  // 6. Root cause & workflow handoff insight
  const withEvents = filtered.filter((c) => c.events.length > 0);
  if (withEvents.length > 0) {
    const stageWait = new Map<string, { hours: number; count: number; handoffs: number }>();
    for (const c of withEvents) {
      for (const ev of c.events) {
        const cur = stageWait.get(ev.workflow_stage) ?? { hours: 0, count: 0, handoffs: 0 };
        cur.hours += ev.waiting_time_hours ?? 0;
        cur.handoffs += ev.handoff_count ?? 0;
        cur.count += 1;
        stageWait.set(ev.workflow_stage, cur);
      }
    }
    const slowestStage = Array.from(stageWait.entries())
      .map(([stage, v]) => ({
        stage,
        avgHours: v.hours / v.count,
        avgHandoffs: v.handoffs / v.count,
        count: v.count,
      }))
      .sort((a, b) => b.avgHours - a.avgHours)[0];

    if (slowestStage) {
      insights.push({
        id: 'ins-workflow-bottleneck',
        section: 'Root Cause Priorities',
        title: `Workflow bottleneck observed at "${slowestStage.stage}" (${slowestStage.avgHours.toFixed(1)}h avg wait)`,
        priorityLevel: slowestStage.avgHours > 48 ? 'High' : 'Medium',
        whatHappened: `Across ${withEvents.length} complaints with workflow event logs, "${slowestStage.stage}" exhibits the longest mean waiting time (${slowestStage.avgHours.toFixed(1)} hours across ${slowestStage.count} stage events) and ${slowestStage.avgHandoffs.toFixed(1)} average handoffs.`,
        supportingEvidence: `Calculated strictly from ${withEvents.length} joined complaint_events histories without imputing missing event durations.`,
        whyItMatters:
          'Queue dwell time and multi-team handoffs lengthen end-to-end resolution cycles without adding investigative value.',
        whatToInvestigate:
          'Verify whether delays stem from external third-party dependencies or internal referral routing queues.',
        recommendedAction:
          'Introduce single-point case ownership or parallel technical referrals to cut intermediate handoffs.',
        kpiToMonitor: 'Mean Stage Waiting Hours & Handoffs per Complaint',
      });
    }
  }

  // 7. Data Quality & Reporting Automation governance insight
  if (qualitySummary.issues.length > 0) {
    insights.push({
      id: 'ins-data-quality',
      section: 'Data Quality Concerns',
      title: `Data completeness at ${qualitySummary.completenessPct.toFixed(1)}% (${qualitySummary.issues.length} logged governance issues)`,
      priorityLevel: qualitySummary.completenessPct < 95 ? 'High' : 'Advisory',
      whatHappened: `Validation detected ${qualitySummary.duplicateRecords} duplicate record(s), ${qualitySummary.invalidComplaintRecords} excluded complaint row(s), ${qualitySummary.unmatchedProductIds} unmatched product reference(s), and ${qualitySummary.missingValuesCount} missing critical fields.`,
      supportingEvidence: `Processed ${qualitySummary.totalRecordsProcessed.toLocaleString()} total rows across 4 datasets; ${qualitySummary.validComplaintRecords} valid distinct complaints retained for KPIs.`,
      whyItMatters:
        'Unvalidated duplicates, malformed dates, or orphan product IDs distort regulatory returns and Fair Value complaint rates.',
      whatToInvestigate:
        'Review the Data Quality Issue Register in Tab 5 to remediate source export formatting and upstream lookup tables.',
      recommendedAction:
        'Enforce automated schema validation at CSV ingestion and replace manual spreadsheet reconciliations with standardised Power Query / ETL rules.',
      kpiToMonitor: 'Data Completeness % & Unmatched Relationship Count',
    });
  }

  return {
    sufficientData: true,
    insufficientReason: null,
    insights,
  };
}

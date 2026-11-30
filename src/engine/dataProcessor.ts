import Papa from 'papaparse';
import {
  ComplaintEventRecord,
  ComplaintRecord,
  CustomerFeedbackRecord,
  DataQualityIssue,
  DataQualitySummary,
  DatasetKey,
  EnrichedComplaint,
  InsuranceProductRecord,
} from '../types/complaints';

export const REQUIRED_COLUMNS: Record<DatasetKey, string[]> = {
  complaints: [
    'complaint_id',
    'date_received',
    'date_acknowledged',
    'date_resolved',
    'product_id',
    'product_name',
    'product_category',
    'complaint_category',
    'complaint_subcategory',
    'complaint_description',
    'region',
    'priority',
    'complaint_status',
    'complaint_outcome',
    'assigned_team',
    'resolution_target_days',
    'resolution_days',
    'escalated',
    'reopened',
    'root_cause_category',
    'compensation_amount',
  ],
  events: [
    'event_id',
    'complaint_id',
    'event_date',
    'workflow_stage',
    'responsible_team',
    'responsible_role',
    'event_status',
    'waiting_time_hours',
    'handoff_count',
  ],
  products: [
    'product_id',
    'product_name',
    'product_category',
    'product_group',
    'customer_segment',
    'product_start_date',
    'product_status',
    'annual_premium',
    'policy_count',
  ],
  feedback: [
    'feedback_id',
    'complaint_id',
    'feedback_date',
    'satisfaction_score',
    'feedback_theme',
    'customer_comment',
  ],
};

const VALID_COMPLAINT_STATUSES = new Set([
  'Open',
  'In Progress',
  'Pending Evidence',
  'Escalated',
  'Resolved',
  'Closed',
]);

export const RESOLVED_STATUSES = new Set(['Resolved', 'Closed']);

/**
 * Validates and normalizes YYYY-MM-DD (or DD/MM/YYYY) date strings.
 * Rejects impossible calendar dates such as 2026-13-45 or 2026-02-30.
 */
export function parseValidDate(raw: unknown): { normalized: string | null; isMissing: boolean; isInvalid: boolean } {
  const str = String(raw ?? '').trim();
  if (!str) return { normalized: null, isMissing: true, isInvalid: false };

  let year: number;
  let month: number;
  let day: number;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  const ukMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(str);

  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else if (ukMatch) {
    day = Number(ukMatch[1]);
    month = Number(ukMatch[2]);
    year = Number(ukMatch[3]);
  } else {
    return { normalized: null, isMissing: false, isInvalid: true };
  }

  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1990 || year > 2100) {
    return { normalized: null, isMissing: false, isInvalid: true };
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return { normalized: null, isMissing: false, isInvalid: true };
  }

  const normalized = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { normalized, isMissing: false, isInvalid: false };
}

export function diffDaysBetween(startIso: string | null, endIso: string | null): number | null {
  if (!startIso || !endIso) return null;
  const start = new Date(`${startIso}T00:00:00Z`).getTime();
  const end = new Date(`${endIso}T00:00:00Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

function parseOptionalNumber(raw: unknown): { value: number | null; isInvalid: boolean } {
  const str = String(raw ?? '').trim();
  if (!str) return { value: null, isInvalid: false };
  const cleaned = str.replace(/[£$,\s]/g, '');
  const num = Number(cleaned);
  if (Number.isNaN(num) || !Number.isFinite(num)) {
    return { value: null, isInvalid: true };
  }
  return { value: num, isInvalid: false };
}

function parseBooleanFlag(raw: unknown): { value: boolean; isInvalid: boolean } {
  const str = String(raw ?? '').trim().toLowerCase();
  if (!str) return { value: false, isInvalid: false };
  if (['yes', 'true', '1', 'y'].includes(str)) return { value: true, isInvalid: false };
  if (['no', 'false', '0', 'n'].includes(str)) return { value: false, isInvalid: false };
  return { value: false, isInvalid: true };
}

export interface ParsedDatasetResult<T> {
  records: T[];
  issues: DataQualityIssue[];
  totalRows: number;
  duplicateCount: number;
  missingValuesCount: number;
  error: string | null;
}

function parseCsvRows(csvText: string, dataset: DatasetKey): { rows: Record<string, string>[]; error: string | null } {
  if (!csvText || !csvText.trim()) {
    return { rows: [], error: 'Uploaded CSV file is empty.' };
  }

  const result = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim().toLowerCase(),
  });

  if (result.errors && result.errors.length > 0 && result.data.length === 0) {
    return { rows: [], error: `CSV parse error: ${result.errors[0].message}` };
  }

  const headers = (result.meta.fields || []).map((f) => f.trim().toLowerCase());
  const required = REQUIRED_COLUMNS[dataset];
  const missingCols = required.filter((col) => !headers.includes(col));

  if (missingCols.length > 0) {
    return {
      rows: [],
      error: `Missing required column(s) for ${dataset}: ${missingCols.join(', ')}`,
    };
  }

  if (result.data.length === 0) {
    return { rows: [], error: `No data rows found in ${dataset} CSV.` };
  }

  return { rows: result.data, error: null };
}

export function parseComplaintsCsv(csvText: string): ParsedDatasetResult<ComplaintRecord> {
  const { rows, error } = parseCsvRows(csvText, 'complaints');
  if (error) {
    return { records: [], issues: [], totalRows: 0, duplicateCount: 0, missingValuesCount: 0, error };
  }

  const seenIds = new Set<string>();
  const records: ComplaintRecord[] = [];
  const issues: DataQualityIssue[] = [];
  let duplicateCount = 0;
  let missingValuesCount = 0;

  rows.forEach((row, idx) => {
    const rowIndex = idx + 1;
    const rawId = String(row.complaint_id ?? '').trim();
    const recordId = rawId || `ROW-${rowIndex}`;
    let validForKpi = true;

    if (!rawId) {
      missingValuesCount++;
      validForKpi = false;
      issues.push({
        id: `cmp-mid-${rowIndex}`,
        dataset: 'complaints',
        rowIndex,
        recordId,
        field: 'complaint_id',
        issueType: 'Missing Complaint ID',
        severity: 'Critical',
        description: 'Row has no complaint_id and is excluded from distinct KPI denominators.',
        rawValue: '',
      });
    } else if (seenIds.has(rawId)) {
      duplicateCount++;
      validForKpi = false;
      issues.push({
        id: `cmp-dup-${rowIndex}-${rawId}`,
        dataset: 'complaints',
        rowIndex,
        recordId,
        field: 'complaint_id',
        issueType: 'Duplicate Record',
        severity: 'Critical',
        description: `Duplicate complaint_id "${rawId}" detected; secondary row excluded from KPI counts.`,
        rawValue: rawId,
      });
    } else {
      seenIds.add(rawId);
    }

    const received = parseValidDate(row.date_received);
    if (received.isMissing || received.isInvalid) {
      if (received.isMissing) missingValuesCount++;
      validForKpi = false;
      issues.push({
        id: `cmp-drec-${rowIndex}`,
        dataset: 'complaints',
        rowIndex,
        recordId,
        field: 'date_received',
        issueType: 'Invalid Date',
        severity: 'Critical',
        description: received.isMissing
          ? 'date_received is missing.'
          : `date_received "${row.date_received}" is not a valid calendar date.`,
        rawValue: String(row.date_received ?? ''),
      });
    }

    const ack = parseValidDate(row.date_acknowledged);
    if (ack.isInvalid) {
      issues.push({
        id: `cmp-dack-${rowIndex}`,
        dataset: 'complaints',
        rowIndex,
        recordId,
        field: 'date_acknowledged',
        issueType: 'Invalid Date',
        severity: 'Warning',
        description: `date_acknowledged "${row.date_acknowledged}" is invalid.`,
        rawValue: String(row.date_acknowledged ?? ''),
      });
    }

    const resolved = parseValidDate(row.date_resolved);
    if (resolved.isInvalid) {
      issues.push({
        id: `cmp-dres-${rowIndex}`,
        dataset: 'complaints',
        rowIndex,
        recordId,
        field: 'date_resolved',
        issueType: 'Invalid Date',
        severity: 'Warning',
        description: `date_resolved "${row.date_resolved}" is invalid.`,
        rawValue: String(row.date_resolved ?? ''),
      });
    }

    const productId = String(row.product_id ?? '').trim();
    const productName = String(row.product_name ?? '').trim();
    const productCategory = String(row.product_category ?? '').trim();
    if (!productId || !productName || !productCategory) {
      missingValuesCount++;
      issues.push({
        id: `cmp-prod-${rowIndex}`,
        dataset: 'complaints',
        rowIndex,
        recordId,
        field: !productId ? 'product_id' : !productName ? 'product_name' : 'product_category',
        issueType: 'Missing Product Information',
        severity: 'Warning',
        description: 'Missing product identifier, product name, or product category.',
        rawValue: `${productId} / ${productName}`,
      });
    }

    const complaintCategory = String(row.complaint_category ?? '').trim();
    if (!complaintCategory) {
      missingValuesCount++;
      issues.push({
        id: `cmp-cat-${rowIndex}`,
        dataset: 'complaints',
        rowIndex,
        recordId,
        field: 'complaint_category',
        issueType: 'Missing Complaint Category',
        severity: 'Warning',
        description: 'complaint_category is blank; categorized as Unclassified for charting.',
        rawValue: '',
      });
    }

    const rawStatus = String(row.complaint_status ?? '').trim();
    if (!rawStatus || !VALID_COMPLAINT_STATUSES.has(rawStatus)) {
      if (!rawStatus) missingValuesCount++;
      issues.push({
        id: `cmp-stat-${rowIndex}`,
        dataset: 'complaints',
        rowIndex,
        recordId,
        field: 'complaint_status',
        issueType: 'Invalid Status Value',
        severity: 'Warning',
        description: `Non-standard complaint_status "${rawStatus || '(blank)'}". Expected one of: ${Array.from(VALID_COMPLAINT_STATUSES).join(', ')}.`,
        rawValue: rawStatus,
      });
    }

    const targetDays = parseOptionalNumber(row.resolution_target_days);
    if (targetDays.isInvalid || (targetDays.value !== null && targetDays.value <= 0)) {
      issues.push({
        id: `cmp-tgt-${rowIndex}`,
        dataset: 'complaints',
        rowIndex,
        recordId,
        field: 'resolution_target_days',
        issueType: 'Invalid Numeric Value',
        severity: 'Warning',
        description: `Invalid resolution_target_days "${row.resolution_target_days}".`,
        rawValue: String(row.resolution_target_days ?? ''),
      });
    }

    const resDaysParsed = parseOptionalNumber(row.resolution_days);
    let resolutionDays = resDaysParsed.value;
    if (resDaysParsed.isInvalid || (resolutionDays !== null && resolutionDays < 0)) {
      resolutionDays = null;
      issues.push({
        id: `cmp-rday-${rowIndex}`,
        dataset: 'complaints',
        rowIndex,
        recordId,
        field: 'resolution_days',
        issueType: 'Invalid Numeric Value',
        severity: 'Warning',
        description: `Invalid resolution_days "${row.resolution_days}".`,
        rawValue: String(row.resolution_days ?? ''),
      });
    }

    // Derive resolution_days from valid dates if missing on a resolved row, or flag incomplete resolution
    if (RESOLVED_STATUSES.has(rawStatus)) {
      if (resolutionDays === null && received.normalized && resolved.normalized) {
        const derived = diffDaysBetween(received.normalized, resolved.normalized);
        if (derived !== null && derived >= 0) {
          resolutionDays = derived;
        }
      }
      if (!resolved.normalized || resolutionDays === null) {
        missingValuesCount++;
        issues.push({
          id: `cmp-incres-${rowIndex}`,
          dataset: 'complaints',
          rowIndex,
          recordId,
          field: !resolved.normalized ? 'date_resolved' : 'resolution_days',
          issueType: 'Incomplete Resolution Record',
          severity: 'Warning',
          description: 'Complaint is marked Resolved/Closed but lacks a valid resolution date or resolution_days.',
          rawValue: `${row.complaint_status} / ${row.date_resolved}`,
        });
      }
    }

    const compAmt = parseOptionalNumber(row.compensation_amount);
    if (compAmt.isInvalid || (compAmt.value !== null && compAmt.value < 0)) {
      issues.push({
        id: `cmp-comp-${rowIndex}`,
        dataset: 'complaints',
        rowIndex,
        recordId,
        field: 'compensation_amount',
        issueType: 'Invalid Numeric Value',
        severity: 'Info',
        description: `Invalid compensation_amount "${row.compensation_amount}".`,
        rawValue: String(row.compensation_amount ?? ''),
      });
    }

    const escFlag = parseBooleanFlag(row.escalated);
    const reoFlag = parseBooleanFlag(row.reopened);
    if (escFlag.isInvalid || reoFlag.isInvalid) {
      issues.push({
        id: `cmp-fmt-${rowIndex}`,
        dataset: 'complaints',
        rowIndex,
        recordId,
        field: escFlag.isInvalid ? 'escalated' : 'reopened',
        issueType: 'Inconsistent Format',
        severity: 'Info',
        description: 'Boolean flag expected Yes/No or True/False.',
        rawValue: String(escFlag.isInvalid ? row.escalated : row.reopened),
      });
    }

    let ackDays: number | null = null;
    if (received.normalized && ack.normalized) {
      const diff = diffDaysBetween(received.normalized, ack.normalized);
      if (diff !== null && diff >= 0) ackDays = diff;
    }

    records.push({
      rowIndex,
      complaint_id: rawId,
      date_received: received.normalized,
      date_acknowledged: ack.normalized,
      date_resolved: resolved.normalized,
      product_id: productId || 'UNKNOWN',
      product_name: productName || 'Unassigned Product',
      product_category: productCategory || 'Unclassified',
      complaint_category: complaintCategory || 'Unclassified',
      complaint_subcategory: String(row.complaint_subcategory ?? '').trim() || 'Unclassified',
      complaint_description: String(row.complaint_description ?? '').trim(),
      region: String(row.region ?? '').trim() || 'Unassigned',
      priority: String(row.priority ?? '').trim() || 'Medium',
      complaint_status: rawStatus || 'Unknown',
      complaint_outcome: String(row.complaint_outcome ?? '').trim() || 'Pending',
      assigned_team: String(row.assigned_team ?? '').trim() || 'Unassigned',
      resolution_target_days:
        targetDays.value !== null && targetDays.value > 0 ? targetDays.value : null,
      resolution_days: resolutionDays,
      escalated: escFlag.value,
      reopened: reoFlag.value,
      root_cause_category: String(row.root_cause_category ?? '').trim() || 'Unclassified',
      compensation_amount: compAmt.value !== null && compAmt.value >= 0 ? compAmt.value : null,
      acknowledgement_days: ackDays,
      isValidForKpi: validForKpi,
    });
  });

  return {
    records,
    issues,
    totalRows: rows.length,
    duplicateCount,
    missingValuesCount,
    error: null,
  };
}

export function parseEventsCsv(csvText: string): ParsedDatasetResult<ComplaintEventRecord> {
  const { rows, error } = parseCsvRows(csvText, 'events');
  if (error) {
    return { records: [], issues: [], totalRows: 0, duplicateCount: 0, missingValuesCount: 0, error };
  }

  const seenIds = new Set<string>();
  const records: ComplaintEventRecord[] = [];
  const issues: DataQualityIssue[] = [];
  let duplicateCount = 0;
  let missingValuesCount = 0;

  rows.forEach((row, idx) => {
    const rowIndex = idx + 1;
    const eventId = String(row.event_id ?? '').trim();
    const complaintId = String(row.complaint_id ?? '').trim();
    const recordId = eventId || `EVT-ROW-${rowIndex}`;

    if (eventId && seenIds.has(eventId)) {
      duplicateCount++;
      issues.push({
        id: `evt-dup-${rowIndex}`,
        dataset: 'events',
        rowIndex,
        recordId,
        field: 'event_id',
        issueType: 'Duplicate Record',
        severity: 'Warning',
        description: `Duplicate event_id "${eventId}" detected.`,
        rawValue: eventId,
      });
    } else if (eventId) {
      seenIds.add(eventId);
    }

    if (!complaintId) {
      missingValuesCount++;
      issues.push({
        id: `evt-cid-${rowIndex}`,
        dataset: 'events',
        rowIndex,
        recordId,
        field: 'complaint_id',
        issueType: 'Missing Complaint ID',
        severity: 'Critical',
        description: 'Workflow event missing complaint_id.',
        rawValue: '',
      });
    }

    const evDate = parseValidDate(row.event_date);
    if (evDate.isInvalid || evDate.isMissing) {
      if (evDate.isMissing) missingValuesCount++;
      issues.push({
        id: `evt-date-${rowIndex}`,
        dataset: 'events',
        rowIndex,
        recordId,
        field: 'event_date',
        issueType: 'Invalid Date',
        severity: 'Warning',
        description: `Invalid or missing event_date "${row.event_date ?? ''}".`,
        rawValue: String(row.event_date ?? ''),
      });
    }

    const waitHours = parseOptionalNumber(row.waiting_time_hours);
    const handoffs = parseOptionalNumber(row.handoff_count);

    records.push({
      rowIndex,
      event_id: eventId || recordId,
      complaint_id: complaintId,
      event_date: evDate.normalized,
      workflow_stage: String(row.workflow_stage ?? '').trim() || 'Unspecified Stage',
      responsible_team: String(row.responsible_team ?? '').trim() || 'Unassigned',
      responsible_role: String(row.responsible_role ?? '').trim() || 'Unspecified Role',
      event_status: String(row.event_status ?? '').trim() || 'Unknown',
      waiting_time_hours: waitHours.value !== null && waitHours.value >= 0 ? waitHours.value : null,
      handoff_count: handoffs.value !== null && handoffs.value >= 0 ? handoffs.value : null,
    });
  });

  return {
    records,
    issues,
    totalRows: rows.length,
    duplicateCount,
    missingValuesCount,
    error: null,
  };
}

export function parseProductsCsv(csvText: string): ParsedDatasetResult<InsuranceProductRecord> {
  const { rows, error } = parseCsvRows(csvText, 'products');
  if (error) {
    return { records: [], issues: [], totalRows: 0, duplicateCount: 0, missingValuesCount: 0, error };
  }

  const seenIds = new Set<string>();
  const records: InsuranceProductRecord[] = [];
  const issues: DataQualityIssue[] = [];
  let duplicateCount = 0;
  let missingValuesCount = 0;

  rows.forEach((row, idx) => {
    const rowIndex = idx + 1;
    const productId = String(row.product_id ?? '').trim();
    const recordId = productId || `PRD-ROW-${rowIndex}`;

    if (!productId) {
      missingValuesCount++;
      issues.push({
        id: `prd-mid-${rowIndex}`,
        dataset: 'products',
        rowIndex,
        recordId,
        field: 'product_id',
        issueType: 'Missing Product Information',
        severity: 'Critical',
        description: 'Product row missing product_id.',
        rawValue: '',
      });
    } else if (seenIds.has(productId)) {
      duplicateCount++;
      issues.push({
        id: `prd-dup-${rowIndex}`,
        dataset: 'products',
        rowIndex,
        recordId,
        field: 'product_id',
        issueType: 'Duplicate Record',
        severity: 'Critical',
        description: `Duplicate product_id "${productId}" in insurance_products.`,
        rawValue: productId,
      });
    } else {
      seenIds.add(productId);
    }

    const startDate = parseValidDate(row.product_start_date);
    const annualPremium = parseOptionalNumber(row.annual_premium);
    const policyCount = parseOptionalNumber(row.policy_count);

    if (policyCount.isInvalid || (policyCount.value !== null && policyCount.value <= 0)) {
      issues.push({
        id: `prd-pol-${rowIndex}`,
        dataset: 'products',
        rowIndex,
        recordId,
        field: 'policy_count',
        issueType: 'Invalid Numeric Value',
        severity: 'Warning',
        description: `Invalid or non-positive policy_count "${row.policy_count ?? ''}".`,
        rawValue: String(row.policy_count ?? ''),
      });
    }

    records.push({
      rowIndex,
      product_id: productId || recordId,
      product_name: String(row.product_name ?? '').trim() || 'Unnamed Product',
      product_category: String(row.product_category ?? '').trim() || 'Unclassified',
      product_group: String(row.product_group ?? '').trim() || 'Unspecified',
      customer_segment: String(row.customer_segment ?? '').trim() || 'Unspecified',
      product_start_date: startDate.normalized,
      product_status: String(row.product_status ?? '').trim() || 'Active',
      annual_premium: annualPremium.value !== null && annualPremium.value >= 0 ? annualPremium.value : null,
      policy_count: policyCount.value !== null && policyCount.value > 0 ? policyCount.value : null,
    });
  });

  return {
    records,
    issues,
    totalRows: rows.length,
    duplicateCount,
    missingValuesCount,
    error: null,
  };
}

export function parseFeedbackCsv(csvText: string): ParsedDatasetResult<CustomerFeedbackRecord> {
  const { rows, error } = parseCsvRows(csvText, 'feedback');
  if (error) {
    return { records: [], issues: [], totalRows: 0, duplicateCount: 0, missingValuesCount: 0, error };
  }

  const seenIds = new Set<string>();
  const records: CustomerFeedbackRecord[] = [];
  const issues: DataQualityIssue[] = [];
  let duplicateCount = 0;
  let missingValuesCount = 0;

  rows.forEach((row, idx) => {
    const rowIndex = idx + 1;
    const feedbackId = String(row.feedback_id ?? '').trim();
    const complaintId = String(row.complaint_id ?? '').trim();
    const recordId = feedbackId || `FDB-ROW-${rowIndex}`;

    if (feedbackId && seenIds.has(feedbackId)) {
      duplicateCount++;
      issues.push({
        id: `fdb-dup-${rowIndex}`,
        dataset: 'feedback',
        rowIndex,
        recordId,
        field: 'feedback_id',
        issueType: 'Duplicate Record',
        severity: 'Warning',
        description: `Duplicate feedback_id "${feedbackId}" detected.`,
        rawValue: feedbackId,
      });
    } else if (feedbackId) {
      seenIds.add(feedbackId);
    }

    if (!complaintId) {
      missingValuesCount++;
      issues.push({
        id: `fdb-cid-${rowIndex}`,
        dataset: 'feedback',
        rowIndex,
        recordId,
        field: 'complaint_id',
        issueType: 'Missing Complaint ID',
        severity: 'Critical',
        description: 'Feedback row missing complaint_id join key.',
        rawValue: '',
      });
    }

    const fbDate = parseValidDate(row.feedback_date);
    const score = parseOptionalNumber(row.satisfaction_score);
    let validScore: number | null = score.value;
    if (score.isInvalid || validScore === null || validScore < 1 || validScore > 5) {
      if (validScore === null && !String(row.satisfaction_score ?? '').trim()) {
        missingValuesCount++;
      } else {
        issues.push({
          id: `fdb-score-${rowIndex}`,
          dataset: 'feedback',
          rowIndex,
          recordId,
          field: 'satisfaction_score',
          issueType: 'Invalid Numeric Value',
          severity: 'Warning',
          description: `satisfaction_score "${row.satisfaction_score ?? ''}" outside valid 1–5 scale.`,
          rawValue: String(row.satisfaction_score ?? ''),
        });
      }
      validScore = null;
    }

    records.push({
      rowIndex,
      feedback_id: feedbackId || recordId,
      complaint_id: complaintId,
      feedback_date: fbDate.normalized,
      satisfaction_score: validScore,
      feedback_theme: String(row.feedback_theme ?? '').trim() || 'Unspecified',
      customer_comment: String(row.customer_comment ?? '').trim(),
    });
  });

  return {
    records,
    issues,
    totalRows: rows.length,
    duplicateCount,
    missingValuesCount,
    error: null,
  };
}

/**
 * Joins the 4 validated datasets via product_id and complaint_id, computes elapsed/overdue
 * metrics without assuming open complaints breach targets early, and compiles the
 * cross-dataset Data Quality Issue Register.
 */
export function buildIntegratedDataset(params: {
  complaints: ParsedDatasetResult<ComplaintRecord>;
  events: ParsedDatasetResult<ComplaintEventRecord>;
  products: ParsedDatasetResult<InsuranceProductRecord>;
  feedback: ParsedDatasetResult<CustomerFeedbackRecord>;
  referenceDateIso?: string;
}): {
  enrichedComplaints: EnrichedComplaint[];
  qualitySummary: DataQualitySummary;
  latestDateIso: string;
} {
  const { complaints, events, products, feedback } = params;

  const productMap = new Map<string, InsuranceProductRecord>();
  for (const p of products.records) {
    if (!productMap.has(p.product_id)) {
      productMap.set(p.product_id, p);
    }
  }

  const eventsByComplaint = new Map<string, ComplaintEventRecord[]>();
  for (const ev of events.records) {
    if (!ev.complaint_id) continue;
    const list = eventsByComplaint.get(ev.complaint_id) ?? [];
    list.push(ev);
    eventsByComplaint.set(ev.complaint_id, list);
  }
  for (const list of eventsByComplaint.values()) {
    list.sort((a, b) => (a.event_date ?? '').localeCompare(b.event_date ?? ''));
  }

  const feedbackByComplaint = new Map<string, CustomerFeedbackRecord>();
  for (const fb of feedback.records) {
    if (fb.complaint_id && !feedbackByComplaint.has(fb.complaint_id)) {
      feedbackByComplaint.set(fb.complaint_id, fb);
    }
  }

  // Determine reporting reference date from latest valid received/resolved date in dataset
  let maxDate = '2026-11-30';
  const validDates = complaints.records
    .flatMap((c) => [c.date_received, c.date_resolved])
    .filter((d): d is string => Boolean(d));
  if (validDates.length > 0) {
    maxDate = validDates.reduce((a, b) => (a > b ? a : b));
  }
  const referenceDateIso = params.referenceDateIso ?? maxDate;

  const validComplaintIds = new Set<string>();
  const crossIssues: DataQualityIssue[] = [];
  let unmatchedProductIds = 0;
  let missingFeedbackCount = 0;

  // Deduplicate complaints for analytics (only validForKpi records)
  const enrichedComplaints: EnrichedComplaint[] = [];

  for (const c of complaints.records) {
    if (!c.isValidForKpi) continue;
    validComplaintIds.add(c.complaint_id);

    const matchedProduct = productMap.get(c.product_id) ?? null;
    if (!matchedProduct && products.records.length > 0) {
      unmatchedProductIds++;
      crossIssues.push({
        id: `rel-prod-${c.complaint_id}-${c.rowIndex}`,
        dataset: 'complaints',
        rowIndex: c.rowIndex,
        recordId: c.complaint_id,
        field: 'product_id',
        issueType: 'Unmatched Product ID',
        severity: 'Warning',
        description: `product_id "${c.product_id}" does not exist in insurance_products.csv.`,
        rawValue: c.product_id,
      });
    }

    const matchedEvents = eventsByComplaint.get(c.complaint_id) ?? [];
    const matchedFeedback = feedbackByComplaint.get(c.complaint_id) ?? null;

    const isResolved = RESOLVED_STATUSES.has(c.complaint_status);
    const isOpen = !isResolved && VALID_COMPLAINT_STATUSES.has(c.complaint_status);

    if (isResolved && !matchedFeedback && feedback.records.length > 0) {
      missingFeedbackCount++;
      crossIssues.push({
        id: `rel-fb-${c.complaint_id}`,
        dataset: 'feedback',
        rowIndex: c.rowIndex,
        recordId: c.complaint_id,
        field: 'complaint_id',
        issueType: 'Missing Feedback Record',
        severity: 'Info',
        description: 'Resolved complaint has no linked survey response in customer_feedback.csv.',
        rawValue: c.complaint_id,
      });
    }

    const elapsedDays = isOpen ? diffDaysBetween(c.date_received, referenceDateIso) : c.resolution_days;
    // Rule: Do not assume an unresolved complaint has breached its target until its applicable target date has passed.
    const isOverdue = Boolean(
      isOpen &&
        elapsedDays !== null &&
        c.resolution_target_days !== null &&
        elapsedDays > c.resolution_target_days
    );

    let targetPerformance: EnrichedComplaint['targetPerformance'] = 'Target Unavailable';
    if (c.resolution_target_days !== null) {
      if (isResolved) {
        if (c.resolution_days !== null) {
          targetPerformance =
            c.resolution_days <= c.resolution_target_days ? 'Within Target' : 'Breached Target';
        }
      } else if (elapsedDays !== null) {
        targetPerformance =
          elapsedDays > c.resolution_target_days ? 'Open - Overdue' : 'Open - Within Target';
      }
    }

    const totalWaitingHours = matchedEvents.reduce((sum, e) => sum + (e.waiting_time_hours ?? 0), 0);
    const totalHandoffs = matchedEvents.reduce((sum, e) => sum + (e.handoff_count ?? 0), 0);

    enrichedComplaints.push({
      ...c,
      product: matchedProduct,
      events: matchedEvents,
      feedback: matchedFeedback,
      isResolved,
      isOpen,
      elapsedDays,
      isOverdue,
      targetPerformance,
      totalWaitingHours,
      totalHandoffs,
    });
  }

  // Check unmatched complaint IDs in events and feedback
  if (complaints.records.length > 0) {
    const checkedUnmatchedEvents = new Set<string>();
    for (const ev of events.records) {
      if (ev.complaint_id && !validComplaintIds.has(ev.complaint_id) && !checkedUnmatchedEvents.has(ev.complaint_id)) {
        checkedUnmatchedEvents.add(ev.complaint_id);
        crossIssues.push({
          id: `rel-ev-${ev.complaint_id}`,
          dataset: 'events',
          rowIndex: ev.rowIndex,
          recordId: ev.event_id,
          field: 'complaint_id',
          issueType: 'Unmatched Complaint ID',
          severity: 'Warning',
          description: `Event references complaint_id "${ev.complaint_id}" not present in valid complaints.`,
          rawValue: ev.complaint_id,
        });
      }
    }

    for (const fb of feedback.records) {
      if (fb.complaint_id && !validComplaintIds.has(fb.complaint_id)) {
        crossIssues.push({
          id: `rel-fbc-${fb.feedback_id}`,
          dataset: 'feedback',
          rowIndex: fb.rowIndex,
          recordId: fb.feedback_id,
          field: 'complaint_id',
          issueType: 'Unmatched Complaint ID',
          severity: 'Warning',
          description: `Feedback references complaint_id "${fb.complaint_id}" not present in valid complaints.`,
          rawValue: fb.complaint_id,
        });
      }
    }
  }

  const allIssues = [
    ...complaints.issues,
    ...events.issues,
    ...products.issues,
    ...feedback.issues,
    ...crossIssues,
  ];

  const issuesByField: Record<string, number> = {};
  const issuesByType: Record<string, number> = {};
  for (const issue of allIssues) {
    issuesByField[issue.field] = (issuesByField[issue.field] ?? 0) + 1;
    issuesByType[issue.issueType] = (issuesByType[issue.issueType] ?? 0) + 1;
  }

  const totalRecordsProcessed =
    complaints.totalRows + events.totalRows + products.totalRows + feedback.totalRows;
  const duplicateRecords =
    complaints.duplicateCount +
    events.duplicateCount +
    products.duplicateCount +
    feedback.duplicateCount;
  const missingValuesCount =
    complaints.missingValuesCount +
    events.missingValuesCount +
    products.missingValuesCount +
    feedback.missingValuesCount;

  const validComplaintRecords = enrichedComplaints.length;
  const invalidComplaintRecords = Math.max(0, complaints.totalRows - validComplaintRecords);

  // Completeness based on critical/warning complaint fields without missing values or anomalies
  const complaintRowPenaltyIds = new Set(
    [...complaints.issues, ...crossIssues.filter((i) => i.dataset === 'complaints' && i.severity !== 'Info')].map(
      (i) => i.rowIndex
    )
  );
  const cleanComplaintRows = Math.max(0, complaints.totalRows - complaintRowPenaltyIds.size);
  const completenessPct =
    complaints.totalRows > 0 ? Math.round((cleanComplaintRows / complaints.totalRows) * 1000) / 10 : 0;

  return {
    enrichedComplaints,
    latestDateIso: maxDate,
    qualitySummary: {
      totalRecordsProcessed,
      complaintsProcessed: complaints.totalRows,
      eventsProcessed: events.totalRows,
      productsProcessed: products.totalRows,
      feedbackProcessed: feedback.totalRows,
      validComplaintRecords,
      invalidComplaintRecords,
      duplicateRecords,
      missingValuesCount,
      unmatchedProductIds,
      missingFeedbackCount,
      completenessPct,
      issuesByField,
      issuesByType,
      issues: allIssues,
    },
  };
}

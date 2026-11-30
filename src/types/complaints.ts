export type DatasetKey = 'complaints' | 'events' | 'products' | 'feedback';

export type DashboardTab =
  | 'executive'
  | 'performance'
  | 'fair-value'
  | 'root-cause'
  | 'regulatory'
  | 'insights';

export interface RawComplaintRow {
  complaint_id: string;
  date_received: string;
  date_acknowledged: string;
  date_resolved: string;
  product_id: string;
  product_name: string;
  product_category: string;
  complaint_category: string;
  complaint_subcategory: string;
  complaint_description: string;
  region: string;
  priority: string;
  complaint_status: string;
  complaint_outcome: string;
  assigned_team: string;
  resolution_target_days: string;
  resolution_days: string;
  escalated: string;
  reopened: string;
  root_cause_category: string;
  compensation_amount: string;
}

export interface ComplaintRecord {
  rowIndex: number;
  complaint_id: string;
  date_received: string | null;
  date_acknowledged: string | null;
  date_resolved: string | null;
  product_id: string;
  product_name: string;
  product_category: string;
  complaint_category: string;
  complaint_subcategory: string;
  complaint_description: string;
  region: string;
  priority: string;
  complaint_status: string;
  complaint_outcome: string;
  assigned_team: string;
  resolution_target_days: number | null;
  resolution_days: number | null;
  escalated: boolean;
  reopened: boolean;
  root_cause_category: string;
  compensation_amount: number | null;
  acknowledgement_days: number | null;
  isValidForKpi: boolean;
}

export interface ComplaintEventRecord {
  rowIndex: number;
  event_id: string;
  complaint_id: string;
  event_date: string | null;
  workflow_stage: string;
  responsible_team: string;
  responsible_role: string;
  event_status: string;
  waiting_time_hours: number | null;
  handoff_count: number | null;
}

export interface InsuranceProductRecord {
  rowIndex: number;
  product_id: string;
  product_name: string;
  product_category: string;
  product_group: string;
  customer_segment: string;
  product_start_date: string | null;
  product_status: string;
  annual_premium: number | null;
  policy_count: number | null;
}

export interface CustomerFeedbackRecord {
  rowIndex: number;
  feedback_id: string;
  complaint_id: string;
  feedback_date: string | null;
  satisfaction_score: number | null;
  feedback_theme: string;
  customer_comment: string;
}

export interface EnrichedComplaint extends ComplaintRecord {
  product: InsuranceProductRecord | null;
  events: ComplaintEventRecord[];
  feedback: CustomerFeedbackRecord | null;
  isResolved: boolean;
  isOpen: boolean;
  elapsedDays: number | null;
  isOverdue: boolean;
  targetPerformance: 'Within Target' | 'Breached Target' | 'Open - Within Target' | 'Open - Overdue' | 'Target Unavailable';
  totalWaitingHours: number;
  totalHandoffs: number;
}

export type DataIssueSeverity = 'Critical' | 'Warning' | 'Info';

export interface DataQualityIssue {
  id: string;
  dataset: DatasetKey;
  rowIndex: number;
  recordId: string;
  field: string;
  issueType:
    | 'Missing Complaint ID'
    | 'Duplicate Record'
    | 'Invalid Date'
    | 'Missing Product Information'
    | 'Missing Complaint Category'
    | 'Invalid Status Value'
    | 'Incomplete Resolution Record'
    | 'Unmatched Product ID'
    | 'Unmatched Complaint ID'
    | 'Missing Feedback Record'
    | 'Invalid Numeric Value'
    | 'Inconsistent Format';
  severity: DataIssueSeverity;
  description: string;
  rawValue: string;
}

export interface DataQualitySummary {
  totalRecordsProcessed: number;
  complaintsProcessed: number;
  eventsProcessed: number;
  productsProcessed: number;
  feedbackProcessed: number;
  validComplaintRecords: number;
  invalidComplaintRecords: number;
  duplicateRecords: number;
  missingValuesCount: number;
  unmatchedProductIds: number;
  missingFeedbackCount: number;
  completenessPct: number;
  issuesByField: Record<string, number>;
  issuesByType: Record<string, number>;
  issues: DataQualityIssue[];
}

export interface DatasetLoadState {
  key: DatasetKey;
  label: string;
  fileName: string;
  loaded: boolean;
  isSample: boolean;
  rowCount: number;
  validCount: number;
  lastUpdated: string | null;
  error: string | null;
}

export type ReportingPeriodPreset =
  | 'all'
  | 'last_30'
  | 'last_90'
  | 'last_180'
  | 'last_365'
  | 'ytd'
  | 'custom';

export interface GlobalFilters {
  reportingPeriod: ReportingPeriodPreset;
  dateFrom: string;
  dateTo: string;
  productCategory: string;
  productName: string;
  complaintCategory: string;
  complaintSubcategory: string;
  region: string;
  complaintStatus: string;
  complaintOutcome: string;
  priority: string;
  assignedTeam: string;
  rootCauseCategory: string;
  escalationStatus: 'all' | 'escalated' | 'non_escalated';
}

export interface KpiMetricWithComparison {
  value: number | null;
  formatted: string;
  numerator: number;
  denominator: number;
  basis: string;
  previousValue: number | null;
  changePct: number | null;
  trendDirection: 'up' | 'down' | 'flat' | 'unavailable';
}

export interface FairValueWatchlistItem {
  productId: string;
  productName: string;
  productCategory: string;
  customerSegment: string;
  complaintCount: number;
  policyCount: number | null;
  complaintRatePer1000: number | null;
  avgSatisfaction: number | null;
  adverseOutcomeRate: number | null;
  communicationSharePct: number;
  recentTrendPct: number | null;
  mainComplaintCategory: string;
  triggerReasons: string[];
  supportingEvidence: string;
  recommendedInvestigation: string;
  riskTier: 'High Priority Review' | 'Elevated Watch' | 'Monitor';
}

export interface RootCauseInvestigationItem {
  category: string;
  frequency: number;
  sharePct: number;
  cumulativePct: number;
  affectedProducts: string[];
  mainContributingPatterns: string;
  supportingEvidence: string;
  potentialRootCause: string;
  recommendedInvestigation: string;
  suggestedCorrectiveAction: string;
}

export interface ManagementInsightItem {
  id: string;
  section:
    | 'Top Complaint Trends'
    | 'Products Requiring Attention'
    | 'Recurring Categories'
    | 'Resolution Performance'
    | 'Customer Outcome Risks'
    | 'Fair Value Triggers'
    | 'Root Cause Priorities'
    | 'Data Quality Concerns'
    | 'Recommended Actions';
  title: string;
  priorityLevel: 'High' | 'Medium' | 'Advisory';
  whatHappened: string;
  supportingEvidence: string;
  whyItMatters: string;
  whatToInvestigate: string;
  recommendedAction: string;
  kpiToMonitor: string;
}

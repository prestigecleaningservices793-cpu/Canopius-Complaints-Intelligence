/**
 * Deterministic Synthetic Dataset Generator for Canopius Complaints Intelligence.
 *
 * IMPORTANT: All generated rows are simulated learning data designed to model
 * realistic insurance complaints, workflow events, products, and customer feedback.
 * Includes controlled data-quality anomalies to validate governance workflows.
 */

function createSeededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function formatDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(base: Date, days: number): Date {
  const next = new Date(base.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: Array<Record<string, string | number | boolean>>): string {
  const lines = [headers.join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCsvCell(row[h] ?? '')).join(','));
  }
  return lines.join('\n');
}

export interface SampleCsvBundle {
  complaintsCsv: string;
  eventsCsv: string;
  productsCsv: string;
  feedbackCsv: string;
}

export function generateSampleCsvBundle(): SampleCsvBundle {
  const rand = createSeededRandom(20261130);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
  const pickWeighted = <T,>(items: Array<{ item: T; weight: number }>): T => {
    const total = items.reduce((acc, i) => acc + i.weight, 0);
    let r = rand() * total;
    for (const entry of items) {
      r -= entry.weight;
      if (r <= 0) return entry.item;
    }
    return items[items.length - 1].item;
  };

  // Reference end date aligned with platform reporting window (2026-11-30)
  const referenceEnd = new Date('2026-11-28T00:00:00Z');
  const windowStart = new Date('2025-12-01T00:00:00Z');
  const totalWindowDays = Math.floor((referenceEnd.getTime() - windowStart.getTime()) / (1000 * 60 * 60 * 24));

  const products = [
    {
      product_id: 'PRD-101',
      product_name: 'Commercial Property Elite',
      product_category: 'Property',
      product_group: 'Commercial Lines',
      customer_segment: 'Mid-Market Commercial',
      product_start_date: '2021-03-15',
      product_status: 'Active',
      annual_premium: 4250000,
      policy_count: 1850,
    },
    {
      product_id: 'PRD-102',
      product_name: 'Motor Fleet Cover',
      product_category: 'Motor',
      product_group: 'Commercial Lines',
      customer_segment: 'SME & Fleet Operators',
      product_start_date: '2020-07-01',
      product_status: 'Active',
      annual_premium: 3680000,
      policy_count: 1420,
    },
    {
      product_id: 'PRD-103',
      product_name: 'Homeowner Premier',
      product_category: 'Personal Property',
      product_group: 'Personal Lines',
      customer_segment: 'High-Value Retail',
      product_start_date: '2019-11-01',
      product_status: 'Active',
      annual_premium: 2940000,
      policy_count: 3400,
    },
    {
      product_id: 'PRD-104',
      product_name: 'Cyber Risk Shield',
      product_category: 'Cyber & Tech',
      product_group: 'Specialty Lines',
      customer_segment: 'Enterprise & Tech',
      product_start_date: '2022-01-10',
      product_status: 'Active',
      annual_premium: 5120000,
      policy_count: 1180,
    },
    {
      product_id: 'PRD-105',
      product_name: 'Marine Cargo Protect',
      product_category: 'Marine & Transit',
      product_group: 'Specialty Lines',
      customer_segment: 'Global Logistics',
      product_start_date: '2018-05-20',
      product_status: 'Active',
      annual_premium: 3910000,
      policy_count: 960,
    },
    {
      product_id: 'PRD-106',
      product_name: 'Professional Indemnity Pro',
      product_category: 'Casualty & Financial',
      product_group: 'Specialty Lines',
      customer_segment: 'Advisory & Legal Firms',
      product_start_date: '2020-02-12',
      product_status: 'Active',
      annual_premium: 4480000,
      policy_count: 1620,
    },
    {
      product_id: 'PRD-107',
      product_name: 'SME Business Package',
      product_category: 'Commercial Combined',
      product_group: 'Commercial Lines',
      customer_segment: 'Small Business Retail',
      product_start_date: '2021-09-01',
      product_status: 'Active',
      annual_premium: 2610000,
      policy_count: 2750,
    },
    {
      product_id: 'PRD-108',
      product_name: 'Travel & Medical Group',
      product_category: 'Accident & Health',
      product_group: 'Personal Lines',
      customer_segment: 'Corporate & Retail Travel',
      product_start_date: '2022-06-15',
      product_status: 'Under Review',
      annual_premium: 1750000,
      policy_count: 2150,
    },
    {
      product_id: 'PRD-109',
      product_name: 'Energy & Offshore Liability',
      product_category: 'Energy & Marine',
      product_group: 'Specialty Lines',
      customer_segment: 'Industrial & Energy',
      product_start_date: '2019-04-01',
      product_status: 'Active',
      annual_premium: 6300000,
      policy_count: 540,
    },
    {
      product_id: 'PRD-110',
      product_name: 'Landlord & Let Property',
      product_category: 'Personal Property',
      product_group: 'Personal Lines',
      customer_segment: 'Retail Landlords',
      product_start_date: '2023-01-18',
      product_status: 'Active',
      annual_premium: 1920000,
      policy_count: 1980,
    },
  ];

  const categories = [
    {
      cat: 'Claims Handling Delays',
      subs: ['Loss Adjuster Delay', 'Slow Settlement Payment', 'Incomplete Claim Assessment', 'Third-Party Repair Wait'],
      root: 'Claims Triage Bottleneck',
      weight: 28,
    },
    {
      cat: 'Policy Administration & Renewals',
      subs: ['Renewal Pricing Dispute', 'Mid-Term Adjustment Error', 'Policy Documentation Delay', 'Cancellation Processing Delay'],
      root: 'Policy Admin System Sync',
      weight: 20,
    },
    {
      cat: 'Communication & Service Quality',
      subs: ['Unreturned Call or Email', 'Unclear Claim Status Update', 'Inconsistent Handler Advice', 'Tone of Correspondence'],
      root: 'Communication Cadence Gap',
      weight: 19,
    },
    {
      cat: 'Coverage & Wordings Dispute',
      subs: ['Exclusion Interpretation', 'Sub-Limit Clarity', 'Excess / Deductible Dispute', 'Underwriting Condition Dispute'],
      root: 'Policy Wording Ambiguity',
      weight: 15,
    },
    {
      cat: 'Billing & Premium Collection',
      subs: ['Direct Debit Discrepancy', 'Refund Processing Delay', 'Broker Commission Reconciliation', 'Duplicate Invoice'],
      root: 'Billing Reconciliation Lag',
      weight: 10,
    },
    {
      cat: 'Sales & Product Fair Value',
      subs: ['Add-On Suitability Query', 'Cover Expectation Mismatch', 'Renewal Value Concern'],
      root: 'Product Disclosure Alignment',
      weight: 8,
    },
  ];

  const regions = [
    { item: 'London & South East', weight: 32 },
    { item: 'UK Regional', weight: 26 },
    { item: 'Continental Europe', weight: 16 },
    { item: 'North America', weight: 14 },
    { item: 'Asia-Pacific', weight: 12 },
  ];

  const teams = [
    'Complex Claims Unit',
    'Retail Claims Operations',
    'Policy Services Team',
    'Specialty Underwriting Support',
    'Customer Relations Hub',
    'Credit Control & Billing',
  ];

  const priorities = [
    { item: 'Low', weight: 22 },
    { item: 'Medium', weight: 46 },
    { item: 'High', weight: 24 },
    { item: 'Critical', weight: 8 },
  ];

  const stages = [
    { stage: 'Intake & Registration', role: 'Complaints Coordinator' },
    { stage: 'Initial Acknowledgement', role: 'Case Handler' },
    { stage: 'Investigation & Evidence Review', role: 'Senior Investigator' },
    { stage: 'Technical / Underwriting Referral', role: 'Technical Specialist' },
    { stage: 'Final Response Drafting', role: 'Resolution Manager' },
    { stage: 'Closure & Redress Settlement', role: 'Quality Assurance Officer' },
  ];

  const complaintsRows: Array<Record<string, string | number | boolean>> = [];
  const eventsRows: Array<Record<string, string | number | boolean>> = [];
  const feedbackRows: Array<Record<string, string | number | boolean>> = [];

  const totalBaseComplaints = 236;
  let eventSeq = 1001;
  let feedbackSeq = 5001;

  for (let i = 1; i <= totalBaseComplaints; i++) {
    const complaintId = `CMP-${String(2026000 + i)}`;

    // Bias slightly higher complaint volume in recent 4 months to surface realistic upward trends
    const recencyBias = rand() < 0.44 ? 0.62 + rand() * 0.38 : rand();
    const dayOffset = Math.min(totalWindowDays, Math.floor(recencyBias * totalWindowDays));
    const receivedDate = addDays(windowStart, dayOffset);

    // Certain products (Motor Fleet Cover PRD-102, Travel & Medical Group PRD-108, Cyber Risk Shield PRD-104)
    // intentionally carry higher complaint density or recent trend spikes for Fair Value watchlist realism
    const product = pickWeighted([
      { item: products[0], weight: 12 },
      { item: products[1], weight: dayOffset > 220 ? 22 : 13 }, // Motor Fleet spike
      { item: products[2], weight: 9 },
      { item: products[3], weight: 13 }, // Cyber
      { item: products[4], weight: 8 },
      { item: products[5], weight: 10 },
      { item: products[6], weight: 11 },
      { item: products[7], weight: dayOffset > 200 ? 19 : 11 }, // Travel & Medical Under Review
      { item: products[8], weight: 6 },
      { item: products[9], weight: 8 },
    ]);

    // Bias Travel & Motor toward Claims Handling & Communication / Coverage disputes
    let catSpec = pickWeighted(categories.map((c) => ({ item: c, weight: c.weight })));
    if (product.product_id === 'PRD-108' && rand() < 0.55) {
      catSpec = categories[3]; // Coverage & Wordings Dispute
    } else if (product.product_id === 'PRD-102' && rand() < 0.5) {
      catSpec = categories[0]; // Claims Handling Delays
    }

    const subcat = pick(catSpec.subs);
    const region = pickWeighted(regions);
    const priority = pickWeighted(priorities);
    const assignedTeam =
      catSpec.cat === 'Claims Handling Delays'
        ? pick(['Complex Claims Unit', 'Retail Claims Operations'])
        : catSpec.cat === 'Billing & Premium Collection'
          ? 'Credit Control & Billing'
          : catSpec.cat === 'Coverage & Wordings Dispute'
            ? pick(['Specialty Underwriting Support', 'Complex Claims Unit'])
            : pick(teams);

    const targetDays = priority === 'Critical' ? 15 : priority === 'High' ? 25 : 40;

    // Older complaints are mostly resolved; very recent ones may be open/in-progress
    const daysSinceReceived = Math.floor(
      (referenceEnd.getTime() - receivedDate.getTime()) / (1000 * 60 * 60 * 24)
    );

    const ackLag = Math.floor(1 + rand() * (priority === 'Critical' ? 2 : 5));
    const ackDate = addDays(receivedDate, ackLag);
    const ackValid = ackDate <= referenceEnd;

    let status: string;
    if (daysSinceReceived > 50) {
      status = rand() < 0.92 ? 'Resolved' : rand() < 0.5 ? 'Escalated' : 'In Progress';
    } else if (daysSinceReceived > 18) {
      status = rand() < 0.68 ? 'Resolved' : pick(['In Progress', 'Pending Evidence', 'Escalated']);
    } else {
      status = rand() < 0.28 ? 'Resolved' : pick(['Open', 'In Progress', 'Pending Evidence']);
    }

    const isResolved = status === 'Resolved' || status === 'Closed';
    let resolutionDays = '';
    let resolvedDateStr = '';
    let outcome = 'Pending';

    if (isResolved) {
      // Introduce realistic delays for Complex Claims Unit & Coverage disputes
      const baseRes =
        assignedTeam === 'Complex Claims Unit'
          ? 18 + rand() * 32
          : catSpec.cat === 'Communication & Service Quality'
            ? 7 + rand() * 18
            : 10 + rand() * 28;
      const calcDays = Math.max(2, Math.min(daysSinceReceived, Math.round(baseRes)));
      resolutionDays = String(calcDays);
      resolvedDateStr = formatDate(addDays(receivedDate, calcDays));

      if (product.product_id === 'PRD-108' || product.product_id === 'PRD-102') {
        outcome = pickWeighted([
          { item: 'Upheld', weight: 38 },
          { item: 'Partially Upheld', weight: 28 },
          { item: 'Not Upheld', weight: 26 },
          { item: 'Withdrawn', weight: 8 },
        ]);
      } else {
        outcome = pickWeighted([
          { item: 'Upheld', weight: 26 },
          { item: 'Partially Upheld', weight: 24 },
          { item: 'Not Upheld', weight: 40 },
          { item: 'Withdrawn', weight: 10 },
        ]);
      }
    }

    const escalated =
      status === 'Escalated' ||
      (priority === 'Critical' && rand() < 0.45) ||
      (isResolved && Number(resolutionDays) > targetDays && rand() < 0.4);
    const reopened = isResolved && rand() < (catSpec.cat === 'Claims Handling Delays' ? 0.14 : 0.07);

    const compensation =
      outcome === 'Upheld'
        ? Math.round((150 + rand() * 1450) / 10) * 10
        : outcome === 'Partially Upheld'
          ? Math.round((75 + rand() * 525) / 10) * 10
          : 0;

    complaintsRows.push({
      complaint_id: complaintId,
      date_received: formatDate(receivedDate),
      date_acknowledged: ackValid ? formatDate(ackDate) : '',
      date_resolved: resolvedDateStr,
      product_id: product.product_id,
      product_name: product.product_name,
      product_category: product.product_category,
      complaint_category: catSpec.cat,
      complaint_subcategory: subcat,
      complaint_description: `${subcat} reported on ${product.product_name} (${region}).`,
      region,
      priority,
      complaint_status: status,
      complaint_outcome: outcome,
      assigned_team: assignedTeam,
      resolution_target_days: targetDays,
      resolution_days: resolutionDays,
      escalated: escalated ? 'Yes' : 'No',
      reopened: reopened ? 'Yes' : 'No',
      root_cause_category: catSpec.root,
      compensation_amount: compensation,
    });

    // Generate 2 to 5 workflow events per complaint
    const stageCount = isResolved ? Math.min(6, 3 + Math.floor(rand() * 4)) : 1 + Math.floor(rand() * 3);
    let runningDay = 0;
    for (let s = 0; s < stageCount; s++) {
      const stageDef = stages[Math.min(s, stages.length - 1)];
      const stepLag = s === 0 ? 0 : Math.max(1, Math.floor(1 + rand() * 7));
      runningDay += stepLag;
      const evDate = addDays(receivedDate, Math.min(runningDay, Math.max(0, daysSinceReceived)));
      const waitHours =
        stageDef.stage === 'Investigation & Evidence Review' || stageDef.stage === 'Technical / Underwriting Referral'
          ? Math.round(28 + rand() * 110)
          : Math.round(6 + rand() * 36);
      const handoffs = stageDef.stage === 'Technical / Underwriting Referral' ? 2 + Math.floor(rand() * 3) : Math.floor(rand() * 2);

      eventsRows.push({
        event_id: `EVT-${eventSeq++}`,
        complaint_id: complaintId,
        event_date: formatDate(evDate),
        workflow_stage: stageDef.stage,
        responsible_team: s === 3 ? 'Specialty Underwriting Support' : assignedTeam,
        responsible_role: stageDef.role,
        event_status: s === stageCount - 1 && !isResolved ? 'In Progress' : 'Completed',
        waiting_time_hours: waitHours,
        handoff_count: handoffs,
      });
    }

    // Generate feedback for ~72% of resolved complaints
    if (isResolved && rand() < 0.72) {
      const fbDate = addDays(new Date(`${resolvedDateStr}T00:00:00Z`), Math.floor(1 + rand() * 8));
      let score = 4;
      if (product.product_id === 'PRD-108' || product.product_id === 'PRD-102') {
        score = pickWeighted([
          { item: 1, weight: 18 },
          { item: 2, weight: 28 },
          { item: 3, weight: 28 },
          { item: 4, weight: 18 },
          { item: 5, weight: 8 },
        ]);
      } else if (outcome === 'Not Upheld') {
        score = pickWeighted([
          { item: 1, weight: 12 },
          { item: 2, weight: 20 },
          { item: 3, weight: 32 },
          { item: 4, weight: 24 },
          { item: 5, weight: 12 },
        ]);
      } else {
        score = pickWeighted([
          { item: 1, weight: 6 },
          { item: 2, weight: 14 },
          { item: 3, weight: 24 },
          { item: 4, weight: 34 },
          { item: 5, weight: 22 },
        ]);
      }

      const theme =
        score <= 2
          ? pick(['Slow Resolution Speed', 'Lack of Proactive Updates', 'Outcome Fairness Concern', 'Policy Wording Clarity'])
          : score === 3
            ? pick(['Acceptable Resolution', 'Communication Could Be Faster', 'Clear Final Letter'])
            : pick(['Helpful Handler', 'Timely Settlement', 'Clear Explanation']);

      const commentMap: Record<string, string> = {
        'Slow Resolution Speed': 'Claim investigation took longer than expected with multiple follow-ups needed.',
        'Lack of Proactive Updates': 'Had to chase twice for status updates between assessment stages.',
        'Outcome Fairness Concern': 'Disappointed that policy sub-limit was not highlighted more clearly at renewal.',
        'Policy Wording Clarity': 'Wording around exclusions required repeated clarification.',
        'Acceptable Resolution': 'Issue was resolved within expectations once escalated to a senior handler.',
        'Communication Could Be Faster': 'Final outcome was fair, though earlier acknowledgement updates would help.',
        'Clear Final Letter': 'Decision rationale was clearly laid out even though settlement was partial.',
        'Helpful Handler': 'Handler took ownership and kept me informed throughout.',
        'Timely Settlement': 'Redress payment was issued promptly after agreement.',
        'Clear Explanation': 'Transparent explanation of policy terms and next steps.',
      };

      feedbackRows.push({
        feedback_id: `FDB-${feedbackSeq++}`,
        complaint_id: complaintId,
        feedback_date: formatDate(fbDate > referenceEnd ? referenceEnd : fbDate),
        satisfaction_score: score,
        feedback_theme: theme,
        customer_comment: commentMap[theme] || 'Simulated customer survey response.',
      });
    }
  }

  // Inject controlled data quality anomalies to verify Tab 5 Data Quality detection
  // 1. Duplicate complaint_id
  complaintsRows.push({
    ...complaintsRows[4],
    complaint_description: 'Duplicate import row detected in simulated batch.',
  });
  // 2. Unmatched product_id
  complaintsRows.push({
    complaint_id: 'CMP-2026901',
    date_received: '2026-10-12',
    date_acknowledged: '2026-10-14',
    date_resolved: '2026-10-28',
    product_id: 'PRD-999',
    product_name: 'Legacy Cargo Rider',
    product_category: 'Marine & Transit',
    complaint_category: 'Claims Handling Delays',
    complaint_subcategory: 'Slow Settlement Payment',
    complaint_description: 'Simulated record with unmatched product ID for governance verification.',
    region: 'London & South East',
    priority: 'Medium',
    complaint_status: 'Resolved',
    complaint_outcome: 'Upheld',
    assigned_team: 'Complex Claims Unit',
    resolution_target_days: 40,
    resolution_days: 16,
    escalated: 'No',
    reopened: 'No',
    root_cause_category: 'Claims Triage Bottleneck',
    compensation_amount: 350,
  });
  // 3. Invalid date & missing category
  complaintsRows.push({
    complaint_id: 'CMP-2026902',
    date_received: '2026-13-45',
    date_acknowledged: '2026-10-19',
    date_resolved: '',
    product_id: 'PRD-101',
    product_name: 'Commercial Property Elite',
    product_category: 'Property',
    complaint_category: '',
    complaint_subcategory: 'Unclassified',
    complaint_description: 'Simulated malformed date and missing category record.',
    region: 'UK Regional',
    priority: 'High',
    complaint_status: 'Open',
    complaint_outcome: 'Pending',
    assigned_team: 'Policy Services Team',
    resolution_target_days: 25,
    resolution_days: '',
    escalated: 'No',
    reopened: 'No',
    root_cause_category: 'Unclassified',
    compensation_amount: 0,
  });
  // 4. Resolved status missing resolution date/days & invalid status test on next row
  complaintsRows.push({
    complaint_id: 'CMP-2026903',
    date_received: '2026-09-20',
    date_acknowledged: '2026-09-21',
    date_resolved: '',
    product_id: 'PRD-103',
    product_name: 'Homeowner Premier',
    product_category: 'Personal Property',
    complaint_category: 'Communication & Service Quality',
    complaint_subcategory: 'Unreturned Call or Email',
    complaint_description: 'Simulated incomplete resolution record missing date_resolved.',
    region: 'UK Regional',
    priority: 'Low',
    complaint_status: 'Resolved',
    complaint_outcome: 'Not Upheld',
    assigned_team: 'Customer Relations Hub',
    resolution_target_days: 40,
    resolution_days: '',
    escalated: 'No',
    reopened: 'No',
    root_cause_category: 'Communication Cadence Gap',
    compensation_amount: 0,
  });
  // 5. Invalid status value
  complaintsRows.push({
    complaint_id: 'CMP-2026904',
    date_received: '2026-11-04',
    date_acknowledged: '2026-11-05',
    date_resolved: '',
    product_id: 'PRD-104',
    product_name: 'Cyber Risk Shield',
    product_category: 'Cyber & Tech',
    complaint_category: 'Policy Administration & Renewals',
    complaint_subcategory: 'Renewal Pricing Dispute',
    complaint_description: 'Simulated record with non-standard status value.',
    region: 'North America',
    priority: 'Medium',
    complaint_status: 'On Hold - Legacy',
    complaint_outcome: 'Pending',
    assigned_team: 'Policy Services Team',
    resolution_target_days: 40,
    resolution_days: '',
    escalated: 'No',
    reopened: 'No',
    root_cause_category: 'Policy Admin System Sync',
    compensation_amount: 0,
  });

  const complaintHeaders = [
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
  ];

  const eventHeaders = [
    'event_id',
    'complaint_id',
    'event_date',
    'workflow_stage',
    'responsible_team',
    'responsible_role',
    'event_status',
    'waiting_time_hours',
    'handoff_count',
  ];

  const productHeaders = [
    'product_id',
    'product_name',
    'product_category',
    'product_group',
    'customer_segment',
    'product_start_date',
    'product_status',
    'annual_premium',
    'policy_count',
  ];

  const feedbackHeaders = [
    'feedback_id',
    'complaint_id',
    'feedback_date',
    'satisfaction_score',
    'feedback_theme',
    'customer_comment',
  ];

  return {
    complaintsCsv: toCsv(complaintHeaders, complaintsRows),
    eventsCsv: toCsv(eventHeaders, eventsRows),
    productsCsv: toCsv(productHeaders, products),
    feedbackCsv: toCsv(feedbackHeaders, feedbackRows),
  };
}

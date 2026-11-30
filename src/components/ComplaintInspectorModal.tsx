import React from 'react';
import { Clock, MessageSquare, Package, X } from 'lucide-react';
import { EnrichedComplaint } from '../types/complaints';

interface ComplaintInspectorModalProps {
  complaint: EnrichedComplaint | null;
  onClose: () => void;
}

export const ComplaintInspectorModal: React.FC<ComplaintInspectorModalProps> = ({
  complaint,
  onClose,
}) => {
  if (!complaint) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Inspect Complaint ${complaint.complaint_id}`}
      className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/60"
    >
      <div className="w-full max-w-2xl h-full overflow-y-auto bg-white dark:bg-[#111C33] border-l border-slate-200 dark:border-slate-800 p-6 flex flex-col gap-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <span className="font-mono font-semibold text-[#E50070]">{complaint.complaint_id}</span>
              <span aria-hidden="true">·</span>
              <span>{complaint.region}</span>
              <span aria-hidden="true">·</span>
              <span>{complaint.priority} Priority</span>
            </div>
            <h2 className="text-lg font-bold text-[#101B35] dark:text-white mt-1">
              {complaint.complaint_category} — {complaint.complaint_subcategory}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Inspector"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <div className="text-slate-500 dark:text-slate-400">Status</div>
            <div className="font-semibold text-[#101B35] dark:text-white mt-0.5">
              {complaint.complaint_status}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Outcome</div>
            <div className="font-semibold text-[#101B35] dark:text-white mt-0.5">
              {complaint.complaint_outcome}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Assigned Team</div>
            <div className="font-semibold text-[#101B35] dark:text-white mt-0.5">
              {complaint.assigned_team}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Date Received</div>
            <div className="font-mono tabular-nums font-medium mt-0.5">
              {complaint.date_received ?? 'Missing'}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Date Acknowledged</div>
            <div className="font-mono tabular-nums font-medium mt-0.5">
              {complaint.date_acknowledged ?? 'Pending'}
              {complaint.acknowledgement_days !== null && ` (${complaint.acknowledgement_days}d)`}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Date Resolved</div>
            <div className="font-mono tabular-nums font-medium mt-0.5">
              {complaint.date_resolved ?? 'Unresolved'}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Resolution vs Target</div>
            <div className="font-mono tabular-nums font-semibold mt-0.5">
              {complaint.elapsedDays !== null ? `${complaint.elapsedDays}d` : 'N/A'} /{' '}
              {complaint.resolution_target_days !== null ? `${complaint.resolution_target_days}d` : 'N/A'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {complaint.targetPerformance}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Escalated / Reopened</div>
            <div className="font-medium mt-0.5">
              {complaint.escalated ? 'Escalated' : 'Standard'} · {complaint.reopened ? 'Reopened' : 'Not Reopened'}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Redress / Compensation</div>
            <div className="font-mono tabular-nums font-semibold mt-0.5">
              {complaint.compensation_amount !== null ? `£${complaint.compensation_amount.toLocaleString()}` : 'N/A'}
            </div>
          </div>
        </div>

        {/* Description & Root Cause */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
          <div className="font-semibold text-[#101B35] dark:text-white">Case Summary & Root Cause Tag</div>
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            {complaint.complaint_description || 'No narrative description recorded.'}
          </p>
          <div className="text-slate-500 dark:text-slate-400">
            Root cause category: <span className="font-medium text-[#101B35] dark:text-slate-200">{complaint.root_cause_category}</span>
          </div>
        </div>

        {/* Joined Product Context */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
          <div className="font-semibold text-[#101B35] dark:text-white flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-[#E50070]" />
            Linked Insurance Product ({complaint.product_id})
          </div>
          {complaint.product ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-slate-600 dark:text-slate-300">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Product</span>
                <span className="font-medium text-[#101B35] dark:text-white">{complaint.product.product_name}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Group / Segment</span>
                <span>{complaint.product.product_group} · {complaint.product.customer_segment}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Policies / Status</span>
                <span className="tabular-nums">
                  {complaint.product.policy_count?.toLocaleString() ?? 'N/A'} · {complaint.product.product_status}
                </span>
              </div>
            </div>
          ) : (
            <div className="text-amber-700 dark:text-amber-400">
              No matching product record found in insurance_products.csv for {complaint.product_id}.
            </div>
          )}
        </div>

        {/* Joined Customer Feedback */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
          <div className="font-semibold text-[#101B35] dark:text-white flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-[#E50070]" />
            Customer Feedback Response
          </div>
          {complaint.feedback ? (
            <div className="space-y-1.5 text-slate-600 dark:text-slate-300">
              <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 tabular-nums">
                <span className="font-semibold text-[#101B35] dark:text-white">
                  Score: {complaint.feedback.satisfaction_score ?? 'N/A'} / 5
                </span>
                <span aria-hidden="true">·</span>
                <span>Theme: {complaint.feedback.feedback_theme}</span>
                <span aria-hidden="true">·</span>
                <span>Date: {complaint.feedback.feedback_date ?? 'N/A'}</span>
              </div>
              <p className="italic text-slate-700 dark:text-slate-200">
                "{complaint.feedback.customer_comment || 'No verbatim comment supplied.'}"
              </p>
            </div>
          ) : (
            <div className="text-slate-500 dark:text-slate-400">
              No linked survey response recorded in customer_feedback.csv.
            </div>
          )}
        </div>

        {/* Workflow History Timeline */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <div className="font-semibold text-[#101B35] dark:text-white flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#E50070]" />
              Workflow History ({complaint.events.length} events)
            </div>
            <div className="text-slate-500 dark:text-slate-400 tabular-nums">
              Total wait: {complaint.totalWaitingHours}h · Handoffs: {complaint.totalHandoffs}
            </div>
          </div>

          {complaint.events.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No workflow events joined for this complaint ID.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
              {complaint.events.map((ev) => (
                <div key={ev.event_id} className="p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#101B35] dark:text-white">
                      {ev.workflow_stage}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                      {ev.responsible_team} · {ev.responsible_role} · Status: {ev.event_status}
                    </div>
                  </div>
                  <div className="text-left sm:text-right font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-300 shrink-0">
                    <div>{ev.event_date ?? 'No Date'}</div>
                    <div className="text-slate-500 dark:text-slate-400">
                      Wait {ev.waiting_time_hours ?? 0}h · {ev.handoff_count ?? 0} handoff(s)
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

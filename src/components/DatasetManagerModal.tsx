import React from 'react';
import { AlertCircle, CheckCircle2, Database, Download, FileSpreadsheet, RefreshCw, Upload, X } from 'lucide-react';
import { DatasetKey, DatasetLoadState } from '../types/complaints';
import { REQUIRED_COLUMNS } from '../engine/dataProcessor';

interface DatasetManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  datasetStates: Record<DatasetKey, DatasetLoadState>;
  onUploadFile: (key: DatasetKey, file: File) => void;
  onLoadSampleBundle: () => void;
  onClearDataset: (key: DatasetKey) => void;
  onDownloadSampleCsv: (key: DatasetKey) => void;
}

const DATASET_META: Array<{ key: DatasetKey; filename: string; joinKey: string; description: string }> = [
  {
    key: 'complaints',
    filename: 'complaints.csv',
    joinKey: 'Primary key: complaint_id · Foreign key: product_id',
    description: 'Core complaint records, dates, categories, outcomes, SLA targets, and compensation.',
  },
  {
    key: 'events',
    filename: 'complaint_events.csv',
    joinKey: 'Joined on: complaint_id',
    description: 'Chronological workflow stages, waiting hours, responsible roles, and handoff counts.',
  },
  {
    key: 'products',
    filename: 'insurance_products.csv',
    joinKey: 'Joined on: product_id',
    description: 'Insurance product catalogue, customer segments, annual premium, and policy counts.',
  },
  {
    key: 'feedback',
    filename: 'customer_feedback.csv',
    joinKey: 'Joined on: complaint_id',
    description: 'Post-resolution customer satisfaction scores (1–5), themes, and qualitative comments.',
  },
];

export const DatasetManagerModal: React.FC<DatasetManagerModalProps> = ({
  isOpen,
  onClose,
  datasetStates,
  onUploadFile,
  onLoadSampleBundle,
  onClearDataset,
  onDownloadSampleCsv,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Dataset Upload and Schema Governance"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
    >
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 shadow-xl">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-[#101B35] dark:text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-[#E50070]" />
              CSV Dataset Manager & Schema Validation
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Upload any of the four connected CSV datasets independently. Invalid uploads preserve the last valid dataset.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Dataset Manager"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              All sample datasets are synthetic learning records generated locally in your browser.
            </div>
            <button
              type="button"
              onClick={onLoadSampleBundle}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#101B35] dark:bg-[#E50070] text-white text-xs font-semibold hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reload All 4 Simulated Datasets
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {DATASET_META.map((meta) => {
              const state = datasetStates[meta.key];
              const reqCols = REQUIRED_COLUMNS[meta.key];

              return (
                <div
                  key={meta.key}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3 bg-slate-50/50 dark:bg-[#0F172A]/60"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <FileSpreadsheet className="w-4 h-4 text-[#E50070] shrink-0" />
                          <span className="text-sm font-semibold text-[#101B35] dark:text-white font-mono">
                            {meta.filename}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                          {meta.joinKey}
                        </div>
                      </div>

                      <div className="text-right text-xs tabular-nums">
                        {state.loaded ? (
                          <span className="inline-flex items-center gap-1 text-[#16A34A] dark:text-[#4ADE80] font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Loaded ({state.rowCount})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#D97706] dark:text-[#F58220] font-medium">
                            <AlertCircle className="w-3.5 h-3.5" />
                            Not Loaded
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                      {meta.description}
                    </p>

                    <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                      Source: {state.loaded ? state.fileName : 'None'}
                      {state.loaded && (
                        <>
                          {' '}· {state.isSample ? 'Simulated Learning Data' : 'User CSV Upload'} · {state.validCount} valid
                        </>
                      )}
                    </div>

                    {state.error && (
                      <div className="mt-2.5 p-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                        {state.error}
                      </div>
                    )}

                    <details className="mt-2.5">
                      <summary className="text-[11px] font-medium text-slate-500 dark:text-slate-400 cursor-pointer hover:text-[#101B35] dark:hover:text-slate-200">
                        Required columns ({reqCols.length})
                      </summary>
                      <div className="mt-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 leading-relaxed break-words">
                        {reqCols.join(', ')}
                      </div>
                    </details>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E50070] text-white text-xs font-semibold cursor-pointer hover:bg-[#c80062] transition-colors whitespace-nowrap shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      Upload CSV
                      <input
                        type="file"
                        accept=".csv,text/csv"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            onUploadFile(meta.key, file);
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => onDownloadSampleCsv(meta.key)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Sample CSV
                    </button>

                    {state.loaded && (
                      <button
                        type="button"
                        onClick={() => onClearDataset(meta.key)}
                        className="ml-auto text-xs font-medium text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 transition-colors whitespace-nowrap"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

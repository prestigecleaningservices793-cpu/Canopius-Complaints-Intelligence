import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Database,
  FileCheck2,
  GitBranch,
  Lightbulb,
  Menu,
  Moon,
  RefreshCw,
  Scale,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { ComplaintInspectorModal } from './components/ComplaintInspectorModal';
import { DatasetManagerModal } from './components/DatasetManagerModal';
import { GlobalFilterBar } from './components/GlobalFilterBar';
import {
  buildIntegratedDataset,
  parseComplaintsCsv,
  parseEventsCsv,
  parseFeedbackCsv,
  parseProductsCsv,
  ParsedDatasetResult,
} from './engine/dataProcessor';
import {
  buildFairValueWatchlist,
  buildManagementInsights,
  buildRootCauseAnalysis,
  computeKpis,
  createDefaultFilters,
  filterComplaints,
} from './engine/kpiEngine';
import { generateSampleCsvBundle } from './engine/sampleData';
import { ComplaintsPerformanceTab } from './tabs/ComplaintsPerformanceTab';
import { ExecutiveOverviewTab } from './tabs/ExecutiveOverviewTab';
import { FairValueTab } from './tabs/FairValueTab';
import { ManagementInsightsTab } from './tabs/ManagementInsightsTab';
import { RegulatoryQualityTab } from './tabs/RegulatoryQualityTab';
import { RootCauseTab } from './tabs/RootCauseTab';
import {
  ComplaintEventRecord,
  ComplaintRecord,
  CustomerFeedbackRecord,
  DashboardTab,
  DatasetKey,
  DatasetLoadState,
  EnrichedComplaint,
  GlobalFilters,
  InsuranceProductRecord,
} from './types/complaints';
import { downloadTextFile } from './utils/csvExport';

const NAV_ITEMS: Array<{ id: DashboardTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'executive', label: 'Executive Overview', icon: BarChart3 },
  { id: 'performance', label: 'Complaints Performance', icon: Activity },
  { id: 'fair-value', label: 'Fair Value Assessment', icon: Scale },
  { id: 'root-cause', label: 'Root Cause Analysis', icon: GitBranch },
  { id: 'regulatory', label: 'Regulatory & Data Quality', icon: FileCheck2 },
  { id: 'insights', label: 'Management Insights', icon: Lightbulb },
];

function emptyParsedResult<T>(): ParsedDatasetResult<T> {
  return {
    records: [],
    issues: [],
    totalRows: 0,
    duplicateCount: 0,
    missingValuesCount: 0,
    error: null,
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<DashboardTab>('executive');
  const [isDark, setIsDark] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [datasetModalOpen, setDatasetModalOpen] = useState<boolean>(false);
  const [inspectedComplaint, setInspectedComplaint] = useState<EnrichedComplaint | null>(null);
  const [uploadNotice, setUploadNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Parsed datasets (preserve last valid dataset if a subsequent upload fails)
  const initialBundle = useMemo(() => generateSampleCsvBundle(), []);

  const [complaintsData, setComplaintsData] = useState<ParsedDatasetResult<ComplaintRecord>>(() =>
    parseComplaintsCsv(initialBundle.complaintsCsv)
  );
  const [eventsData, setEventsData] = useState<ParsedDatasetResult<ComplaintEventRecord>>(() =>
    parseEventsCsv(initialBundle.eventsCsv)
  );
  const [productsData, setProductsData] = useState<ParsedDatasetResult<InsuranceProductRecord>>(() =>
    parseProductsCsv(initialBundle.productsCsv)
  );
  const [feedbackData, setFeedbackData] = useState<ParsedDatasetResult<CustomerFeedbackRecord>>(() =>
    parseFeedbackCsv(initialBundle.feedbackCsv)
  );

  const [datasetStates, setDatasetStates] = useState<Record<DatasetKey, DatasetLoadState>>(() => {
    const c = parseComplaintsCsv(initialBundle.complaintsCsv);
    const e = parseEventsCsv(initialBundle.eventsCsv);
    const p = parseProductsCsv(initialBundle.productsCsv);
    const f = parseFeedbackCsv(initialBundle.feedbackCsv);
    const now = new Date().toISOString().slice(0, 10);
    return {
      complaints: {
        key: 'complaints',
        label: 'Complaints',
        fileName: 'complaints.csv (Simulated)',
        loaded: true,
        isSample: true,
        rowCount: c.totalRows,
        validCount: c.records.filter((r) => r.isValidForKpi).length,
        lastUpdated: now,
        error: null,
      },
      events: {
        key: 'events',
        label: 'Workflow Events',
        fileName: 'complaint_events.csv (Simulated)',
        loaded: true,
        isSample: true,
        rowCount: e.totalRows,
        validCount: e.records.length,
        lastUpdated: now,
        error: null,
      },
      products: {
        key: 'products',
        label: 'Insurance Products',
        fileName: 'insurance_products.csv (Simulated)',
        loaded: true,
        isSample: true,
        rowCount: p.totalRows,
        validCount: p.records.length,
        lastUpdated: now,
        error: null,
      },
      feedback: {
        key: 'feedback',
        label: 'Customer Feedback',
        fileName: 'customer_feedback.csv (Simulated)',
        loaded: true,
        isSample: true,
        rowCount: f.totalRows,
        validCount: f.records.length,
        lastUpdated: now,
        error: null,
      },
    };
  });

  const [appliedFilters, setAppliedFilters] = useState<GlobalFilters>(() => createDefaultFilters());

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  // Integrated dataset join & data quality engine
  const { enrichedComplaints, qualitySummary, latestDateIso } = useMemo(
    () =>
      buildIntegratedDataset({
        complaints: complaintsData,
        events: eventsData,
        products: productsData,
        feedback: feedbackData,
      }),
    [complaintsData, eventsData, productsData, feedbackData]
  );

  // Filtered datasets & previous equivalent period
  const { filtered, previousEquivalent, periodLabel, previousPeriodLabel } = useMemo(
    () => filterComplaints(enrichedComplaints, appliedFilters, latestDateIso),
    [enrichedComplaints, appliedFilters, latestDateIso]
  );

  const isAllPeriods = appliedFilters.reportingPeriod === 'all' && !appliedFilters.dateFrom && !appliedFilters.dateTo;

  const kpis = useMemo(
    () => computeKpis(filtered, previousEquivalent, isAllPeriods),
    [filtered, previousEquivalent, isAllPeriods]
  );

  const watchlist = useMemo(
    () => buildFairValueWatchlist(filtered, productsData.records, latestDateIso),
    [filtered, productsData.records, latestDateIso]
  );

  const rootCauses = useMemo(() => buildRootCauseAnalysis(filtered), [filtered]);

  const managementInsights = useMemo(
    () =>
      buildManagementInsights({
        filtered,
        previousEquivalent,
        kpis,
        watchlist,
        rootCauses,
        qualitySummary,
      }),
    [filtered, previousEquivalent, kpis, watchlist, rootCauses, qualitySummary]
  );

  const handleLoadSampleBundle = () => {
    const bundle = generateSampleCsvBundle();
    const c = parseComplaintsCsv(bundle.complaintsCsv);
    const e = parseEventsCsv(bundle.eventsCsv);
    const p = parseProductsCsv(bundle.productsCsv);
    const f = parseFeedbackCsv(bundle.feedbackCsv);
    const now = new Date().toISOString().slice(0, 10);

    setComplaintsData(c);
    setEventsData(e);
    setProductsData(p);
    setFeedbackData(f);
    setAppliedFilters(createDefaultFilters());
    setDatasetStates({
      complaints: {
        key: 'complaints',
        label: 'Complaints',
        fileName: 'complaints.csv (Simulated)',
        loaded: true,
        isSample: true,
        rowCount: c.totalRows,
        validCount: c.records.filter((r) => r.isValidForKpi).length,
        lastUpdated: now,
        error: null,
      },
      events: {
        key: 'events',
        label: 'Workflow Events',
        fileName: 'complaint_events.csv (Simulated)',
        loaded: true,
        isSample: true,
        rowCount: e.totalRows,
        validCount: e.records.length,
        lastUpdated: now,
        error: null,
      },
      products: {
        key: 'products',
        label: 'Insurance Products',
        fileName: 'insurance_products.csv (Simulated)',
        loaded: true,
        isSample: true,
        rowCount: p.totalRows,
        validCount: p.records.length,
        lastUpdated: now,
        error: null,
      },
      feedback: {
        key: 'feedback',
        label: 'Customer Feedback',
        fileName: 'customer_feedback.csv (Simulated)',
        loaded: true,
        isSample: true,
        rowCount: f.totalRows,
        validCount: f.records.length,
        lastUpdated: now,
        error: null,
      },
    });
    setUploadNotice({
      type: 'success',
      text: 'All four simulated learning datasets reloaded and joined.',
    });
  };

  const handleUploadFile = (key: DatasetKey, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const now = new Date().toISOString().slice(0, 10);

      if (key === 'complaints') {
        const parsed = parseComplaintsCsv(text);
        if (parsed.error) {
          setDatasetStates((prev) => ({
            ...prev,
            complaints: { ...prev.complaints, error: parsed.error },
          }));
          setUploadNotice({
            type: 'error',
            text: `Upload rejected for ${file.name}: ${parsed.error} Previous valid dataset preserved.`,
          });
          return;
        }
        setComplaintsData(parsed);
        setAppliedFilters(createDefaultFilters());
        setDatasetStates((prev) => ({
          ...prev,
          complaints: {
            key: 'complaints',
            label: 'Complaints',
            fileName: file.name,
            loaded: true,
            isSample: false,
            rowCount: parsed.totalRows,
            validCount: parsed.records.filter((r) => r.isValidForKpi).length,
            lastUpdated: now,
            error: null,
          },
        }));
        setUploadNotice({
          type: 'success',
          text: `Loaded ${file.name} (${parsed.totalRows} rows) into Complaints.`,
        });
      } else if (key === 'events') {
        const parsed = parseEventsCsv(text);
        if (parsed.error) {
          setDatasetStates((prev) => ({ ...prev, events: { ...prev.events, error: parsed.error } }));
          setUploadNotice({
            type: 'error',
            text: `Upload rejected for ${file.name}: ${parsed.error} Previous valid dataset preserved.`,
          });
          return;
        }
        setEventsData(parsed);
        setDatasetStates((prev) => ({
          ...prev,
          events: {
            key: 'events',
            label: 'Workflow Events',
            fileName: file.name,
            loaded: true,
            isSample: false,
            rowCount: parsed.totalRows,
            validCount: parsed.records.length,
            lastUpdated: now,
            error: null,
          },
        }));
        setUploadNotice({
          type: 'success',
          text: `Loaded ${file.name} (${parsed.totalRows} rows) into Workflow Events.`,
        });
      } else if (key === 'products') {
        const parsed = parseProductsCsv(text);
        if (parsed.error) {
          setDatasetStates((prev) => ({ ...prev, products: { ...prev.products, error: parsed.error } }));
          setUploadNotice({
            type: 'error',
            text: `Upload rejected for ${file.name}: ${parsed.error} Previous valid dataset preserved.`,
          });
          return;
        }
        setProductsData(parsed);
        setDatasetStates((prev) => ({
          ...prev,
          products: {
            key: 'products',
            label: 'Insurance Products',
            fileName: file.name,
            loaded: true,
            isSample: false,
            rowCount: parsed.totalRows,
            validCount: parsed.records.length,
            lastUpdated: now,
            error: null,
          },
        }));
        setUploadNotice({
          type: 'success',
          text: `Loaded ${file.name} (${parsed.totalRows} rows) into Insurance Products.`,
        });
      } else {
        const parsed = parseFeedbackCsv(text);
        if (parsed.error) {
          setDatasetStates((prev) => ({ ...prev, feedback: { ...prev.feedback, error: parsed.error } }));
          setUploadNotice({
            type: 'error',
            text: `Upload rejected for ${file.name}: ${parsed.error} Previous valid dataset preserved.`,
          });
          return;
        }
        setFeedbackData(parsed);
        setDatasetStates((prev) => ({
          ...prev,
          feedback: {
            key: 'feedback',
            label: 'Customer Feedback',
            fileName: file.name,
            loaded: true,
            isSample: false,
            rowCount: parsed.totalRows,
            validCount: parsed.records.length,
            lastUpdated: now,
            error: null,
          },
        }));
        setUploadNotice({
          type: 'success',
          text: `Loaded ${file.name} (${parsed.totalRows} rows) into Customer Feedback.`,
        });
      }
    };
    reader.readAsText(file);
  };

  const handleClearDataset = (key: DatasetKey) => {
    if (key === 'complaints') setComplaintsData(emptyParsedResult());
    if (key === 'events') setEventsData(emptyParsedResult());
    if (key === 'products') setProductsData(emptyParsedResult());
    if (key === 'feedback') setFeedbackData(emptyParsedResult());

    setDatasetStates((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        fileName: 'None',
        loaded: false,
        isSample: false,
        rowCount: 0,
        validCount: 0,
        lastUpdated: null,
        error: null,
      },
    }));
  };

  const handleDownloadSampleCsv = (key: DatasetKey) => {
    const bundle = generateSampleCsvBundle();
    const map: Record<DatasetKey, { name: string; content: string }> = {
      complaints: { name: 'complaints_sample.csv', content: bundle.complaintsCsv },
      events: { name: 'complaint_events_sample.csv', content: bundle.eventsCsv },
      products: { name: 'insurance_products_sample.csv', content: bundle.productsCsv },
      feedback: { name: 'customer_feedback_sample.csv', content: bundle.feedbackCsv },
    };
    downloadTextFile(map[key].name, map[key].content, 'text/csv;charset=utf-8;');
  };

  const anySampleLoaded = Object.values(datasetStates).some((s) => s.loaded && s.isSample);
  const currentTabTitle = NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Executive Overview';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#101B35] text-white">
      {/* Text-Based Wordmark (No fabricated official logo) */}
      <div className="px-5 py-5 border-b border-white/10">
        <div className="text-lg font-bold tracking-tight font-display text-white">CANOPIUS</div>
        <div className="text-[11px] font-medium text-slate-300 mt-0.5">
          Complaints Intelligence
        </div>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Dashboard Sections" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors text-left whitespace-nowrap ${
                active
                  ? 'bg-[#E50070] text-white'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Connected Datasets Status Panel */}
      <div className="px-4 py-4 border-t border-white/10 space-y-3">
        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
          <span>Connected Datasets</span>
          <span className="tabular-nums text-slate-400">
            {Object.values(datasetStates).filter((d) => d.loaded).length}/4
          </span>
        </div>

        <div className="space-y-1.5 text-[11px]">
          {(Object.keys(datasetStates) as DatasetKey[]).map((key) => {
            const st = datasetStates[key];
            return (
              <div key={key} className="flex items-center justify-between gap-2 text-slate-300">
                <span className="truncate">{st.label}</span>
                <span
                  className={`font-mono tabular-nums shrink-0 ${
                    st.loaded ? 'text-[#4ADE80]' : 'text-[#FFC928]'
                  }`}
                >
                  {st.loaded ? `${st.rowCount} rows` : 'Missing'}
                </span>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-2 pt-1">
          <button
            type="button"
            onClick={() => setDatasetModalOpen(true)}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload / Manage CSVs
          </button>

          <button
            type="button"
            onClick={handleLoadSampleBundle}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-white/15 hover:bg-white/10 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reload Sample Data
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F3F4F6] dark:bg-[#0B1222] text-[#101B35] dark:text-slate-100">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full relative z-10">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Close Navigation Menu"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-slate-950/60"
          />
        </div>
      )}

      {/* Main Analytical Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb/Title on left, concise utility controls on right */}
        <header className="sticky top-0 z-30 bg-white dark:bg-[#111C33] border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle Navigation"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[#101B35] dark:text-slate-200"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 truncate">
                <span className="font-semibold text-[#101B35] dark:text-white whitespace-nowrap">
                  Canopius Complaints Intelligence
                </span>
                <span aria-hidden="true">/</span>
                <span className="truncate">{currentTabTitle}</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {anySampleLoaded
                  ? 'Simulated Learning Data · Synthetic insurance records for analytical demonstration only'
                  : 'Custom CSV Workspace · User-supplied datasets'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              aria-label={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-[#101B35] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {isDark ? <Sun className="w-3.5 h-3.5 text-[#FFC928]" /> : <Moon className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>
            </button>

            <button
              type="button"
              onClick={() => setDatasetModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E50070] text-white text-xs font-semibold hover:bg-[#c80062] transition-colors whitespace-nowrap shrink-0"
            >
              <Database className="w-3.5 h-3.5" />
              Manage CSVs
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {uploadNotice && (
            <div
              role="status"
              className={`mb-4 rounded-xl border px-4 py-3 text-xs flex items-center justify-between gap-3 ${
                uploadNotice.type === 'error'
                  ? 'border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200'
                  : 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
              }`}
            >
              <span>{uploadNotice.text}</span>
              <button
                type="button"
                onClick={() => setUploadNotice(null)}
                aria-label="Dismiss message"
                className="text-current opacity-70 hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Missing Required Primary Dataset Empty State */}
          {!datasetStates.complaints.loaded ? (
            <div className="rounded-xl bg-white dark:bg-[#111C33] border border-slate-200 dark:border-slate-800 p-10 text-center max-w-2xl mx-auto my-8 space-y-4">
              <AlertTriangle className="w-9 h-9 text-[#F58220] mx-auto" />
              <h2 className="text-base font-bold text-[#101B35] dark:text-white">
                Primary Dataset Required: complaints.csv
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                No complaints dataset is currently loaded. Upload a valid <code className="font-mono">complaints.csv</code> file (containing <code className="font-mono">complaint_id</code>, <code className="font-mono">date_received</code>, <code className="font-mono">product_id</code>, <code className="font-mono">complaint_category</code>, <code className="font-mono">complaint_status</code>, and SLA fields) or reload the simulated learning datasets to begin analysis.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDatasetModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E50070] text-white text-xs font-semibold hover:bg-[#c80062]"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload complaints.csv
                </button>
                <button
                  type="button"
                  onClick={handleLoadSampleBundle}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Load Simulated Sample Data
                </button>
              </div>
            </div>
          ) : (
            <>
              <GlobalFilterBar
                records={enrichedComplaints}
                appliedFilters={appliedFilters}
                periodLabel={periodLabel}
                onApply={setAppliedFilters}
                onReset={() => setAppliedFilters(createDefaultFilters())}
              />

              {activeTab === 'executive' && (
                <ExecutiveOverviewTab
                  filtered={filtered}
                  kpis={kpis}
                  previousPeriodLabel={previousPeriodLabel}
                  isDark={isDark}
                />
              )}

              {activeTab === 'performance' && (
                <ComplaintsPerformanceTab
                  filtered={filtered}
                  kpis={kpis}
                  previousPeriodLabel={previousPeriodLabel}
                  isDark={isDark}
                  onInspectComplaint={setInspectedComplaint}
                />
              )}

              {activeTab === 'fair-value' && (
                <FairValueTab
                  filtered={filtered}
                  products={productsData.records}
                  watchlist={watchlist}
                  productsLoaded={datasetStates.products.loaded}
                  isDark={isDark}
                />
              )}

              {activeTab === 'root-cause' && (
                <RootCauseTab
                  filtered={filtered}
                  rootCauses={rootCauses}
                  eventsLoaded={datasetStates.events.loaded}
                  isDark={isDark}
                />
              )}

              {activeTab === 'regulatory' && (
                <RegulatoryQualityTab
                  filtered={filtered}
                  kpis={kpis}
                  periodLabel={periodLabel}
                  qualitySummary={qualitySummary}
                  isDark={isDark}
                />
              )}

              {activeTab === 'insights' && (
                <ManagementInsightsTab
                  filtered={filtered}
                  watchlist={watchlist}
                  rootCauses={rootCauses}
                  sufficientData={managementInsights.sufficientData}
                  insufficientReason={managementInsights.insufficientReason}
                  insights={managementInsights.insights}
                />
              )}
            </>
          )}
        </main>
      </div>

      <DatasetManagerModal
        isOpen={datasetModalOpen}
        onClose={() => setDatasetModalOpen(false)}
        datasetStates={datasetStates}
        onUploadFile={handleUploadFile}
        onLoadSampleBundle={handleLoadSampleBundle}
        onClearDataset={handleClearDataset}
        onDownloadSampleCsv={handleDownloadSampleCsv}
      />

      <ComplaintInspectorModal
        complaint={inspectedComplaint}
        onClose={() => setInspectedComplaint(null)}
      />
    </div>
  );
}

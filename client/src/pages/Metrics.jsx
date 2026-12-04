import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import {
  BarChart3,
  FileCheck2,
  ShieldCheck,
  PenTool,
  Briefcase,
  Users,
  Building2,
  Loader2,
  ChevronRight,
  AlertTriangle,
  Clock,
  Truck,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  Activity,
  Download,
  FileSpreadsheet,
  Folder,
  FolderOpen,
  ChevronDown,
  Eye
} from 'lucide-react';
import DocumentViewer from '../components/DocumentViewer';

const INCIDENT_CATEGORIES = [
  { value: 'near_miss', label: 'Near Miss / Close Call' },
  { value: 'first_aid', label: 'First Aid Only (Non-Recordable)' },
  { value: 'medical_aid', label: 'Medical Aid (Recordable)' },
  { value: 'restricted_work', label: 'Restricted / Modified Work (Recordable)' },
  { value: 'lost_time', label: 'Lost-Time Injury (Recordable)' },
  { value: 'mvi', label: 'Motor Vehicle Incident (MVI)' },
  { value: 'fatality', label: 'Fatality (Recordable)' }
];

const CATEGORY_LABELS = Object.fromEntries(INCIDENT_CATEGORIES.map((c) => [c.value, c.label]));

export default function Metrics({ activeDivision }) {
  const { token } = useAuth();
  const [metrics, setMetrics] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [selectedJobNumber, setSelectedJobNumber] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(null); // 'pdf' | 'excel' | null
  const [openDocFolders, setOpenDocFolders] = useState({});
  const [viewingDoc, setViewingDoc] = useState(null);

  // Per-section inline exposure entry state
  const [sectionPeriodDate, setSectionPeriodDate] = useState(new Date().toISOString().slice(0, 10));
  const [sectionJobId, setSectionJobId] = useState('');
  const [sectionInputs, setSectionInputs] = useState({});
  const [savingSectionKey, setSavingSectionKey] = useState(null);

  // Log Hours / KM Modal
  const [showExposureModal, setShowExposureModal] = useState(false);
  const [expForm, setExpForm] = useState({
    jobId: '',
    periodDate: new Date().toISOString().slice(0, 10),
    hoursWorked: '',
    kmDriven: '',
    notes: ''
  });
  const [savingExp, setSavingExp] = useState(false);

  // Log Incident Modal
  const [showIncidentModal, setShowIncidentModal] = useState(false);
  const [incForm, setIncForm] = useState({
    jobId: '',
    incidentDate: new Date().toISOString().slice(0, 10),
    category: 'near_miss',
    lostDays: '0',
    restrictedDays: '0',
    wcbReportable: false,
    description: '',
    correctiveAction: ''
  });
  const [savingInc, setSavingInc] = useState(false);

  const headers = { Authorization: `Bearer ${token}` };

  const loadMetrics = async () => {
    try {
      const params = new URLSearchParams();
      if (selectedJobNumber) params.append('jobNumber', selectedJobNumber);
      if (activeDivision?.id) params.append('divisionId', activeDivision.id);
      if (fromDate) params.append('fromDate', fromDate);
      if (toDate) params.append('toDate', toDate);

      const [mRes, jRes] = await Promise.all([
        fetch(`/api/audits/metrics${params.toString() ? `?${params.toString()}` : ''}`, { headers }),
        fetch('/api/jobs', { headers })
      ]);

      if (mRes.ok) setMetrics(await mRes.json());
      if (jRes.ok) setJobs(await jRes.json());
    } catch (err) {
      console.error('Error loading safety metrics:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMetrics();
  }, [selectedJobNumber, activeDivision?.id, fromDate, toDate, token]);

  const handleSaveExposure = async (e) => {
    e.preventDefault();
    setSavingExp(true);
    try {
      const res = await fetch('/api/audits/exposure', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...expForm,
          divisionId: activeDivision?.id || null
        })
      });
      if (res.ok) {
        setShowExposureModal(false);
        setExpForm({
          jobId: '',
          periodDate: new Date().toISOString().slice(0, 10),
          hoursWorked: '',
          kmDriven: '',
          notes: ''
        });
        await loadMetrics();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Failed to log hours/km');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setSavingExp(false);
    }
  };

  const handleSaveIncident = async (e) => {
    e.preventDefault();
    setSavingInc(true);
    try {
      const res = await fetch('/api/audits/incidents', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...incForm,
          divisionId: activeDivision?.id || null
        })
      });
      if (res.ok) {
        setShowIncidentModal(false);
        setIncForm({
          jobId: '',
          incidentDate: new Date().toISOString().slice(0, 10),
          category: 'near_miss',
          lostDays: '0',
          restrictedDays: '0',
          wcbReportable: false,
          description: '',
          correctiveAction: ''
        });
        await loadMetrics();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Failed to log incident');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setSavingInc(false);
    }
  };

  const handleToggleIncidentStatus = async (inc) => {
    const nextStatus = inc.status === 'closed' ? 'open' : 'closed';
    try {
      const res = await fetch(`/api/audits/incidents/${inc.id}`, {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      });
      if (res.ok) await loadMetrics();
    } catch (err) {
      alert('Error updating status: ' + err.message);
    }
  };

  const handleDeleteExposure = async (id) => {
    if (!window.confirm('Delete this hours/km exposure entry?')) return;
    const res = await fetch(`/api/audits/exposure/${id}`, { method: 'DELETE', headers });
    if (res.ok) await loadMetrics();
  };

  const handleDeleteIncident = async (id) => {
    if (!window.confirm('Delete this incident record?')) return;
    const res = await fetch(`/api/audits/incidents/${id}`, { method: 'DELETE', headers });
    if (res.ok) await loadMetrics();
  };

  const handleSaveSectionExposure = async (sec) => {
    const key = sec.division_id ?? 'general';
    const entry = sectionInputs[key] || {};
    const hoursWorked = Number(entry.hours || 0);
    const kmDriven = Number(entry.km || 0);
    if (hoursWorked <= 0 && kmDriven <= 0) {
      alert('Enter hours worked or kilometres driven for this section.');
      return;
    }
    setSavingSectionKey(key);
    try {
      const res = await fetch('/api/audits/exposure', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          divisionId: sec.division_id,
          jobId: sectionJobId || null,
          periodDate: sectionPeriodDate,
          hoursWorked,
          kmDriven,
          notes: `Section entry: ${sec.division_name}`
        })
      });
      if (res.ok) {
        setSectionInputs((prev) => ({ ...prev, [key]: { hours: '', km: '' } }));
        await loadMetrics();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Failed to save section exposure');
      }
    } catch (err) {
      alert('Error saving section exposure: ' + err.message);
    } finally {
      setSavingSectionKey(null);
    }
  };

  const handleExportReport = async (format) => {
    setExporting(format);
    try {
      const params = new URLSearchParams();
      if (selectedJobNumber) params.append('jobNumber', selectedJobNumber);
      if (activeDivision?.id) params.append('divisionId', activeDivision.id);
      if (fromDate) params.append('fromDate', fromDate);
      if (toDate) params.append('toDate', toDate);

      const url = `/api/audits/metrics/export/${format}${params.toString() ? `?${params.toString()}` : ''}`;
      const res = await fetch(url, { headers });
      if (!res.ok) {
        const text = await res.text();
        let msg = `Failed to export ${format.toUpperCase()} report`;
        try {
          msg = JSON.parse(text).error || msg;
        } catch {
          if (res.status === 404) msg = 'Export route not found (404). Please restart the backend server.';
        }
        alert(msg);
        return;
      }

      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateTag = fromDate || toDate ? `${fromDate || 'start'}_to_${toDate || 'now'}` : new Date().toISOString().slice(0, 10);
      a.href = downloadUrl;
      a.download = `safety_metrics_report_${dateTag}.${format === 'pdf' ? 'pdf' : 'xls'}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      alert('Export error: ' + err.message);
    } finally {
      setExporting(null);
    }
  };

  const docBreakdown = metrics
    ? [
        { label: 'FLHA (Field Level Hazard Assessment)', count: metrics.documents.flha, color: 'bg-amber-500' },
        { label: 'Daily Tailgate Meetings', count: metrics.documents.tailgates, color: 'bg-sky-500' },
        { label: 'Commercial Vehicle Pre-Trips (NSC)', count: metrics.documents.vehicles, color: 'bg-indigo-500' },
        { label: 'Gas Monitor Bump Tests', count: metrics.documents.gasBumps, color: 'bg-emerald-500' },
        { label: 'IIA / Hazard & Near-Miss Cards', count: metrics.documents.iiaCards, color: 'bg-rose-500' },
        { label: 'Safety Site Visits', count: metrics.documents.siteVisits, color: 'bg-teal-500' },
        { label: 'JSA / SWP Resource Sign-Offs', count: metrics.documents.jsaSwpSignoffs, color: 'bg-orange-500' }
      ]
    : [];

  const maxDocCount = Math.max(1, ...docBreakdown.map((d) => d.count));
  const maxDivCount = Math.max(1, ...(metrics?.byDivision || []).map((d) => Number(d.doc_count || 0)));

  return (
    <div className="flex-1 min-w-0 bg-slate-50/40 min-h-full flex flex-col overflow-x-hidden">
      {/* Header */}
      <div className="border-b border-slate-200 px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-amber-500" />
            <span>Canadian Safety Metrics (COR / WCB / ISNetworld)</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Lagging rates (TRIF, LTIF, DART, Severity, MVI per 200,000 hrs / 1M km) &amp; COR/SECOR leading indicators.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!!exporting}
            onClick={() => handleExportReport('pdf')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-semibold rounded-md text-xs transition cursor-pointer disabled:opacity-50"
            title="Export full safety report as PDF for selected dates"
          >
            <Download className="w-3.5 h-3.5 text-rose-600" />
            <span>{exporting === 'pdf' ? 'Exporting...' : 'Export PDF'}</span>
          </button>

          <button
            type="button"
            disabled={!!exporting}
            onClick={() => handleExportReport('excel')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-semibold rounded-md text-xs transition cursor-pointer disabled:opacity-50"
            title="Export full safety report as Excel workbook for selected dates"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>{exporting === 'excel' ? 'Exporting...' : 'Export Excel'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowExposureModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-md text-xs transition cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5 text-sky-600" />
            <span>+ Log Hours / KM</span>
          </button>

          <button
            type="button"
            onClick={() => setShowIncidentModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs transition cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Log Incident / Near-Miss</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="px-4 sm:px-6 py-3 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <select
            value={selectedJobNumber}
            onChange={(e) => setSelectedJobNumber(e.target.value)}
            className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-700 max-w-full sm:max-w-[240px] truncate"
          >
            <option value="">All Jobs</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.job_number}>
                #{j.job_number} — {j.title}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="font-semibold text-[11px] uppercase text-slate-500">From</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2.5 py-1 bg-white border border-slate-200 rounded-md text-xs text-slate-700"
            />
          </label>

          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="font-semibold text-[11px] uppercase text-slate-500">To</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2.5 py-1 bg-white border border-slate-200 rounded-md text-xs text-slate-700"
            />
          </label>

          {(selectedJobNumber || fromDate || toDate) && (
            <button
              onClick={() => {
                setSelectedJobNumber('');
                setFromDate('');
                setToDate('');
              }}
              className="text-xs text-slate-500 hover:text-slate-800 font-medium px-2 py-1 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="p-12 flex items-center justify-center text-slate-400 text-sm gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
          <span>Loading Canadian safety metrics...</span>
        </div>
      ) : !metrics ? (
        <div className="p-12 text-center text-slate-400 text-sm">
          Unable to load safety metrics.
        </div>
      ) : (
        <div className="p-4 sm:p-6 space-y-6 max-w-6xl w-full mx-auto">
          {/* SECTION 1: Canadian Lagging Indicators (200,000-Hr & 1M-KM Base) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Canadian Lagging Rates (200,000-Hour &amp; 1,000,000-KM Base)
              </h2>
              <span className="text-[11px] text-slate-500">
                Exposure: <strong>{metrics.canadianRates.totalHoursWorked.toLocaleString()} hrs</strong> •{' '}
                <strong>{metrics.canadianRates.totalKmDriven.toLocaleString()} km</strong>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
                <div className="text-[11px] font-bold text-slate-500 uppercase">TRIF / TRIR</div>
                <div className={`text-2xl font-black mt-1 ${metrics.canadianRates.trif > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {metrics.canadianRates.trif.toFixed(2)}
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  ({metrics.incidents.totalRecordable} recordables × 200k) ÷ hrs
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
                <div className="text-[11px] font-bold text-slate-500 uppercase">LTIF / LTIR</div>
                <div className={`text-2xl font-black mt-1 ${metrics.canadianRates.ltif > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {metrics.canadianRates.ltif.toFixed(2)}
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  ({metrics.incidents.lostTime} lost-time × 200k) ÷ hrs
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
                <div className="text-[11px] font-bold text-slate-500 uppercase">DART Rate</div>
                <div className="text-2xl font-black text-slate-900 mt-1">
                  {metrics.canadianRates.dartRate.toFixed(2)}
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Days Away / Restricted / Transfer
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
                <div className="text-[11px] font-bold text-slate-500 uppercase">Severity Rate</div>
                <div className="text-2xl font-black text-slate-900 mt-1">
                  {metrics.canadianRates.severityRate.toFixed(2)}
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  {metrics.incidents.lostDays + metrics.incidents.restrictedDays} lost/restr. days
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
                <div className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5 text-slate-400" />
                  <span>MVI Rate</span>
                </div>
                <div className="text-2xl font-black text-slate-900 mt-1">
                  {metrics.canadianRates.mviRate.toFixed(2)}
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  ({metrics.incidents.mvi} MVIs × 1M) ÷ km driven
                </p>
              </div>
            </div>
          </div>

          {/* SECTION 1B: Exposure & Rates Entry Per Section (Division) */}
          {metrics.exposureByDivision && metrics.exposureByDivision.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-sky-600" />
                    <span>Exposure &amp; Rates by Section (Division)</span>
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Enter hours worked and KM driven for each division/section to calculate its TRIF, LTIF, DART, Severity &amp; MVI rates.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <input
                    type="date"
                    value={sectionPeriodDate}
                    onChange={(e) => setSectionPeriodDate(e.target.value)}
                    className="px-2.5 py-1 bg-white border border-slate-200 rounded text-xs text-slate-700"
                    title="Period Date for section entry"
                  />
                  <select
                    value={sectionJobId}
                    onChange={(e) => setSectionJobId(e.target.value)}
                    className="px-2.5 py-1 bg-white border border-slate-200 rounded text-xs text-slate-700 max-w-[180px] truncate"
                  >
                    <option value="">All Jobs / General</option>
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        #{j.job_number}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Section / Division</th>
                      <th className="px-3 py-2.5 text-right">Total Hrs</th>
                      <th className="px-3 py-2.5 text-right">Total KM</th>
                      <th className="px-3 py-2.5 text-right">TRIF</th>
                      <th className="px-3 py-2.5 text-right">LTIF</th>
                      <th className="px-3 py-2.5 text-right">DART</th>
                      <th className="px-3 py-2.5 text-right">Severity</th>
                      <th className="px-3 py-2.5 text-right">MVI Rate</th>
                      <th className="px-3 py-2.5">Add Hours</th>
                      <th className="px-3 py-2.5">Add KM</th>
                      <th className="px-4 py-2.5 text-right">Save</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {metrics.exposureByDivision.map((sec) => {
                      const key = sec.division_id ?? 'general';
                      const entry = sectionInputs[key] || { hours: '', km: '' };
                      const isSaving = savingSectionKey === key;

                      return (
                        <tr key={String(key)} className="hover:bg-slate-50/60">
                          <td className="px-4 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                            {sec.division_name}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                            {sec.hours_worked.toLocaleString()}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                            {sec.km_driven.toLocaleString()}
                          </td>
                          <td className={`px-3 py-2.5 text-right font-bold ${sec.trif > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                            {sec.trif.toFixed(2)}
                          </td>
                          <td className={`px-3 py-2.5 text-right font-bold ${sec.ltif > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                            {sec.ltif.toFixed(2)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold text-slate-700">
                            {sec.dartRate.toFixed(2)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold text-slate-700">
                            {sec.severityRate.toFixed(2)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold text-slate-700">
                            {sec.mviRate.toFixed(2)}
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              placeholder="+ Hrs"
                              value={entry.hours}
                              onChange={(e) =>
                                setSectionInputs((prev) => ({
                                  ...prev,
                                  [key]: { ...entry, hours: e.target.value }
                                }))
                              }
                              className="w-20 px-2 py-1 border border-slate-200 rounded text-xs text-slate-900 focus:outline-none focus:border-amber-500"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              min="0"
                              step="1"
                              placeholder="+ KM"
                              value={entry.km}
                              onChange={(e) =>
                                setSectionInputs((prev) => ({
                                  ...prev,
                                  [key]: { ...entry, km: e.target.value }
                                }))
                              }
                              className="w-20 px-2 py-1 border border-slate-200 rounded text-xs text-slate-900 focus:outline-none focus:border-amber-500"
                            />
                          </td>
                          <td className="px-4 py-2 text-right">
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => handleSaveSectionExposure(sec)}
                              className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-[11px] transition cursor-pointer disabled:opacity-50"
                            >
                              {isSaving ? '...' : 'Save'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SECTION 2: Incident & WCB Classification Breakdown */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-rose-500" />
                <span>Incident &amp; WCB Classification</span>
              </h2>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                  WCB Reportable: {metrics.incidents.wcbReportable}
                </span>
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold">
                  Open Actions: {metrics.incidents.openCount}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-center">
              {[
                { label: 'Fatalities', val: metrics.incidents.fatality, tone: 'bg-rose-50 text-rose-800 border-rose-200' },
                { label: 'Lost-Time (LTI)', val: metrics.incidents.lostTime, tone: 'bg-rose-50 text-rose-800 border-rose-200' },
                { label: 'Restricted Work', val: metrics.incidents.restrictedWork, tone: 'bg-orange-50 text-orange-800 border-orange-200' },
                { label: 'Medical Aid', val: metrics.incidents.medicalAid, tone: 'bg-amber-50 text-amber-800 border-amber-200' },
                { label: 'First Aid Only', val: metrics.incidents.firstAid, tone: 'bg-sky-50 text-sky-800 border-sky-200' },
                { label: 'Near Misses', val: metrics.incidents.nearMiss, tone: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
                { label: 'Vehicle (MVI)', val: metrics.incidents.mvi, tone: 'bg-slate-100 text-slate-800 border-slate-200' },
                { label: 'Good Safety Practices', val: metrics.iiaBreakdown?.positiveSafety || 0, tone: 'bg-teal-50 text-teal-800 border-teal-200' }
              ].map((box) => (
                <div key={box.label} className={`p-2.5 rounded-md border ${box.tone}`}>
                  <div className="text-lg font-black">{box.val}</div>
                  <div className="text-[10px] font-semibold leading-tight mt-0.5">{box.label}</div>
                </div>
              ))}
            </div>

            {metrics.iiaBreakdown && metrics.iiaBreakdown.total > 0 && (
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                <span className="font-bold text-slate-700 uppercase">IIA Cards ({metrics.iiaBreakdown.total}):</span>
                <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 font-semibold">
                  Good Safety Practices: {metrics.iiaBreakdown.positiveSafety}
                </span>
                <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 font-semibold">
                  Hazard ID / Unsafe Acts: {metrics.iiaBreakdown.hazardId}
                </span>
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                  Near Misses: {metrics.iiaBreakdown.nearMiss}
                </span>
                <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 font-semibold">
                  First Aid / Minor Injury: {metrics.iiaBreakdown.firstAid}
                </span>
              </div>
            )}
          </div>

          {/* SECTION 3: Leading Indicator KPI Cards (COR / SECOR) */}
          <div className="space-y-2.5">
            <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              COR / SECOR Leading Indicators
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
                  <span>Total Safety Docs</span>
                  <FileCheck2 className="w-4 h-4 text-amber-500" />
                </div>
                <div className="text-2xl font-black text-slate-900 mt-1">
                  {metrics.documents.total}
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {metrics.documents.formSubmissions} forms • {metrics.documents.jsaSwpSignoffs} JSA/SWP
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
                <div className="flex items-center justify-between text-[11px] font-bold text-emerald-700 uppercase">
                  <span>Audit Pass Rate</span>
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-2xl font-black text-emerald-700 mt-1">
                  {metrics.audits.passRate}%
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {metrics.audits.total} audits • Avg {metrics.audits.avgScore}%
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
                  <span>Signature Requests</span>
                  <PenTool className="w-4 h-4 text-orange-500" />
                </div>
                <div className="text-2xl font-black text-slate-900 mt-1 flex items-center gap-2">
                  <span>{metrics.signatureRequests.pending}</span>
                  {metrics.signatureRequests.overdue > 0 && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded-full">
                      <AlertTriangle className="w-3 h-3" />
                      {metrics.signatureRequests.overdue} overdue
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Pending • {metrics.signatureRequests.completed} completed
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
                  <span>Jobs Tracked</span>
                  <Briefcase className="w-4 h-4 text-sky-500" />
                </div>
                <div className="text-2xl font-black text-slate-900 mt-1">
                  {metrics.jobSummary.length}
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {metrics.audits.passed} passed • {metrics.audits.failed} failed audits
                </p>
              </div>
            </div>
          </div>

          {/* Document Type Breakdown */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs space-y-3.5">
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
              Safety Documents &amp; Compliance Activity Breakdown
            </h2>
            <div className="space-y-2.5">
              {docBreakdown.map((item) => (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{item.label}</span>
                    <span className="font-bold text-slate-900">{item.count}</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${item.color} rounded-full transition-all`}
                      style={{ width: `${Math.round((item.count / maxDocCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Incidents & Exposure Logs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Recent Incidents / Near-Misses */}
            <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                  Incident &amp; Near-Miss Register ({metrics.recentIncidents.length})
                </h2>
              </div>
              {metrics.recentIncidents.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  Zero incidents or near-misses logged in this period.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                  {metrics.recentIncidents.map((inc) => (
                    <div key={inc.id} className="px-4 py-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-800">
                            {CATEGORY_LABELS[inc.category] || inc.category}
                          </span>
                          {inc.job_number && (
                            <span className="font-mono text-[10px] font-bold text-slate-600">
                              #{inc.job_number}
                            </span>
                          )}
                          {inc.wcb_reportable === 1 && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-800">
                              WCB
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleIncidentStatus(inc)}
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded cursor-pointer ${
                              inc.status === 'closed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {inc.status}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteIncident(inc.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-slate-800">{inc.description}</p>
                      <p className="text-[11px] text-slate-400">
                        {new Date(inc.incident_date).toLocaleDateString()}
                        {inc.corrective_action ? ` • Action: ${inc.corrective_action}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Hours Worked & KM Driven Log */}
            <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                  Exposure Hours &amp; KM Log ({metrics.exposureLogs.length})
                </h2>
              </div>
              {metrics.exposureLogs.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No exposure hours or kilometres logged yet. Click &ldquo;+ Log Hours / KM&rdquo; to calculate TRIF, LTIF &amp; MVI rates.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                  {metrics.exposureLogs.map((exp) => (
                    <div key={exp.id} className="px-4 py-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-900">
                          <span>{Number(exp.hours_worked).toLocaleString()} hrs</span>
                          <span>•</span>
                          <span>{Number(exp.km_driven).toLocaleString()} km</span>
                          {exp.job_number && (
                            <span className="font-mono text-[10px] font-bold bg-slate-100 px-1.5 py-0.5 rounded">
                              #{exp.job_number}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {new Date(exp.period_date).toLocaleDateString()}
                          {exp.notes ? ` • ${exp.notes}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteExposure(exp.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* By Division & Top Contributors */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs space-y-3">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-slate-400" />
                <span>Submissions by Division</span>
              </h2>
              {metrics.byDivision.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">No division activity in this period.</p>
              ) : (
                <div className="space-y-2.5">
                  {metrics.byDivision.map((d) => (
                    <div key={d.division_name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700 truncate pr-2">
                          {d.division_name}
                        </span>
                        <span className="font-bold text-slate-900">{d.doc_count}</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-500 rounded-full"
                          style={{
                            width: `${Math.round((Number(d.doc_count) / maxDivCount) * 100)}%`
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs space-y-3">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                <Folder className="w-4 h-4 text-amber-500" />
                <span>Documents Involved in Folders ({(metrics.documentsInFolders || []).length})</span>
              </h2>
              {(metrics.documentsInFolders || []).length === 0 ? (
                <p className="text-xs text-slate-400 py-4">No documents recorded in this period.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-100 rounded-md overflow-hidden max-h-80 overflow-y-auto">
                  {(metrics.documentsInFolders || []).map((folder) => {
                    const isOpen = Boolean(openDocFolders[folder.name]);
                    return (
                      <div key={folder.name}>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenDocFolders((prev) => ({
                              ...prev,
                              [folder.name]: !isOpen
                            }))
                          }
                          className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-100/80 flex items-center justify-between text-left cursor-pointer gap-2 transition"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {isOpen ? (
                              <FolderOpen className="w-4 h-4 text-amber-500 shrink-0" />
                            ) : (
                              <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                            )}
                            <span className="text-xs font-semibold text-slate-800 truncate">
                              {folder.name}
                            </span>
                            <span className="text-[10px] font-bold text-slate-600 bg-white border border-slate-200 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                              {folder.docs.length}
                            </span>
                          </div>
                          {isOpen ? (
                            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                        </button>

                        {isOpen && (
                          <div className="divide-y divide-slate-100 bg-white">
                            {folder.docs.map((doc) => (
                              <div
                                key={doc.id}
                                onClick={() =>
                                  doc.pdf_path &&
                                  setViewingDoc({
                                    file_path: doc.pdf_path,
                                    title: doc.title,
                                    original_name: `${doc.title}.pdf`
                                  })
                                }
                                className="pl-9 pr-3.5 py-2 flex items-center justify-between gap-2 hover:bg-slate-50 cursor-pointer text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="font-medium text-slate-800 truncate">
                                    {doc.title} — {doc.signer_name}
                                  </p>
                                  <p className="text-[10px] text-slate-400">
                                    #{doc.job_number} • {new Date(doc.date).toLocaleDateString()}
                                  </p>
                                </div>
                                {doc.pdf_path && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setViewingDoc({
                                        file_path: doc.pdf_path,
                                        title: doc.title,
                                        original_name: `${doc.title}.pdf`
                                      });
                                    }}
                                    className="px-2 py-0.5 text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded flex items-center gap-1 shrink-0 cursor-pointer"
                                  >
                                    <Eye className="w-3 h-3" />
                                    <span>PDF</span>
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Job Compliance Summary */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                Job Compliance Summary
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {metrics.jobSummary.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">No jobs found.</div>
              ) : (
                metrics.jobSummary.map((j) => (
                  <Link
                    key={j.id}
                    to={`/jobs/${j.id}`}
                    className="flex items-center justify-between px-5 py-3 hover:bg-slate-50 transition gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-slate-900">
                          #{j.job_number}
                        </span>
                        <span className="text-xs font-medium text-slate-700 truncate">
                          — {j.title}
                        </span>
                        {j.required_days !== null && j.required_days !== undefined && (
                          <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded">
                            {j.required_days} active {j.required_days === 1 ? 'day' : 'days'} req (excl. mob/demob)
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {j.start_date && j.end_date
                          ? `${new Date(j.start_date).toLocaleDateString()}–${new Date(j.end_date).toLocaleDateString()} • `
                          : ''}
                        {j.docs_count} total docs • {j.audits_count} audits ({j.passed_audits || 0} passed)
                        {j.required_days > 0 && (
                          <span className="text-slate-600 font-medium">
                            {' '}• FLHA: {j.flha_count || 0}/{j.required_days}, Tailgate: {j.tailgate_count || 0}/{j.required_days}, Pre-Trip: {j.vehicle_count || 0}/{j.required_days}, Bump: {j.gas_bump_count || 0}/{j.required_days}
                          </span>
                        )}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Log Hours Worked & KM Driven */}
      {showExposureModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Log Exposure Hours &amp; KM Driven</h3>
              <button
                onClick={() => setShowExposureModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveExposure} className="p-5 space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Date *</label>
                <input
                  type="date"
                  required
                  value={expForm.periodDate}
                  onChange={(e) => setExpForm({ ...expForm, periodDate: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Associated Job (Optional)</label>
                <select
                  value={expForm.jobId}
                  onChange={(e) => setExpForm({ ...expForm, jobId: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded text-xs text-slate-900 bg-white"
                >
                  <option value="">Company-wide / All Jobs</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      #{j.job_number} — {j.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Hours Worked</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    placeholder="e.g. 1200"
                    value={expForm.hoursWorked}
                    onChange={(e) => setExpForm({ ...expForm, hoursWorked: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">KM Driven</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    placeholder="e.g. 8500"
                    value={expForm.kmDriven}
                    onChange={(e) => setExpForm({ ...expForm, kmDriven: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded text-xs text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Monthly payroll hours & fleet odometer log"
                  value={expForm.notes}
                  onChange={(e) => setExpForm({ ...expForm, notes: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded text-xs text-slate-900"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowExposureModal(false)}
                  className="px-3 py-1.5 text-xs text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingExp}
                  className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs cursor-pointer"
                >
                  {savingExp ? 'Saving...' : 'Save Exposure'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Log Incident / Near-Miss */}
      {showIncidentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md overflow-hidden shadow-2xl my-8">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Log Incident / Near-Miss</h3>
              <button
                onClick={() => setShowIncidentModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveIncident} className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={incForm.incidentDate}
                    onChange={(e) => setIncForm({ ...incForm, incidentDate: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Job (Optional)</label>
                  <select
                    value={incForm.jobId}
                    onChange={(e) => setIncForm({ ...incForm, jobId: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded text-xs text-slate-900 bg-white"
                  >
                    <option value="">General</option>
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        #{j.job_number}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Classification *</label>
                <select
                  value={incForm.category}
                  onChange={(e) => setIncForm({ ...incForm, category: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded text-xs text-slate-900 bg-white"
                >
                  {INCIDENT_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Lost Days</label>
                  <input
                    type="number"
                    min="0"
                    value={incForm.lostDays}
                    onChange={(e) => setIncForm({ ...incForm, lostDays: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Restricted Days</label>
                  <input
                    type="number"
                    min="0"
                    value={incForm.restrictedDays}
                    onChange={(e) => setIncForm({ ...incForm, restrictedDays: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded text-xs text-slate-900"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={incForm.wcbReportable}
                  onChange={(e) => setIncForm({ ...incForm, wcbReportable: e.target.checked })}
                  className="rounded border-slate-300 text-amber-500"
                />
                <span>WCB / WSIB Reportable Case</span>
              </label>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Description *</label>
                <textarea
                  rows={2}
                  required
                  value={incForm.description}
                  onChange={(e) => setIncForm({ ...incForm, description: e.target.value })}
                  placeholder="Describe what occurred..."
                  className="w-full px-3 py-1.5 border border-slate-200 rounded text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Corrective Action</label>
                <input
                  type="text"
                  value={incForm.correctiveAction}
                  onChange={(e) => setIncForm({ ...incForm, correctiveAction: e.target.value })}
                  placeholder="Immediate corrective action / follow-up..."
                  className="w-full px-3 py-1.5 border border-slate-200 rounded text-xs text-slate-900"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowIncidentModal(false)}
                  className="px-3 py-1.5 text-xs text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingInc}
                  className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs cursor-pointer"
                >
                  {savingInc ? 'Saving...' : 'Save Incident'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Document PDF Viewer */}
      <DocumentViewer
        isOpen={!!viewingDoc}
        onClose={() => setViewingDoc(null)}
        document={viewingDoc}
      />
    </div>
  );
}

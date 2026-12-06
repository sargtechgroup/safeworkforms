import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Users,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Sliders,
  Send,
  Download,
  Printer,
  Search,
  Plus,
  Trash2,
  X,
  Loader2,
  GraduationCap,
  Award,
  Bell
} from 'lucide-react';
import { useAuth } from '../context/useAuth';

const COMMON_EXTERNAL_CERTS = [
  'H2S Alive (Energy Safety Canada)',
  'Standard First Aid & CPR-C',
  'CSTS-2020 (Construction Safety Training)',
  'Common Safety Orientation (CSO)',
  'Ground Disturbance Level II (ABCGA)',
  'Class 1 Commercial Driver License',
  'Class 3 Commercial Driver License',
  'Forklift / Telehandler Operator',
  'Aerial Work Platform (MEWP)',
  'Rigging & Hoisting Fundamentals',
  'Respiratory Fit Test (CSA Z94.4)',
  'Pre-Access Drug & Alcohol Clearance'
];

const ROLE_TEMPLATES = [
  {
    id: 'field_tech',
    label: 'Field Technician',
    courseKeywords: ['WHMIS', 'H2S', 'Fall Protection', 'Workplace Violence'],
    externalCerts: ['Standard First Aid & CPR-C', 'CSTS-2020 (Construction Safety Training)']
  },
  {
    id: 'driver',
    label: 'Driver / Hauler',
    courseKeywords: ['WHMIS', 'TDG', 'H2S', 'Workplace Violence'],
    externalCerts: ['Class 1 Commercial Driver License', 'Standard First Aid & CPR-C']
  },
  {
    id: 'excavation',
    label: 'Ground / Civil Crew',
    courseKeywords: ['WHMIS', 'Ground Disturbance', 'Confined Space', 'Lockout'],
    externalCerts: ['Ground Disturbance Level II (ABCGA)', 'Standard First Aid & CPR-C']
  },
  {
    id: 'shop',
    label: 'Shop / Yard',
    courseKeywords: ['WHMIS', 'Lockout', 'Workplace Violence'],
    externalCerts: ['Forklift / Telehandler Operator', 'Standard First Aid & CPR-C']
  }
];

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br/>');
}

function statusBadge(status) {
  switch (status) {
    case 'compliant':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'expiring_soon':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'expired':
    case 'overdue':
    case 'missing':
      return 'bg-red-50 text-red-700 border-red-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

function statusLabel(status) {
  switch (status) {
    case 'compliant':
      return 'Compliant';
    case 'expiring_soon':
      return 'Expiring <= 30d';
    case 'expired':
      return 'Expired';
    case 'overdue':
      return 'Overdue';
    case 'missing':
      return 'Missing';
    default:
      return 'Not Configured';
  }
}

export default function WorkerCompliance({ activeDivision }) {
  const { token, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [canManage, setCanManage] = useState(false);
  const [workers, setWorkers] = useState([]);
  const [courses, setCourses] = useState([]);
  const [summary, setSummary] = useState({
    totalWorkers: 0,
    avgCompliance: 100,
    fullyCompliantCount: 0,
    nonCompliantCount: 0,
    expiringSoonWorkers: 0,
    unconfiguredWorkers: 0
  });

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Configure Requirements Modal
  const [configWorker, setConfigWorker] = useState(null);
  const [draftReqs, setDraftReqs] = useState([]);
  const [customCertName, setCustomCertName] = useState('');
  const [savingReqs, setSavingReqs] = useState(false);

  // Send Report Modal
  const [reportModal, setReportModal] = useState(null); // { userIds: [], label: string }
  const [reportMessage, setReportMessage] = useState('');
  const [sendingReport, setSendingReport] = useState(false);

  const loadMatrix = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const divParam = activeDivision?.id ? `?divisionId=${activeDivision.id}` : '';
      const res = await fetch(`/api/worker-compliance/matrix${divParam}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load worker compliance metrics');

      setCanManage(Boolean(data.canManage));
      setWorkers(data.workers || []);
      setCourses(data.courses || []);
      setSummary(data.summary || {});
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, activeDivision?.id]);

  useEffect(() => {
    loadMatrix();
  }, [loadMatrix]);

  const filteredWorkers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workers.filter((w) => {
      if (statusFilter !== 'all' && w.overallStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        w.email.toLowerCase().includes(q) ||
        (w.jobTitle || '').toLowerCase().includes(q)
      );
    });
  }, [workers, search, statusFilter]);

  // Open Configure Requirements Modal for a specific worker
  const openConfigureModal = (worker) => {
    setConfigWorker(worker);
    setDraftReqs(
      (worker.requirements || []).map((r) => ({
        reqType: r.reqType,
        courseId: r.courseId || null,
        title: r.title,
        dueDate: r.dueDate || ''
      }))
    );
    setCustomCertName('');
  };

  const toggleCourseInDraft = (course) => {
    setDraftReqs((prev) => {
      const exists = prev.some((r) => r.reqType === 'course' && Number(r.courseId) === Number(course.id));
      if (exists) {
        return prev.filter((r) => !(r.reqType === 'course' && Number(r.courseId) === Number(course.id)));
      }
      return [...prev, { reqType: 'course', courseId: Number(course.id), title: course.title, dueDate: '' }];
    });
  };

  const toggleExternalCertInDraft = (certName) => {
    setDraftReqs((prev) => {
      const exists = prev.some((r) => r.reqType === 'certification' && r.title.toLowerCase() === certName.toLowerCase());
      if (exists) {
        return prev.filter((r) => !(r.reqType === 'certification' && r.title.toLowerCase() === certName.toLowerCase()));
      }
      return [...prev, { reqType: 'certification', courseId: null, title: certName, dueDate: '' }];
    });
  };

  const addCustomCertToDraft = () => {
    const clean = customCertName.trim();
    if (!clean) return;
    if (!draftReqs.some((r) => r.title.toLowerCase() === clean.toLowerCase())) {
      setDraftReqs((prev) => [...prev, { reqType: 'certification', courseId: null, title: clean, dueDate: '' }]);
    }
    setCustomCertName('');
  };

  const applyRoleTemplate = (tpl) => {
    const next = [];
    for (const kw of tpl.courseKeywords) {
      const match = courses.find((c) => c.title.toLowerCase().includes(kw.toLowerCase()));
      if (match && !next.some((r) => r.courseId === match.id)) {
        next.push({ reqType: 'course', courseId: match.id, title: match.title, dueDate: '' });
      }
    }
    for (const cert of tpl.externalCerts) {
      next.push({ reqType: 'certification', courseId: null, title: cert, dueDate: '' });
    }
    setDraftReqs(next);
  };

  const handleSaveRequirements = async () => {
    if (!configWorker) return;
    setSavingReqs(true);
    setError('');
    try {
      const res = await fetch(`/api/worker-compliance/worker/${configWorker.userId}/requirements`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ requirements: draftReqs })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save requirements');

      setNotice(`Saved ${data.count} custom training requirement(s) for ${configWorker.name}.`);
      setConfigWorker(null);
      await loadMatrix();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingReqs(false);
    }
  };

  // Send Compliance Report to 1 or multiple workers
  const handleSendReport = async (e) => {
    e.preventDefault();
    if (!reportModal || reportModal.userIds.length === 0) return;
    setSendingReport(true);
    setError('');
    try {
      const res = await fetch('/api/worker-compliance/report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          userIds: reportModal.userIds,
          message: reportMessage
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send compliance report');

      setNotice(data.message || 'Compliance report sent to employee(s).');
      setReportModal(null);
      setReportMessage('');
      await loadMatrix();
    } catch (err) {
      setError(err.message);
    } finally {
      setSendingReport(false);
    }
  };

  const handleAcknowledgeReport = async (reportId) => {
    try {
      const res = await fetch(`/api/worker-compliance/reports/${reportId}/acknowledge`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to acknowledge report');
      setNotice('Compliance report acknowledged.');
      await loadMatrix();
    } catch (err) {
      setError(err.message);
    }
  };

  const exportCsv = () => {
    const rows = [
      ['Worker Name', 'Email', 'Job Title', 'Compliance %', 'Status', 'Compliant Items', 'Required Items', 'Expiring <=30d', 'Outstanding / Missing Items']
    ];
    for (const w of filteredWorkers) {
      const gaps = (w.requirements || [])
        .filter((r) => ['missing', 'overdue', 'expired'].includes(r.status))
        .map((r) => `${r.title} (${statusLabel(r.status)})`)
        .join('; ');
      rows.push([
        w.name,
        w.email,
        w.jobTitle || '',
        w.complianceScore != null ? `${w.complianceScore}%` : 'Unconfigured',
        w.overallStatus,
        String(w.compliantCount),
        String(w.requiredCount),
        String(w.expiringCount),
        gaps
      ]);
    }
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `worker-compliance-metrics-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printWorkerReport = (w) => {
    const win = window.open('', '_blank', 'width=880,height=720');
    if (!win) return;
    const rowsHtml = (w.requirements || [])
      .map(
        (r, i) => `
          <tr>
            <td>${i + 1}</td>
            <td>${escapeHtml(r.title)}</td>
            <td style="text-transform:capitalize">${escapeHtml(r.reqType)}</td>
            <td><strong>${escapeHtml(statusLabel(r.status))}</strong></td>
            <td>${escapeHtml(r.detail)}</td>
          </tr>`
      )
      .join('');

    win.document.write(`
      <!doctype html>
      <html>
      <head>
        <title>Worker Compliance Report - ${escapeHtml(w.name)}</title>
        <style>
          body { font-family: Arial, sans-serif; color: #0f172a; padding: 36px; line-height: 1.5; }
          h1 { font-size: 20px; margin: 0 0 4px 0; }
          .sub { color: #475569; font-size: 13px; margin-bottom: 18px; }
          .summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; background: #f8fafc; border: 1px solid #cbd5e1; padding: 14px; border-radius: 6px; margin-bottom: 20px; font-size: 13px; }
          table { width: 100%; border-collapse: collapse; font-size: 13px; }
          th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; }
          th { background: #f1f5f9; }
        </style>
      </head>
      <body>
        <h1>Employee Safety Training &amp; Compliance Report</h1>
        <div class="sub">${escapeHtml(w.name)} (${escapeHtml(w.email)}) &mdash; Generated ${escapeHtml(
      new Date().toLocaleDateString()
    )}</div>
        <div class="summary">
          <div><strong>Compliance Score:</strong> ${w.complianceScore != null ? `${w.complianceScore}%` : 'Unconfigured'}</div>
          <div><strong>Completed / Required:</strong> ${w.compliantCount} / ${w.requiredCount}</div>
          <div><strong>Outstanding Gaps:</strong> ${w.gapCount}</div>
        </div>
        <table>
          <thead>
            <tr><th>#</th><th>Required Training / Certification</th><th>Type</th><th>Status</th><th>Details</th></tr>
          </thead>
          <tbody>${rowsHtml || '<tr><td colspan="5">No individual requirements assigned yet.</td></tr>'}</tbody>
        </table>
        <script>window.onload = function(){ window.print(); };</script>
      </body>
      </html>
    `);
    win.document.close();
  };

  const nonCompliantIds = workers
    .filter((w) => w.overallStatus === 'non_compliant' || w.overallStatus === 'expiring_soon')
    .map((w) => w.userId);

  // Employee self view (for non-admin/non-safety workers)
  const myRecord = !canManage ? workers[0] : null;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-600 mb-1">
            <ShieldCheck className="w-4 h-4" />
            Per-Worker Training &amp; Certification Compliance
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            {canManage ? 'Worker Compliance Metrics' : 'My Training & Compliance Status'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {canManage
              ? 'Assign customized required trainings and certifications per employee, track individual compliance scores, and send compliance reports directly to workers.'
              : 'Review your required safety trainings and certifications, compliance percentage, and reports sent by your safety team.'}
          </p>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={nonCompliantIds.length === 0}
              onClick={() =>
                setReportModal({
                  userIds: nonCompliantIds,
                  label: `${nonCompliantIds.length} Non-Compliant / Expiring Employee(s)`
                })
              }
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-45 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Report to Non-Compliant ({nonCompliantIds.length})
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        )}
      </div>

      {/* Banners */}
      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError('')} className="text-red-500 hover:text-red-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {notice && (
        <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} className="text-emerald-600 hover:text-emerald-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center text-slate-500">
          <Loader2 className="w-7 h-7 animate-spin text-amber-500 mb-2" />
          <span className="text-sm">Calculating worker compliance metrics...</span>
        </div>
      ) : !canManage && myRecord ? (
        /* ===================== EMPLOYEE SELF-SERVICE VIEW ===================== */
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-xl border border-slate-200 bg-white">
              <div className="text-xs font-semibold uppercase text-slate-500">My Compliance Score</div>
              <div className="mt-1 text-3xl font-bold text-slate-900">
                {myRecord.complianceScore != null ? `${myRecord.complianceScore}%` : '—'}
              </div>
              <div className="mt-2 h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full ${
                    (myRecord.complianceScore ?? 100) >= 100
                      ? 'bg-emerald-600'
                      : (myRecord.complianceScore ?? 0) >= 70
                        ? 'bg-amber-500'
                        : 'bg-red-600'
                  }`}
                  style={{ width: `${myRecord.complianceScore ?? 0}%` }}
                />
              </div>
            </div>
            <div className="p-5 rounded-xl border border-slate-200 bg-white">
              <div className="text-xs font-semibold uppercase text-slate-500">Completed / Required</div>
              <div className="mt-1 text-3xl font-bold text-emerald-700">
                {myRecord.compliantCount} / {myRecord.requiredCount}
              </div>
            </div>
            <div className="p-5 rounded-xl border border-slate-200 bg-white">
              <div className="text-xs font-semibold uppercase text-slate-500">Action Required</div>
              <div className="mt-1 text-3xl font-bold text-red-600">{myRecord.gapCount}</div>
            </div>
          </div>

          {/* Received Reports from Safety */}
          {(myRecord.reports || []).length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Bell className="w-4 h-4 text-amber-600" />
                Compliance Reports Sent to You
              </div>
              {myRecord.reports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-3.5 rounded-lg bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="text-xs space-y-1">
                    <div className="font-bold text-slate-900">
                      Score: {rep.compliance_score}% ({rep.compliant_count}/{rep.required_count} Compliant) &mdash; Sent by{' '}
                      {rep.sent_by_name} on {new Date(rep.created_at).toLocaleDateString()}
                    </div>
                    <p className="text-slate-700">{rep.message}</p>
                  </div>
                  {rep.acknowledged_at ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      Acknowledged
                    </span>
                  ) : (
                    <button
                      onClick={() => handleAcknowledgeReport(rep.id)}
                      className="px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 shrink-0 cursor-pointer"
                    >
                      Acknowledge Report
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Personal Requirements Checklist */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">My Required Trainings &amp; Certifications</h2>
              <button
                onClick={() => printWorkerReport(myRecord)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print My Report
              </button>
            </div>
            {(myRecord.requirements || []).length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No individual required trainings have been assigned to your profile yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {myRecord.requirements.map((item) => (
                  <div key={item.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{item.title}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadge(item.status)}`}>
                          {statusLabel(item.status)}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{item.detail}</div>
                    </div>
                    {['missing', 'overdue', 'expired', 'expiring_soon'].includes(item.status) && (
                      <Link
                        to={item.reqType === 'course' ? '/training' : '/certifications'}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 w-fit"
                      >
                        {item.reqType === 'course' ? (
                          <>
                            <GraduationCap className="w-3.5 h-3.5" />
                            Take Course
                          </>
                        ) : (
                          <>
                            <Award className="w-3.5 h-3.5" />
                            Upload Ticket
                          </>
                        )}
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ===================== ADMIN / SAFETY MANAGER VIEW ===================== */
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="text-xs font-semibold uppercase text-slate-500">Workforce Compliance</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">{summary.avgCompliance ?? 100}%</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Across configured workers</div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="text-xs font-semibold uppercase text-slate-500">Fully Compliant</div>
              <div className="mt-1 text-2xl font-bold text-emerald-700">{summary.fullyCompliantCount || 0}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">of {summary.totalWorkers || 0} workers</div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="text-xs font-semibold uppercase text-slate-500">Non-Compliant / Gaps</div>
              <div className="mt-1 text-2xl font-bold text-red-600">{summary.nonCompliantCount || 0}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Missing, overdue, or expired</div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="text-xs font-semibold uppercase text-slate-500">Expiring &lt;= 30 Days</div>
              <div className="mt-1 text-2xl font-bold text-amber-600">{summary.expiringSoonWorkers || 0}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Workers needing renewal</div>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row gap-3 mb-5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search worker by name, email, or job title..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all', label: 'All' },
                { id: 'non_compliant', label: 'Non-Compliant' },
                { id: 'expiring_soon', label: 'Expiring Soon' },
                { id: 'compliant', label: 'Compliant' },
                { id: 'unconfigured', label: 'Unconfigured' }
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition ${
                    statusFilter === f.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Workers List */}
          <div className="space-y-3">
            {filteredWorkers.map((w) => (
              <div key={w.userId} className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{w.name}</span>
                      <span className="text-xs text-slate-500">{w.email}</span>
                      {w.jobTitle && (
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-medium">
                          {w.jobTitle}
                        </span>
                      )}
                      {w.overallStatus === 'compliant' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          100% Compliant
                        </span>
                      )}
                      {w.overallStatus === 'expiring_soon' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          <Clock className="w-3 h-3" />
                          Expiring Soon
                        </span>
                      )}
                      {w.overallStatus === 'non_compliant' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
                          <AlertTriangle className="w-3 h-3" />
                          {w.gapCount} Gap(s)
                        </span>
                      )}
                      {w.overallStatus === 'unconfigured' && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600">
                          No Requirements Assigned
                        </span>
                      )}
                    </div>

                    {/* Progress bar + last report */}
                    <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                      <div className="flex items-center gap-2 min-w-[190px]">
                        <div className="w-28 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${
                              w.complianceScore == null
                                ? 'bg-slate-300'
                                : w.complianceScore === 100
                                  ? 'bg-emerald-600'
                                  : w.complianceScore >= 70
                                    ? 'bg-amber-500'
                                    : 'bg-red-600'
                            }`}
                            style={{ width: `${w.complianceScore ?? 0}%` }}
                          />
                        </div>
                        <span className="font-bold text-slate-900">
                          {w.complianceScore != null ? `${w.complianceScore}%` : '—'}
                        </span>
                        <span className="text-slate-500">
                          ({w.compliantCount}/{w.requiredCount})
                        </span>
                      </div>

                      {w.latestReport && (
                        <span className="text-[11px] text-slate-500">
                          Last Reported: {new Date(w.latestReport.created_at).toLocaleDateString()}{' '}
                          {w.latestReport.acknowledged_at ? (
                            <span className="text-emerald-700 font-semibold">(Acknowledged)</span>
                          ) : (
                            <span className="text-amber-700 font-semibold">(Pending Ack)</span>
                          )}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openConfigureModal(w)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      Configure Trainings
                    </button>
                    <button
                      type="button"
                      disabled={w.requiredCount === 0}
                      onClick={() =>
                        setReportModal({
                          userIds: [w.userId],
                          label: w.name
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Report to Employee
                    </button>
                    <button
                      type="button"
                      onClick={() => printWorkerReport(w)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print
                    </button>
                  </div>
                </div>

                {/* Per-Worker Custom Requirement Chips */}
                {(w.requirements || []).length > 0 && (
                  <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-1.5">
                    {w.requirements.map((item) => (
                      <span
                        key={item.id}
                        title={item.detail}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border ${statusBadge(
                          item.status
                        )}`}
                      >
                        <span className="font-semibold">{item.title}</span>
                        <span className="opacity-75">&bull; {statusLabel(item.status)}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {/* Modal: Configure Individual Worker Requirements */}
      {configWorker && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Required Trainings &amp; Certifications &mdash; {configWorker.name}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Customize the exact courses and tickets required specifically for this employee.
                </p>
              </div>
              <button onClick={() => setConfigWorker(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              {/* Role Templates */}
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-700 mr-1">Apply Role Template:</span>
                {ROLE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyRoleTemplate(tpl)}
                    className="px-2.5 py-1 rounded bg-white border border-slate-300 hover:border-amber-500 text-slate-700 font-semibold cursor-pointer"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>

              {/* LMS Courses */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 mb-2">
                  Internal LMS Safety Courses
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {courses.map((c) => {
                    const checked = draftReqs.some(
                      (r) => r.reqType === 'course' && Number(r.courseId) === Number(c.id)
                    );
                    return (
                      <label
                        key={c.id}
                        className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer ${
                          checked ? 'bg-amber-50 border-amber-400' : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCourseInDraft(c)}
                          className="rounded border-slate-300 text-amber-600"
                        />
                        <span className="font-semibold text-slate-800">{c.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Common External Tickets */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 mb-2">
                  External Tickets &amp; Third-Party Certifications
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {COMMON_EXTERNAL_CERTS.map((cert) => {
                    const checked = draftReqs.some(
                      (r) => r.reqType === 'certification' && r.title.toLowerCase() === cert.toLowerCase()
                    );
                    return (
                      <label
                        key={cert}
                        className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer ${
                          checked ? 'bg-amber-50 border-amber-400' : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleExternalCertInDraft(cert)}
                          className="rounded border-slate-300 text-amber-600"
                        />
                        <span className="font-medium text-slate-800">{cert}</span>
                      </label>
                    );
                  })}
                </div>

                {/* Custom Ticket Input */}
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    placeholder="Add custom required ticket or client orientation (e.g., CNRL Site Orientation)..."
                    value={customCertName}
                    onChange={(e) => setCustomCertName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomCertToDraft();
                      }
                    }}
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                  <button
                    type="button"
                    onClick={addCustomCertToDraft}
                    className="inline-flex items-center gap-1 px-3 py-2 bg-slate-900 text-white font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>

              {/* Selected Summary with Optional Due Dates */}
              {draftReqs.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 mb-2">
                    Selected Requirements ({draftReqs.length}) &mdash; Optional Due Dates
                  </h3>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {draftReqs.map((r, idx) => (
                      <div
                        key={`${r.reqType}_${r.title}_${idx}`}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200"
                      >
                        <span className="font-semibold text-slate-800 truncate">{r.title}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="date"
                            value={r.dueDate || ''}
                            onChange={(e) => {
                              const next = [...draftReqs];
                              next[idx] = { ...next[idx], dueDate: e.target.value };
                              setDraftReqs(next);
                            }}
                            className="px-2 py-1 border border-slate-300 rounded text-[11px] bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => setDraftReqs(draftReqs.filter((_, i) => i !== idx))}
                            className="p-1 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfigWorker(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingReqs}
                onClick={handleSaveRequirements}
                className="px-5 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {savingReqs ? 'Saving...' : `Save Requirements (${draftReqs.length})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Report Compliance to Employee(s) */}
      {reportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSendReport}
            className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Send className="w-4 h-4 text-amber-600" />
                <h2 className="text-sm font-bold text-slate-900">Send Compliance Report</h2>
              </div>
              <button type="button" onClick={() => setReportModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500">Recipient(s): </span>
                <strong className="text-slate-900">{reportModal.label}</strong>
              </div>
              <p className="text-slate-600">
                This will deliver a snapshot of each worker&apos;s current compliance score, missing/overdue trainings, and expiring tickets directly to their Notification Bell and My Compliance page for acknowledgment.
              </p>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Custom Note to Employee (Optional)
                </label>
                <textarea
                  rows={3}
                  placeholder="Leave blank to send an automatic summary of their compliance score and outstanding items..."
                  value={reportMessage}
                  onChange={(e) => setReportMessage(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportModal(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sendingReport}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
              >
                {sendingReport ? 'Sending...' : 'Send Report Now'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

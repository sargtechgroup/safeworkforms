import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import {
  Flag,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
  FileText,
  Eye,
  Calendar,
  X,
  Truck,
  Users2,
  Activity,
  FileCheck2,
  ShieldCheck,
  Building2,
  Camera
} from 'lucide-react';
import SignatureModal from '../components/SignatureModal';
import DocumentViewer from '../components/DocumentViewer';

export default function Audits({ activeJob }) {
  const [searchParams] = useSearchParams();
  const initialJobNumber = searchParams.get('jobNumber') || (activeJob ? activeJob.job_number : '');

  const { token, user } = useAuth();
  const [audits, setAudits] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [stats, setStats] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [filterJobNumber, setFilterJobNumber] = useState(initialJobNumber);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [openJobs, setOpenJobs] = useState({});
  const [viewingDoc, setViewingDoc] = useState(null);
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [newAudit, setNewAudit] = useState({
    jobNumber: initialJobNumber,
    title: 'Site Safety Inspection & Compliance Audit',
    status: 'passed',
    score: '100',
    notes: '',
    checklist: [
      { id: 1, label: 'PPE compliance verified for all personnel on site', passed: true },
      { id: 2, label: 'LOTO Lockout / Tagout locks and tags active on de-energized circuits', passed: true },
      { id: 3, label: 'Fall protection anchors and harnesses certified and inspected', passed: true },
      { id: 4, label: 'Emergency fire extinguishers inspected and unblocked', passed: true },
      { id: 5, label: 'Work area housekeeping free of slip, trip, and fall hazards', passed: true }
    ]
  });

  const [sigModalOpen, setSigModalOpen] = useState(false);
  const [signatureData, setSignatureData] = useState(null);
  const [signerName, setSignerName] = useState(user ? `${user.firstName} ${user.lastName}` : '');
  const [auditPhotos, setAuditPhotos] = useState([]);
  const [selectedAudit, setSelectedAudit] = useState(null);
  const [enlargedPhoto, setEnlargedPhoto] = useState(null);

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  };

  const loadAudits = async () => {
    try {
      let url = '/api/audits';
      if (filterJobNumber) url += `?jobNumber=${encodeURIComponent(filterJobNumber)}`;

      const histParams = new URLSearchParams();
      if (fromDate) histParams.append('startDate', fromDate);
      if (toDate) histParams.append('endDate', `${toDate} 23:59:59`);
      const histUrl = `/api/forms/submissions/history${histParams.toString() ? `?${histParams.toString()}` : ''}`;

      const [aRes, jRes, sRes, hRes] = await Promise.all([
        fetch(url, { headers }),
        fetch('/api/jobs', { headers }),
        fetch('/api/audits/stats', { headers }),
        fetch(histUrl, { headers })
      ]);
      if (aRes.ok) setAudits(await aRes.json());
      if (jRes.ok) setJobs(await jRes.json());
      if (sRes.ok) setStats(await sRes.json());
      if (hRes.ok) setSubmissions(await hRes.json());
    } catch (err) {
      console.error('Error loading audits:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAudits();
  }, [filterJobNumber, fromDate, toDate, token]);

  const handleAuditPhotoUpload = (e) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setAuditPhotos((prev) => [...prev, { name: file.name, url: reader.result, description: '' }]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleCreateAudit = async (e) => {
    e.preventDefault();
    if (!newAudit.jobNumber.trim() || !newAudit.title.trim()) return;

    try {
      const res = await fetch('/api/audits', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          jobNumber: newAudit.jobNumber.trim(),
          title: newAudit.title.trim(),
          status: newAudit.status,
          score: parseFloat(newAudit.score) || 100,
          notes: newAudit.notes,
          auditData: newAudit.checklist,
          photos: auditPhotos,
          signerName,
          signatureData
        })
      });

      if (res.ok) {
        setShowModal(false);
        setSignatureData(null);
        setAuditPhotos([]);
        loadAudits();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to submit audit');
      }
    } catch (err) {
      alert('Error creating audit: ' + err.message);
    }
  };

  const isWithinDateRange = (dateVal) => {
    if (!dateVal) return true;
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) return true;
    if (fromDate) {
      const start = new Date(`${fromDate}T00:00:00`);
      if (d < start) return false;
    }
    if (toDate) {
      const end = new Date(`${toDate}T23:59:59.999`);
      if (d > end) return false;
    }
    return true;
  };

  const filteredAudits = audits.filter((a) => isWithinDateRange(a.created_at));
  const filteredSubmissions = submissions.filter((s) => {
    if (filterJobNumber.trim()) {
      const q = filterJobNumber.trim().toLowerCase();
      if (!(s.job_number || '').toLowerCase().includes(q) && !(s.job_title || '').toLowerCase().includes(q)) {
        return false;
      }
    }
    return isWithinDateRange(s.submitted_at);
  });

  const jobFolders = React.useMemo(() => {
    const map = new Map();

    // Seed with all jobs matching filterJobNumber
    for (const j of jobs) {
      const q = filterJobNumber.trim().toLowerCase();
      if (q && !(j.job_number || '').toLowerCase().includes(q) && !(j.title || '').toLowerCase().includes(q)) {
        continue;
      }
      map.set(j.job_number, {
        key: `job:${j.job_number}`,
        jobNumber: j.job_number,
        jobTitle: j.title || '',
        location: j.location || '',
        audits: [],
        docs: []
      });
    }

    for (const a of filteredAudits) {
      const key = a.job_number || 'General';
      if (!map.has(key)) {
        map.set(key, {
          key: `job:${key}`,
          jobNumber: key,
          jobTitle: a.job_title || '',
          location: '',
          audits: [],
          docs: []
        });
      }
      map.get(key).audits.push(a);
    }

    for (const s of filteredSubmissions) {
      const key = s.job_number || 'General';
      if (!map.has(key)) {
        map.set(key, {
          key: `job:${key}`,
          jobNumber: key,
          jobTitle: s.job_title || '',
          location: '',
          audits: [],
          docs: []
        });
      }
      map.get(key).docs.push(s);
    }

    return Array.from(map.values());
  }, [jobs, filteredAudits, filteredSubmissions, filterJobNumber]);

  const isJobOpen = (jobKey) =>
    openJobs[jobKey] !== undefined
      ? openJobs[jobKey]
      : Boolean(filterJobNumber.trim() || fromDate || toDate || jobFolders.length === 1);

  return (
    <div className="flex-1 bg-white min-h-full flex flex-col">
      {/* Top Header */}
      <div className="border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Flag className="w-5 h-5 text-amber-500" />
            <span>Follow-Ups & Safety Audits</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit logs and compliance checks indexed by Job Number.
          </p>
        </div>

        <button
          onClick={() => {
            if (jobs.length > 0 && !newAudit.jobNumber) {
              setNewAudit({ ...newAudit, jobNumber: activeJob ? activeJob.job_number : jobs[0].job_number });
            }
            setShowModal(true);
          }}
          className="inline-flex items-center space-x-1 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Audit</span>
        </button>
      </div>

      {/* Audit & Associated Inspection Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 border-b border-slate-200 bg-slate-50/70 text-xs divide-x divide-y sm:divide-y-0 divide-slate-200">
        <div className="p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Total Audits</div>
          <div className="text-xl font-bold text-slate-900 mt-0.5">{stats?.audits?.total ?? audits.length}</div>
        </div>

        <div className="p-3.5 bg-emerald-50/40">
          <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wide flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Passed Audits</span>
          </div>
          <div className="text-xl font-bold text-emerald-700 mt-0.5">
            {stats?.audits?.passed ?? audits.filter(a => a.status === 'passed').length}
          </div>
        </div>

        <div className="p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Avg Audit Score</div>
          <div className="text-xl font-bold text-slate-900 mt-0.5">
            {stats?.audits?.avgScore != null ? `${stats.audits.avgScore}%` : '100%'}
          </div>
        </div>

        <div className="p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-1">
            <Users2 className="w-3.5 h-3.5 text-slate-400" />
            <span>Tailgates</span>
          </div>
          <div className="text-xl font-bold text-slate-900 mt-0.5">{stats?.inspections?.tailgates ?? 0}</div>
        </div>

        <div className="p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-1">
            <Truck className="w-3.5 h-3.5 text-slate-400" />
            <span>Vehicle Pre-Trips</span>
          </div>
          <div className="text-xl font-bold text-slate-900 mt-0.5">{stats?.inspections?.vehicles ?? 0}</div>
        </div>

        <div className="p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-1">
            <Activity className="w-3.5 h-3.5 text-slate-400" />
            <span>Gas Bump / IIA</span>
          </div>
          <div className="text-xl font-bold text-slate-900 mt-0.5">
            {stats?.inspections?.gasBumps ?? 0} <span className="text-xs font-normal text-slate-400">/ {stats?.inspections?.iiaCards ?? 0} IIA</span>
          </div>
        </div>
      </div>

      {/* Search & Date From/To Filter Bar */}
      <div className="px-4 sm:px-6 py-3 border-b border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={filterJobNumber}
            onChange={(e) => setFilterJobNumber(e.target.value)}
            placeholder="Filter by Job # or title..."
            className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-900 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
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

          {(filterJobNumber || fromDate || toDate) && (
            <button
              onClick={() => {
                setFilterJobNumber('');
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

      {/* Job Folders: Audits + Associated Safety Documents */}
      <div className="flex-1 p-3 sm:p-6 space-y-3 bg-slate-50/40">
        {jobFolders.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-sm bg-white border border-slate-200 rounded-lg">
            No jobs or safety audits found matching this filter.
          </div>
        ) : (
          jobFolders.map((folder) => {
            const isOpen = isJobOpen(folder.key);
            return (
              <div
                key={folder.key}
                className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs"
              >
                {/* Job Folder Header */}
                <div
                  onClick={() =>
                    setOpenJobs((prev) => ({ ...prev, [folder.key]: !isOpen }))
                  }
                  className="flex flex-wrap items-center justify-between px-4 sm:px-5 py-3 bg-slate-50 hover:bg-slate-100/80 border-b border-slate-200/80 cursor-pointer transition gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {isOpen ? (
                      <FolderOpen className="w-5 h-5 text-amber-500 shrink-0" />
                    ) : (
                      <Folder className="w-5 h-5 text-amber-500 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-slate-900 whitespace-nowrap">
                          #{folder.jobNumber}
                        </span>
                        {folder.jobTitle && (
                          <span className="text-xs sm:text-sm font-semibold text-slate-700 truncate">
                            — {folder.jobTitle}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {folder.audits.length} {folder.audits.length === 1 ? 'audit' : 'audits'} •{' '}
                        {folder.docs.length} associated{' '}
                        {folder.docs.length === 1 ? 'document' : 'documents'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setNewAudit((prev) => ({ ...prev, jobNumber: folder.jobNumber }));
                        setShowModal(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded text-xs font-bold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Audit</span>
                    </button>
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </div>

                {/* Expanded Folder Contents */}
                {isOpen && (
                  <div className="divide-y divide-slate-100">
                    {/* Audits inside this Job */}
                    <div>
                      <div className="px-4 sm:px-6 py-2 bg-slate-50/50 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        Safety Audits ({folder.audits.length})
                      </div>
                      {folder.audits.length === 0 ? (
                        <div className="px-4 sm:px-6 py-3 text-xs text-slate-400">
                          No safety audits logged for this job in the selected date range.
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {folder.audits.map((audit) => {
                            const isPassed = audit.status === 'passed';
                            const isConditional = audit.status === 'conditional';
                            return (
                              <div
                                key={audit.id}
                                onClick={() => setSelectedAudit(audit)}
                                className="flex items-center justify-between px-4 sm:px-6 py-3 hover:bg-slate-50 transition group cursor-pointer gap-2"
                              >
                                <div className="flex items-start sm:items-center space-x-3 min-w-0 flex-1">
                                  <div
                                    className={`p-2 rounded-md shrink-0 ${
                                      isPassed
                                        ? 'bg-emerald-50 text-emerald-600'
                                        : isConditional
                                        ? 'bg-amber-50 text-amber-600'
                                        : 'bg-rose-50 text-rose-600'
                                    }`}
                                  >
                                    <Flag className="w-4 h-4" />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <h3 className="text-xs font-semibold text-slate-900 truncate group-hover:text-amber-700 transition">
                                        {audit.title}
                                      </h3>
                                      <span
                                        className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded whitespace-nowrap ${
                                          isPassed
                                            ? 'bg-emerald-100 text-emerald-800'
                                            : isConditional
                                            ? 'bg-amber-100 text-amber-800'
                                            : 'bg-rose-100 text-rose-800'
                                        }`}
                                      >
                                        {audit.status}
                                      </span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400 mt-1">
                                      <span>
                                        Auditor: {audit.first_name} {audit.last_name}
                                      </span>
                                      <span>•</span>
                                      <span>{new Date(audit.created_at).toLocaleDateString()}</span>
                                      {audit.score && (
                                        <>
                                          <span>•</span>
                                          <span className="font-semibold text-slate-600">
                                            {audit.score}%
                                          </span>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 shrink-0" />
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Associated Safety Documents inside this Job */}
                    <div>
                      <div className="px-4 sm:px-6 py-2 bg-slate-50/50 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        Associated Safety Documents ({folder.docs.length})
                      </div>
                      {folder.docs.length === 0 ? (
                        <div className="px-4 sm:px-6 py-3 text-xs text-slate-400">
                          No signed safety documents for this job in the selected date range.
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {folder.docs.map((doc) => (
                            <div
                              key={doc.id}
                              onClick={() =>
                                doc.pdf_path &&
                                setViewingDoc({
                                  file_path: doc.pdf_path,
                                  title: doc.resource_title || doc.form_title,
                                  original_name: `${doc.resource_title || doc.form_title}.pdf`
                                })
                              }
                              className="flex items-center justify-between px-4 sm:px-6 py-2.5 hover:bg-slate-50 transition cursor-pointer gap-2"
                            >
                              <div className="flex items-center space-x-3 min-w-0 flex-1">
                                <div className="p-1.5 bg-sky-50 text-sky-600 rounded shrink-0">
                                  <FileText className="w-4 h-4" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-semibold text-slate-900 truncate">
                                    {doc.form_title}
                                    {doc.resource_title ? ` — ${doc.resource_title}` : ''}
                                  </p>
                                  <p className="text-[11px] text-slate-400">
                                    {doc.signer_name || `${doc.first_name || ''} ${doc.last_name || ''}`.trim()} •{' '}
                                    {new Date(doc.submitted_at).toLocaleDateString()}
                                  </p>
                                </div>
                              </div>
                              {doc.pdf_path && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setViewingDoc({
                                      file_path: doc.pdf_path,
                                      title: doc.resource_title || doc.form_title,
                                      original_name: `${doc.resource_title || doc.form_title}.pdf`
                                    });
                                  }}
                                  className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded transition flex items-center gap-1 cursor-pointer shrink-0"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>PDF</span>
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Modal: New Audit */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg p-5 space-y-3 shadow-xl my-8">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <Flag className="w-4 h-4 text-amber-500" />
              <span>Log Safety Audit</span>
            </h3>

            <form onSubmit={handleCreateAudit} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-600 mb-1">Job Number *</label>
                  <select
                    value={newAudit.jobNumber}
                    onChange={(e) => setNewAudit({ ...newAudit, jobNumber: e.target.value })}
                    required
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                  >
                    <option value="">Select Job</option>
                    {jobs.map((j) => (
                      <option key={j.id} value={j.job_number}>
                        #{j.job_number}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] uppercase font-semibold text-slate-600 mb-1">Score (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={newAudit.score}
                    onChange={(e) => setNewAudit({ ...newAudit, score: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-600 mb-1">Title *</label>
                <input
                  type="text"
                  value={newAudit.title}
                  onChange={(e) => setNewAudit({ ...newAudit, title: e.target.value })}
                  required
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-600 mb-1">Status</label>
                <select
                  value={newAudit.status}
                  onChange={(e) => setNewAudit({ ...newAudit, status: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                >
                  <option value="passed">Passed</option>
                  <option value="conditional">Conditional Pass</option>
                  <option value="failed">Failed</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-600 mb-1">Checklist Items</label>
                <div className="space-y-1.5 max-h-36 overflow-y-auto border border-slate-100 p-2 rounded">
                  {newAudit.checklist.map((item, index) => (
                    <label key={item.id} className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.passed}
                        onChange={(e) => {
                          const updated = [...newAudit.checklist];
                          updated[index].passed = e.target.checked;
                          setNewAudit({ ...newAudit, checklist: updated });
                        }}
                        className="rounded text-amber-500"
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-slate-600 mb-1">Notes</label>
                <textarea
                  value={newAudit.notes}
                  onChange={(e) => setNewAudit({ ...newAudit, notes: e.target.value })}
                  rows={2}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                />
              </div>

              {/* Audit Pictures Upload */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] uppercase font-semibold text-slate-600">
                    Audit Pictures ({auditPhotos.length})
                  </label>
                  <label className="inline-flex items-center space-x-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded text-[11px] font-bold text-slate-700 cursor-pointer transition">
                    <Camera className="w-3 h-3 text-amber-600" />
                    <span>Add Photos</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={handleAuditPhotoUpload}
                    />
                  </label>
                </div>
                {auditPhotos.length > 0 && (
                  <div className="space-y-2 max-h-44 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded">
                    {auditPhotos.map((p, idx) => (
                      <div key={idx} className="flex items-center space-x-2.5 bg-white p-1.5 rounded border border-slate-200">
                        <img src={p.url} alt={p.name} className="w-12 h-12 rounded object-cover border border-slate-100 shrink-0" />
                        <input
                          type="text"
                          value={p.description || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setAuditPhotos((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, description: val } : item))
                            );
                          }}
                          placeholder="Photo description / caption..."
                          className="flex-1 px-2 py-1 text-xs border border-slate-200 rounded text-slate-800 focus:outline-none focus:border-amber-500"
                        />
                        <button
                          type="button"
                          onClick={() => setAuditPhotos((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                          title="Remove photo"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Auditor Signature */}
              <div className="pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">Digital Signature</span>
                  {signatureData ? (
                    <button
                      type="button"
                      onClick={() => setSigModalOpen(true)}
                      className="text-xs text-amber-600 font-semibold cursor-pointer"
                    >
                      Re-sign
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSigModalOpen(true)}
                      className="text-xs text-amber-600 font-semibold cursor-pointer"
                    >
                      Tap to Sign
                    </button>
                  )}
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-3 py-1 text-xs text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs cursor-pointer"
                >
                  Save Audit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Signature Modal */}
      <SignatureModal
        isOpen={sigModalOpen}
        onClose={() => setSigModalOpen(false)}
        onSave={({ signatureData: d, signerName: n }) => {
          setSignatureData(d);
          setSignerName(n);
        }}
        signerName={signerName}
        title="Auditor Signature"
      />

      {/* View Audit Detail Modal */}
      {selectedAudit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div>
                <span className="font-mono text-xs font-bold text-slate-500">#{selectedAudit.job_number}</span>
                <h3 className="font-bold text-slate-900 text-sm mt-0.5">{selectedAudit.title}</h3>
              </div>
              <button
                onClick={() => setSelectedAudit(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Auditor:</span>
                <span className="font-semibold text-slate-900">{selectedAudit.first_name} {selectedAudit.last_name}</span>
              </div>
              <div className="flex justify-between">
                <span>Date:</span>
                <span>{new Date(selectedAudit.created_at).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span>Status:</span>
                <span className="font-bold uppercase text-slate-900">{selectedAudit.status}</span>
              </div>
              {selectedAudit.notes && (
                <div className="p-2.5 bg-slate-50 rounded border border-slate-100 text-slate-700 mt-2">
                  <div className="font-semibold mb-0.5">Notes:</div>
                  {selectedAudit.notes}
                </div>
              )}
              {(() => {
                let pics = [];
                try { pics = JSON.parse(selectedAudit.photos_json || '[]'); } catch {}
                if (pics.length === 0) return null;
                return (
                  <div className="mt-2 pt-2 border-t border-slate-100">
                    <div className="text-[11px] font-semibold text-slate-500 mb-1.5 flex items-center gap-1">
                      <Camera className="w-3.5 h-3.5 text-amber-500" />
                      <span>Audit Pictures ({pics.length}):</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {pics.map((p, idx) => {
                        const imgSrc = p.url || p;
                        const desc = p.description || '';
                        return (
                          <div key={idx} className="border border-slate-200 rounded overflow-hidden bg-slate-50">
                            <img
                              src={imgSrc}
                              alt={desc || p.name || `Audit photo ${idx + 1}`}
                              onClick={() => setEnlargedPhoto({ url: imgSrc, description: desc })}
                              className="w-full h-24 object-cover cursor-pointer hover:opacity-90 transition"
                            />
                            {desc && (
                              <div className="px-2 py-1 text-[11px] text-slate-700 bg-white border-t border-slate-100">
                                {desc}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
              {selectedAudit.signature_data && (
                <div className="mt-2 pt-2 border-t border-slate-100">
                  <div className="text-[11px] font-semibold text-slate-500 mb-1">Auditor Signature:</div>
                  <img src={selectedAudit.signature_data} alt="Signature" className="h-10 bg-slate-50 p-1 border border-slate-200 rounded" />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Photo Preview */}
      {enlargedPhoto && (
        <div
          onClick={() => setEnlargedPhoto(null)}
          className="fixed inset-0 z-[60] bg-black/80 flex flex-col items-center justify-center p-4 cursor-pointer space-y-3"
        >
          <img
            src={enlargedPhoto.url || enlargedPhoto}
            alt="Audit full view"
            className="max-w-full max-h-[82vh] rounded-lg shadow-2xl"
          />
          {enlargedPhoto.description && (
            <div className="bg-black/70 text-white text-xs px-4 py-2 rounded-md max-w-lg text-center">
              {enlargedPhoto.description}
            </div>
          )}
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

import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import {
  Folder,
  FolderPlus,
  Upload,
  FileText,
  Eye,
  Download,
  ArrowLeft,
  Calendar,
  Building2,
  MapPin,
  ChevronRight,
  Loader2,
  Plus,
  Mail,
  CheckCircle2,
  AlertTriangle,
  Users2,
  Truck,
  Activity,
  Flag,
  FileCheck2,
  ExternalLink,
  ShieldCheck,
  Check,
  Clock,
  Sparkles,
  CheckSquare,
  Square,
  Send,
  Camera
} from 'lucide-react';
import DocumentViewer from '../components/DocumentViewer';
import EmailDocumentModal from '../components/EmailDocumentModal';
import BatchSendModal from '../components/BatchSendModal';

export default function JobDetail({ activeDivision }) {
  const { id } = useParams();
  const { token, user, canViewAudits } = useAuth();

  const [job, setJob] = useState(null);
  const [folders, setFolders] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [audits, setAudits] = useState([]);
  const [availableForms, setAvailableForms] = useState([]);
  const [activeTab, setActiveTab] = useState('compliance'); // 'compliance', 'submissions', 'audits', 'documents'
  const [selectedFolderId, setSelectedFolderId] = useState('all');

  const [showNewFolderModal, setShowNewFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadTargetFolder, setUploadTargetFolder] = useState('');
  const [uploading, setUploading] = useState(false);

  const [viewingDoc, setViewingDoc] = useState(null);
  const [emailModal, setEmailModal] = useState({ isOpen: false, submissionId: null, formTitle: '', jobNumber: '' });
  const [loading, setLoading] = useState(true);
  const [editingSchedule, setEditingSchedule] = useState(false);
  const [scheduleStart, setScheduleStart] = useState('');
  const [scheduleEnd, setScheduleEnd] = useState('');
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [newAuditPhotos, setNewAuditPhotos] = useState([]);
  const [enlargedPhoto, setEnlargedPhoto] = useState(null);

  // Multi-select submissions state
  const [selectedSubIds, setSelectedSubIds] = useState([]);
  const [batchSendOpen, setBatchSendOpen] = useState(false);

  const toggleSubSelect = (subId, e) => {
    if (e) e.stopPropagation();
    setSelectedSubIds((prev) =>
      prev.includes(subId) ? prev.filter((id) => id !== subId) : [...prev, id]
    );
  };

  const toggleSubSelectAll = () => {
    if (selectedSubIds.length === submissions.length && submissions.length > 0) {
      setSelectedSubIds([]);
    } else {
      setSelectedSubIds(submissions.map((s) => s.id));
    }
  };

  const selectedSubmissionsList = submissions.filter((s) => selectedSubIds.includes(s.id));

  // New Audit Modal state
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [newAuditTitle, setNewAuditTitle] = useState('Site Safety Compliance Walkaround');
  const [newAuditScore, setNewAuditScore] = useState(100);
  const [newAuditStatus, setNewAuditStatus] = useState('passed');
  const [newAuditNotes, setNewAuditNotes] = useState('');
  const [auditSubmitting, setAuditSubmitting] = useState(false);

  const headers = { Authorization: `Bearer ${token}` };

  const loadJobData = async () => {
    try {
      const [res, formsRes] = await Promise.all([
        fetch(`/api/jobs/${id}`, { headers }),
        fetch('/api/forms', { headers })
      ]);
      if (res.ok) {
        const data = await res.json();
        setJob(data.job);
        setScheduleStart(data.job?.start_date ? String(data.job.start_date).slice(0, 10) : '');
        setScheduleEnd(data.job?.end_date ? String(data.job.end_date).slice(0, 10) : '');
        setFolders(data.folders || []);
        setDocuments(data.documents || []);
        setSubmissions(data.submissions || []);
        setAudits(data.audits || []);
      }
      if (formsRes.ok) {
        setAvailableForms(await formsRes.json());
      }
    } catch (err) {
      console.error('Error loading job details:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    setSavingSchedule(true);
    try {
      const res = await fetch(`/api/jobs/${id}`, {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startDate: scheduleStart || null,
          endDate: scheduleEnd || null
        })
      });
      if (res.ok) {
        setEditingSchedule(false);
        await loadJobData();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Failed to update job dates');
      }
    } catch (err) {
      alert('Error updating schedule: ' + err.message);
    } finally {
      setSavingSchedule(false);
    }
  };

  const getQuickFormUrl = (keywords) => {
    const matches = availableForms.filter((f) => {
      const title = (f.title || '').toLowerCase();
      return keywords.some((kw) => title.includes(kw));
    });

    let targetForm = null;
    if (activeDivision?.id) {
      targetForm = matches.find((f) => Number(f.division_id) === Number(activeDivision.id));
    }
    if (!targetForm && Array.isArray(user?.divisions) && user.divisions.length > 0) {
      const userDivIds = user.divisions.map((d) => Number(d.id ?? d));
      targetForm = matches.find((f) => userDivIds.includes(Number(f.division_id)));
    }
    if (!targetForm) {
      targetForm = matches.find((f) => !f.division_id) || matches[0] || null;
    }

    if (targetForm && job) {
      return `/forms/${targetForm.id}/sign?jobId=${job.id}&jobNumber=${encodeURIComponent(job.job_number)}`;
    }
    return '/forms';
  };

  useEffect(() => {
    loadJobData();
  }, [id, token]);

  const handleCreateFolder = async (e) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;

    try {
      const res = await fetch(`/api/jobs/${id}/folders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ name: newFolderName.trim() })
      });

      if (res.ok) {
        setNewFolderName('');
        setShowNewFolderModal(false);
        loadJobData();
      }
    } catch (err) {
      alert('Error creating folder: ' + err.message);
    }
  };

  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!uploadFile) {
      alert('Please select a PDF or Word document (.pdf, .doc, .docx)');
      return;
    }

    const formData = new FormData();
    formData.append('file', uploadFile);
    formData.append('jobId', id);
    if (uploadTargetFolder) formData.append('folderId', uploadTargetFolder);
    if (uploadTitle.trim()) formData.append('title', uploadTitle.trim());

    setUploading(true);
    try {
      const res = await fetch('/api/documents/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });

      if (res.ok) {
        setShowUploadModal(false);
        setUploadFile(null);
        setUploadTitle('');
        loadJobData();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to upload document');
      }
    } catch (err) {
      alert('Upload error: ' + err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleAuditPhotoUpload = (e) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewAuditPhotos((prev) => [...prev, { name: file.name, url: reader.result, description: '' }]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleCreateAudit = async (e) => {
    e.preventDefault();
    if (!newAuditTitle.trim()) return;
    setAuditSubmitting(true);

    try {
      const res = await fetch('/api/audits', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          jobNumber: job.job_number,
          title: newAuditTitle.trim(),
          status: newAuditStatus,
          score: Number(newAuditScore) || 100,
          notes: newAuditNotes.trim(),
          photos: newAuditPhotos,
          signerName: user ? `${user.firstName} ${user.lastName}` : 'Inspector'
        })
      });

      if (res.ok) {
        setShowAuditModal(false);
        setNewAuditNotes('');
        setNewAuditPhotos([]);
        loadJobData();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to create audit');
      }
    } catch (err) {
      alert('Audit error: ' + err.message);
    } finally {
      setAuditSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-16 text-slate-400 space-x-2">
        <Loader2 className="w-5 h-5 animate-spin text-amber-500" />
        <span className="text-sm">Loading job data & compliance stats...</span>
      </div>
    );
  }

  if (!job) {
    return <div className="p-8 text-center text-slate-500 text-sm">Job project not found.</div>;
  }

  const isFull = job.complianceScore === 100;
  const filteredDocs = documents.filter((doc) => {
    if (selectedFolderId === 'all') return true;
    return String(doc.folder_id) === String(selectedFolderId);
  });

  return (
    <div className="flex-1 bg-white min-h-full flex flex-col">
      {/* Top Header */}
      <div className="border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
        <div className="flex items-center space-x-3.5">
          <Link
            to="/jobs"
            className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition"
            title="Back to All Jobs"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="flex items-center space-x-2 flex-wrap">
              <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                #{job.job_number}
              </span>
              <h1 className="text-base sm:text-lg font-bold text-slate-900">{job.title}</h1>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${isFull ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
                  }`}
              >
                {isFull ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>100% Compliant</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                    <span>{job.complianceScore}% Compliant • Inspections Required</span>
                  </>
                )}
              </span>
            </div>
            <div className="flex items-center space-x-3 text-xs text-slate-400 mt-1">
              {job.client_name && (
                <span className="flex items-center gap-1 font-medium text-slate-600">
                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                  {job.client_name}
                </span>
              )}
              {job.location && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {job.location}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          <button
            onClick={() => setShowAuditModal(true)}
            className="flex items-center space-x-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-xs font-semibold transition cursor-pointer"
          >
            <Flag className="w-3.5 h-3.5 text-amber-600" />
            <span>New Site Audit</span>
          </button>
          <button
            onClick={() => setShowUploadModal(true)}
            className="flex items-center space-x-1 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-md text-xs font-bold shadow-xs transition cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload File</span>
          </button>
        </div>
      </div>

      {/* Job Schedule Bar (Start / End Dates excluding Mob & Demob) */}
      <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 text-xs">
        {editingSchedule && canViewAudits ? (
          <form onSubmit={handleSaveSchedule} className="flex flex-wrap items-center gap-2 w-full">
            <label className="flex items-center gap-1.5 text-slate-600">
              <span className="font-semibold text-[11px] uppercase">Start (Mob):</span>
              <input
                type="date"
                value={scheduleStart}
                onChange={(e) => setScheduleStart(e.target.value)}
                className="px-2 py-1 bg-white border border-slate-300 rounded text-xs text-slate-800"
              />
            </label>
            <label className="flex items-center gap-1.5 text-slate-600">
              <span className="font-semibold text-[11px] uppercase">End (Demob):</span>
              <input
                type="date"
                value={scheduleEnd}
                onChange={(e) => setScheduleEnd(e.target.value)}
                className="px-2 py-1 bg-white border border-slate-300 rounded text-xs text-slate-800"
              />
            </label>
            <button
              type="submit"
              disabled={savingSchedule}
              className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs cursor-pointer"
            >
              {savingSchedule ? 'Saving...' : 'Save Dates'}
            </button>
            <button
              type="button"
              onClick={() => setEditingSchedule(false)}
              className="px-2 py-1 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Cancel
            </button>
          </form>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-600" />
                <strong>Schedule:</strong>{' '}
                {job.start_date && job.end_date
                  ? `${new Date(job.start_date).toLocaleDateString()} – ${new Date(job.end_date).toLocaleDateString()}`
                  : 'Dates not set'}
              </span>
              {job.required_days !== null && job.required_days !== undefined && (
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[11px]">
                  {job.required_days} active field {job.required_days === 1 ? 'day' : 'days'} required (excl. mob &amp; demob)
                </span>
              )}
            </div>
            {canViewAudits && (
              <button
                type="button"
                onClick={() => setEditingSchedule(true)}
                className="text-xs font-semibold text-sky-600 hover:text-sky-700 cursor-pointer"
              >
                {job.start_date ? 'Edit Job Dates' : '+ Set Start & End Dates'}
              </button>
            )}
          </>
        )}
      </div>

      {/* Inspection Compliance Health Overview KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border-b border-slate-200 bg-slate-50/60 divide-x divide-y sm:divide-y-0 divide-slate-200 text-xs">
        {/* Tailgate */}
        <div className="p-3.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
            <span className="flex items-center gap-1">
              <Users2 className="w-3.5 h-3.5 text-slate-400" />
              <span>Tailgates</span>
            </span>
            {job.tailgate_count > 0 ? (
              <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1 rounded">SATISFIED</span>
            ) : (
              <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-1 rounded">REQUIRED</span>
            )}
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1">{job.tailgate_count || 0}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {job.tailgate_count > 0 ? 'Daily meeting logged' : 'No tailgate recorded'}
          </div>
        </div>

        {/* Vehicle Pre-Trip */}
        <div className="p-3.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
            <span className="flex items-center gap-1">
              <Truck className="w-3.5 h-3.5 text-slate-400" />
              <span>Vehicle Insp</span>
            </span>
            {job.vehicle_count > 0 ? (
              <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1 rounded">SATISFIED</span>
            ) : (
              <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-1 rounded">REQUIRED</span>
            )}
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1">{job.vehicle_count || 0}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {job.vehicle_count > 0 ? 'Pre-trip walkaround passed' : 'Pre-trip check missing'}
          </div>
        </div>

        {/* Gas Monitor Bump */}
        <div className="p-3.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
            <span className="flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-slate-400" />
              <span>Gas Bump Log</span>
            </span>
            {job.gas_bump_count > 0 ? (
              <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1 rounded">SATISFIED</span>
            ) : (
              <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-1 rounded">REQUIRED</span>
            )}
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1">{job.gas_bump_count || 0}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {job.gas_bump_count > 0 ? 'Sensors bumped today' : 'Bump test sheet missing'}
          </div>
        </div>

        {/* IIA Cards */}
        <div className="p-3.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
            <span className="flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-indigo-500" />
              <span>IIA Cards</span>
            </span>
            <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-1 rounded">LOGGED</span>
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1">{job.iia_count || 0}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Hazard & incident reports
          </div>
        </div>

        {/* Site Audits (Safety & Admin only) */}
        {canViewAudits && (
          <div className="p-3.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
              <span className="flex items-center gap-1">
                <FileCheck2 className="w-3.5 h-3.5 text-slate-400" />
                <span>Safety Audits</span>
              </span>
              <span className="text-[10px] font-bold text-slate-600 bg-slate-200 px-1 rounded">
                {audits.length > 0 ? 'ACTIVE' : 'OPTIONAL'}
              </span>
            </div>
            <div className="text-xl font-bold text-slate-900 mt-1">{audits.length || 0}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Formal site safety audits
            </div>
          </div>
        )}
      </div>

      {/* Required Inspections Checklist Action Box */}
      <div className="border-b border-slate-200 px-6 py-3.5 bg-slate-50/30">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4 text-amber-500" />
            <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
              Required Associated Inspections & Compliance Action Center
            </h2>
          </div>
          <div className="text-xs text-slate-500">
            {isFull ? (
              <span className="text-emerald-700 font-semibold flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> All required field safety inspections completed for this job
              </span>
            ) : (
              <span className="text-amber-700 font-semibold flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Please complete missing required inspections below
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
          {/* Card 1: Daily Tailgate */}
          <div className="p-3 bg-white border border-slate-200 rounded-lg flex items-center justify-between shadow-2xs">
            <div className="min-w-0 pr-2">
              <div className="flex items-center space-x-1.5">
                <span className={`w-2 h-2 rounded-full ${job.tailgate_count > 0 ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                <h4 className="text-xs font-bold text-slate-900 truncate">Daily Tailgate Meeting</h4>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {job.required_days > 0
                  ? `${job.tailgate_count || 0} / ${job.required_days} required`
                  : job.tailgate_count > 0
                  ? `✓ ${job.tailgate_count} meeting(s) logged`
                  : '⚠️ Missing for this job'}
              </p>
            </div>
            <Link
              to={getQuickFormUrl(['tailgate'])}
              className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded text-xs font-bold whitespace-nowrap transition"
            >
              + Start Tailgate
            </Link>
          </div>

          {/* Card 2: Commercial Vehicle Pre-Trip */}
          <div className="p-3 bg-white border border-slate-200 rounded-lg flex items-center justify-between shadow-2xs">
            <div className="min-w-0 pr-2">
              <div className="flex items-center space-x-1.5">
                <span className={`w-2 h-2 rounded-full ${job.vehicle_count > 0 ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                <h4 className="text-xs font-bold text-slate-900 truncate">Commercial Vehicle Insp</h4>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {job.required_days > 0
                  ? `${job.vehicle_count || 0} / ${job.required_days} required`
                  : job.vehicle_count > 0
                  ? `✓ ${job.vehicle_count} inspection(s) logged`
                  : '⚠️ Missing pre-trip check'}
              </p>
            </div>
            <Link
              to={getQuickFormUrl(['pre-trip', 'pretrip', 'commercial vehicle', 'vehicle insp'])}
              className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded text-xs font-bold whitespace-nowrap transition"
            >
              + Start Pre-Trip
            </Link>
          </div>

          {/* Card 3: Gas Monitor Bump Test */}
          <div className="p-3 bg-white border border-slate-200 rounded-lg flex items-center justify-between shadow-2xs">
            <div className="min-w-0 pr-2">
              <div className="flex items-center space-x-1.5">
                <span className={`w-2 h-2 rounded-full ${job.gas_bump_count > 0 ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                <h4 className="text-xs font-bold text-slate-900 truncate">Gas Monitor Bump Test</h4>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {job.required_days > 0
                  ? `${job.gas_bump_count || 0} / ${job.required_days} required`
                  : job.gas_bump_count > 0
                  ? `✓ ${job.gas_bump_count} log sheet(s)`
                  : '⚠️ Bump sheet missing'}
              </p>
            </div>
            <Link
              to={getQuickFormUrl(['bump', 'gas monitor'])}
              className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded text-xs font-bold whitespace-nowrap transition"
            >
              + Bump Sheet
            </Link>
          </div>

          {/* Card 4: IIA Card */}
          <div className="p-3 bg-white border border-slate-200 rounded-lg flex items-center justify-between shadow-2xs">
            <div className="min-w-0 pr-2">
              <div className="flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full bg-indigo-500" />
                <h4 className="text-xs font-bold text-slate-900 truncate">IIA / Hazard Card</h4>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {job.iia_count > 0 ? `${job.iia_count} card(s) logged` : 'Report hazard or near-miss'}
              </p>
            </div>
            <Link
              to={getQuickFormUrl(['iia', 'hazard card', 'incident / injury'])}
              className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 rounded text-xs font-bold whitespace-nowrap transition"
            >
              + Log IIA Card
            </Link>
          </div>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="border-b border-slate-200 px-6 flex items-center space-x-6 text-xs font-semibold bg-white">
        <button
          onClick={() => setActiveTab('compliance')}
          className={`py-3 border-b-2 transition cursor-pointer flex items-center gap-1.5 ${activeTab === 'compliance'
              ? 'border-amber-500 text-amber-900 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
        >
          <ShieldCheck className="w-4 h-4 text-amber-500" />
          <span>Associated Inspections ({submissions.length})</span>
        </button>

        {canViewAudits && (
          <button
            onClick={() => setActiveTab('audits')}
            className={`py-3 border-b-2 transition cursor-pointer flex items-center gap-1.5 ${activeTab === 'audits'
                ? 'border-amber-500 text-amber-900 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
          >
            <FileCheck2 className="w-4 h-4 text-slate-400" />
            <span>Safety Audits ({audits.length})</span>
          </button>
        )}

        <button
          onClick={() => setActiveTab('documents')}
          className={`py-3 border-b-2 transition cursor-pointer flex items-center gap-1.5 ${activeTab === 'documents'
              ? 'border-amber-500 text-amber-900 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
        >
          <Folder className="w-4 h-4 text-slate-400" />
          <span>Job Documents & Folders ({documents.length})</span>
        </button>
      </div>

      {/* TAB 1: Associated Inspections Submissions List */}
      {activeTab === 'compliance' && (
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {submissions.length > 0 && (
            <div className="px-6 py-2 bg-slate-100/70 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
              <div className="flex items-center space-x-2">
                <button
                  onClick={toggleSubSelectAll}
                  className="flex items-center space-x-1.5 text-slate-700 hover:text-slate-900 font-semibold cursor-pointer"
                >
                  {selectedSubIds.length > 0 && selectedSubIds.length === submissions.length ? (
                    <CheckSquare className="w-4 h-4 text-amber-500" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400" />
                  )}
                  <span>
                    {selectedSubIds.length === submissions.length
                      ? 'Deselect All'
                      : `Select All (${submissions.length})`}
                  </span>
                </button>
                {selectedSubIds.length > 0 && (
                  <span className="text-amber-800 font-bold bg-amber-100 px-2 py-0.5 rounded-full text-[11px]">
                    {selectedSubIds.length} selected
                  </span>
                )}
              </div>

              {selectedSubIds.length > 0 && (
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setBatchSendOpen(true)}
                    className="inline-flex items-center space-x-1.5 px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs transition cursor-pointer shadow-xs"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Selected to Client ({selectedSubIds.length})</span>
                  </button>
                  <button
                    onClick={() => setSelectedSubIds([])}
                    className="text-slate-500 hover:text-slate-800 text-xs cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
          )}

          {submissions.length === 0 ? (
            <div className="p-16 text-center text-slate-400 text-sm space-y-3">
              <Activity className="w-10 h-10 mx-auto text-slate-300" />
              <p className="font-semibold text-slate-700">No inspections submitted for this job yet.</p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Use the quick buttons above to start a Daily Tailgate Meeting, Commercial Vehicle Pre-Trip, or Gas Monitor Bump Test.
              </p>
            </div>
          ) : (
            submissions.map((sub) => {
              const isTailgate = sub.form_title?.toLowerCase().includes('tailgate');
              const isVehicle = sub.form_title?.toLowerCase().includes('vehicle');
              const isGas = sub.form_title?.toLowerCase().includes('gas monitor');
              const isIIA = sub.form_title?.toLowerCase().includes('iia') || sub.form_title?.toLowerCase().includes('incident');
              const isSelected = selectedSubIds.includes(sub.id);

              return (
                <div
                  key={sub.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between px-6 py-3.5 transition gap-2 ${isSelected ? 'bg-amber-50/60' : 'hover:bg-slate-50'
                    }`}
                >
                  <div className="flex items-center space-x-3 min-w-0 pr-4">
                    {/* Checkbox */}
                    <div
                      onClick={(e) => toggleSubSelect(sub.id, e)}
                      className="p-1 text-slate-400 hover:text-amber-600 cursor-pointer shrink-0"
                      title={isSelected ? 'Deselect item' : 'Select for batch sending'}
                    >
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 text-amber-500" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-300 hover:text-slate-500" />
                      )}
                    </div>

                    <div
                      className={`p-2 rounded-md shrink-0 ${isTailgate
                          ? 'bg-amber-50 text-amber-700'
                          : isVehicle
                            ? 'bg-blue-50 text-blue-700'
                            : isGas
                              ? 'bg-emerald-50 text-emerald-700'
                              : isIIA
                                ? 'bg-indigo-50 text-indigo-700'
                                : 'bg-slate-100 text-slate-700'
                        }`}
                    >
                      {isTailgate && <Users2 className="w-4 h-4" />}
                      {isVehicle && <Truck className="w-4 h-4" />}
                      {isGas && <Activity className="w-4 h-4" />}
                      {isIIA && <AlertTriangle className="w-4 h-4" />}
                      {!isTailgate && !isVehicle && !isGas && !isIIA && <FileText className="w-4 h-4" />}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center space-x-2">
                        <h4 className="text-xs font-bold text-slate-900 truncate">{sub.form_title}</h4>
                        <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1 rounded">
                          SUB-#{sub.id}
                        </span>
                        <span className="text-[10px] uppercase font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                          {sub.status || 'Completed'}
                        </span>
                      </div>
                      <div className="flex items-center space-x-2 text-[11px] text-slate-400 mt-0.5">
                        <span>Submitted by {sub.first_name} {sub.last_name}</span>
                        <span>•</span>
                        <span>{new Date(sub.submitted_at).toLocaleDateString()} at {new Date(sub.submitted_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 shrink-0 self-end sm:self-center">
                    {sub.pdf_path && (
                      <button
                        onClick={() =>
                          setViewingDoc({
                            title: sub.form_title,
                            original_name: `${sub.form_title} (Signed).pdf`,
                            file_path: sub.pdf_path
                          })
                        }
                        className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded transition flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View PDF</span>
                      </button>
                    )}

                    <button
                      onClick={() =>
                        setEmailModal({
                          isOpen: true,
                          submissionId: sub.id,
                          formTitle: sub.form_title,
                          jobNumber: job.job_number
                        })
                      }
                      className="px-2.5 py-1 text-xs bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded transition flex items-center gap-1 cursor-pointer shadow-xs"
                      title="Send signed document directly to client email"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Email Client</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: Audits List */}
      {canViewAudits && activeTab === 'audits' && (
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          <div className="px-6 py-2.5 bg-slate-50/50 flex items-center justify-between border-b border-slate-100">
            <span className="text-xs text-slate-500 font-medium">
              Formal safety inspections & compliance audits logged for Job #{job.job_number}
            </span>
            <button
              onClick={() => setShowAuditModal(true)}
              className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded transition"
            >
              + Conduct Site Audit
            </button>
          </div>

          {audits.length === 0 ? (
            <div className="p-16 text-center text-slate-400 text-sm space-y-2">
              <FileCheck2 className="w-8 h-8 mx-auto text-slate-300" />
              <p>No safety audits logged for this job yet.</p>
              <button
                onClick={() => setShowAuditModal(true)}
                className="text-xs text-amber-600 font-semibold hover:underline"
              >
                Conduct First Audit
              </button>
            </div>
          ) : (
            audits.map((a) => {
              const isPassed = a.status === 'passed';
              const isCond = a.status === 'conditional';

              return (
                <div
                  key={a.id}
                  className="flex items-center justify-between px-6 py-3.5 hover:bg-slate-50 transition"
                >
                  <div className="flex items-center space-x-3.5 min-w-0 pr-4">
                    <div
                      className={`p-2 rounded-md shrink-0 ${isPassed
                          ? 'bg-emerald-50 text-emerald-600'
                          : isCond
                            ? 'bg-amber-50 text-amber-600'
                            : 'bg-rose-50 text-rose-600'
                        }`}
                    >
                      <Flag className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center space-x-2">
                        <h4 className="text-xs font-semibold text-slate-900 truncate">{a.title}</h4>
                        <span
                          className={`text-[10px] font-bold uppercase px-1.5 py-0.2 rounded ${isPassed
                              ? 'bg-emerald-100 text-emerald-800'
                              : isCond
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                        >
                          {a.status}
                        </span>
                        {a.score != null && (
                          <span className="text-[10px] font-mono text-slate-600 bg-slate-100 px-1 rounded">
                            {a.score}% Score
                          </span>
                        )}
                      </div>
                      <div className="flex items-center space-x-2 text-[11px] text-slate-400 mt-0.5">
                        <span>Auditor: {a.first_name} {a.last_name || a.signer_name}</span>
                        <span>•</span>
                        <span>{new Date(a.created_at).toLocaleDateString()}</span>
                        {a.notes && (
                          <>
                            <span>•</span>
                            <span className="truncate max-w-xs text-slate-500">"{a.notes}"</span>
                          </>
                        )}
                      </div>
                      {(() => {
                        let pics = [];
                        try { pics = JSON.parse(a.photos_json || '[]'); } catch {}
                        if (pics.length === 0) return null;
                        return (
                          <div className="flex flex-wrap gap-2 mt-2">
                            {pics.map((p, idx) => {
                              const imgSrc = p.url || p;
                              const desc = p.description || '';
                              return (
                                <div key={idx} className="border border-slate-200 rounded overflow-hidden bg-white max-w-[140px]">
                                  <img
                                    src={imgSrc}
                                    alt={desc || p.name || `Audit photo ${idx + 1}`}
                                    onClick={() => setEnlargedPhoto({ url: imgSrc, description: desc })}
                                    className="w-24 h-16 object-cover cursor-pointer hover:opacity-85 transition"
                                  />
                                  {desc && (
                                    <div className="px-1.5 py-0.5 text-[10px] text-slate-600 truncate border-t border-slate-100" title={desc}>
                                      {desc}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: Job Documents & Folders (Original Explorer) */}
      {activeTab === 'documents' && (
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Left Folder Nav */}
          <div className="w-full md:w-64 border-r border-slate-200 bg-slate-50/50 p-3 space-y-1 shrink-0 overflow-y-auto">
            <div className="flex items-center justify-between px-3 py-1.5 text-[10px] uppercase font-bold text-slate-400">
              <span>Folders</span>
              <button
                onClick={() => setShowNewFolderModal(true)}
                className="text-amber-600 hover:text-amber-700 font-bold lowercase"
              >
                + new
              </button>
            </div>

            <button
              onClick={() => setSelectedFolderId('all')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium transition cursor-pointer ${selectedFolderId === 'all'
                  ? 'bg-amber-50 text-amber-900 font-bold border border-amber-200/80'
                  : 'text-slate-600 hover:bg-slate-200/50'
                }`}
            >
              <div className="flex items-center space-x-2 truncate">
                <Folder className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="truncate">All Documents</span>
              </div>
              <span className="text-[10px] text-slate-400">{documents.length}</span>
            </button>

            {folders.map((f) => {
              const count = documents.filter((d) => d.folder_id === f.id).length;
              return (
                <button
                  key={f.id}
                  onClick={() => setSelectedFolderId(String(f.id))}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium transition cursor-pointer ${selectedFolderId === String(f.id)
                      ? 'bg-amber-50 text-amber-900 font-bold border border-amber-200/80'
                      : 'text-slate-600 hover:bg-slate-200/50'
                    }`}
                >
                  <div className="flex items-center space-x-2 truncate">
                    <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="truncate">{f.name}</span>
                  </div>
                  <span className="text-[10px] text-slate-400">{count}</span>
                </button>
              );
            })}
          </div>

          {/* Right Documents List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {filteredDocs.length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-sm space-y-2">
                <FileText className="w-8 h-8 mx-auto text-slate-300" />
                <p>No documents uploaded to this folder yet.</p>
                <button
                  onClick={() => setShowUploadModal(true)}
                  className="text-xs text-amber-600 font-semibold hover:underline"
                >
                  Upload PDF or Word Document
                </button>
              </div>
            ) : (
              filteredDocs.map((doc) => {
                const isWord =
                  doc.original_name?.toLowerCase().endsWith('.docx') ||
                  doc.original_name?.toLowerCase().endsWith('.doc');

                return (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between px-6 py-3.5 hover:bg-slate-50 transition"
                  >
                    <div className="flex items-center space-x-3 min-w-0 pr-4">
                      <div
                        className={`p-2 rounded-md shrink-0 ${isWord ? 'bg-blue-50 text-blue-600' : 'bg-rose-50 text-rose-600'
                          }`}
                      >
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-semibold text-slate-900 truncate">
                          {doc.title || doc.original_name}
                        </h4>
                        <div className="flex items-center space-x-2 text-[11px] text-slate-400 mt-0.5">
                          <span className="font-mono text-slate-500">{doc.original_name}</span>
                          <span>•</span>
                          <span>{(doc.file_size / 1024).toFixed(1)} KB</span>
                          <span>•</span>
                          <span>{new Date(doc.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2 shrink-0">
                      <button
                        onClick={() => setViewingDoc(doc)}
                        className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded transition flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                      <a
                        href={doc.file_path}
                        download={doc.original_name}
                        className="p-1.5 text-slate-400 hover:text-slate-700 rounded transition"
                        title="Download"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Modal: New Folder */}
      {showNewFolderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-sm p-5 space-y-3 shadow-xl">
            <h3 className="font-bold text-slate-900 text-sm">Create Folder</h3>
            <form onSubmit={handleCreateFolder} className="space-y-3">
              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">
                  Folder Name *
                </label>
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="e.g. Permits & Safety Specs"
                  required
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-md text-slate-900 text-xs focus:ring-1 focus:ring-amber-500"
                />
              </div>
              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowNewFolderModal(false)}
                  className="px-3 py-1 text-xs text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs cursor-pointer"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Upload Document */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-5 space-y-3 shadow-xl">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <Upload className="w-4 h-4 text-amber-500" />
              <span>Upload Job Document</span>
            </h3>

            <form onSubmit={handleUploadDocument} className="space-y-3">
              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Folder</label>
                <select
                  value={uploadTargetFolder}
                  onChange={(e) => setUploadTargetFolder(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-md text-slate-900 text-xs focus:ring-1 focus:ring-amber-500"
                >
                  <option value="">Root Folder</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Title</label>
                <input
                  type="text"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="Optional display name"
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-md text-slate-900 text-xs focus:ring-1 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">
                  File (PDF or Word) *
                </label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => setUploadFile(e.target.files[0] || null)}
                  required
                  className="w-full text-xs text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-slate-100 hover:file:bg-slate-200"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="px-3 py-1 text-xs text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs cursor-pointer disabled:opacity-50"
                >
                  {uploading ? 'Uploading...' : 'Upload'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: New Site Audit */}
      {showAuditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-5 space-y-3 shadow-xl">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <Flag className="w-4 h-4 text-amber-500" />
              <span>Record Site Safety Audit (Job #{job.job_number})</span>
            </h3>

            <form onSubmit={handleCreateAudit} className="space-y-3">
              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Audit Title *</label>
                <input
                  type="text"
                  value={newAuditTitle}
                  onChange={(e) => setNewAuditTitle(e.target.value)}
                  required
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-md text-slate-900 text-xs focus:ring-1 focus:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Status</label>
                  <select
                    value={newAuditStatus}
                    onChange={(e) => setNewAuditStatus(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-md text-slate-900 text-xs"
                  >
                    <option value="passed">Passed</option>
                    <option value="conditional">Conditional Pass</option>
                    <option value="failed">Failed / Action Req.</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Score (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={newAuditScore}
                    onChange={(e) => setNewAuditScore(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-md text-slate-900 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Inspector Notes</label>
                <textarea
                  rows={3}
                  value={newAuditNotes}
                  onChange={(e) => setNewAuditNotes(e.target.value)}
                  placeholder="Observations, corrective actions required, or notes..."
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-md text-slate-900 text-xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs uppercase font-semibold text-slate-600">
                    Audit Pictures ({newAuditPhotos.length})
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
                {newAuditPhotos.length > 0 && (
                  <div className="space-y-2 max-h-40 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded">
                    {newAuditPhotos.map((p, idx) => (
                      <div key={idx} className="flex items-center space-x-2.5 bg-white p-1.5 rounded border border-slate-200">
                        <img src={p.url} alt={p.name} className="w-12 h-12 rounded object-cover border border-slate-100 shrink-0" />
                        <input
                          type="text"
                          value={p.description || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNewAuditPhotos((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, description: val } : item))
                            );
                          }}
                          placeholder="Photo description / caption..."
                          className="flex-1 px-2 py-1 text-xs border border-slate-200 rounded text-slate-800 focus:outline-none focus:border-amber-500"
                        />
                        <button
                          type="button"
                          onClick={() => setNewAuditPhotos((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                          title="Remove photo"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAuditModal(false)}
                  className="px-3 py-1 text-xs text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={auditSubmitting}
                  className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs cursor-pointer disabled:opacity-50"
                >
                  {auditSubmitting ? 'Submitting...' : 'Save Audit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Document Viewer Modal */}
      <DocumentViewer
        isOpen={!!viewingDoc}
        onClose={() => setViewingDoc(null)}
        document={viewingDoc}
      />

      {/* Email Document Modal */}
      <EmailDocumentModal
        isOpen={emailModal.isOpen}
        onClose={() => setEmailModal({ isOpen: false, submissionId: null, formTitle: '', jobNumber: '' })}
        submissionId={emailModal.submissionId}
        formTitle={emailModal.formTitle}
        jobNumber={emailModal.jobNumber}
        token={token}
      />

      {/* Batch Send Modal */}
      <BatchSendModal
        isOpen={batchSendOpen}
        onClose={() => setBatchSendOpen(false)}
        selectedSubmissions={selectedSubmissionsList}
        token={token}
        onSuccess={() => setSelectedSubIds([])}
      />

      {/* Fullscreen Audit Photo Preview */}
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
    </div>
  );
}

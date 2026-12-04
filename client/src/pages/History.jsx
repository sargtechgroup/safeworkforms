import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import {
  FileCheck2,
  Calendar,
  Search,
  Eye,
  Download,
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
  Filter,
  Share2,
  Mail,
  CheckSquare,
  Square,
  Send,
  X,
  Copy,
  RefreshCw
} from 'lucide-react';
import DocumentViewer from '../components/DocumentViewer';
import ShareRemoteModal from '../components/ShareRemoteModal';
import EmailDocumentModal from '../components/EmailDocumentModal';
import BatchSendModal from '../components/BatchSendModal';

export default function History({ activeJob }) {
  const navigate = useNavigate();
  const { token } = useAuth();
  const [submissions, setSubmissions] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [divisions, setDivisions] = useState([]);

  const [selectedJob, setSelectedJob] = useState(activeJob ? String(activeJob.id) : '');
  const [selectedDivision, setSelectedDivision] = useState('');
  const [startDate, setStartDate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Multi-select state
  const [selectedIds, setSelectedIds] = useState([]);
  const [batchSendOpen, setBatchSendOpen] = useState(false);

  const [viewingDoc, setViewingDoc] = useState(null);
  const [shareDoc, setShareDoc] = useState(null);
  const [emailDoc, setEmailDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [openJobs, setOpenJobs] = useState({});
  const [openFormFolders, setOpenFormFolders] = useState({});

  const headers = { Authorization: `Bearer ${token}` };

  const loadHistory = async () => {
    try {
      let queryParams = new URLSearchParams();
      if (selectedJob) queryParams.append('jobId', selectedJob);
      if (selectedDivision) queryParams.append('divisionId', selectedDivision);
      if (startDate) queryParams.append('startDate', startDate);

      const [histRes, jobsRes, divRes] = await Promise.all([
        fetch(`/api/forms/submissions/history?${queryParams.toString()}`, { headers }),
        fetch('/api/jobs', { headers }),
        fetch('/api/divisions', { headers })
      ]);

      if (histRes.ok) setSubmissions(await histRes.json());
      if (jobsRes.ok) setJobs(await jobsRes.json());
      if (divRes.ok) setDivisions(await divRes.json());
    } catch (err) {
      console.error('Error loading history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [selectedJob, selectedDivision, startDate, token]);

  const filtered = submissions.filter((sub) => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      sub.form_title?.toLowerCase().includes(term) ||
      sub.job_number?.toLowerCase().includes(term) ||
      sub.job_title?.toLowerCase().includes(term) ||
      sub.signer_name?.toLowerCase().includes(term) ||
      sub.signers_list?.toLowerCase().includes(term)
    );
  });

  // Group submissions: Job folder (job number + name) -> Form type subfolder (FLHA / Bump Test / Tailgate / etc.)
  const jobGroups = React.useMemo(() => {
    const jobMap = new Map();
    for (const sub of filtered) {
      const jobKey = sub.job_number ? `job:${sub.job_number}` : 'job:__general__';
      if (!jobMap.has(jobKey)) {
        jobMap.set(jobKey, {
          key: jobKey,
          jobNumber: sub.job_number || null,
          jobTitle: sub.job_title || '',
          items: [],
          formMap: new Map()
        });
      }
      const group = jobMap.get(jobKey);
      group.items.push(sub);

      const formTitle = sub.form_title || 'Safety Document';
      if (!group.formMap.has(formTitle)) {
        group.formMap.set(formTitle, []);
      }
      group.formMap.get(formTitle).push(sub);
    }

    return Array.from(jobMap.values()).map((group) => ({
      key: group.key,
      jobNumber: group.jobNumber,
      jobTitle: group.jobTitle,
      items: group.items,
      formFolders: Array.from(group.formMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([formTitle, docs]) => ({
          key: `${group.key}::${formTitle}`,
          formTitle,
          docs
        }))
    }));
  }, [filtered]);

  const isSearching = Boolean(searchTerm.trim());

  const isJobOpen = (jobKey) =>
    openJobs[jobKey] !== undefined
      ? openJobs[jobKey]
      : jobGroups.length === 1 || isSearching;

  const isFormFolderOpen = (folderKey) =>
    openFormFolders[folderKey] !== undefined
      ? openFormFolders[folderKey]
      : isSearching;

  const toggleJobFolder = (jobKey) => {
    setOpenJobs((prev) => ({ ...prev, [jobKey]: !isJobOpen(jobKey) }));
  };

  const toggleFormFolder = (folderKey) => {
    setOpenFormFolders((prev) => ({ ...prev, [folderKey]: !isFormFolderOpen(folderKey) }));
  };

  const areAllExpanded =
    jobGroups.length > 0 &&
    jobGroups.every(
      (g) => isJobOpen(g.key) && g.formFolders.every((f) => isFormFolderOpen(f.key))
    );

  const toggleExpandAll = () => {
    const nextOpen = !areAllExpanded;
    const nextJobs = {};
    const nextForms = {};
    for (const g of jobGroups) {
      nextJobs[g.key] = nextOpen;
      for (const f of g.formFolders) {
        nextForms[f.key] = nextOpen;
      }
    }
    setOpenJobs(nextJobs);
    setOpenFormFolders(nextForms);
  };

  const toggleGroupSelection = (docs, e) => {
    if (e) e.stopPropagation();
    const docIds = docs.map((d) => d.id);
    const allSelected = docIds.length > 0 && docIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !docIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...docIds])));
    }
  };

  const toggleSelect = (id, e) => {
    if (e) e.stopPropagation();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filtered.length && filtered.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((s) => s.id));
    }
  };

  const selectedSubmissions = submissions.filter((s) => selectedIds.includes(s.id));

  return (
    <div className="flex-1 min-w-0 bg-white min-h-full flex flex-col relative overflow-x-hidden">
      {/* Top Header */}
      <div className="border-b border-slate-200 px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-amber-500" />
            <span>Signed Documents</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Chronological audit trail of digital sign-offs with batch delivery to clients.
          </p>
        </div>

        {selectedIds.length > 0 && (
          <button
            onClick={() => setBatchSendOpen(true)}
            className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs transition cursor-pointer shadow-xs"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send Selected to Client ({selectedIds.length})</span>
          </button>
        )}
      </div>

      {/* Filter / Search Bar */}
      <div className="px-4 sm:px-6 py-3 border-b border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by form or signer..."
            className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-900 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
          <select
            value={selectedJob}
            onChange={(e) => setSelectedJob(e.target.value)}
            className="flex-1 sm:flex-none min-w-0 max-w-full sm:max-w-[220px] px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-700 truncate"
          >
            <option value="">All Jobs</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                #{j.job_number}{j.title ? ` — ${j.title}` : ''}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-2.5 py-1 bg-white border border-slate-200 rounded-md text-xs text-slate-700 max-w-full"
          />

          {(selectedJob || selectedDivision || startDate || searchTerm) && (
            <button
              onClick={() => {
                setSelectedJob('');
                setSelectedDivision('');
                setStartDate('');
                setSearchTerm('');
              }}
              className="text-xs text-slate-500 hover:text-slate-800 font-medium"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Bulk Selection & Folder Controls Bar */}
      {filtered.length > 0 && (
        <div className="px-4 sm:px-6 py-2 bg-slate-100/60 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <div className="flex items-center space-x-2">
            <button
              onClick={toggleSelectAll}
              className="flex items-center space-x-1.5 text-slate-700 hover:text-slate-900 font-semibold cursor-pointer"
            >
              {selectedIds.length > 0 && selectedIds.length === filtered.length ? (
                <CheckSquare className="w-4 h-4 text-amber-500" />
              ) : (
                <Square className="w-4 h-4 text-slate-400" />
              )}
              <span>
                {selectedIds.length === filtered.length && filtered.length > 0
                  ? 'Deselect All'
                  : `Select All (${filtered.length})`}
              </span>
            </button>
            {selectedIds.length > 0 && (
              <span className="text-amber-800 font-bold bg-amber-100 px-2 py-0.5 rounded-full text-[11px]">
                {selectedIds.length} selected
              </span>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={toggleExpandAll}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 px-2.5 py-1 rounded transition cursor-pointer"
            >
              {areAllExpanded ? 'Collapse All' : 'Expand All'}
            </button>

            {selectedIds.length > 0 && (
              <>
                <button
                  onClick={() => setBatchSendOpen(true)}
                  className="inline-flex items-center space-x-1 text-xs font-bold text-amber-900 hover:text-amber-950 bg-amber-200/80 hover:bg-amber-300 px-2.5 py-1 rounded transition cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email Selected ({selectedIds.length})</span>
                </button>
                <button
                  onClick={() => setSelectedIds([])}
                  className="text-slate-500 hover:text-slate-800 text-xs"
                >
                  Clear
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Nested Folder Tree: Job Folder -> Safety Document Type Subfolder -> Signed Docs */}
      <div className="flex-1 p-3 sm:p-6 space-y-3 bg-slate-50/40">
        {jobGroups.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-sm bg-white border border-slate-200 rounded-lg">
            No signed safety documents found matching this filter.
          </div>
        ) : (
          jobGroups.map((jobGroup) => {
            const jobOpen = isJobOpen(jobGroup.key);
            const jobAllSelected =
              jobGroup.items.length > 0 &&
              jobGroup.items.every((d) => selectedIds.includes(d.id));
            const jobSomeSelected =
              !jobAllSelected &&
              jobGroup.items.some((d) => selectedIds.includes(d.id));

            return (
              <div
                key={jobGroup.key}
                className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs"
              >
                {/* Level 1: Job Folder Header */}
                <div
                  onClick={() => toggleJobFolder(jobGroup.key)}
                  className="flex items-center justify-between px-3.5 sm:px-5 py-3 bg-slate-50 hover:bg-slate-100/80 border-b border-slate-200/80 cursor-pointer transition gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      onClick={(e) => toggleGroupSelection(jobGroup.items, e)}
                      className="p-1 text-slate-400 hover:text-amber-600 cursor-pointer shrink-0"
                      title={jobAllSelected ? 'Deselect all in job' : 'Select all in job'}
                    >
                      {jobAllSelected ? (
                        <CheckSquare className="w-4 h-4 text-amber-500" />
                      ) : jobSomeSelected ? (
                        <CheckSquare className="w-4 h-4 text-amber-300" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-300" />
                      )}
                    </div>

                    {jobOpen ? (
                      <FolderOpen className="w-5 h-5 text-amber-500 shrink-0" />
                    ) : (
                      <Folder className="w-5 h-5 text-amber-500 shrink-0" />
                    )}

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-slate-900 whitespace-nowrap">
                          {jobGroup.jobNumber ? `#${jobGroup.jobNumber}` : 'General'}
                        </span>
                        {jobGroup.jobTitle && (
                          <span className="text-xs sm:text-sm font-semibold text-slate-700 truncate">
                            — {jobGroup.jobTitle}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {jobGroup.formFolders.length}{' '}
                        {jobGroup.formFolders.length === 1 ? 'category' : 'categories'} •{' '}
                        {jobGroup.items.length}{' '}
                        {jobGroup.items.length === 1 ? 'document' : 'documents'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="hidden sm:inline-block text-[11px] font-semibold text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
                      {jobGroup.items.length} signed
                    </span>
                    {jobOpen ? (
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </div>

                {/* Level 2: Safety Document Type Subfolders inside Job */}
                {jobOpen && (
                  <div className="divide-y divide-slate-100">
                    {jobGroup.formFolders.map((formFolder) => {
                      const folderOpen = isFormFolderOpen(formFolder.key);
                      const folderAllSelected =
                        formFolder.docs.length > 0 &&
                        formFolder.docs.every((d) => selectedIds.includes(d.id));
                      const folderSomeSelected =
                        !folderAllSelected &&
                        formFolder.docs.some((d) => selectedIds.includes(d.id));

                      return (
                        <div key={formFolder.key}>
                          {/* Subfolder Header */}
                          <div
                            onClick={() => toggleFormFolder(formFolder.key)}
                            className="flex items-center justify-between pl-6 sm:pl-10 pr-3.5 sm:pr-5 py-2.5 bg-white hover:bg-slate-50 cursor-pointer transition gap-2"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                onClick={(e) => toggleGroupSelection(formFolder.docs, e)}
                                className="p-1 text-slate-400 hover:text-amber-600 cursor-pointer shrink-0"
                                title={
                                  folderAllSelected
                                    ? 'Deselect folder'
                                    : 'Select all in folder'
                                }
                              >
                                {folderAllSelected ? (
                                  <CheckSquare className="w-4 h-4 text-amber-500" />
                                ) : folderSomeSelected ? (
                                  <CheckSquare className="w-4 h-4 text-amber-300" />
                                ) : (
                                  <Square className="w-4 h-4 text-slate-300" />
                                )}
                              </div>

                              {folderOpen ? (
                                <FolderOpen className="w-4 h-4 text-sky-500 shrink-0" />
                              ) : (
                                <Folder className="w-4 h-4 text-sky-500 shrink-0" />
                              )}

                              <span className="text-xs font-semibold text-slate-800 truncate">
                                {formFolder.formTitle}
                              </span>
                              <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                                {formFolder.docs.length}
                              </span>
                            </div>

                            {folderOpen ? (
                              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                          </div>

                          {/* Level 3: Signed Documents inside Subfolder */}
                          {folderOpen && (
                            <div className="divide-y divide-slate-100 bg-slate-50/40 border-t border-slate-100">
                              {formFolder.docs.map((sub) => {
                                const dateObj = new Date(sub.submitted_at);
                                const isSelected = selectedIds.includes(sub.id);

                                return (
                                  <div
                                    key={sub.id}
                                    onClick={() =>
                                      sub.pdf_path &&
                                      setViewingDoc({
                                        file_path: sub.pdf_path,
                                        title: sub.form_title,
                                        original_name: `${sub.form_title}.pdf`
                                      })
                                    }
                                    className={`flex flex-col sm:flex-row sm:items-center justify-between pl-10 sm:pl-16 pr-3.5 sm:pr-6 py-3 gap-2.5 transition group cursor-pointer ${
                                      isSelected ? 'bg-amber-50/60' : 'hover:bg-slate-100/60'
                                    }`}
                                  >
                                    <div className="flex items-start sm:items-center space-x-3 min-w-0">
                                      <div
                                        onClick={(e) => toggleSelect(sub.id, e)}
                                        className="p-1 text-slate-400 hover:text-amber-600 cursor-pointer shrink-0 mt-0.5 sm:mt-0"
                                        title={
                                          isSelected
                                            ? 'Deselect item'
                                            : 'Select for batch sending'
                                        }
                                      >
                                        {isSelected ? (
                                          <CheckSquare className="w-4 h-4 text-amber-500" />
                                        ) : (
                                          <Square className="w-4 h-4 text-slate-300 group-hover:text-slate-500" />
                                        )}
                                      </div>

                                      <div className="p-2 bg-emerald-50 text-emerald-600 rounded-md shrink-0">
                                        <FileCheck2 className="w-4 h-4" />
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <h3 className="text-xs font-semibold text-slate-900 truncate group-hover:text-amber-700 transition">
                                            {sub.resource_title ? `${sub.resource_title} — ` : ''}
                                            {sub.signer_name ||
                                              `${sub.first_name} ${sub.last_name}`}
                                          </h3>
                                          {sub.revision > 1 && (
                                            <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded whitespace-nowrap">
                                              Rev v{sub.revision}
                                            </span>
                                          )}
                                          {sub.total_signatures > 0 && (
                                            <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded whitespace-nowrap">
                                              {sub.total_signatures}{' '}
                                              {sub.total_signatures === 1
                                                ? 'signature'
                                                : 'signatures'}
                                            </span>
                                          )}
                                        </div>
                                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400 mt-0.5">
                                          <span>
                                            {dateObj.toLocaleDateString()} at{' '}
                                            {dateObj.toLocaleTimeString([], {
                                              hour: '2-digit',
                                              minute: '2-digit'
                                            })}
                                          </span>
                                          {sub.division_name && (
                                            <>
                                              <span>•</span>
                                              <span>{sub.division_name}</span>
                                            </>
                                          )}
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 shrink-0 pl-8 sm:pl-0 sm:justify-end">
                                      {sub.is_resource_signoff && sub.document_id && (
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            navigate(`/resources/${sub.document_id}`);
                                          }}
                                          className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded transition flex items-center gap-1 cursor-pointer"
                                          title="Open JSA / SWP to sign again"
                                        >
                                          <Copy className="w-3.5 h-3.5 text-slate-500" />
                                          <span>Sign Again</span>
                                        </button>
                                      )}

                                      {!sub.is_resource_signoff && sub.form_id && (
                                        <>
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              navigate(`/forms/${sub.form_id}/sign?duplicateId=${sub.id}`);
                                            }}
                                            className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded transition flex items-center gap-1 cursor-pointer"
                                            title="Duplicate this previously signed form into a new form"
                                          >
                                            <Copy className="w-3.5 h-3.5 text-slate-500" />
                                            <span>Duplicate</span>
                                          </button>
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              navigate(`/forms/${sub.form_id}/sign?reviseId=${sub.id}`);
                                            }}
                                            className="px-2.5 py-1 text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-semibold border border-indigo-200 rounded transition flex items-center gap-1 cursor-pointer"
                                            title="Create a new revision of this signed form"
                                          >
                                            <RefreshCw className="w-3.5 h-3.5 text-indigo-600" />
                                            <span>Revise</span>
                                          </button>
                                        </>
                                      )}

                                      {!sub.is_resource_signoff && (
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setShareDoc(sub);
                                          }}
                                          className="px-2.5 py-1 text-xs bg-orange-50 hover:bg-orange-100 text-orange-800 font-semibold border border-orange-200 rounded transition flex items-center gap-1 cursor-pointer"
                                          title="Share remote signing link or request signature"
                                        >
                                          <Share2 className="w-3.5 h-3.5 text-orange-600" />
                                          <span>Invite Signer</span>
                                        </button>
                                      )}

                                      {sub.pdf_path && (
                                        <>
                                          {!sub.is_resource_signoff && (
                                            <button
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                setEmailDoc(sub);
                                              }}
                                              className="px-2.5 py-1 text-xs bg-blue-50 hover:bg-blue-100 text-blue-800 font-semibold border border-blue-200 rounded transition flex items-center gap-1 cursor-pointer"
                                              title="Email signed PDF directly to client"
                                            >
                                              <Mail className="w-3.5 h-3.5 text-blue-600" />
                                              <span>Email Client</span>
                                            </button>
                                          )}

                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setViewingDoc({
                                                file_path: sub.pdf_path,
                                                title: sub.form_title,
                                                original_name: `${sub.form_title}.pdf`
                                              });
                                            }}
                                            className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded transition flex items-center gap-1 cursor-pointer"
                                          >
                                            <Eye className="w-3.5 h-3.5" />
                                            <span>PDF</span>
                                          </button>
                                        </>
                                      )}
                                      <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition" />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <DocumentViewer
        isOpen={!!viewingDoc}
        onClose={() => setViewingDoc(null)}
        document={viewingDoc}
      />

      {shareDoc && (
        <ShareRemoteModal
          isOpen={!!shareDoc}
          onClose={() => setShareDoc(null)}
          submissionId={shareDoc.id}
          remoteToken={shareDoc.remote_token}
          formTitle={shareDoc.form_title}
          jobNumber={shareDoc.job_number}
          token={token}
        />
      )}

      {emailDoc && (
        <EmailDocumentModal
          isOpen={!!emailDoc}
          onClose={() => setEmailDoc(null)}
          submissionId={emailDoc.id}
          formTitle={emailDoc.form_title}
          jobNumber={emailDoc.job_number}
          token={token}
        />
      )}

      {/* Batch Send Modal */}
      <BatchSendModal
        isOpen={batchSendOpen}
        onClose={() => setBatchSendOpen(false)}
        selectedSubmissions={selectedSubmissions}
        token={token}
        onSuccess={() => setSelectedIds([])}
      />
    </div>
  );
}

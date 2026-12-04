import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import {
  HardHat,
  Flag,
  FileCheck2,
  LogOut,
  ChevronRight,
  ChevronDown,
  PlusSquare,
  FileText,
  Folder,
  FolderOpen,
  CheckCircle2,
  MapPin,
  Building2,
  Calendar,
  PenTool,
  Clock,
  ExternalLink
} from 'lucide-react';

export default function Dashboard() {
  const { user, logout, isAdmin, canViewAudits, token } = useAuth();
  const [recentDocs, setRecentDocs] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [openJobs, setOpenJobs] = useState({});
  const [openFormFolders, setOpenFormFolders] = useState({});

  useEffect(() => {
    if (token) {
      const headers = { Authorization: `Bearer ${token}` };
      Promise.all([
        fetch('/api/forms/submissions/history?limit=5', { headers }),
        fetch('/api/jobs', { headers }),
        fetch('/api/forms/pending-signatures', { headers })
      ])
        .then(async ([histRes, jobsRes, pendRes]) => {
          if (histRes.ok) setRecentDocs(await histRes.json());
          if (jobsRes.ok) setJobs(await jobsRes.json());
          if (pendRes.ok) setPendingRequests(await pendRes.json());
        })
        .catch(() => { });
    }
  }, [token]);

  const recentJobGroups = React.useMemo(() => {
    const jobMap = new Map();
    for (const doc of recentDocs) {
      const jobKey = doc.job_number ? `job:${doc.job_number}` : 'job:__general__';
      if (!jobMap.has(jobKey)) {
        jobMap.set(jobKey, {
          key: jobKey,
          jobNumber: doc.job_number || null,
          jobTitle: doc.job_title || '',
          items: [],
          formMap: new Map()
        });
      }
      const group = jobMap.get(jobKey);
      group.items.push(doc);

      const formTitle = doc.form_title || 'Safety Document';
      if (!group.formMap.has(formTitle)) {
        group.formMap.set(formTitle, []);
      }
      group.formMap.get(formTitle).push(doc);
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
  }, [recentDocs]);

  const isJobOpen = (jobKey) =>
    openJobs[jobKey] !== undefined ? openJobs[jobKey] : recentJobGroups.length === 1;

  const isFormFolderOpen = (folderKey) => Boolean(openFormFolders[folderKey]);

  return (
    <div className="flex flex-col-reverse lg:flex-row flex-1 min-h-full lg:h-[calc(100vh-2.75rem)] bg-white lg:overflow-hidden">
      {/* Left Sub-Panel: Profile & Shortcuts */}
      <div className="w-full lg:w-80 border-t lg:border-t-0 lg:border-r border-slate-200 bg-white flex flex-col shrink-0 select-none">
        {/* User Profile Header */}
        <div className="p-5 flex items-center space-x-3.5 border-b border-slate-200 bg-white">
          <div className="w-12 h-12 bg-slate-200 rounded-lg flex items-center justify-center text-slate-500 shrink-0">
            <HardHat className="w-7 h-7 text-white fill-white/80" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 truncate leading-tight">
              {user?.firstName} {user?.lastName}
            </h2>
            <p className="text-xs text-slate-500 truncate mt-0.5">
              {user?.email}
            </p>
          </div>
        </div>

        {/* Shortcuts Section */}
        <div className="flex-1 overflow-y-auto">
          <div className="px-5 pt-5 pb-2">
            <h3 className="text-xs font-bold text-slate-900 tracking-wide">Shortcuts</h3>
          </div>

          <div className="divide-y divide-slate-100 border-t border-b border-slate-100">
            {/* Pending Signatures (if any) */}
            {pendingRequests.length > 0 && (
              <a
                href="#pending-signatures"
                className="flex items-center justify-between px-5 py-3.5 bg-orange-50/60 hover:bg-orange-100/60 text-orange-950 transition group"
              >
                <div className="flex items-center space-x-3 min-w-0">
                  <PenTool className="w-4 h-4 text-orange-600 shrink-0" />
                  <span className="text-xs font-bold text-orange-950 truncate">Pending Signatures</span>
                </div>
                <span className="px-2 py-0.5 bg-orange-500 text-slate-950 text-[10px] font-black rounded-full shrink-0">
                  {pendingRequests.length}
                </span>
              </a>
            )}

            {/* Follow-Ups (Safety & Admin only) */}
            {canViewAudits && (
              <Link
                to="/audits"
                className="flex items-center justify-between px-5 py-3.5 text-slate-700 hover:bg-slate-50 transition group"
              >
                <div className="flex items-center space-x-3">
                  <Flag className="w-4 h-4 text-slate-400 group-hover:text-slate-700 transition" />
                  <span className="text-xs font-medium text-slate-800">Follow-Ups & Audits</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition" />
              </Link>
            )}

            {/* Signed Documents */}
            <Link
              to="/history"
              className="flex items-center justify-between px-5 py-3.5 text-slate-700 hover:bg-slate-50 transition group"
            >
              <div className="flex items-center space-x-3">
                <FileCheck2 className="w-4 h-4 text-slate-400 group-hover:text-slate-700 transition" />
                <span className="text-xs font-medium text-slate-800">Signed Documents</span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition" />
            </Link>

            {/* Form Builder (Admin & Safety) */}
            {(isAdmin || canViewAudits) && (
              <Link
                to="/form-builder"
                className="flex items-center justify-between px-5 py-3.5 text-slate-700 hover:bg-slate-50 transition group"
              >
                <div className="flex items-center space-x-3">
                  <PlusSquare className="w-4 h-4 text-slate-400 group-hover:text-slate-700 transition" />
                  <span className="text-xs font-medium text-slate-800">Form Template Builder</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition" />
              </Link>
            )}

            {/* Company & User Settings */}
            <Link
              to="/settings"
              className="flex items-center justify-between px-5 py-3.5 text-slate-700 hover:bg-slate-50 transition group"
            >
              <div className="flex items-center space-x-3">
                <Building2 className="w-4 h-4 text-slate-400 group-hover:text-slate-700 transition" />
                <span className="text-xs font-medium text-slate-800">Company & User Settings</span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition" />
            </Link>

            {/* Log Out */}
            <button
              onClick={logout}
              className="w-full flex items-center justify-between px-5 py-3.5 text-slate-700 hover:bg-slate-50 transition group text-left cursor-pointer"
            >
              <div className="flex items-center space-x-3">
                <LogOut className="w-4 h-4 text-slate-400 group-hover:text-rose-500 transition" />
                <span className="text-xs font-medium text-slate-800 group-hover:text-rose-600 transition">Log Out</span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Right Area (Clean White Workspace without SiteDocs watermark) */}
      <div className="flex-1 min-w-0 bg-slate-50/40 p-4 sm:p-8 lg:overflow-y-auto">
        <div className="max-w-4xl space-y-6">
          {/* Welcome Strip */}
          <div className="bg-white border border-slate-200 rounded-lg p-6 shadow-xs">
            <h1 className="text-lg font-bold text-slate-900">
              Welcome, {user?.firstName} {user?.lastName}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Safety compliance portal. Access assigned forms, submit touch sign-offs, and inspect job resources.
            </p>

            <div className="flex flex-wrap gap-2.5 mt-4 pt-4 border-t border-slate-100">
              <Link
                to="/forms"
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold rounded-md text-xs transition cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Fill & Sign Safety Form</span>
              </Link>
              <Link
                to="/resources"
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-md text-xs transition cursor-pointer"
              >
                <Folder className="w-3.5 h-3.5" />
                <span>Safety Resources & JSAs</span>
              </Link>
              {canViewAudits && (
                <Link
                  to="/audits"
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-md text-xs transition cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>Safety Audits</span>
                </Link>
              )}
            </div>
          </div>

          {/* Pending Remote Signatures Alert Banner */}
          {pendingRequests.length > 0 && (
            <div id="pending-signatures" className="bg-orange-50/70 border border-orange-200 rounded-lg p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="p-1.5 bg-orange-500 text-slate-950 rounded">
                    <PenTool className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 uppercase">
                      Action Required: {pendingRequests.length} Document(s) Awaiting Your Remote Signature
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      You have been requested to affix your digital touch signature to the following submitted compliance forms:
                    </p>
                  </div>
                </div>
              </div>

              <div className="divide-y divide-orange-200/60 bg-white border border-orange-200 rounded-md overflow-hidden">
                {pendingRequests.map((req) => (
                  <div key={req.request_id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center space-x-2">
                        <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 font-mono text-[10px] font-bold rounded">
                          #{req.job_number || 'General'}
                        </span>
                        <h4 className="text-xs font-bold text-slate-900 truncate">{req.form_title}</h4>
                      </div>
                      <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2">
                        <span>Requested by {req.requested_by_first} {req.requested_by_last}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>{new Date(req.created_at).toLocaleDateString()}</span>
                        </span>
                        {req.due_at && (() => {
                          const dueDate = new Date(req.due_at);
                          const isOverdue = dueDate < new Date();
                          return (
                            <span
                              className={`px-1.5 py-0.5 rounded font-semibold text-[10px] ${
                                isOverdue
                                  ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                  : 'bg-amber-100 text-amber-900 border border-amber-200'
                              }`}
                            >
                              {isOverdue ? 'Overdue • ' : ''}Sign by{' '}
                              {dueDate.toLocaleDateString()} at{' '}
                              {dueDate.toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </span>
                          );
                        })()}
                      </div>
                    </div>

                    <a
                      href={`/sign-remote/${req.remote_token}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold rounded text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
                    >
                      <span>Review & Sign Remotely</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent Activity List */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                Recent Signed Documents
              </h3>
              <Link to="/history" className="text-xs text-orange-600 hover:underline font-medium">
                View all
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {recentJobGroups.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  No signed documents recorded yet.
                </div>
              ) : (
                recentJobGroups.map((jobGroup) => {
                  const jobOpen = isJobOpen(jobGroup.key);
                  return (
                    <div key={jobGroup.key}>
                      {/* Job Folder */}
                      <button
                        type="button"
                        onClick={() =>
                          setOpenJobs((prev) => ({ ...prev, [jobGroup.key]: !jobOpen }))
                        }
                        className="w-full flex items-center justify-between px-4 sm:px-5 py-3 bg-slate-50/70 hover:bg-slate-100/70 transition text-left cursor-pointer gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {jobOpen ? (
                            <FolderOpen className="w-4 h-4 text-amber-500 shrink-0" />
                          ) : (
                            <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-xs font-bold text-slate-900 whitespace-nowrap">
                                {jobGroup.jobNumber ? `#${jobGroup.jobNumber}` : 'General'}
                              </span>
                              {jobGroup.jobTitle && (
                                <span className="text-xs font-semibold text-slate-700 truncate">
                                  — {jobGroup.jobTitle}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500">
                              {jobGroup.formFolders.length}{' '}
                              {jobGroup.formFolders.length === 1 ? 'category' : 'categories'} •{' '}
                              {jobGroup.items.length}{' '}
                              {jobGroup.items.length === 1 ? 'document' : 'documents'}
                            </p>
                          </div>
                        </div>
                        {jobOpen ? (
                          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                      </button>

                      {/* Form Type Subfolders inside Job */}
                      {jobOpen && (
                        <div className="divide-y divide-slate-100 border-t border-slate-100">
                          {jobGroup.formFolders.map((formFolder) => {
                            const folderOpen = isFormFolderOpen(formFolder.key);
                            return (
                              <div key={formFolder.key}>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenFormFolders((prev) => ({
                                      ...prev,
                                      [formFolder.key]: !folderOpen
                                    }))
                                  }
                                  className="w-full flex items-center justify-between pl-8 sm:pl-10 pr-4 sm:pr-5 py-2.5 bg-white hover:bg-slate-50 transition text-left cursor-pointer gap-2"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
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
                                </button>

                                {folderOpen && (
                                  <div className="divide-y divide-slate-100 bg-slate-50/40 border-t border-slate-100">
                                    {formFolder.docs.map((doc) => {
                                      const signerText =
                                        doc.signer_name ||
                                        doc.signers_list ||
                                        `${doc.first_name || ''} ${doc.last_name || ''}`.trim();

                                      return (
                                        <Link
                                          key={doc.id}
                                          to="/history"
                                          className="flex items-center justify-between pl-12 sm:pl-16 pr-4 sm:pr-5 py-2.5 hover:bg-slate-100/70 transition"
                                        >
                                          <div className="flex items-center space-x-3 min-w-0 pr-3">
                                            <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded shrink-0">
                                              <CheckCircle2 className="w-3.5 h-3.5" />
                                            </div>
                                            <div className="min-w-0">
                                              <div className="text-xs font-semibold text-slate-900 truncate">
                                                {doc.resource_title ? `${doc.resource_title} — ` : ''}
                                                {signerText || doc.form_title}
                                              </div>
                                              <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-2 mt-0.5">
                                                <span>
                                                  {new Date(doc.submitted_at).toLocaleDateString()}
                                                </span>
                                                {doc.division_name && (
                                                  <>
                                                    <span>•</span>
                                                    <span>{doc.division_name}</span>
                                                  </>
                                                )}
                                              </div>
                                            </div>
                                          </div>
                                          <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
                                        </Link>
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
          </div>
        </div>
      </div>
    </div>
  );
}

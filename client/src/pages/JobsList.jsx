import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import {
  Folder,
  Plus,
  ChevronRight,
  Search,
  Building2,
  MapPin,
  FileText,
  FileCheck2,
  ShieldCheck,
  AlertTriangle,
  Truck,
  Users2,
  Activity,
  CheckCircle2,
  Sparkles
} from 'lucide-react';

export default function JobsList({ activeJob, setActiveJob }) {
  const { token } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all, compliant, action_required
  const [showAddModal, setShowAddModal] = useState(false);
  const [newJob, setNewJob] = useState({
    jobNumber: '',
    title: '',
    clientName: '',
    location: '',
    startDate: '',
    endDate: '',
    status: 'active'
  });

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  };

  const loadJobs = async () => {
    try {
      const res = await fetch('/api/jobs', { headers });
      if (res.ok) setJobs(await res.json());
    } catch (err) {
      console.error('Error loading jobs:', err);
    }
  };

  useEffect(() => {
    loadJobs();
  }, [token]);

  const handleCreateJob = async (e) => {
    e.preventDefault();
    if (!newJob.jobNumber.trim() || !newJob.title.trim()) return;

    try {
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers,
        body: JSON.stringify(newJob)
      });

      if (res.ok) {
        setShowAddModal(false);
        setNewJob({ jobNumber: '', title: '', clientName: '', location: '', status: 'active' });
        loadJobs();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to create job');
      }
    } catch (err) {
      alert('Error creating job: ' + err.message);
    }
  };

  // Metrics summary
  const totalJobsCount = jobs.length;
  const compliantJobsCount = jobs.filter(j => j.complianceScore === 100).length;
  const actionRequiredCount = totalJobsCount - compliantJobsCount;
  const totalTailgates = jobs.reduce((acc, j) => acc + (j.tailgate_count || 0), 0);
  const totalVehicles = jobs.reduce((acc, j) => acc + (j.vehicle_count || 0), 0);
  const totalGasBumps = jobs.reduce((acc, j) => acc + (j.gas_bump_count || 0), 0);
  const totalIIA = jobs.reduce((acc, j) => acc + (j.iia_count || 0), 0);

  const filteredJobs = jobs.filter((j) => {
    if (statusFilter === 'compliant' && j.complianceScore !== 100) return false;
    if (statusFilter === 'action_required' && j.complianceScore === 100) return false;

    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      j.job_number?.toLowerCase().includes(term) ||
      j.title?.toLowerCase().includes(term) ||
      j.client_name?.toLowerCase().includes(term) ||
      j.location?.toLowerCase().includes(term)
    );
  });

  return (
    <div className="flex-1 bg-white min-h-full flex flex-col">
      {/* Top Header */}
      <div className="border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Folder className="w-5 h-5 text-amber-500" />
            <span>Job Sites & Inspection Compliance</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit compliance, required inspections (Tailgates, Vehicles, Gas Bumps, IIA Cards) tracked per job.
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center space-x-1 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs transition cursor-pointer shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>New Job Project</span>
        </button>
      </div>

      {/* Compliance Overview KPI Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 border-b border-slate-200 bg-slate-50/70 text-xs divide-x divide-y sm:divide-y-0 divide-slate-200">
        <div className="p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Total Jobs</div>
          <div className="text-xl font-bold text-slate-900 mt-0.5">{totalJobsCount}</div>
        </div>

        <div className="p-3.5 bg-emerald-50/40">
          <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wide flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>100% Compliant</span>
          </div>
          <div className="text-xl font-bold text-emerald-700 mt-0.5">{compliantJobsCount}</div>
        </div>

        <div className="p-3.5 bg-amber-50/40">
          <div className="text-[11px] font-semibold text-amber-700 uppercase tracking-wide flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            <span>Action Required</span>
          </div>
          <div className="text-xl font-bold text-amber-700 mt-0.5">{actionRequiredCount}</div>
        </div>

        <div className="p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-1">
            <Users2 className="w-3.5 h-3.5 text-slate-400" />
            <span>Tailgates</span>
          </div>
          <div className="text-xl font-bold text-slate-900 mt-0.5">{totalTailgates}</div>
        </div>

        <div className="p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-1">
            <Truck className="w-3.5 h-3.5 text-slate-400" />
            <span>Vehicle Pre-Trips</span>
          </div>
          <div className="text-xl font-bold text-slate-900 mt-0.5">{totalVehicles}</div>
        </div>

        <div className="p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-1">
            <Activity className="w-3.5 h-3.5 text-slate-400" />
            <span>Gas Bumps / IIA</span>
          </div>
          <div className="text-xl font-bold text-slate-900 mt-0.5">
            {totalGasBumps} <span className="text-xs font-normal text-slate-400">/ {totalIIA} IIA</span>
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="px-6 py-3 border-b border-slate-100 bg-white flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by job #, title, client, or location..."
            className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-900 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="flex items-center space-x-1.5 w-full sm:w-auto">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-2.5 py-1 text-xs font-semibold rounded transition cursor-pointer ${statusFilter === 'all'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
              }`}
          >
            All Jobs ({totalJobsCount})
          </button>
          <button
            onClick={() => setStatusFilter('action_required')}
            className={`px-2.5 py-1 text-xs font-semibold rounded transition cursor-pointer ${statusFilter === 'action_required'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'text-amber-700 bg-amber-50 hover:bg-amber-100'
              }`}
          >
            Action Required ({actionRequiredCount})
          </button>
          <button
            onClick={() => setStatusFilter('compliant')}
            className={`px-2.5 py-1 text-xs font-semibold rounded transition cursor-pointer ${statusFilter === 'compliant'
                ? 'bg-emerald-600 text-white font-bold'
                : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
              }`}
          >
            Compliant ({compliantJobsCount})
          </button>
        </div>
      </div>

      {/* Flat List of Jobs */}
      <div className="flex-1 divide-y divide-slate-100">
        {filteredJobs.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-sm">
            No matching job sites found. Click "New Job Project" above to create one.
          </div>
        ) : (
          filteredJobs.map((job) => {
            const isFull = job.complianceScore === 100;
            const tgCount = job.tailgate_count || 0;
            const vehCount = job.vehicle_count || 0;
            const gasCount = job.gas_bump_count || 0;
            const iiaCount = job.iia_count || 0;
            const auditCount = job.audit_count || 0;

            return (
              <Link
                key={job.id}
                to={`/jobs/${job.id}`}
                onClick={() => setActiveJob(job)}
                className="flex flex-col lg:flex-row lg:items-center justify-between px-6 py-4 hover:bg-slate-50 transition group cursor-pointer gap-3"
              >
                <div className="flex items-start sm:items-center space-x-3.5 min-w-0 pr-4">
                  <div
                    className={`p-2.5 rounded-md transition shrink-0 mt-0.5 sm:mt-0 ${isFull
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-amber-50 text-amber-600'
                      }`}
                  >
                    <Folder className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center space-x-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded">
                        #{job.job_number}
                      </span>
                      <h3 className="text-sm font-semibold text-slate-900 truncate group-hover:text-amber-700 transition">
                        {job.title}
                      </h3>
                      {job.client_name && (
                        <span className="text-xs text-slate-500 font-medium bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                          {job.client_name}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center space-x-3 text-xs text-slate-400 mt-1">
                      {job.location && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          <span>{job.location}</span>
                        </span>
                      )}
                      <span>•</span>
                      <span>{job.doc_count || 0} Docs</span>
                    </div>

                    {/* Inspection Pills Row */}
                    <div className="flex items-center flex-wrap gap-1.5 mt-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded ${tgCount > 0
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                            : 'bg-rose-50 text-rose-700 border border-rose-200/60'
                          }`}
                        title="Daily Tailgate Safety Meetings"
                      >
                        <Users2 className="w-3 h-3" />
                        <span>Tailgates: {tgCount}</span>
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded ${vehCount > 0
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                            : 'bg-rose-50 text-rose-700 border border-rose-200/60'
                          }`}
                        title="Commercial Vehicle & Equipment Pre-Trip"
                      >
                        <Truck className="w-3 h-3" />
                        <span>Vehicle Insp: {vehCount}</span>
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded ${gasCount > 0
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                            : 'bg-rose-50 text-rose-700 border border-rose-200/60'
                          }`}
                        title="PPE Daily Gas Monitor Bump Test Log"
                      >
                        <Activity className="w-3 h-3" />
                        <span>Gas Bump: {gasCount}</span>
                      </span>

                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded bg-indigo-50 text-indigo-700 border border-indigo-200/60"
                        title="IIA Incident / Injury / Hazard Identification Cards"
                      >
                        <AlertTriangle className="w-3 h-3" />
                        <span>IIA: {iiaCount}</span>
                      </span>

                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded bg-slate-100 text-slate-700 border border-slate-200"
                        title="Site Safety Audits"
                      >
                        <FileCheck2 className="w-3 h-3" />
                        <span>Audits: {auditCount}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end space-x-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-0 border-slate-100">
                  <div className="text-left sm:text-right">
                    <div
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${isFull
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-900'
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
                          <span>Action Required ({job.missingRequirements?.length || 0} Missing)</span>
                        </>
                      )}
                    </div>

                    {!isFull && job.missingRequirements?.length > 0 && (
                      <div className="text-[10px] text-amber-700 mt-0.5 truncate max-w-xs">
                        Needs: {job.missingRequirements.join(', ')}
                      </div>
                    )}
                  </div>

                  <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition" />
                </div>
              </Link>
            );
          })
        )}
      </div>

      {/* Modal: New Job */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-6 space-y-4 shadow-xl">
            <h3 className="font-bold text-slate-900 text-base">Add New Job Project</h3>
            <form onSubmit={handleCreateJob} className="space-y-3">
              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Job Number *</label>
                <input
                  type="text"
                  value={newJob.jobNumber}
                  onChange={(e) => setNewJob({ ...newJob, jobNumber: e.target.value })}
                  placeholder="e.g. JOB-1045"
                  required
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md text-slate-900 text-sm focus:ring-1 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Project Title *</label>
                <input
                  type="text"
                  value={newJob.title}
                  onChange={(e) => setNewJob({ ...newJob, title: e.target.value })}
                  placeholder="e.g. Pipeline Pigging & Inspection"
                  required
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md text-slate-900 text-sm focus:ring-1 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Client Name</label>
                <input
                  type="text"
                  value={newJob.clientName}
                  onChange={(e) => setNewJob({ ...newJob, clientName: e.target.value })}
                  placeholder="e.g. Maxxna Energy"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md text-slate-900 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Location</label>
                <input
                  type="text"
                  value={newJob.location}
                  onChange={(e) => setNewJob({ ...newJob, location: e.target.value })}
                  placeholder="e.g. Sector 4 East"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md text-slate-900 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Start Date (Mob)</label>
                  <input
                    type="date"
                    value={newJob.startDate}
                    onChange={(e) => setNewJob({ ...newJob, startDate: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md text-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">End Date (Demob)</label>
                  <input
                    type="date"
                    value={newJob.endDate}
                    onChange={(e) => setNewJob({ ...newJob, endDate: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md text-slate-900 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs cursor-pointer"
                >
                  Create Job
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

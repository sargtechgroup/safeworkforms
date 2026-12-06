import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/useAuth';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Plus,
  Camera,
  User,
  Calendar,
  Search,
  X,
  Loader2,
  Trash2,
  ShieldAlert
} from 'lucide-react';

const PRIORITY_STYLES = {
  critical: 'bg-rose-100 text-rose-800 border-rose-300',
  high: 'bg-orange-100 text-orange-800 border-orange-300',
  medium: 'bg-amber-100 text-amber-800 border-amber-300',
  low: 'bg-slate-100 text-slate-700 border-slate-200'
};

const STATUS_STYLES = {
  open: 'bg-rose-50 text-rose-700 border-rose-200',
  in_progress: 'bg-blue-50 text-blue-700 border-blue-200',
  pending_verification: 'bg-amber-50 text-amber-800 border-amber-200',
  closed: 'bg-emerald-50 text-emerald-700 border-emerald-200'
};

export default function CorrectiveActions({ activeDivision }) {
  const { token, canViewAudits } = useAuth();
  const [actions, setActions] = useState([]);
  const [stats, setStats] = useState({ total: 0, open: 0, overdue: 0, critical: 0, closed: 0 });
  const [users, setUsers] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [search, setSearch] = useState('');

  // Create modal
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    priority: 'high',
    assignedTo: '',
    jobId: '',
    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  });
  const [saving, setSaving] = useState(false);

  // Close / Resolve modal with photo proof
  const [resolving, setResolving] = useState(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [resolutionPhoto, setResolutionPhoto] = useState('');
  const [resolutionStatus, setResolutionStatus] = useState('closed');

  const headers = { Authorization: `Bearer ${token}` };

  const loadData = async () => {
    try {
      const qs = new URLSearchParams();
      if (activeDivision?.id) qs.append('divisionId', activeDivision.id);
      if (statusFilter !== 'all') qs.append('status', statusFilter);
      if (priorityFilter !== 'all') qs.append('priority', priorityFilter);

      const [capaRes, usersRes, jobsRes] = await Promise.all([
        fetch(`/api/capa${qs.toString() ? `?${qs.toString()}` : ''}`, { headers }),
        fetch('/api/auth/users', { headers }),
        fetch('/api/jobs', { headers })
      ]);

      if (capaRes.ok) {
        const data = await capaRes.json();
        setActions(data.actions || []);
        setStats(data.stats || { total: 0, open: 0, overdue: 0, critical: 0, closed: 0 });
      }
      if (usersRes.ok) setUsers(await usersRes.json());
      if (jobsRes.ok) setJobs(await jobsRes.json());
    } catch (err) {
      console.error('Error loading CAPA:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token, activeDivision?.id, statusFilter, priorityFilter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/capa', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          divisionId: activeDivision?.id || null,
          assignedTo: form.assignedTo ? Number(form.assignedTo) : null,
          jobId: form.jobId ? Number(form.jobId) : null
        })
      });
      if (res.ok) {
        setShowCreate(false);
        setForm({
          title: '',
          description: '',
          priority: 'high',
          assignedTo: '',
          jobId: '',
          dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
        });
        await loadData();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Failed to create corrective action');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleQuickAssign = async (actionId, assignedTo) => {
    await fetch(`/api/capa/${actionId}`, {
      method: 'PATCH',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ assignedTo: assignedTo ? Number(assignedTo) : null })
    });
    await loadData();
  };

  const handleResolveSubmit = async (e) => {
    e.preventDefault();
    if (!resolving) return;
    if (resolutionStatus === 'closed' && !resolutionPhoto) {
      alert('Photo proof of completion is required to close a Corrective Action.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/capa/${resolving.id}`, {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: resolutionStatus,
          resolutionNotes,
          resolutionPhoto
        })
      });
      if (res.ok) {
        setResolving(null);
        setResolutionNotes('');
        setResolutionPhoto('');
        await loadData();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Failed to update action');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this corrective action?')) return;
    await fetch(`/api/capa/${id}`, { method: 'DELETE', headers });
    await loadData();
  };

  const today = new Date().toISOString().slice(0, 10);
  const filtered = actions.filter((a) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (a.title || '').toLowerCase().includes(q) ||
      (a.description || '').toLowerCase().includes(q) ||
      (a.source_form_title || '').toLowerCase().includes(q) ||
      (a.assigned_to_name || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex-1 bg-white min-h-full flex flex-col">
      {/* Header */}
      <div className="border-b border-slate-200 px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-rose-600" />
            <span>Corrective Actions (CAPA)</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Closed-loop hazard follow-ups auto-created from failed/flagged form items, with photo proof of closure.
          </p>
        </div>

        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-md text-xs transition cursor-pointer shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Corrective Action</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-4 sm:px-6 py-4 bg-slate-50/60 border-b border-slate-200">
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <p className="text-[11px] font-bold uppercase text-slate-500">Open Actions</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.open}</p>
        </div>
        <div className="bg-white border border-rose-200 rounded-lg p-3.5">
          <p className="text-[11px] font-bold uppercase text-rose-600">Overdue</p>
          <p className="text-2xl font-extrabold text-rose-700 mt-1">{stats.overdue}</p>
        </div>
        <div className="bg-white border border-orange-200 rounded-lg p-3.5">
          <p className="text-[11px] font-bold uppercase text-orange-600">High / Critical Open</p>
          <p className="text-2xl font-extrabold text-orange-700 mt-1">{stats.critical}</p>
        </div>
        <div className="bg-white border border-emerald-200 rounded-lg p-3.5">
          <p className="text-[11px] font-bold uppercase text-emerald-600">Closed with Proof</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">{stats.closed}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="px-4 sm:px-6 py-3 border-b border-slate-100 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search corrective actions..."
            className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-md text-xs focus:outline-none focus:border-amber-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-2.5 py-1.5 border border-slate-200 rounded-md text-xs bg-white"
        >
          <option value="all">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="pending_verification">Pending Verification</option>
          <option value="closed">Closed</option>
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="px-2.5 py-1.5 border border-slate-200 rounded-md text-xs bg-white"
        >
          <option value="all">All Priorities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      {/* Actions List */}
      <div className="flex-1 p-4 sm:p-6 space-y-3 bg-slate-50/40">
        {loading ? (
          <div className="py-12 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
            <span>Loading corrective actions...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center bg-white border border-slate-200 rounded-lg text-xs text-slate-400">
            No corrective actions found. Any failed or flagged inspection item will automatically appear here.
          </div>
        ) : (
          filtered.map((item) => {
            const isOverdue = item.status !== 'closed' && item.due_date && String(item.due_date).slice(0, 10) < today;
            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${PRIORITY_STYLES[item.priority] || PRIORITY_STYLES.medium}`}>
                      {item.priority}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${STATUS_STYLES[item.status] || STATUS_STYLES.open}`}>
                      {String(item.status || 'open').replace('_', ' ')}
                    </span>
                    {isOverdue && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-600 text-white">
                        <Clock className="w-2.5 h-2.5" />
                        OVERDUE
                      </span>
                    )}
                    {item.source_form_title && (
                      <span className="text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                        From: {item.source_form_title}
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                  {item.description && <p className="text-xs text-slate-600">{item.description}</p>}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 pt-1">
                    {item.due_date && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        Due: {String(item.due_date).slice(0, 10)}
                      </span>
                    )}
                    {item.job_number && <span>Job #{item.job_number}</span>}
                    {item.division_name && <span>{item.division_name}</span>}
                    {item.closed_at && (
                      <span className="text-emerald-700 font-semibold">
                        Closed by {item.closed_by_name || 'User'} on {new Date(item.closed_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>

                  {item.resolution_notes && (
                    <div className="mt-2 p-2.5 bg-emerald-50/70 border border-emerald-200 rounded text-xs text-emerald-900 flex items-start gap-3">
                      {item.resolution_photo && (
                        <img
                          src={item.resolution_photo}
                          alt="Proof"
                          className="w-14 h-14 object-cover rounded border border-emerald-300 shrink-0"
                        />
                      )}
                      <div>
                        <p className="font-bold text-[11px] uppercase text-emerald-700">Resolution &amp; Photo Proof</p>
                        <p className="mt-0.5">{item.resolution_notes}</p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-slate-400" />
                    <select
                      value={item.assigned_to || ''}
                      onChange={(e) => handleQuickAssign(item.id, e.target.value)}
                      className="px-2 py-1 border border-slate-200 rounded text-xs bg-white text-slate-700"
                    >
                      <option value="">Unassigned</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.first_name} {u.last_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {item.status !== 'closed' && (
                    <button
                      type="button"
                      onClick={() => {
                        setResolving(item);
                        setResolutionNotes(item.resolution_notes || '');
                        setResolutionPhoto(item.resolution_photo || '');
                        setResolutionStatus('closed');
                      }}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Resolve / Close</span>
                    </button>
                  )}

                  {canViewAudits && (
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                      title="Delete action"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create Action Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">New Corrective Action</h3>
              <button onClick={() => setShowCreate(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Action Title *</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Repair damaged guardrail on rig platform"
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Details</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Assign Owner</label>
                  <select
                    value={form.assignedTo}
                    onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white"
                  >
                    <option value="">Unassigned</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.first_name} {u.last_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Job Site</label>
                  <select
                    value={form.jobId}
                    onChange={(e) => setForm({ ...form, jobId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white"
                  >
                    <option value="">None</option>
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        #{j.job_number} — {j.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-1.5 text-xs text-slate-600">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded text-xs cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Create Action'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Resolve / Close Modal with Photo Proof */}
      {resolving && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Update / Close Corrective Action</h3>
              <button onClick={() => setResolving(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleResolveSubmit} className="p-5 space-y-3">
              <p className="text-xs font-semibold text-slate-700">{resolving.title}</p>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Status</label>
                <select
                  value={resolutionStatus}
                  onChange={(e) => setResolutionStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white"
                >
                  <option value="in_progress">In Progress</option>
                  <option value="pending_verification">Pending Verification</option>
                  <option value="closed">Closed (Photo Proof Required)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Resolution Notes *</label>
                <textarea
                  rows={3}
                  required
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Describe what was done to fix this hazard..."
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Photo Proof of Completion {resolutionStatus === 'closed' ? '*' : '(Optional)'}
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onloadend = () => setResolutionPhoto(reader.result);
                    reader.readAsDataURL(file);
                  }}
                  className="w-full text-xs text-slate-600"
                />
                {resolutionPhoto && (
                  <img
                    src={resolutionPhoto}
                    alt="Completion proof"
                    className="mt-2 max-h-40 rounded border border-slate-200 object-contain"
                  />
                )}
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setResolving(null)} className="px-3 py-1.5 text-xs text-slate-600">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded text-xs cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Resolution'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

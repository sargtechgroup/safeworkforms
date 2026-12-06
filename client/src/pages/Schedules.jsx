import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/useAuth';
import {
  CalendarClock,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Bell,
  Trash2,
  X,
  Loader2
} from 'lucide-react';

export default function Schedules({ activeDivision }) {
  const { token, canViewAudits } = useAuth();
  const [schedules, setSchedules] = useState([]);
  const [stats, setStats] = useState({ total: 0, compliant: 0, overdue: 0, pending: 0 });
  const [forms, setForms] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alertMsg, setAlertMsg] = useState('');

  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    formId: '',
    frequency: 'daily',
    dueTime: '08:30',
    divisionId: '',
    jobId: '',
    notifyEmails: ''
  });

  const headers = { Authorization: `Bearer ${token}` };

  const loadData = async () => {
    try {
      const [sRes, fRes, dRes, jRes] = await Promise.all([
        fetch('/api/schedules', { headers }),
        fetch('/api/forms', { headers }),
        fetch('/api/divisions', { headers }),
        fetch('/api/jobs', { headers })
      ]);
      if (sRes.ok) {
        const d = await sRes.json();
        setSchedules(d.schedules || []);
        setStats(d.stats || { total: 0, compliant: 0, overdue: 0, pending: 0 });
      }
      if (fRes.ok) setForms(await fRes.json());
      if (dRes.ok) setDivisions(await dRes.json());
      if (jRes.ok) setJobs(await jRes.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.formId) return;
    setSaving(true);
    try {
      const res = await fetch('/api/schedules', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          formId: Number(form.formId),
          divisionId: form.divisionId ? Number(form.divisionId) : null,
          jobId: form.jobId ? Number(form.jobId) : null
        })
      });
      if (res.ok) {
        setShowAdd(false);
        setForm({ title: '', formId: '', frequency: 'daily', dueTime: '08:30', divisionId: '', jobId: '', notifyEmails: '' });
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSendAlerts = async () => {
    const overdueIds = schedules.filter((s) => s.compliance_status === 'overdue_missing').map((s) => s.id);
    if (overdueIds.length === 0) {
      setAlertMsg('All active compliance schedules are currently on track!');
      setTimeout(() => setAlertMsg(''), 3000);
      return;
    }
    const res = await fetch('/api/schedules/check-alerts', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ scheduleIds: overdueIds })
    });
    if (res.ok) {
      setAlertMsg(`Escalation alert dispatched for ${overdueIds.length} overdue schedule(s).`);
      setTimeout(() => setAlertMsg(''), 4000);
      await loadData();
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this compliance schedule?')) return;
    await fetch(`/api/schedules/${id}`, { method: 'DELETE', headers });
    await loadData();
  };

  return (
    <div className="flex-1 bg-white min-h-full flex flex-col">
      <div className="border-b border-slate-200 px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-amber-500" />
            <span>Compliance Schedules &amp; Missing-Form Alerts</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Enforce daily, weekly, and monthly safety cadences per division or job site and alert supervisors on missed submissions.
          </p>
        </div>

        {canViewAudits && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleSendAlerts}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold rounded-md text-xs cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Alert Overdue ({stats.overdue})</span>
            </button>
            <button
              onClick={() => {
                setForm((f) => ({ ...f, divisionId: activeDivision?.id ? String(activeDivision.id) : '' }));
                setShowAdd(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Schedule</span>
            </button>
          </div>
        )}
      </div>

      {alertMsg && (
        <div className="mx-4 sm:mx-6 mt-3 px-4 py-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-semibold">
          {alertMsg}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-3 gap-3 px-4 sm:px-6 py-4 bg-slate-50/60 border-b border-slate-200">
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <p className="text-[11px] font-bold uppercase text-slate-500">Active Schedules</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-0.5">{stats.total}</p>
        </div>
        <div className="bg-white border border-emerald-200 rounded-lg p-3.5">
          <p className="text-[11px] font-bold uppercase text-emerald-600">Compliant This Period</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-0.5">{stats.compliant}</p>
        </div>
        <div className="bg-white border border-rose-200 rounded-lg p-3.5">
          <p className="text-[11px] font-bold uppercase text-rose-600">Missing / Overdue</p>
          <p className="text-2xl font-extrabold text-rose-700 mt-0.5">{stats.overdue}</p>
        </div>
      </div>

      {/* Schedules List */}
      <div className="flex-1 p-4 sm:p-6 space-y-3 bg-slate-50/40">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
            <span>Evaluating compliance schedules...</span>
          </div>
        ) : schedules.length === 0 ? (
          <div className="p-12 text-center bg-white border border-slate-200 rounded-lg text-xs text-slate-400">
            No compliance schedules configured yet. Add a Daily Tailgate, Weekly Site Audit, or Monthly Safety Meeting cadence.
          </div>
        ) : (
          schedules.map((s) => {
            const isCompliant = s.compliance_status === 'compliant';
            const isPending = s.compliance_status === 'pending';
            return (
              <div
                key={s.id}
                className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">{s.title}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                      {s.frequency}{s.frequency === 'daily' && s.due_time ? ` by ${s.due_time}` : ''}
                    </span>
                    {isCompliant ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                        <CheckCircle2 className="w-3 h-3" /> Compliant ({s.submissions_this_period} submitted)
                      </span>
                    ) : isPending ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                        <Clock className="w-3 h-3" /> Due Today by {s.due_time}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 border border-rose-300 text-rose-800 text-[10px] font-bold">
                        <AlertTriangle className="w-3 h-3" /> Missing / Overdue
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600">
                    Required Form: <span className="font-semibold">{s.form_title || `Form #${s.form_id}`}</span>
                    {s.division_name ? ` • Division: ${s.division_name}` : ' • All Divisions'}
                    {s.job_number ? ` • Job #${s.job_number}` : ''}
                  </p>
                  {s.notify_emails && (
                    <p className="text-[11px] text-slate-400">
                      Supervisor Alerts: {s.notify_emails}
                      {s.last_alert_sent_at ? ` (Last alerted: ${new Date(s.last_alert_sent_at).toLocaleString()})` : ''}
                    </p>
                  )}
                </div>

                {canViewAudits && (
                  <button
                    onClick={() => handleDelete(s.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer self-end sm:self-center"
                    title="Delete schedule"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add Schedule Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">New Compliance Schedule</h3>
              <button onClick={() => setShowAdd(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Schedule Name *</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Daily Morning Tailgate Meeting"
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Required Safety Form *</label>
                <select
                  required
                  value={form.formId}
                  onChange={(e) => setForm({ ...form, formId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white"
                >
                  <option value="">Select form...</option>
                  {forms.map((f) => <option key={f.id} value={f.id}>{f.title}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Frequency</label>
                  <select
                    value={form.frequency}
                    onChange={(e) => setForm({ ...form, frequency: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white"
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Due Time (Daily)</label>
                  <input
                    type="time"
                    value={form.dueTime}
                    onChange={(e) => setForm({ ...form, dueTime: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Division</label>
                  <select
                    value={form.divisionId}
                    onChange={(e) => setForm({ ...form, divisionId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white"
                  >
                    <option value="">All Divisions</option>
                    {divisions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Job Site (Optional)</label>
                  <select
                    value={form.jobId}
                    onChange={(e) => setForm({ ...form, jobId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white"
                  >
                    <option value="">Any Job</option>
                    {jobs.map((j) => <option key={j.id} value={j.id}>#{j.job_number}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Supervisor Alert Emails (comma-separated)</label>
                <input
                  type="text"
                  value={form.notifyEmails}
                  onChange={(e) => setForm({ ...form, notifyEmails: e.target.value })}
                  placeholder="safety@company.com, supervisor@company.com"
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 text-xs text-slate-600">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs cursor-pointer">
                  {saving ? 'Saving...' : 'Create Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

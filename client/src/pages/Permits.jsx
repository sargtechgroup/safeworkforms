import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/useAuth';
import {
  Flame,
  Plus,
  CheckCircle2,
  Clock,
  Lock,
  Wind,
  X,
  Loader2,
  ShieldCheck
} from 'lucide-react';

const PERMIT_TYPES = ['Hot Work', 'Confined Space', 'Ground Disturbance', 'Electrical LOTO', 'Working at Heights'];

export default function Permits({ activeDivision }) {
  const { token, canViewAudits } = useAuth();
  const [permits, setPermits] = useState([]);
  const [stats, setStats] = useState({ active: 0, pending: 0, expired: 0, closed: 0 });
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    permitType: 'Hot Work',
    title: '',
    location: '',
    jobId: '',
    hazardsControls: '',
    lotoIsolationPoints: '',
    validFrom: new Date().toISOString().slice(0, 16),
    validUntil: new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 16)
  });

  // Gas Test Modal
  const [gasPermit, setGasPermit] = useState(null);
  const [gasForm, setGasForm] = useState({ o2: '20.9', lel: '0', h2s: '0', co: '0', notes: '' });

  const headers = { Authorization: `Bearer ${token}` };

  const loadData = async () => {
    try {
      const qs = activeDivision?.id ? `?divisionId=${activeDivision.id}` : '';
      const [pRes, jRes] = await Promise.all([
        fetch(`/api/permits${qs}`, { headers }),
        fetch('/api/jobs', { headers })
      ]);
      if (pRes.ok) {
        const d = await pRes.json();
        setPermits(d.permits || []);
        setStats(d.stats || { active: 0, pending: 0, expired: 0, closed: 0 });
      }
      if (jRes.ok) setJobs(await jRes.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token, activeDivision?.id]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/permits', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          divisionId: activeDivision?.id || null,
          jobId: form.jobId ? Number(form.jobId) : null
        })
      });
      if (res.ok) {
        setShowAdd(false);
        setForm({
          permitType: 'Hot Work',
          title: '',
          location: '',
          jobId: '',
          hazardsControls: '',
          lotoIsolationPoints: '',
          validFrom: new Date().toISOString().slice(0, 16),
          validUntil: new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 16)
        });
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (id, status) => {
    await fetch(`/api/permits/${id}/status`, {
      method: 'PATCH',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    await loadData();
  };

  const handleAddGasTest = async (e) => {
    e.preventDefault();
    if (!gasPermit) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/permits/${gasPermit.id}/gas-test`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(gasForm)
      });
      if (res.ok) {
        setGasPermit(null);
        setGasForm({ o2: '20.9', lel: '0', h2s: '0', co: '0', notes: '' });
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 bg-white min-h-full flex flex-col">
      <div className="border-b border-slate-200 px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Flame className="w-5 h-5 text-orange-600" />
            <span>Permit-to-Work (PTW) &amp; LOTO Board</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Time-boxed digital permits for Hot Work, Confined Space, Ground Disturbance &amp; LOTO with gas-test logs and supervisor approval.
          </p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-md text-xs cursor-pointer shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Request Permit</span>
        </button>
      </div>

      {/* Live Status Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 px-4 sm:px-6 py-3.5 bg-slate-50/70 border-b border-slate-200">
        <div className="bg-white border border-emerald-200 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-emerald-700">Active on Site</p>
          <p className="text-xl font-extrabold text-emerald-800">{stats.active}</p>
        </div>
        <div className="bg-white border border-amber-200 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-amber-700">Pending Approval</p>
          <p className="text-xl font-extrabold text-amber-800">{stats.pending}</p>
        </div>
        <div className="bg-white border border-rose-200 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-rose-600">Expired</p>
          <p className="text-xl font-extrabold text-rose-700">{stats.expired}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-slate-500">Closed / Handed Back</p>
          <p className="text-xl font-extrabold text-slate-900">{stats.closed}</p>
        </div>
      </div>

      {/* Permits List */}
      <div className="flex-1 p-4 sm:p-6 space-y-3 bg-slate-50/40">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
            <span>Loading permit board...</span>
          </div>
        ) : permits.length === 0 ? (
          <div className="p-12 text-center bg-white border border-slate-200 rounded-lg text-xs text-slate-400">
            No work permits issued yet. Click &ldquo;Request Permit&rdquo; to start a Hot Work, Confined Space, or LOTO permit.
          </div>
        ) : (
          permits.map((p) => {
            let gasTests = [];
            try { gasTests = JSON.parse(p.gas_tests_json || '[]'); } catch {}
            const st = p.effective_status;
            const stBadge =
              st === 'active'
                ? 'bg-emerald-600 text-white'
                : st === 'pending_approval'
                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                  : st === 'expired'
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-200 text-slate-700';

            return (
              <div key={p.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-slate-500">{p.permit_number}</span>
                      <span className="px-2 py-0.5 rounded bg-orange-100 text-orange-900 text-[10px] font-bold uppercase">
                        {p.permit_type}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${stBadge}`}>
                        {st.replace('_', ' ')}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 mt-1">{p.title}</h3>
                    <p className="text-[11px] text-slate-500">
                      Valid: {new Date(p.valid_from).toLocaleString()} → {new Date(p.valid_until).toLocaleString()}
                      {p.location ? ` • ${p.location}` : ''}
                      {p.job_number ? ` • Job #${p.job_number}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {st !== 'closed' && (
                      <button
                        onClick={() => setGasPermit(p)}
                        className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Wind className="w-3.5 h-3.5" />
                        <span>Log Gas Test ({gasTests.length})</span>
                      </button>
                    )}
                    {canViewAudits && st === 'pending_approval' && (
                      <button
                        onClick={() => handleStatus(p.id, 'active')}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Approve &amp; Activate</span>
                      </button>
                    )}
                    {(st === 'active' || st === 'expired') && (
                      <button
                        onClick={() => handleStatus(p.id, 'closed')}
                        className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded text-xs font-bold cursor-pointer"
                      >
                        Close / Hand Back
                      </button>
                    )}
                  </div>
                </div>

                {p.loto_isolation_points && (
                  <p className="text-xs text-slate-700 bg-amber-50/60 border border-amber-200 rounded px-3 py-1.5 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <span><strong>LOTO Isolation:</strong> {p.loto_isolation_points}</span>
                  </p>
                )}

                {gasTests.length > 0 && (
                  <div className="p-2.5 bg-blue-50/50 border border-blue-200 rounded-lg text-[11px] space-y-1">
                    <p className="font-bold text-blue-900 uppercase text-[10px]">Gas Test Log</p>
                    {gasTests.slice(0, 3).map((g, idx) => (
                      <div key={idx} className="flex flex-wrap items-center justify-between gap-2 text-slate-700">
                        <span>
                          O2: <strong>{g.o2}%</strong> • LEL: <strong>{g.lel}%</strong> • H2S: <strong>{g.h2s} ppm</strong> • CO: <strong>{g.co} ppm</strong>
                        </span>
                        <span className="text-slate-400">{g.tester} • {new Date(g.testedAt).toLocaleTimeString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Request Permit Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Request Permit-to-Work</h3>
              <button onClick={() => setShowAdd(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Permit Type</label>
                  <select value={form.permitType} onChange={(e) => setForm({ ...form, permitType: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white">
                    {PERMIT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Job Site</label>
                  <select value={form.jobId} onChange={(e) => setForm({ ...form, jobId: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white">
                    <option value="">None</option>
                    {jobs.map((j) => <option key={j.id} value={j.id}>#{j.job_number} — {j.title}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Work Scope / Title *</label>
                <input type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Welding flange on Separator Tank #2" className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Exact Area / Equipment Location</label>
                <input type="text" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Valid From</label>
                  <input type="datetime-local" value={form.validFrom} onChange={(e) => setForm({ ...form, validFrom: e.target.value })} className="w-full px-2.5 py-2 border border-slate-200 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Expires At</label>
                  <input type="datetime-local" value={form.validUntil} onChange={(e) => setForm({ ...form, validUntil: e.target.value })} className="w-full px-2.5 py-2 border border-slate-200 rounded text-xs" />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">LOTO Isolation Points / Lock #s</label>
                <input type="text" value={form.lotoIsolationPoints} onChange={(e) => setForm({ ...form, lotoIsolationPoints: e.target.value })} placeholder="e.g. Breaker B-14 Lock #L-44, Valve V-102 chained" className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Hazards &amp; Required Controls</label>
                <textarea rows={2} value={form.hazardsControls} onChange={(e) => setForm({ ...form, hazardsControls: e.target.value })} placeholder="Fire watch assigned, 20lb ABC extinguisher staged, continuous 4-gas monitoring..." className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 text-xs text-slate-600">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded text-xs cursor-pointer">
                  {saving ? 'Submitting...' : 'Submit Permit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Gas Test Modal */}
      {gasPermit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Log 4-Gas Reading ({gasPermit.permit_number})</h3>
              <button onClick={() => setGasPermit(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleAddGasTest} className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">O2 (%)</label>
                  <input type="text" value={gasForm.o2} onChange={(e) => setGasForm({ ...gasForm, o2: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">LEL (%)</label>
                  <input type="text" value={gasForm.lel} onChange={(e) => setGasForm({ ...gasForm, lel: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">H2S (ppm)</label>
                  <input type="text" value={gasForm.h2s} onChange={(e) => setGasForm({ ...gasForm, h2s: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">CO (ppm)</label>
                  <input type="text" value={gasForm.co} onChange={(e) => setGasForm({ ...gasForm, co: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setGasPermit(null)} className="px-3 py-1.5 text-xs text-slate-600">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded text-xs cursor-pointer">
                  Save Reading
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

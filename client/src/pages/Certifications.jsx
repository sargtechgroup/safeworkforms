import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import {
  Award,
  Plus,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Upload,
  Eye,
  Trash2,
  X,
  Loader2,
  Search
} from 'lucide-react';

const STANDARD_CERTS = [
  'H2S Alive',
  'First Aid / CPR',
  'CSTS',
  'Confined Space',
  'Fall Protection',
  "Driver's License"
];

const STATUS_BADGE = {
  expired: { label: 'Expired', cls: 'bg-rose-100 text-rose-800 border-rose-300' },
  expiring_30: { label: '≤ 30d', cls: 'bg-orange-100 text-orange-800 border-orange-300' },
  expiring_60: { label: '≤ 60d', cls: 'bg-amber-100 text-amber-800 border-amber-300' },
  expiring_90: { label: '≤ 90d', cls: 'bg-yellow-50 text-yellow-800 border-yellow-300' },
  valid: { label: 'Valid', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
};

export default function Certifications({ activeDivision }) {
  const { token, user, isAdmin, canViewAudits } = useAuth();
  const [certs, setCerts] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, expired: 0, expiring30: 0, expiring60: 0, expiring90: 0, valid: 0 });
  const [users, setUsers] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState('matrix'); // 'matrix' | 'pending' | 'list'
  const [filterDivId, setFilterDivId] = useState('');
  const [filterGroupId, setFilterGroupId] = useState('');
  const [search, setSearch] = useState('');

  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    userId: '',
    certType: 'H2S Alive',
    customCertType: '',
    certNumber: '',
    issuer: '',
    issueDate: '',
    expiryDate: '',
    scanData: '',
    notes: ''
  });
  const [viewingScan, setViewingScan] = useState(null);

  const headers = { Authorization: `Bearer ${token}` };

  const loadData = async () => {
    try {
      const [cRes, uRes, dRes, gRes] = await Promise.all([
        fetch('/api/certifications', { headers }),
        fetch('/api/auth/users', { headers }),
        fetch('/api/divisions', { headers }),
        fetch('/api/divisions/groups', { headers })
      ]);
      if (cRes.ok) {
        const data = await cRes.json();
        setCerts(data.certifications || []);
        setStats(data.stats || { total: 0, pending: 0, expired: 0, expiring30: 0, expiring60: 0, expiring90: 0, valid: 0 });
      }
      if (uRes.ok) setUsers(await uRes.json());
      if (dRes.ok) setDivisions(await dRes.json());
      if (gRes.ok) setGroups(await gRes.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token]);

  useEffect(() => {
    if (activeDivision?.id) setFilterDivId(String(activeDivision.id));
  }, [activeDivision?.id]);

  const filteredWorkers = useMemo(() => {
    return users.filter((u) => {
      if (filterDivId && !(u.divisionIds || []).includes(Number(filterDivId))) return false;
      if (filterGroupId) {
        const g = groups.find((x) => String(x.id) === String(filterGroupId));
        if (g && !(g.memberIds || []).includes(Number(u.id))) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const name = `${u.first_name || ''} ${u.last_name || ''}`.toLowerCase();
        if (!name.includes(q) && !(u.email || '').toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [users, filterDivId, filterGroupId, groups, search]);

  const matrixColumns = useMemo(() => {
    const extra = new Set();
    certs.forEach((c) => {
      if (!STANDARD_CERTS.includes(c.cert_type)) extra.add(c.cert_type);
    });
    return [...STANDARD_CERTS, ...Array.from(extra)];
  }, [certs]);

  const handleAddCert = async (e) => {
    e.preventDefault();
    const finalType = form.certType === '__custom__' ? form.customCertType.trim() : form.certType;
    if (!finalType) return;
    setSaving(true);
    try {
      const res = await fetch('/api/certifications', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: isAdmin ? (form.userId ? Number(form.userId) : user?.id) : user?.id,
          certType: finalType,
          certNumber: form.certNumber,
          issuer: form.issuer,
          issueDate: form.issueDate || null,
          expiryDate: form.expiryDate || null,
          scanData: form.scanData || null,
          notes: form.notes || null
        })
      });
      if (res.ok) {
        const resData = await res.json().catch(() => ({}));
        setShowAdd(false);
        setForm({
          userId: '',
          certType: 'H2S Alive',
          customCertType: '',
          certNumber: '',
          issuer: '',
          issueDate: '',
          expiryDate: '',
          scanData: '',
          notes: ''
        });
        if (resData.approvalStatus === 'pending') {
          alert('Ticket submitted! An administrator will review and approve it shortly.');
        }
        await loadData();
      } else {
        const d = await res.json().catch(() => ({}));
        alert(d.error || 'Failed to save certification');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleReviewCert = async (certId, decision) => {
    let rejectionReason = null;
    if (decision === 'rejected') {
      rejectionReason = window.prompt('Optional reason for rejecting this ticket:') || '';
    }
    const res = await fetch(`/api/certifications/${certId}/review`, {
      method: 'PATCH',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, rejectionReason })
    });
    if (res.ok) {
      await loadData();
    } else {
      const d = await res.json().catch(() => ({}));
      alert(d.error || 'Failed to review ticket');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this certification ticket?')) return;
    await fetch(`/api/certifications/${id}`, { method: 'DELETE', headers });
    await loadData();
  };

  return (
    <div className="flex-1 bg-white min-h-full flex flex-col">
      {/* Header */}
      <div className="border-b border-slate-200 px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-500" />
            <span>Worker Certifications &amp; Expiry Matrix</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track H2S Alive, First Aid, CSTS, Confined Space, Fall Protection &amp; Driver tickets with 30/60/90-day expiry alerts.
          </p>
        </div>
        <button
          onClick={() => {
            setForm((f) => ({ ...f, userId: user?.id ? String(user.id) : '' }));
            setShowAdd(true);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs cursor-pointer shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Ticket / Cert</span>
        </button>
      </div>

      {/* 30/60/90-Day Expiry & Pending Approval Alert Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 px-4 sm:px-6 py-3.5 bg-slate-50/70 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setViewMode('pending')}
          className="text-left bg-white border border-blue-200 hover:border-blue-400 rounded-lg p-3 cursor-pointer transition"
        >
          <p className="text-[10px] font-bold uppercase text-blue-600">Pending Approval</p>
          <p className="text-xl font-extrabold text-blue-700 mt-0.5">{stats.pending || 0}</p>
        </button>
        <div className="bg-white border border-rose-200 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-rose-600">Expired</p>
          <p className="text-xl font-extrabold text-rose-700 mt-0.5">{stats.expired}</p>
        </div>
        <div className="bg-white border border-orange-200 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-orange-600">Expiring ≤ 30d</p>
          <p className="text-xl font-extrabold text-orange-700 mt-0.5">{stats.expiring30}</p>
        </div>
        <div className="bg-white border border-amber-200 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-amber-700">Expiring 31–60d</p>
          <p className="text-xl font-extrabold text-amber-700 mt-0.5">{stats.expiring60}</p>
        </div>
        <div className="bg-white border border-yellow-200 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-yellow-700">Expiring 61–90d</p>
          <p className="text-xl font-extrabold text-yellow-700 mt-0.5">{stats.expiring90}</p>
        </div>
        <div className="bg-white border border-emerald-200 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-emerald-600">Valid</p>
          <p className="text-xl font-extrabold text-emerald-700 mt-0.5">{stats.valid}</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="px-4 sm:px-6 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
            <button
              onClick={() => setViewMode('matrix')}
              className={`px-2.5 py-1 rounded cursor-pointer ${viewMode === 'matrix' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'}`}
            >
              Compliance Matrix
            </button>
            <button
              onClick={() => setViewMode('pending')}
              className={`px-2.5 py-1 rounded cursor-pointer ${viewMode === 'pending' ? 'bg-white text-blue-700 shadow-2xs' : 'text-slate-500'}`}
            >
              Pending Approval ({stats.pending || 0})
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`px-2.5 py-1 rounded cursor-pointer ${viewMode === 'list' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'}`}
            >
              All Tickets ({certs.length})
            </button>
          </div>

          <select
            value={filterDivId}
            onChange={(e) => {
              setFilterDivId(e.target.value);
              setFilterGroupId('');
            }}
            className="px-2.5 py-1.5 border border-slate-200 rounded-md text-xs bg-white"
          >
            <option value="">All Divisions</option>
            {divisions.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>

          <select
            value={filterGroupId}
            onChange={(e) => setFilterGroupId(e.target.value)}
            className="px-2.5 py-1.5 border border-slate-200 rounded-md text-xs bg-white"
          >
            <option value="">All Groups</option>
            {groups
              .filter((g) => !filterDivId || String(g.division_id) === String(filterDivId))
              .map((g) => (
                <option key={g.id} value={g.id}>{g.name} ({g.division_name})</option>
              ))}
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search worker..."
            className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-md text-xs"
          />
        </div>
      </div>

      {/* Main View */}
      <div className="flex-1 p-4 sm:p-6 overflow-auto bg-slate-50/40">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
            <span>Loading certification matrix...</span>
          </div>
        ) : viewMode === 'matrix' ? (
          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto shadow-2xs">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="px-4 py-3 font-bold text-slate-700 sticky left-0 bg-slate-50 z-10 min-w-[180px]">
                    Worker
                  </th>
                  {matrixColumns.map((col) => (
                    <th key={col} className="px-3 py-3 font-bold text-slate-700 whitespace-nowrap text-center">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredWorkers.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900 sticky left-0 bg-white z-10 border-r border-slate-100">
                      <Link to={`/workers/${w.id}`} className="hover:text-amber-600 transition">
                        {w.first_name} {w.last_name}
                      </Link>
                      <div className="text-[10px] text-slate-400 font-normal">{w.email}</div>
                    </td>
                    {matrixColumns.map((col) => {
                      const match = certs.find(
                        (c) => Number(c.user_id) === Number(w.id) && c.cert_type.toLowerCase() === col.toLowerCase()
                      );
                      if (!match) {
                        const canAddForWorker = isAdmin || Number(w.id) === Number(user?.id);
                        return (
                          <td key={col} className="px-3 py-3 text-center text-slate-300">
                            {canAddForWorker ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setForm((f) => ({
                                    ...f,
                                    userId: String(w.id),
                                    certType: STANDARD_CERTS.includes(col) ? col : '__custom__',
                                    customCertType: STANDARD_CERTS.includes(col) ? '' : col
                                  }));
                                  setShowAdd(true);
                                }}
                                className="text-[10px] text-slate-400 hover:text-amber-600 cursor-pointer"
                                title={`Add ${col} for ${w.first_name}`}
                              >
                                — +
                              </button>
                            ) : (
                              <span className="text-[10px]">—</span>
                            )}
                          </td>
                        );
                      }
                      const isPending = match.approval_status === 'pending';
                      const isRejected = match.approval_status === 'rejected';
                      const badge = isPending
                        ? { label: 'Pending', cls: 'bg-blue-50 text-blue-700 border-blue-300' }
                        : isRejected
                          ? { label: 'Rejected', cls: 'bg-rose-50 text-rose-700 border-rose-300' }
                          : (STATUS_BADGE[match.status] || STATUS_BADGE.valid);
                      return (
                        <td key={col} className="px-3 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => (isPending && isAdmin ? setViewMode('pending') : match.scan_data && setViewingScan(match))}
                            className={`inline-flex flex-col items-center px-2 py-1 rounded border text-[10px] font-bold ${badge.cls} ${match.scan_data || (isPending && isAdmin) ? 'cursor-pointer hover:opacity-80' : ''}`}
                            title={isPending ? 'Waiting for Admin approval' : match.expiry_date ? `Expires: ${String(match.expiry_date).slice(0, 10)}` : 'No expiry'}
                          >
                            <span>{badge.label}</span>
                            {match.expiry_date && (
                              <span className="font-normal opacity-80">{String(match.expiry_date).slice(0, 10)}</span>
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-2">
            {(viewMode === 'pending' ? certs.filter((c) => c.approval_status === 'pending') : certs).length === 0 ? (
              <div className="p-10 text-center bg-white border border-slate-200 rounded-lg text-xs text-slate-400">
                {viewMode === 'pending'
                  ? 'No tickets pending admin approval.'
                  : 'No certifications uploaded yet. Click "Add Ticket / Cert" to upload worker tickets.'}
              </div>
            ) : (
              (viewMode === 'pending' ? certs.filter((c) => c.approval_status === 'pending') : certs).map((c) => {
                const badge = STATUS_BADGE[c.status] || STATUS_BADGE.valid;
                const isPending = c.approval_status === 'pending';
                const isRejected = c.approval_status === 'rejected';
                return (
                  <div
                    key={c.id}
                    className={`bg-white border rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
                      isPending ? 'border-blue-300 bg-blue-50/20' : 'border-slate-200'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={`/workers/${c.user_id}`} className="text-xs font-bold text-slate-900 hover:text-amber-600">
                          {c.first_name} {c.last_name}
                        </Link>
                        <span className="text-xs font-semibold text-blue-700">{c.cert_type}</span>
                        {isPending ? (
                          <span className="px-2 py-0.5 rounded border text-[10px] font-bold bg-blue-100 text-blue-800 border-blue-300">
                            Pending Admin Approval
                          </span>
                        ) : isRejected ? (
                          <span className="px-2 py-0.5 rounded border text-[10px] font-bold bg-rose-100 text-rose-800 border-rose-300">
                            Rejected
                          </span>
                        ) : (
                          <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${badge.cls}`}>
                            {badge.label} {c.days_until_expiry != null ? `(${c.days_until_expiry}d)` : ''}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {c.cert_number ? `#${c.cert_number} • ` : ''}
                        {c.issuer ? `${c.issuer} • ` : ''}
                        Expires: {c.expiry_date ? String(c.expiry_date).slice(0, 10) : 'No Expiry'}
                        {c.rejection_reason ? ` • Reason: ${c.rejection_reason}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {c.scan_data && (
                        <button
                          onClick={() => setViewingScan(c)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Scan</span>
                        </button>
                      )}
                      {isAdmin && isPending && (
                        <>
                          <button
                            onClick={() => handleReviewCert(c.id, 'approved')}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            onClick={() => handleReviewCert(c.id, 'rejected')}
                            className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded text-xs font-bold cursor-pointer"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {canViewAudits && (
                        <button
                          onClick={() => handleDelete(c.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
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
        )}
      </div>

      {/* Add Ticket Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Upload Worker Certification / Ticket</h3>
              <button onClick={() => setShowAdd(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddCert} className="p-5 space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Worker *</label>
                {isAdmin ? (
                  <select
                    required
                    value={form.userId}
                    onChange={(e) => setForm({ ...form, userId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white"
                  >
                    <option value="">Select worker...</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>{u.first_name} {u.last_name}</option>
                    ))}
                  </select>
                ) : (
                  <div className="space-y-1">
                    <div className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-slate-50 text-slate-700 font-semibold">
                      {user?.firstName} {user?.lastName} (Self)
                    </div>
                    <p className="text-[11px] text-blue-600">
                      Your submitted ticket will be sent to an Admin for approval before appearing on your client QR passport.
                    </p>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Ticket / Certification *</label>
                <select
                  value={form.certType}
                  onChange={(e) => setForm({ ...form, certType: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white"
                >
                  {STANDARD_CERTS.map((c) => <option key={c} value={c}>{c}</option>)}
                  <option value="__custom__">Other / Custom Ticket...</option>
                </select>
                {form.certType === '__custom__' && (
                  <input
                    type="text"
                    required
                    value={form.customCertType}
                    onChange={(e) => setForm({ ...form, customCertType: e.target.value })}
                    placeholder="e.g. Ground Disturbance Level II"
                    className="mt-2 w-full px-3 py-2 border border-slate-200 rounded text-xs"
                  />
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Certificate #</label>
                  <input
                    type="text"
                    value={form.certNumber}
                    onChange={(e) => setForm({ ...form, certNumber: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Issuing Body</label>
                  <input
                    type="text"
                    value={form.issuer}
                    onChange={(e) => setForm({ ...form, issuer: e.target.value })}
                    placeholder="e.g. Energy Safety Canada"
                    className="w-full px-3 py-2 border border-slate-200 rounded text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Issue Date</label>
                  <input
                    type="date"
                    value={form.issueDate}
                    onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Expiry Date *</label>
                  <input
                    type="date"
                    required
                    value={form.expiryDate}
                    onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Upload Ticket Scan / Photo</label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onloadend = () => setForm((f) => ({ ...f, scanData: reader.result }));
                    reader.readAsDataURL(file);
                  }}
                  className="w-full text-xs text-slate-600"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 text-xs text-slate-600">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Scan Modal */}
      {viewingScan && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setViewingScan(null)}>
          <div className="bg-white rounded-xl max-w-2xl w-full p-4 space-y-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {viewingScan.first_name} {viewingScan.last_name} — {viewingScan.cert_type}
              </h3>
              <button onClick={() => setViewingScan(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {String(viewingScan.scan_data).startsWith('data:application/pdf') ? (
              <iframe src={viewingScan.scan_data} title="Ticket Scan" className="w-full h-[65vh] border rounded" />
            ) : (
              <img src={viewingScan.scan_data} alt="Ticket scan" className="max-h-[70vh] mx-auto rounded border" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

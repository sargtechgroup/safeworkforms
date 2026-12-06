import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import {
  Award,
  QrCode,
  Printer,
  Copy,
  Check,
  ExternalLink,
  Plus,
  Eye,
  Trash2,
  RefreshCw,
  ArrowLeft,
  X,
  Loader2,
  Mail,
  ShieldCheck,
  Camera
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
  expiring_30: { label: 'Expiring ≤ 30d', cls: 'bg-orange-100 text-orange-800 border-orange-300' },
  expiring_60: { label: 'Expiring ≤ 60d', cls: 'bg-amber-100 text-amber-800 border-amber-300' },
  expiring_90: { label: 'Expiring ≤ 90d', cls: 'bg-yellow-50 text-yellow-800 border-yellow-300' },
  valid: { label: 'Valid', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
};

export default function WorkerProfile() {
  const { userId } = useParams();
  const { token, user, isAdmin } = useAuth();
  const targetId = userId || 'me';

  const [worker, setWorker] = useState(null);
  const [certs, setCerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [viewingScan, setViewingScan] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    certType: 'H2S Alive',
    customCertType: '',
    certNumber: '',
    issuer: '',
    issueDate: '',
    expiryDate: '',
    scanData: ''
  });

  const headers = { Authorization: `Bearer ${token}` };

  const loadProfile = async () => {
    try {
      const res = await fetch(`/api/certifications/profile/${targetId}`, { headers });
      if (res.ok) {
        const data = await res.json();
        setWorker(data.worker);
        setCerts(data.certifications || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, [targetId, token]);

  const isSelf = worker && Number(worker.id) === Number(user?.id);
  const canEdit = isSelf || isAdmin;
  const passportUrl = worker?.passportToken
    ? `${window.location.origin}/passport/${worker.passportToken}`
    : '';

  const handleCopyLink = () => {
    if (!passportUrl) return;
    navigator.clipboard?.writeText(passportUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRotateQr = async () => {
    if (!worker) return;
    if (!window.confirm('Generate a new QR code? Any previously printed stickers for this worker will stop working.')) return;
    const res = await fetch(`/api/certifications/profile/${worker.id}/rotate-qr`, {
      method: 'POST',
      headers
    });
    if (res.ok) {
      const data = await res.json();
      setWorker((w) => ({ ...w, passportToken: data.passportToken }));
    }
  };

  const handleAddCert = async (e) => {
    e.preventDefault();
    if (!worker) return;
    const finalType = form.certType === '__custom__' ? form.customCertType.trim() : form.certType;
    if (!finalType) return;
    setSaving(true);
    try {
      const res = await fetch('/api/certifications', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: worker.id,
          certType: finalType,
          certNumber: form.certNumber,
          issuer: form.issuer,
          issueDate: form.issueDate || null,
          expiryDate: form.expiryDate || null,
          scanData: form.scanData || null
        })
      });
      if (res.ok) {
        const resData = await res.json().catch(() => ({}));
        setShowAdd(false);
        setForm({ certType: 'H2S Alive', customCertType: '', certNumber: '', issuer: '', issueDate: '', expiryDate: '', scanData: '' });
        if (resData.approvalStatus === 'pending') {
          alert('Ticket submitted! An administrator will review and approve it shortly.');
        }
        await loadProfile();
      } else {
        const errData = await res.json().catch(() => ({}));
        alert(errData.error || 'Failed to save certification');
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
    if (res.ok) await loadProfile();
  };

  const handleDeleteCert = async (id) => {
    if (!window.confirm('Delete this certification ticket?')) return;
    await fetch(`/api/certifications/${id}`, { method: 'DELETE', headers });
    await loadProfile();
  };

  const handleUploadProfilePhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file || !worker) return;
    setUploadingPhoto(true);
    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        const res = await fetch(`/api/certifications/profile/${worker.id}/photo`, {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ profilePhoto: reader.result })
        });
        if (res.ok) {
          setWorker((w) => ({ ...w, profilePhoto: reader.result }));
        } else {
          const d = await res.json().catch(() => ({}));
          alert(d.error || 'Failed to upload profile photo');
        }
      } finally {
        setUploadingPhoto(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveProfilePhoto = async () => {
    if (!worker || !window.confirm('Remove profile photo?')) return;
    const res = await fetch(`/api/certifications/profile/${worker.id}/photo`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ profilePhoto: null })
    });
    if (res.ok) setWorker((w) => ({ ...w, profilePhoto: null }));
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12 text-slate-400 text-xs gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
        <span>Loading worker profile...</span>
      </div>
    );
  }

  if (!worker) {
    return (
      <div className="flex-1 p-8 text-center text-sm text-slate-500">
        Worker profile not found.
      </div>
    );
  }

  const validCount = certs.filter((c) => c.status !== 'expired').length;
  const expiredCount = certs.filter((c) => c.status === 'expired').length;

  return (
    <div className="flex-1 bg-slate-50/40 min-h-full p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Top Nav */}
        <div className="flex items-center justify-between gap-2">
          <Link to="/divisions" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Workers</span>
          </Link>
          {canEdit && (
            <button
              onClick={() => setShowAdd(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Certification</span>
            </button>
          )}
        </div>

        {/* Profile Header + Client Verification QR Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Worker Info */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs flex flex-col justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex flex-col items-center gap-1.5 shrink-0">
                <div className="relative group">
                  {worker.profilePhoto ? (
                    <img
                      src={worker.profilePhoto}
                      alt={`${worker.firstName} ${worker.lastName}`}
                      className="w-20 h-20 rounded-xl object-cover border-2 border-amber-400 shadow-xs bg-white"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-extrabold text-2xl border border-amber-200">
                      {(worker.firstName?.[0] || '') + (worker.lastName?.[0] || '') || 'W'}
                    </div>
                  )}
                  {canEdit && (
                    <label
                      title="Upload profile photo"
                      className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center shadow-md cursor-pointer border-2 border-white"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleUploadProfilePhoto}
                      />
                    </label>
                  )}
                </div>
                {canEdit && (
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <label className="text-blue-600 hover:underline font-semibold cursor-pointer">
                      {uploadingPhoto ? 'Saving...' : worker.profilePhoto ? 'Change' : 'Add Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleUploadProfilePhoto}
                      />
                    </label>
                    {worker.profilePhoto && (
                      <button
                        type="button"
                        onClick={handleRemoveProfilePhoto}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-extrabold text-slate-900">
                    {worker.firstName} {worker.lastName}
                  </h1>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                    {worker.role}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{worker.companyName}</p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 mt-2">
                  <span className="inline-flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    {worker.email}
                  </span>
                </div>
                {worker.divisions && worker.divisions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {worker.divisions.map((d) => (
                      <span
                        key={d.id}
                        className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-semibold"
                      >
                        {d.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-slate-100">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-center">
                <p className="text-[10px] font-bold uppercase text-slate-500">Total Certs</p>
                <p className="text-lg font-extrabold text-slate-900">{certs.length}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-center">
                <p className="text-[10px] font-bold uppercase text-emerald-700">Active / Valid</p>
                <p className="text-lg font-extrabold text-emerald-800">{validCount}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-center">
                <p className="text-[10px] font-bold uppercase text-rose-700">Expired</p>
                <p className="text-lg font-extrabold text-rose-800">{expiredCount}</p>
              </div>
            </div>
          </div>

          {/* Printable Hard-Hat / Client Verification QR Card */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs flex flex-col items-center text-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <QrCode className="w-4 h-4 text-amber-500" />
              <span>Client Certification QR Passport</span>
            </div>

            {passportUrl && (
              <div className="p-3 border-2 border-slate-900 rounded-xl bg-white inline-block">
                {worker.profilePhoto && (
                  <img
                    src={worker.profilePhoto}
                    alt={`${worker.firstName} ${worker.lastName}`}
                    className="w-12 h-12 rounded-full object-cover mx-auto mb-2 border-2 border-amber-400"
                  />
                )}
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(passportUrl)}`}
                  alt="Worker Certification QR Code"
                  className="w-36 h-36 mx-auto"
                />
                <p className="mt-1.5 text-xs font-extrabold text-slate-900">
                  {worker.firstName} {worker.lastName}
                </p>
                <p className="text-[10px] text-slate-500">Scan to verify safety certifications</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-1.5 w-full">
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied!' : 'Copy Link'}</span>
              </button>
              <a
                href={passportUrl}
                target="_blank"
                rel="noreferrer"
                className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold rounded text-xs inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Client View</span>
              </a>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Badge</span>
              </button>
              {canEdit && (
                <button
                  type="button"
                  onClick={handleRotateQr}
                  title="Regenerate QR Code"
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Certifications List */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              <span>Safety Certifications &amp; Tickets ({certs.length})</span>
            </h2>
          </div>

          {certs.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">
              No certifications uploaded for {worker.firstName} yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {certs.map((c) => {
                const badge = STATUS_BADGE[c.status] || STATUS_BADGE.valid;
                const isPending = c.approval_status === 'pending';
                const isRejected = c.approval_status === 'rejected';
                return (
                  <div key={c.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{c.cert_type}</span>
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
                            {badge.label}{c.days_until_expiry != null ? ` (${c.days_until_expiry}d)` : ''}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {c.cert_number ? `Cert #${c.cert_number} • ` : ''}
                        {c.issuer ? `${c.issuer} • ` : ''}
                        {c.issue_date ? `Issued: ${String(c.issue_date).slice(0, 10)} • ` : ''}
                        Expires: {c.expiry_date ? String(c.expiry_date).slice(0, 10) : 'No Expiry'}
                        {c.rejection_reason ? ` • Reason: ${c.rejection_reason}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {c.scan_data && (
                        <button
                          onClick={() => setViewingScan(c)}
                          className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 rounded text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Ticket</span>
                        </button>
                      )}
                      {isAdmin && isPending && (
                        <>
                          <button
                            onClick={() => handleReviewCert(c.id, 'approved')}
                            className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleReviewCert(c.id, 'rejected')}
                            className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded text-xs font-bold cursor-pointer"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {canEdit && (
                        <button
                          onClick={() => handleDeleteCert(c.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Add Certification Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Add Certification for {worker.firstName}</h3>
              <button onClick={() => setShowAdd(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddCert} className="p-5 space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Certification *</label>
                <select
                  value={form.certType}
                  onChange={(e) => setForm({ ...form, certType: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white"
                >
                  {STANDARD_CERTS.map((c) => <option key={c} value={c}>{c}</option>)}
                  <option value="__custom__">Other / Custom...</option>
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
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Cert #</label>
                  <input type="text" value={form.certNumber} onChange={(e) => setForm({ ...form, certNumber: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Issuer</label>
                  <input type="text" value={form.issuer} onChange={(e) => setForm({ ...form, issuer: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Issue Date</label>
                  <input type="date" value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Expiry Date *</label>
                  <input type="date" required value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Upload Ticket Scan</label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const r = new FileReader();
                    r.onloadend = () => setForm((prev) => ({ ...prev, scanData: r.result }));
                    r.readAsDataURL(f);
                  }}
                  className="w-full text-xs text-slate-600"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 text-xs text-slate-600">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs cursor-pointer">
                  {saving ? 'Saving...' : 'Save Certification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Ticket Scan Modal */}
      {viewingScan && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setViewingScan(null)}>
          <div className="bg-white rounded-xl max-w-2xl w-full p-4 space-y-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{viewingScan.cert_type}</h3>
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

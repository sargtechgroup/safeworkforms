import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/useAuth';
import {
  Building2,
  Plus,
  Copy,
  Check,
  ExternalLink,
  Upload,
  CheckCircle2,
  Eye,
  Trash2,
  X,
  Loader2,
  ShieldCheck
} from 'lucide-react';

const GRADE_STYLES = {
  A: 'bg-emerald-600 text-white',
  B: 'bg-blue-600 text-white',
  C: 'bg-amber-500 text-slate-950',
  F: 'bg-rose-600 text-white'
};

export default function Vendors() {
  const { token, canViewAudits } = useAuth();
  const [vendors, setVendors] = useState([]);
  const [stats, setStats] = useState({ total: 0, compliant: 0, nonCompliant: 0, pendingDocs: 0 });
  const [requiredDocTypes, setRequiredDocTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(null);
  const [viewingFile, setViewingFile] = useState(null);

  const [showAddVendor, setShowAddVendor] = useState(false);
  const [saving, setSaving] = useState(false);
  const [vForm, setVForm] = useState({ name: '', tradeCategory: '', contactName: '', contactEmail: '', contactPhone: '', notes: '' });

  const [uploadVendor, setUploadVendor] = useState(null);
  const [docForm, setDocForm] = useState({ docType: 'WCB Clearance Letter', policyNumber: '', coverageAmount: '', expiryDate: '', fileData: '' });

  const headers = { Authorization: `Bearer ${token}` };

  const loadData = async () => {
    try {
      const res = await fetch('/api/vendors', { headers });
      if (res.ok) {
        const d = await res.json();
        setVendors(d.vendors || []);
        setStats(d.stats || { total: 0, compliant: 0, nonCompliant: 0, pendingDocs: 0 });
        setRequiredDocTypes(d.requiredDocTypes || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token]);

  const handleCreateVendor = async (e) => {
    e.preventDefault();
    if (!vForm.name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/vendors', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(vForm)
      });
      if (res.ok) {
        setShowAddVendor(false);
        setVForm({ name: '', tradeCategory: '', contactName: '', contactEmail: '', contactPhone: '', notes: '' });
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUploadDoc = async (e) => {
    e.preventDefault();
    if (!uploadVendor) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/vendors/${uploadVendor.id}/documents`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(docForm)
      });
      if (res.ok) {
        setUploadVendor(null);
        setDocForm({ docType: 'WCB Clearance Letter', policyNumber: '', coverageAmount: '', expiryDate: '', fileData: '' });
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleReviewDoc = async (docId, decision) => {
    const rejectionReason = decision === 'rejected' ? (window.prompt('Optional rejection reason:') || '') : null;
    await fetch(`/api/vendors/documents/${docId}/review`, {
      method: 'PATCH',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, rejectionReason })
    });
    await loadData();
  };

  const handleDeleteVendor = async (v) => {
    if (!window.confirm(`Remove subcontractor "${v.name}"?`)) return;
    await fetch(`/api/vendors/${v.id}`, { method: 'DELETE', headers });
    await loadData();
  };

  const copyPortalLink = (v) => {
    const url = `${window.location.origin}/vendor-portal/${v.portal_token}`;
    navigator.clipboard?.writeText(url);
    setCopiedId(v.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="flex-1 bg-white min-h-full flex flex-col">
      <div className="border-b border-slate-200 px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-amber-500" />
            <span>Vendor &amp; Subcontractor Compliance Portal</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Pre-qualify contractors with live A–F compliance grades, WCB/COI/COR document vault, and self-service vendor upload links.
          </p>
        </div>
        <button
          onClick={() => setShowAddVendor(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs cursor-pointer shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Subcontractor / Vendor</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 px-4 sm:px-6 py-3.5 bg-slate-50/70 border-b border-slate-200">
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-slate-500">Total Vendors</p>
          <p className="text-xl font-extrabold text-slate-900">{stats.total}</p>
        </div>
        <div className="bg-white border border-emerald-200 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-emerald-700">Pre-Qualified / Approved</p>
          <p className="text-xl font-extrabold text-emerald-800">{stats.compliant}</p>
        </div>
        <div className="bg-white border border-blue-200 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-blue-600">Pending Doc Reviews</p>
          <p className="text-xl font-extrabold text-blue-700">{stats.pendingDocs}</p>
        </div>
        <div className="bg-white border border-rose-200 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-rose-600">Non-Compliant / Incomplete</p>
          <p className="text-xl font-extrabold text-rose-700">{stats.nonCompliant}</p>
        </div>
      </div>

      {/* Vendor List */}
      <div className="flex-1 p-4 sm:p-6 space-y-4 bg-slate-50/40">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
            <span>Loading vendor compliance registry...</span>
          </div>
        ) : vendors.length === 0 ? (
          <div className="p-12 text-center bg-white border border-slate-200 rounded-lg text-xs text-slate-400">
            No subcontractors added yet. Add a vendor to generate their self-service compliance upload portal and A–F scorecard.
          </div>
        ) : (
          vendors.map((v) => {
            const sc = v.scorecard || { score: 0, grade: 'F', complianceStatus: 'non_compliant' };
            const portalUrl = `${window.location.origin}/vendor-portal/${v.portal_token}`;

            return (
              <div key={v.id} className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
                <div className="p-4 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center font-extrabold shadow-xs ${GRADE_STYLES[sc.grade] || GRADE_STYLES.F}`}>
                      <span className="text-lg leading-none">{sc.grade}</span>
                      <span className="text-[9px] opacity-90">{sc.score}%</span>
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{v.name}</h3>
                        {v.trade_category && (
                          <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold">
                            {v.trade_category}
                          </span>
                        )}
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          sc.complianceStatus === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : sc.complianceStatus === 'conditional'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                        }`}>
                          {sc.complianceStatus.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {v.contact_name ? `${v.contact_name} • ` : ''}
                        {v.contact_email || ''}
                        {v.contact_phone ? ` • ${v.contact_phone}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      onClick={() => copyPortalLink(v)}
                      className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      title="Copy self-service portal link to send to this subcontractor"
                    >
                      {copiedId === v.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedId === v.id ? 'Portal Link Copied' : 'Copy Vendor Portal Link'}</span>
                    </button>
                    <a
                      href={portalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open Portal</span>
                    </a>
                    <button
                      onClick={() => setUploadVendor(v)}
                      className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Doc</span>
                    </button>
                    {canViewAudits && (
                      <button onClick={() => handleDeleteVendor(v)} className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Required Compliance Documents Checklist */}
                <div className="p-4 divide-y divide-slate-100">
                  {requiredDocTypes.map((reqType) => {
                    const doc = (v.documents || []).find((d) => d.doc_type === reqType);
                    const today = new Date().toISOString().slice(0, 10);
                    const isExpired = doc?.expiry_date && String(doc.expiry_date).slice(0, 10) < today;
                    const isPending = doc?.approval_status === 'pending';

                    return (
                      <div key={reqType} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-semibold text-slate-800">{reqType}</span>
                          {doc ? (
                            <span className="ml-2 text-[11px] text-slate-500">
                              {doc.policy_number ? `#${doc.policy_number} • ` : ''}
                              {doc.coverage_amount ? `${doc.coverage_amount} • ` : ''}
                              {doc.expiry_date ? `Exp: ${String(doc.expiry_date).slice(0, 10)}` : 'On File'}
                            </span>
                          ) : (
                            <span className="ml-2 text-[11px] text-rose-500 font-medium">Missing</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {doc ? (
                            <>
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                isPending
                                  ? 'bg-blue-100 text-blue-800'
                                  : doc.approval_status === 'rejected'
                                    ? 'bg-rose-100 text-rose-800'
                                    : isExpired
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-emerald-100 text-emerald-800'
                              }`}>
                                {isPending ? 'Pending Review' : doc.approval_status === 'rejected' ? 'Rejected' : isExpired ? 'Expired' : 'Approved'}
                              </span>
                              {doc.file_data && (
                                <button onClick={() => setViewingFile(doc)} className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 rounded text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer">
                                  <Eye className="w-3 h-3" /> View
                                </button>
                              )}
                              {canViewAudits && isPending && (
                                <>
                                  <button onClick={() => handleReviewDoc(doc.id, 'approved')} className="px-2 py-0.5 bg-emerald-600 text-white rounded text-[11px] font-bold cursor-pointer">
                                    Approve
                                  </button>
                                  <button onClick={() => handleReviewDoc(doc.id, 'rejected')} className="px-2 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded text-[11px] font-bold cursor-pointer">
                                    Reject
                                  </button>
                                </>
                              )}
                            </>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-400 text-[10px] font-bold">Required</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Vendor Modal */}
      {showAddVendor && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Onboard Subcontractor / Vendor</h3>
              <button onClick={() => setShowAddVendor(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreateVendor} className="p-5 space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Company Name *</label>
                <input type="text" required value={vForm.name} onChange={(e) => setVForm({ ...vForm, name: e.target.value })} placeholder="e.g. Apex Hydrovac & Crane Ltd." className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Trade / Service Category</label>
                <input type="text" value={vForm.tradeCategory} onChange={(e) => setVForm({ ...vForm, tradeCategory: e.target.value })} placeholder="e.g. Hydrovac, Welding, Crane, Electrical" className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Primary Contact</label>
                  <input type="text" value={vForm.contactName} onChange={(e) => setVForm({ ...vForm, contactName: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Phone</label>
                  <input type="text" value={vForm.contactPhone} onChange={(e) => setVForm({ ...vForm, contactPhone: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Contact Email</label>
                <input type="email" value={vForm.contactEmail} onChange={(e) => setVForm({ ...vForm, contactEmail: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowAddVendor(false)} className="px-3 py-1.5 text-xs text-slate-600">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs cursor-pointer">
                  {saving ? 'Saving...' : 'Create Vendor & Portal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Vendor Doc Modal */}
      {uploadVendor && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Upload Compliance Doc — {uploadVendor.name}</h3>
              <button onClick={() => setUploadVendor(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleUploadDoc} className="p-5 space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Document Type *</label>
                <select value={docForm.docType} onChange={(e) => setDocForm({ ...docForm, docType: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white">
                  {requiredDocTypes.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Policy / Account #</label>
                  <input type="text" value={docForm.policyNumber} onChange={(e) => setDocForm({ ...docForm, policyNumber: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Coverage (e.g. $5M)</label>
                  <input type="text" value={docForm.coverageAmount} onChange={(e) => setDocForm({ ...docForm, coverageAmount: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Expiry Date</label>
                <input type="date" value={docForm.expiryDate} onChange={(e) => setDocForm({ ...docForm, expiryDate: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Upload PDF / Scan</label>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const r = new FileReader();
                    r.onloadend = () => setDocForm((p) => ({ ...p, fileData: r.result }));
                    r.readAsDataURL(f);
                  }}
                  className="w-full text-xs text-slate-600"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setUploadVendor(null)} className="px-3 py-1.5 text-xs text-slate-600">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs cursor-pointer">
                  Save Document
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* File Viewer */}
      {viewingFile && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setViewingFile(null)}>
          <div className="bg-white rounded-xl max-w-3xl w-full p-4 space-y-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{viewingFile.doc_type}</h3>
              <button onClick={() => setViewingFile(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            {String(viewingFile.file_data).startsWith('data:application/pdf') ? (
              <iframe src={viewingFile.file_data} title="Vendor Doc" className="w-full h-[75vh] border rounded" />
            ) : (
              <img src={viewingFile.file_data} alt="Vendor Doc" className="max-h-[75vh] mx-auto rounded border" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

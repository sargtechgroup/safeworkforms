import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { ShieldCheck, Upload, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';

export default function VendorPortal() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [docType, setDocType] = useState('WCB Clearance Letter');
  const [policyNumber, setPolicyNumber] = useState('');
  const [coverageAmount, setCoverageAmount] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [fileData, setFileData] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const loadPortal = async () => {
    try {
      const res = await fetch(`/api/vendors/portal/${token}`);
      if (!res.ok) throw new Error('Invalid or expired vendor compliance portal link.');
      setData(await res.json());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPortal();
  }, [token]);

  const handleUpload = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setSuccessMsg('');
    try {
      const res = await fetch(`/api/vendors/portal/${token}/documents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ docType, policyNumber, coverageAmount, expiryDate, fileData })
      });
      if (res.ok) {
        setSuccessMsg(`${docType} submitted for compliance review!`);
        setPolicyNumber('');
        setCoverageAmount('');
        setExpiryDate('');
        setFileData('');
        await loadPortal();
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-500 text-sm gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-amber-500" />
        <span>Loading vendor compliance portal...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-md text-center space-y-2">
          <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
          <h1 className="text-base font-bold text-slate-900">Portal Unavailable</h1>
          <p className="text-xs text-slate-500">{error}</p>
        </div>
      </div>
    );
  }

  const { vendor, requiredDocTypes, scorecard, documents } = data;

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="bg-slate-900 text-white rounded-xl p-5 flex items-center justify-between gap-4 shadow-sm">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              {vendor.client_company_name || 'SafetyDocs'} — Subcontractor Compliance Portal
            </p>
            <h1 className="text-xl font-extrabold mt-0.5">{vendor.name}</h1>
            <p className="text-xs text-slate-300 mt-0.5">Upload your WCB, Insurance (COI), COR/SECOR &amp; Safety Program for pre-qualification.</p>
          </div>
          <div className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-center shrink-0">
            <p className="text-[10px] font-bold uppercase">Grade</p>
            <p className="text-2xl font-extrabold leading-none">{scorecard.grade}</p>
            <p className="text-[10px] font-bold">{scorecard.score}%</p>
          </div>
        </div>

        {successMsg && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Upload Form */}
        <form onSubmit={handleUpload} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5 shadow-xs">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Upload className="w-4 h-4 text-amber-500" />
            <span>Submit Compliance Document</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Requirement *</label>
              <select value={docType} onChange={(e) => setDocType(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white">
                {requiredDocTypes.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Expiry Date</label>
              <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Policy / WCB Account #</label>
              <input type="text" value={policyNumber} onChange={(e) => setPolicyNumber(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Liability Coverage</label>
              <input type="text" value={coverageAmount} onChange={(e) => setCoverageAmount(e.target.value)} placeholder="e.g. $5,000,000 CGL" className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Attach PDF or Scan *</label>
            <input
              type="file"
              required
              accept=".pdf,image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const r = new FileReader();
                r.onloadend = () => setFileData(r.result);
                r.readAsDataURL(f);
              }}
              className="w-full text-xs text-slate-600"
            />
          </div>
          <button type="submit" disabled={submitting} className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-xs cursor-pointer">
            {submitting ? 'Uploading...' : 'Submit for Compliance Review'}
          </button>
        </form>

        {/* Requirements Status */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-2">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Pre-Qualification Checklist</span>
          </h2>
          <div className="divide-y divide-slate-100">
            {requiredDocTypes.map((reqType) => {
              const doc = documents.find((d) => d.doc_type === reqType);
              return (
                <div key={reqType} className="py-2.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">{reqType}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    !doc
                      ? 'bg-rose-50 text-rose-700'
                      : doc.approval_status === 'approved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : doc.approval_status === 'pending'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-rose-100 text-rose-800'
                  }`}>
                    {!doc ? 'Missing' : doc.approval_status}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

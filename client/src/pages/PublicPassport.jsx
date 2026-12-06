import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { ShieldCheck, Award, AlertTriangle, CheckCircle2, Eye, X, Loader2 } from 'lucide-react';

const STATUS_BADGE = {
  expired: { label: 'Expired', cls: 'bg-rose-100 text-rose-800 border-rose-300' },
  expiring_30: { label: 'Expiring ≤ 30d', cls: 'bg-orange-100 text-orange-800 border-orange-300' },
  expiring_60: { label: 'Valid (≤ 60d)', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  expiring_90: { label: 'Valid (≤ 90d)', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  valid: { label: 'Valid', cls: 'bg-emerald-100 text-emerald-800 border-emerald-300' }
};

export default function PublicPassport() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [viewingScan, setViewingScan] = useState(null);

  useEffect(() => {
    fetch(`/api/certifications/public/${token}`)
      .then(async (res) => {
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || 'Unable to verify worker passport.');
        }
        return res.json();
      })
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-500 text-sm gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-amber-500" />
        <span>Verifying worker safety certifications...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-md w-full text-center space-y-2 shadow-sm">
          <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
          <h1 className="text-base font-bold text-slate-900">Passport Not Found</h1>
          <p className="text-xs text-slate-500">{error || 'This QR code is invalid or has been replaced.'}</p>
        </div>
      </div>
    );
  }

  const { worker, summary, certifications, verifiedAt } = data;
  const allValid = summary.expired === 0 && summary.total > 0;

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-3 sm:px-6">
      <div className="max-w-xl mx-auto space-y-4">
        {/* Verified Banner */}
        <div className={`rounded-xl p-4 text-white flex items-center justify-between shadow-sm ${allValid ? 'bg-emerald-600' : summary.expired > 0 ? 'bg-amber-600' : 'bg-slate-800'}`}>
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 shrink-0" />
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider">Verified Worker Safety Passport</p>
              <p className="text-[11px] opacity-90">{worker.companyName}</p>
            </div>
          </div>
          <span className="text-[10px] font-bold bg-white/20 px-2 py-1 rounded">
            Live • {new Date(verifiedAt).toLocaleDateString()}
          </span>
        </div>

        {/* Worker Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-3.5">
            {worker.profilePhoto ? (
              <img
                src={worker.profilePhoto}
                alt={`${worker.firstName} ${worker.lastName}`}
                className="w-16 h-16 rounded-xl object-cover border-2 border-amber-400 shadow-xs shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-extrabold text-lg shrink-0">
                {(worker.firstName?.[0] || '') + (worker.lastName?.[0] || '') || 'W'}
              </div>
            )}
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">
                {worker.firstName} {worker.lastName}
              </h1>
              <p className="text-xs text-slate-500 capitalize">
                {worker.role} • {worker.companyName}
              </p>
              {worker.divisions && worker.divisions.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {worker.divisions.map((d) => (
                    <span key={d} className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
                      {d}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
            <div className="p-2 rounded-lg bg-slate-50">
              <p className="text-[10px] font-bold uppercase text-slate-500">Total</p>
              <p className="text-base font-extrabold text-slate-900">{summary.total}</p>
            </div>
            <div className="p-2 rounded-lg bg-emerald-50">
              <p className="text-[10px] font-bold uppercase text-emerald-700">Valid</p>
              <p className="text-base font-extrabold text-emerald-800">{summary.valid}</p>
            </div>
            <div className="p-2 rounded-lg bg-rose-50">
              <p className="text-[10px] font-bold uppercase text-rose-700">Expired</p>
              <p className="text-base font-extrabold text-rose-800">{summary.expired}</p>
            </div>
          </div>
        </div>

        {/* Certifications */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-500" />
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700">
              Active &amp; Historical Certifications
            </h2>
          </div>

          {certifications.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No certifications currently listed on this worker&apos;s passport.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {certifications.map((c) => {
                const badge = STATUS_BADGE[c.status] || STATUS_BADGE.valid;
                return (
                  <div key={c.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold text-slate-900">{c.cert_type}</span>
                        <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {c.cert_number ? `#${c.cert_number} • ` : ''}
                        {c.issuer ? `${c.issuer} • ` : ''}
                        Expires: {c.expiry_date ? String(c.expiry_date).slice(0, 10) : 'No Expiry'}
                      </p>
                    </div>
                    {c.scan_data && (
                      <button
                        type="button"
                        onClick={() => setViewingScan(c)}
                        className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded text-xs inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Scan Viewer Modal */}
      {viewingScan && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3" onClick={() => setViewingScan(null)}>
          <div className="bg-white rounded-xl max-w-2xl w-full p-4 space-y-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{viewingScan.cert_type}</h3>
              <button onClick={() => setViewingScan(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {String(viewingScan.scan_data).startsWith('data:application/pdf') ? (
              <iframe src={viewingScan.scan_data} title="Ticket Scan" className="w-full h-[70vh] border rounded" />
            ) : (
              <img src={viewingScan.scan_data} alt="Ticket scan" className="max-h-[75vh] mx-auto rounded border" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import {
  FlaskConical,
  Plus,
  Search,
  QrCode,
  Printer,
  Eye,
  AlertTriangle,
  Trash2,
  X,
  Loader2
} from 'lucide-react';

const GHS_HAZARDS = [
  'Flammable',
  'Corrosive',
  'Toxic / Acute Toxicity',
  'Compressed Gas',
  'Health Hazard',
  'Irritant / Exclamation',
  'Oxidizer',
  'Environmental Hazard'
];

export default function SdsBinder({ activeDivision, publicMode = false }) {
  const { companyId: paramCompanyId } = useParams();
  const { token, user, canViewAudits } = useAuth();

  const [sheets, setSheets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [viewingPdf, setViewingPdf] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    productName: '',
    manufacturer: '',
    casNumber: '',
    ghsHazards: [],
    firstAidNotes: '',
    spillResponse: '',
    revisionDate: new Date().toISOString().slice(0, 10),
    pdfData: ''
  });

  const headers = token ? { Authorization: `Bearer ${token}` } : {};

  const loadData = async () => {
    try {
      const url = publicMode
        ? `/api/sds/public/${paramCompanyId || 1}`
        : `/api/sds${activeDivision?.id ? `?divisionId=${activeDivision.id}` : ''}`;
      const res = await fetch(url, { headers });
      if (res.ok) setSheets(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token, activeDivision?.id, publicMode, paramCompanyId]);

  const toggleHazard = (h) => {
    setForm((prev) => ({
      ...prev,
      ghsHazards: prev.ghsHazards.includes(h)
        ? prev.ghsHazards.filter((x) => x !== h)
        : [...prev.ghsHazards, h]
    }));
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.productName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/sds', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, divisionId: activeDivision?.id || null })
      });
      if (res.ok) {
        setShowAdd(false);
        setForm({
          productName: '',
          manufacturer: '',
          casNumber: '',
          ghsHazards: [],
          firstAidNotes: '',
          spillResponse: '',
          revisionDate: new Date().toISOString().slice(0, 10),
          pdfData: ''
        });
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this SDS sheet?')) return;
    await fetch(`/api/sds/${id}`, { method: 'DELETE', headers });
    await loadData();
  };

  const filtered = sheets.filter((s) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (s.product_name || '').toLowerCase().includes(q) ||
      (s.manufacturer || '').toLowerCase().includes(q) ||
      (s.cas_number || '').toLowerCase().includes(q)
    );
  });

  const publicBinderUrl = `${window.location.origin}/sds-binder/${user?.companyId || paramCompanyId || 1}`;

  return (
    <div className="flex-1 bg-white min-h-full flex flex-col">
      <div className="border-b border-slate-200 px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-amber-500" />
            <span>WHMIS / SDS Chemical Binder</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Instant chemical first-aid, spill procedures, GHS hazard badges &amp; 3-year WHMIS 2015 / OSHA HazCom review tracking.
          </p>
        </div>

        {!publicMode && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowQr(true)}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-md text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Job-Site QR Poster</span>
            </button>
            <button
              onClick={() => setShowAdd(true)}
              className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add SDS Sheet</span>
            </button>
          </div>
        )}
      </div>

      <div className="px-4 sm:px-6 py-3 border-b border-slate-100 bg-slate-50/50">
        <div className="relative max-w-md">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search chemical product, manufacturer, or CAS #..."
            className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-md text-xs"
          />
        </div>
      </div>

      <div className="flex-1 p-4 sm:p-6 space-y-3 bg-slate-50/40">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
            <span>Loading SDS binder...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center bg-white border border-slate-200 rounded-lg text-xs text-slate-400">
            No Safety Data Sheets added yet.
          </div>
        ) : (
          filtered.map((s) => (
            <div key={s.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{s.product_name}</h3>
                    {s.review_due && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                        <AlertTriangle className="w-3 h-3" /> 3-Year Review Due
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {s.manufacturer || 'Unknown Manufacturer'}
                    {s.cas_number ? ` • CAS: ${s.cas_number}` : ''}
                    {s.revision_date ? ` • Revised: ${String(s.revision_date).slice(0, 10)}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {s.pdf_data && (
                    <button
                      onClick={() => setViewingPdf(s)}
                      className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Open SDS PDF</span>
                    </button>
                  )}
                  {!publicMode && canViewAudits && (
                    <button onClick={() => handleDelete(s.id)} className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {s.ghs_hazards && s.ghs_hazards.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {s.ghs_hazards.map((h) => (
                    <span key={h} className="px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-800 text-[10px] font-bold">
                      ◆ {h}
                    </span>
                  ))}
                </div>
              )}

              {(s.first_aid_notes || s.spill_response) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
                  {s.first_aid_notes && (
                    <div className="p-2.5 bg-emerald-50/60 border border-emerald-200 rounded">
                      <p className="text-[10px] font-bold uppercase text-emerald-800">First Aid</p>
                      <p className="text-slate-700 mt-0.5">{s.first_aid_notes}</p>
                    </div>
                  )}
                  {s.spill_response && (
                    <div className="p-2.5 bg-amber-50/60 border border-amber-200 rounded">
                      <p className="text-[10px] font-bold uppercase text-amber-800">Spill / Containment</p>
                      <p className="text-slate-700 mt-0.5">{s.spill_response}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add SDS Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Add Chemical Safety Data Sheet (SDS)</h3>
              <button onClick={() => setShowAdd(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleAdd} className="p-5 overflow-y-auto space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Product / Chemical Name *</label>
                <input type="text" required value={form.productName} onChange={(e) => setForm({ ...form, productName: e.target.value })} placeholder="e.g. Methanol, Diesel Fuel, H2S Scavenger" className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Manufacturer</label>
                  <input type="text" value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Revision Date</label>
                  <input type="date" value={form.revisionDate} onChange={(e) => setForm({ ...form, revisionDate: e.target.value })} className="w-full px-2.5 py-2 border border-slate-200 rounded text-xs" />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">GHS Hazard Classes</label>
                <div className="flex flex-wrap gap-1.5">
                  {GHS_HAZARDS.map((h) => {
                    const active = form.ghsHazards.includes(h);
                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() => toggleHazard(h)}
                        className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer ${active ? 'bg-rose-600 border-rose-600 text-white' : 'bg-white border-slate-200 text-slate-600'}`}
                      >
                        {h}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">First Aid Measures</label>
                <textarea rows={2} value={form.firstAidNotes} onChange={(e) => setForm({ ...form, firstAidNotes: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Spill / Accidental Release Response</label>
                <textarea rows={2} value={form.spillResponse} onChange={(e) => setForm({ ...form, spillResponse: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Upload SDS PDF</label>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const r = new FileReader();
                    r.onloadend = () => setForm((prev) => ({ ...prev, pdfData: r.result }));
                    r.readAsDataURL(f);
                  }}
                  className="w-full text-xs text-slate-600"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 text-xs text-slate-600">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs cursor-pointer">
                  {saving ? 'Saving...' : 'Save SDS Sheet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Job-Site QR Poster Modal */}
      {showQr && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setShowQr(false)}>
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-6 text-center space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">WHMIS / SDS Binder QR Poster</h3>
              <button onClick={() => setShowQr(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 border-2 border-slate-900 rounded-xl bg-white inline-block">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(publicBinderUrl)}`}
                alt="SDS Binder QR"
                className="w-44 h-44 mx-auto"
              />
              <p className="mt-2 font-extrabold text-sm text-slate-900">DIGITAL SDS / WHMIS BINDER</p>
              <p className="text-[11px] text-slate-600">Scan for instant chemical safety sheets &amp; first-aid</p>
            </div>
            <button onClick={() => window.print()} className="w-full py-2 bg-slate-900 text-white font-bold rounded-lg text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer">
              <Printer className="w-3.5 h-3.5" /> Print Job-Site Poster
            </button>
          </div>
        </div>
      )}

      {/* SDS PDF Viewer */}
      {viewingPdf && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setViewingPdf(null)}>
          <div className="bg-white rounded-xl max-w-3xl w-full p-4 space-y-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{viewingPdf.product_name} — SDS</h3>
              <button onClick={() => setViewingPdf(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            {String(viewingPdf.pdf_data).startsWith('data:application/pdf') ? (
              <iframe src={viewingPdf.pdf_data} title="SDS PDF" className="w-full h-[75vh] border rounded" />
            ) : (
              <img src={viewingPdf.pdf_data} alt="SDS" className="max-h-[75vh] mx-auto rounded border" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/useAuth';
import {
  AlertOctagon,
  Plus,
  CheckCircle2,
  FileWarning,
  X,
  Loader2,
  User,
  Calendar,
  MapPin,
  Map as MapIcon,
  Save
} from 'lucide-react';
import IncidentMapDiagram from '../components/IncidentMapDiagram';

const INCIDENT_TYPES = ['Near Miss', 'Injury', 'Property Damage', 'Environmental Spill', 'Vehicle Incident'];
const BODY_PARTS = [
  { id: 'Head / Neck', cx: 60, cy: 22, r: 13 },
  { id: 'Chest / Torso', cx: 60, cy: 64, r: 18 },
  { id: 'Back / Spine', cx: 60, cy: 96, r: 14 },
  { id: 'Left Arm / Hand', cx: 26, cy: 74, r: 12 },
  { id: 'Right Arm / Hand', cx: 94, cy: 74, r: 12 },
  { id: 'Left Leg / Foot', cx: 45, cy: 148, r: 14 },
  { id: 'Right Leg / Foot', cx: 75, cy: 148, r: 14 }
];

export default function Incidents({ activeDivision }) {
  const { token, canViewAudits } = useAuth();
  const [incidents, setIncidents] = useState([]);
  const [stats, setStats] = useState({ total: 0, injuries: 0, nearMisses: 0, wcbRecordable: 0, lostTime: 0, open: 0 });
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('all');

  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showMapInCreate, setShowMapInCreate] = useState(false);
  const [mapModalIncident, setMapModalIncident] = useState(null);
  const [editMapDiagram, setEditMapDiagram] = useState(null);
  const [editGps, setEditGps] = useState({ gpsLat: null, gpsLng: null });
  const [savingMap, setSavingMap] = useState(false);

  const [form, setForm] = useState({
    incidentType: 'Near Miss',
    severity: 'medium',
    title: '',
    description: '',
    incidentDate: new Date().toISOString().slice(0, 16),
    location: '',
    jobId: '',
    wcbRecordable: false,
    lostTimeInjury: false,
    medicalAid: false,
    bodyParts: [],
    witnessesText: '',
    fiveWhys: ['', '', '', '', ''],
    rootCause: '',
    gpsLat: null,
    gpsLng: null,
    mapDiagram: null,
    createCapa: true
  });

  const headers = { Authorization: `Bearer ${token}` };

  const loadData = async () => {
    try {
      const qs = new URLSearchParams();
      if (activeDivision?.id) qs.append('divisionId', activeDivision.id);
      if (typeFilter !== 'all') qs.append('type', typeFilter);

      const [iRes, jRes] = await Promise.all([
        fetch(`/api/incidents${qs.toString() ? `?${qs.toString()}` : ''}`, { headers }),
        fetch('/api/jobs', { headers })
      ]);
      if (iRes.ok) {
        const d = await iRes.json();
        setIncidents(d.incidents || []);
        setStats(d.stats || { total: 0, injuries: 0, nearMisses: 0, wcbRecordable: 0, lostTime: 0, open: 0 });
      }
      if (jRes.ok) setJobs(await jRes.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token, activeDivision?.id, typeFilter]);

  const toggleBodyPart = (part) => {
    setForm((prev) => ({
      ...prev,
      bodyParts: prev.bodyParts.includes(part)
        ? prev.bodyParts.filter((p) => p !== part)
        : [...prev.bodyParts, part]
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const witnesses = form.witnessesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch('/api/incidents', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          divisionId: activeDivision?.id || null,
          jobId: form.jobId ? Number(form.jobId) : null,
          witnesses
        })
      });
      if (res.ok) {
        setShowModal(false);
        setShowMapInCreate(false);
        setForm({
          incidentType: 'Near Miss',
          severity: 'medium',
          title: '',
          description: '',
          incidentDate: new Date().toISOString().slice(0, 16),
          location: '',
          jobId: '',
          wcbRecordable: false,
          lostTimeInjury: false,
          medicalAid: false,
          bodyParts: [],
          witnessesText: '',
          fiveWhys: ['', '', '', '', ''],
          rootCause: '',
          gpsLat: null,
          gpsLng: null,
          mapDiagram: null,
          createCapa: true
        });
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCloseIncident = async (id) => {
    await fetch(`/api/incidents/${id}`, {
      method: 'PATCH',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'closed' })
    });
    await loadData();
  };

  return (
    <div className="flex-1 bg-white min-h-full flex flex-col">
      <div className="border-b border-slate-200 px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <FileWarning className="w-5 h-5 text-rose-600" />
            <span>Incidents, Near-Miss &amp; 5-Whys Root Cause</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Report injuries, near misses, property damage, and spills with interactive body-part diagrams, WCB/OHS flags, and 5-Whys RCA feeding into CAPA.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-md text-xs cursor-pointer shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Report Incident / Near Miss</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 px-4 sm:px-6 py-3.5 bg-slate-50/70 border-b border-slate-200">
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-slate-500">Total Reports</p>
          <p className="text-xl font-extrabold text-slate-900">{stats.total}</p>
        </div>
        <div className="bg-white border border-amber-200 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-amber-700">Near Misses</p>
          <p className="text-xl font-extrabold text-amber-800">{stats.nearMisses}</p>
        </div>
        <div className="bg-white border border-rose-200 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-rose-600">WCB / OHS Recordable</p>
          <p className="text-xl font-extrabold text-rose-700">{stats.wcbRecordable}</p>
        </div>
        <div className="bg-white border border-rose-200 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-rose-600">Lost Time (LTI)</p>
          <p className="text-xl font-extrabold text-rose-700">{stats.lostTime}</p>
        </div>
        <div className="bg-white border border-blue-200 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-blue-600">Open Investigations</p>
          <p className="text-xl font-extrabold text-blue-700">{stats.open}</p>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="px-4 sm:px-6 py-3 border-b border-slate-100 flex flex-wrap gap-1.5">
        <button
          onClick={() => setTypeFilter('all')}
          className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${typeFilter === 'all' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'}`}
        >
          All
        </button>
        {INCIDENT_TYPES.map((t) => (
          <button
            key={t}
            onClick={() => setTypeFilter(t)}
            className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${typeFilter === t ? 'bg-rose-600 text-white' : 'bg-white border border-slate-200 text-slate-600'}`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Incident List */}
      <div className="flex-1 p-4 sm:p-6 space-y-3 bg-slate-50/40">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-rose-500" />
            <span>Loading incident reports...</span>
          </div>
        ) : incidents.length === 0 ? (
          <div className="p-12 text-center bg-white border border-slate-200 rounded-lg text-xs text-slate-400">
            No incident or near-miss reports logged yet.
          </div>
        ) : (
          incidents.map((inc) => {
            let bodyParts = [];
            let fiveWhys = [];
            let mapDiagram = null;
            try { bodyParts = JSON.parse(inc.body_parts_json || '[]'); } catch {}
            try { fiveWhys = JSON.parse(inc.five_whys_json || '[]').filter(Boolean); } catch {}
            try { mapDiagram = inc.map_diagram_json ? JSON.parse(inc.map_diagram_json) : null; } catch {}
            const shapeCount = Array.isArray(mapDiagram?.shapes) ? mapDiagram.shapes.length : 0;

            return (
              <div key={inc.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold uppercase">
                        {inc.incident_type}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                        {inc.severity}
                      </span>
                      {inc.wcb_recordable === 1 && (
                        <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">WCB RECORDABLE</span>
                      )}
                      {inc.lost_time_injury === 1 && (
                        <span className="px-2 py-0.5 rounded bg-amber-600 text-white text-[10px] font-bold">LTI</span>
                      )}
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${inc.status === 'closed' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}`}>
                        {inc.status}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{inc.title}</h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMapModalIncident(inc);
                        setEditMapDiagram(mapDiagram);
                        setEditGps({ gpsLat: inc.gps_lat || null, gpsLng: inc.gps_lng || null });
                      }}
                      className={`px-2.5 py-1 rounded text-xs font-bold inline-flex items-center gap-1 cursor-pointer border ${
                        shapeCount > 0 || inc.gps_lat
                          ? 'bg-blue-50 border-blue-300 text-blue-800 hover:bg-blue-100'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <MapIcon className="w-3.5 h-3.5" />
                      <span>
                        {shapeCount > 0
                          ? `Map Diagram (${shapeCount})`
                          : inc.gps_lat
                            ? 'View / Draw Map'
                            : 'Add Map Diagram'}
                      </span>
                    </button>
                    {canViewAudits && inc.status !== 'closed' && (
                      <button
                        onClick={() => handleCloseIncident(inc.id)}
                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Close Investigation</span>
                      </button>
                    )}
                  </div>
                </div>

                {inc.description && <p className="text-xs text-slate-600">{inc.description}</p>}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1"><Calendar className="w-3 h-3" /> {new Date(inc.incident_date).toLocaleString()}</span>
                  <span className="inline-flex items-center gap-1"><User className="w-3 h-3" /> {inc.reported_by_name}</span>
                  {inc.location && <span className="inline-flex items-center gap-1"><MapPin className="w-3 h-3" /> {inc.location}</span>}
                  {inc.gps_lat && inc.gps_lng && (
                    <span className="font-mono text-blue-700 font-semibold">
                      GPS: {Number(inc.gps_lat).toFixed(5)}, {Number(inc.gps_lng).toFixed(5)}
                    </span>
                  )}
                  {bodyParts.length > 0 && <span className="text-rose-700 font-semibold">Affected: {bodyParts.join(', ')}</span>}
                </div>

                {(inc.root_cause || fiveWhys.length > 0) && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
                    {inc.root_cause && (
                      <p><span className="font-bold text-slate-700">Root Cause:</span> {inc.root_cause}</p>
                    )}
                    {fiveWhys.length > 0 && (
                      <ol className="list-decimal list-inside text-[11px] text-slate-600 space-y-0.5">
                        {fiveWhys.map((w, idx) => <li key={idx}>Why #{idx + 1}: {w}</li>)}
                      </ol>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Report Incident & 5-Whys Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Report Incident / Near Miss &amp; 5-Whys Investigation</h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Type</label>
                  <select
                    value={form.incidentType}
                    onChange={(e) => {
                      const nextType = e.target.value;
                      setForm({ ...form, incidentType: nextType });
                      if (nextType === 'Vehicle Incident') setShowMapInCreate(true);
                    }}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white"
                  >
                    {INCIDENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Severity</label>
                  <select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white">
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Date &amp; Time</label>
                  <input type="datetime-local" value={form.incidentDate} onChange={(e) => setForm({ ...form, incidentDate: e.target.value })} className="w-full px-2.5 py-2 border border-slate-200 rounded text-xs" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Incident Summary *</label>
                <input type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Dropped wrench near scaffold ladder" className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Location / Area</label>
                  <input type="text" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="e.g. Lease Pad 4B" className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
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
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">What Happened</label>
                <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
              </div>

              {/* Interactive Leaflet Scene / Vehicle Map Diagram */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase text-slate-700 inline-flex items-center gap-1.5">
                    <MapIcon className="w-3.5 h-3.5 text-blue-600" />
                    Incident Scene &amp; Vehicle Map Diagram (Street / Satellite + GPS + Drawing)
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowMapInCreate((v) => !v)}
                    className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    {showMapInCreate ? 'Hide Map Diagram' : 'Open Map Diagram Tool'}
                  </button>
                </div>
                {showMapInCreate && (
                  <IncidentMapDiagram
                    value={form.mapDiagram}
                    gpsLat={form.gpsLat}
                    gpsLng={form.gpsLng}
                    onChange={(diagram) => setForm((prev) => ({ ...prev, mapDiagram: diagram }))}
                    onGpsChange={({ gpsLat, gpsLng, address }) =>
                      setForm((prev) => ({
                        ...prev,
                        gpsLat,
                        gpsLng,
                        location: prev.location || address || `${gpsLat}, ${gpsLng}`
                      }))
                    }
                    heightClass="h-80"
                  />
                )}
              </div>

              {/* Recordability Flags + Interactive Body-Part Injury Diagram */}
              {form.incidentType === 'Injury' && (
                <div className="p-3 bg-rose-50/60 border border-rose-200 rounded-lg grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase text-rose-800">WCB / OHS Classification</p>
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                      <input type="checkbox" checked={form.wcbRecordable} onChange={(e) => setForm({ ...form, wcbRecordable: e.target.checked })} />
                      <span>WCB / OSHA Recordable</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                      <input type="checkbox" checked={form.lostTimeInjury} onChange={(e) => setForm({ ...form, lostTimeInjury: e.target.checked })} />
                      <span>Lost Time Injury (LTI)</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                      <input type="checkbox" checked={form.medicalAid} onChange={(e) => setForm({ ...form, medicalAid: e.target.checked })} />
                      <span>Medical Aid Required</span>
                    </label>
                    <p className="text-[11px] text-rose-700 pt-1">
                      Selected body parts: {form.bodyParts.length ? form.bodyParts.join(', ') : 'Tap diagram →'}
                    </p>
                  </div>

                  <div className="flex flex-col items-center">
                    <svg viewBox="0 0 120 185" className="w-28 h-40">
                      <circle cx="60" cy="22" r="13" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />
                      <rect x="40" y="38" width="40" height="72" rx="10" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />
                      <rect x="18" y="42" width="18" height="62" rx="8" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />
                      <rect x="84" y="42" width="18" height="62" rx="8" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />
                      <rect x="38" y="112" width="18" height="64" rx="8" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />
                      <rect x="64" y="112" width="18" height="64" rx="8" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />
                      {BODY_PARTS.map((bp) => {
                        const active = form.bodyParts.includes(bp.id);
                        return (
                          <circle
                            key={bp.id}
                            cx={bp.cx}
                            cy={bp.cy}
                            r={bp.r}
                            onClick={() => toggleBodyPart(bp.id)}
                            fill={active ? 'rgba(225, 29, 72, 0.55)' : 'transparent'}
                            stroke={active ? '#be123c' : 'transparent'}
                            strokeWidth="2"
                            className="cursor-pointer hover:fill-rose-300/50"
                          >
                            <title>{bp.id}</title>
                          </circle>
                        );
                      })}
                    </svg>
                    <span className="text-[10px] text-slate-500">Click affected body area(s)</span>
                  </div>
                </div>
              )}

              {/* 5-Whys Root Cause Analysis */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                <p className="text-[11px] font-bold uppercase text-slate-700">5-Whys Root Cause Analysis</p>
                {form.fiveWhys.map((val, idx) => (
                  <input
                    key={idx}
                    type="text"
                    value={val}
                    onChange={(e) => {
                      const next = [...form.fiveWhys];
                      next[idx] = e.target.value;
                      setForm({ ...form, fiveWhys: next });
                    }}
                    placeholder={`Why #${idx + 1}...`}
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded text-xs"
                  />
                ))}
                <input
                  type="text"
                  value={form.rootCause}
                  onChange={(e) => setForm({ ...form, rootCause: e.target.value })}
                  placeholder="Final Identified Root Cause..."
                  className="w-full px-3 py-1.5 bg-white border border-amber-300 rounded text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Witnesses (one per line)</label>
                <textarea rows={2} value={form.witnessesText} onChange={(e) => setForm({ ...form, witnessesText: e.target.value })} placeholder="John Doe - Operator&#10;Jane Smith - Spotter" className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" checked={form.createCapa} onChange={(e) => setForm({ ...form, createCapa: e.target.checked })} />
                <span>Automatically open a Corrective Action (CAPA) for this incident</span>
              </label>

              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-3 py-1.5 text-xs text-slate-600">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded text-xs cursor-pointer">
                  {saving ? 'Submitting...' : 'Submit Incident Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Existing Incident Map Diagram Viewer / Editor Modal */}
      {mapModalIncident && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Incident Scene Map Diagram &mdash; {mapModalIncident.title}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Use Street or Satellite view, capture GPS location, and draw vehicle paths, impact zones, circles, and labelled pins.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMapModalIncident(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto">
              <IncidentMapDiagram
                key={mapModalIncident.id}
                value={editMapDiagram}
                gpsLat={editGps.gpsLat}
                gpsLng={editGps.gpsLng}
                onChange={(diagram) => setEditMapDiagram(diagram)}
                onGpsChange={({ gpsLat, gpsLng }) => setEditGps({ gpsLat, gpsLng })}
                heightClass="h-[440px]"
              />
            </div>
            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500">
                All lines, polygons, circles, pins, and GPS coordinates are saved directly to Incident #{mapModalIncident.id}.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMapModalIncident(null)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-white cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={savingMap}
                  onClick={async () => {
                    setSavingMap(true);
                    try {
                      const res = await fetch(`/api/incidents/${mapModalIncident.id}`, {
                        method: 'PATCH',
                        headers: { ...headers, 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          gpsLat: editGps.gpsLat,
                          gpsLng: editGps.gpsLng,
                          mapDiagram: editMapDiagram
                        })
                      });
                      if (res.ok) {
                        setMapModalIncident(null);
                        await loadData();
                      }
                    } finally {
                      setSavingMap(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingMap ? 'Saving...' : 'Save Map Diagram to Incident File'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

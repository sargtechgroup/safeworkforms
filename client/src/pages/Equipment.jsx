import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import {
  Wrench,
  QrCode,
  Plus,
  AlertOctagon,
  CheckCircle2,
  ClipboardCheck,
  Printer,
  X,
  Loader2,
  Unlock,
  Trash2,
  ExternalLink,
  ListChecks,
  Sparkles
} from 'lucide-react';

const CATEGORIES = [
  'Fleet Vehicle',
  'Heavy Equipment',
  'Crane / Lift',
  'Harness / Fall Protection',
  'Gas Monitor',
  'Rigging / Slings',
  'Other'
];

const DEFAULT_CHECKLISTS = {
  'Fleet Vehicle': [
    { id: 'fv1', label: 'Odometer / Km Reading', type: 'text', critical: false },
    { id: 'fv2', label: 'Brakes & Brake Lights', type: 'passfail', critical: true },
    { id: 'fv3', label: 'Tires, Tread & Lug Nuts', type: 'passfail', critical: true },
    { id: 'fv4', label: 'Steering, Horn & Backup Alarm', type: 'passfail', critical: true },
    { id: 'fv5', label: 'Fluid Levels (Oil, Coolant, Washer) & No Leaks', type: 'passfail', critical: false },
    { id: 'fv6', label: 'Headlights, Turn Signals & Beacon', type: 'passfail', critical: false },
    { id: 'fv7', label: 'Windshield, Mirrors & Wipers', type: 'passfail', critical: false },
    { id: 'fv8', label: 'Fire Extinguisher, First Aid Kit & Triangles', type: 'passfail', critical: false }
  ],
  'Heavy Equipment': [
    { id: 'he1', label: 'Engine Hour Meter Reading', type: 'text', critical: false },
    { id: 'he2', label: 'Hydraulic Hoses, Cylinders & Leaks', type: 'passfail', critical: true },
    { id: 'he3', label: 'Brakes, Steering & Controls', type: 'passfail', critical: true },
    { id: 'he4', label: 'Backup Alarm, Horn & Strobe Beacon', type: 'passfail', critical: true },
    { id: 'he5', label: 'ROPS Structure & Seatbelt', type: 'passfail', critical: true },
    { id: 'he6', label: 'Tracks / Tires & Undercarriage', type: 'passfail', critical: false },
    { id: 'he7', label: 'Fire Extinguisher Charged & Tagged', type: 'passfail', critical: false }
  ],
  'Crane / Lift': [
    { id: 'cl1', label: 'Wire Rope, Chains, Hooks & Safety Latch', type: 'passfail', critical: true },
    { id: 'cl2', label: 'Load Chart Visible & Legible', type: 'passfail', critical: true },
    { id: 'cl3', label: 'Outriggers, Pads & Level Indicator', type: 'passfail', critical: true },
    { id: 'cl4', label: 'Limit Switches & Anti-Two-Block Device', type: 'passfail', critical: true },
    { id: 'cl5', label: 'Hydraulic System & Controls', type: 'passfail', critical: true },
    { id: 'cl6', label: 'Annual Certification Current', type: 'passfail', critical: true }
  ],
  'Harness / Fall Protection': [
    { id: 'hp1', label: 'Webbing Free of Cuts, Fraying, Burns or Chemical Damage', type: 'passfail', critical: true },
    { id: 'hp2', label: 'D-Rings, Buckles & Grommets Undamaged', type: 'passfail', critical: true },
    { id: 'hp3', label: 'Stitching Intact & Tight', type: 'passfail', critical: true },
    { id: 'hp4', label: 'Impact / Fall Indicator Untriggered', type: 'passfail', critical: true },
    { id: 'hp5', label: 'Lanyard / SRL Locking Action Verified', type: 'passfail', critical: true }
  ],
  'Gas Monitor': [
    { id: 'gm1', label: 'Bump Test Passed Today', type: 'passfail', critical: true },
    { id: 'gm2', label: 'Calibration Date Current', type: 'passfail', critical: true },
    { id: 'gm3', label: 'Battery Charged (> 80%)', type: 'passfail', critical: true },
    { id: 'gm4', label: 'Sensors Clean & Unobstructed', type: 'passfail', critical: true },
    { id: 'gm5', label: 'Audible, Visual & Vibrate Alarms Functional', type: 'passfail', critical: true }
  ],
  'Rigging / Slings': [
    { id: 'rs1', label: 'Capacity / WLL Tag Attached & Legible', type: 'passfail', critical: true },
    { id: 'rs2', label: 'No Cuts, Tears, Crushing, Kinks or Broken Wires', type: 'passfail', critical: true },
    { id: 'rs3', label: 'Shackles, Pins & Master Links Undamaged', type: 'passfail', critical: true },
    { id: 'rs4', label: 'Hook Latches Functional & Not Bent', type: 'passfail', critical: true }
  ],
  Other: [
    { id: 'ot1', label: 'General Visual Condition & Guards Intact', type: 'passfail', critical: true },
    { id: 'ot2', label: 'Controls & Emergency Stops Functional', type: 'passfail', critical: true },
    { id: 'ot3', label: 'Safety Labels & Tags Legible', type: 'passfail', critical: false }
  ]
};

function parseChecklist(asset) {
  if (asset?.checklist_json) {
    try {
      const parsed = typeof asset.checklist_json === 'string' ? JSON.parse(asset.checklist_json) : asset.checklist_json;
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {
      // fall through
    }
  }
  return DEFAULT_CHECKLISTS[asset?.category] || DEFAULT_CHECKLISTS.Other;
}

export default function Equipment({ activeDivision }) {
  const { token, canViewAudits } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [assets, setAssets] = useState([]);
  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [catFilter, setCatFilter] = useState('all');

  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newAsset, setNewAsset] = useState({
    assetTag: '',
    name: '',
    category: 'Fleet Vehicle',
    serialNumber: '',
    inspectionFormId: '',
    notes: ''
  });

  // Pre-Use Form Builder Modal
  const [builderAsset, setBuilderAsset] = useState(null);
  const [builderItems, setBuilderItems] = useState([]);
  const [builderNewLabel, setBuilderNewLabel] = useState('');
  const [builderNewType, setBuilderNewType] = useState('passfail');
  const [builderNewCritical, setBuilderNewCritical] = useState(true);
  const [builderApplyCat, setBuilderApplyCat] = useState(false);

  // QR Modal
  const [qrAsset, setQrAsset] = useState(null);

  // Pre-Use Inspection Execution Modal
  const [inspectAsset, setInspectAsset] = useState(null);
  const [inspectChecklist, setInspectChecklist] = useState([]);
  const [inspectResponses, setInspectResponses] = useState({});
  const [inspectHistory, setInspectHistory] = useState([]);
  const [insResult, setInsResult] = useState('pass');
  const [insNotes, setInsNotes] = useState('');
  const [insPhoto, setInsPhoto] = useState('');

  const headers = { Authorization: `Bearer ${token}` };

  const loadData = async () => {
    try {
      const qs = activeDivision?.id ? `?divisionId=${activeDivision.id}` : '';
      const [eqRes, formsRes] = await Promise.all([
        fetch(`/api/equipment${qs}`, { headers }),
        fetch('/api/forms', { headers })
      ]);
      if (eqRes.ok) setAssets(await eqRes.json());
      if (formsRes.ok) setForms(await formsRes.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token, activeDivision?.id]);

  // If landed via QR code scan (?asset=<id>), open that asset's Pre-Use Inspection form automatically
  useEffect(() => {
    const scannedId = searchParams.get('asset');
    if (scannedId && assets.length > 0) {
      const found = assets.find((a) => String(a.id) === String(scannedId));
      if (found) openInspectModal(found);
    }
  }, [searchParams, assets.length]);

  const openInspectModal = async (asset) => {
    const checklist = parseChecklist(asset);
    const initResp = {};
    checklist.forEach((item) => {
      initResp[item.id] = item.type === 'text' ? '' : 'PASS';
    });
    setInspectAsset(asset);
    setInspectChecklist(checklist);
    setInspectResponses(initResp);
    setInsResult('pass');
    setInsNotes('');
    setInsPhoto('');
    try {
      const res = await fetch(`/api/equipment/${asset.id}`, { headers });
      if (res.ok) {
        const detail = await res.json();
        setInspectHistory(detail.inspections || []);
      }
    } catch {
      setInspectHistory([]);
    }
  };

  const openFormBuilder = (asset) => {
    setBuilderAsset(asset);
    setBuilderItems(parseChecklist(asset).map((it) => ({ ...it })));
    setBuilderNewLabel('');
    setBuilderNewType('passfail');
    setBuilderNewCritical(true);
    setBuilderApplyCat(false);
  };

  const handleAddBuilderItem = () => {
    if (!builderNewLabel.trim()) return;
    setBuilderItems((prev) => [
      ...prev,
      {
        id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        label: builderNewLabel.trim(),
        type: builderNewType,
        critical: builderNewType === 'passfail' ? builderNewCritical : false
      }
    ]);
    setBuilderNewLabel('');
  };

  const handleSavePreUseForm = async () => {
    if (!builderAsset) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/equipment/${builderAsset.id}`, {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checklist: builderItems,
          applyToCategory: builderApplyCat
        })
      });
      if (res.ok) {
        setBuilderAsset(null);
        await loadData();
      } else {
        const d = await res.json().catch(() => ({}));
        alert(d.error || 'Failed to save pre-use inspection form');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!newAsset.name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/equipment', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newAsset,
          divisionId: activeDivision?.id || null,
          inspectionFormId: newAsset.inspectionFormId ? Number(newAsset.inspectionFormId) : null,
          checklist: DEFAULT_CHECKLISTS[newAsset.category] || DEFAULT_CHECKLISTS.Other
        })
      });
      if (res.ok) {
        setShowAdd(false);
        setNewAsset({ assetTag: '', name: '', category: 'Fleet Vehicle', serialNumber: '', inspectionFormId: '', notes: '' });
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const anyCriticalFail = inspectChecklist.some(
    (it) => it.type === 'passfail' && it.critical && inspectResponses[it.id] === 'FAIL'
  );
  const anyItemFail = inspectChecklist.some(
    (it) => it.type === 'passfail' && inspectResponses[it.id] === 'FAIL'
  );
  const effectiveResult = anyCriticalFail || anyItemFail || insResult === 'fail' ? 'fail' : 'pass';

  const handleLogInspection = async (e) => {
    e.preventDefault();
    if (!inspectAsset) return;
    setSaving(true);
    try {
      const checklistResponses = inspectChecklist.map((it) => ({
        id: it.id,
        label: it.label,
        type: it.type,
        critical: Boolean(it.critical),
        value: inspectResponses[it.id] || ''
      }));

      const res = await fetch(`/api/equipment/${inspectAsset.id}/inspect`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          result: effectiveResult,
          criticalFail: anyCriticalFail || insResult === 'fail',
          checklistResponses,
          notes: insNotes,
          photoData: insPhoto || null
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.lockedOut) {
          alert(`${inspectAsset.name} has been locked OUT OF SERVICE and a Critical Corrective Action (CAPA) was created.`);
        }
        setInspectAsset(null);
        setSearchParams({});
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleReturnToService = async (asset) => {
    if (!window.confirm(`Return "${asset.name}" (${asset.asset_tag}) back to IN SERVICE?`)) return;
    await fetch(`/api/equipment/${asset.id}`, {
      method: 'PATCH',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'in_service' })
    });
    await loadData();
  };

  const handleDelete = async (asset) => {
    if (!window.confirm(`Delete asset "${asset.name}"?`)) return;
    await fetch(`/api/equipment/${asset.id}`, { method: 'DELETE', headers });
    await loadData();
  };

  const filtered = assets.filter((a) => catFilter === 'all' || a.category === catFilter);

  return (
    <div className="flex-1 bg-white min-h-full flex flex-col">
      <div className="border-b border-slate-200 px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Wrench className="w-5 h-5 text-amber-500" />
            <span>Equipment, Fleet &amp; QR Inspections</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Create custom Pre-Use Inspection checklists, print scannable QR stickers, and auto-lock assets Out of Service on critical failure.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Register Asset</span>
          </button>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="px-4 sm:px-6 py-3 border-b border-slate-100 bg-slate-50/50 flex flex-wrap gap-1.5">
        <button
          onClick={() => setCatFilter('all')}
          className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${catFilter === 'all' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'}`}
        >
          All ({assets.length})
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setCatFilter(c)}
            className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${catFilter === c ? 'bg-amber-500 text-slate-950' : 'bg-white border border-slate-200 text-slate-600'}`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="flex-1 p-4 sm:p-6 bg-slate-50/40">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
            <span>Loading equipment registry...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center bg-white border border-slate-200 rounded-lg text-xs text-slate-400">
            No equipment or fleet assets registered yet. Click &ldquo;Register Asset&rdquo; to add vehicles, harnesses, or gas monitors.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((a) => {
              const isLocked = a.status === 'out_of_service';
              const itemCount = parseChecklist(a).length;
              return (
                <div
                  key={a.id}
                  className={`bg-white rounded-xl border p-4 shadow-2xs flex flex-col justify-between gap-3 ${
                    isLocked ? 'border-rose-300 ring-1 ring-rose-200' : 'border-slate-200'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                          {a.asset_tag}
                        </span>
                        <span className="ml-1.5 text-[10px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                          {a.category}
                        </span>
                      </div>
                      {isLocked ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold bg-rose-600 text-white">
                          <AlertOctagon className="w-3 h-3" />
                          OUT OF SERVICE
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          IN SERVICE
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-slate-900">{a.name}</h3>
                    {a.serial_number && <p className="text-[11px] text-slate-500">S/N: {a.serial_number}</p>}
                    {isLocked && a.out_of_service_reason && (
                      <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded px-2 py-1">
                        Lockout: {a.out_of_service_reason}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-400">
                      {itemCount} checklist items • Inspections: {a.inspection_count || 0}
                      {a.last_inspected_at ? ` • Last: ${new Date(a.last_inspected_at).toLocaleDateString()}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                    <button
                      onClick={() => openInspectModal(a)}
                      className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold rounded text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      <span>Inspect</span>
                    </button>
                    <button
                      onClick={() => openFormBuilder(a)}
                      className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-semibold rounded text-xs inline-flex items-center gap-1 cursor-pointer"
                      title="Create or customize the Pre-Use Inspection checklist for this asset"
                    >
                      <ListChecks className="w-3.5 h-3.5" />
                      <span>Pre-Use Form</span>
                    </button>
                    <button
                      onClick={() => setQrAsset(a)}
                      className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>QR Code</span>
                    </button>
                    {a.inspection_form_id && (
                      <button
                        onClick={() => navigate(`/forms/${a.inspection_form_id}/sign`)}
                        className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Full Form</span>
                      </button>
                    )}
                    {isLocked && canViewAudits && (
                      <button
                        onClick={() => handleReturnToService(a)}
                        className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Unlock className="w-3 h-3" />
                        <span>Unlock</span>
                      </button>
                    )}
                    {canViewAudits && (
                      <button
                        onClick={() => handleDelete(a)}
                        className="ml-auto p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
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

      {/* Register Asset Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Register Equipment / Fleet Asset</h3>
              <button onClick={() => setShowAdd(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRegister} className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Asset Tag / Unit #</label>
                  <input
                    type="text"
                    value={newAsset.assetTag}
                    onChange={(e) => setNewAsset({ ...newAsset, assetTag: e.target.value })}
                    placeholder="e.g. ST-219"
                    className="w-full px-3 py-2 border border-slate-200 rounded text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Category</label>
                  <select
                    value={newAsset.category}
                    onChange={(e) => setNewAsset({ ...newAsset, category: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white"
                  >
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Asset Name *</label>
                <input
                  type="text"
                  required
                  value={newAsset.name}
                  onChange={(e) => setNewAsset({ ...newAsset, name: e.target.value })}
                  placeholder="e.g. Ford F-250 or BW GasAlert MicroClip"
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Serial / VIN</label>
                  <input
                    type="text"
                    value={newAsset.serialNumber}
                    onChange={(e) => setNewAsset({ ...newAsset, serialNumber: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Optional Full Form Link</label>
                  <select
                    value={newAsset.inspectionFormId}
                    onChange={(e) => setNewAsset({ ...newAsset, inspectionFormId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white"
                  >
                    <option value="">Built-in Pre-Use Checklist</option>
                    {forms.map((f) => <option key={f.id} value={f.id}>{f.title}</option>)}
                  </select>
                </div>
              </div>
              <p className="text-[11px] text-slate-400">
                A default {newAsset.category} Pre-Use Inspection checklist is automatically attached and can be customized anytime via &ldquo;Pre-Use Form&rdquo;.
              </p>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 text-xs text-slate-600">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs cursor-pointer">
                  {saving ? 'Saving...' : 'Register Asset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pre-Use Inspection Form Builder Modal */}
      {builderAsset && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <ListChecks className="w-4 h-4 text-blue-600" />
                  <span>Pre-Use Inspection Form Builder — {builderAsset.name}</span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  Customize checklist items shown when workers click Inspect or scan the QR sticker.
                </p>
              </div>
              <button onClick={() => setBuilderAsset(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">
                  Checklist Items ({builderItems.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setBuilderItems(
                      (DEFAULT_CHECKLISTS[builderAsset.category] || DEFAULT_CHECKLISTS.Other).map((x) => ({ ...x }))
                    )
                  }
                  className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 text-amber-600" />
                  <span>Load {builderAsset.category} Preset</span>
                </button>
              </div>

              {/* Existing Items */}
              <div className="space-y-2">
                {builderItems.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="flex flex-wrap items-center gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <input
                      type="text"
                      value={item.label}
                      onChange={(e) =>
                        setBuilderItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x))
                        )
                      }
                      className="flex-1 min-w-[180px] px-2.5 py-1.5 bg-white border border-slate-200 rounded text-xs font-medium"
                    />
                    <select
                      value={item.type}
                      onChange={(e) =>
                        setBuilderItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, type: e.target.value } : x))
                        )
                      }
                      className="px-2 py-1.5 bg-white border border-slate-200 rounded text-xs"
                    >
                      <option value="passfail">Pass / Fail / N/A</option>
                      <option value="text">Text / Meter Reading</option>
                    </select>
                    {item.type === 'passfail' && (
                      <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 cursor-pointer px-1.5">
                        <input
                          type="checkbox"
                          checked={Boolean(item.critical)}
                          onChange={(e) =>
                            setBuilderItems((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, critical: e.target.checked } : x))
                            )
                          }
                        />
                        <span>Critical Lockout</span>
                      </label>
                    )}
                    <button
                      type="button"
                      onClick={() => setBuilderItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      title="Remove item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Add New Item Row */}
              <div className="p-3 bg-blue-50/50 border border-blue-200 rounded-lg space-y-2">
                <p className="text-[11px] font-bold uppercase text-blue-800">Add New Inspection Item</p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={builderNewLabel}
                    onChange={(e) => setBuilderNewLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddBuilderItem();
                      }
                    }}
                    placeholder="e.g. Trailer Hitch & Safety Chains"
                    className="flex-1 min-w-[180px] px-3 py-1.5 bg-white border border-slate-300 rounded text-xs"
                  />
                  <select
                    value={builderNewType}
                    onChange={(e) => setBuilderNewType(e.target.value)}
                    className="px-2 py-1.5 bg-white border border-slate-300 rounded text-xs"
                  >
                    <option value="passfail">Pass / Fail / N/A</option>
                    <option value="text">Text / Meter</option>
                  </select>
                  {builderNewType === 'passfail' && (
                    <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={builderNewCritical}
                        onChange={(e) => setBuilderNewCritical(e.target.checked)}
                      />
                      <span>Critical</span>
                    </label>
                  )}
                  <button
                    type="button"
                    onClick={handleAddBuilderItem}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded text-xs cursor-pointer"
                  >
                    + Add
                  </button>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={builderApplyCat}
                  onChange={(e) => setBuilderApplyCat(e.target.checked)}
                />
                <span>Apply this Pre-Use Form to all &ldquo;{builderAsset.category}&rdquo; assets</span>
              </label>
            </div>

            <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
              <button type="button" onClick={() => setBuilderAsset(null)} className="px-3 py-1.5 text-xs text-slate-600">
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSavePreUseForm}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded text-xs cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Pre-Use Form'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable QR Code Modal */}
      {qrAsset && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setQrAsset(null)}>
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-6 text-center space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Asset QR Label</h3>
              <button onClick={() => setQrAsset(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 border-2 border-slate-900 rounded-lg inline-block bg-white">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`${window.location.origin}/equipment?asset=${qrAsset.id}`)}`}
                alt={`QR for ${qrAsset.asset_tag}`}
                className="w-44 h-44 mx-auto"
              />
              <p className="mt-2 font-mono font-extrabold text-sm text-slate-900">{qrAsset.asset_tag}</p>
              <p className="text-xs font-bold text-slate-700">{qrAsset.name}</p>
              <p className="text-[10px] text-slate-500">Scan to open Pre-Use Inspection</p>
            </div>
            <button
              onClick={() => window.print()}
              className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print QR Sticker</span>
            </button>
          </div>
        </div>
      )}

      {/* Pre-Use Inspection Execution & History Modal */}
      {inspectAsset && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Pre-Use Inspection: {inspectAsset.name}</h3>
                <p className="text-[11px] text-slate-500">{inspectAsset.asset_tag} • {inspectAsset.category}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectAsset;
                    setInspectAsset(null);
                    openFormBuilder(target);
                  }}
                  className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ListChecks className="w-3 h-3" />
                  <span>Edit Checklist</span>
                </button>
                <button
                  onClick={() => {
                    setInspectAsset(null);
                    setSearchParams({});
                  }}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              <form onSubmit={handleLogInspection} className="space-y-3.5">
                {/* Interactive Checklist Items */}
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-white overflow-hidden">
                  {inspectChecklist.map((item) => (
                    <div key={item.id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-slate-900">{item.label}</span>
                        {item.type === 'passfail' && item.critical && (
                          <span className="ml-1.5 text-[9px] font-bold uppercase px-1.5 py-0.2 rounded bg-rose-50 text-rose-700 border border-rose-200">
                            Critical
                          </span>
                        )}
                      </div>

                      {item.type === 'text' ? (
                        <input
                          type="text"
                          value={inspectResponses[item.id] || ''}
                          onChange={(e) =>
                            setInspectResponses((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          placeholder="Enter reading..."
                          className="w-full sm:w-44 px-2.5 py-1 border border-slate-200 rounded text-xs"
                        />
                      ) : (
                        <div className="inline-flex rounded-md border border-slate-200 overflow-hidden shrink-0">
                          {['PASS', 'FAIL', 'N/A'].map((opt) => {
                            const active = inspectResponses[item.id] === opt;
                            const activeCls =
                              opt === 'PASS'
                                ? 'bg-emerald-600 text-white'
                                : opt === 'FAIL'
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-slate-600 text-white';
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setInspectResponses((prev) => ({ ...prev, [item.id]: opt }))
                                }
                                className={`px-2.5 py-1 text-[11px] font-bold cursor-pointer transition ${
                                  active ? activeCls : 'bg-white text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Overall Status Indicator */}
                {anyCriticalFail ? (
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold flex items-center gap-2">
                    <AlertOctagon className="w-4 h-4 shrink-0" />
                    <span>Critical item failed — submitting will automatically lock this asset OUT OF SERVICE and open a Critical CAPA.</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setInsResult('pass')}
                      className={`py-2 rounded font-bold text-xs border cursor-pointer ${effectiveResult === 'pass' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-700 border-slate-200'}`}
                    >
                      PASS (Safe to Operate)
                    </button>
                    <button
                      type="button"
                      onClick={() => setInsResult('fail')}
                      className={`py-2 rounded font-bold text-xs border cursor-pointer ${effectiveResult === 'fail' ? 'bg-rose-600 text-white border-rose-600' : 'bg-white text-slate-700 border-slate-200'}`}
                    >
                      FAIL (Lock Out of Service)
                    </button>
                  </div>
                )}

                <textarea
                  rows={2}
                  value={insNotes}
                  onChange={(e) => setInsNotes(e.target.value)}
                  placeholder={effectiveResult === 'fail' ? 'Describe defect or corrective action needed...' : 'Optional inspection notes...'}
                  required={effectiveResult === 'fail' && !anyItemFail}
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white"
                />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const r = new FileReader();
                    r.onloadend = () => setInsPhoto(r.result);
                    r.readAsDataURL(f);
                  }}
                  className="w-full text-xs text-slate-600"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs cursor-pointer shadow-xs"
                >
                  {saving ? 'Logging Inspection...' : 'Submit Pre-Use Inspection'}
                </button>
              </form>

              {/* Recent History */}
              <div>
                <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Recent Inspection History</h4>
                {inspectHistory.length === 0 ? (
                  <p className="text-xs text-slate-400">No inspections recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {inspectHistory.map((h) => {
                      let savedItems = [];
                      if (h.checklist_responses) {
                        try {
                          savedItems = typeof h.checklist_responses === 'string'
                            ? JSON.parse(h.checklist_responses)
                            : h.checklist_responses;
                        } catch {
                          savedItems = [];
                        }
                      }
                      return (
                        <div key={h.id} className="p-3 border border-slate-200 rounded-lg text-xs space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${h.result === 'pass' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                                {h.result}
                              </span>
                              <span className="ml-2 font-semibold text-slate-800">{h.inspector_name}</span>
                            </div>
                            <span className="text-[10px] text-slate-400 shrink-0">{new Date(h.inspected_at).toLocaleString()}</span>
                          </div>
                          {h.notes && <p className="text-[11px] text-slate-600">{h.notes}</p>}
                          {savedItems.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1">
                              {savedItems.map((si, idx) => (
                                <span
                                  key={idx}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                                    si.value === 'FAIL'
                                      ? 'bg-rose-50 text-rose-700 border-rose-200 font-bold'
                                      : 'bg-slate-50 text-slate-600 border-slate-200'
                                  }`}
                                >
                                  {si.label}: {si.value || '—'}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

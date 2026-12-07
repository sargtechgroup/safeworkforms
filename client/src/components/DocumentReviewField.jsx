import React, { useState, useEffect, useRef } from 'react';
import SignaturePad from 'signature_pad';
import {
  FileText,
  Check,
  Search,
  PenTool,
  Plus,
  ExternalLink,
  CheckCircle2,
  ShieldCheck,
  Eye,
  X,
  Eraser
} from 'lucide-react';
import { useAuth } from '../context/useAuth';

const DEFAULT_JHA_LIBRARY = [
  {
    name: 'JHA-101: Pipeline Pigging & Launcher/Receiver Operations',
    summary:
      'Hazards: Trapped pressure, H2S/flammable vapour release, pinch points, pig trap door blow-out.\nControls: Verify zero pressure on bleed valve & gauge, bump-tested 4-gas monitor, stand clear of closure door swing path, grounded bonding strap, Class B fire extinguisher staged.'
  },
  {
    name: 'JHA-102: Coating, Blasting & Surface Preparation',
    summary:
      'Hazards: High-pressure abrasive whip, silica/dust inhalation, flammable solvent vapours, static spark.\nControls: Deadman switch verified, whip checks on all air hoses, supplied-air blast hood or fit-tested respirator, bonding/grounding of equipment, SDS reviewed.'
  },
  {
    name: 'JHA-103: Confined Space Entry & Atmospheric Testing',
    summary:
      'Hazards: Oxygen deficiency (<19.5%), toxic gases (H2S/CO), flammable LEL, engulfment.\nControls: Approved Confined Space Permit, positive isolation/blinding & LOTO, top/middle/bottom 4-gas testing, continuous forced-air ventilation, dedicated Safety Watch (Attendant) and non-entry rescue tripod staged.'
  },
  {
    name: 'JHA-104: Hot Work, Welding & Grinding Operations',
    summary:
      'Hazards: Fire/explosion, sparks/slag, arc flash, metal fumes, flying debris.\nControls: Approved Hot Work Permit, 0% LEL gas test, clear combustibles within 11 m (35 ft), fire blankets & 20 lb ABC extinguisher, dedicated Fire Watch during work and 60 min post-work, full welding PPE & face shield.'
  },
  {
    name: 'JHA-105: Ground Disturbance & Mechanical Excavation',
    summary:
      'Hazards: Buried utility/pipeline strike, trench cave-in, overhead power lines, equipment blind spots.\nControls: Active One-Call/USP locates & Crossing Agreements on site, hand-expose/hydrovac daylighting before mechanical digging, shoring/sloping >1.2 m, spoil pile >=1 m back, egress ladder within 8 m.'
  },
  {
    name: 'JHA-106: Hoisting, Rigging & Overhead Lifting',
    summary:
      'Hazards: Suspended load drop, crane tip-over, pinch/crush points, overhead power lines.\nControls: Certified operator & rigger, inspected slings/shackles with legible WLL tags, tag lines used (never hands on load), outriggers fully extended on cribbing, exclusion zone barricaded, no personnel under suspended load.'
  }
];

const DEFAULT_SWP_LIBRARY = [
  {
    name: 'SWP-201: Personal Protective Equipment (PPE) Standard',
    summary:
      'Mandatory minimum site PPE: CSA Class E hard hat, CSA Z94.3 safety glasses with side shields, CSA Grade 1 steel-toe boots, FR coveralls (where required), high-visibility vest, task-specific gloves, and hearing protection >=85 dBA.'
  },
  {
    name: 'SWP-202: H2S & Gas Monitoring / Bump Testing',
    summary:
      'Bump test personal 4-gas/H2S monitor before every shift. Wear in breathing zone (within 30 cm of nose/mouth). On alarm (10 ppm low / 15 ppm high): hold breath, check windsock, evacuate upwind/crosswind to higher ground & muster point. Never attempt rescue without SCBA and backup.'
  },
  {
    name: 'SWP-203: Lockout / Tagout (LOTO) Energy Isolation',
    summary:
      'Follow the 7-Step Zero-Energy procedure: Notify, Shut Down, Isolate all energy sources, apply Personal Lock & signed Danger Tag (One Worker = One Lock = One Key), bleed/block stored energy, and Verify Zero Energy ("Try-Test") before starting work.'
  },
  {
    name: 'SWP-204: Journey Management & Winter Driving',
    summary:
      'Complete pre-trip vehicle inspection, submit Journey Plan for remote travel, verify winter emergency kit & tire tread, adjust speed for road/visibility conditions, maintain 4+ second following distance, zero handheld phone use, and check in upon arrival.'
  },
  {
    name: 'SWP-205: Chemical Handling & WHMIS / SDS Compliance',
    summary:
      'Verify bilingual Supplier Label or Workplace Label on every container. Review SDS Sections 2, 4, 6, 7, and 8 before handling. Wear chemical-specific PPE, bond/ground flammable transfers, verify eyewash/shower access, and never use unlabelled containers.'
  },
  {
    name: 'SWP-206: Fall Protection & Working at Heights',
    summary:
      'Fall protection mandatory at >=3 m (10 ft) or above unusual hazards. Inspect full-body harness & lanyard before every use. Tie off to certified 22.2 kN (5,000 lb) anchor, verify Total Fall Clearance, maintain 100% tie-off, and confirm site-specific Rescue Plan before work starts.'
  }
];

function isPdfPath(p) {
  return typeof p === 'string' && /\.pdf(\?|$)/i.test(p);
}

function isImagePath(p) {
  return typeof p === 'string' && /\.(png|jpe?g|webp|gif)(\?|$)/i.test(p);
}

export default function DocumentReviewField({
  docType = 'jha', // 'jha' | 'swp'
  jobDocuments = [],
  jobNumber = '',
  value,
  onChange,
  currentUserName = 'Worker'
}) {
  const { token } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [customEntry, setCustomEntry] = useState('');
  const [companyDocs, setCompanyDocs] = useState([]);

  // Review & Sign Modal State
  // modalDocs = array of option objects being reviewed & signed (1 doc or multiple for Sign Off All)
  const [modalDocs, setModalDocs] = useState(null);
  const [activeDocIdx, setActiveDocIdx] = useState(0);
  const [hasReviewedDoc, setHasReviewedDoc] = useState(false);
  const [sigError, setSigError] = useState('');
  const sigCanvasRef = useRef(null);
  const sigPadRef = useRef(null);

  // Fetch company's actual uploaded Resources/JSAs/SWPs so workers can select & view real PDFs
  useEffect(() => {
    if (!token) return;
    fetch('/api/documents', { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setCompanyDocs(data);
      })
      .catch(() => {});
  }, [token]);

  // Initialize SignaturePad when Review & Sign modal opens
  useEffect(() => {
    if (!modalDocs || !sigCanvasRef.current) return;
    const canvas = sigCanvasRef.current;
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    canvas.width = canvas.offsetWidth * ratio;
    canvas.height = canvas.offsetHeight * ratio;
    canvas.getContext('2d').scale(ratio, ratio);

    const pad = new SignaturePad(canvas, {
      backgroundColor: 'rgb(255, 255, 255)',
      penColor: 'rgb(15, 23, 42)'
    });
    sigPadRef.current = pad;

    return () => {
      pad.off();
      sigPadRef.current = null;
    };
  }, [modalDocs]);

  // Parse stored string or JSON into array of { docId, name, filePath, summary, signedBy, signedAt, signatureDataUrl }
  const parseReviewed = () => {
    if (!value) return [];
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch (e) {}
    return String(value)
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name) => ({ name, signedBy: null, signedAt: null }));
  };

  const reviewedItems = parseReviewed();

  const saveItems = (items) => {
    if (items.length === 0) {
      onChange('');
    } else {
      onChange(JSON.stringify(items));
    }
  };

  // Build available documents from jobDocuments + company uploaded docs + default library
  const isJha = docType === 'jha';
  const matchesType = (d) => {
    const t = `${d.title || ''} ${d.original_name || ''} ${d.category || ''}`.toLowerCase();
    if (isJha) return t.includes('jha') || t.includes('jsa') || t.includes('hazard') || t.includes('job safety');
    return t.includes('swp') || t.includes('safe work') || t.includes('practice') || t.includes('procedure');
  };

  const relevantJobDocs = jobDocuments
    .filter(matchesType)
    .map((d) => ({
      docId: d.id || null,
      name: d.title || d.original_name,
      filePath: d.file_path || null,
      summary: d.description || '',
      source: jobNumber ? `Job #${jobNumber} (Uploaded)` : 'Job Doc (Uploaded)'
    }));

  const relevantCompanyDocs = companyDocs
    .filter(matchesType)
    .map((d) => ({
      docId: d.id || null,
      name: d.title || d.original_name,
      filePath: d.file_path || null,
      summary: d.description || '',
      source: 'Company Resources (Uploaded)'
    }));

  const otherUploadedDocs = [...jobDocuments, ...companyDocs]
    .filter((d) => !matchesType(d))
    .map((d) => ({
      docId: d.id || null,
      name: d.title || d.original_name,
      filePath: d.file_path || null,
      summary: d.description || '',
      source: 'Uploaded Document'
    }));

  const libraryDefaults = (isJha ? DEFAULT_JHA_LIBRARY : DEFAULT_SWP_LIBRARY).map((item) => ({
    docId: null,
    name: item.name,
    filePath: null,
    summary: item.summary,
    source: 'Company Library'
  }));

  const allOptionsMap = new Map();
  [...relevantJobDocs, ...relevantCompanyDocs, ...libraryDefaults, ...otherUploadedDocs].forEach((item) => {
    if (item.name && !allOptionsMap.has(item.name)) {
      allOptionsMap.set(item.name, item);
    }
  });
  reviewedItems.forEach((r) => {
    if (!allOptionsMap.has(r.name)) {
      allOptionsMap.set(r.name, {
        docId: r.docId || null,
        name: r.name,
        filePath: r.filePath || null,
        summary: r.summary || '',
        source: 'Custom'
      });
    }
  });

  const allOptions = Array.from(allOptionsMap.values()).filter((opt) =>
    !searchTerm.trim() ? true : opt.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const openReviewSignModal = (docsToSign) => {
    setModalDocs(docsToSign);
    setActiveDocIdx(0);
    setHasReviewedDoc(true);
    setSigError('');
  };

  const toggleItem = (opt) => {
    const exists = reviewedItems.find((r) => r.name === opt.name);
    if (exists) {
      saveItems(reviewedItems.filter((r) => r.name !== opt.name));
    } else {
      // Select and immediately open the actual document for review & sign-off
      const next = [
        ...reviewedItems,
        {
          docId: opt.docId || null,
          name: opt.name,
          filePath: opt.filePath || null,
          summary: opt.summary || '',
          signedBy: null,
          signedAt: null,
          signatureDataUrl: null
        }
      ];
      saveItems(next);
      openReviewSignModal([opt]);
    }
  };

  const handleConfirmDocumentSignature = () => {
    if (!sigPadRef.current || sigPadRef.current.isEmpty()) {
      setSigError('Please sign inside the signature box to verify you reviewed this document.');
      return;
    }
    const signatureDataUrl = sigPadRef.current.toDataURL('image/png');
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const targetNames = new Set((modalDocs || []).map((d) => d.name));

    const existingNames = new Set(reviewedItems.map((r) => r.name));
    const merged = reviewedItems.map((r) => {
      if (!targetNames.has(r.name)) return r;
      const opt = allOptionsMap.get(r.name);
      return {
        ...r,
        docId: r.docId || opt?.docId || null,
        filePath: r.filePath || opt?.filePath || null,
        summary: r.summary || opt?.summary || '',
        signedBy: currentUserName,
        signedAt: nowStr,
        signatureDataUrl
      };
    });

    // Ensure any newly opened doc is present
    (modalDocs || []).forEach((d) => {
      if (!existingNames.has(d.name)) {
        merged.push({
          docId: d.docId || null,
          name: d.name,
          filePath: d.filePath || null,
          summary: d.summary || '',
          signedBy: currentUserName,
          signedAt: nowStr,
          signatureDataUrl
        });
      }
    });

    saveItems(merged);
    setModalDocs(null);
    setSigError('');
  };

  const handleSignOffAllClick = () => {
    const unsignedDocs = reviewedItems
      .filter((r) => !r.signedBy)
      .map((r) => allOptionsMap.get(r.name) || { name: r.name, filePath: r.filePath || null, summary: r.summary || '' });
    if (unsignedDocs.length > 0) {
      openReviewSignModal(unsignedDocs);
    }
  };

  const handleAddCustom = () => {
    const trimmed = customEntry.trim();
    if (!trimmed) return;
    const customOpt = { docId: null, name: trimmed, filePath: null, summary: '', source: 'Custom' };
    if (!reviewedItems.some((r) => r.name === trimmed)) {
      saveItems([
        ...reviewedItems,
        { docId: null, name: trimmed, filePath: null, summary: '', signedBy: null, signedAt: null, signatureDataUrl: null }
      ]);
      openReviewSignModal([customOpt]);
    }
    setCustomEntry('');
  };

  const activeModalDoc = modalDocs ? modalDocs[activeDocIdx] || modalDocs[0] : null;

  return (
    <div className="space-y-3 bg-slate-50/70 border border-slate-200 rounded-lg p-3.5">
      {/* Search & Custom Add Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={`Search associated ${isJha ? 'JHAs' : 'Safe Work Practices'}...`}
            className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded text-xs text-slate-800 focus:outline-none focus:border-blue-500"
          />
        </div>
        <div className="flex items-center space-x-1.5">
          <input
            type="text"
            value={customEntry}
            onChange={(e) => setCustomEntry(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCustom();
              }
            }}
            placeholder={`Add ${isJha ? 'JHA #' : 'SWP #'} & title...`}
            className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-xs text-slate-800 w-44 focus:outline-none focus:border-blue-500"
          />
          <button
            type="button"
            onClick={handleAddCustom}
            className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Plus className="w-3 h-3" />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* Document Selection List */}
      <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 bg-white border border-slate-200 rounded-md">
        {allOptions.map((opt) => {
          const reviewed = reviewedItems.find((r) => r.name === opt.name);
          const isChecked = !!reviewed;
          const isSigned = !!reviewed?.signedBy;

          return (
            <div
              key={opt.name}
              className={`px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs transition ${
                isChecked ? 'bg-blue-50/40' : 'hover:bg-slate-50'
              }`}
            >
              <div
                onClick={() => toggleItem(opt)}
                className="flex items-center space-x-2.5 cursor-pointer min-w-0 flex-1"
              >
                <span
                  className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                    isChecked
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {isChecked && <Check className="w-3 h-3" />}
                </span>
                <FileText className={`w-3.5 h-3.5 shrink-0 ${opt.filePath ? 'text-blue-600' : 'text-slate-400'}`} />
                <div className="min-w-0">
                  <div className={`truncate ${isChecked ? 'font-bold text-slate-900' : 'font-medium text-slate-700'}`}>
                    {opt.name}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {opt.source}
                    {opt.filePath ? ' • Attached File Included in FLHA PDF' : ' • Included in FLHA PDF'}
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openReviewSignModal([opt]);
                  }}
                  className="text-[11px] text-blue-600 hover:underline flex items-center gap-1 font-semibold cursor-pointer"
                >
                  <Eye className="w-3 h-3" />
                  <span>View Doc</span>
                </button>

                {isChecked && (
                  isSigned ? (
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 bg-emerald-100 text-emerald-800 border border-emerald-200 rounded text-[10px] font-bold">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>Signed: {reviewed.signedBy} ({reviewed.signedAt})</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openReviewSignModal([opt]);
                      }}
                      className="inline-flex items-center space-x-1 px-2.5 py-0.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded text-[10px] font-bold cursor-pointer transition"
                    >
                      <PenTool className="w-3 h-3" />
                      <span>Review &amp; Sign</span>
                    </button>
                  )
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Reviewed Summary & Sign-Off All */}
      {reviewedItems.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
          <span className="font-semibold text-slate-700 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
            <span>
              {reviewedItems.length} {isJha ? 'JHA' : 'Safe Work Practice'}(s) selected •{' '}
              {reviewedItems.filter((r) => r.signedBy).length} signed &amp; attached to FLHA
            </span>
          </span>

          {reviewedItems.some((r) => !r.signedBy) && (
            <button
              type="button"
              onClick={handleSignOffAllClick}
              className="inline-flex items-center space-x-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold text-[11px] cursor-pointer transition"
            >
              <PenTool className="w-3 h-3" />
              <span>Review &amp; Sign All ({reviewedItems.filter((r) => !r.signedBy).length})</span>
            </button>
          )}
        </div>
      )}

      {/* Actual Document Viewer & Signature Modal */}
      {modalDocs && activeModalDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600">
                  Mandatory Document Review &amp; Sign-Off (Attached to FLHA PDF)
                </div>
                <h3 className="text-sm font-bold text-slate-900 truncate">
                  {activeModalDoc.name}
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {activeModalDoc.filePath && (
                  <a
                    href={activeModalDoc.filePath}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white text-xs font-semibold text-blue-600 hover:bg-slate-50"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Full File</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setModalDocs(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Multi-doc Tabs when signing multiple */}
            {modalDocs.length > 1 && (
              <div className="px-5 py-2 border-b border-slate-200 bg-white flex flex-wrap gap-1.5">
                {modalDocs.map((d, i) => (
                  <button
                    key={d.name}
                    type="button"
                    onClick={() => setActiveDocIdx(i)}
                    className={`px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer ${
                      i === activeDocIdx
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {i + 1}. {d.name.slice(0, 36)}
                    {d.name.length > 36 ? '...' : ''}
                  </button>
                ))}
              </div>
            )}

            {/* Actual Document Preview Area */}
            <div className="flex-1 overflow-y-auto p-4 bg-slate-100 space-y-4">
              {activeModalDoc.filePath && isPdfPath(activeModalDoc.filePath) ? (
                <div className="bg-white rounded-lg border border-slate-300 overflow-hidden shadow-sm">
                  <iframe
                    src={activeModalDoc.filePath}
                    title={activeModalDoc.name}
                    className="w-full h-[46vh] min-h-[300px] border-0"
                  />
                </div>
              ) : activeModalDoc.filePath && isImagePath(activeModalDoc.filePath) ? (
                <div className="bg-white rounded-lg border border-slate-300 p-3 flex justify-center">
                  <img
                    src={activeModalDoc.filePath}
                    alt={activeModalDoc.name}
                    className="max-h-[46vh] object-contain"
                  />
                </div>
              ) : (
                <div className="bg-white rounded-lg border border-slate-300 p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      {isJha ? 'Job Hazard Analysis (JHA)' : 'Safe Work Practice (SWP)'} Document Content
                    </span>
                    <span className="text-[11px] text-slate-500">{activeModalDoc.source}</span>
                  </div>
                  <h4 className="text-base font-bold text-slate-900">{activeModalDoc.name}</h4>
                  <div className="text-xs text-slate-700 whitespace-pre-line leading-relaxed bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                    {activeModalDoc.summary ||
                      'Review all steps, identified hazards, required PPE, and emergency controls in this JHA / Safe Work Practice prior to signing off and commencing work.'}
                  </div>
                  {activeModalDoc.filePath && (
                    <a
                      href={activeModalDoc.filePath}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Download / View Attached File</span>
                    </a>
                  )}
                </div>
              )}

              {/* Worker Signature Pad for this Document */}
              <div className="bg-white rounded-lg border border-slate-300 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      Worker Signature &mdash; {currentUserName}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      By signing below, you confirm you have read and understood this document. Your signed document will be attached to the completed FLHA PDF.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sigPadRef.current?.clear();
                      setSigError('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                </div>

                <div className="border-2 border-dashed border-slate-300 rounded-lg bg-white overflow-hidden">
                  <canvas ref={sigCanvasRef} className="w-full h-28 touch-none cursor-crosshair" />
                </div>

                {sigError && (
                  <p className="text-xs font-semibold text-red-600">{sigError}</p>
                )}

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasReviewedDoc}
                    onChange={(e) => setHasReviewedDoc(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <span>
                    I confirm I have reviewed {modalDocs.length > 1 ? `all ${modalDocs.length} selected documents` : 'this document'} and will follow all hazard controls.
                  </span>
                </label>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3 border-t border-slate-200 bg-white flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalDocs(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!hasReviewedDoc}
                onClick={handleConfirmDocumentSignature}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white cursor-pointer"
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>
                  Sign {modalDocs.length > 1 ? `All ${modalDocs.length} Documents` : 'Document'} &amp; Attach to FLHA
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

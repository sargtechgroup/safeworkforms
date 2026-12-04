import React, { useState } from 'react';
import {
  FileText,
  Check,
  Search,
  PenTool,
  Plus,
  ExternalLink,
  CheckCircle2,
  ShieldCheck
} from 'lucide-react';

const DEFAULT_JHA_LIBRARY = [
  'JHA-101: Pipeline Pigging & Launcher/Receiver Operations',
  'JHA-102: Coating, Blasting & Surface Preparation',
  'JHA-103: Confined Space Entry & Atmospheric Testing',
  'JHA-104: Hot Work, Welding & Grinding Operations',
  'JHA-105: Ground Disturbance & Mechanical Excavation',
  'JHA-106: Hoisting, Rigging & Overhead Lifting'
];

const DEFAULT_SWP_LIBRARY = [
  'SWP-201: Personal Protective Equipment (PPE) Standard',
  'SWP-202: H2S & Gas Monitoring / Bump Testing',
  'SWP-203: Lockout / Tagout (LOTO) Energy Isolation',
  'SWP-204: Journey Management & Winter Driving',
  'SWP-205: Chemical Handling & WHMIS / SDS Compliance',
  'SWP-206: Fall Protection & Working at Heights'
];

export default function DocumentReviewField({
  docType = 'jha', // 'jha' | 'swp'
  jobDocuments = [],
  jobNumber = '',
  value,
  onChange,
  currentUserName = 'Worker'
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [customEntry, setCustomEntry] = useState('');

  // Parse stored string or JSON into array of { name, signedBy, signedAt }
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
      // Store as clean readable string OR JSON; let's store JSON if any are signed, or readable format:
      // Actually readable text + signoff is great for PDFs too! Let's serialize as JSON so UI restores signoffs cleanly,
      // and pdfGenerator/submissions can read it, OR store clean summary:
      onChange(JSON.stringify(items));
    }
  };

  // Build available documents from jobDocuments + default library
  const isJha = docType === 'jha';
  const relevantJobDocs = jobDocuments
    .filter((d) => {
      const t = (d.title || d.original_name || '').toLowerCase();
      if (isJha) return t.includes('jha') || t.includes('hazard') || t.includes('job safety');
      return t.includes('swp') || t.includes('safe work') || t.includes('practice') || t.includes('procedure');
    })
    .map((d) => ({
      name: d.title || d.original_name,
      filePath: d.file_path,
      source: jobNumber ? `Job #${jobNumber}` : 'Job Doc'
    }));

  const otherJobDocs = jobDocuments
    .filter((d) => !relevantJobDocs.some((r) => r.name === (d.title || d.original_name)))
    .map((d) => ({
      name: d.title || d.original_name,
      filePath: d.file_path,
      source: jobNumber ? `Job #${jobNumber}` : 'Job Doc'
    }));

  const libraryDefaults = (isJha ? DEFAULT_JHA_LIBRARY : DEFAULT_SWP_LIBRARY).map((name) => ({
    name,
    filePath: null,
    source: 'Company Library'
  }));

  const allOptionsMap = new Map();
  [...relevantJobDocs, ...libraryDefaults, ...otherJobDocs].forEach((item) => {
    if (!allOptionsMap.has(item.name)) {
      allOptionsMap.set(item.name, item);
    }
  });
  // Include any custom reviewed items
  reviewedItems.forEach((r) => {
    if (!allOptionsMap.has(r.name)) {
      allOptionsMap.set(r.name, { name: r.name, filePath: null, source: 'Custom' });
    }
  });

  const allOptions = Array.from(allOptionsMap.values()).filter((opt) =>
    !searchTerm.trim() ? true : opt.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const toggleItem = (name) => {
    const exists = reviewedItems.find((r) => r.name === name);
    if (exists) {
      saveItems(reviewedItems.filter((r) => r.name !== name));
    } else {
      saveItems([...reviewedItems, { name, signedBy: null, signedAt: null }]);
    }
  };

  const signOffItem = (name) => {
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const next = reviewedItems.map((r) =>
      r.name === name ? { ...r, signedBy: currentUserName, signedAt: nowStr } : r
    );
    saveItems(next);
  };

  const signOffAll = () => {
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const next = reviewedItems.map((r) => ({
      ...r,
      signedBy: r.signedBy || currentUserName,
      signedAt: r.signedAt || nowStr
    }));
    saveItems(next);
  };

  const handleAddCustom = () => {
    const trimmed = customEntry.trim();
    if (!trimmed) return;
    if (!reviewedItems.some((r) => r.name === trimmed)) {
      saveItems([...reviewedItems, { name: trimmed, signedBy: null, signedAt: null }]);
    }
    setCustomEntry('');
  };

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
      <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 bg-white border border-slate-200 rounded-md">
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
                onClick={() => toggleItem(opt.name)}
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
                <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <div className="min-w-0">
                  <div className={`truncate ${isChecked ? 'font-bold text-slate-900' : 'font-medium text-slate-700'}`}>
                    {opt.name}
                  </div>
                  <div className="text-[10px] text-slate-400">{opt.source}</div>
                </div>
              </div>

              <div className="flex items-center space-x-2 shrink-0 self-end sm:self-center">
                {opt.filePath && (
                  <a
                    href={opt.filePath}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-blue-600 hover:underline flex items-center gap-0.5 font-semibold"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span>View</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}

                {isChecked && (
                  isSigned ? (
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 bg-emerald-100 text-emerald-800 border border-emerald-200 rounded text-[10px] font-bold">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>Signed: {reviewed.signedBy} ({reviewed.signedAt})</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => signOffItem(opt.name)}
                      className="inline-flex items-center space-x-1 px-2.5 py-0.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded text-[10px] font-bold cursor-pointer transition"
                    >
                      <PenTool className="w-3 h-3" />
                      <span>Sign Off</span>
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
              {reviewedItems.filter((r) => r.signedBy).length} signed off
            </span>
          </span>

          {reviewedItems.some((r) => !r.signedBy) && (
            <button
              type="button"
              onClick={signOffAll}
              className="inline-flex items-center space-x-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold text-[11px] cursor-pointer transition"
            >
              <PenTool className="w-3 h-3" />
              <span>Sign Off All Reviewed ({reviewedItems.filter((r) => !r.signedBy).length})</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

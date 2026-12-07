import React, { useRef, useEffect, useState } from 'react';
import SignaturePad from 'signature_pad';
import { X, RotateCcw, PenTool, Search, User, Building2, Briefcase, Plus, CheckCircle2 } from 'lucide-react';

export default function SignatureModal({
  isOpen,
  onClose,
  onSave,
  title = 'Affix Safety Signature',
  signerName = '',
  workers = [],
  clients = [],
  vendors = [],
  allowSignerType = true,
  allowAddAnother = false
}) {
  const canvasRef = useRef(null);
  const padRef = useRef(null);

  const [name, setName] = useState(signerName);
  const [signerType, setSignerType] = useState('worker'); // 'worker' | 'subcontractor' | 'client'
  const [subcontractorCompany, setSubcontractorCompany] = useState('');
  const [clientCompany, setClientCompany] = useState('');
  const [hasDrawn, setHasDrawn] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState('');

  // Search / listing filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [companySearch, setCompanySearch] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(signerName || '');
      setSearchQuery('');
      setCompanySearch('');
      setAddedFeedback('');
      setHasDrawn(false);
    }
  }, [isOpen, signerName]);

  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(() => {
      if (canvasRef.current) {
        const canvas = canvasRef.current;
        const ratio = Math.max(window.devicePixelRatio || 1, 1);
        canvas.width = canvas.offsetWidth * ratio;
        canvas.height = canvas.offsetHeight * ratio;
        canvas.getContext('2d').scale(ratio, ratio);

        padRef.current = new SignaturePad(canvas, {
          backgroundColor: 'rgb(255, 255, 255)',
          penColor: 'rgb(15, 23, 42)',
          velocityFilterWeight: 0.7
        });

        padRef.current.addEventListener('endStroke', () => {
          setHasDrawn(true);
        });
      }
    }, 100);

    return () => {
      clearTimeout(timer);
      if (padRef.current) padRef.current.off();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleClear = () => {
    if (padRef.current) {
      padRef.current.clear();
      setHasDrawn(false);
    }
  };

  const commitSignature = (keepOpen = false) => {
    if (!padRef.current || padRef.current.isEmpty()) {
      alert('Please provide a signature before confirming.');
      return;
    }
    if (!name.trim()) {
      alert('Please select or enter the signer name.');
      return;
    }
    if (signerType === 'subcontractor' && !subcontractorCompany.trim()) {
      alert('Please select or enter the Sub-Contractor Company name.');
      return;
    }

    const dataUrl = padRef.current.toDataURL('image/png');
    const orgName =
      signerType === 'subcontractor'
        ? subcontractorCompany.trim()
        : signerType === 'client'
          ? clientCompany.trim() || null
          : null;

    onSave(
      {
        signatureData: dataUrl,
        signerName: name.trim(),
        signerType,
        subcontractorCompany: orgName
      },
      { keepOpen }
    );

    if (keepOpen) {
      setAddedFeedback(`Added signature for ${name.trim()}. Ready for next signer.`);
      setName('');
      setSearchQuery('');
      handleClear();
    } else {
      onClose();
    }
  };

  const filteredWorkers = workers.filter((w) => {
    if (!searchQuery.trim()) return true;
    const fullName = `${w.first_name || ''} ${w.last_name || ''}`.toLowerCase();
    return (
      fullName.includes(searchQuery.toLowerCase()) ||
      (w.email || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (w.job_title || '').toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  const filteredClients = clients.filter((c) =>
    !companySearch.trim() ? true : String(c).toLowerCase().includes(companySearch.toLowerCase())
  );

  const filteredVendors = vendors.filter((v) => {
    const vName = typeof v === 'string' ? v : v.company_name || v.name || '';
    return !companySearch.trim() ? true : vName.toLowerCase().includes(companySearch.toLowerCase());
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="relative w-full max-w-xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden flex flex-col my-6">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 bg-white">
          <div className="flex items-center space-x-2">
            <PenTool className="w-4 h-4 text-orange-500" />
            <h3 className="font-bold text-slate-900 text-sm">{title}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-3.5 max-h-[78vh] overflow-y-auto">
          {addedFeedback && (
            <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{addedFeedback}</span>
            </div>
          )}

          {/* Signer Type Selector */}
          {allowSignerType && (
            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1.5">
                Who Is Signing? *
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSignerType('worker');
                    setCompanySearch('');
                  }}
                  className={`py-2 px-2 rounded text-xs font-semibold border flex items-center justify-center gap-1 cursor-pointer transition ${
                    signerType === 'worker'
                      ? 'bg-orange-50 border-orange-400 text-orange-900 font-bold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Company Listing</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSignerType('client');
                    setName('');
                    setCompanySearch('');
                  }}
                  className={`py-2 px-2 rounded text-xs font-semibold border flex items-center justify-center gap-1 cursor-pointer transition ${
                    signerType === 'client'
                      ? 'bg-orange-50 border-orange-400 text-orange-900 font-bold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Client Rep</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSignerType('subcontractor');
                    setName('');
                    setCompanySearch('');
                  }}
                  className={`py-2 px-2 rounded text-xs font-semibold border flex items-center justify-center gap-1 cursor-pointer transition ${
                    signerType === 'subcontractor'
                      ? 'bg-orange-50 border-orange-400 text-orange-900 font-bold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Briefcase className="w-3.5 h-3.5" />
                  <span>Sub-Contractor</span>
                </button>
              </div>
            </div>
          )}

          {/* Company Workers Listing Picker */}
          {signerType === 'worker' && workers.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-700 uppercase">
                  Select From Company Listings ({workers.length})
                </span>
                <div className="relative w-48">
                  <Search className="w-3 h-3 absolute left-2 top-2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter workers..."
                    className="w-full pl-6 pr-2 py-1 bg-white border border-slate-200 rounded text-[11px]"
                  />
                </div>
              </div>
              <div className="max-h-32 overflow-y-auto bg-white border border-slate-200 rounded divide-y divide-slate-100">
                {filteredWorkers.length === 0 ? (
                  <div className="p-2.5 text-center text-[11px] text-slate-400">
                    No company workers match &quot;{searchQuery}&quot;
                  </div>
                ) : (
                  filteredWorkers.map((w) => {
                    const fullName = `${w.first_name || ''} ${w.last_name || ''}`.trim() || w.email;
                    const isSelected = name === fullName;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setName(fullName)}
                        className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between cursor-pointer ${
                          isSelected ? 'bg-orange-50 text-orange-900 font-bold' : 'hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <span className="truncate">{fullName}</span>
                        <span className="text-[10px] text-slate-400 ml-2 shrink-0">
                          {w.job_title || w.role || w.email}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Client Listings Picker */}
          {signerType === 'client' && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 uppercase">
                Client Organization (Select from Clients or Enter)
              </label>
              {clients.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2 space-y-1.5">
                  <div className="relative">
                    <Search className="w-3 h-3 absolute left-2.5 top-2 text-slate-400" />
                    <input
                      type="text"
                      value={companySearch}
                      onChange={(e) => setCompanySearch(e.target.value)}
                      placeholder="Filter client listings..."
                      className="w-full pl-7 pr-2 py-1 bg-white border border-slate-200 rounded text-[11px]"
                    />
                  </div>
                  <div className="max-h-28 overflow-y-auto bg-white border border-slate-200 rounded divide-y divide-slate-100">
                    {filteredClients.map((cl) => (
                      <button
                        key={cl}
                        type="button"
                        onClick={() => setClientCompany(cl)}
                        className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between cursor-pointer ${
                          clientCompany === cl
                            ? 'bg-orange-50 text-orange-900 font-bold'
                            : 'hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <span>{cl}</span>
                        <span className="text-[10px] text-slate-400">Client</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <input
                type="text"
                value={clientCompany}
                onChange={(e) => setClientCompany(e.target.value)}
                placeholder="e.g. CNRL, Suncor, TC Energy, PCL Construction"
                className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-slate-900 text-xs focus:ring-1 focus:ring-orange-500"
              />
            </div>
          )}

          {/* Subcontractor / Vendor Listings Picker */}
          {signerType === 'subcontractor' && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 uppercase">
                Sub-Contractor / Vendor Company *
              </label>
              {vendors.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2 space-y-1.5">
                  <div className="max-h-28 overflow-y-auto bg-white border border-slate-200 rounded divide-y divide-slate-100">
                    {filteredVendors.map((v, idx) => {
                      const vName = typeof v === 'string' ? v : v.company_name || v.name || '';
                      return (
                        <button
                          key={v.id || idx}
                          type="button"
                          onClick={() => {
                            setSubcontractorCompany(vName);
                            if (v.contact_name && !name) setName(v.contact_name);
                          }}
                          className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between cursor-pointer ${
                            subcontractorCompany === vName
                              ? 'bg-orange-50 text-orange-900 font-bold'
                              : 'hover:bg-slate-50 text-slate-800'
                          }`}
                        >
                          <span>{vName}</span>
                          {v.contact_name && (
                            <span className="text-[10px] text-slate-400">{v.contact_name}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <input
                type="text"
                value={subcontractorCompany}
                onChange={(e) => setSubcontractorCompany(e.target.value)}
                placeholder="e.g. Apex Welding & Pipe Services"
                required
                className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-slate-900 text-xs focus:ring-1 focus:ring-orange-500"
              />
            </div>
          )}

          {/* Printed Signer Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Printed Signer Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                signerType === 'client'
                  ? 'Enter Client Representative full name...'
                  : 'Select from listing above or type full name...'
              }
              required
              className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-slate-900 text-xs focus:ring-1 focus:ring-orange-500"
            />
          </div>

          {/* Canvas */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700 uppercase">
                Sign With Finger or Stylus *
              </label>
              <button
                type="button"
                onClick={handleClear}
                className="flex items-center space-x-1 text-xs text-orange-600 hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear</span>
              </button>
            </div>

            <div className="relative border border-slate-300 rounded overflow-hidden bg-white shadow-inner">
              <canvas
                ref={canvasRef}
                className="w-full h-36 signature-canvas touch-none"
              />
              {!hasDrawn && (
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <p className="text-slate-300 text-xs select-none">Draw Signature Here</p>
                </div>
              )}
            </div>
          </div>

          <p className="text-[11px] text-slate-400 leading-tight">
            By clicking Confirm, you verify that you have inspected the safety protocols and authorize your digital signature stamp.
          </p>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 px-5 py-3 border-t border-slate-100 bg-slate-50">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 transition cursor-pointer"
          >
            Cancel
          </button>
          {allowAddAnother && (
            <button
              type="button"
              onClick={() => commitSignature(true)}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Save &amp; Add Another</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => commitSignature(false)}
            className="px-4 py-1.5 text-xs font-bold text-slate-950 bg-orange-500 hover:bg-orange-400 rounded transition cursor-pointer shadow-xs"
          >
            Confirm &amp; Save Signature
          </button>
        </div>
      </div>
    </div>
  );
}

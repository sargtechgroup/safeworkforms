import React, { useRef, useEffect, useState } from 'react';
import SignaturePad from 'signature_pad';
import { X, RotateCcw, Check, PenTool, Search, User, Building2, Briefcase } from 'lucide-react';

export default function SignatureModal({
  isOpen,
  onClose,
  onSave,
  title = 'Affix Safety Signature',
  signerName = '',
  workers = [],
  allowSignerType = true
}) {
  const canvasRef = useRef(null);
  const padRef = useRef(null);

  const [name, setName] = useState(signerName);
  const [signerType, setSignerType] = useState('worker'); // 'worker' | 'subcontractor' | 'client'
  const [subcontractorCompany, setSubcontractorCompany] = useState('');
  const [hasDrawn, setHasDrawn] = useState(false);

  // Search typeahead state
  const [searchQuery, setSearchQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);

  useEffect(() => {
    if (signerName) setName(signerName);
  }, [signerName]);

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

  const handleConfirm = () => {
    if (!padRef.current || padRef.current.isEmpty()) {
      alert('Please provide your touch signature before confirming.');
      return;
    }
    if (!name.trim()) {
      alert('Please enter or select the signer name.');
      return;
    }
    if (signerType === 'subcontractor' && !subcontractorCompany.trim()) {
      alert('Please specify the Sub-Contractor Company name.');
      return;
    }

    const dataUrl = padRef.current.toDataURL('image/png');
    onSave({
      signatureData: dataUrl,
      signerName: name.trim(),
      signerType,
      subcontractorCompany: signerType === 'subcontractor' ? subcontractorCompany.trim() : null
    });
    onClose();
  };

  const filteredWorkers = workers.filter((w) => {
    if (!searchQuery.trim()) return true;
    const fullName = `${w.first_name || ''} ${w.last_name || ''}`.toLowerCase();
    return fullName.includes(searchQuery.toLowerCase()) || w.email?.toLowerCase().includes(searchQuery.toLowerCase());
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="relative w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden flex flex-col my-8">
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
        <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
          {/* Signer Type Selector */}
          {allowSignerType && (
            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1.5">
                Signer Role / Category *
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setSignerType('worker')}
                  className={`py-1.5 px-2 rounded text-xs font-semibold border flex items-center justify-center gap-1 cursor-pointer transition ${
                    signerType === 'worker'
                      ? 'bg-orange-50 border-orange-400 text-orange-900 font-bold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <User className="w-3 h-3" />
                  <span>Worker</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSignerType('subcontractor')}
                  className={`py-1.5 px-2 rounded text-xs font-semibold border flex items-center justify-center gap-1 cursor-pointer transition ${
                    signerType === 'subcontractor'
                      ? 'bg-orange-50 border-orange-400 text-orange-900 font-bold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Briefcase className="w-3 h-3" />
                  <span>Sub-Contractor</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSignerType('client')}
                  className={`py-1.5 px-2 rounded text-xs font-semibold border flex items-center justify-center gap-1 cursor-pointer transition ${
                    signerType === 'client'
                      ? 'bg-orange-50 border-orange-400 text-orange-900 font-bold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Building2 className="w-3 h-3" />
                  <span>Client Rep</span>
                </button>
              </div>
            </div>
          )}

          {/* Subcontractor Company Name */}
          {signerType === 'subcontractor' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Sub-Contractor Company Name *
              </label>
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

          {/* Worker Search / Typeahead */}
          <div className="relative">
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Printed Signer Name *
            </label>
            <div className="relative">
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSearchQuery(e.target.value);
                  setDropdownOpen(true);
                }}
                onFocus={() => setDropdownOpen(true)}
                placeholder="Type or search worker name..."
                required
                className="w-full pl-3 pr-8 py-1.5 bg-white border border-slate-300 rounded text-slate-900 text-xs focus:ring-1 focus:ring-orange-500"
              />
              <Search className="w-3.5 h-3.5 absolute right-2.5 top-2 text-slate-400 pointer-events-none" />
            </div>

            {/* Quick Autocomplete dropdown for workers */}
            {dropdownOpen && workers.length > 0 && searchQuery && (
              <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-md shadow-lg max-h-40 overflow-y-auto z-50 divide-y divide-slate-100">
                {filteredWorkers.map((w) => {
                  const fullName = `${w.first_name} ${w.last_name}`;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        setName(fullName);
                        setDropdownOpen(false);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs hover:bg-slate-50 flex items-center justify-between text-slate-800"
                    >
                      <span className="font-semibold">{fullName}</span>
                      <span className="text-[10px] text-slate-400">{w.email}</span>
                    </button>
                  );
                })}
              </div>
            )}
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
                className="w-full h-40 signature-canvas touch-none"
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
        <div className="flex items-center justify-end space-x-2 px-5 py-3 border-t border-slate-100 bg-slate-50">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-4 py-1.5 text-xs font-bold text-slate-950 bg-orange-500 hover:bg-orange-400 rounded transition cursor-pointer shadow-xs"
          >
            Confirm & Save Signature
          </button>
        </div>
      </div>
    </div>
  );
}

import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import SignaturePad from 'signature_pad';
import {
  ShieldCheck,
  CheckCircle2,
  Calendar,
  Building2,
  MapPin,
  PenTool,
  RotateCcw,
  Eye,
  Loader2,
  User,
  Briefcase
} from 'lucide-react';
import DocumentViewer from '../components/DocumentViewer';

export default function RemoteSign() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Signer form state
  const [signerName, setSignerName] = useState('');
  const [signerType, setSignerType] = useState('client'); // 'client' | 'subcontractor' | 'worker'
  const [subcontractorCompany, setSubcontractorCompany] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [signedResult, setSignedResult] = useState(null);

  const canvasRef = useRef(null);
  const padRef = useRef(null);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [viewingPdf, setViewingPdf] = useState(null);

  useEffect(() => {
    fetch(`/api/forms/remote/${token}`)
      .then((res) => {
        if (!res.ok) throw new Error('Remote signing link is invalid or expired');
        return res.json();
      })
      .then((d) => setData(d))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token]);

  useEffect(() => {
    if (!data || signedResult) return;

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

        padRef.current.addEventListener('endStroke', () => setHasDrawn(true));
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      if (padRef.current) padRef.current.off();
    };
  }, [data, signedResult]);

  const handleClear = () => {
    if (padRef.current) {
      padRef.current.clear();
      setHasDrawn(false);
    }
  };

  const handleSignSubmit = async (e) => {
    e.preventDefault();
    if (!signerName.trim()) {
      alert('Please enter your printed legal name.');
      return;
    }
    if (!padRef.current || padRef.current.isEmpty()) {
      alert('Please draw your signature in the signature area.');
      return;
    }
    if (signerType === 'subcontractor' && !subcontractorCompany.trim()) {
      alert('Please specify your Sub-Contractor company name.');
      return;
    }

    const signatureData = padRef.current.toDataURL('image/png');

    setSubmitting(true);
    try {
      const res = await fetch(`/api/forms/remote/${token}/sign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          signerName: signerName.trim(),
          signerType,
          subcontractorCompany: signerType === 'subcontractor' ? subcontractorCompany.trim() : null,
          signatureData
        })
      });

      const resData = await res.json();
      if (res.ok) {
        setSignedResult(resData.pdfPath);
      } else {
        alert(resData.error || 'Failed to record remote signature');
      }
    } catch (err) {
      alert('Error submitting signature: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f5f7] text-slate-500 space-x-2">
        <Loader2 className="w-6 h-6 animate-spin text-orange-500" />
        <span className="text-sm font-medium">Loading remote safety document...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f5f7] p-4">
        <div className="bg-white border border-slate-200 rounded-lg p-8 max-w-md w-full text-center space-y-3 shadow-sm">
          <ShieldCheck className="w-10 h-10 text-slate-400 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">Document Link Unavailable</h2>
          <p className="text-xs text-slate-500">{error || 'This remote signing link is expired or invalid.'}</p>
        </div>
      </div>
    );
  }

  if (signedResult) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f5f7] p-4">
        <div className="bg-white border border-slate-200 rounded-lg p-8 max-w-md w-full text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 bg-green-100 text-green-700 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Signature Affixed Successfully</h2>
            <p className="text-xs text-slate-500 mt-1">
              Thank you, {signerName}. Your digital signature has been stamped onto the official safety record.
            </p>
          </div>

          <button
            onClick={() => setViewingPdf({ file_path: signedResult, title: data.formTitle, original_name: `${data.formTitle}.pdf` })}
            className="w-full py-2.5 bg-green-600 hover:bg-green-700 text-white font-bold rounded text-xs cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
          >
            <Eye className="w-4 h-4" />
            <span>View Stamped PDF Record</span>
          </button>

          <DocumentViewer
            isOpen={!!viewingPdf}
            onClose={() => setViewingPdf(null)}
            document={viewingPdf}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f5f7] py-6 px-4">
      <div className="max-w-2xl mx-auto space-y-4">
        {/* Header Bar */}
        <div className="bg-orange-500 text-slate-950 px-5 py-3 rounded-lg shadow-xs flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-5 h-5 text-slate-950 fill-slate-950/20" />
            <span className="font-extrabold text-sm tracking-wide">Safety Site Docs</span>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider bg-orange-600/30 px-2 py-0.5 rounded">
            Remote Sign Portal
          </span>
        </div>

        {/* Document Information Card */}
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100">
            <h1 className="text-sm font-bold text-slate-900">{data.formTitle}</h1>
            <p className="text-xs text-slate-500 mt-0.5">Please review the safety verification responses below and affix your signature.</p>
          </div>

          <div className="divide-y divide-slate-100 text-xs px-5 py-1">
            <div className="py-2.5 flex items-center space-x-2 text-slate-700 font-medium">
              <Building2 className="w-4 h-4 text-slate-400" />
              <span>{data.companyName}</span>
            </div>
            <div className="py-2.5 flex items-center space-x-2 text-slate-700 font-medium">
              <MapPin className="w-4 h-4 text-slate-400" />
              <span>#{data.jobNumber} - {data.jobTitle || 'Active Site'}</span>
            </div>
            <div className="py-2.5 flex items-center space-x-2 text-slate-700 font-medium">
              <Calendar className="w-4 h-4 text-slate-400" />
              <span>Submitted on {new Date(data.submittedAt).toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Responses Review Card */}
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs p-5 space-y-3">
          <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
            Safety Inspection Responses ({data.responses.length})
          </h2>
          <div className="divide-y divide-slate-100 border border-slate-100 rounded">
            {data.responses.map((item, i) => (
              <div key={i} className="p-3 text-xs flex items-center justify-between">
                <span className="text-slate-800 font-medium">{item.label}</span>
                <span className={`font-bold uppercase text-[11px] ${
                  item.value === 'PASS' || item.value === true
                    ? 'text-green-600'
                    : item.value === 'FAIL' || item.value === false
                    ? 'text-rose-600'
                    : 'text-slate-600'
                }`}>
                  {String(item.value ?? 'N/A')}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Existing Signatures Card */}
        {data.signatures && data.signatures.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs p-5 space-y-2">
            <h3 className="text-xs font-bold text-slate-900 uppercase">
              Current Signatures on File ({data.signatures.length})
            </h3>
            <div className="divide-y divide-slate-100">
              {data.signatures.map((sig) => (
                <div key={sig.id} className="py-2 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold text-slate-900">{sig.signer_name}</span>
                    <span className="text-[10px] text-slate-400 ml-2">({sig.signer_type})</span>
                  </div>
                  <span className="text-[10px] text-slate-400">{new Date(sig.signed_at).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Remote Signature Form */}
        <form onSubmit={handleSignSubmit} className="bg-white border border-slate-200 rounded-lg shadow-2xs p-5 space-y-3.5">
          <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
            <PenTool className="w-4 h-4 text-orange-500" />
            <span>Affix Your Remote Signature</span>
          </h2>

          {/* Role selector */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
              Your Role / Capacity *
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setSignerType('client')}
                className={`py-1.5 text-xs font-semibold rounded border cursor-pointer ${
                  signerType === 'client' ? 'bg-orange-50 border-orange-400 text-orange-900 font-bold' : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                Client Rep
              </button>
              <button
                type="button"
                onClick={() => setSignerType('subcontractor')}
                className={`py-1.5 text-xs font-semibold rounded border cursor-pointer ${
                  signerType === 'subcontractor' ? 'bg-orange-50 border-orange-400 text-orange-900 font-bold' : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                Sub-Contractor
              </button>
              <button
                type="button"
                onClick={() => setSignerType('worker')}
                className={`py-1.5 text-xs font-semibold rounded border cursor-pointer ${
                  signerType === 'worker' ? 'bg-orange-50 border-orange-400 text-orange-900 font-bold' : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                Worker
              </button>
            </div>
          </div>

          {signerType === 'subcontractor' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Sub-Contractor Company Name *</label>
              <input
                type="text"
                value={subcontractorCompany}
                onChange={(e) => setSubcontractorCompany(e.target.value)}
                placeholder="e.g. Apex Piping & Testing Inc."
                required
                className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:ring-1 focus:ring-orange-500"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Full Legal Printed Name *</label>
            <input
              type="text"
              value={signerName}
              onChange={(e) => setSignerName(e.target.value)}
              placeholder="e.g. Johnathan Smith"
              required
              className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:ring-1 focus:ring-orange-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700 uppercase">Draw Digital Signature with Finger / Touch *</label>
              <button
                type="button"
                onClick={handleClear}
                className="text-xs text-orange-600 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear</span>
              </button>
            </div>

            <div className="border border-slate-300 rounded overflow-hidden bg-white shadow-inner">
              <canvas ref={canvasRef} className="w-full h-40 signature-canvas touch-none" />
              {!hasDrawn && (
                <div className="text-center text-slate-300 text-xs py-2 select-none -mt-20 pointer-events-none">
                  Sign with finger or stylus here
                </div>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 bg-green-600 hover:bg-green-700 text-white font-extrabold rounded text-xs uppercase tracking-wide cursor-pointer shadow-xs disabled:opacity-50"
          >
            {submitting ? 'Stamping & Recording Signature...' : 'Confirm & Sign Remotely'}
          </button>
        </form>
      </div>
    </div>
  );
}

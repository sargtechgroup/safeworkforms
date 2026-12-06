import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Type,
  Check,
  Trash2,
  Loader2,
  FileText,
  CheckCircle2
} from 'lucide-react';

export default function FillablePdfModal({
  isOpen,
  onClose,
  doc,
  token,
  annotations,
  setAnnotations,
  fieldValues,
  setFieldValues
}) {
  const [pageCount, setPageCount] = useState(1);
  const [nativeFields, setNativeFields] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageImages, setPageImages] = useState({});
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [loadingPage, setLoadingPage] = useState(false);
  const [error, setError] = useState('');

  const [tool, setTool] = useState('text'); // 'text' | 'check'
  const [fontSize, setFontSize] = useState(10);
  const [activeId, setActiveId] = useState(null);

  const pageContainerRef = useRef(null);
  const dragRef = useRef(null);

  // Load PDF metadata (page count & native AcroForm fields)
  useEffect(() => {
    if (!isOpen || !doc?.id || !token) return;
    setLoadingMeta(true);
    setError('');
    setCurrentPage(1);

    fetch(`/api/documents/${doc.id}/pdf-meta`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(async (res) => {
        if (!res.ok) {
          const t = await res.text();
          let msg = 'Could not load PDF metadata';
          try {
            msg = JSON.parse(t).error || msg;
          } catch {
            if (res.status === 404) msg = 'PDF editor route not found (404). Please restart the backend server.';
          }
          throw new Error(msg);
        }
        return res.json();
      })
      .then((data) => {
        setPageCount(data.pageCount || 1);
        setNativeFields(data.fields || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoadingMeta(false));
  }, [isOpen, doc?.id, token]);

  // Load current page PNG image
  useEffect(() => {
    if (!isOpen || !doc?.id || !token) return;
    if (pageImages[currentPage]) return;

    let cancelled = false;
    setLoadingPage(true);

    fetch(`/api/documents/${doc.id}/page-image/${currentPage}`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => {
        if (!res.ok) throw new Error('Failed to render PDF page');
        return res.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        const url = URL.createObjectURL(blob);
        setPageImages((prev) => ({ ...prev, [currentPage]: url }));
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoadingPage(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, doc?.id, currentPage, token, pageImages]);

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      Object.values(pageImages).forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  if (!isOpen || !doc) return null;

  const pageIndex = currentPage - 1;
  const pageAnnotations = annotations.filter((a) => a.pageIndex === pageIndex);

  const handlePageClick = (e) => {
    if (e.target.closest('[data-annotation-item="true"]')) return;
    const rect = pageContainerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;

    const xPct = Math.max(0.01, Math.min(0.95, (e.clientX - rect.left) / rect.width));
    const yPct = Math.max(0.01, Math.min(0.96, (e.clientY - rect.top) / rect.height));

    const newId = `ann_${Date.now()}_${Math.round(Math.random() * 10000)}`;
    const newAnn = {
      id: newId,
      pageIndex,
      xPct,
      yPct,
      text: tool === 'check' ? 'X' : '',
      fontSize: tool === 'check' ? Math.max(12, fontSize) : fontSize
    };
    setAnnotations((prev) => [...prev, newAnn]);
    setActiveId(newId);
  };

  const updateAnnotation = (id, patch) => {
    setAnnotations((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  const removeAnnotation = (id) => {
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
    if (activeId === id) setActiveId(null);
  };

  const handlePointerDownDrag = (e, ann) => {
    e.stopPropagation();
    const rect = pageContainerRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = {
      id: ann.id,
      rect,
      offsetX: e.clientX - (rect.left + ann.xPct * rect.width),
      offsetY: e.clientY - (rect.top + ann.yPct * rect.height)
    };

    const onMove = (moveEvent) => {
      if (!dragRef.current) return;
      const { id, rect: r, offsetX, offsetY } = dragRef.current;
      const nextX = Math.max(0.01, Math.min(0.95, (moveEvent.clientX - r.left - offsetX) / r.width));
      const nextY = Math.max(0.01, Math.min(0.96, (moveEvent.clientY - r.top - offsetY) / r.height));
      updateAnnotation(id, { xPct: nextX, yPct: nextY });
    };

    const onUp = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const filledCount =
    annotations.filter((a) => String(a.text || '').trim().length > 0).length +
    Object.values(fieldValues || {}).filter((v) => v !== '' && v !== false && v !== null && v !== undefined).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-5xl h-[92vh] shadow-2xl flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="px-4 py-3 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-amber-500 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                Fill Out PDF: {doc.title}
              </h3>
              <p className="text-[11px] text-slate-500">
                Click anywhere on the document (such as table cells or blank lines) to type text or place a check.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded text-xs transition cursor-pointer inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Done &amp; Apply ({filledCount})</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Interactive Toolbar */}
        <div className="px-4 py-2 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border border-slate-300 bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => setTool('text')}
                className={`px-2.5 py-1 font-semibold flex items-center gap-1 cursor-pointer ${
                  tool === 'text' ? 'bg-amber-500 text-slate-950' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Type className="w-3.5 h-3.5" />
                <span>Text Box</span>
              </button>
              <button
                type="button"
                onClick={() => setTool('check')}
                className={`px-2.5 py-1 font-semibold flex items-center gap-1 cursor-pointer border-l border-slate-300 ${
                  tool === 'check' ? 'bg-amber-500 text-slate-950' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>Checkmark</span>
              </button>
            </div>

            <select
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="px-2 py-1 bg-white border border-slate-300 rounded text-xs text-slate-700"
              title="Font size"
            >
              <option value={8}>Small (8pt)</option>
              <option value={10}>Normal (10pt)</option>
              <option value={12}>Medium (12pt)</option>
              <option value={14}>Large (14pt)</option>
            </select>

            {pageAnnotations.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setAnnotations((prev) => prev.filter((a) => a.pageIndex !== pageIndex))
                }
                className="px-2 py-1 text-rose-600 hover:bg-rose-50 rounded font-medium cursor-pointer flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Page</span>
              </button>
            )}
          </div>

          {/* Page Navigation */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1 bg-white border border-slate-300 rounded disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-semibold text-slate-700">
              Page {currentPage} of {pageCount}
            </span>
            <button
              type="button"
              disabled={currentPage >= pageCount}
              onClick={() => setCurrentPage((p) => Math.min(pageCount, p + 1))}
              className="p-1 bg-white border border-slate-300 rounded disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Native AcroForm Fields (if PDF has embedded form fields) */}
        {nativeFields.length > 0 && (
          <div className="px-4 py-2.5 bg-sky-50/70 border-b border-sky-200 max-h-40 overflow-y-auto">
            <p className="text-[11px] font-bold text-sky-900 uppercase mb-2">
              Detected PDF Form Fields ({nativeFields.length})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {nativeFields.map((f) => (
                <div key={f.name} className="text-xs">
                  <label className="block text-[10px] font-semibold text-slate-600 truncate mb-0.5">
                    {f.name}
                  </label>
                  {f.type === 'checkbox' ? (
                    <label className="inline-flex items-center gap-1.5 text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(fieldValues[f.name] ?? f.value)}
                        onChange={(e) =>
                          setFieldValues((prev) => ({ ...prev, [f.name]: e.target.checked }))
                        }
                        className="rounded border-slate-300 text-amber-500"
                      />
                      <span>Checked</span>
                    </label>
                  ) : f.type === 'select' && f.options?.length > 0 ? (
                    <select
                      value={fieldValues[f.name] ?? f.value ?? ''}
                      onChange={(e) =>
                        setFieldValues((prev) => ({ ...prev, [f.name]: e.target.value }))
                      }
                      className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs"
                    >
                      <option value="">Select...</option>
                      {f.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={fieldValues[f.name] ?? f.value ?? ''}
                      onChange={(e) =>
                        setFieldValues((prev) => ({ ...prev, [f.name]: e.target.value }))
                      }
                      className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PDF Page Canvas + Interactive Overlays */}
        <div className="flex-1 bg-slate-200/80 overflow-auto p-3 sm:p-6 flex justify-center items-start">
          {error ? (
            <div className="bg-white border border-rose-200 text-rose-700 rounded-lg p-6 text-xs max-w-md text-center my-8">
              {error}
            </div>
          ) : loadingMeta || loadingPage || !pageImages[currentPage] ? (
            <div className="flex items-center gap-2 text-slate-500 text-xs my-16">
              <Loader2 className="w-5 h-5 animate-spin text-amber-500" />
              <span>Rendering page {currentPage}...</span>
            </div>
          ) : (
            <div
              ref={pageContainerRef}
              onClick={handlePageClick}
              className="relative bg-white shadow-lg border border-slate-300 max-w-4xl w-full cursor-crosshair select-none"
            >
              <img
                src={pageImages[currentPage]}
                alt={`Page ${currentPage}`}
                draggable={false}
                className="w-full h-auto block pointer-events-none"
              />

              {/* Placed Text / Checkmark Boxes */}
              {pageAnnotations.map((ann) => (
                <div
                  key={ann.id}
                  data-annotation-item="true"
                  style={{
                    left: `${ann.xPct * 100}%`,
                    top: `${ann.yPct * 100}%`
                  }}
                  className="absolute z-10 group"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveId(ann.id);
                  }}
                >
                  <div className="flex items-center gap-0.5 bg-blue-50/90 border border-blue-400 rounded px-1 py-0.5 shadow-xs">
                    <span
                      onPointerDown={(e) => handlePointerDownDrag(e, ann)}
                      className="cursor-move text-blue-400 hover:text-blue-700 text-[10px] px-0.5 select-none"
                      title="Drag to reposition"
                    >
                      ⋮⋮
                    </span>
                    <input
                      type="text"
                      autoFocus={activeId === ann.id}
                      value={ann.text}
                      onChange={(e) => updateAnnotation(ann.id, { text: e.target.value })}
                      placeholder="Type here..."
                      style={{ fontSize: `${Math.max(10, ann.fontSize + 1)}px` }}
                      className="bg-transparent text-blue-950 font-semibold focus:outline-none min-w-[70px] w-36 sm:w-44"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeAnnotation(ann.id);
                      }}
                      className="text-slate-400 hover:text-rose-600 p-0.5 cursor-pointer"
                      title="Remove"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

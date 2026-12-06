import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Pencil, Type, Undo2, RotateCcw, Check, X, Trash2, Image as ImageIcon } from 'lucide-react';

const COLORS = [
  { label: 'Blue', value: '#2563eb' },
  { label: 'Red', value: '#dc2626' },
  { label: 'Black', value: '#0f172a' },
  { label: 'Green', value: '#16a34a' },
  { label: 'Orange', value: '#ea580c' }
];

const SIZES = [
  { label: 'S', pen: 2.5, font: 18 },
  { label: 'M', pen: 4.5, font: 24 },
  { label: 'L', pen: 7.5, font: 32 }
];

export default function EditableImageField({
  baseImageUrl = null,
  value = '',
  onChange,
  readOnly = false,
  label = 'Editable Image'
}) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [tool, setTool] = useState('pen'); // 'pen' | 'text'
  const [color, setColor] = useState('#2563eb');
  const [sizeIdx, setSizeIdx] = useState(1);

  // Canvas & image natural dimensions (scaled to max 1200px wide)
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 500 });
  const [workingBaseSrc, setWorkingBaseSrc] = useState(null);
  const [strokes, setStrokes] = useState([]); // [{ color, width, points: [{x, y}] }]
  const [textItems, setTextItems] = useState([]); // [{ id, x, y, text, color, fontSize }]
  const [history, setHistory] = useState([]); // [{ kind: 'stroke' | 'text', id? }]
  const [activeTextInput, setActiveTextInput] = useState(null); // { x, y, text }
  const [draggingTextId, setDraggingTextId] = useState(null);
  const [saving, setSaving] = useState(false);

  const canvasRef = useRef(null);
  const bgImageRef = useRef(null);
  const isDrawingRef = useRef(false);
  const currentStrokeRef = useRef(null);
  const textInputRef = useRef(null);

  const isAnnotated = typeof value === 'string' && value.startsWith('data:image/');
  const displaySrc = isAnnotated ? value : baseImageUrl;

  const openEditor = () => {
    if (readOnly || !displaySrc) return;
    setWorkingBaseSrc(displaySrc);
    setStrokes([]);
    setTextItems([]);
    setHistory([]);
    setActiveTextInput(null);
    setTool('pen');
    setEditorOpen(true);
  };

  // Load the working base image into an HTMLImageElement whenever the editor opens or resets
  useEffect(() => {
    if (!editorOpen || !workingBaseSrc) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      bgImageRef.current = img;
      const maxW = 1200;
      const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
      const w = Math.max(200, Math.round(img.naturalWidth * scale));
      const h = Math.max(150, Math.round(img.naturalHeight * scale));
      setCanvasSize({ width: w, height: h });
    };
    img.src = workingBaseSrc;
  }, [editorOpen, workingBaseSrc]);

  // Redraw canvas whenever image, strokes, or canvasSize changes
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const img = bgImageRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    // Draw saved strokes
    const allStrokes = currentStrokeRef.current ? [...strokes, currentStrokeRef.current] : strokes;
    for (const s of allStrokes) {
      if (!s.points || s.points.length === 0) continue;
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (s.points.length === 1) {
        ctx.fillStyle = s.color;
        ctx.arc(s.points[0].x, s.points[0].y, s.width / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.moveTo(s.points[0].x, s.points[0].y);
        for (let i = 1; i < s.points.length; i++) {
          ctx.lineTo(s.points[i].x, s.points[i].y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }, [strokes]);

  useEffect(() => {
    if (editorOpen) {
      redrawCanvas();
    }
  }, [editorOpen, canvasSize, strokes, redrawCanvas]);

  useEffect(() => {
    if (activeTextInput && textInputRef.current) {
      textInputRef.current.focus();
    }
  }, [activeTextInput]);

  const getCanvasPoint = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  };

  const commitActiveText = () => {
    if (!activeTextInput) return;
    const trimmed = activeTextInput.text.trim();
    if (trimmed) {
      const id = `txt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newItem = {
        id,
        x: activeTextInput.x,
        y: activeTextInput.y,
        text: trimmed,
        color,
        fontSize: SIZES[sizeIdx].font
      };
      setTextItems((prev) => [...prev, newItem]);
      setHistory((prev) => [...prev, { kind: 'text', id }]);
    }
    setActiveTextInput(null);
  };

  const handlePointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    const pt = getCanvasPoint(e);

    if (tool === 'text') {
      if (activeTextInput) {
        commitActiveText();
      }
      setActiveTextInput({ x: pt.x, y: pt.y, text: '' });
      return;
    }

    // Pen tool
    if (activeTextInput) {
      commitActiveText();
    }
    e.currentTarget.setPointerCapture?.(e.pointerId);
    isDrawingRef.current = true;
    currentStrokeRef.current = {
      color,
      width: SIZES[sizeIdx].pen,
      points: [pt]
    };
    redrawCanvas();
  };

  const handlePointerMove = (e) => {
    if (draggingTextId) {
      const pt = getCanvasPoint(e);
      setTextItems((prev) =>
        prev.map((item) => (item.id === draggingTextId ? { ...item, x: pt.x, y: pt.y } : item))
      );
      return;
    }
    if (!isDrawingRef.current || !currentStrokeRef.current) return;
    const pt = getCanvasPoint(e);
    currentStrokeRef.current.points.push(pt);
    redrawCanvas();
  };

  const handlePointerUp = () => {
    if (draggingTextId) {
      setDraggingTextId(null);
      return;
    }
    if (!isDrawingRef.current || !currentStrokeRef.current) return;
    isDrawingRef.current = false;
    const finished = currentStrokeRef.current;
    currentStrokeRef.current = null;
    setStrokes((prev) => [...prev, finished]);
    setHistory((prev) => [...prev, { kind: 'stroke' }]);
  };

  const handleUndo = () => {
    if (activeTextInput) {
      setActiveTextInput(null);
      return;
    }
    if (history.length === 0) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    if (last.kind === 'stroke') {
      setStrokes((prev) => prev.slice(0, -1));
    } else if (last.kind === 'text') {
      setTextItems((prev) => prev.filter((t) => t.id !== last.id));
    }
  };

  const handleResetToOriginal = () => {
    if (!baseImageUrl) return;
    setStrokes([]);
    setTextItems([]);
    setHistory([]);
    setActiveTextInput(null);
    setWorkingBaseSrc(baseImageUrl);
  };

  const handleSaveAnnotations = () => {
    // Commit any active text first
    let finalTextItems = [...textItems];
    if (activeTextInput && activeTextInput.text.trim()) {
      finalTextItems.push({
        id: `txt_${Date.now()}`,
        x: activeTextInput.x,
        y: activeTextInput.y,
        text: activeTextInput.text.trim(),
        color,
        fontSize: SIZES[sizeIdx].font
      });
      setActiveTextInput(null);
    }

    const canvas = canvasRef.current;
    const img = bgImageRef.current;
    if (!canvas || !img) return;

    setSaving(true);
    try {
      const out = document.createElement('canvas');
      out.width = canvasSize.width;
      out.height = canvasSize.height;
      const ctx = out.getContext('2d');

      // 1. Base image
      ctx.drawImage(img, 0, 0, out.width, out.height);

      // 2. Strokes
      for (const s of strokes) {
        if (!s.points || s.points.length === 0) continue;
        ctx.save();
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        if (s.points.length === 1) {
          ctx.fillStyle = s.color;
          ctx.arc(s.points[0].x, s.points[0].y, s.width / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.moveTo(s.points[0].x, s.points[0].y);
          for (let i = 1; i < s.points.length; i++) {
            ctx.lineTo(s.points[i].x, s.points[i].y);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Text items
      for (const t of finalTextItems) {
        ctx.save();
        ctx.font = `bold ${t.fontSize}px sans-serif`;
        ctx.textBaseline = 'top';
        const lines = String(t.text).split('\n');
        const lineHeight = t.fontSize * 1.2;
        lines.forEach((line, idx) => {
          const ly = t.y + idx * lineHeight;
          // Crisp white halo so text stays legible over dark or dense text
          ctx.lineWidth = Math.max(3, t.fontSize * 0.18);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.strokeText(line, t.x, ly);
          ctx.fillStyle = t.color;
          ctx.fillText(line, t.x, ly);
        });
        ctx.restore();
      }

      const dataUrl = out.toDataURL('image/png');
      onChange?.(dataUrl);
      setEditorOpen(false);
    } finally {
      setSaving(false);
    }
  };

  if (!displaySrc) {
    return (
      <div className="px-4 py-6 bg-slate-50 border border-dashed border-slate-300 rounded-lg text-center text-xs text-slate-500 flex flex-col items-center gap-1.5">
        <ImageIcon className="w-5 h-5 text-slate-400" />
        <span>No image uploaded for this editable image field yet.</span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="relative inline-block max-w-full group">
        <img
          src={displaySrc}
          alt={label}
          onClick={!readOnly ? openEditor : undefined}
          className={`max-w-full max-h-[420px] rounded-lg border border-slate-200 bg-white object-contain ${
            !readOnly ? 'cursor-pointer hover:border-blue-400 transition-colors' : ''
          }`}
        />
        {!readOnly && (
          <button
            type="button"
            onClick={openEditor}
            title="Edit / Write on Image"
            className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-white hover:bg-blue-50 text-blue-600 shadow-md border border-slate-200 flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
          </button>
        )}
      </div>

      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          {isAnnotated ? (
            <>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold">
                <Check className="w-3 h-3" />
                Edited &amp; saved for this form
              </span>
              {baseImageUrl && (
                <button
                  type="button"
                  onClick={() => onChange?.('')}
                  className="text-slate-500 hover:text-red-600 font-semibold cursor-pointer"
                >
                  Revert to original
                </button>
              )}
            </>
          ) : (
            <span className="text-slate-400">
              Click the blue pencil icon to draw or write notes on this image.
            </span>
          )}
        </div>
      )}

      {/* Interactive Annotation Editor Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/75 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl max-h-[95vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 truncate">{label || 'Edit Image'}</h3>
                <p className="text-[11px] text-slate-500">
                  Draw freehand or switch to Text to type anywhere on the image. Changes save to this form.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200/70 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveAnnotations}
                  className="px-3.5 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{saving ? 'Saving...' : 'Save to Form'}</span>
                </button>
              </div>
            </div>

            {/* Toolbar */}
            <div className="px-4 py-2.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {/* Tool Switcher */}
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeTextInput) commitActiveText();
                      setTool('pen');
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      tool === 'pen' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Draw</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTool('text')}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      tool === 'text' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Type className="w-3.5 h-3.5" />
                    <span>Write Text</span>
                  </button>
                </div>

                {/* Color Swatches */}
                <div className="flex items-center gap-1.5 pl-1">
                  {COLORS.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      title={c.label}
                      onClick={() => setColor(c.value)}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                        color === c.value ? 'border-slate-900 scale-110' : 'border-white shadow-xs'
                      }`}
                      style={{ backgroundColor: c.value }}
                    />
                  ))}
                </div>

                {/* Size Selector */}
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 ml-1">
                  {SIZES.map((s, idx) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => setSizeIdx(idx)}
                      className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                        sizeIdx === idx ? 'bg-slate-800 text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Undo / Reset */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={history.length === 0 && !activeTextInput}
                  className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>Undo</span>
                </button>
                {baseImageUrl && (
                  <button
                    type="button"
                    onClick={handleResetToOriginal}
                    className="px-2.5 py-1 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-md flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Original</span>
                  </button>
                )}
              </div>
            </div>

            {/* Canvas Workspace */}
            <div className="flex-1 overflow-auto bg-slate-100 p-3 sm:p-5 flex items-center justify-center">
              <div
                className="relative inline-block shadow-md bg-white border border-slate-300 select-none"
                style={{ maxWidth: '100%' }}
              >
                <canvas
                  ref={canvasRef}
                  width={canvasSize.width}
                  height={canvasSize.height}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className={`block max-w-full max-h-[66vh] w-auto h-auto ${
                    tool === 'text' ? 'cursor-text' : 'cursor-crosshair'
                  }`}
                  style={{ touchAction: 'none' }}
                />

                {/* Placed Text Annotations (draggable + deletable before flattening) */}
                {textItems.map((item) => (
                  <div
                    key={item.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setDraggingTextId(item.id);
                    }}
                    style={{
                      left: `${(item.x / canvasSize.width) * 100}%`,
                      top: `${(item.y / canvasSize.height) * 100}%`,
                      color: item.color,
                      fontSize: `${Math.max(12, Math.round(item.fontSize * 0.72))}px`
                    }}
                    className="absolute group/txt font-bold leading-tight whitespace-pre bg-white/85 px-1.5 py-0.5 rounded border border-dashed border-blue-400 cursor-move shadow-xs"
                  >
                    <span>{item.text}</span>
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setTextItems((prev) => prev.filter((t) => t.id !== item.id));
                      }}
                      className="ml-1.5 inline-flex items-center justify-center w-4 h-4 rounded-full bg-red-500 text-white hover:bg-red-600 align-middle cursor-pointer"
                      title="Delete text"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}

                {/* Active Inline Text Input */}
                {activeTextInput && (
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    style={{
                      left: `${(activeTextInput.x / canvasSize.width) * 100}%`,
                      top: `${(activeTextInput.y / canvasSize.height) * 100}%`
                    }}
                    className="absolute z-10 flex items-center gap-1 bg-white rounded-md shadow-lg border-2 border-blue-500 p-1"
                  >
                    <input
                      ref={textInputRef}
                      type="text"
                      value={activeTextInput.text}
                      onChange={(e) => setActiveTextInput({ ...activeTextInput, text: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          commitActiveText();
                        } else if (e.key === 'Escape') {
                          setActiveTextInput(null);
                        }
                      }}
                      placeholder="Type text..."
                      style={{ color }}
                      className="text-xs font-bold px-1.5 py-0.5 min-w-[140px] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={commitActiveText}
                      className="p-1 bg-blue-600 text-white rounded hover:bg-blue-700 cursor-pointer"
                      title="Place text"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTextInput(null)}
                      className="p-1 text-slate-400 hover:text-red-500 rounded cursor-pointer"
                      title="Cancel"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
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

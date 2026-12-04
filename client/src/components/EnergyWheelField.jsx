import React, { useState, useRef, useEffect } from 'react';
import { RotateCcw, CheckCircle2, Circle } from 'lucide-react';

const ENERGY_FACTORS = [
  { name: 'Gravity', color: '#eab308', angle: -90 },
  { name: 'Motion', color: '#94a3b8', angle: -54 },
  { name: 'Mechanical', color: '#eab308', angle: -18 },
  { name: 'Electrical', color: '#94a3b8', angle: 18 },
  { name: 'Pressure', color: '#eab308', angle: 54 },
  { name: 'Sound', color: '#94a3b8', angle: 90 },
  { name: 'Radiation', color: '#eab308', angle: 126 },
  { name: 'Biological', color: '#94a3b8', angle: 162 },
  { name: 'Chemical', color: '#eab308', angle: 198 },
  { name: 'Temperature', color: '#94a3b8', angle: 234 }
];

export default function EnergyWheelField({ value, onChange, customImageUrl = null, readOnly = false }) {
  // Value can be a comma-separated string of circled factors or JSON { factors: [], strokes: [] }
  const parseValue = () => {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed.factors)) return parsed.factors;
    } catch (e) {}
    return String(value)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  };

  const selectedFactors = parseValue();
  const [freehandMode, setFreehandMode] = useState(false);
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasStrokes, setHasStrokes] = useState(false);

  const toggleFactor = (factorName) => {
    if (readOnly || freehandMode) return;
    const next = selectedFactors.includes(factorName)
      ? selectedFactors.filter((f) => f !== factorName)
      : [...selectedFactors, factorName];
    onChange(next.join(', '));
  };

  // Freehand red-circle canvas handlers (for custom images or extra markings)
  const startDraw = (e) => {
    if (readOnly || (!freehandMode && !customImageUrl)) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const ctx = canvas.getContext('2d');
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasStrokes(true);
  };

  const endDraw = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
  };

  const clearAll = () => {
    if (readOnly) return;
    onChange('');
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasStrokes(false);
  };

  // Helper to compute SVG wedge path & label coordinates
  const cx = 180;
  const cy = 180;
  const rOuter = 152;
  const rInner = 46;
  const rLabel = 104;

  const polarToCartesian = (centerX, centerY, radius, angleInDegrees) => {
    const angleInRadians = (angleInDegrees * Math.PI) / 180.0;
    return {
      x: centerX + radius * Math.cos(angleInRadians),
      y: centerY + radius * Math.sin(angleInRadians)
    };
  };

  const describeWedge = (startAngle, endAngle) => {
    const startOuter = polarToCartesian(cx, cy, rOuter, endAngle);
    const endOuter = polarToCartesian(cx, cy, rOuter, startAngle);
    const startInner = polarToCartesian(cx, cy, rInner, endAngle);
    const endInner = polarToCartesian(cx, cy, rInner, startAngle);
    const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';

    return [
      'M', startOuter.x, startOuter.y,
      'A', rOuter, rOuter, 0, largeArcFlag, 0, endOuter.x, endOuter.y,
      'L', endInner.x, endInner.y,
      'A', rInner, rInner, 0, largeArcFlag, 1, startInner.x, startInner.y,
      'Z'
    ].join(' ');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>
          {customImageUrl
            ? 'Draw red circles directly over hazard factors on the image:'
            : 'Tap any wedge on the Energy Wheel (or list below) to circle active hazard factors:'}
        </span>
        {!readOnly && (
          <div className="flex items-center space-x-2">
            {!customImageUrl && (
              <button
                type="button"
                onClick={() => setFreehandMode(!freehandMode)}
                className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer transition ${
                  freehandMode
                    ? 'bg-rose-50 text-rose-700 border-rose-300'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {freehandMode ? 'Drawing Red Circles (Active)' : 'Freehand Circle Mode'}
              </button>
            )}
            {(selectedFactors.length > 0 || hasStrokes) && (
              <button
                type="button"
                onClick={clearAll}
                className="inline-flex items-center space-x-1 text-[10px] font-bold text-rose-600 hover:text-rose-800 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear</span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col md:flex-row items-center gap-5 bg-slate-50/60 border border-slate-200 rounded-lg p-4">
        {/* Interactive Wheel / Image + Canvas Overlay */}
        <div className="relative w-[300px] h-[300px] sm:w-[340px] sm:h-[340px] shrink-0 select-none">
          {customImageUrl ? (
            <img
              src={customImageUrl}
              alt="Hazard Diagram"
              className="w-full h-full object-contain rounded border border-slate-200 bg-white"
            />
          ) : (
            <svg viewBox="0 0 360 360" className="w-full h-full">
              {/* Outer ring border */}
              <circle cx={cx} cy={cy} r={rOuter + 2} fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />

              {ENERGY_FACTORS.map((factor, idx) => {
                const step = 36;
                const startA = factor.angle - step / 2;
                const endA = factor.angle + step / 2;
                const isSelected = selectedFactors.includes(factor.name);
                const labelPos = polarToCartesian(cx, cy, rLabel, factor.angle);

                return (
                  <g
                    key={factor.name}
                    onClick={() => toggleFactor(factor.name)}
                    className={readOnly ? '' : 'cursor-pointer group'}
                  >
                    <path
                      d={describeWedge(startA, endA)}
                      fill={idx % 2 === 0 ? '#facc15' : '#e2e8f0'}
                      fillOpacity={isSelected ? '1' : '0.78'}
                      stroke="#ffffff"
                      strokeWidth="2.5"
                    />
                    <text
                      x={labelPos.x}
                      y={labelPos.y}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#0f172a"
                      fontSize="11"
                      fontWeight="800"
                      className="pointer-events-none select-none"
                    >
                      {factor.name}
                    </text>

                    {/* Red Hand-Drawn Style Circle Overlay when selected */}
                    {isSelected && (
                      <ellipse
                        cx={labelPos.x}
                        cy={labelPos.y}
                        rx="36"
                        ry="24"
                        fill="none"
                        stroke="#dc2626"
                        strokeWidth="3.5"
                        transform={`rotate(${factor.angle + 12}, ${labelPos.x}, ${labelPos.y})`}
                        className="pointer-events-none"
                      />
                    )}
                  </g>
                );
              })}

              {/* Center Hub */}
              <circle cx={cx} cy={cy} r={rInner} fill="#ffffff" stroke="#e2e8f0" strokeWidth="2" />
              <text
                x={cx}
                y={cy - 6}
                textAnchor="middle"
                fill="#0f172a"
                fontSize="10"
                fontWeight="900"
              >
                ENERGY
              </text>
              <text
                x={cx}
                y={cy + 8}
                textAnchor="middle"
                fill="#ea580c"
                fontSize="10"
                fontWeight="900"
              >
                WHEEL
              </text>
            </svg>
          )}

          {/* Freehand Drawing Canvas Overlay */}
          {(freehandMode || customImageUrl) && (
            <canvas
              ref={canvasRef}
              width={360}
              height={360}
              onMouseDown={startDraw}
              onMouseMove={draw}
              onMouseUp={endDraw}
              onMouseLeave={endDraw}
              onTouchStart={startDraw}
              onTouchMove={draw}
              onTouchEnd={endDraw}
              className="absolute inset-0 w-full h-full cursor-crosshair touch-none"
            />
          )}
        </div>

        {/* Quick Check-Off Pills beside the wheel */}
        {!customImageUrl && (
          <div className="flex-1 w-full grid grid-cols-2 gap-1.5">
            {ENERGY_FACTORS.map((factor) => {
              const isSelected = selectedFactors.includes(factor.name);
              return (
                <button
                  key={factor.name}
                  type="button"
                  disabled={readOnly}
                  onClick={() => toggleFactor(factor.name)}
                  className={`flex items-center space-x-2 px-2.5 py-1.5 rounded border text-xs font-semibold transition cursor-pointer ${
                    isSelected
                      ? 'bg-rose-50 border-rose-400 text-rose-900 font-bold'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {isSelected ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                  )}
                  <span className="truncate">{factor.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {selectedFactors.length > 0 && (
        <div className="text-[11px] font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded px-3 py-1.5">
          Circled Factors ({selectedFactors.length}): {selectedFactors.join(', ')}
        </div>
      )}
    </div>
  );
}

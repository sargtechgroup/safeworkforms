import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapPin,
  Navigation,
  Search,
  Minus,
  Pentagon,
  Circle as CircleIcon,
  Hand,
  Undo2,
  Trash2,
  Check,
  Layers,
  Loader2
} from 'lucide-react';

const COLORS = [
  { hex: '#dc2626', name: 'Red (Impact / Hazard)' },
  { hex: '#2563eb', name: 'Blue (Vehicle A)' },
  { hex: '#d97706', name: 'Amber (Vehicle B)' },
  { hex: '#059669', name: 'Green (Safe / Witness)' },
  { hex: '#111827', name: 'Black (Skid / Path)' }
];

const QUICK_LABELS = [
  'Vehicle A',
  'Vehicle B',
  'Point of Impact',
  'Skid Marks',
  'Witness',
  'Debris / Spill'
];

// Default center: Edmonton / Alberta industrial corridor
const DEFAULT_CENTER = [53.5461, -113.4938];
const DEFAULT_ZOOM = 15;

function createPinIcon(color, label) {
  const safeLabel = String(label || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return L.divIcon({
    className: 'incident-map-pin',
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);pointer-events:auto;">
        ${
          safeLabel
            ? `<div style="background:#0f172a;color:#fff;font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;white-space:nowrap;margin-bottom:2px;box-shadow:0 1px 4px rgba(0,0,0,0.35);">${safeLabel}</div>`
            : ''
        }
        <div style="width:16px;height:16px;border-radius:9999px;background:${color};border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.45);"></div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0]
  });
}

export default function IncidentMapDiagram({
  value = null,
  gpsLat = null,
  gpsLng = null,
  onChange,
  onGpsChange,
  readOnly = false,
  heightClass = 'h-80'
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const shapesLayerRef = useRef(null);
  const draftLayerRef = useRef(null);

  const parsedInitial = (() => {
    if (!value) return null;
    if (typeof value === 'string') {
      try {
        return JSON.parse(value);
      } catch {
        return null;
      }
    }
    return value;
  })();

  const [baseLayer, setBaseLayer] = useState(parsedInitial?.baseLayer || 'street');
  const [tool, setTool] = useState('pan'); // 'pan' | 'line' | 'polygon' | 'circle' | 'marker'
  const [color, setColor] = useState('#dc2626');
  const [label, setLabel] = useState('Vehicle A');
  const [shapes, setShapes] = useState(() =>
    Array.isArray(parsedInitial?.shapes) ? parsedInitial.shapes : []
  );
  const [draftPoints, setDraftPoints] = useState([]);
  const [locating, setLocating] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Keep latest state in refs for Leaflet event handlers
  const toolRef = useRef(tool);
  const colorRef = useRef(color);
  const labelRef = useRef(label);
  const draftPointsRef = useRef(draftPoints);
  const shapesRef = useRef(shapes);
  const baseLayerRef = useRef(baseLayer);

  useEffect(() => { toolRef.current = tool; }, [tool]);
  useEffect(() => { colorRef.current = color; }, [color]);
  useEffect(() => { labelRef.current = label; }, [label]);
  useEffect(() => { draftPointsRef.current = draftPoints; }, [draftPoints]);
  useEffect(() => { shapesRef.current = shapes; }, [shapes]);
  useEffect(() => { baseLayerRef.current = baseLayer; }, [baseLayer]);

  const emitChange = (nextShapes, nextBaseLayer = baseLayerRef.current) => {
    if (!onChange) return;
    const map = mapRef.current;
    const center = map ? map.getCenter() : null;
    const zoom = map ? map.getZoom() : parsedInitial?.zoom || DEFAULT_ZOOM;
    onChange({
      center: center ? [Number(center.lat.toFixed(6)), Number(center.lng.toFixed(6))] : parsedInitial?.center || DEFAULT_CENTER,
      zoom,
      baseLayer: nextBaseLayer,
      shapes: nextShapes
    });
  };

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initCenter =
      parsedInitial?.center && Array.isArray(parsedInitial.center) && parsedInitial.center.length === 2
        ? parsedInitial.center
        : gpsLat && gpsLng
          ? [Number(gpsLat), Number(gpsLng)]
          : DEFAULT_CENTER;
    const initZoom = parsedInitial?.zoom || (gpsLat && gpsLng ? 18 : DEFAULT_ZOOM);

    const map = L.map(mapContainerRef.current, {
      center: initCenter,
      zoom: initZoom,
      zoomControl: true
    });

    shapesLayerRef.current = L.layerGroup().addTo(map);
    draftLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    map.on('moveend zoomend', () => {
      emitChange(shapesRef.current, baseLayerRef.current);
    });

    if (!readOnly) {
      map.on('click', (e) => {
        const activeTool = toolRef.current;
        if (activeTool === 'pan') return;

        const pt = [Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6))];

        if (activeTool === 'marker') {
          const newShape = {
            id: `shp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            type: 'marker',
            point: pt,
            color: colorRef.current,
            label: labelRef.current.trim() || 'Pin'
          };
          const next = [...shapesRef.current, newShape];
          setShapes(next);
          emitChange(next);
          return;
        }

        if (activeTool === 'circle') {
          const curDraft = draftPointsRef.current;
          if (curDraft.length === 0) {
            setDraftPoints([pt]);
            setStatusMsg('Click a second point to set circle radius.');
          } else {
            const centerLatLng = L.latLng(curDraft[0][0], curDraft[0][1]);
            const radius = Math.max(2, Math.round(centerLatLng.distanceTo(e.latlng)));
            const newShape = {
              id: `shp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              type: 'circle',
              center: curDraft[0],
              radius,
              color: colorRef.current,
              label: labelRef.current.trim() || `Zone (${radius}m)`
            };
            const next = [...shapesRef.current, newShape];
            setShapes(next);
            setDraftPoints([]);
            setStatusMsg('');
            emitChange(next);
          }
          return;
        }

        if (activeTool === 'line' || activeTool === 'polygon') {
          const nextDraft = [...draftPointsRef.current, pt];
          setDraftPoints(nextDraft);
          setStatusMsg(
            activeTool === 'line'
              ? `${nextDraft.length} point(s) placed — click more points or click "Finish Shape".`
              : `${nextDraft.length} corner(s) placed — place at least 3 corners then click "Finish Shape".`
          );
        }
      });

      map.on('dblclick', (e) => {
        const activeTool = toolRef.current;
        if (activeTool === 'line' || activeTool === 'polygon') {
          L.DomEvent.stopPropagation(e);
          L.DomEvent.preventDefault(e);
          finishDraftShape();
        }
      });
    }

    // Ensure tiles render properly when opened inside a modal
    setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch Street / Satellite base tiles
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const url =
      baseLayer === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    const attribution =
      baseLayer === 'satellite'
        ? 'Tiles &copy; Esri World Imagery'
        : '&copy; OpenStreetMap contributors';

    tileLayerRef.current = L.tileLayer(url, { maxZoom: 20, attribution }).addTo(map);
    emitChange(shapesRef.current, baseLayer);
  }, [baseLayer]);

  // Render committed shapes on Leaflet layer
  useEffect(() => {
    const layer = shapesLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const s of shapes) {
      if (s.type === 'line' && Array.isArray(s.points) && s.points.length >= 2) {
        const poly = L.polyline(s.points, {
          color: s.color || '#dc2626',
          weight: 4,
          opacity: 0.9
        });
        if (s.label) poly.bindTooltip(s.label, { permanent: true, direction: 'center', className: 'text-[10px] font-bold' });
        poly.addTo(layer);
      } else if (s.type === 'polygon' && Array.isArray(s.points) && s.points.length >= 3) {
        const pg = L.polygon(s.points, {
          color: s.color || '#dc2626',
          fillColor: s.color || '#dc2626',
          fillOpacity: 0.25,
          weight: 3
        });
        if (s.label) pg.bindTooltip(s.label, { permanent: true, direction: 'center', className: 'text-[10px] font-bold' });
        pg.addTo(layer);
      } else if (s.type === 'circle' && Array.isArray(s.center)) {
        const c = L.circle(s.center, {
          radius: Number(s.radius) || 10,
          color: s.color || '#dc2626',
          fillColor: s.color || '#dc2626',
          fillOpacity: 0.22,
          weight: 3
        });
        if (s.label) c.bindTooltip(s.label, { permanent: true, direction: 'center', className: 'text-[10px] font-bold' });
        c.addTo(layer);
      } else if (s.type === 'marker' && Array.isArray(s.point)) {
        L.marker(s.point, { icon: createPinIcon(s.color || '#dc2626', s.label) }).addTo(layer);
      }
    }
  }, [shapes]);

  // Render in-progress draft points
  useEffect(() => {
    const layer = draftLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (draftPoints.length === 0) return;

    draftPoints.forEach((pt) => {
      L.circleMarker(pt, {
        radius: 5,
        color: '#ffffff',
        weight: 2,
        fillColor: color,
        fillOpacity: 1
      }).addTo(layer);
    });

    if (draftPoints.length >= 2) {
      L.polyline(draftPoints, {
        color,
        weight: 3,
        dashArray: '6, 6'
      }).addTo(layer);
    }
  }, [draftPoints, color]);

  const finishDraftShape = () => {
    const pts = draftPointsRef.current;
    const activeTool = toolRef.current;
    if (activeTool === 'line' && pts.length >= 2) {
      const newShape = {
        id: `shp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'line',
        points: pts,
        color: colorRef.current,
        label: labelRef.current.trim() || 'Vehicle Path'
      };
      const next = [...shapesRef.current, newShape];
      setShapes(next);
      setDraftPoints([]);
      setStatusMsg('');
      emitChange(next);
    } else if (activeTool === 'polygon' && pts.length >= 3) {
      const newShape = {
        id: `shp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'polygon',
        points: pts,
        color: colorRef.current,
        label: labelRef.current.trim() || 'Impact Zone'
      };
      const next = [...shapesRef.current, newShape];
      setShapes(next);
      setDraftPoints([]);
      setStatusMsg('');
      emitChange(next);
    } else {
      setDraftPoints([]);
      setStatusMsg('');
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setStatusMsg('Geolocation is not supported by this browser.');
      return;
    }
    setLocating(true);
    setStatusMsg('Acquiring GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLocating(false);
        setStatusMsg(`GPS locked: ${lat}, ${lng}`);
        if (mapRef.current) {
          mapRef.current.setView([lat, lng], 18);
        }
        if (onGpsChange) {
          onGpsChange({ gpsLat: lat, gpsLng: lng });
        }
        // Drop a GPS pin automatically if none exists at that coordinate
        const gpsPin = {
          id: `shp_gps_${Date.now()}`,
          type: 'marker',
          point: [lat, lng],
          color: '#2563eb',
          label: 'GPS Incident Location'
        };
        const next = [...shapesRef.current, gpsPin];
        setShapes(next);
        emitChange(next);
      },
      (err) => {
        setLocating(false);
        setStatusMsg(`GPS error: ${err.message}. You can search an address or pan manually.`);
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

  const handleSearchLocation = async (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q || !mapRef.current) return;

    // Direct lat, lng input check
    const coordMatch = q.match(/^(-?\d+(\.\d+)?)\s*,\s*(-?\d+(\.\d+)?)$/);
    if (coordMatch) {
      const lat = Number(coordMatch[1]);
      const lng = Number(coordMatch[3]);
      mapRef.current.setView([lat, lng], 17);
      if (onGpsChange) onGpsChange({ gpsLat: lat, gpsLng: lng });
      setStatusMsg(`Moved map to ${lat}, ${lng}`);
      return;
    }

    setSearching(true);
    setStatusMsg('Searching street address...');
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`
      );
      const results = await res.json();
      if (Array.isArray(results) && results.length > 0) {
        const lat = Number(Number(results[0].lat).toFixed(6));
        const lng = Number(Number(results[0].lon).toFixed(6));
        mapRef.current.setView([lat, lng], 17);
        if (onGpsChange) onGpsChange({ gpsLat: lat, gpsLng: lng, address: results[0].display_name });
        setStatusMsg(`Found: ${results[0].display_name}`);
      } else {
        setStatusMsg('Address not found. Try a street intersection, city, or lat, lng.');
      }
    } catch {
      setStatusMsg('Location search unavailable offline. Pan map or enter lat, lng.');
    } finally {
      setSearching(false);
    }
  };

  const handleUndo = () => {
    if (draftPoints.length > 0) {
      setDraftPoints(draftPoints.slice(0, -1));
      return;
    }
    const next = shapes.slice(0, -1);
    setShapes(next);
    emitChange(next);
  };

  const handleClearAll = () => {
    setDraftPoints([]);
    setShapes([]);
    setStatusMsg('');
    emitChange([]);
  };

  const handleRemoveShape = (id) => {
    const next = shapes.filter((s) => s.id !== id);
    setShapes(next);
    emitChange(next);
  };

  return (
    <div className="rounded-xl border border-slate-300 bg-white overflow-hidden">
      {/* Top Bar: GPS + Address Search + Street/Satellite Toggle */}
      <div className="p-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
          {!readOnly && (
            <button
              type="button"
              onClick={handleUseGps}
              disabled={locating}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Navigation className="w-3.5 h-3.5" />}
              <span>Use My GPS</span>
            </button>
          )}

          {!readOnly && (
            <div className="flex items-center gap-1 flex-1 min-w-[180px] max-w-sm">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSearchLocation(e);
                }}
                placeholder="Search street, intersection, or lat, lng..."
                className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
              />
              <button
                type="button"
                onClick={handleSearchLocation}
                disabled={searching}
                className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
                title="Jump to location"
              >
                {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              </button>
            </div>
          )}

          {gpsLat && gpsLng && (
            <span className="text-[11px] font-mono text-slate-600 bg-white border border-slate-200 px-2 py-1 rounded">
              GPS: {Number(gpsLat).toFixed(5)}, {Number(gpsLng).toFixed(5)}
            </span>
          )}
        </div>

        {/* Street / Satellite switcher */}
        <div className="inline-flex rounded-lg border border-slate-300 bg-white overflow-hidden text-xs font-semibold">
          <button
            type="button"
            onClick={() => setBaseLayer('street')}
            className={`px-2.5 py-1.5 inline-flex items-center gap-1 cursor-pointer ${
              baseLayer === 'street' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Layers className="w-3 h-3" />
            Street
          </button>
          <button
            type="button"
            onClick={() => setBaseLayer('satellite')}
            className={`px-2.5 py-1.5 cursor-pointer ${
              baseLayer === 'satellite' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Satellite
          </button>
        </div>
      </div>

      {/* Drawing Toolbar (Editable mode only) */}
      {!readOnly && (
        <div className="p-2.5 bg-white border-b border-slate-200 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Drawing Tool Buttons */}
            <div className="flex flex-wrap items-center gap-1">
              {[
                { id: 'pan', label: 'Pan', icon: Hand },
                { id: 'line', label: 'Line / Path', icon: Minus },
                { id: 'polygon', label: 'Polygon / Area', icon: Pentagon },
                { id: 'circle', label: 'Circle / Zone', icon: CircleIcon },
                { id: 'marker', label: 'Pin / Marker', icon: MapPin }
              ].map((t) => {
                const Icon = t.icon;
                const active = tool === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setDraftPoints([]);
                      setStatusMsg('');
                      setTool(t.id);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition ${
                      active
                        ? 'bg-amber-500 text-slate-950 border-amber-600'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}

              {draftPoints.length > 0 && (tool === 'line' || tool === 'polygon') && (
                <button
                  type="button"
                  onClick={finishDraftShape}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Finish Shape ({draftPoints.length})
                </button>
              )}
            </div>

            {/* Undo / Clear */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={shapes.length === 0 && draftPoints.length === 0}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                disabled={shapes.length === 0 && draftPoints.length === 0}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>
          </div>

          {/* Label + Color Picker Row */}
          {tool !== 'pan' && (
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500">Color:</span>
                {COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.name}
                    onClick={() => setColor(c.hex)}
                    className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                      color === c.hex ? 'border-slate-900 scale-110' : 'border-white shadow'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5 flex-1 min-w-[160px]">
                <span className="text-[11px] font-semibold text-slate-500">Label:</span>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g., Vehicle A, Point of Impact"
                  className="px-2 py-1 border border-slate-300 rounded text-xs w-44"
                />
                <div className="hidden sm:flex flex-wrap gap-1">
                  {QUICK_LABELS.map((ql) => (
                    <button
                      key={ql}
                      type="button"
                      onClick={() => setLabel(ql)}
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                        label === ql
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {ql}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Status Hint Bar */}
      {statusMsg && (
        <div className="px-3 py-1.5 bg-amber-50 border-b border-amber-200 text-[11px] font-semibold text-amber-900">
          {statusMsg}
        </div>
      )}

      {/* Leaflet Map Canvas */}
      <div
        ref={mapContainerRef}
        className={`w-full ${heightClass} z-0`}
        style={{ cursor: !readOnly && tool !== 'pan' ? 'crosshair' : 'grab' }}
      />

      {/* Drawn Elements Summary */}
      {shapes.length > 0 && (
        <div className="p-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-slate-600 mr-1">
            Diagram Elements ({shapes.length}):
          </span>
          {shapes.map((s) => (
            <span
              key={s.id}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-medium text-slate-700"
            >
              <span
                className="w-2.5 h-2.5 rounded-full inline-block"
                style={{ backgroundColor: s.color || '#dc2626' }}
              />
              <span className="capitalize">{s.type}:</span>
              <span className="font-semibold">{s.label || 'Unlabelled'}</span>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => handleRemoveShape(s.id)}
                  className="text-slate-400 hover:text-red-600 cursor-pointer ml-0.5"
                  title="Remove shape"
                >
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

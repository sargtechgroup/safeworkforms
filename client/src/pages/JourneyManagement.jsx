import React, { useState, useEffect, useCallback } from 'react';
import {
  Navigation,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Plus,
  MapPin,
  Truck,
  X,
  Loader2,
  UserCheck
} from 'lucide-react';
import { useAuth } from '../context/useAuth';

function getCurrentGps() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve({ gpsLat: null, gpsLng: null });
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          gpsLat: Number(pos.coords.latitude.toFixed(6)),
          gpsLng: Number(pos.coords.longitude.toFixed(6))
        }),
      () => resolve({ gpsLat: null, gpsLng: null }),
      { enableHighAccuracy: true, timeout: 6000 }
    );
  });
}

export default function JourneyManagement({ activeDivision }) {
  const { token } = useAuth();
  const [loading, setLoading] = useState(true);
  const [plans, setPlans] = useState([]);
  const [stats, setStats] = useState({ activeCount: 0, overdueCount: 0, sosCount: 0, completedToday: 0 });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [modalMode, setModalMode] = useState(null); // null | 'journey' | 'lone_worker'
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    origin: '',
    destination: '',
    vehicleUnit: '',
    routeNotes: '',
    supervisorContact: '',
    checkinIntervalMins: 60,
    etaHours: 2
  });

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const qs = activeDivision?.id ? `?divisionId=${activeDivision.id}` : '';
      const res = await fetch(`/api/journey${qs}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load journeys');
      setPlans(data.plans || []);
      setStats(data.stats || {});
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, activeDivision?.id]);

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 30000);
    return () => clearInterval(timer);
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const gps = await getCurrentGps();
      const res = await fetch('/api/journey', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ...form,
          planType: modalMode,
          divisionId: activeDivision?.id || null,
          ...gps
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start check-in timer');

      setModalMode(null);
      setForm({
        origin: '',
        destination: '',
        vehicleUnit: '',
        routeNotes: '',
        supervisorContact: '',
        checkinIntervalMins: 60,
        etaHours: 2
      });
      setNotice(
        modalMode === 'lone_worker'
          ? 'Lone Worker check-in timer started with GPS.'
          : 'Journey Plan started with GPS.'
      );
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCheckIn = async (id) => {
    const gps = await getCurrentGps();
    const res = await fetch(`/api/journey/${id}/checkin`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(gps)
    });
    if (res.ok) {
      setNotice('Safe check-in recorded and timer reset.');
      await loadData();
    }
  };

  const handleSos = async (id) => {
    if (!window.confirm('Trigger EMERGENCY SOS alert to dispatch and safety officers immediately?')) return;
    const gps = await getCurrentGps();
    const res = await fetch(`/api/journey/${id}/sos`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(gps)
    });
    if (res.ok) {
      setError('EMERGENCY SOS ALERT SENT to Safety & Dispatch with your GPS coordinates.');
      await loadData();
    }
  };

  const handleComplete = async (id) => {
    const res = await fetch(`/api/journey/${id}/complete`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.ok) {
      setNotice('Marked Arrived Safely / Shift Closed.');
      await loadData();
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-600 mb-1">
            <Navigation className="w-4 h-4" />
            Remote Travel &amp; Solo Operator Protection
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            Journey Management &amp; Lone Worker Check-In
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Track lease-road travel plans, timed lone-worker safety check-ins, GPS coordinates, and automated overdue / SOS escalations.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setModalMode('journey')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Start Journey Plan
          </button>
          <button
            type="button"
            onClick={() => setModalMode('lone_worker')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            <Clock className="w-4 h-4" />
            Start Lone Worker Timer
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm font-semibold flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError('')}><X className="w-4 h-4" /></button>
        </div>
      )}
      {notice && (
        <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice('')}><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="p-4 rounded-xl border border-slate-200 bg-white">
          <div className="text-xs font-semibold uppercase text-slate-500">Active In Field</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{stats.activeCount || 0}</div>
        </div>
        <div className="p-4 rounded-xl border border-amber-200 bg-white">
          <div className="text-xs font-semibold uppercase text-amber-700">Overdue Check-Ins</div>
          <div className="mt-1 text-2xl font-bold text-amber-700">{stats.overdueCount || 0}</div>
        </div>
        <div className="p-4 rounded-xl border border-red-200 bg-white">
          <div className="text-xs font-semibold uppercase text-red-700">Active SOS Alerts</div>
          <div className="mt-1 text-2xl font-bold text-red-700">{stats.sosCount || 0}</div>
        </div>
        <div className="p-4 rounded-xl border border-emerald-200 bg-white">
          <div className="text-xs font-semibold uppercase text-emerald-700">Arrived Safely Today</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">{stats.completedToday || 0}</div>
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center text-slate-500">
          <Loader2 className="w-7 h-7 animate-spin text-amber-500 mb-2" />
          <span className="text-sm">Loading active journeys...</span>
        </div>
      ) : plans.length === 0 ? (
        <div className="p-10 text-center rounded-xl border border-dashed border-slate-300 bg-slate-50">
          <Navigation className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <h3 className="text-sm font-semibold text-slate-800">No active Journey Plans or Lone Worker timers</h3>
          <p className="text-xs text-slate-500 mt-1">
            Start a Journey Plan before driving remote lease roads or start a Lone Worker Check-In Timer when working solo.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {plans.map((p) => {
            const isSos = p.status === 'sos';
            const isOverdue = p.is_overdue;
            const isDone = p.status === 'completed';

            return (
              <div
                key={p.id}
                className={`rounded-xl border p-4 shadow-2xs ${
                  isSos
                    ? 'bg-red-50 border-red-400'
                    : isOverdue
                      ? 'bg-amber-50/70 border-amber-400'
                      : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{p.worker_name}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold uppercase">
                        {p.plan_type === 'lone_worker' ? 'Lone Worker' : 'Journey Plan'}
                      </span>
                      {isSos ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-600 text-white text-xs font-bold">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          EMERGENCY SOS
                        </span>
                      ) : isOverdue ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-600 text-white text-xs font-bold">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          OVERDUE ({Math.abs(p.mins_remaining || 0)}m late)
                        </span>
                      ) : isDone ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Arrived Safely
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 text-xs font-semibold">
                          <Clock className="w-3.5 h-3.5" />
                          Next Check-In in {Math.max(0, p.mins_remaining || 0)}m
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                        <MapPin className="w-3.5 h-3.5 text-amber-600" />
                        {p.origin ? `${p.origin} -> ` : ''}
                        {p.destination}
                      </span>
                      {p.vehicle_unit && (
                        <span className="inline-flex items-center gap-1">
                          <Truck className="w-3.5 h-3.5" />
                          Unit #{p.vehicle_unit}
                        </span>
                      )}
                      {p.last_gps_lat && p.last_gps_lng && (
                        <a
                          href={`https://www.openstreetmap.org/?mlat=${p.last_gps_lat}&mlon=${p.last_gps_lng}#map=16/${p.last_gps_lat}/${p.last_gps_lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-blue-700 hover:underline font-semibold"
                        >
                          GPS: {Number(p.last_gps_lat).toFixed(5)}, {Number(p.last_gps_lng).toFixed(5)}
                        </a>
                      )}
                      <span>Interval: every {p.checkin_interval_mins}m</span>
                    </div>
                  </div>

                  {!isDone && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCheckIn(p.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Check In Safe (GPS)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleComplete(p.id)}
                        className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        Arrived Safely
                      </button>
                      {!isSos && (
                        <button
                          type="button"
                          onClick={() => handleSos(p.id)}
                          className="px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                        >
                          SOS Panic
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Start Journey / Lone Worker Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                {modalMode === 'lone_worker'
                  ? 'Start Lone Worker Check-In Timer'
                  : 'Submit Remote Journey Plan'}
              </h2>
              <button type="button" onClick={() => setModalMode(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              {modalMode === 'journey' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Origin / Departure Point</label>
                  <input
                    type="text"
                    placeholder="e.g., Grande Prairie Yard"
                    value={form.origin}
                    onChange={(e) => setForm({ ...form, origin: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              )}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {modalMode === 'lone_worker' ? 'Work Location / LSD / Facility *' : 'Destination / LSD / UWI *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., LSD 04-12-065-05W6 / Compressor Station 3"
                  value={form.destination}
                  onChange={(e) => setForm({ ...form, destination: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Vehicle Unit #</label>
                  <input
                    type="text"
                    placeholder="e.g., TRK-204"
                    value={form.vehicleUnit}
                    onChange={(e) => setForm({ ...form, vehicleUnit: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Check-In Interval</label>
                  <select
                    value={form.checkinIntervalMins}
                    onChange={(e) => setForm({ ...form, checkinIntervalMins: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value={30}>Every 30 minutes</option>
                    <option value={60}>Every 60 minutes (1 hr)</option>
                    <option value={120}>Every 120 minutes (2 hrs)</option>
                    <option value={180}>Every 3 hours</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Supervisor / Dispatch Contact</label>
                <input
                  type="text"
                  placeholder="Name & phone number"
                  value={form.supervisorContact}
                  onChange={(e) => setForm({ ...form, supervisorContact: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Route / Weather / Hazard Notes</label>
                <textarea
                  rows={2}
                  placeholder="Highway / lease road conditions, radio channel..."
                  value={form.routeNotes}
                  onChange={(e) => setForm({ ...form, routeNotes: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Starting (Capturing GPS)...' : 'Start Timer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import {
  MapPin,
  Users,
  AlertTriangle,
  CheckCircle2,
  QrCode,
  LogIn,
  LogOut,
  Navigation,
  Printer,
  X,
  Loader2,
  Siren
} from 'lucide-react';

export default function SiteMuster({ activeDivision }) {
  const { token, user } = useAuth();
  const [searchParams] = useSearchParams();
  const [checkins, setCheckins] = useState([]);
  const [stats, setStats] = useState({ onSite: 0, accountedFor: 0, missing: 0, certWarnings: 0 });
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(searchParams.get('job') || '');
  const [loading, setLoading] = useState(true);
  const [emergencyMode, setEmergencyMode] = useState(false);
  const [qrJob, setQrJob] = useState(null);
  const [checkingIn, setCheckingIn] = useState(false);
  const [certBanner, setCertBanner] = useState('');

  const headers = { Authorization: `Bearer ${token}` };

  const loadData = async () => {
    try {
      const qs = new URLSearchParams();
      if (selectedJobId) qs.append('jobId', selectedJobId);
      if (activeDivision?.id) qs.append('divisionId', activeDivision.id);
      const [mRes, jRes] = await Promise.all([
        fetch(`/api/muster${qs.toString() ? `?${qs.toString()}` : ''}`, { headers }),
        fetch('/api/jobs', { headers })
      ]);
      if (mRes.ok) {
        const d = await mRes.json();
        setCheckins(d.checkins || []);
        setStats(d.stats || { onSite: 0, accountedFor: 0, missing: 0, certWarnings: 0 });
      }
      if (jRes.ok) setJobs(await jRes.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token, selectedJobId, activeDivision?.id]);

  const myActiveCheckin = checkins.find((c) => Number(c.user_id) === Number(user?.id));

  const handleCheckIn = () => {
    setCheckingIn(true);
    setCertBanner('');
    const submitCheckin = async (gpsCoords) => {
      try {
        const res = await fetch('/api/muster/checkin', {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jobId: selectedJobId ? Number(selectedJobId) : null,
            divisionId: activeDivision?.id || null,
            gpsCoords
          })
        });
        if (res.ok) {
          const data = await res.json();
          if (!data.certsValid && data.expiredCerts?.length > 0) {
            setCertBanner(`Warning: Checked in with expired certification(s): ${data.expiredCerts.join(', ')}. Please renew immediately.`);
          } else {
            setCertBanner('Checked in! All safety certifications verified active.');
          }
          await loadData();
        }
      } finally {
        setCheckingIn(false);
      }
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => submitCheckin(`${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`),
        () => submitCheckin(null),
        { timeout: 5000 }
      );
    } else {
      submitCheckin(null);
    }
  };

  const handleCheckOut = async (checkinId = null) => {
    await fetch('/api/muster/checkout', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ checkinId })
    });
    await loadData();
  };

  const handleMusterStatus = async (id, musterStatus) => {
    await fetch(`/api/muster/${id}/status`, {
      method: 'PATCH',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ musterStatus })
    });
    await loadData();
  };

  return (
    <div className="flex-1 bg-white min-h-full flex flex-col">
      {/* Header */}
      <div className={`border-b px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${emergencyMode ? 'bg-rose-600 text-white border-rose-700' : 'bg-white border-slate-200'}`}>
        <div>
          <h1 className={`text-lg font-bold flex items-center gap-2 ${emergencyMode ? 'text-white' : 'text-slate-900'}`}>
            <Siren className={`w-5 h-5 ${emergencyMode ? 'text-white animate-pulse' : 'text-amber-500'}`} />
            <span>{emergencyMode ? 'EMERGENCY MUSTER ROLL CALL ACTIVE' : 'Live Site Check-In & Emergency Muster'}</span>
          </h1>
          <p className={`text-xs mt-0.5 ${emergencyMode ? 'text-rose-100' : 'text-slate-500'}`}>
            GPS &amp; QR site sign-in with live certification verification, emergency headcount, and nearest hospital routing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="https://www.google.com/maps/search/nearest+hospital"
            target="_blank"
            rel="noreferrer"
            className="px-3 py-2 bg-white text-rose-700 border border-rose-200 hover:bg-rose-50 font-bold rounded-md text-xs inline-flex items-center gap-1.5"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Nearest Hospital</span>
          </a>
          <button
            onClick={() => setEmergencyMode((prev) => !prev)}
            className={`px-3.5 py-2 font-bold rounded-md text-xs inline-flex items-center gap-1.5 cursor-pointer ${
              emergencyMode
                ? 'bg-slate-900 text-white hover:bg-slate-800'
                : 'bg-rose-600 hover:bg-rose-700 text-white'
            }`}
          >
            <Siren className="w-3.5 h-3.5" />
            <span>{emergencyMode ? 'Exit Muster Mode' : 'Start Emergency Muster'}</span>
          </button>
        </div>
      </div>

      {/* Controls & Check-In Bar */}
      <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-md text-xs font-semibold text-slate-800"
          >
            <option value="">All Job Sites</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>#{j.job_number} — {j.title}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              const j = jobs.find((x) => String(x.id) === String(selectedJobId));
              setQrJob(j || { id: '', job_number: 'ALL', title: 'Site Check-In' });
            }}
            className="px-3 py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-md text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Site Check-In QR</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {myActiveCheckin ? (
            <button
              onClick={() => handleCheckOut(myActiveCheckin.id)}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-md text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Check Out of Site</span>
            </button>
          ) : (
            <button
              onClick={handleCheckIn}
              disabled={checkingIn}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-md text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{checkingIn ? 'Checking In...' : 'GPS Check-In Now'}</span>
            </button>
          )}
        </div>
      </div>

      {certBanner && (
        <div className={`mx-4 sm:mx-6 mt-3 px-4 py-2.5 rounded-lg text-xs font-semibold border ${certBanner.startsWith('Warning') ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
          {certBanner}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 px-4 sm:px-6 py-4 bg-white border-b border-slate-100">
        <div className="border border-slate-200 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-slate-500">Personnel On Site</p>
          <p className="text-2xl font-extrabold text-slate-900">{stats.onSite}</p>
        </div>
        <div className="border border-emerald-200 bg-emerald-50/40 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-emerald-700">Accounted For</p>
          <p className="text-2xl font-extrabold text-emerald-800">{stats.accountedFor}</p>
        </div>
        <div className="border border-rose-200 bg-rose-50/40 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-rose-700">Missing</p>
          <p className="text-2xl font-extrabold text-rose-800">{stats.missing}</p>
        </div>
        <div className="border border-amber-200 bg-amber-50/40 rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase text-amber-700">Expired Cert Alerts</p>
          <p className="text-2xl font-extrabold text-amber-800">{stats.certWarnings}</p>
        </div>
      </div>

      {/* Live Roster */}
      <div className="flex-1 p-4 sm:p-6 space-y-2.5 bg-slate-50/40">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
            <span>Loading live site roster...</span>
          </div>
        ) : checkins.length === 0 ? (
          <div className="p-12 text-center bg-white border border-slate-200 rounded-lg text-xs text-slate-400">
            No workers currently checked in. Tap &ldquo;GPS Check-In Now&rdquo; or scan a Job Site QR poster.
          </div>
        ) : (
          checkins.map((c) => (
            <div key={c.id} className="bg-white border border-slate-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">{c.worker_name}</span>
                  {c.expired_certs_count > 0 ? (
                    <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold inline-flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> {c.expired_certs_count} Expired Cert(s)
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Certs Valid
                    </span>
                  )}
                  {c.muster_status === 'accounted' && (
                    <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold uppercase">Accounted For</span>
                  )}
                  {c.muster_status === 'missing' && (
                    <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold uppercase">MISSING</span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  In since {new Date(c.checked_in_at).toLocaleTimeString()}
                  {c.job_number ? ` • Job #${c.job_number}` : ''}
                  {c.gps_coords ? ` • GPS: ${c.gps_coords}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => handleMusterStatus(c.id, 'accounted')}
                  className={`px-2.5 py-1.5 rounded text-xs font-bold cursor-pointer ${c.muster_status === 'accounted' ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'}`}
                >
                  Accounted For
                </button>
                <button
                  onClick={() => handleMusterStatus(c.id, 'missing')}
                  className={`px-2.5 py-1.5 rounded text-xs font-bold cursor-pointer ${c.muster_status === 'missing' ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}
                >
                  Missing
                </button>
                <button
                  onClick={() => handleCheckOut(c.id)}
                  className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-semibold cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Printable Job Site Check-In QR Modal */}
      {qrJob && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setQrJob(null)}>
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-6 text-center space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Job Site Check-In QR Poster</h3>
              <button onClick={() => setQrJob(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 border-2 border-slate-900 rounded-xl bg-white inline-block">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`${window.location.origin}/site-muster${qrJob.id ? `?job=${qrJob.id}` : ''}`)}`}
                alt="Site Check-In QR"
                className="w-44 h-44 mx-auto"
              />
              <p className="mt-2 font-extrabold text-sm text-slate-900">SITE SIGN-IN / MUSTER</p>
              <p className="text-xs text-slate-600">{qrJob.job_number !== 'ALL' ? `Job #${qrJob.job_number} — ${qrJob.title}` : 'Scan upon arrival at site'}</p>
            </div>
            <button onClick={() => window.print()} className="w-full py-2 bg-slate-900 text-white font-bold rounded-lg text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer">
              <Printer className="w-3.5 h-3.5" /> Print Gate Poster
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

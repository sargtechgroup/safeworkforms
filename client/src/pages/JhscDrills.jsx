import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Siren,
  Plus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Printer,
  Trash2,
  ShieldCheck,
  Calendar,
  MapPin,
  FileText,
  X,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Loader2
} from 'lucide-react';
import { useAuth } from '../context/useAuth';

const ERP_SCENARIOS = [
  'Fire Evacuation',
  'H2S Gas Release',
  'Medical Emergency',
  'Chemical / Environmental Spill',
  'Confined Space Rescue',
  'Severe Weather / Shelter-in-Place',
  'Active Threat / Site Lockdown'
];

function formatDuration(totalSeconds) {
  const s = Math.max(0, Number(totalSeconds) || 0);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

function formatDate(d) {
  if (!d) return '—';
  const str = String(d).slice(0, 10);
  const [y, m, day] = str.split('-');
  if (!y || !m || !day) return str;
  return `${y}-${m}-${day}`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br/>');
}

export default function JhscDrills({ activeDivision }) {
  const { token, user, canViewAudits } = useAuth();
  const [activeTab, setActiveTab] = useState('meetings');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [meetings, setMeetings] = useState([]);
  const [meetingStats, setMeetingStats] = useState({
    total: 0,
    totalThisYear: 0,
    signedCount: 0,
    unsignedCount: 0,
    openActionItems: 0,
    linkedCapas: 0
  });

  const [drills, setDrills] = useState([]);
  const [drillStats, setDrillStats] = useState({
    total: 0,
    totalThisYear: 0,
    avgMusterSeconds: 0,
    accountedRate: 100,
    drillsWithGaps: 0
  });

  const [jobs, setJobs] = useState([]);
  const [expandedMeetingId, setExpandedMeetingId] = useState(null);

  // Modals
  const [showMeetingModal, setShowMeetingModal] = useState(false);
  const [showDrillModal, setShowDrillModal] = useState(false);
  const [saving, setSaving] = useState(false);

  // New JHSC Meeting Form
  const todayStr = new Date().toISOString().slice(0, 10);
  const [meetingForm, setMeetingForm] = useState({
    meetingDate: todayStr,
    title: `Monthly JHSC Meeting - ${new Date().toLocaleString('en-CA', { month: 'long', year: 'numeric' })}`,
    location: '',
    jobId: '',
    workerCochair: '',
    managementCochair: user?.name || '',
    attendees: [
      { name: '', role: 'worker', present: true },
      { name: user?.name || '', role: 'management', present: true }
    ],
    oldBusiness: '',
    inspectionsIncidentsReview: '',
    newBusiness: '',
    actionItems: [{ description: '', owner: '', dueDate: '' }],
    nextMeetingDate: '',
    createCapas: true
  });

  // New ERP Drill Form
  const [drillForm, setDrillForm] = useState({
    drillDate: todayStr,
    scenarioType: 'Fire Evacuation',
    location: '',
    jobId: '',
    conductedBy: user?.name || '',
    personnelCount: 15,
    musterMinutes: 2,
    musterSeconds: 30,
    targetMinutes: 5,
    allAccounted: true,
    gapsIdentified: '',
    debriefNotes: '',
    createCapa: true
  });

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const divParam = activeDivision?.id ? `?divisionId=${activeDivision.id}` : '';
      const headers = { Authorization: `Bearer ${token}` };
      const [mRes, dRes, jRes] = await Promise.all([
        fetch(`/api/jhsc/meetings${divParam}`, { headers }),
        fetch(`/api/jhsc/drills${divParam}`, { headers }),
        fetch(`/api/jobs${divParam}`, { headers })
      ]);

      if (!mRes.ok || !dRes.ok) {
        throw new Error('Failed to load JHSC and Emergency Drill records');
      }

      const mData = await mRes.json();
      const dData = await dRes.json();
      const jData = jRes.ok ? await jRes.json() : [];

      setMeetings(mData.meetings || []);
      setMeetingStats(mData.stats || {});
      setDrills(dData.drills || []);
      setDrillStats(dData.stats || {});
      setJobs(Array.isArray(jData) ? jData : []);
    } catch (err) {
      setError(err.message || 'Unable to load records');
    } finally {
      setLoading(false);
    }
  }, [token, activeDivision?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handlers for JHSC Meeting Modal
  const handleCreateMeeting = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/jhsc/meetings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ...meetingForm,
          divisionId: activeDivision?.id || null,
          jobId: meetingForm.jobId ? Number(meetingForm.jobId) : null
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save meeting minutes');

      setShowMeetingModal(false);
      const capaCount = (data.createdCapaIds || []).length;
      setNotice(
        capaCount > 0
          ? `JHSC meeting minutes saved and ${capaCount} linked CAPA item(s) created.`
          : 'JHSC meeting minutes saved.'
      );
      setMeetingForm({
        meetingDate: todayStr,
        title: `Monthly JHSC Meeting - ${new Date().toLocaleString('en-CA', { month: 'long', year: 'numeric' })}`,
        location: '',
        jobId: '',
        workerCochair: '',
        managementCochair: user?.name || '',
        attendees: [
          { name: '', role: 'worker', present: true },
          { name: user?.name || '', role: 'management', present: true }
        ],
        oldBusiness: '',
        inspectionsIncidentsReview: '',
        newBusiness: '',
        actionItems: [{ description: '', owner: '', dueDate: '' }],
        nextMeetingDate: '',
        createCapas: true
      });
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSignMeeting = async (meeting) => {
    try {
      const res = await fetch(`/api/jhsc/meetings/${meeting.id}/sign`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          workerSignedBy: meeting.worker_cochair || 'Worker Co-Chair',
          managementSignedBy: meeting.management_cochair || user?.name || 'Management Co-Chair'
        })
      });
      if (!res.ok) throw new Error('Failed to record co-chair sign-off');
      setNotice(`Co-Chair sign-off recorded for "${meeting.title}".`);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteMeeting = async (id) => {
    if (!window.confirm('Delete this JHSC meeting minute record?')) return;
    try {
      const res = await fetch(`/api/jhsc/meetings/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to delete record');
      setNotice('JHSC meeting minutes removed.');
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  // Handlers for ERP Drill Modal
  const handleCreateDrill = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const musterTimeSeconds =
        (Number(drillForm.musterMinutes) || 0) * 60 + (Number(drillForm.musterSeconds) || 0);
      const targetTimeSeconds = (Number(drillForm.targetMinutes) || 5) * 60;

      const res = await fetch('/api/jhsc/drills', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          divisionId: activeDivision?.id || null,
          jobId: drillForm.jobId ? Number(drillForm.jobId) : null,
          drillDate: drillForm.drillDate,
          scenarioType: drillForm.scenarioType,
          location: drillForm.location,
          conductedBy: drillForm.conductedBy,
          personnelCount: Number(drillForm.personnelCount) || 0,
          musterTimeSeconds,
          targetTimeSeconds,
          allAccounted: drillForm.allAccounted,
          gapsIdentified: drillForm.gapsIdentified,
          debriefNotes: drillForm.debriefNotes,
          createCapa: drillForm.createCapa
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save emergency drill log');

      setShowDrillModal(false);
      setNotice(
        data.linkedCapaId
          ? `Emergency drill logged and linked CAPA #${data.linkedCapaId} created for identified gaps.`
          : 'Emergency drill log recorded.'
      );
      setDrillForm({
        drillDate: todayStr,
        scenarioType: 'Fire Evacuation',
        location: '',
        jobId: '',
        conductedBy: user?.name || '',
        personnelCount: 15,
        musterMinutes: 2,
        musterSeconds: 30,
        targetMinutes: 5,
        allAccounted: true,
        gapsIdentified: '',
        debriefNotes: '',
        createCapa: true
      });
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDrill = async (id) => {
    if (!window.confirm('Delete this Emergency Drill log?')) return;
    try {
      const res = await fetch(`/api/jhsc/drills/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to delete drill log');
      setNotice('Emergency drill log removed.');
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  // Print Formal JHSC Minutes
  const printMeetingMinutes = (m) => {
    const win = window.open('', '_blank', 'width=900,height=750');
    if (!win) return;
    const attendeesHtml = (m.attendees || [])
      .map(
        (a) =>
          `<tr><td>${escapeHtml(a.name)}</td><td style="text-transform:capitalize">${escapeHtml(
            a.role
          )} Representative</td><td>${a.present !== false ? 'Present' : 'Absent'}</td></tr>`
      )
      .join('');
    const actionsHtml = (m.action_items || [])
      .map(
        (ai, idx) =>
          `<tr><td>${idx + 1}</td><td>${escapeHtml(ai.description)}</td><td>${escapeHtml(
            ai.owner || 'Unassigned'
          )}</td><td>${escapeHtml(formatDate(ai.dueDate))}</td><td>${
            ai.capaId ? `CAPA #${ai.capaId}` : '—'
          }</td></tr>`
      )
      .join('');

    win.document.write(`
      <!doctype html>
      <html>
      <head>
        <title>${escapeHtml(m.title)}</title>
        <style>
          body { font-family: Arial, sans-serif; color: #0f172a; padding: 36px; line-height: 1.5; }
          h1 { font-size: 20px; margin: 0 0 4px 0; }
          .sub { color: #475569; font-size: 13px; margin-bottom: 20px; }
          .meta { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px 24px; background: #f8fafc; border: 1px solid #cbd5e1; padding: 14px; border-radius: 6px; font-size: 13px; margin-bottom: 20px; }
          h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.04em; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin-top: 20px; }
          table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 8px; }
          th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; }
          th { background: #f1f5f9; }
          .box { border: 1px solid #e2e8f0; padding: 12px; border-radius: 6px; font-size: 13px; min-height: 40px; }
          .sigs { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 28px; }
          .sig-box { border-top: 1px solid #0f172a; padding-top: 6px; font-size: 12px; }
        </style>
      </head>
      <body>
        <h1>Joint Health &amp; Safety Committee (JHSC) Meeting Minutes</h1>
        <div class="sub">${escapeHtml(m.title)} &mdash; COR Mandatory Record</div>
        <div class="meta">
          <div><strong>Meeting Date:</strong> ${escapeHtml(formatDate(m.meeting_date))}</div>
          <div><strong>Location:</strong> ${escapeHtml(m.location || 'Main Office / Site')}</div>
          <div><strong>Worker Co-Chair:</strong> ${escapeHtml(m.worker_cochair || '—')}</div>
          <div><strong>Management Co-Chair:</strong> ${escapeHtml(m.management_cochair || '—')}</div>
          <div><strong>Division / Job:</strong> ${escapeHtml(m.division_name || 'Company-Wide')}${
      m.job_number ? ` / ${escapeHtml(m.job_number)}` : ''
    }</div>
          <div><strong>Next Meeting Date:</strong> ${escapeHtml(formatDate(m.next_meeting_date))}</div>
        </div>

        <h2>1. Attendance Roster</h2>
        <table>
          <thead><tr><th>Name</th><th>Committee Role</th><th>Status</th></tr></thead>
          <tbody>${attendeesHtml || '<tr><td colspan="3">No attendees listed</td></tr>'}</tbody>
        </table>

        <h2>2. Review of Previous Minutes &amp; Old Business</h2>
        <div class="box">${escapeHtml(m.old_business || 'No outstanding items noted.')}</div>

        <h2>3. Workplace Inspections &amp; Incident Review</h2>
        <div class="box">${escapeHtml(
          m.inspections_incidents_review || 'No new incidents or inspection deficiencies reported.'
        )}</div>

        <h2>4. New Business &amp; Safety Topics</h2>
        <div class="box">${escapeHtml(m.new_business || 'None recorded.')}</div>

        <h2>5. Action Items &amp; Linked CAPA Records</h2>
        <table>
          <thead><tr><th>#</th><th>Action Description</th><th>Owner</th><th>Due Date</th><th>CAPA Ref</th></tr></thead>
          <tbody>${actionsHtml || '<tr><td colspan="5">No action items recorded</td></tr>'}</tbody>
        </table>

        <div class="sigs">
          <div class="sig-box">
            <strong>Worker Co-Chair Sign-Off:</strong> ${escapeHtml(
              m.cochair_signed ? m.worker_signed_by || m.worker_cochair : 'Pending Signature'
            )}<br/>
            ${m.signed_at ? `Signed: ${escapeHtml(new Date(m.signed_at).toLocaleString())}` : ''}
          </div>
          <div class="sig-box">
            <strong>Management Co-Chair Sign-Off:</strong> ${escapeHtml(
              m.cochair_signed ? m.management_signed_by || m.management_cochair : 'Pending Signature'
            )}<br/>
            ${m.signed_at ? `Signed: ${escapeHtml(new Date(m.signed_at).toLocaleString())}` : ''}
          </div>
        </div>
        <script>window.onload = function(){ window.print(); };</script>
      </body>
      </html>
    `);
    win.document.close();
  };

  // Print Formal ERP Drill Report
  const printDrillReport = (d) => {
    const win = window.open('', '_blank', 'width=860,height=700');
    if (!win) return;
    win.document.write(`
      <!doctype html>
      <html>
      <head>
        <title>ERP Drill Log - ${escapeHtml(d.scenario_type)}</title>
        <style>
          body { font-family: Arial, sans-serif; color: #0f172a; padding: 36px; line-height: 1.5; }
          h1 { font-size: 20px; margin: 0 0 4px 0; }
          .sub { color: #475569; font-size: 13px; margin-bottom: 20px; }
          .meta { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px 24px; background: #f8fafc; border: 1px solid #cbd5e1; padding: 14px; border-radius: 6px; font-size: 13px; margin-bottom: 20px; }
          h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.04em; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin-top: 20px; }
          .box { border: 1px solid #e2e8f0; padding: 12px; border-radius: 6px; font-size: 13px; min-height: 50px; }
        </style>
      </head>
      <body>
        <h1>Emergency Response Plan (ERP) &amp; Evacuation Drill Log</h1>
        <div class="sub">${escapeHtml(d.scenario_type)} &mdash; COR Annual Drill Evidence</div>
        <div class="meta">
          <div><strong>Drill Date:</strong> ${escapeHtml(formatDate(d.drill_date))}</div>
          <div><strong>Scenario Type:</strong> ${escapeHtml(d.scenario_type)}</div>
          <div><strong>Site / Location:</strong> ${escapeHtml(d.location || 'Primary Worksite')}</div>
          <div><strong>Conducted By:</strong> ${escapeHtml(d.conducted_by || '—')}</div>
          <div><strong>Total Personnel on Site:</strong> ${Number(d.personnel_count || 0)}</div>
          <div><strong>Muster Headcount Time:</strong> ${escapeHtml(
            formatDuration(d.muster_time_seconds)
          )} (Target: ${escapeHtml(formatDuration(d.target_time_seconds))})</div>
          <div><strong>All Personnel Accounted For:</strong> ${d.all_accounted ? 'YES' : 'NO'}</div>
          <div><strong>Linked CAPA Record:</strong> ${d.linked_capa_id ? `CAPA #${d.linked_capa_id}` : 'None'}</div>
        </div>
        <h2>Identified Gaps &amp; Deficiencies</h2>
        <div class="box">${escapeHtml(d.gaps_identified || 'No gaps or deficiencies identified.')}</div>
        <h2>Post-Drill Debrief Notes</h2>
        <div class="box">${escapeHtml(d.debrief_notes || 'No additional debrief notes recorded.')}</div>
        <script>window.onload = function(){ window.print(); };</script>
      </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-600 mb-1">
            <ShieldCheck className="w-4 h-4" />
            COR Mandatory Compliance Records
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            JHSC Meeting Minutes &amp; Emergency Drill Logs
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Structured monthly Joint Health &amp; Safety Committee minutes with CAPA linkage and annual ERP / evacuation drill evaluations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'meetings' ? (
            <button
              onClick={() => setShowMeetingModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Record JHSC Minutes
            </button>
          ) : (
            <button
              onClick={() => setShowDrillModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-600 text-white text-sm font-semibold rounded-lg hover:bg-amber-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Log Emergency Drill
            </button>
          )}
        </div>
      </div>

      {/* Notifications */}
      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError('')} className="text-red-500 hover:text-red-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {notice && (
        <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} className="text-emerald-600 hover:text-emerald-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-200 mb-6 gap-1">
        <button
          onClick={() => setActiveTab('meetings')}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'meetings'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Users className="w-4 h-4" />
          JHSC Meeting Minutes ({meetings.length})
        </button>
        <button
          onClick={() => setActiveTab('drills')}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'drills'
              ? 'border-amber-600 text-amber-700'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Siren className="w-4 h-4" />
          Emergency Drill Logs ({drills.length})
        </button>
      </div>

      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center text-slate-500">
          <Loader2 className="w-7 h-7 animate-spin text-amber-500 mb-2" />
          <span className="text-sm">Loading compliance records...</span>
        </div>
      ) : activeTab === 'meetings' ? (
        <>
          {/* JHSC KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Meetings This Year
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-900">
                  {meetingStats.totalThisYear || 0}
                </span>
                <span className="text-xs text-slate-500">/ 12 annual target</span>
              </div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Co-Chair Signed
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-emerald-700">
                  {meetingStats.signedCount || 0}
                </span>
                <span className="text-xs text-slate-500">
                  of {meetingStats.total || 0} total
                </span>
              </div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Open Action Items
              </div>
              <div className="mt-1 text-2xl font-bold text-amber-600">
                {meetingStats.openActionItems || 0}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Linked CAPA Records
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-2xl font-bold text-slate-900">
                  {meetingStats.linkedCapas || 0}
                </span>
                <Link
                  to="/actions"
                  className="text-xs font-semibold text-amber-600 hover:underline inline-flex items-center gap-1"
                >
                  View CAPAs
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </div>
          </div>

          {/* JHSC Meetings List */}
          {meetings.length === 0 ? (
            <div className="p-10 text-center rounded-xl border border-dashed border-slate-300 bg-slate-50">
              <Users className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <h3 className="text-sm font-semibold text-slate-800">
                No JHSC meeting minutes recorded yet
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Provincial OHS regulations require monthly Joint Health &amp; Safety Committee minutes with worker and management co-chair attendance and tracked action items.
              </p>
              <button
                onClick={() => setShowMeetingModal(true)}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800"
              >
                <Plus className="w-3.5 h-3.5" />
                Record First JHSC Minutes
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {meetings.map((m) => {
                const isExpanded = expandedMeetingId === m.id;
                const workerCount = (m.attendees || []).filter((a) => a.role === 'worker').length;
                const mgmtCount = (m.attendees || []).filter((a) => a.role === 'management').length;

                return (
                  <div
                    key={m.id}
                    className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm"
                  >
                    <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{m.title}</span>
                          {m.cochair_signed ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3" />
                              Co-Chair Signed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                              <Clock className="w-3 h-3" />
                              Pending Sign-Off
                            </span>
                          )}
                          {(m.action_items || []).length > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                              {m.action_items.length} Action Item(s)
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 mt-1.5">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            {formatDate(m.meeting_date)}
                          </span>
                          {m.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5" />
                              {m.location}
                            </span>
                          )}
                          <span>
                            Worker Co-Chair: <strong className="text-slate-700">{m.worker_cochair || '—'}</strong>
                          </span>
                          <span>
                            Mgmt Co-Chair: <strong className="text-slate-700">{m.management_cochair || '—'}</strong>
                          </span>
                          <span>
                            Attendance: {workerCount} Worker / {mgmtCount} Management
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!m.cochair_signed && (
                          <button
                            onClick={() => handleSignMeeting(m)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
                          >
                            Co-Chair Sign-Off
                          </button>
                        )}
                        <button
                          onClick={() => printMeetingMinutes(m)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Print
                        </button>
                        <button
                          onClick={() => setExpandedMeetingId(isExpanded ? null : m.id)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                          aria-label="Toggle details"
                        >
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                        {canViewAudits && (
                          <button
                            onClick={() => handleDeleteMeeting(m.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                            title="Delete minutes"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="px-4 pb-4 pt-3 border-t border-slate-100 bg-slate-50/70 space-y-4 text-sm">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="bg-white p-3 rounded-lg border border-slate-200">
                            <div className="text-xs font-bold uppercase text-slate-500 mb-1">
                              Old Business / Carried Forward
                            </div>
                            <p className="text-xs text-slate-700 whitespace-pre-wrap">
                              {m.old_business || 'No prior items recorded.'}
                            </p>
                          </div>
                          <div className="bg-white p-3 rounded-lg border border-slate-200">
                            <div className="text-xs font-bold uppercase text-slate-500 mb-1">
                              Inspections &amp; Incident Review
                            </div>
                            <p className="text-xs text-slate-700 whitespace-pre-wrap">
                              {m.inspections_incidents_review || 'No inspection or incident items noted.'}
                            </p>
                          </div>
                          <div className="bg-white p-3 rounded-lg border border-slate-200">
                            <div className="text-xs font-bold uppercase text-slate-500 mb-1">
                              New Business &amp; Safety Topics
                            </div>
                            <p className="text-xs text-slate-700 whitespace-pre-wrap">
                              {m.new_business || 'No new business recorded.'}
                            </p>
                          </div>
                        </div>

                        {(m.action_items || []).length > 0 && (
                          <div className="bg-white p-3 rounded-lg border border-slate-200">
                            <div className="text-xs font-bold uppercase text-slate-500 mb-2">
                              Action Items &amp; CAPA Linkage
                            </div>
                            <div className="divide-y divide-slate-100">
                              {m.action_items.map((ai, idx) => (
                                <div
                                  key={idx}
                                  className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                                >
                                  <div>
                                    <span className="font-semibold text-slate-800">{ai.description}</span>
                                    <span className="text-slate-500 ml-2">
                                      Owner: {ai.owner || 'Unassigned'} | Due: {formatDate(ai.dueDate)}
                                    </span>
                                  </div>
                                  {ai.capaId && (
                                    <Link
                                      to="/actions"
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold w-fit"
                                    >
                                      Linked CAPA #{ai.capaId}
                                      <ExternalLink className="w-3 h-3" />
                                    </Link>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <>
          {/* ERP Drills KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Drills Logged This Year
              </div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {drillStats.totalThisYear || 0}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Avg Muster Headcount Time
              </div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {formatDuration(drillStats.avgMusterSeconds || 0)}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                100% Accounted Rate
              </div>
              <div className="mt-1 text-2xl font-bold text-emerald-700">
                {drillStats.accountedRate ?? 100}%
              </div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Drills With Identified Gaps
              </div>
              <div className="mt-1 text-2xl font-bold text-amber-600">
                {drillStats.drillsWithGaps || 0}
              </div>
            </div>
          </div>

          {/* ERP Drills List */}
          {drills.length === 0 ? (
            <div className="p-10 text-center rounded-xl border border-dashed border-slate-300 bg-slate-50">
              <Siren className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <h3 className="text-sm font-semibold text-slate-800">
                No Emergency Response / Evacuation drills logged yet
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Log annual or quarterly ERP drills with headcount completion times, accountability verification, identified gaps, and post-drill debrief notes for COR audits.
              </p>
              <button
                onClick={() => setShowDrillModal(true)}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-amber-600 text-white text-xs font-semibold rounded-lg hover:bg-amber-700"
              >
                <Plus className="w-3.5 h-3.5" />
                Log First Emergency Drill
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {drills.map((d) => {
                const withinTarget =
                  Number(d.muster_time_seconds || 0) <= Number(d.target_time_seconds || 300);

                return (
                  <div
                    key={d.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{d.scenario_type}</span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${
                              d.all_accounted
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-red-50 text-red-700 border-red-200'
                            }`}
                          >
                            {d.all_accounted ? (
                              <>
                                <CheckCircle2 className="w-3 h-3" />
                                All Personnel Accounted
                              </>
                            ) : (
                              <>
                                <AlertTriangle className="w-3 h-3" />
                                Accountability Gap
                              </>
                            )}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                              withinTarget
                                ? 'bg-slate-100 text-slate-700'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            Muster: {formatDuration(d.muster_time_seconds)} (Target{' '}
                            {formatDuration(d.target_time_seconds)})
                          </span>
                          {d.linked_capa_id && (
                            <Link
                              to="/actions"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200"
                            >
                              CAPA #{d.linked_capa_id}
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 mt-1.5">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            {formatDate(d.drill_date)}
                          </span>
                          {d.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5" />
                              {d.location}
                            </span>
                          )}
                          <span>Personnel on Site: {d.personnel_count}</span>
                          {d.conducted_by && <span>Coordinator: {d.conducted_by}</span>}
                          {d.job_number && <span>Job: {d.job_number}</span>}
                        </div>

                        {(d.gaps_identified || d.debrief_notes) && (
                          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                              <div className="font-semibold text-slate-700 mb-0.5">
                                Identified Gaps / Deficiencies
                              </div>
                              <div className="text-slate-600 whitespace-pre-wrap">
                                {d.gaps_identified || 'None identified.'}
                              </div>
                            </div>
                            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                              <div className="font-semibold text-slate-700 mb-0.5">
                                Post-Drill Debrief Notes
                              </div>
                              <div className="text-slate-600 whitespace-pre-wrap">
                                {d.debrief_notes || 'No debrief notes recorded.'}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => printDrillReport(d)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Print
                        </button>
                        {canViewAudits && (
                          <button
                            onClick={() => handleDeleteDrill(d.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                            title="Delete drill log"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Modal: Record JHSC Meeting Minutes */}
      {showMeetingModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-slate-700" />
                <h2 className="text-lg font-bold text-slate-900">Record JHSC Meeting Minutes</h2>
              </div>
              <button
                onClick={() => setShowMeetingModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateMeeting} className="p-6 overflow-y-auto space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Meeting Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={meetingForm.title}
                    onChange={(e) => setMeetingForm({ ...meetingForm, title: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Meeting Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={meetingForm.meetingDate}
                    onChange={(e) =>
                      setMeetingForm({ ...meetingForm, meetingDate: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Worker Co-Chair
                  </label>
                  <input
                    type="text"
                    placeholder="Full name"
                    value={meetingForm.workerCochair}
                    onChange={(e) =>
                      setMeetingForm({ ...meetingForm, workerCochair: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Management Co-Chair
                  </label>
                  <input
                    type="text"
                    placeholder="Full name"
                    value={meetingForm.managementCochair}
                    onChange={(e) =>
                      setMeetingForm({ ...meetingForm, managementCochair: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Location / Meeting Room
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Shop Boardroom / Site Trailer 2"
                    value={meetingForm.location}
                    onChange={(e) => setMeetingForm({ ...meetingForm, location: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Job Site (Optional)
                  </label>
                  <select
                    value={meetingForm.jobId}
                    onChange={(e) => setMeetingForm({ ...meetingForm, jobId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="">Company / Division-Wide</option>
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.job_number} - {j.title || j.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Attendees */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">Committee Attendees</label>
                  <button
                    type="button"
                    onClick={() =>
                      setMeetingForm({
                        ...meetingForm,
                        attendees: [
                          ...meetingForm.attendees,
                          { name: '', role: 'worker', present: true }
                        ]
                      })
                    }
                    className="text-xs font-semibold text-amber-600 hover:underline"
                  >
                    + Add Attendee
                  </button>
                </div>
                <div className="space-y-2">
                  {meetingForm.attendees.map((att, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Attendee name"
                        value={att.name}
                        onChange={(e) => {
                          const next = [...meetingForm.attendees];
                          next[idx] = { ...next[idx], name: e.target.value };
                          setMeetingForm({ ...meetingForm, attendees: next });
                        }}
                        className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                      />
                      <select
                        value={att.role}
                        onChange={(e) => {
                          const next = [...meetingForm.attendees];
                          next[idx] = { ...next[idx], role: e.target.value };
                          setMeetingForm({ ...meetingForm, attendees: next });
                        }}
                        className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                      >
                        <option value="worker">Worker Rep</option>
                        <option value="management">Management Rep</option>
                        <option value="guest">Guest / Advisor</option>
                      </select>
                      {meetingForm.attendees.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = meetingForm.attendees.filter((_, i) => i !== idx);
                            setMeetingForm({ ...meetingForm, attendees: next });
                          }}
                          className="p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Minutes Sections */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Review of Previous Minutes &amp; Old Business
                </label>
                <textarea
                  rows={2}
                  value={meetingForm.oldBusiness}
                  onChange={(e) => setMeetingForm({ ...meetingForm, oldBusiness: e.target.value })}
                  placeholder="Summary of carried-forward items and closure status..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Workplace Inspections &amp; Incident / Near-Miss Review
                </label>
                <textarea
                  rows={2}
                  value={meetingForm.inspectionsIncidentsReview}
                  onChange={(e) =>
                    setMeetingForm({ ...meetingForm, inspectionsIncidentsReview: e.target.value })
                  }
                  placeholder="Monthly facility/site inspection findings, incident trends, hazard assessments..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  New Business &amp; Safety Topics
                </label>
                <textarea
                  rows={2}
                  value={meetingForm.newBusiness}
                  onChange={(e) => setMeetingForm({ ...meetingForm, newBusiness: e.target.value })}
                  placeholder="New procedures, seasonal hazards, training updates, worker concerns..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              {/* Action Items */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    Carried-Forward Action Items
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setMeetingForm({
                        ...meetingForm,
                        actionItems: [
                          ...meetingForm.actionItems,
                          { description: '', owner: '', dueDate: '' }
                        ]
                      })
                    }
                    className="text-xs font-semibold text-amber-600 hover:underline"
                  >
                    + Add Action Item
                  </button>
                </div>
                <div className="space-y-2">
                  {meetingForm.actionItems.map((ai, idx) => (
                    <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <input
                        type="text"
                        placeholder="Action item description"
                        value={ai.description}
                        onChange={(e) => {
                          const next = [...meetingForm.actionItems];
                          next[idx] = { ...next[idx], description: e.target.value };
                          setMeetingForm({ ...meetingForm, actionItems: next });
                        }}
                        className="sm:col-span-6 px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Owner"
                        value={ai.owner}
                        onChange={(e) => {
                          const next = [...meetingForm.actionItems];
                          next[idx] = { ...next[idx], owner: e.target.value };
                          setMeetingForm({ ...meetingForm, actionItems: next });
                        }}
                        className="sm:col-span-3 px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                      />
                      <input
                        type="date"
                        value={ai.dueDate}
                        onChange={(e) => {
                          const next = [...meetingForm.actionItems];
                          next[idx] = { ...next[idx], dueDate: e.target.value };
                          setMeetingForm({ ...meetingForm, actionItems: next });
                        }}
                        className="sm:col-span-3 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                      />
                    </div>
                  ))}
                </div>
                <label className="mt-2.5 flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={meetingForm.createCapas}
                    onChange={(e) =>
                      setMeetingForm({ ...meetingForm, createCapas: e.target.checked })
                    }
                    className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                  />
                  Automatically create linked CAPA items in Corrective Actions for each action item
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Next Scheduled JHSC Meeting Date
                  </label>
                  <input
                    type="date"
                    value={meetingForm.nextMeetingDate}
                    onChange={(e) =>
                      setMeetingForm({ ...meetingForm, nextMeetingDate: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowMeetingModal(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save JHSC Minutes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Log Emergency Drill */}
      {showDrillModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Siren className="w-5 h-5 text-amber-600" />
                <h2 className="text-lg font-bold text-slate-900">
                  Log Emergency Response / Evacuation Drill
                </h2>
              </div>
              <button
                onClick={() => setShowDrillModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDrill} className="p-6 overflow-y-auto space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Drill Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={drillForm.drillDate}
                    onChange={(e) => setDrillForm({ ...drillForm, drillDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Emergency Scenario *
                  </label>
                  <select
                    value={drillForm.scenarioType}
                    onChange={(e) => setDrillForm({ ...drillForm, scenarioType: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    {ERP_SCENARIOS.map((sc) => (
                      <option key={sc} value={sc}>
                        {sc}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Site / Muster Point Location
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Yard North Muster Point"
                    value={drillForm.location}
                    onChange={(e) => setDrillForm({ ...drillForm, location: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Job Site (Optional)
                  </label>
                  <select
                    value={drillForm.jobId}
                    onChange={(e) => setDrillForm({ ...drillForm, jobId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="">Company / Yard Facility</option>
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.job_number} - {j.title || j.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Drill Coordinator
                  </label>
                  <input
                    type="text"
                    value={drillForm.conductedBy}
                    onChange={(e) => setDrillForm({ ...drillForm, conductedBy: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Total Personnel on Site
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={drillForm.personnelCount}
                    onChange={(e) => setDrillForm({ ...drillForm, personnelCount: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Muster Time (Min)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={drillForm.musterMinutes}
                    onChange={(e) => setDrillForm({ ...drillForm, musterMinutes: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Muster Time (Sec)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="59"
                    value={drillForm.musterSeconds}
                    onChange={(e) => setDrillForm({ ...drillForm, musterSeconds: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Target Time (Min)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={drillForm.targetMinutes}
                    onChange={(e) => setDrillForm({ ...drillForm, targetMinutes: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={drillForm.allAccounted}
                  onChange={(e) => setDrillForm({ ...drillForm, allAccounted: e.target.checked })}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                All on-site personnel were accounted for at the Muster Point
              </label>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Identified Gaps / Deficiencies
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g., Siren audible volume low in Bay 3, visitor sign-in sheet missing from muster clipboard..."
                  value={drillForm.gapsIdentified}
                  onChange={(e) => setDrillForm({ ...drillForm, gapsIdentified: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
                <label className="mt-2 flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={drillForm.createCapa}
                    onChange={(e) => setDrillForm({ ...drillForm, createCapa: e.target.checked })}
                    className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                  />
                  Auto-create High-Priority CAPA if gaps or accountability deficiencies are recorded
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Post-Drill Debrief Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="Crew feedback, communication radio check results, corrective follow-ups..."
                  value={drillForm.debriefNotes}
                  onChange={(e) => setDrillForm({ ...drillForm, debriefNotes: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowDrillModal(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg text-xs font-semibold bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Emergency Drill Log'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

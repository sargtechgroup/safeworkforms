import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/useAuth';
import {
  ShieldCheck,
  Package,
  Activity,
  KeyRound,
  Download,
  RefreshCw,
  Copy,
  Check,
  Search,
  Printer,
  Lock,
  Loader2
} from 'lucide-react';

export default function EnterpriseHub({ activeDivision }) {
  const { token, isAdmin } = useAuth();
  const [tab, setTab] = useState('packages'); // 'packages' | 'logs' | 'security'

  // Audit Package state
  const [jobs, setJobs] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [pkgJobId, setPkgJobId] = useState('');
  const [pkgDivId, setPkgDivId] = useState('');
  const [pkgFrom, setPkgFrom] = useState(new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
  const [pkgTo, setPkgTo] = useState(new Date().toISOString().slice(0, 10));
  const [pkgData, setPkgData] = useState(null);
  const [loadingPkg, setLoadingPkg] = useState(false);

  // Activity Log state
  const [logs, setLogs] = useState([]);
  const [logSearch, setLogSearch] = useState('');
  const [loadingLogs, setLoadingLogs] = useState(false);

  // SOC 2 Readiness state
  const [soc2Data, setSoc2Data] = useState(null);
  const [loadingSoc2, setLoadingSoc2] = useState(false);

  // Security / SSO / BI state
  const [settings, setSettings] = useState({
    sso_provider: 'none',
    sso_tenant_id: '',
    sso_client_id: '',
    sso_enabled: 0,
    mfa_required: 0,
    bi_api_key: null,
    procore_webhook_url: '',
    sharepoint_site_url: '',
    hris_provider: 'none'
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [copiedUrl, setCopiedUrl] = useState('');

  const headers = { Authorization: `Bearer ${token}` };

  useEffect(() => {
    Promise.all([
      fetch('/api/jobs', { headers }).then((r) => (r.ok ? r.json() : [])),
      fetch('/api/divisions', { headers }).then((r) => (r.ok ? r.json() : [])),
      fetch('/api/enterprise/settings', { headers }).then((r) => (r.ok ? r.json() : null))
    ]).then(([j, d, s]) => {
      setJobs(j || []);
      setDivisions(d || []);
      if (s) setSettings(s);
    });
  }, [token]);

  useEffect(() => {
    if (activeDivision?.id) setPkgDivId(String(activeDivision.id));
  }, [activeDivision?.id]);

  const loadLogs = async () => {
    setLoadingLogs(true);
    try {
      const res = await fetch('/api/enterprise/activity-logs?limit=250', { headers });
      if (res.ok) setLogs(await res.json());
    } finally {
      setLoadingLogs(false);
    }
  };

  const loadSoc2 = async () => {
    setLoadingSoc2(true);
    try {
      const res = await fetch('/api/enterprise/soc2/status', { headers });
      if (res.ok) setSoc2Data(await res.json());
    } finally {
      setLoadingSoc2(false);
    }
  };

  useEffect(() => {
    if (tab === 'logs') loadLogs();
    if (tab === 'soc2') loadSoc2();
  }, [tab]);

  const handleBuildPackage = async () => {
    setLoadingPkg(true);
    try {
      const qs = new URLSearchParams();
      if (pkgJobId) qs.append('jobId', pkgJobId);
      if (pkgDivId) qs.append('divisionId', pkgDivId);
      if (pkgFrom) qs.append('from', pkgFrom);
      if (pkgTo) qs.append('to', pkgTo);
      const res = await fetch(`/api/enterprise/audit-package?${qs.toString()}`, { headers });
      if (res.ok) setPkgData(await res.json());
    } finally {
      setLoadingPkg(false);
    }
  };

  const handleDownloadJsonPackage = () => {
    if (!pkgData) return;
    const blob = new Blob([JSON.stringify(pkgData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Client_Audit_Package_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportLogsCsv = () => {
    const header = ['Timestamp', 'User', 'Role', 'Action', 'Entity Type', 'Entity ID', 'IP Address'];
    const rows = logs.map((l) => [
      l.created_at,
      `"${(l.user_name || '').replace(/"/g, '""')}"`,
      l.user_role || '',
      l.action,
      l.entity_type,
      l.entity_id || '',
      l.ip_address || ''
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SafetyDocs_Audit_Log_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    setSavedMsg('');
    try {
      const res = await fetch('/api/enterprise/settings', {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ssoProvider: settings.sso_provider,
          ssoTenantId: settings.sso_tenant_id,
          ssoClientId: settings.sso_client_id,
          ssoEnabled: Boolean(settings.sso_enabled),
          mfaRequired: Boolean(settings.mfa_required),
          procoreWebhookUrl: settings.procore_webhook_url,
          sharepointSiteUrl: settings.sharepoint_site_url,
          hrisProvider: settings.hris_provider
        })
      });
      if (res.ok) {
        setSavedMsg('Enterprise security & integration settings saved.');
        setTimeout(() => setSavedMsg(''), 3500);
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRotateBiKey = async () => {
    if (!window.confirm('Generate a new read-only Power BI API key? Any existing BI connection using the old key will need updating.')) return;
    const res = await fetch('/api/enterprise/bi-key/rotate', { method: 'POST', headers });
    if (res.ok) {
      const data = await res.json();
      setSettings((s) => ({ ...s, bi_api_key: data.biApiKey }));
    }
  };

  const copyText = (text, key) => {
    navigator.clipboard?.writeText(text);
    setCopiedUrl(key);
    setTimeout(() => setCopiedUrl(''), 2000);
  };

  const filteredLogs = logs.filter((l) => {
    if (!logSearch.trim()) return true;
    const q = logSearch.toLowerCase();
    return (
      (l.user_name || '').toLowerCase().includes(q) ||
      (l.action || '').toLowerCase().includes(q) ||
      (l.entity_type || '').toLowerCase().includes(q) ||
      (l.ip_address || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex-1 bg-white min-h-full flex flex-col">
      <div className="border-b border-slate-200 px-4 sm:px-6 py-4">
        <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-amber-500" />
          <span>Enterprise Compliance, Security &amp; Integrations</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          One-click prime contractor audit packages, immutable activity audit logs, SSO/MFA, and Power BI / ERP feeds.
        </p>
      </div>

      {/* Tabs */}
      <div className="px-4 sm:px-6 border-b border-slate-200 flex space-x-6 text-xs font-semibold overflow-x-auto">
        <button
          onClick={() => setTab('packages')}
          className={`py-3 border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${tab === 'packages' ? 'border-amber-500 text-slate-900' : 'border-transparent text-slate-500'}`}
        >
          <Package className="w-3.5 h-3.5" />
          <span>Client Audit Packages</span>
        </button>
        <button
          onClick={() => setTab('logs')}
          className={`py-3 border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${tab === 'logs' ? 'border-amber-500 text-slate-900' : 'border-transparent text-slate-500'}`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Immutable Activity Log</span>
        </button>
        <button
          onClick={() => setTab('soc2')}
          className={`py-3 border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${tab === 'soc2' ? 'border-amber-500 text-slate-900' : 'border-transparent text-slate-500'}`}
        >
          <Lock className="w-3.5 h-3.5" />
          <span>SOC 2 Controls &amp; Chain</span>
        </button>
        {isAdmin && (
          <button
            onClick={() => setTab('security')}
            className={`py-3 border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${tab === 'security' ? 'border-amber-500 text-slate-900' : 'border-transparent text-slate-500'}`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>SSO, MFA &amp; Power BI / ERP</span>
          </button>
        )}
      </div>

      <div className="flex-1 p-4 sm:p-6 bg-slate-50/40">
        {tab === 'packages' && (
          <div className="max-w-5xl space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-2xs">
              <h2 className="text-sm font-bold text-slate-900">Build Prime Contractor Audit Packet</h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Job Site</label>
                  <select value={pkgJobId} onChange={(e) => setPkgJobId(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white">
                    <option value="">All Jobs</option>
                    {jobs.map((j) => <option key={j.id} value={j.id}>#{j.job_number} — {j.title}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Division</label>
                  <select value={pkgDivId} onChange={(e) => setPkgDivId(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white">
                    <option value="">All Divisions</option>
                    {divisions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">From Date</label>
                  <input type="date" value={pkgFrom} onChange={(e) => setPkgFrom(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">To Date</label>
                  <input type="date" value={pkgTo} onChange={(e) => setPkgTo(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleBuildPackage}
                  disabled={loadingPkg}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {loadingPkg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Package className="w-3.5 h-3.5" />}
                  <span>Generate Audit Package</span>
                </button>
                {pkgData && (
                  <>
                    <button
                      onClick={handleDownloadJsonPackage}
                      className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-md text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download JSON Bundle</span>
                    </button>
                    <button
                      onClick={() => window.print()}
                      className="px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 font-bold rounded-md text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print / Save PDF Dossier</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {pkgData && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-2xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Client HSE Audit Dossier</h3>
                    <p className="text-[11px] text-slate-500">Generated {new Date(pkgData.generatedAt).toLocaleString()}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Signed Forms</p>
                    <p className="text-xl font-extrabold text-slate-900">{pkgData.summary.signedFormsCount}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-[10px] font-bold uppercase text-slate-500">JSA/SWP Sign-Offs</p>
                    <p className="text-xl font-extrabold text-slate-900">{pkgData.summary.documentSignoffsCount}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Worker Certs</p>
                    <p className="text-xl font-extrabold text-slate-900">{pkgData.summary.certificationsCount}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                    <p className="text-[10px] font-bold uppercase text-emerald-700">CAPA Closed</p>
                    <p className="text-xl font-extrabold text-emerald-800">{pkgData.summary.capaClosedCount}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200">
                    <p className="text-[10px] font-bold uppercase text-rose-700">CAPA Open</p>
                    <p className="text-xl font-extrabold text-rose-800">{pkgData.summary.capaOpenCount}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Equipment</p>
                    <p className="text-xl font-extrabold text-slate-900">{pkgData.summary.equipmentCount}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'logs' && (
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder="Filter by user, action, entity, or IP..."
                  className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded text-xs"
                />
              </div>
              <div className="flex items-center gap-2">
                <button onClick={loadLogs} className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 rounded text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer">
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh
                </button>
                <button onClick={handleExportLogsCsv} className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
              </div>
            </div>

            {loadingLogs ? (
              <div className="py-12 text-center text-xs text-slate-400">Loading immutable activity trail...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="px-4 py-2.5 font-bold">Timestamp</th>
                      <th className="px-4 py-2.5 font-bold">User</th>
                      <th className="px-4 py-2.5 font-bold">Action</th>
                      <th className="px-4 py-2.5 font-bold">Entity</th>
                      <th className="px-4 py-2.5 font-bold">IP Address</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredLogs.length === 0 ? (
                      <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">No activity log entries recorded yet.</td></tr>
                    ) : (
                      filteredLogs.map((l) => (
                        <tr key={l.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5 whitespace-nowrap text-slate-500">{new Date(l.created_at).toLocaleString()}</td>
                          <td className="px-4 py-2.5 font-semibold text-slate-800">
                            {l.user_name} <span className="text-[10px] uppercase text-slate-400">({l.user_role || 'system'})</span>
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[11px] font-bold text-blue-700">{l.action}</td>
                          <td className="px-4 py-2.5 text-slate-600">{l.entity_type}{l.entity_id ? ` #${l.entity_id}` : ''}</td>
                          <td className="px-4 py-2.5 font-mono text-[11px] text-slate-400">{l.ip_address || '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'soc2' && (
          <div className="max-w-4xl space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>SOC 2 Technical Controls &amp; Cryptographic Audit Verification</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Live verification of Security (CC6/CC7), Processing Integrity (PI1.4), and Confidentiality (C1.1) controls.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={loadSoc2}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingSoc2 ? 'animate-spin' : ''}`} />
                  <span>Verify SHA-256 Chain</span>
                </button>
                {soc2Data && (
                  <button
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(soc2Data, null, 2)], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `SOC2_Evidence_Report_${new Date().toISOString().slice(0, 10)}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Evidence</span>
                  </button>
                )}
              </div>
            </div>

            {loadingSoc2 || !soc2Data ? (
              <div className="py-10 text-center text-xs text-slate-400">Verifying SOC 2 controls &amp; hash chain...</div>
            ) : (
              <div className="space-y-3">
                <div className={`p-4 rounded-xl border text-xs font-semibold flex items-center justify-between ${
                  soc2Data.chainVerification?.verified
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}>
                  <span>
                    {soc2Data.chainVerification?.verified
                      ? `SHA-256 Audit Log Chain Verified: ${soc2Data.chainVerification.checkedEntries} tamper-evident entries intact.`
                      : `Audit Log Chain Warning: Integrity mismatch at entry #${soc2Data.chainVerification?.brokenAtId}.`}
                  </span>
                  <span className="text-[10px] opacity-75">
                    Checked {new Date(soc2Data.chainVerification?.verifiedAt).toLocaleTimeString()}
                  </span>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 shadow-2xs overflow-hidden">
                  {(soc2Data.controls || []).map((c) => (
                    <div key={c.id} className="px-4 py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">{c.id}</span>
                          <span className="text-xs font-bold text-slate-900">{c.name}</span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">{c.detail}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                        c.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : c.status === 'recommended'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                      }`}>
                        {c.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'security' && isAdmin && (
          <div className="max-w-3xl space-y-5">
            {savedMsg && (
              <div className="px-4 py-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-semibold">
                {savedMsg}
              </div>
            )}

            <form onSubmit={handleSaveSettings} className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 shadow-2xs">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-blue-600" />
                  <span>Single Sign-On (SSO) &amp; Multi-Factor Authentication</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">SSO Identity Provider</label>
                    <select
                      value={settings.sso_provider || 'none'}
                      onChange={(e) => setSettings({ ...settings, sso_provider: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white"
                    >
                      <option value="none">Local Email &amp; Password</option>
                      <option value="entra_id">Microsoft Entra ID (Azure AD)</option>
                      <option value="okta">Okta Workforce Identity</option>
                      <option value="google_workspace">Google Workspace SAML/OIDC</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Tenant ID / Domain</label>
                    <input
                      type="text"
                      value={settings.sso_tenant_id || ''}
                      onChange={(e) => setSettings({ ...settings, sso_tenant_id: e.target.value })}
                      placeholder="e.g. company.onmicrosoft.com"
                      className="w-full px-3 py-2 border border-slate-200 rounded text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">OIDC / SAML Client ID</label>
                    <input
                      type="text"
                      value={settings.sso_client_id || ''}
                      onChange={(e) => setSettings({ ...settings, sso_client_id: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded text-xs"
                    />
                  </div>
                  <div className="flex flex-col justify-center gap-2 pt-3">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(settings.sso_enabled)}
                        onChange={(e) => setSettings({ ...settings, sso_enabled: e.target.checked ? 1 : 0 })}
                      />
                      <span>Enable Corporate SSO Login</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(settings.mfa_required)}
                        onChange={(e) => setSettings({ ...settings, mfa_required: e.target.checked ? 1 : 0 })}
                      />
                      <span>Require 2FA / MFA for Admin &amp; Safety Roles</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <h2 className="text-sm font-bold text-slate-900">ERP, SharePoint, Procore &amp; HRIS Sync</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">SharePoint / OneDrive Site URL</label>
                    <input
                      type="url"
                      value={settings.sharepoint_site_url || ''}
                      onChange={(e) => setSettings({ ...settings, sharepoint_site_url: e.target.value })}
                      placeholder="https://company.sharepoint.com/sites/HSE"
                      className="w-full px-3 py-2 border border-slate-200 rounded text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Procore / ERP Webhook URL</label>
                    <input
                      type="url"
                      value={settings.procore_webhook_url || ''}
                      onChange={(e) => setSettings({ ...settings, procore_webhook_url: e.target.value })}
                      placeholder="https://api.procore.com/..."
                      className="w-full px-3 py-2 border border-slate-200 rounded text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">HRIS / Active Directory Employee Sync</label>
                    <select
                      value={settings.hris_provider || 'none'}
                      onChange={(e) => setSettings({ ...settings, hris_provider: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white"
                    >
                      <option value="none">Manual Roster Management</option>
                      <option value="entra_ad">Microsoft Entra / Active Directory</option>
                      <option value="bamboohr">BambooHR</option>
                      <option value="workday">Workday</option>
                      <option value="adp">ADP Workforce Now</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-md text-xs cursor-pointer"
                >
                  {savingSettings ? 'Saving...' : 'Save Enterprise Settings'}
                </button>
              </div>
            </form>

            {/* Power BI Read-Only Feed */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Power BI / Excel Read-Only JSON Feed</h2>
                  <p className="text-xs text-slate-500">Connect Power BI directly to live SafetyDocs submissions, CAPA, certifications, and equipment.</p>
                </div>
                <button
                  type="button"
                  onClick={handleRotateBiKey}
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded text-xs cursor-pointer shrink-0"
                >
                  {settings.bi_api_key ? 'Rotate API Key' : 'Generate API Key'}
                </button>
              </div>

              {settings.bi_api_key && (
                <div className="space-y-2 pt-1">
                  {['submissions', 'capa', 'certifications', 'equipment'].map((ds) => {
                    const feedUrl = `${window.location.origin}/api/enterprise/bi-feed?dataset=${ds}&apiKey=${settings.bi_api_key}`;
                    return (
                      <div key={ds} className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded text-xs">
                        <div className="min-w-0">
                          <span className="font-bold uppercase text-[10px] text-blue-700 mr-2">{ds}</span>
                          <span className="font-mono text-[11px] text-slate-600 truncate inline-block max-w-md align-bottom">{feedUrl}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyText(feedUrl, ds)}
                          className="px-2 py-1 bg-white border border-slate-200 rounded text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          {copiedUrl === ds ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedUrl === ds ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/useAuth';
import {
  Settings as SettingsIcon,
  Building2,
  Users,
  Briefcase,
  Shield,
  Save,
  Plus,
  Check,
  UserPlus,
  Loader2,
  Database,
  Key,
  RefreshCw,
  Copy,
  Terminal,
  ExternalLink,
  Zap,
  CheckCircle2,
  Activity,
  Pencil,
  Trash2,
  LayoutGrid
} from 'lucide-react';
import { CONFIGURABLE_MODULE_GROUPS, ALL_MODULE_KEYS, MODULE_PRESETS } from '../data/menuModules';

export default function Settings() {
  const { token, isAdmin, user, enabledModules, saveEnabledModules } = useAuth();
  const [activeTab, setActiveTab] = useState('company'); // 'company' | 'modules' | 'users' | 'divisions' | 'integrations'

  // Module visibility state (draft copy edited by admin)
  const [selectedModules, setSelectedModules] = useState(() =>
    Array.isArray(enabledModules) ? enabledModules : ALL_MODULE_KEYS
  );
  const [modulesSaving, setModulesSaving] = useState(false);
  const [modulesMsg, setModulesMsg] = useState('');

  // Enterprise Security: TOTP MFA, Email Alerts & Session Revocation
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [mfaSetupData, setMfaSetupData] = useState(null);
  const [mfaVerifyCode, setMfaVerifyCode] = useState('');
  const [securityMsg, setSecurityMsg] = useState('');
  const [emailStatus, setEmailStatus] = useState({ configured: false, host: null, from: null });
  const [emailBusy, setEmailBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    fetch('/api/auth/mfa/status', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d) setMfaEnabled(Boolean(d.mfaEnabled)); })
      .catch(() => {});
    fetch('/api/company/email-status', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d) setEmailStatus(d); })
      .catch(() => {});
  }, [token]);

  const handleStartMfaSetup = async () => {
    setSecurityMsg('');
    const res = await fetch('/api/auth/mfa/setup', { method: 'POST', headers });
    const data = await res.json();
    if (res.ok) setMfaSetupData(data);
    else setSecurityMsg('Error: ' + (data.error || 'Failed to start MFA setup'));
  };

  const handleVerifyMfa = async (e) => {
    e.preventDefault();
    setSecurityMsg('');
    const res = await fetch('/api/auth/mfa/verify', {
      method: 'POST',
      headers,
      body: JSON.stringify({ code: mfaVerifyCode })
    });
    const data = await res.json();
    if (res.ok) {
      setMfaEnabled(true);
      setMfaSetupData(null);
      setMfaVerifyCode('');
      setSecurityMsg('Authenticator MFA is now active on your account.');
    } else {
      setSecurityMsg('Error: ' + (data.error || 'Invalid MFA code'));
    }
  };

  const handleDisableMfa = async () => {
    if (!window.confirm('Disable Authenticator MFA on your account?')) return;
    const res = await fetch('/api/auth/mfa/disable', { method: 'POST', headers, body: JSON.stringify({}) });
    if (res.ok) {
      setMfaEnabled(false);
      setMfaSetupData(null);
      setSecurityMsg('MFA disabled on your account.');
    }
  };

  const handleRevokeUserSessions = async (u) => {
    if (!window.confirm(`Force-logout all active devices for ${u.first_name} ${u.last_name}?`)) return;
    const res = await fetch(`/api/auth/users/${u.id}/revoke-sessions`, { method: 'POST', headers });
    const data = await res.json();
    setSecurityMsg(res.ok ? `All sessions revoked for ${u.first_name} ${u.last_name}.` : 'Error: ' + (data.error || 'Failed'));
  };

  const handleTestEmail = async (endpoint) => {
    setEmailBusy(true);
    setSecurityMsg('');
    try {
      const res = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify({}) });
      const data = await res.json();
      setSecurityMsg(res.ok ? data.message : 'Error: ' + (data.error || 'Email failed'));
    } finally {
      setEmailBusy(false);
    }
  };

  useEffect(() => {
    setSelectedModules(Array.isArray(enabledModules) ? enabledModules : ALL_MODULE_KEYS);
  }, [enabledModules]);

  const toggleModuleKey = (key) => {
    setSelectedModules((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleGroupModules = (groupKeys, enable) => {
    setSelectedModules((prev) => {
      if (enable) return [...new Set([...prev, ...groupKeys])];
      return prev.filter((k) => !groupKeys.includes(k));
    });
  };

  const handleSaveModules = async () => {
    setModulesSaving(true);
    setModulesMsg('');
    try {
      const payload = selectedModules.length === ALL_MODULE_KEYS.length ? null : selectedModules;
      await saveEnabledModules(payload);
      setModulesMsg('Menu modules saved. Sidebar updated for all users.');
      setTimeout(() => setModulesMsg(''), 4000);
    } catch (err) {
      setModulesMsg('Error: ' + err.message);
    } finally {
      setModulesSaving(false);
    }
  };

  // Company State
  const [company, setCompany] = useState({
    name: '',
    email: '',
    phone: '',
    address: ''
  });
  const [companySaving, setCompanySaving] = useState(false);
  const [companyMsg, setCompanyMsg] = useState('');

  // Users State
  const [users, setUsers] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUser, setNewUser] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    role: 'technician',
    phone: '',
    divisionIds: []
  });

  // Divisions State
  const [showAddDiv, setShowAddDiv] = useState(false);
  const [editingDivId, setEditingDivId] = useState(null);
  const [newDivName, setNewDivName] = useState('');
  const [newDivDesc, setNewDivDesc] = useState('');

  // Integrations & Aimsio State
  const [integrationConfig, setIntegrationConfig] = useState(null);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [testResult, setTestResult] = useState('');
  const [copiedUuid, setCopiedUuid] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [syncingExtDb, setSyncingExtDb] = useState(false);
  const [extDbResult, setExtDbResult] = useState('');
  const [extDbForm, setExtDbForm] = useState({
    host: '',
    port: '3306',
    user: '',
    password: '',
    database: '',
    query: 'SELECT job_number, title, client_name, location, status FROM external_jobs LIMIT 50'
  });

  const [loading, setLoading] = useState(true);

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  };

  const loadAllSettings = async () => {
    try {
      const [compRes, usersRes, divsRes, intRes] = await Promise.all([
        fetch('/api/company', { headers }),
        fetch('/api/auth/users', { headers }),
        fetch('/api/divisions', { headers }),
        fetch('/api/integrations/aimsio/config', { headers })
      ]);

      if (compRes.ok) setCompany(await compRes.json());
      if (usersRes.ok) setUsers(await usersRes.json());
      if (divsRes.ok) setDivisions(await divsRes.json());
      if (intRes.ok) {
        const intData = await intRes.json();
        setIntegrationConfig(intData);
        if (intData.externalDbConfig) {
          setExtDbForm(prev => ({ ...prev, ...intData.externalDbConfig }));
        }
      }
    } catch (err) {
      console.error('Error loading settings:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSimulateAimsio = async () => {
    setTestingWebhook(true);
    setTestResult('');
    try {
      const res = await fetch('/api/integrations/aimsio/simulate-test', {
        method: 'POST',
        headers
      });
      const data = await res.json();
      if (res.ok) {
        setTestResult(data.message || 'Job created successfully!');
        // Refresh integration config to show new log
        const intRes = await fetch('/api/integrations/aimsio/config', { headers });
        if (intRes.ok) setIntegrationConfig(await intRes.json());
      } else {
        alert(data.error || 'Failed to simulate test');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setTestingWebhook(false);
    }
  };

  const handleRegenerateKey = async () => {
    if (!window.confirm('Are you sure you want to regenerate your API key? Any existing webhook integrations using the old key will need to be updated.')) {
      return;
    }
    try {
      const res = await fetch('/api/integrations/aimsio/regenerate-key', {
        method: 'POST',
        headers
      });
      const data = await res.json();
      if (res.ok) {
        setIntegrationConfig(prev => ({ ...prev, apiKey: data.apiKey }));
        alert('API key regenerated successfully.');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    }
  };

  const handleSyncExtDb = async (e) => {
    e.preventDefault();
    setSyncingExtDb(true);
    setExtDbResult('');
    try {
      const res = await fetch('/api/integrations/external-db/sync', {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...extDbForm, saveConfig: true })
      });
      const data = await res.json();
      if (res.ok) {
        setExtDbResult(data.message || `Synchronized ${data.syncedCount} jobs!`);
        // Refresh logs
        const intRes = await fetch('/api/integrations/aimsio/config', { headers });
        if (intRes.ok) setIntegrationConfig(await intRes.json());
      } else {
        alert(data.error || 'External DB sync failed');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setSyncingExtDb(false);
    }
  };

  useEffect(() => {
    loadAllSettings();
  }, [token]);

  const handleSaveCompany = async (e) => {
    e.preventDefault();
    setCompanySaving(true);
    setCompanyMsg('');
    try {
      const res = await fetch('/api/company', {
        method: 'PUT',
        headers,
        body: JSON.stringify(company)
      });
      if (res.ok) {
        setCompanyMsg('Company details updated successfully.');
        setTimeout(() => setCompanyMsg(''), 4000);
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to update company');
      }
    } catch (err) {
      alert('Error updating company: ' + err.message);
    } finally {
      setCompanySaving(false);
    }
  };

  const handleUpdateUserRole = async (userId, newRole) => {
    try {
      const res = await fetch(`/api/auth/users/${userId}/role`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ role: newRole })
      });
      if (res.ok) loadAllSettings();
    } catch (err) {
      alert('Error updating user role');
    }
  };

  const handleToggleDivisionAssignment = async (userId, divisionId, currentDivisionIds) => {
    const updatedIds = currentDivisionIds.includes(divisionId)
      ? currentDivisionIds.filter((id) => id !== divisionId)
      : [...currentDivisionIds, divisionId];

    try {
      const res = await fetch(`/api/auth/users/${userId}/divisions`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ divisionIds: updatedIds })
      });
      if (res.ok) loadAllSettings();
    } catch (err) {
      alert('Error updating division assignments');
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/auth/users', {
        method: 'POST',
        headers,
        body: JSON.stringify(newUser)
      });
      if (res.ok) {
        setShowAddUser(false);
        setNewUser({
          firstName: '',
          lastName: '',
          email: '',
          password: '',
          role: 'technician',
          phone: '',
          divisionIds: []
        });
        loadAllSettings();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to create user');
      }
    } catch (err) {
      alert('Error creating user: ' + err.message);
    }
  };

  const handleSaveDivision = async (e) => {
    e.preventDefault();
    if (!newDivName.trim()) return;

    try {
      const url = editingDivId ? `/api/divisions/${editingDivId}` : '/api/divisions';
      const method = editingDivId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify({ name: newDivName.trim(), description: newDivDesc.trim() })
      });

      if (res.ok) {
        setNewDivName('');
        setNewDivDesc('');
        setEditingDivId(null);
        setShowAddDiv(false);
        loadAllSettings();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to save division');
      }
    } catch (err) {
      alert('Error saving division: ' + err.message);
    }
  };

  const handleDeleteDivision = async (div) => {
    if (!window.confirm(`Remove trade division "${div.name}"? Assigned forms and workers will be unlinked.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/divisions/${div.id}`, {
        method: 'DELETE',
        headers
      });
      if (res.ok) {
        loadAllSettings();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to delete division');
      }
    } catch (err) {
      alert('Error deleting division: ' + err.message);
    }
  };

  const curlExample = `curl -X POST "${window.location.origin}/api/integrations/aimsio/webhook" \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: ${integrationConfig?.apiKey || 'YOUR_COMPANY_KEY'}" \\
  -d '{
    "event": "job.created",
    "data": {
      "jobNumber": "AIM-9901",
      "name": "Pipeline Overhaul & Facility Check",
      "clientName": "TransCanada Pipeline Corp",
      "location": "Fort McMurray, AB",
      "status": "active"
    }
  }'`;

  return (
    <div className="flex-1 bg-white min-h-full flex flex-col">
      {/* Top Header */}
      <div className="border-b border-slate-200 px-6 py-4 flex items-center justify-between bg-white">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <SettingsIcon className="w-5 h-5 text-orange-500" />
            <span>Settings & Administration</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage company details, user roles (Admin / User), and division permissions.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="px-6 border-b border-slate-200 flex space-x-6 text-xs font-semibold bg-white">
        <button
          onClick={() => setActiveTab('company')}
          className={`py-3 border-b-2 transition cursor-pointer flex items-center gap-1.5 ${activeTab === 'company'
              ? 'border-orange-500 text-slate-900 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Company Profile</span>
        </button>

        {isAdmin && (
          <button
            onClick={() => setActiveTab('modules')}
            className={`py-3 border-b-2 transition cursor-pointer flex items-center gap-1.5 ${activeTab === 'modules'
                ? 'border-orange-500 text-slate-900 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>Modules &amp; Menu ({selectedModules.length}/{ALL_MODULE_KEYS.length})</span>
          </button>
        )}

        <button
          onClick={() => setActiveTab('users')}
          className={`py-3 border-b-2 transition cursor-pointer flex items-center gap-1.5 ${activeTab === 'users'
              ? 'border-orange-500 text-slate-900 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
        >
          <Users className="w-4 h-4" />
          <span>Users & Permissions ({users.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('divisions')}
          className={`py-3 border-b-2 transition cursor-pointer flex items-center gap-1.5 ${activeTab === 'divisions'
              ? 'border-orange-500 text-slate-900 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>Trade Divisions ({divisions.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('integrations')}
          className={`py-3 border-b-2 transition cursor-pointer flex items-center gap-1.5 ${activeTab === 'integrations'
              ? 'border-orange-500 text-slate-900 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
        >
          <Database className="w-4 h-4" />
          <span>Aimsio & Job Sync API</span>
        </button>

        <button
          onClick={() => setActiveTab('security')}
          className={`py-3 border-b-2 transition cursor-pointer flex items-center gap-1.5 ${activeTab === 'security'
              ? 'border-orange-500 text-slate-900 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
        >
          <Shield className="w-4 h-4" />
          <span>Security, MFA &amp; Alerts</span>
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 p-6 overflow-y-auto">
        {/* Tab 1: Company Profile */}
        {activeTab === 'company' && (
          <div className="max-w-xl space-y-4">
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">Company Information</h2>
              <p className="text-xs text-slate-500">
                All safety documents, technicians, and site audits are isolated under this company account.
              </p>
            </div>

            {/* Company Identifier & UUID Card */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Company Unique UUID (Tenant Key)
                  </span>
                  <div className="font-mono text-xs font-bold text-slate-900 select-all mt-0.5">
                    {company.uuid || 'e6365603-dd97-49d5-afbe-7df91db57573'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(company.uuid || 'e6365603-dd97-49d5-afbe-7df91db57573');
                    setCopiedUuid(true);
                    setTimeout(() => setCopiedUuid(false), 2000);
                  }}
                  className="px-2.5 py-1 text-xs bg-white hover:bg-slate-100 border border-slate-200 rounded font-semibold text-slate-700 transition flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  <span>{copiedUuid ? 'Copied!' : 'Copy UUID'}</span>
                </button>
              </div>

              <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
                <span>Account ID: <strong className="text-slate-700 font-mono">#{company.id || 1}</strong></span>
                <span>Active Isolation: <strong className="text-emerald-700 font-semibold">Strict Multi-Tenant Scoped</strong></span>
              </div>
            </div>

            {companyMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded font-medium">
                {companyMsg}
              </div>
            )}

            <form onSubmit={handleSaveCompany} className="space-y-3">
              {/* Company Logo Upload */}
              <div>
                <label className="block text-xs uppercase font-semibold text-slate-700 mb-1">
                  Company Logo (Shown on all PDFs &amp; Documents)
                </label>
                <div className="flex items-center space-x-4 p-3 bg-slate-50 border border-slate-200 rounded">
                  {company.logo_data ? (
                    <img
                      src={company.logo_data}
                      alt="Company Logo"
                      className="h-12 max-w-[160px] object-contain bg-white p-1 border border-slate-200 rounded"
                    />
                  ) : (
                    <div className="h-12 w-32 flex items-center justify-center bg-white border border-dashed border-slate-300 rounded text-[11px] text-slate-400">
                      No Logo Set
                    </div>
                  )}

                  {isAdmin && (
                    <div className="flex items-center space-x-2">
                      <label className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded text-xs font-semibold text-slate-700 cursor-pointer transition">
                        <span>{company.logo_data ? 'Change Logo' : 'Upload Logo (PNG / JPG)'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/jpg"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setCompany((prev) => ({ ...prev, logo_data: reader.result }));
                            };
                            reader.readAsDataURL(file);
                          }}
                        />
                      </label>
                      {company.logo_data && (
                        <button
                          type="button"
                          onClick={() => setCompany((prev) => ({ ...prev, logo_data: '' }))}
                          className="px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:text-rose-800 cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase font-semibold text-slate-700 mb-1">
                  Company Name *
                </label>
                <input
                  type="text"
                  value={company.name || ''}
                  onChange={(e) => setCompany({ ...company, name: e.target.value })}
                  required
                  disabled={!isAdmin}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:ring-1 focus:ring-orange-500 disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs uppercase font-semibold text-slate-700 mb-1">
                  Company Email
                </label>
                <input
                  type="email"
                  value={company.email || ''}
                  onChange={(e) => setCompany({ ...company, email: e.target.value })}
                  disabled={!isAdmin}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:ring-1 focus:ring-orange-500 disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs uppercase font-semibold text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={company.phone || ''}
                  onChange={(e) => setCompany({ ...company, phone: e.target.value })}
                  disabled={!isAdmin}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:ring-1 focus:ring-orange-500 disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs uppercase font-semibold text-slate-700 mb-1">
                  Headquarters / Address
                </label>
                <input
                  type="text"
                  value={company.address || ''}
                  onChange={(e) => setCompany({ ...company, address: e.target.value })}
                  disabled={!isAdmin}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:ring-1 focus:ring-orange-500 disabled:bg-slate-50"
                />
              </div>

              {isAdmin && (
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={companySaving}
                    className="flex items-center space-x-1.5 px-4 py-2 bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold rounded text-xs transition cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{companySaving ? 'Saving...' : 'Save Company Details'}</span>
                  </button>
                </div>
              )}
            </form>
          </div>
        )}

        {/* Tab 2: Users & Permissions */}
        {activeTab === 'users' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Company Users & Technicians</h2>
                <p className="text-xs text-slate-500">
                  Assign user roles (Admin vs Technician) and assign technicians to trade divisions.
                </p>
              </div>

              {isAdmin && (
                <button
                  onClick={() => setShowAddUser(true)}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold rounded text-xs transition cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add New User</span>
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-md overflow-hidden bg-white">
              {users.map((u) => (
                <div key={u.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50 transition">
                  {/* User info */}
                  <div className="min-w-0 pr-4">
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-xs text-slate-900">{u.first_name} {u.last_name}</span>
                      <span className="text-xs text-slate-400">•</span>
                      <span className="text-xs text-slate-500">{u.email}</span>
                    </div>

                    {/* Assigned Divisions */}
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      <span className="text-[11px] font-semibold text-slate-400 mr-1">Divisions:</span>
                      {divisions.map((div) => {
                        const isAssigned = (u.divisionIds || []).includes(div.id);
                        return (
                          <button
                            key={div.id}
                            type="button"
                            disabled={!isAdmin}
                            onClick={() => handleToggleDivisionAssignment(u.id, div.id, u.divisionIds || [])}
                            className={`px-2 py-0.5 rounded text-[11px] font-medium border transition cursor-pointer ${isAssigned
                                ? 'bg-orange-50 border-orange-300 text-orange-800 font-bold'
                                : 'bg-white border-slate-200 text-slate-400 hover:border-slate-300'
                              }`}
                          >
                            {div.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Role Selector */}
                  <div className="flex items-center space-x-2 shrink-0">
                    <span className="text-xs text-slate-500 font-medium">Role:</span>
                    <select
                      value={u.role}
                      disabled={!isAdmin || u.id === user?.id}
                      onChange={(e) => handleUpdateUserRole(u.id, e.target.value)}
                      className="px-2.5 py-1 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:ring-1 focus:ring-orange-500 disabled:bg-slate-50"
                    >
                      <option value="technician">Technician / User</option>
                      <option value="admin">Administrator</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Divisions */}
        {activeTab === 'divisions' && (
          <div className="space-y-4 max-w-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Company Trade Divisions</h2>
                <p className="text-xs text-slate-500">
                  Trade divisions split safety documents, forms, and technician access.
                </p>
              </div>

              {isAdmin && (
                <button
                  onClick={() => {
                    setEditingDivId(null);
                    setNewDivName('');
                    setNewDivDesc('');
                    setShowAddDiv(true);
                  }}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold rounded text-xs transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Division</span>
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-md bg-white">
              {divisions.map((div) => (
                <div key={div.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50 transition gap-3">
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold text-slate-900 truncate">{div.name}</h3>
                    <p className="text-xs text-slate-400 mt-0.5 truncate">{div.description || 'No description'}</p>
                  </div>
                  <div className="flex items-center space-x-3 shrink-0">
                    <span className="text-xs text-slate-500">
                      {div.technician_count || 0} Technicians Assigned
                    </span>
                    {isAdmin && (
                      <div className="flex items-center space-x-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDivId(div.id);
                            setNewDivName(div.name);
                            setNewDivDesc(div.description || '');
                            setShowAddDiv(true);
                          }}
                          className="p-1.5 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded transition cursor-pointer"
                          title="Edit Division"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDivision(div)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition cursor-pointer"
                          title="Remove Division"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 4: Integrations & Aimsio Sync */}
        {activeTab === 'integrations' && (
          <div className="space-y-6 max-w-4xl">
            {/* Overview Banner */}
            <div className="border-b border-slate-100 pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Database className="w-4 h-4 text-orange-500" />
                    <span>Aimsio & External Job Synchronization</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Automatically ingest newly created Job Numbers, project names, clients, and locations from Aimsio or an external database as soon as they are created.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={testingWebhook}
                  onClick={handleSimulateAimsio}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-slate-950 font-bold rounded text-xs transition cursor-pointer shadow-xs"
                >
                  {testingWebhook ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                  <span>{testingWebhook ? 'Syncing Test Job...' : 'Test Ingest Aimsio Job'}</span>
                </button>
              </div>

              {testResult && (
                <div className="mt-3 p-3 bg-emerald-50 border border-emerald-200 rounded text-emerald-800 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{testResult}</span>
                </div>
              )}
            </div>

            {/* 1. Inbound Webhook Configuration */}
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="p-1.5 bg-orange-50 text-orange-600 rounded">
                    <Terminal className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 uppercase">
                      1. Inbound Webhook API (Real-Time Ingestion)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Configure this webhook in Aimsio (Settings &gt; Webhooks &gt; Job Created) or trigger it from your backend/ERP.
                    </p>
                  </div>
                </div>

                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded border border-emerald-200 uppercase">
                  Active & Listening
                </span>
              </div>

              {/* Webhook URL */}
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600 uppercase">
                  Target Ingestion URL
                </label>
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    readOnly
                    value={`${window.location.origin}/api/integrations/aimsio/webhook`}
                    className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded text-xs font-mono text-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(`${window.location.origin}/api/integrations/aimsio/webhook`);
                      setCopiedUrl(true);
                      setTimeout(() => setCopiedUrl(false), 2500);
                    }}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded text-xs transition cursor-pointer flex items-center gap-1 shrink-0"
                  >
                    {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedUrl ? 'Copied!' : 'Copy URL'}</span>
                  </button>
                </div>
              </div>

              {/* Company API Secret Key */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-bold text-slate-600 uppercase">
                    Company API Secret Key (Header: x-api-key)
                  </label>
                  <button
                    type="button"
                    onClick={handleRegenerateKey}
                    className="text-[11px] text-slate-500 hover:text-slate-800 underline flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Regenerate Key</span>
                  </button>
                </div>

                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    readOnly
                    value={integrationConfig?.apiKey || 'Loading...'}
                    className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded text-xs font-mono text-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (integrationConfig?.apiKey) {
                        navigator.clipboard.writeText(integrationConfig.apiKey);
                        setCopiedKey(true);
                        setTimeout(() => setCopiedKey(false), 2500);
                      }
                    }}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded text-xs transition cursor-pointer flex items-center gap-1 shrink-0"
                  >
                    {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Key className="w-3.5 h-3.5" />}
                    <span>{copiedKey ? 'Copied!' : 'Copy Key'}</span>
                  </button>
                </div>
              </div>

              {/* Expected JSON Payload Example */}
              <div className="bg-slate-900 rounded-md p-3.5 text-[11px] font-mono text-slate-200 overflow-x-auto space-y-2">
                <div className="text-slate-400 font-sans text-xs font-bold uppercase tracking-wide">
                  Supported Aimsio Webhook Payload Example:
                </div>
                <pre className="text-emerald-400 leading-relaxed">
                  {curlExample}
                </pre>
              </div>
            </div>

            {/* 2. Direct External Database Connector (SQL Pull) */}
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="p-1.5 bg-blue-50 text-blue-600 rounded">
                    <Database className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 uppercase">
                      2. Direct External Database Pull Connector
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Optionally pull job numbers directly from another MariaDB / MySQL database on demand.
                    </p>
                  </div>
                </div>
              </div>

              {extDbResult && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-emerald-800 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{extDbResult}</span>
                </div>
              )}

              <form onSubmit={handleSyncExtDb} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      External Host
                    </label>
                    <input
                      type="text"
                      value={extDbForm.host}
                      onChange={(e) => setExtDbForm({ ...extDbForm, host: e.target.value })}
                      placeholder="e.g. sql.myenergycompany.com"
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      Port
                    </label>
                    <input
                      type="text"
                      value={extDbForm.port}
                      onChange={(e) => setExtDbForm({ ...extDbForm, port: e.target.value })}
                      placeholder="3306"
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      Database Name
                    </label>
                    <input
                      type="text"
                      value={extDbForm.database}
                      onChange={(e) => setExtDbForm({ ...extDbForm, database: e.target.value })}
                      placeholder="aimsio_dispatch"
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      DB Username
                    </label>
                    <input
                      type="text"
                      value={extDbForm.user}
                      onChange={(e) => setExtDbForm({ ...extDbForm, user: e.target.value })}
                      placeholder="dispatch_reader"
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      DB Password
                    </label>
                    <input
                      type="password"
                      value={extDbForm.password}
                      onChange={(e) => setExtDbForm({ ...extDbForm, password: e.target.value })}
                      placeholder="••••••••••••"
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    SQL Extraction Query
                  </label>
                  <input
                    type="text"
                    value={extDbForm.query}
                    onChange={(e) => setExtDbForm({ ...extDbForm, query: e.target.value })}
                    placeholder="SELECT job_number, title, client_name, location, status FROM jobs"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono text-slate-900"
                  />
                </div>

                <div className="pt-1 flex justify-end">
                  <button
                    type="submit"
                    disabled={syncingExtDb || !extDbForm.host}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold rounded text-xs transition cursor-pointer flex items-center gap-1.5 shadow-xs"
                  >
                    {syncingExtDb ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                    <span>{syncingExtDb ? 'Connecting & Pulling...' : 'Test Connection & Sync from Database'}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* 3. Ingestion & Sync Activity Logs */}
            <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Activity className="w-4 h-4 text-orange-500" />
                  <h3 className="text-xs font-bold text-slate-900 uppercase">
                    Recent Integration Events & Ingestion Logs
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400">
                  {integrationConfig?.logs?.length || 0} events recorded
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {!integrationConfig?.logs || integrationConfig.logs.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    No integration events logged yet. Click "Test Ingest Aimsio Job" above to simulate your first event.
                  </div>
                ) : (
                  integrationConfig.logs.map((log) => (
                    <div key={log.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50 transition text-xs">
                      <div className="space-y-0.5 min-w-0 pr-3">
                        <div className="flex items-center space-x-2">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${log.status === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}>
                            {log.status}
                          </span>
                          <span className="font-bold text-slate-900 uppercase text-[11px]">
                            {log.source}: {log.event_type}
                          </span>
                          {log.job_number && (
                            <span className="font-mono text-[10px] bg-slate-100 text-slate-700 px-1 py-0.2 rounded font-semibold">
                              #{log.job_number}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">
                          {log.details}
                        </p>
                      </div>

                      <div className="text-[10px] text-slate-400 whitespace-nowrap">
                        {new Date(log.created_at).toLocaleString()}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab: Modules & Menu Configuration (Admin Only) */}
        {activeTab === 'modules' && isAdmin && (
          <div className="max-w-4xl space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Menu &amp; Module Visibility
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Choose which modules appear in the left navigation menu for your company. Home, Help &amp; Docs, and Settings remain always visible.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveModules}
                disabled={modulesSaving}
                className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold rounded-lg cursor-pointer shrink-0"
              >
                {modulesSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>{modulesSaving ? 'Saving...' : 'Save Menu Configuration'}</span>
              </button>
            </div>

            {modulesMsg && (
              <div
                className={`px-3.5 py-2.5 rounded-lg text-xs font-medium border ${
                  modulesMsg.startsWith('Error')
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}
              >
                {modulesMsg}
              </div>
            )}

            {/* Quick Presets */}
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-700">Quick Presets:</span>
              <div className="flex flex-wrap gap-2">
                {MODULE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedModules(preset.keys)}
                    className="px-3 py-1.5 rounded-md text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:border-orange-500 hover:text-slate-900 cursor-pointer transition"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Grouped Module Toggles */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {CONFIGURABLE_MODULE_GROUPS.map((group) => {
                const groupKeys = group.modules.map((m) => m.key);
                const activeCount = groupKeys.filter((k) => selectedModules.includes(k)).length;
                const allSelected = activeCount === groupKeys.length;

                return (
                  <div
                    key={group.id}
                    className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                  >
                    <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                          {group.label} ({activeCount}/{groupKeys.length})
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">{group.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleGroupModules(groupKeys, !allSelected)}
                        className="text-[11px] font-semibold text-orange-600 hover:underline shrink-0 cursor-pointer"
                      >
                        {allSelected ? 'Hide All' : 'Show All'}
                      </button>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {group.modules.map((mod) => {
                        const checked = selectedModules.includes(mod.key);
                        return (
                          <label
                            key={mod.key}
                            className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-slate-50 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900">{mod.label}</div>
                              <div className="text-[11px] text-slate-500 mt-0.5">{mod.description}</div>
                            </div>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleModuleKey(mod.key)}
                              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-orange-500 focus:ring-orange-500 cursor-pointer shrink-0"
                            />
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab: Security, TOTP MFA, Session Revocation & Enterprise Email Alerting */}
        {activeTab === 'security' && (
          <div className="max-w-4xl space-y-6">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Enterprise Security, Authenticator MFA &amp; Automated Email Alerting
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Enroll TOTP 2-Factor Authentication, force-logout lost devices, and verify SMTP alerting for critical incidents and compliance reports.
              </p>
            </div>

            {securityMsg && (
              <div
                className={`px-3.5 py-2.5 rounded-lg text-xs font-medium border ${
                  securityMsg.startsWith('Error')
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}
              >
                {securityMsg}
              </div>
            )}

            {/* 1. Authenticator App MFA Card */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                    Authenticator App MFA (Google / Microsoft Authenticator)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Status:{' '}
                    <strong className={mfaEnabled ? 'text-emerald-700' : 'text-amber-700'}>
                      {mfaEnabled ? 'Enabled & Protected' : 'Not Enrolled'}
                    </strong>
                  </p>
                </div>
                {mfaEnabled ? (
                  <button
                    type="button"
                    onClick={handleDisableMfa}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    Disable MFA
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStartMfaSetup}
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
                  >
                    Enroll Authenticator MFA
                  </button>
                )}
              </div>

              {mfaSetupData && !mfaEnabled && (
                <div className="mt-3 p-4 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div className="flex flex-col items-center">
                    <img
                      src={mfaSetupData.qrUrl}
                      alt="MFA QR Code"
                      className="w-40 h-40 rounded border border-slate-300 bg-white p-1"
                    />
                    <span className="mt-2 text-[11px] font-mono text-slate-600 select-all">
                      Secret: {mfaSetupData.secret}
                    </span>
                  </div>
                  <form onSubmit={handleVerifyMfa} className="space-y-3">
                    <p className="text-xs text-slate-700">
                      1. Scan this QR code with Google Authenticator or Microsoft Authenticator.<br />
                      2. Enter the 6-digit code below to activate MFA.
                    </p>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={mfaVerifyCode}
                      onChange={(e) => setMfaVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Enter 6-digit code"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-center text-sm tracking-widest"
                    />
                    <button
                      type="submit"
                      className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs cursor-pointer"
                    >
                      Verify &amp; Activate MFA
                    </button>
                  </form>
                </div>
              )}
            </div>

            {/* 2. Enterprise Email Alerting (Admin Only) */}
            {isAdmin && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                      Transactional Email Alerting (SMTP / SendGrid / SES)
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {emailStatus.configured
                        ? `Connected to ${emailStatus.host} (From: ${emailStatus.from}). Automatic emails active for Critical/WCB Incidents & Worker Compliance Reports.`
                        : 'SMTP not configured yet. Add SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM to server/.env to enable automated emails.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={emailBusy}
                      onClick={() => handleTestEmail('/api/company/test-email')}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                    >
                      Send Test Email
                    </button>
                    <button
                      type="button"
                      disabled={emailBusy}
                      onClick={() => handleTestEmail('/api/company/send-expiry-digest')}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
                    >
                      Email Expiring Certs Digest
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 3. Active Device Session Revocation (Admin Force-Logout) */}
            {isAdmin && (
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="px-5 py-3 bg-slate-50 border-b border-slate-200">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                    Force-Logout Active Sessions (Lost Tablet / Immediate Offboarding)
                  </h3>
                </div>
                <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                  {users.map((u) => (
                    <div key={u.id} className="px-5 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-semibold text-slate-900">
                          {u.first_name} {u.last_name}
                        </span>
                        <span className="text-slate-500 ml-2">{u.email}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRevokeUserSessions(u)}
                        className="px-2.5 py-1 rounded border border-red-200 text-red-700 hover:bg-red-50 font-semibold text-[11px] cursor-pointer"
                      >
                        Force Logout All Devices
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal: Add User */}
      {showAddUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-5 space-y-3 shadow-xl">
            <h3 className="font-bold text-slate-900 text-sm">Add New User to Company</h3>
            <form onSubmit={handleCreateUser} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">First Name *</label>
                  <input
                    type="text"
                    value={newUser.firstName}
                    onChange={(e) => setNewUser({ ...newUser, firstName: e.target.value })}
                    required
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Last Name *</label>
                  <input
                    type="text"
                    value={newUser.lastName}
                    onChange={(e) => setNewUser({ ...newUser, lastName: e.target.value })}
                    required
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Email *</label>
                <input
                  type="email"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  required
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Password *</label>
                <input
                  type="password"
                  value={newUser.password}
                  onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                  required
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Role *</label>
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                >
                  <option value="technician">Technician / User</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddUser(false)}
                  className="px-3 py-1 text-xs text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1 bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold rounded text-xs cursor-pointer"
                >
                  Create User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add / Edit Division */}
      {showAddDiv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-sm p-5 space-y-3 shadow-xl">
            <h3 className="font-bold text-slate-900 text-sm">
              {editingDivId ? 'Edit Trade Division' : 'Create Trade Division'}
            </h3>
            <form onSubmit={handleSaveDivision} className="space-y-3">
              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Division Name *</label>
                <input
                  type="text"
                  value={newDivName}
                  onChange={(e) => setNewDivName(e.target.value)}
                  placeholder="e.g. Electrical & Power"
                  required
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Description</label>
                <input
                  type="text"
                  value={newDivDesc}
                  onChange={(e) => setNewDivDesc(e.target.value)}
                  placeholder="Scope or trade duties"
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                />
              </div>
              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddDiv(false)}
                  className="px-3 py-1 text-xs text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1 bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold rounded text-xs cursor-pointer"
                >
                  Save Division
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

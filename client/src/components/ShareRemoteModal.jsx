import React, { useState, useEffect } from 'react';
import {
  X,
  Share2,
  Copy,
  Check,
  Send,
  User,
  Building2,
  Mail,
  Search,
  ExternalLink,
  CheckCircle2,
  Clock
} from 'lucide-react';

export default function ShareRemoteModal({
  isOpen,
  onClose,
  submissionId,
  remoteToken,
  formTitle,
  jobNumber,
  token
}) {
  const [copied, setCopied] = useState(false);
  const [workers, setWorkers] = useState([]);
  const [searchWorker, setSearchWorker] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);

  // External client / sub form
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientType, setRecipientType] = useState('client');

  const [sending, setSending] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [dueAt, setDueAt] = useState('');

  const remoteUrl = remoteToken ? `${window.location.origin}/sign-remote/${remoteToken}` : '';

  useEffect(() => {
    if (!isOpen || !token) return;

    fetch('/api/auth/workers', {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setWorkers(data))
      .catch(() => {});
  }, [isOpen, token]);

  if (!isOpen) return null;

  const handleCopyLink = () => {
    if (!remoteUrl) return;
    navigator.clipboard.writeText(remoteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSendToAppUser = async () => {
    if (!selectedUser) {
      alert('Please select an in-app worker first.');
      return;
    }
    setSending(true);
    setSuccessMsg('');
    try {
      const res = await fetch(`/api/forms/submissions/${submissionId}/request-signature`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          recipientUserId: selectedUser.id,
          recipientName: `${selectedUser.first_name} ${selectedUser.last_name}`,
          recipientType: 'worker',
          sendEmail: false,
          dueAt: dueAt ? new Date(dueAt).toISOString() : null
        })
      });

      if (res.ok) {
        setSuccessMsg(`Signature request sent to ${selectedUser.first_name} ${selectedUser.last_name}! It now appears in their app dashboard.`);
        setSelectedUser(null);
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to send signature request');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setSending(false);
    }
  };

  const handleSendToClientOrSub = async (e) => {
    e.preventDefault();
    if (!recipientName.trim()) {
      alert('Please enter recipient name.');
      return;
    }
    setSending(true);
    setSuccessMsg('');
    try {
      const res = await fetch(`/api/forms/submissions/${submissionId}/request-signature`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          recipientName: recipientName.trim(),
          recipientEmail: recipientEmail.trim() || null,
          recipientType,
          dueAt: dueAt ? new Date(dueAt).toISOString() : null
        })
      });

      const data = await res.json();
      if (res.ok) {
        if (data.emailSent) {
          setSuccessMsg(`Official document & signature request emailed directly to ${recipientEmail}!`);
        } else {
          setSuccessMsg(`Remote signing invite generated for ${recipientName}! Share the link with them.`);
        }
        setRecipientName('');
        setRecipientEmail('');
      } else {
        alert(data.error || 'Failed to send request');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setSending(false);
    }
  };

  const filteredWorkers = workers.filter((w) => {
    if (!searchWorker.trim()) return true;
    const q = searchWorker.toLowerCase();
    const name = `${w.first_name} ${w.last_name}`.toLowerCase();
    return name.includes(q) || w.email?.toLowerCase().includes(q);
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-white">
          <div className="flex items-center space-x-2">
            <Share2 className="w-4 h-4 text-orange-500" />
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Send Document for Remote Signature</h3>
              <p className="text-[11px] text-slate-400">
                {formTitle} {jobNumber ? `• #${jobNumber}` : ''}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-md text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Optional Sign-By Deadline */}
          <div className="bg-amber-50/60 border border-amber-200/80 rounded-lg p-3.5 space-y-1.5">
            <label className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>Sign By (Optional Deadline)</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="datetime-local"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
                className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-amber-500"
              />
              {dueAt && (
                <button
                  type="button"
                  onClick={() => setDueAt('')}
                  className="px-2.5 py-1.5 text-xs text-slate-500 hover:text-slate-800 bg-white border border-slate-200 rounded cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* 1. Share Public Link */}
          {remoteUrl && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2">
              <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase">
                <ExternalLink className="w-3.5 h-3.5 text-orange-600" />
                <span>1. Shareable Direct Link</span>
              </span>
              <p className="text-[11px] text-slate-500">
                Anyone with this link can view this document and sign on phone, tablet, or desktop without logging in.
              </p>
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  readOnly
                  value={remoteUrl}
                  className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 font-mono"
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="px-3 py-1.5 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded text-xs transition cursor-pointer flex items-center gap-1 shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
            </div>
          )}

          {/* 2. Dispatch to In-App User */}
          <div className="border border-slate-200 rounded-lg p-3.5 space-y-2.5">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase">
              <User className="w-3.5 h-3.5 text-blue-600" />
              <span>2. Send to User on Application</span>
            </span>
            <p className="text-[11px] text-slate-500">
              Assign this form to a registered technician or worker. It will show up on their home dashboard under "Pending Signatures".
            </p>

            <div className="space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={searchWorker}
                  onChange={(e) => setSearchWorker(e.target.value)}
                  placeholder="Type to filter workers..."
                  className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="max-h-32 overflow-y-auto border border-slate-200 rounded divide-y divide-slate-100 bg-white">
                {filteredWorkers.length === 0 ? (
                  <div className="p-3 text-center text-xs text-slate-400">No workers found</div>
                ) : (
                  filteredWorkers.map((w) => {
                    const isSelected = selectedUser?.id === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setSelectedUser(w)}
                        className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between cursor-pointer transition ${
                          isSelected ? 'bg-blue-50 text-blue-900 font-bold' : 'hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <div>
                          <span>{w.first_name} {w.last_name}</span>
                          <span className="ml-2 text-[10px] text-slate-400 capitalize">({w.role})</span>
                        </div>
                        <span className="text-[10px] text-slate-400">{w.email}</span>
                      </button>
                    );
                  })
                )}
              </div>

              <button
                type="button"
                disabled={!selectedUser || sending}
                onClick={handleSendToAppUser}
                className="w-full py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold rounded text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Send className="w-3 h-3" />
                <span>
                  {sending
                    ? 'Sending...'
                    : selectedUser
                    ? `Send Signature Request to ${selectedUser.first_name}`
                    : 'Select a User to Request Signature'}
                </span>
              </button>
            </div>
          </div>

          {/* 3. Send to Client or Sub-Contractor */}
          <div className="border border-slate-200 rounded-lg p-3.5 space-y-2.5">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase">
              <Building2 className="w-3.5 h-3.5 text-slate-600" />
              <span>3. Send to External Client or Sub-Contractor</span>
            </span>
            <form onSubmit={handleSendToClientOrSub} className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                    Role Category
                  </label>
                  <select
                    value={recipientType}
                    onChange={(e) => setRecipientType(e.target.value)}
                    className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800"
                  >
                    <option value="client">Client Representative</option>
                    <option value="subcontractor">Sub-Contractor</option>
                    <option value="worker">External Worker</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="e.g. John Doe"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                  Email Address (Optional)
                </label>
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="client@energycompany.com"
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800"
                />
                <p className="text-[10px] text-slate-400 mt-0.5">
                  If email is provided, the document and digital sign-off link will be emailed to the client.
                </p>
              </div>

              <button
                type="submit"
                disabled={sending || !recipientName.trim()}
                className="w-full py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white font-bold rounded text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Mail className="w-3 h-3" />
                <span>
                  {sending
                    ? 'Dispatching...'
                    : recipientEmail
                    ? 'Email Document & Signing Link to Client'
                    : 'Log & Generate Client Signing Link'}
                </span>
              </button>
            </form>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-white border border-slate-300 text-slate-700 font-semibold rounded text-xs hover:bg-slate-100 transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import {
  X,
  Mail,
  Send,
  FileCheck2,
  CheckCircle2,
  Loader2,
  Paperclip,
  ExternalLink
} from 'lucide-react';

export default function EmailDocumentModal({
  isOpen,
  onClose,
  submissionId,
  formTitle = 'Safety Document',
  jobNumber = 'General',
  token
}) {
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);

  if (!isOpen) return null;

  const handleSendEmail = async (e) => {
    e.preventDefault();
    if (!recipientEmail.trim()) {
      alert('Please enter a recipient email address.');
      return;
    }

    setSending(true);
    setResult(null);

    try {
      const res = await fetch(`/api/forms/submissions/${submissionId}/send-email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          recipientEmail: recipientEmail.trim(),
          recipientName: recipientName.trim() || 'Valued Client',
          customMessage: customMessage.trim()
        })
      });

      const data = await res.json();
      if (res.ok) {
        setResult({
          success: true,
          message: data.message || `Document emailed to ${recipientEmail}`,
          previewUrl: data.details?.previewUrl
        });
      } else {
        alert(data.error || 'Failed to send email');
      }
    } catch (err) {
      alert('Error sending email: ' + err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md overflow-hidden shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-white">
          <div className="flex items-center space-x-2">
            <span className="p-1.5 bg-orange-50 text-orange-600 rounded">
              <Mail className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-bold text-slate-900 text-xs uppercase">Email Document to Client</h3>
              <p className="text-[11px] text-slate-400">
                {formTitle} • #{jobNumber}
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

        {/* Form Body */}
        <div className="p-5 space-y-4">
          {result && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-emerald-800 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{result.message}</span>
              </div>
              {result.previewUrl && (
                <div className="pt-1">
                  <a
                    href={result.previewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-700 underline font-semibold flex items-center gap-1"
                  >
                    <span>View Test Email Preview</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSendEmail} className="space-y-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Client / Recipient Email *
              </label>
              <input
                type="email"
                required
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="client.rep@energypartner.com"
                className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Recipient Name or Company
              </label>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="e.g. Johnathan Vance (Enbridge Rep)"
                className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Optional Message / Note
              </label>
              <textarea
                rows={3}
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                placeholder="Attached is the signed compliance record for today's field run..."
                className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:outline-none focus:border-orange-500"
              />
            </div>

            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded text-xs text-slate-600 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                <Paperclip className="w-3.5 h-3.5 text-orange-500" />
                <span>PDF Document Included as Attachment</span>
              </span>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded uppercase">
                Ready
              </span>
            </div>

            <div className="pt-2 flex items-center justify-end space-x-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 bg-white border border-slate-200 text-slate-600 font-semibold rounded text-xs hover:bg-slate-50 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sending || !recipientEmail.trim()}
                className="px-4 py-1.5 bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-slate-950 font-bold rounded text-xs transition cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>{sending ? 'Sending Email...' : 'Send Document Email'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

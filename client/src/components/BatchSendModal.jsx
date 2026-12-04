import React, { useState } from 'react';
import {
  X,
  Mail,
  Send,
  FileCheck2,
  CheckCircle2,
  Loader2,
  Paperclip,
  ExternalLink,
  ShieldCheck,
  FileText
} from 'lucide-react';

export default function BatchSendModal({
  isOpen,
  onClose,
  selectedSubmissions = [],
  token,
  onSuccess
}) {
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);

  if (!isOpen) return null;

  const count = selectedSubmissions.length;

  const handleSendBatch = async (e) => {
    e.preventDefault();
    if (!recipientEmail.trim()) {
      alert('Please enter a recipient email address.');
      return;
    }

    if (count === 0) {
      alert('No documents selected.');
      return;
    }

    setSending(true);
    setResult(null);

    try {
      const submissionIds = selectedSubmissions.map((s) => s.id);
      const res = await fetch('/api/forms/submissions/send-batch-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          submissionIds,
          recipientEmail: recipientEmail.trim(),
          recipientName: recipientName.trim() || 'Valued Client',
          customMessage: customMessage.trim()
        })
      });

      const data = await res.json();
      if (res.ok) {
        setResult({
          success: true,
          message: data.message || `Package of ${count} documents sent to ${recipientEmail}`,
          previewUrl: data.details?.previewUrl,
          count
        });
        if (onSuccess) onSuccess();
      } else {
        alert(data.error || 'Failed to dispatch batch email');
      }
    } catch (err) {
      alert('Error sending batch documents: ' + err.message);
    } finally {
      setSending(false);
    }
  };

  const handleClose = () => {
    setResult(null);
    setRecipientEmail('');
    setRecipientName('');
    setCustomMessage('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 bg-amber-500/20 text-amber-400 rounded-lg">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white">Send Selected Documents</h3>
              <p className="text-[11px] text-slate-400">
                Email package of {count} document{count === 1 ? '' : 's'} with PDF attachments
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs">
          {result && result.success ? (
            <div className="space-y-4 text-center py-4">
              <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-base font-bold text-slate-900">Package Dispatched Successfully!</h4>
                <p className="text-xs text-slate-500 mt-1">{result.message}</p>
              </div>

              {result.previewUrl && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-left">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                    Development Email Preview:
                  </span>
                  <a
                    href={result.previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-amber-600 hover:underline flex items-center gap-1 font-semibold break-all text-xs"
                  >
                    <span>Open Ethereal Mailer Web Preview</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </div>
              )}

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-6 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg text-xs cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSendBatch} className="space-y-4">
              {/* Selected Items Capsule List */}
              <div>
                <label className="block text-[11px] uppercase font-bold text-slate-500 mb-1.5">
                  Selected Items to Include ({count})
                </label>
                <div className="max-h-36 overflow-y-auto bg-slate-50 border border-slate-200 rounded-lg p-2 space-y-1.5 divide-y divide-slate-100">
                  {selectedSubmissions.map((sub, idx) => (
                    <div key={sub.id || idx} className="pt-1.5 first:pt-0 flex items-center justify-between text-xs">
                      <div className="flex items-center space-x-2 truncate pr-2">
                        <FileCheck2 className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span className="font-semibold text-slate-800 truncate">
                          {sub.form_title || 'Safety Document'}
                        </span>
                        {sub.job_number && (
                          <span className="font-mono text-[10px] bg-slate-200/80 text-slate-700 px-1 rounded shrink-0">
                            #{sub.job_number}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400 shrink-0 font-mono">
                        SUB-#{sub.id}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recipient Email */}
              <div>
                <label className="block text-[11px] uppercase font-bold text-slate-600 mb-1">
                  Client / Recipient Email Address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="email"
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    placeholder="client.representative@company.com"
                    required
                    className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Recipient Name */}
              <div>
                <label className="block text-[11px] uppercase font-bold text-slate-600 mb-1">
                  Recipient Name / Contact Person
                </label>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="e.g. John Smith (Lead Safety Inspector)"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>

              {/* Custom Message */}
              <div>
                <label className="block text-[11px] uppercase font-bold text-slate-600 mb-1">
                  Cover Note / Message to Client (Optional)
                </label>
                <textarea
                  rows={2}
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  placeholder="e.g. Attached are today's completed safety documents and vehicle inspections for your site review."
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>

              {/* Attachment summary note */}
              <div className="p-2.5 bg-amber-50/70 border border-amber-200/60 rounded-lg flex items-center space-x-2 text-[11px] text-amber-900">
                <Paperclip className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  All <strong>{count} signed PDF documents</strong> will be attached directly to this email notification.
                </span>
              </div>

              {/* Footer Buttons */}
              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="inline-flex items-center space-x-1.5 px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-xs transition cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {sending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending Package...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Send All ({count} PDFs)</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

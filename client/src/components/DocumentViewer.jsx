import React, { useEffect, useRef, useState } from 'react';
import { renderAsync } from 'docx-preview';
import { X, Download, FileText, ExternalLink, Loader2 } from 'lucide-react';

export default function DocumentViewer({ isOpen, onClose, document }) {
  const docxContainerRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isOpen || !document) return;

    setError(null);
    const fileUrl = document.file_path || document.filePath;
    const isDocx = document.original_name?.endsWith('.docx') || document.originalName?.endsWith('.docx') || document.mime_type?.includes('wordprocessingml');

    if (isDocx && fileUrl) {
      setLoading(true);
      fetch(fileUrl)
        .then((res) => {
          if (!res.ok) throw new Error('Failed to load Word document');
          return res.blob();
        })
        .then((blob) => {
          if (docxContainerRef.current) {
            docxContainerRef.current.innerHTML = '';
            return renderAsync(blob, docxContainerRef.current, null, {
              className: 'docx-rendered-content',
              inWrapper: true
            });
          }
        })
        .catch((err) => {
          console.error('Docx render error:', err);
          setError('Could not render DOCX preview in-browser. Please download to view.');
        })
        .finally(() => setLoading(false));
    }
  }, [isOpen, document]);

  if (!isOpen || !document) return null;

  const fileUrl = document.file_path || document.filePath;
  const fileName = document.original_name || document.originalName || document.title || 'Document';
  const isPdf = fileName.toLowerCase().endsWith('.pdf') || document.mime_type?.includes('pdf');
  const isDocx = fileName.toLowerCase().endsWith('.docx');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/50 backdrop-blur-xs">
      <div className="relative w-full max-w-4xl h-[86vh] bg-white border border-slate-200 rounded-lg shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-white">
          <div className="flex items-center space-x-2 truncate">
            <FileText className="w-4 h-4 text-slate-500 shrink-0" />
            <h3 className="font-semibold text-slate-900 truncate text-xs sm:text-sm">{fileName}</h3>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            <a
              href={fileUrl}
              download={fileName}
              target="_blank"
              rel="noreferrer"
              className="flex items-center space-x-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download</span>
            </a>
            <a
              href={fileUrl}
              target="_blank"
              rel="noreferrer"
              className="p-1 text-slate-400 hover:text-slate-700 rounded transition"
              title="Open in new tab"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
            <button
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-slate-700 rounded transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 bg-slate-100 overflow-auto relative">
          {isPdf ? (
            <iframe
              src={`${fileUrl}#toolbar=1`}
              title={fileName}
              className="w-full h-full border-0 bg-white"
            />
          ) : isDocx ? (
            <div className="p-4 sm:p-8 flex justify-center min-h-full">
              {loading && (
                <div className="flex flex-col items-center justify-center p-12 text-slate-400 space-y-2">
                  <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
                  <p className="text-xs">Rendering Word document...</p>
                </div>
              )}
              {error ? (
                <div className="p-6 text-center max-w-sm my-auto">
                  <p className="text-slate-600 text-xs mb-3">{error}</p>
                  <a
                    href={fileUrl}
                    download
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 text-slate-950 font-bold rounded text-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download {fileName}</span>
                  </a>
                </div>
              ) : (
                <div
                  ref={docxContainerRef}
                  className="bg-white text-slate-900 rounded shadow p-8 max-w-3xl w-full min-h-[500px]"
                />
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full p-8 text-center space-y-3 bg-white">
              <FileText className="w-12 h-12 text-slate-300" />
              <p className="text-slate-700 font-medium text-xs">{fileName}</p>
              <a
                href={fileUrl}
                download
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Document</span>
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import {
  Folder,
  FolderOpen,
  FolderPlus,
  Upload,
  FileText,
  Eye,
  PenTool,
  CheckCircle2,
  Search,
  ChevronRight,
  ChevronDown,
  Users,
  Briefcase,
  X,
  Loader2,
  Trash2
} from 'lucide-react';
import DocumentViewer from '../components/DocumentViewer';
import SignatureModal from '../components/SignatureModal';

export default function Resources({ activeDivision }) {
  const navigate = useNavigate();
  const { token, user, isAdmin, canViewAudits } = useAuth();
  const canManageResources = isAdmin || canViewAudits;
  const [folders, setFolders] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFolderId, setSelectedFolderId] = useState('all');
  const [showArchived, setShowArchived] = useState(false);
  const [openFolders, setOpenFolders] = useState({});

  const [viewingDoc, setViewingDoc] = useState(null);
  const [signingDoc, setSigningDoc] = useState(null);
  const [signoffsModalDoc, setSignoffsModalDoc] = useState(null);
  const [signoffsList, setSignoffsList] = useState([]);
  const [loadingSignoffs, setLoadingSignoffs] = useState(false);

  // Create Folder modal
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);

  // Upload Document modal
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadFolderId, setUploadFolderId] = useState('');
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const headers = { Authorization: `Bearer ${token}` };

  const loadResources = async () => {
    try {
      const docParams = new URLSearchParams();
      if (activeDivision?.id) docParams.append('divisionId', activeDivision.id);
      if (showArchived) docParams.append('includeArchived', '1');
      const divQuery = docParams.toString() ? `?${docParams.toString()}` : '';
      const [foldersRes, docsRes, jobsRes] = await Promise.all([
        fetch('/api/documents/folders', { headers }),
        fetch(`/api/documents${divQuery}`, { headers }),
        fetch('/api/jobs', { headers })
      ]);

      if (foldersRes.ok) setFolders(await foldersRes.json());
      if (docsRes.ok) setDocuments(await docsRes.json());
      if (jobsRes.ok) setJobs(await jobsRes.json());
    } catch (err) {
      console.error('Error loading resources:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResources();
  }, [token, activeDivision?.id, showArchived]);

  const handleCreateFolder = async (e) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    setCreatingFolder(true);
    try {
      const res = await fetch('/api/documents/folders', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newFolderName.trim(),
          jobId: null,
          divisionId: activeDivision?.id || null
        })
      });
      if (res.ok) {
        setNewFolderName('');
        setShowFolderModal(false);
        await loadResources();
      } else {
        const text = await res.text();
        let message = 'Failed to create folder';
        try {
          message = JSON.parse(text).error || message;
        } catch {
          if (res.status === 404) {
            message = 'Server route not found (404). Please restart the backend server.';
          }
        }
        alert(message);
      }
    } catch (err) {
      alert('Error creating folder: ' + err.message);
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!uploadFile) {
      alert('Please select a PDF or document file.');
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', uploadFile);
      formData.append('title', uploadTitle.trim() || uploadFile.name);
      if (uploadFolderId) formData.append('folderId', uploadFolderId);
      if (activeDivision?.id) formData.append('divisionId', activeDivision.id);

      const res = await fetch('/api/documents/upload', {
        method: 'POST',
        headers,
        body: formData
      });
      if (res.ok) {
        setUploadTitle('');
        setUploadFolderId('');
        setUploadFile(null);
        setShowUploadModal(false);
        await loadResources();
      } else {
        const data = await res.json();
        alert(data.error || 'Upload failed');
      }
    } catch (err) {
      alert('Error uploading document: ' + err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSaveSignoff = async ({ signerName, signatureData }) => {
    if (!signingDoc) return;
    try {
      const res = await fetch(`/api/documents/${signingDoc.id}/signoff`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          signerName,
          signatureData,
          jobId: signingDoc.job_id || null
        })
      });
      if (res.ok) {
        setSigningDoc(null);
        await loadResources();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to save sign-off');
      }
    } catch (err) {
      alert('Error saving sign-off: ' + err.message);
    }
  };

  const handleMoveDocument = async (docId, nextFolderId, e) => {
    if (e) e.stopPropagation();
    try {
      const res = await fetch(`/api/documents/${docId}`, {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ folderId: nextFolderId ? Number(nextFolderId) : null })
      });
      if (res.ok) {
        await loadResources();
      } else {
        const text = await res.text();
        let msg = 'Failed to move document';
        try {
          msg = JSON.parse(text).error || msg;
        } catch {
          if (res.status === 404) {
            msg = 'Server route not found (404). Please restart the backend server.';
          }
        }
        alert(msg);
      }
    } catch (err) {
      alert('Error moving document: ' + err.message);
    }
  };

  const handleDeleteFolder = async (folderId, folderName, e) => {
    if (e) e.stopPropagation();
    if (!folderId) return;
    if (!window.confirm(`Delete folder "${folderName}"? Any documents inside will be moved to General Safety Documents.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/documents/folders/${folderId}`, {
        method: 'DELETE',
        headers
      });
      if (res.ok) {
        if (String(selectedFolderId) === String(folderId)) {
          setSelectedFolderId('all');
        }
        await loadResources();
      } else {
        const text = await res.text();
        let msg = 'Failed to delete folder';
        try {
          msg = JSON.parse(text).error || msg;
        } catch {
          if (res.status === 404) {
            msg = 'Server route not found (404). Please restart the backend server.';
          }
        }
        alert(msg);
      }
    } catch (err) {
      alert('Error deleting folder: ' + err.message);
    }
  };

  const openSignoffsViewer = async (doc, e) => {
    if (e) e.stopPropagation();
    setSignoffsModalDoc(doc);
    setLoadingSignoffs(true);
    try {
      const res = await fetch(`/api/documents/${doc.id}/signoffs`, { headers });
      if (res.ok) {
        setSignoffsList(await res.json());
      } else {
        setSignoffsList([]);
      }
    } catch {
      setSignoffsList([]);
    } finally {
      setLoadingSignoffs(false);
    }
  };

  const filteredDocs = documents.filter((doc) => {
    if (selectedFolderId !== 'all') {
      if (selectedFolderId === 'unfiled') {
        if (doc.folder_id) return false;
      } else if (String(doc.folder_id) !== String(selectedFolderId)) {
        return false;
      }
    }
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      doc.title?.toLowerCase().includes(q) ||
      doc.original_name?.toLowerCase().includes(q) ||
      doc.folder_name?.toLowerCase().includes(q) ||
      doc.job_number?.toLowerCase().includes(q)
    );
  });

  // Group documents into folders
  const folderGroups = React.useMemo(() => {
    const groups = new Map();

    // Seed with known folders when viewing 'all' and not searching
    if (selectedFolderId === 'all' && !searchTerm.trim()) {
      for (const f of folders) {
        const key = `folder:${f.id}`;
        groups.set(key, {
          key,
          folderId: f.id,
          jobId: f.job_id || null,
          name: f.name,
          jobNumber: f.job_number || null,
          divisionName: f.division_name || null,
          docs: []
        });
      }
    }

    for (const doc of filteredDocs) {
      const key = doc.folder_id ? `folder:${doc.folder_id}` : 'folder:unfiled';
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          folderId: doc.folder_id || null,
          jobId: doc.job_id || null,
          name: doc.folder_name || 'General Safety Documents',
          jobNumber: doc.job_number || null,
          divisionName: doc.division_name || null,
          docs: []
        });
      }
      groups.get(key).docs.push(doc);
    }

    return Array.from(groups.values()).filter(
      (g) => g.docs.length > 0 || (selectedFolderId === 'all' && !searchTerm.trim())
    );
  }, [folders, filteredDocs, selectedFolderId, searchTerm]);

  const isFolderOpen = (key, docsCount) =>
    openFolders[key] !== undefined
      ? openFolders[key]
      : Boolean(searchTerm.trim()) || selectedFolderId !== 'all' || docsCount > 0;

  return (
    <div className="flex-1 min-w-0 bg-white min-h-full flex flex-col relative overflow-x-hidden">
      {/* Header */}
      <div className="border-b border-slate-200 px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Folder className="w-5 h-5 text-amber-500" />
            <span>Safety Resources &amp; JSA / SWP Library</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Browse JSAs, SWPs, SDS, and safety PDFs by folder and sign off on procedures used on the job.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/jobs"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-md text-xs transition"
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Job Sites</span>
          </Link>

          {canManageResources && (
            <>
              <button
                onClick={() => setShowFolderModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-md text-xs transition cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5 text-amber-600" />
                <span>New Folder</span>
              </button>

              <button
                onClick={() => {
                  setUploadFolderId('');
                  setShowUploadModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs transition cursor-pointer shadow-xs"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Search & Folder Filter Bar */}
      <div className="px-4 sm:px-6 py-3 border-b border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search JSAs, SWPs, SDS, or folders..."
            className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-900 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {canManageResources && (
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none px-2 py-1 bg-white border border-slate-200 rounded-md">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="rounded border-slate-300 text-amber-500 focus:ring-amber-500"
              />
              <span>Show Archived</span>
            </label>
          )}
          <select
            value={selectedFolderId}
            onChange={(e) => setSelectedFolderId(e.target.value)}
            className="flex-1 sm:flex-none min-w-0 max-w-full sm:max-w-[240px] px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-700 truncate"
          >
            <option value="all">All Folders ({documents.length} docs)</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.doc_count})
              </option>
            ))}
            <option value="unfiled">General / Unfiled</option>
          </select>
        </div>
      </div>

      {/* Folder List */}
      <div className="flex-1 p-3 sm:p-6 space-y-3 bg-slate-50/40">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-sm flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
            <span>Loading safety resources...</span>
          </div>
        ) : folderGroups.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-sm bg-white border border-slate-200 rounded-lg">
            No safety documents or folders found. Upload a JSA, SWP, or PDF to get started.
          </div>
        ) : (
          folderGroups.map((group) => {
            const isOpen = isFolderOpen(group.key, group.docs.length);
            return (
              <div
                key={group.key}
                className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs"
              >
                {/* Folder Header */}
                <div
                  onClick={() =>
                    setOpenFolders((prev) => ({ ...prev, [group.key]: !isOpen }))
                  }
                  className="w-full flex items-center justify-between px-4 sm:px-5 py-3 bg-slate-50 hover:bg-slate-100/80 border-b border-slate-200/80 cursor-pointer transition text-left gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isOpen ? (
                      <FolderOpen className="w-5 h-5 text-amber-500 shrink-0" />
                    ) : (
                      <Folder className="w-5 h-5 text-amber-500 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                          {group.name}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {group.docs.length} {group.docs.length === 1 ? 'document' : 'documents'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {canManageResources && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setUploadFolderId(group.folderId ? String(group.folderId) : '');
                            setShowUploadModal(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold border border-amber-300 rounded text-xs transition cursor-pointer"
                          title={`Upload PDF into ${group.name}`}
                        >
                          <Upload className="w-3.5 h-3.5 text-amber-600" />
                          <span>Upload</span>
                        </button>

                        {group.folderId && (
                          <button
                            type="button"
                            onClick={(e) => handleDeleteFolder(group.folderId, group.name, e)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition cursor-pointer"
                            title={`Delete folder ${group.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}

                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </div>
                </div>

                {/* Documents inside folder */}
                {isOpen && (
                  <div className="divide-y divide-slate-100">
                    {group.docs.length === 0 ? (
                      <div className="px-5 py-6 text-center text-xs text-slate-400">
                        This folder is empty. Click &ldquo;Upload PDF&rdquo; to add JSAs, SWPs, or safety documents here.
                      </div>
                    ) : (
                      group.docs.map((doc) => (
                        <div
                          key={doc.id}
                          onClick={() => navigate(`/resources/${doc.id}`)}
                          className="flex flex-col sm:flex-row sm:items-center justify-between px-4 sm:px-6 py-3.5 gap-3 hover:bg-slate-50 transition cursor-pointer group"
                        >
                          <div className="flex items-start sm:items-center space-x-3 min-w-0">
                            <div className="p-2 bg-rose-50 text-rose-600 rounded-md shrink-0">
                              <FileText className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <h3 className="text-xs font-semibold text-slate-900 truncate group-hover:text-amber-700 transition">
                                  {doc.title}
                                </h3>
                                {doc.is_archived === 1 && (
                                  <span className="text-[10px] font-bold text-slate-600 bg-slate-200 px-1.5 py-0.5 rounded whitespace-nowrap">
                                    Archived (v{doc.version || 1})
                                  </span>
                                )}
                                {doc.version > 1 && doc.is_archived !== 1 && (
                                  <span className="text-[10px] font-bold text-sky-700 bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded whitespace-nowrap">
                                    v{doc.version}
                                  </span>
                                )}
                                {Number(doc.user_signed) > 0 && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded whitespace-nowrap">
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>Signed Off</span>
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400 mt-0.5">
                                <span className="truncate max-w-[200px]">{doc.original_name}</span>
                                {doc.job_number && (
                                  <>
                                    <span>•</span>
                                    <span className="font-mono text-slate-600">#{doc.job_number}</span>
                                  </>
                                )}
                                {doc.division_name && (
                                  <>
                                    <span>•</span>
                                    <span>{doc.division_name}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0 pl-9 sm:pl-0 sm:justify-end">
                            {canManageResources && folders.length > 0 && (
                              <select
                                value={doc.folder_id ? String(doc.folder_id) : ''}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => handleMoveDocument(doc.id, e.target.value, e)}
                                className="px-2 py-1 text-xs bg-white border border-slate-200 rounded text-slate-700 cursor-pointer max-w-[160px] truncate"
                                title="Move document to folder"
                              >
                                <option value="">General Safety Documents</option>
                                {folders.map((f) => (
                                  <option key={f.id} value={f.id}>
                                    {f.name}
                                  </option>
                                ))}
                              </select>
                            )}

                            <button
                              type="button"
                              onClick={(e) => openSignoffsViewer(doc, e)}
                              className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded transition flex items-center gap-1 cursor-pointer"
                              title="View workers who signed off on this document"
                            >
                              <Users className="w-3.5 h-3.5 text-slate-500" />
                              <span>{doc.signoff_count || 0} Sign-offs</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/resources/${doc.id}`);
                              }}
                              className="px-2.5 py-1 text-xs bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold border border-amber-300 rounded transition flex items-center gap-1 cursor-pointer"
                              title="Open resource and sign off"
                            >
                              <PenTool className="w-3.5 h-3.5 text-amber-600" />
                              <span>Sign Off</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setViewingDoc(doc);
                              }}
                              className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded transition flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>PDF</span>
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* PDF Viewer */}
      <DocumentViewer
        isOpen={!!viewingDoc}
        onClose={() => setViewingDoc(null)}
        document={viewingDoc}
      />

      {/* Sign Off Modal */}
      <SignatureModal
        isOpen={!!signingDoc}
        onClose={() => setSigningDoc(null)}
        onSave={handleSaveSignoff}
        title={signingDoc ? `Sign Off: ${signingDoc.title}` : 'Sign Off Resource'}
        signerName={user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : ''}
        allowSignerType={false}
      />

      {/* View Sign-offs List Modal */}
      {signoffsModalDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <div className="min-w-0 pr-3">
                <h3 className="text-sm font-bold text-slate-900 truncate">
                  Worker Sign-Offs
                </h3>
                <p className="text-[11px] text-slate-500 truncate">{signoffsModalDoc.title}</p>
              </div>
              <button
                onClick={() => setSignoffsModalDoc(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto divide-y divide-slate-100 flex-1">
              {loadingSignoffs ? (
                <div className="py-8 text-center text-xs text-slate-400">Loading sign-offs...</div>
              ) : signoffsList.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No workers have signed off on this document yet.
                </div>
              ) : (
                signoffsList.map((s) => (
                  <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">{s.signer_name}</p>
                      <p className="text-[11px] text-slate-400">
                        {new Date(s.signed_at).toLocaleDateString()} at{' '}
                        {new Date(s.signed_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    </div>
                    {s.signature_data && (
                      <img
                        src={s.signature_data}
                        alt={s.signer_name}
                        className="h-10 w-24 object-contain border border-slate-200 rounded bg-white shrink-0"
                      />
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* New Folder Modal */}
      {showFolderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-sm overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Create Resource Folder</h3>
              <button
                onClick={() => setShowFolderModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateFolder} className="p-5 space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Folder Name *
                </label>
                <input
                  type="text"
                  required
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="e.g. JSA - Rigging & Hoisting"
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs text-slate-900 focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowFolderModal(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingFolder}
                  className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs cursor-pointer"
                >
                  {creatingFolder ? 'Creating...' : 'Create Folder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload PDF Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Upload JSA / SWP / Safety PDF</h3>
              <button
                onClick={() => setShowUploadModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleUploadDocument} className="p-5 space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Document Title
                </label>
                <input
                  type="text"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="e.g. SWP-04 Confined Space Entry"
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs text-slate-900 focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Folder
                </label>
                <select
                  value={uploadFolderId}
                  onChange={(e) => setUploadFolderId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs text-slate-900 bg-white"
                >
                  <option value="">General Safety Documents</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  PDF / Document File *
                </label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                  required
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-amber-50 file:text-amber-900 hover:file:bg-amber-100"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs cursor-pointer"
                >
                  {uploading ? 'Uploading...' : 'Upload Document'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

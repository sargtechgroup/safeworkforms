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
  Trash2,
  Settings2,
  Lock,
  Globe,
  Edit3,
  MoreVertical
} from 'lucide-react';
import DocumentViewer from '../components/DocumentViewer';
import SignatureModal from '../components/SignatureModal';
import DivisionMultiSelect from '../components/DivisionMultiSelect';

const VISIBILITY_OPTIONS = [
  { value: 'all', label: 'Everyone (All Workers, Safety & Admins)' },
  { value: 'safety_admin', label: 'Admin & Safety Only' },
  { value: 'admin_only', label: 'Admins Only' }
];

export default function Resources({ activeDivision }) {
  const navigate = useNavigate();
  const { token, user, isAdmin, canViewAudits } = useAuth();
  const canManageResources = isAdmin || canViewAudits;
  const [folders, setFolders] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFolderId, setSelectedFolderId] = useState('all');
  const [showArchived, setShowArchived] = useState(false);
  const [openFolders, setOpenFolders] = useState({});
  const [openFolderMenuId, setOpenFolderMenuId] = useState(null);

  const [viewingDoc, setViewingDoc] = useState(null);
  const [signingDoc, setSigningDoc] = useState(null);
  const [signoffsModalDoc, setSignoffsModalDoc] = useState(null);
  const [signoffsList, setSignoffsList] = useState([]);
  const [loadingSignoffs, setLoadingSignoffs] = useState(false);

  // Create Folder modal
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderVisibility, setNewFolderVisibility] = useState('all');
  const [newFolderDivisionIds, setNewFolderDivisionIds] = useState([]);
  const [creatingFolder, setCreatingFolder] = useState(false);

  // Edit Folder Properties modal
  const [editingFolder, setEditingFolder] = useState(null);
  const [editFolderName, setEditFolderName] = useState('');
  const [editFolderVisibility, setEditFolderVisibility] = useState('all');
  const [editFolderDivisionIds, setEditFolderDivisionIds] = useState([]);
  const [savingFolder, setSavingFolder] = useState(false);

  // Edit Document / Assign Divisions modal
  const [editingDoc, setEditingDoc] = useState(null);
  const [editDocTitle, setEditDocTitle] = useState('');
  const [editDocFolderId, setEditDocFolderId] = useState('');
  const [editDocDivisionIds, setEditDocDivisionIds] = useState([]);
  const [savingDoc, setSavingDoc] = useState(false);

  // Upload Document modal
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadFolderId, setUploadFolderId] = useState('');
  const [uploadDivisionIds, setUploadDivisionIds] = useState([]);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const headers = { Authorization: `Bearer ${token}` };

  const loadResources = async () => {
    try {
      const docParams = new URLSearchParams();
      const folderParams = new URLSearchParams();
      if (activeDivision?.id) {
        docParams.append('divisionId', activeDivision.id);
        folderParams.append('divisionId', activeDivision.id);
      }
      if (showArchived) docParams.append('includeArchived', '1');
      const divQuery = docParams.toString() ? `?${docParams.toString()}` : '';
      const folderQuery = folderParams.toString() ? `?${folderParams.toString()}` : '';
      const [foldersRes, docsRes, jobsRes, divsRes] = await Promise.all([
        fetch(`/api/documents/folders${folderQuery}`, { headers }),
        fetch(`/api/documents${divQuery}`, { headers }),
        fetch('/api/jobs', { headers }),
        fetch('/api/divisions', { headers })
      ]);

      if (foldersRes.ok) setFolders(await foldersRes.json());
      if (docsRes.ok) setDocuments(await docsRes.json());
      if (jobsRes.ok) setJobs(await jobsRes.json());
      if (divsRes.ok) setDivisions(await divsRes.json());
    } catch (err) {
      console.error('Error loading resources:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResources();
  }, [token, activeDivision?.id, showArchived]);

  useEffect(() => {
    if (!openFolderMenuId) return;
    const handleOutsideClick = () => setOpenFolderMenuId(null);
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, [openFolderMenuId]);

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
          divisionIds: newFolderDivisionIds,
          visibility: newFolderVisibility
        })
      });
      if (res.ok) {
        setNewFolderName('');
        setNewFolderVisibility('all');
        setNewFolderDivisionIds([]);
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

  const openEditFolderModal = (group, e) => {
    if (e) e.stopPropagation();
    const folderObj = group.folderId
      ? folders.find((f) => String(f.id) === String(group.folderId))
      : null;
    setEditingFolder(
      folderObj || {
        id: group.folderId || null,
        isUnfiledVirtual: !group.folderId,
        unfiledDocIds: !group.folderId ? (group.docs || []).map((d) => d.id) : [],
        name: group.name
      }
    );
    setEditFolderName(folderObj?.name || group.name || '');
    setEditFolderVisibility(folderObj?.visibility || 'all');
    setEditFolderDivisionIds(Array.isArray(folderObj?.division_ids) ? folderObj.division_ids : []);
  };

  const handleSaveFolderProperties = async (e) => {
    e.preventDefault();
    if (!editingFolder || !editFolderName.trim()) return;
    setSavingFolder(true);
    try {
      if (editingFolder.isUnfiledVirtual || !editingFolder.id) {
        // Promote General Safety Documents into a real folder with the chosen name, permissions & divisions
        const createRes = await fetch('/api/documents/folders', {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: editFolderName.trim(),
            jobId: null,
            visibility: editFolderVisibility,
            divisionIds: editFolderDivisionIds
          })
        });
        if (!createRes.ok) {
          const data = await createRes.json().catch(() => ({}));
          alert(data.error || 'Failed to save folder properties');
          return;
        }
        const created = await createRes.json();
        const docIds = editingFolder.unfiledDocIds || [];
        if (created?.id && docIds.length > 0) {
          await Promise.all(
            docIds.map((docId) =>
              fetch(`/api/documents/${docId}`, {
                method: 'PATCH',
                headers: { ...headers, 'Content-Type': 'application/json' },
                body: JSON.stringify({ folderId: Number(created.id) })
              })
            )
          );
        }
        setEditingFolder(null);
        await loadResources();
        return;
      }

      const res = await fetch(`/api/documents/folders/${editingFolder.id}`, {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editFolderName.trim(),
          visibility: editFolderVisibility,
          divisionIds: editFolderDivisionIds
        })
      });
      if (res.ok) {
        setEditingFolder(null);
        await loadResources();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Failed to update folder properties');
      }
    } catch (err) {
      alert('Error updating folder: ' + err.message);
    } finally {
      setSavingFolder(false);
    }
  };

  const openEditDocModal = (doc, e) => {
    if (e) e.stopPropagation();
    setEditingDoc(doc);
    setEditDocTitle(doc.title || '');
    setEditDocFolderId(doc.folder_id ? String(doc.folder_id) : '');
    setEditDocDivisionIds(Array.isArray(doc.division_ids) ? doc.division_ids : []);
  };

  const handleSaveDocProperties = async (e) => {
    e.preventDefault();
    if (!editingDoc || !editDocTitle.trim()) return;
    setSavingDoc(true);
    try {
      const res = await fetch(`/api/documents/${editingDoc.id}`, {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editDocTitle.trim(),
          folderId: editDocFolderId ? Number(editDocFolderId) : null,
          divisionIds: editDocDivisionIds
        })
      });
      if (res.ok) {
        setEditingDoc(null);
        await loadResources();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Failed to update document');
      }
    } catch (err) {
      alert('Error updating document: ' + err.message);
    } finally {
      setSavingDoc(false);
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
      formData.append('divisionIds', JSON.stringify(uploadDivisionIds));

      const res = await fetch('/api/documents/upload', {
        method: 'POST',
        headers,
        body: formData
      });
      if (res.ok) {
        setUploadTitle('');
        setUploadFolderId('');
        setUploadDivisionIds([]);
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
          divisionNames: Array.isArray(f.division_names) ? f.division_names : [],
          divisionIds: Array.isArray(f.division_ids) ? f.division_ids : [],
          visibility: f.visibility || 'all',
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
                onClick={() => {
                  setNewFolderName('');
                  setNewFolderVisibility('all');
                  setNewFolderDivisionIds(activeDivision?.id ? [Number(activeDivision.id)] : []);
                  setShowFolderModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-md text-xs transition cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5 text-amber-600" />
                <span>New Folder</span>
              </button>

              <button
                onClick={() => {
                  setUploadFolderId('');
                  setUploadDivisionIds(activeDivision?.id ? [Number(activeDivision.id)] : []);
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
                className="bg-white border border-slate-200 rounded-lg shadow-2xs"
              >
                {/* Folder Header */}
                <div
                  onClick={() =>
                    setOpenFolders((prev) => ({ ...prev, [group.key]: !isOpen }))
                  }
                  className="w-full flex items-center justify-between px-4 sm:px-5 py-3 bg-slate-50 hover:bg-slate-100/80 border-b border-slate-200/80 rounded-t-lg cursor-pointer transition text-left gap-2"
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
                        {group.visibility === 'safety_admin' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded whitespace-nowrap">
                            <Lock className="w-2.5 h-2.5" />
                            Admin &amp; Safety
                          </span>
                        )}
                        {group.visibility === 'admin_only' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-800 bg-rose-100 border border-rose-300 px-1.5 py-0.5 rounded whitespace-nowrap">
                            <Lock className="w-2.5 h-2.5" />
                            Admins Only
                          </span>
                        )}
                        {group.folderId && (
                          group.divisionNames && group.divisionNames.length > 0 ? (
                            group.divisionNames.map((dn) => (
                              <span
                                key={dn}
                                className="text-[10px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded whitespace-nowrap"
                              >
                                {dn}
                              </span>
                            ))
                          ) : (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-slate-500 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded whitespace-nowrap">
                              <Globe className="w-2.5 h-2.5" />
                              All Divisions
                            </span>
                          )
                        )}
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
                            setUploadDivisionIds(
                              Array.isArray(group.divisionIds) && group.divisionIds.length > 0
                                ? group.divisionIds
                                : (activeDivision?.id ? [Number(activeDivision.id)] : [])
                            );
                            setShowUploadModal(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold border border-amber-300 rounded text-xs transition cursor-pointer"
                          title={`Upload PDF into ${group.name}`}
                        >
                          <Upload className="w-3.5 h-3.5 text-amber-600" />
                          <span>Upload</span>
                        </button>

                        <div className="relative" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenFolderMenuId((prev) =>
                                prev === group.key ? null : group.key
                              );
                            }}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-md transition cursor-pointer"
                            title={`Folder options for ${group.name}`}
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {openFolderMenuId === group.key && (
                            <div className="absolute right-0 mt-1 w-52 bg-white border border-slate-200 rounded-lg shadow-lg py-1 z-30">
                              <button
                                type="button"
                                onClick={(e) => {
                                  setOpenFolderMenuId(null);
                                  openEditFolderModal(group, e);
                                }}
                                className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                              >
                                <Settings2 className="w-3.5 h-3.5 text-blue-600" />
                                <span>Edit Properties &amp; Permissions</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenFolderMenuId(null);
                                  setUploadFolderId(group.folderId ? String(group.folderId) : '');
                                  setUploadDivisionIds(
                                    Array.isArray(group.divisionIds) && group.divisionIds.length > 0
                                      ? group.divisionIds
                                      : (activeDivision?.id ? [Number(activeDivision.id)] : [])
                                  );
                                  setShowUploadModal(true);
                                }}
                                className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                              >
                                <Upload className="w-3.5 h-3.5 text-amber-600" />
                                <span>Upload PDF to Folder</span>
                              </button>
                              {group.folderId && (
                                <>
                                  <div className="my-1 border-t border-slate-100" />
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      setOpenFolderMenuId(null);
                                      handleDeleteFolder(group.folderId, group.name, e);
                                    }}
                                    className="w-full px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Delete Folder</span>
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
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
                                {Array.isArray(doc.division_names) && doc.division_names.length > 0 ? (
                                  <>
                                    <span>•</span>
                                    <span className="text-blue-600 font-medium">
                                      {doc.division_names.join(', ')}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <span>•</span>
                                    <span className="text-slate-500">All Divisions</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0 pl-9 sm:pl-0 sm:justify-end">
                            {canManageResources && (
                              <button
                                type="button"
                                onClick={(e) => openEditDocModal(doc, e)}
                                className="px-2 py-1 text-xs bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold border border-blue-200 rounded transition flex items-center gap-1 cursor-pointer"
                                title="Edit document & assign divisions"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Divisions</span>
                              </button>
                            )}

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
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Create Resource Folder</h3>
              <button
                onClick={() => setShowFolderModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateFolder} className="p-5 space-y-4">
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
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Permissions / Visibility
                </label>
                <select
                  value={newFolderVisibility}
                  onChange={(e) => setNewFolderVisibility(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs text-slate-900 bg-white"
                >
                  {VISIBILITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <DivisionMultiSelect
                divisions={divisions}
                value={newFolderDivisionIds}
                onChange={setNewFolderDivisionIds}
                label="Assigned Divisions"
              />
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

      {/* Edit Folder Properties Modal */}
      {editingFolder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-blue-600" />
                <span>Folder Properties &amp; Permissions</span>
              </h3>
              <button
                onClick={() => setEditingFolder(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveFolderProperties} className="p-5 space-y-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Folder Name *
                </label>
                <input
                  type="text"
                  required
                  value={editFolderName}
                  onChange={(e) => setEditFolderName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Permissions / Who Can Access
                </label>
                <select
                  value={editFolderVisibility}
                  onChange={(e) => setEditFolderVisibility(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs text-slate-900 bg-white"
                >
                  {VISIBILITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  Restricted folders and the documents inside them are hidden from unauthorized roles.
                </p>
              </div>
              <DivisionMultiSelect
                divisions={divisions}
                value={editFolderDivisionIds}
                onChange={setEditFolderDivisionIds}
                label="Assigned Divisions"
              />
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingFolder(null)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingFolder}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded text-xs cursor-pointer"
                >
                  {savingFolder ? 'Saving...' : 'Save Folder Properties'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Document & Assign Divisions Modal */}
      {editingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-blue-600" />
                <span>Document Properties &amp; Divisions</span>
              </h3>
              <button
                onClick={() => setEditingDoc(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveDocProperties} className="p-5 space-y-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Document Title *
                </label>
                <input
                  type="text"
                  required
                  value={editDocTitle}
                  onChange={(e) => setEditDocTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Folder
                </label>
                <select
                  value={editDocFolderId}
                  onChange={(e) => setEditDocFolderId(e.target.value)}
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
              <DivisionMultiSelect
                divisions={divisions}
                value={editDocDivisionIds}
                onChange={setEditDocDivisionIds}
                label="Assigned Divisions"
              />
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingDoc(null)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDoc}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded text-xs cursor-pointer"
                >
                  {savingDoc ? 'Saving...' : 'Save Changes'}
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
              <DivisionMultiSelect
                divisions={divisions}
                value={uploadDivisionIds}
                onChange={setUploadDivisionIds}
                label="Assigned Divisions"
              />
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

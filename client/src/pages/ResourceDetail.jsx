import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import {
  ArrowLeft,
  Users,
  MapPin,
  Calendar,
  FileText,
  MessageSquare,
  Camera,
  X,
  CheckCircle2,
  Loader2,
  PenTool,
  Edit3,
  RefreshCw,
  Trash2,
  Archive,
  Eye,
  Briefcase
} from 'lucide-react';
import DocumentViewer from '../components/DocumentViewer';
import SignatureModal from '../components/SignatureModal';
import FillablePdfModal from '../components/FillablePdfModal';
import DivisionMultiSelect from '../components/DivisionMultiSelect';

export default function ResourceDetail({ activeDivision }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { token, user, isAdmin, canViewAudits } = useAuth();
  const canManageResources = isAdmin || canViewAudits;

  const [doc, setDoc] = useState(null);
  const [folders, setFolders] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [selectedDivision, setSelectedDivision] = useState(activeDivision || null);
  const [switchingDivision, setSwitchingDivision] = useState(false);

  const [loading, setLoading] = useState(true);
  const [viewingPdf, setViewingPdf] = useState(false);
  const [fillPdfOpen, setFillPdfOpen] = useState(false);
  const [pdfAnnotations, setPdfAnnotations] = useState([]);
  const [pdfFieldValues, setPdfFieldValues] = useState({});
  const [viewingArchiveDoc, setViewingArchiveDoc] = useState(null);
  const [signingOpen, setSigningOpen] = useState(false);

  // In-screen edit state
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editFolderId, setEditFolderId] = useState('');
  const [editDivisionIds, setEditDivisionIds] = useState([]);
  const [savingEdit, setSavingEdit] = useState(false);

  // Replace & archive modal state
  const [showReplaceModal, setShowReplaceModal] = useState(false);
  const [replaceFile, setReplaceFile] = useState(null);
  const [replaceTitle, setReplaceTitle] = useState('');
  const [replacing, setReplacing] = useState(false);

  const [showNotes, setShowNotes] = useState(false);
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState([]);
  const [savedBanner, setSavedBanner] = useState(false);
  const [signedPdfPath, setSignedPdfPath] = useState(null);

  const fileInputRef = useRef(null);
  const headers = { Authorization: `Bearer ${token}` };

  const loadData = async () => {
    try {
      const [docRes, divRes, foldersRes, jobsRes] = await Promise.all([
        fetch(`/api/documents/${id}`, { headers }),
        fetch('/api/divisions', { headers }),
        fetch('/api/documents/folders', { headers }),
        fetch('/api/jobs', { headers })
      ]);

      if (docRes.ok) {
        const docData = await docRes.json();
        setDoc(docData);
        setEditTitle(docData.title || '');
        setEditFolderId(docData.folder_id ? String(docData.folder_id) : '');
        setEditDivisionIds(Array.isArray(docData.division_ids) ? docData.division_ids : []);
        setReplaceTitle(docData.title || '');
        if (docData.job_id) setSelectedJobId(String(docData.job_id));
      }
      if (divRes.ok) {
        setDivisions(await divRes.json());
      }
      if (foldersRes.ok) {
        setFolders(await foldersRes.json());
      }
      if (jobsRes.ok) {
        setJobs(await jobsRes.json());
      }
    } catch (err) {
      console.error('Error loading resource:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id, token]);

  useEffect(() => {
    if (activeDivision) {
      setSelectedDivision(activeDivision);
    }
  }, [activeDivision]);

  const handleAddPhotos = (e) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        setPhotos((prev) => [
          ...prev,
          { name: file.name, dataUrl: reader.result }
        ]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleSaveSignoff = async ({ signerName, signatureData }) => {
    try {
      const res = await fetch(`/api/documents/${id}/signoff`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          signerName,
          signatureData,
          jobId: selectedJobId ? Number(selectedJobId) : null,
          divisionName: selectedDivision?.name || doc?.division_name || null,
          notes: notes.trim() || null,
          photos: photos.map((p) => p.dataUrl),
          pdfAnnotations: pdfAnnotations.filter((a) => String(a.text || '').trim().length > 0),
          pdfFieldValues
        })
      });

      if (res.ok) {
        const data = await res.json();
        setSigningOpen(false);
        setSavedBanner(true);
        setSignedPdfPath(data.pdf_path || null);
        setNotes('');
        setPhotos([]);
        setPdfAnnotations([]);
        setPdfFieldValues({});
        setShowNotes(false);
        if (data.pdf_path) {
          setViewingArchiveDoc({
            ...doc,
            file_path: data.pdf_path,
            title: `${doc.title} (Signed)`
          });
        }
        await loadData();
      } else {
        const text = await res.text();
        let msg = 'Failed to save sign-off';
        try {
          msg = JSON.parse(text).error || msg;
        } catch {
          // ignore
        }
        alert(msg);
      }
    } catch (err) {
      alert('Error saving sign-off: ' + err.message);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editTitle.trim()) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/documents/${id}`, {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editTitle.trim(),
          folderId: editFolderId ? Number(editFolderId) : null,
          divisionIds: editDivisionIds
        })
      });
      if (res.ok) {
        setEditing(false);
        await loadData();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Failed to update document');
      }
    } catch (err) {
      alert('Error updating document: ' + err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleReplaceDocument = async (e) => {
    e.preventDefault();
    if (!replaceFile) {
      alert('Please select a replacement PDF/document file.');
      return;
    }
    setReplacing(true);
    try {
      const formData = new FormData();
      formData.append('file', replaceFile);
      if (replaceTitle.trim()) formData.append('title', replaceTitle.trim());

      const res = await fetch(`/api/documents/${id}/replace`, {
        method: 'POST',
        headers,
        body: formData
      });
      if (res.ok) {
        const data = await res.json();
        setShowReplaceModal(false);
        setReplaceFile(null);
        navigate(`/resources/${data.id}`);
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Failed to replace document');
      }
    } catch (err) {
      alert('Error replacing document: ' + err.message);
    } finally {
      setReplacing(false);
    }
  };

  const handleDeleteDocument = async () => {
    if (!window.confirm(`Delete "${doc?.title}" permanently? This cannot be undone.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/documents/${id}`, {
        method: 'DELETE',
        headers
      });
      if (res.ok) {
        navigate('/resources');
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Failed to delete document');
      }
    } catch (err) {
      alert('Error deleting document: ' + err.message);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12 text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin text-amber-500 mr-2" />
        <span className="text-sm">Loading resource...</span>
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="flex-1 p-8 text-center">
        <p className="text-sm text-slate-500 mb-3">Resource document not found.</p>
        <Link to="/resources" className="text-xs font-semibold text-amber-600 hover:underline">
          Back to Safety Resources
        </Link>
      </div>
    );
  }

  const now = new Date();
  const formattedDateTime = `${now.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  })}, ${now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;

  const divisionDisplay =
    selectedDivision?.name || doc.division_name || 'All Divisions';

  return (
    <div className="flex-1 min-w-0 bg-slate-50/70 min-h-full flex flex-col">
      {/* Top Centered Title Bar */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate('/resources')}
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="flex items-center justify-center gap-2 min-w-0 flex-1 px-2">
          <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate text-center">
            {doc.title}
          </h1>
          {(doc.version > 1 || doc.is_archived === 1) && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 whitespace-nowrap shrink-0">
              {doc.is_archived ? 'Archived' : `v${doc.version}`}
            </span>
          )}
        </div>

        {canManageResources ? (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setEditing((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition cursor-pointer"
              title="Edit document title, folder, or division"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{editing ? 'Cancel' : 'Edit'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowReplaceModal(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded transition cursor-pointer"
              title="Replace PDF and archive old version"
            >
              <RefreshCw className="w-3.5 h-3.5 text-amber-600" />
              <span className="hidden sm:inline">Replace</span>
            </button>
            <button
              type="button"
              onClick={handleDeleteDocument}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded transition cursor-pointer"
              title="Delete document"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="w-12" />
        )}
      </div>

      {/* Main Centered Cards */}
      <div className="flex-1 p-4 sm:p-8">
        <div className="max-w-3xl mx-auto space-y-4">
          {/* In-Screen Edit Form (Admin / Safety) */}
          {editing && canManageResources && (
            <form
              onSubmit={handleSaveEdit}
              className="bg-white border border-amber-300 rounded-lg p-5 shadow-2xs space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                  Edit Safety Document
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Document Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs text-slate-900 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Folder
                  </label>
                  <select
                    value={editFolderId}
                    onChange={(e) => setEditFolderId(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs text-slate-900 bg-white"
                  >
                    <option value="">General Safety Documents</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <DivisionMultiSelect
                    divisions={divisions}
                    value={editDivisionIds}
                    onChange={setEditDivisionIds}
                    label="Assigned Divisions"
                  />
                </div>
                <div className="flex items-end justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs cursor-pointer"
                  >
                    {savingEdit ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </form>
          )}
          {savedBanner && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-xs flex flex-wrap items-center justify-between gap-2 shadow-2xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-semibold">
                  Sign-off recorded for {doc.title}.
                </span>
              </div>
              <div className="flex items-center gap-2">
                {signedPdfPath && (
                  <button
                    type="button"
                    onClick={() =>
                      setViewingArchiveDoc({
                        ...doc,
                        file_path: signedPdfPath,
                        title: `${doc.title} (Signed)`
                      })
                    }
                    className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded text-xs cursor-pointer inline-flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Signed PDF</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSavedBanner(false)}
                  className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Information Card */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100">
              <h2 className="text-sm font-bold text-slate-900">Information</h2>
            </div>
            <div className="divide-y divide-slate-100 text-xs text-slate-700">
              <div className="px-5 py-3 flex items-center gap-3">
                <Users className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="font-medium text-slate-800">
                  {user?.companyName || 'Maxxna Energy Services'}
                </span>
              </div>

              <div className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <Briefcase className="w-4 h-4 text-slate-400 shrink-0" />
                  <select
                    value={selectedJobId}
                    onChange={(e) => setSelectedJobId(e.target.value)}
                    className="w-full max-w-sm px-2.5 py-1 border border-slate-200 rounded text-xs bg-white text-slate-800 focus:outline-none focus:border-amber-500"
                  >
                    <option value="">General (No Job Selected)</option>
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        #{j.job_number} — {j.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                  {switchingDivision ? (
                    <select
                      value={selectedDivision?.id || ''}
                      onChange={(e) => {
                        const found = divisions.find(
                          (d) => String(d.id) === String(e.target.value)
                        );
                        setSelectedDivision(found || null);
                        setSwitchingDivision(false);
                      }}
                      className="px-2 py-1 border border-slate-300 rounded text-xs bg-white text-slate-900"
                    >
                      <option value="">All Divisions</option>
                      {divisions.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="truncate">{divisionDisplay}</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSwitchingDivision((prev) => !prev)}
                  className="text-xs font-semibold text-sky-600 hover:text-sky-700 cursor-pointer shrink-0"
                >
                  {switchingDivision ? 'Done' : 'Switch'}
                </button>
              </div>

              <div className="px-5 py-3 flex items-center gap-3">
                <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                <span>{formattedDateTime}</span>
              </div>
            </div>
          </div>

          {/* View Resource Card */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">View Resource</h2>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="p-1.5 bg-sky-50 text-sky-600 rounded">
                  <FileText className="w-5 h-5" />
                </div>
                <button
                  type="button"
                  onClick={() => setViewingPdf(true)}
                  className="px-3.5 py-1.5 border border-sky-400 text-sky-600 hover:bg-sky-50 font-bold rounded text-xs tracking-wide uppercase transition cursor-pointer"
                >
                  VIEW PDF
                </button>
                {(doc.file_path || '').toLowerCase().endsWith('.pdf') && (
                  <button
                    type="button"
                    onClick={() => setFillPdfOpen(true)}
                    className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs tracking-wide uppercase transition cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>
                      FILL OUT PDF
                      {(() => {
                        const count =
                          pdfAnnotations.filter((a) => String(a.text || '').trim().length > 0).length +
                          Object.values(pdfFieldValues).filter((v) => v !== '' && v !== false && v !== null && v !== undefined).length;
                        return count > 0 ? ` (${count})` : '';
                      })()}
                    </span>
                  </button>
                )}
              </div>

              <div className="inline-flex items-center bg-slate-100 rounded-full px-2 py-1 gap-2">
                <button
                  type="button"
                  onClick={() => setShowNotes((prev) => !prev)}
                  className={`p-1 rounded-full transition cursor-pointer ${
                    showNotes || notes
                      ? 'text-amber-600 bg-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="Add note or comment"
                >
                  <MessageSquare className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-1 rounded-full text-slate-600 hover:text-slate-900 transition cursor-pointer"
                  title="Attach photo"
                >
                  <Camera className="w-4 h-4" />
                </button>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 truncate">
              PDF Info: {doc.original_name}
            </p>

            {showNotes && (
              <div className="pt-2">
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional notes or comments about this JSA / SWP..."
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs text-slate-900 focus:outline-none focus:border-amber-500"
                />
              </div>
            )}
          </div>

          {/* Additional Photos Card */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Additional Photos</h2>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-sky-400 text-sky-600 hover:bg-sky-50 font-bold rounded text-xs uppercase transition cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>ADD</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleAddPhotos}
                className="hidden"
              />
            </div>

            {photos.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 pt-1">
                {photos.map((p, idx) => (
                  <div
                    key={idx}
                    className="relative rounded border border-slate-200 overflow-hidden bg-slate-50"
                  >
                    <img
                      src={p.dataUrl}
                      alt={p.name}
                      className="w-full h-24 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPhotos((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="absolute top-1 right-1 p-0.5 bg-black/60 text-white rounded-full hover:bg-black cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Bottom SIGN & SAVE Action */}
          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setSigningOpen(true)}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded text-xs uppercase tracking-wide shadow-xs transition cursor-pointer inline-flex items-center gap-1.5"
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>SIGN &amp; SAVE</span>
            </button>
          </div>

          {/* Archived Previous Versions */}
          {doc.archivedVersions && doc.archivedVersions.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden mt-4">
              <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-2">
                <Archive className="w-4 h-4 text-slate-400" />
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                  Archived Previous Versions ({doc.archivedVersions.length})
                </h3>
              </div>
              <div className="divide-y divide-slate-100">
                {doc.archivedVersions.map((arch) => (
                  <div
                    key={arch.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 bg-slate-50/40"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                          v{arch.version || 1}
                        </span>
                        <p className="text-xs font-semibold text-slate-800 truncate">
                          {arch.title}
                        </p>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                        {arch.original_name}
                        {arch.archived_at
                          ? ` • Archived ${new Date(arch.archived_at).toLocaleDateString()}`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setViewingArchiveDoc(arch)}
                      className="px-2.5 py-1 text-xs bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-medium rounded transition flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Old PDF</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Replace & Archive Modal */}
      {showReplaceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Replace &amp; Archive Safety Document
              </h3>
              <button
                onClick={() => setShowReplaceModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleReplaceDocument} className="p-5 space-y-3">
              <p className="text-xs text-slate-600 bg-amber-50 border border-amber-200 rounded p-2.5">
                Uploading a new file will automatically archive the current version (v{doc.version || 1}) so previous revisions remain accessible.
              </p>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Document Title
                </label>
                <input
                  type="text"
                  value={replaceTitle}
                  onChange={(e) => setReplaceTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded text-xs text-slate-900 focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  New PDF / Document File *
                </label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                  required
                  onChange={(e) => setReplaceFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-amber-50 file:text-amber-900 hover:file:bg-amber-100"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReplaceModal(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={replacing}
                  className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs cursor-pointer"
                >
                  {replacing ? 'Replacing...' : 'Replace & Archive Old'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PDF Viewer */}
      <DocumentViewer
        isOpen={viewingPdf || !!viewingArchiveDoc}
        onClose={() => {
          setViewingPdf(false);
          setViewingArchiveDoc(null);
        }}
        document={viewingArchiveDoc || doc}
      />

      {/* Interactive Fillable PDF Editor */}
      <FillablePdfModal
        isOpen={fillPdfOpen}
        onClose={() => setFillPdfOpen(false)}
        doc={doc}
        token={token}
        annotations={pdfAnnotations}
        setAnnotations={setPdfAnnotations}
        fieldValues={pdfFieldValues}
        setFieldValues={setPdfFieldValues}
      />

      {/* Signature Modal */}
      <SignatureModal
        isOpen={signingOpen}
        onClose={() => setSigningOpen(false)}
        onSave={handleSaveSignoff}
        title={`Sign Off: ${doc.title}`}
        signerName={
          user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : ''
        }
        allowSignerType={false}
      />
    </div>
  );
}

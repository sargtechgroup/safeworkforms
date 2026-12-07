import React, { useState, useEffect } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import {
  Calendar,
  Check,
  X,
  Camera,
  MessageSquare,
  Flag,
  User,
  Building2,
  MapPin,
  CheckCircle2,
  Eye,
  Loader2,
  Plus,
  Share2,
  Copy,
  PenTool,
  Search,
  Briefcase,
  Send,
  Mail,
  Tag,
  Navigation,
  ExternalLink
} from 'lucide-react';
import SignatureModal from '../components/SignatureModal';
import DocumentViewer from '../components/DocumentViewer';
import ShareRemoteModal from '../components/ShareRemoteModal';
import EmailDocumentModal from '../components/EmailDocumentModal';
import EnergyWheelField from '../components/EnergyWheelField';
import EditableImageField from '../components/EditableImageField';
import DocumentReviewField from '../components/DocumentReviewField';
import { enqueueOfflineRequest } from '../utils/offlineStore';

export default function FormFill({ activeDivision }) {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { token, user } = useAuth();

  const [form, setForm] = useState(null);
  const [fields, setFields] = useState([]);
  const [responses, setResponses] = useState({});
  const [jobs, setJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [divisions, setDivisions] = useState([]);
  const [selectedDivision, setSelectedDivision] = useState(activeDivision || null);
  const [formDateTime, setFormDateTime] = useState(() => {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
  });
  const [editingDateTime, setEditingDateTime] = useState(false);
  const [company, setCompany] = useState(null);
  const [workers, setWorkers] = useState([]);
  const [jobDocuments, setJobDocuments] = useState([]);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [customClientInput, setCustomClientInput] = useState('');
  const [repeatCounts, setRepeatCounts] = useState({});

  const draftIdParam = searchParams.get('draftId');
  const duplicateIdParam = searchParams.get('duplicateId');
  const reviseIdParam = searchParams.get('reviseId');
  const [activeDraftId, setActiveDraftId] = useState(draftIdParam || null);
  const [parentRevision, setParentRevision] = useState(null);
  const [draftSavedMsg, setDraftSavedMsg] = useState('');
  const [savingDraft, setSavingDraft] = useState(false);

  // Multi-signatures state
  const [signatures, setSignatures] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [vendors, setVendors] = useState([]);

  // Modals
  const [selectModal, setSelectModal] = useState(null);
  const [workerSearchTerm, setWorkerSearchTerm] = useState('');
  const [signatureModalOpen, setSignatureModalOpen] = useState(false);
  const [remoteShareModal, setRemoteShareModal] = useState(null); // remoteUrl
  const [copied, setCopied] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submittedPdf, setSubmittedPdf] = useState(null);
  const [submittedId, setSubmittedId] = useState(null);
  const [remoteToken, setRemoteToken] = useState(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [viewingPdf, setViewingPdf] = useState(null);
  const [loading, setLoading] = useState(true);

  const headers = { Authorization: `Bearer ${token}` };

  useEffect(() => {
    async function loadFormData() {
      try {
        const [formRes, jobsRes, compRes, workersRes, divsRes, vendorsRes] = await Promise.all([
          fetch(`/api/forms/${id}`, { headers }),
          fetch('/api/jobs', { headers }),
          fetch('/api/company', { headers }),
          fetch('/api/auth/workers', { headers }),
          fetch('/api/divisions', { headers }),
          fetch('/api/vendors', { headers })
        ]);
        if (vendorsRes.ok) {
          const vData = await vendorsRes.json();
          setVendors(Array.isArray(vData) ? vData : vData?.vendors || []);
        }

        let loadedForm = null;
        let loadedFields = [];
        if (formRes.ok) {
          const formData = await formRes.json();
          loadedForm = formData;
          setForm(formData);
          try {
            const parsedFields = JSON.parse(formData.fields_json || '[]');
            loadedFields = parsedFields;
            setFields(parsedFields);

            const nowObj = new Date();
            const localDateStr = `${nowObj.getFullYear()}-${String(nowObj.getMonth() + 1).padStart(2, '0')}-${String(nowObj.getDate()).padStart(2, '0')}`;
            const localTimeStr = `${String(nowObj.getHours()).padStart(2, '0')}:${String(nowObj.getMinutes()).padStart(2, '0')}`;
            const initialResponses = {};
            parsedFields.forEach((f) => {
              if (f.type === '3way' || f.type === 'yesno' || f.type === 'checkbox') initialResponses[f.id] = null;
              else if (f.type === 'date') initialResponses[f.id] = localDateStr;
              else if (f.type === 'time') initialResponses[f.id] = localTimeStr;
              else initialResponses[f.id] = '';
            });
            setResponses(initialResponses);
          } catch (e) {
            console.error('Error parsing fields_json:', e);
          }
        }

        if (jobsRes.ok) {
          const jList = await jobsRes.json();
          setJobs(jList);

          const urlJobId = searchParams.get('jobId');
          const urlJobNumber = searchParams.get('jobNumber') || searchParams.get('job_number');
          const matched = jList.find(j =>
            (urlJobId && String(j.id) === String(urlJobId)) ||
            (urlJobNumber && j.job_number?.toLowerCase() === urlJobNumber.toLowerCase())
          );

          const pickedJob = matched || (jList.length > 0 ? jList[0] : null);
          if (pickedJob) {
            setSelectedJob(pickedJob);
            // Auto pre-populate any job-related inputs in responses
            setResponses(prev => {
              const updated = { ...prev };
              loadedFields.forEach(f => {
                const label = (f.label || '').toLowerCase();
                const fid = (f.id || '').toLowerCase();
                if ((label.includes('job number') || fid.includes('job_number')) && !updated[f.id]) {
                  updated[f.id] = pickedJob.job_number;
                } else if ((label === 'client' || fid === 'client' || label.includes('client name')) && !updated[f.id] && pickedJob.client_name) {
                  updated[f.id] = pickedJob.client_name;
                } else if (label.includes('location') && !updated[f.id] && pickedJob.location) {
                  updated[f.id] = pickedJob.location;
                }
              });
              return updated;
            });
          }
        }

        if (compRes.ok) setCompany(await compRes.json());
        if (workersRes.ok) setWorkers(await workersRes.json());
        if (divsRes.ok) {
          const dList = await divsRes.json();
          setDivisions(dList);
          if (activeDivision) {
            setSelectedDivision(activeDivision);
          } else if (loadedForm?.division_id) {
            const matchedDiv = dList.find(d => String(d.id) === String(loadedForm.division_id));
            if (matchedDiv) setSelectedDivision(matchedDiv);
          } else if (dList.length > 0) {
            setSelectedDivision(dList[0]);
          }

          // Load pre-filled responses if resuming a draft, duplicating, or revising a previously signed form
          const sourceSubId = draftIdParam || duplicateIdParam || reviseIdParam;
          if (sourceSubId) {
            try {
              const subRes = await fetch(`/api/forms/submissions/${sourceSubId}`, { headers });
              if (subRes.ok) {
                const subData = await subRes.json();
                setParentRevision(subData.revision || 1);
                if (subData.job_id) {
                  setSelectedJob((prev) =>
                    prev?.id === subData.job_id
                      ? prev
                      : { id: subData.job_id, job_number: subData.job_number, title: subData.job_title }
                  );
                }
                if (subData.division_id) {
                  const foundDiv = dList.find((d) => String(d.id) === String(subData.division_id));
                  if (foundDiv) setSelectedDivision(foundDiv);
                }
                let parsed = [];
                try {
                  parsed =
                    typeof subData.submission_data === 'string'
                      ? JSON.parse(subData.submission_data)
                      : subData.submission_data || [];
                } catch {
                  parsed = [];
                }
                if (Array.isArray(parsed)) {
                  const restored = {};
                  const restoredRepeats = {};
                  parsed.forEach((item) => {
                    if (item?.id !== undefined) {
                      restored[item.id] = item.value;
                      const match = String(item.id).match(/__rep_(\d+)$/);
                      if (match && item.section) {
                        const baseSec = String(item.section).replace(/\s*\(Entry #\d+\)$/, '');
                        const idx = Number(match[1]);
                        if (!restoredRepeats[baseSec] || idx > restoredRepeats[baseSec]) {
                          restoredRepeats[baseSec] = idx;
                        }
                      }
                    }
                  });
                  setResponses((prev) => ({ ...prev, ...restored }));
                  if (Object.keys(restoredRepeats).length > 0) {
                    setRepeatCounts(restoredRepeats);
                  }
                } else if (parsed && typeof parsed === 'object') {
                  setResponses((prev) => ({ ...prev, ...parsed }));
                }
              }
            } catch (subErr) {
              console.warn('Could not load source submission:', subErr.message);
            }
          }
        }
      } catch (err) {
        console.error('Error loading form:', err);
      } finally {
        setLoading(false);
      }
    }

    loadFormData();
  }, [id, token]);

  // Fetch associated job documents whenever selectedJob changes
  useEffect(() => {
    if (!selectedJob?.id || !token) {
      setJobDocuments([]);
      return;
    }
    fetch(`/api/jobs/${selectedJob.id}`, { headers })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.documents) setJobDocuments(data.documents);
        else setJobDocuments([]);
      })
      .catch(() => setJobDocuments([]));
  }, [selectedJob?.id, token]);

  // Auto-fetch GPS coordinates when fields include a coordinates field
  const fetchGpsCoordinates = (targetFieldId = null, fieldsList = fields) => {
    if (!navigator.geolocation) return;
    const coordFields = targetFieldId
      ? fieldsList.filter((f) => f.id === targetFieldId)
      : fieldsList.filter(
          (f) => f.type === 'coordinates' || (f.label || '').toLowerCase().includes('coordinates')
        );
    if (coordFields.length === 0) return;

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coordsStr = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
        setResponses((prev) => {
          const next = { ...prev };
          coordFields.forEach((cf) => {
            if (targetFieldId || !next[cf.id]) {
              next[cf.id] = coordsStr;
            }
          });
          return next;
        });
        setGpsLoading(false);
      },
      () => {
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  useEffect(() => {
    if (fields.length > 0) {
      fetchGpsCoordinates(null, fields);
    }
  }, [fields]);

  const handleFieldChange = (fieldId, value) => {
    setResponses((prev) => ({ ...prev, [fieldId]: value }));
  };

  const handleAddSignature = (sigObj) => {
    setSignatures((prev) => [...prev, { ...sigObj, signedAt: new Date() }]);
  };

  const handleRemoveSignature = (index) => {
    setSignatures((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSignAndSaveClick = () => {
    if (signatures.length === 0) {
      // Prompt user to sign first
      setSignatureModalOpen(true);
    } else {
      executeSubmission(signatures);
    }
  };

  const executeSubmission = async (allSignatures) => {
    setSubmitting(true);
    try {
      const formattedResponses = [];
      sections.forEach((sec) => {
        const extraCount = repeatCounts[sec.title] || 0;
        for (let repIdx = 0; repIdx <= extraCount; repIdx++) {
          sec.fields.forEach((f) => {
            const rKey = repIdx === 0 ? f.id : `${f.id}__rep_${repIdx}`;
            formattedResponses.push({
              id: rKey,
              section: repIdx > 0 ? `${sec.title} (Entry #${repIdx + 1})` : sec.title,
              subcategory: f.subcategory || '',
              type: f.type || 'text',
              label: f.label,
              value: f.type === 'image_annotate' ? (responses[rKey] || f.imageUrl || '') : responses[rKey]
            });
          });
        }
      });

      const res = await fetch(`/api/forms/${id}/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          jobId: selectedJob ? selectedJob.id : null,
          divisionId: selectedDivision ? selectedDivision.id : (form.division_id || null),
          submittedAt: formDateTime ? new Date(formDateTime).toISOString() : undefined,
          responses: formattedResponses,
          signatures: allSignatures,
          draftId: activeDraftId || null,
          parentSubmissionId: reviseIdParam ? Number(reviseIdParam) : null
        })
      });

      const data = await res.json();
      if (res.ok) {
        setSubmittedPdf(data.pdfPath);
        setRemoteToken(data.remoteToken);
        setSubmittedId(data.submissionId);
      } else {
        alert(data.error || 'Failed to submit form');
      }
    } catch (err) {
      if (!navigator.onLine || err.name === 'TypeError') {
        try {
          await enqueueOfflineRequest({
            url: `/api/forms/${id}/submit`,
            method: 'POST',
            label: form?.title || 'Safety Form',
            body: {
              jobId: selectedJob ? selectedJob.id : null,
              divisionId: selectedDivision ? selectedDivision.id : (form?.division_id || null),
              submittedAt: formDateTime ? new Date(formDateTime).toISOString() : undefined,
              responses,
              signatures: allSignatures,
              draftId: activeDraftId || null,
              parentSubmissionId: reviseIdParam ? Number(reviseIdParam) : null
            }
          });
          setDraftSavedMsg('Offline: Form saved locally and queued to auto-sync once signal returns.');
          return;
        } catch {
          // fall through
        }
      }
      alert('Submission error: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveDraft = async () => {
    setSavingDraft(true);
    setDraftSavedMsg('');
    try {
      const res = await fetch(`/api/forms/${id}/draft`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          draftId: activeDraftId || null,
          jobId: selectedJob ? selectedJob.id : null,
          divisionId: selectedDivision ? selectedDivision.id : (form?.division_id || null),
          responses
        })
      });
      const data = await res.json();
      if (res.ok) {
        setActiveDraftId(data.draftId);
        setDraftSavedMsg('Saved as In Progress! You can resume this form anytime from Forms.');
      } else {
        alert(data.error || 'Failed to save draft');
      }
    } catch (err) {
      alert('Error saving draft: ' + err.message);
    } finally {
      setSavingDraft(false);
    }
  };

  const handlePhotoUpload = (e) => {
    const files = Array.from(e.target.files);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotos((prev) => [...prev, { name: file.name, url: reader.result, description: '' }]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleCopyRemoteLink = (rToken) => {
    const link = `${window.location.origin}/sign-remote/${rToken}`;
    navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-20 text-slate-500 space-x-2">
        <Loader2 className="w-6 h-6 animate-spin text-orange-500" />
        <span className="text-sm font-medium">Loading form...</span>
      </div>
    );
  }

  if (!form) {
    return <div className="p-8 text-center text-slate-500 text-sm">Form not found.</div>;
  }

  // Confirmation view
  if (submittedPdf) {
    const remoteLink = `${window.location.origin}/sign-remote/${remoteToken}`;

    return (
      <div className="max-w-lg mx-auto my-12 bg-white border border-slate-200 rounded-lg p-8 text-center space-y-5 shadow-sm">
        <div className="w-12 h-12 bg-green-100 text-green-700 rounded-full flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-7 h-7" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">Signed & Saved Successfully</h2>
          <p className="text-xs text-slate-500 mt-1">
            Official compliance record generated and filed under {selectedJob ? `#${selectedJob.job_number}` : 'Job Records'}.
          </p>
        </div>

        {/* Remote Sharing Box */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded text-left space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Share2 className="w-3.5 h-3.5 text-orange-600" />
              <span>Send to Client or Remote Worker to Sign</span>
            </span>
            <button
              onClick={() => setShareModalOpen(true)}
              className="text-xs font-bold text-blue-600 hover:text-blue-800 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Send className="w-3 h-3" />
              <span>Dispatch Request</span>
            </button>
          </div>

          <p className="text-[11px] text-slate-500 leading-snug">
            Share this link with a client or off-site worker to add their remote signature to this document without logging in:
          </p>
          <div className="flex items-center space-x-2">
            <input
              type="text"
              readOnly
              value={remoteLink}
              className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-700 font-mono"
            />
            <button
              onClick={() => handleCopyRemoteLink(remoteToken)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded text-xs transition cursor-pointer flex items-center gap-1 shrink-0"
            >
              <Copy className="w-3 h-3" />
              <span>{copied ? 'Copied!' : 'Copy Link'}</span>
            </button>
          </div>

          <div className="pt-1">
            <button
              onClick={() => setShareModalOpen(true)}
              className="w-full py-2 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5"
            >
              <User className="w-3.5 h-3.5 text-blue-600" />
              <span>Send In-App Request to Worker or Client</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-2 border-t border-slate-100">
          <button
            onClick={() => setEmailModalOpen(true)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded text-xs cursor-pointer flex items-center gap-1.5 shadow-xs"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Email PDF to Client</span>
          </button>
          <button
            onClick={() => setViewingPdf({ file_path: submittedPdf, title: form.title, original_name: `${form.title}.pdf` })}
            className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-bold rounded text-xs cursor-pointer flex items-center gap-1.5 shadow-xs"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>View Signed PDF</span>
          </button>
          <Link
            to="/history"
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded text-xs transition"
          >
            <span>Signed History</span>
          </Link>
        </div>

        <DocumentViewer
          isOpen={!!viewingPdf}
          onClose={() => setViewingPdf(null)}
          document={viewingPdf}
        />

        <ShareRemoteModal
          isOpen={shareModalOpen}
          onClose={() => setShareModalOpen(false)}
          submissionId={submittedId}
          remoteToken={remoteToken}
          formTitle={form.title}
          jobNumber={selectedJob?.job_number}
          token={token}
        />

        <EmailDocumentModal
          isOpen={emailModalOpen}
          onClose={() => setEmailModalOpen(false)}
          submissionId={submittedId}
          formTitle={form.title}
          jobNumber={selectedJob?.job_number}
          token={token}
        />
      </div>
    );
  }

  // Compute sections
  const sections = [];
  fields.forEach((field) => {
    const secTitle = field.section || 'New Section';
    let s = sections.find((item) => item.title === secTitle);
    if (!s) {
      s = { title: secTitle, fields: [] };
      sections.push(s);
    }
    s.fields.push(field);
  });
  if (sections.length === 0 && fields.length > 0) {
    sections.push({ title: 'New Section', fields });
  }

  const dateObj = formDateTime ? new Date(formDateTime) : new Date();
  const dayNum = dateObj.getDate();
  const ordinal = (d) => {
    if (d > 3 && d < 21) return 'th';
    switch (d % 10) {
      case 1: return 'st';
      case 2: return 'nd';
      case 3: return 'rd';
      default: return 'th';
    }
  };
  const weekday = dateObj.toLocaleDateString('en-US', { weekday: 'long' });
  const monthName = dateObj.toLocaleDateString('en-US', { month: 'long' });
  const yearNum = dateObj.getFullYear();
  const timeFormatted = dateObj.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  const tzName = dateObj.toLocaleTimeString('en-US', { timeZoneName: 'short' }).split(' ').pop() || '';
  const offsetMins = -dateObj.getTimezoneOffset();
  const offsetSign = offsetMins >= 0 ? '+' : '-';
  const offsetHours = String(Math.floor(Math.abs(offsetMins) / 60)).padStart(2, '0');
  const offsetRem = String(Math.abs(offsetMins) % 60).padStart(2, '0');
  const formattedInfoDateTime = `${weekday}, ${monthName} ${dayNum}${ordinal(dayNum)} ${yearNum}, ${timeFormatted} [${tzName} ${offsetSign}${offsetHours}:${offsetRem}]`;

  const filteredModalWorkers = workers.filter((w) => {
    if (!workerSearchTerm.trim()) return true;
    const nameStr = `${w.first_name} ${w.last_name} ${w.email || ''}`.toLowerCase();
    return nameStr.includes(workerSearchTerm.toLowerCase());
  });

  return (
    <div className="bg-[#f4f5f7] min-h-full py-8 px-4 select-none">
      <div className="max-w-3xl mx-auto space-y-4">
        {/* Centered Top Title */}
        <div className="text-center pb-1">
          <h1 className="text-sm font-bold text-slate-800 tracking-tight">
            {form.title}
          </h1>
        </div>

        {/* 1. Information Card */}
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/70">
            <h2 className="text-xs font-bold text-slate-900">Information</h2>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {/* Row 1: Job Number */}
            <div className="px-5 py-3 flex items-center justify-between">
              <div className="flex items-center space-x-3 text-slate-800 font-medium min-w-0 pr-2">
                <Tag className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="truncate">
                  {selectedJob ? `${selectedJob.job_number}${selectedJob.title ? ` — ${selectedJob.title}` : ''}` : 'Select Job Number'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectModal({ type: 'job', label: 'Select Job Number' })}
                className="text-blue-600 hover:text-blue-800 font-semibold text-xs cursor-pointer shrink-0"
              >
                Switch
              </button>
            </div>

            {/* Row 2: Division */}
            <div className="px-5 py-3 flex items-center justify-between">
              <div className="flex items-center space-x-3 text-slate-800 font-medium min-w-0 pr-2">
                <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="truncate">
                  {selectedDivision ? selectedDivision.name : 'Select Division'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectModal({ type: 'division', label: 'Select Division' })}
                className="text-blue-600 hover:text-blue-800 font-semibold text-xs cursor-pointer shrink-0"
              >
                Switch
              </button>
            </div>

            {/* Row 3: Date & Time */}
            <div className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center space-x-3 text-slate-700 font-medium">
                <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                {editingDateTime ? (
                  <input
                    type="datetime-local"
                    value={formDateTime}
                    onChange={(e) => setFormDateTime(e.target.value)}
                    className="px-2 py-1 border border-blue-400 rounded text-xs text-slate-900 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                ) : (
                  <span>{formattedInfoDateTime}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setEditingDateTime(!editingDateTime)}
                className="text-blue-600 hover:text-blue-800 font-semibold text-xs cursor-pointer shrink-0 self-end sm:self-center"
              >
                {editingDateTime ? 'Done' : 'Change'}
              </button>
            </div>
          </div>
        </div>

        {/* 2. Form Sections (with Repeat Section support) */}
        {sections.map((section, sIdx) => {
          const isRepeatable = section.fields.some((f) => f.repeatableSection);
          const extraRepeats = repeatCounts[section.title] || 0;

          return (
            <div key={sIdx} className="space-y-4">
              {Array.from({ length: 1 + extraRepeats }).map((_, repIdx) => (
                <div key={`${sIdx}_${repIdx}`} className="relative">
                  <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
                    <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
                      <h2 className="text-xs font-bold text-slate-900">
                        {section.title}
                        {repIdx > 0 && (
                          <span className="ml-2 text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                            Entry #{repIdx + 1}
                          </span>
                        )}
                      </h2>
                      {repIdx > 0 && repIdx === extraRepeats && (
                        <button
                          type="button"
                          onClick={() =>
                            setRepeatCounts((prev) => ({
                              ...prev,
                              [section.title]: Math.max(0, (prev[section.title] || 0) - 1)
                            }))
                          }
                          className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                        >
                          Remove Entry
                        </button>
                      )}
                    </div>

                    <div className="divide-y divide-slate-100">
                      {section.fields.map((field, fIdx) => {
                        const rKey = repIdx === 0 ? field.id : `${field.id}__rep_${repIdx}`;
                        const prevSub = fIdx > 0 ? (section.fields[fIdx - 1].subcategory || '') : null;
                        const currSub = field.subcategory || '';
                        const showSubHeader = currSub && currSub !== prevSub;

                        const isInfo = field.type === 'info';
                        const isCoordinates = field.type === 'coordinates' || (field.label || '').toLowerCase().includes('coordinates');
                        const isClient = field.type === 'client' || (field.label || '').toLowerCase() === 'client';
                        const isEnergyWheel = field.type === 'energy_wheel';
                        const isEditableImage = field.type === 'image_annotate';
                        const isDocReview = field.type === 'jha_review' || field.type === 'swp_review';
                        const isMultiSelect = field.type === 'multiselect';
                        const isYesNo = field.type === 'yesno';
                        const is3Way = field.type === '3way' || field.type === 'checkbox';
                        const isSelect = !isMultiSelect && !isClient && !isEnergyWheel && !isEditableImage && !isDocReview && !isYesNo && (field.type === 'select' || (field.options && field.options.length > 0));
                        const isWorker = field.type === 'worker' || (!is3Way && !isYesNo && !isInfo && !isClient && !isEditableImage && !isDocReview && (field.label.toLowerCase().includes('foreman') || field.label.toLowerCase().includes('tester') || field.label.toLowerCase().includes('worker')));
                        const isDate = field.type === 'date' || (field.type !== 'text' && field.type !== 'textarea' && !is3Way && !isYesNo && !isInfo && !isEditableImage && field.label.toLowerCase() === 'date');
                        const isTime = field.type === 'time' || (field.type !== 'text' && field.type !== 'textarea' && !is3Way && !isYesNo && !isInfo && !isEditableImage && field.label.toLowerCase() === 'time');

                        if (isInfo) {
                          return (
                            <React.Fragment key={rKey}>
                              {showSubHeader && (
                                <div className="px-5 py-2 bg-slate-50 border-y border-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                                  {currSub}
                                </div>
                              )}
                              <div className="px-5 py-3.5 bg-emerald-50/40 flex items-center space-x-2.5 text-xs text-slate-700 font-medium">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span>{field.label}</span>
                              </div>
                            </React.Fragment>
                          );
                        }

                        return (
                          <React.Fragment key={rKey}>
                            {showSubHeader && (
                              <div className="px-5 py-2 bg-slate-50 border-y border-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                                {currSub}
                              </div>
                            )}
                            <div className="p-5 space-y-2.5">
                              <div className="flex items-start justify-between">
                                <div>
                                  <h3 className="text-xs font-bold text-slate-900 leading-snug">
                                    {field.label}
                                  </h3>
                                  <span className="text-[10px] text-slate-400 block mt-0.5">
                                    &lt;{field.required ? 'Required' : 'Optional'}&gt;
                                  </span>
                                </div>

                                <div className="flex items-center space-x-2 text-slate-400 shrink-0">
                                  <button type="button" className="p-1 hover:text-slate-600 rounded cursor-pointer" title="Add Comment">
                                    <MessageSquare className="w-3.5 h-3.5" />
                                  </button>
                                  <label className="p-1 hover:text-slate-600 rounded cursor-pointer" title="Add Photo">
                                    <Camera className="w-3.5 h-3.5" />
                                    <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
                                  </label>
                                  <button type="button" className="p-1 hover:text-orange-500 rounded cursor-pointer" title="Flag Follow-Up">
                                    <Flag className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {isCoordinates ? (
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  <div className="flex-1 min-w-[200px] flex items-center space-x-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded text-xs">
                                    <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    <input
                                      type="text"
                                      value={responses[rKey] || ''}
                                      onChange={(e) => handleFieldChange(rKey, e.target.value)}
                                      placeholder={gpsLoading ? 'Detecting GPS coordinates...' : 'Latitude, Longitude'}
                                      className="w-full bg-transparent text-xs font-mono font-semibold text-slate-800 focus:outline-none"
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => fetchGpsCoordinates(rKey)}
                                    disabled={gpsLoading}
                                    className="px-2.5 py-1.5 text-xs font-bold text-blue-600 border border-blue-500 hover:bg-blue-50 rounded flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                  >
                                    <Navigation className={`w-3 h-3 ${gpsLoading ? 'animate-spin' : ''}`} />
                                    <span>{gpsLoading ? 'Locating...' : 'Auto GPS'}</span>
                                  </button>
                                  {responses[rKey] && (
                                    <a
                                      href={`https://maps.google.com/?q=${encodeURIComponent(responses[rKey])}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-0.5"
                                    >
                                      <span>View map</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                              ) : isClient ? (
                                <div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCustomClientInput('');
                                      setSelectModal({ fieldId: rKey, label: `Select ${field.label}`, type: 'client' });
                                    }}
                                    className="px-3 py-1.5 text-xs font-bold text-blue-600 border border-blue-500 hover:bg-blue-50 rounded uppercase flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Building2 className="w-3 h-3" />
                                    <span>{responses[rKey] ? responses[rKey] : 'SELECT CLIENT'}</span>
                                  </button>
                                </div>
                              ) : isEnergyWheel ? (
                                <EnergyWheelField
                                  value={responses[rKey] || ''}
                                  onChange={(val) => handleFieldChange(rKey, val)}
                                  customImageUrl={field.imageUrl || null}
                                />
                              ) : isEditableImage ? (
                                <EditableImageField
                                  baseImageUrl={field.imageUrl || null}
                                  value={responses[rKey] || ''}
                                  onChange={(val) => handleFieldChange(rKey, val)}
                                  label={field.label}
                                />
                              ) : isDocReview ? (
                                <DocumentReviewField
                                  docType={field.type === 'swp_review' ? 'swp' : 'jha'}
                                  jobDocuments={jobDocuments}
                                  jobNumber={selectedJob?.job_number || ''}
                                  value={responses[rKey] || ''}
                                  onChange={(val) => handleFieldChange(rKey, val)}
                                  currentUserName={user ? `${user.firstName} ${user.lastName}` : 'Worker'}
                                />
                              ) : isDate ? (
                                <div>
                                  <input
                                    type="date"
                                    value={responses[rKey] || ''}
                                    onChange={(e) => handleFieldChange(rKey, e.target.value)}
                                    className="px-3 py-1.5 text-xs font-bold text-blue-600 border border-blue-500 hover:bg-blue-50 rounded uppercase cursor-pointer"
                                  />
                                </div>
                              ) : isTime ? (
                                <div>
                                  <input
                                    type="time"
                                    value={responses[rKey] || ''}
                                    onChange={(e) => handleFieldChange(rKey, e.target.value)}
                                    className="px-3 py-1.5 text-xs font-bold text-blue-600 border border-blue-500 hover:bg-blue-50 rounded uppercase cursor-pointer"
                                  />
                                </div>
                              ) : isWorker ? (
                                <div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setWorkerSearchTerm('');
                                      setSelectModal({ fieldId: rKey, label: `Search & Select ${field.label}`, type: 'worker' });
                                    }}
                                    className="px-3 py-1.5 text-xs font-bold text-blue-600 border border-blue-500 hover:bg-blue-50 rounded uppercase flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <User className="w-3 h-3" />
                                    <span>{responses[rKey] ? responses[rKey] : 'SELECT WORKER'}</span>
                                  </button>
                                </div>
                              ) : isMultiSelect ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                                  {(field.options || []).map((opt) => {
                                    const currentArr = Array.isArray(responses[rKey])
                                      ? responses[rKey]
                                      : responses[rKey]
                                      ? String(responses[rKey]).split(',').map((s) => s.trim()).filter(Boolean)
                                      : [];
                                    const checked = currentArr.includes(opt);
                                    return (
                                      <button
                                        key={opt}
                                        type="button"
                                        onClick={() => {
                                          const next = checked
                                            ? currentArr.filter((item) => item !== opt)
                                            : [...currentArr, opt];
                                          handleFieldChange(rKey, next.join(', '));
                                        }}
                                        className={`flex items-center space-x-2 px-3 py-2 rounded border text-left text-xs transition cursor-pointer ${
                                          checked
                                            ? 'bg-amber-50 border-amber-400 text-amber-950 font-bold'
                                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                        }`}
                                      >
                                        <span
                                          className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                                            checked ? 'bg-amber-500 border-amber-600 text-white' : 'border-slate-300 bg-white'
                                          }`}
                                        >
                                          {checked && <Check className="w-3 h-3" />}
                                        </span>
                                        <span className="leading-snug">{opt}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              ) : isSelect ? (
                                <div>
                                  <button
                                    type="button"
                                    onClick={() => setSelectModal({ fieldId: rKey, label: field.label, options: field.options, type: 'select' })}
                                    className="px-3 py-1.5 text-xs font-bold text-blue-600 border border-blue-500 hover:bg-blue-50 rounded uppercase flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Check className="w-3 h-3" />
                                    <span>{responses[rKey] ? responses[rKey] : 'SELECT ONE'}</span>
                                  </button>
                                </div>
                              ) : isYesNo ? (
                                <div className="flex items-center space-x-6 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => handleFieldChange(rKey, 'YES')}
                                    className={`flex items-center space-x-1.5 px-3 py-1 rounded text-xs font-bold cursor-pointer transition ${
                                      responses[rKey] === 'YES'
                                        ? 'bg-green-100 text-green-700 ring-2 ring-green-600'
                                        : 'text-slate-500 hover:text-slate-800'
                                    }`}
                                  >
                                    <Check className="w-4 h-4 text-green-600" />
                                    <span>YES</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleFieldChange(rKey, 'NO')}
                                    className={`flex items-center space-x-1.5 px-3 py-1 rounded text-xs font-bold cursor-pointer transition ${
                                      responses[rKey] === 'NO'
                                        ? 'bg-rose-100 text-rose-700 ring-2 ring-rose-600'
                                        : 'text-slate-500 hover:text-slate-800'
                                    }`}
                                  >
                                    <X className="w-4 h-4 text-rose-600" />
                                    <span>NO</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleFieldChange(rKey, 'NA')}
                                    className={`px-3 py-1 rounded text-xs font-bold cursor-pointer transition ${
                                      responses[rKey] === 'NA'
                                        ? 'bg-slate-200 text-slate-900 ring-2 ring-slate-400'
                                        : 'text-slate-400 hover:text-slate-700'
                                    }`}
                                  >
                                    N/A
                                  </button>
                                </div>
                              ) : is3Way ? (
                                <div className="flex items-center space-x-6 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => handleFieldChange(rKey, 'PASS')}
                                    className={`flex items-center space-x-1.5 px-3 py-1 rounded text-xs font-bold cursor-pointer transition ${responses[rKey] === 'PASS'
                                        ? 'bg-green-100 text-green-700 ring-2 ring-green-600'
                                        : 'text-slate-500 hover:text-slate-800'
                                      }`}
                                  >
                                    <Check className="w-4 h-4 text-green-600" />
                                    <span>PASS</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleFieldChange(rKey, 'FAIL')}
                                    className={`flex items-center space-x-1.5 px-3 py-1 rounded text-xs font-bold cursor-pointer transition ${responses[rKey] === 'FAIL'
                                        ? 'bg-rose-100 text-rose-700 ring-2 ring-rose-600'
                                        : 'text-slate-500 hover:text-slate-800'
                                      }`}
                                  >
                                    <X className="w-4 h-4 text-rose-600" />
                                    <span>FAIL</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleFieldChange(rKey, 'NA')}
                                    className={`px-3 py-1 rounded text-xs font-bold cursor-pointer transition ${responses[rKey] === 'NA'
                                        ? 'bg-slate-200 text-slate-900 ring-2 ring-slate-400'
                                        : 'text-slate-400 hover:text-slate-700'
                                      }`}
                                  >
                                    N/A
                                  </button>
                                </div>
                              ) : (
                                <div className="pt-1">
                                  <input
                                    type="text"
                                    value={responses[rKey] || ''}
                                    onChange={(e) => handleFieldChange(rKey, e.target.value)}
                                    placeholder={field.type === 'textarea' ? 'LONG ANSWER' : 'Short Answer'}
                                    className="w-full pb-1.5 text-xs text-slate-800 placeholder-slate-300 border-b border-slate-300 focus:outline-none focus:border-blue-500 bg-transparent font-medium"
                                  />
                                </div>
                              )}
                            </div>
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </div>

                  {/* Blue Repeat Section pill button at bottom of last instance */}
                  {isRepeatable && repIdx === extraRepeats && (
                    <div className="flex justify-center -mt-3.5 relative z-10">
                      <button
                        type="button"
                        onClick={() =>
                          setRepeatCounts((prev) => ({
                            ...prev,
                            [section.title]: (prev[section.title] || 0) + 1
                          }))
                        }
                        className="px-6 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-full shadow-sm transition cursor-pointer"
                      >
                        Repeat Section
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          );
        })}

        {/* 3. Multi-Signatures & Crew Sign-Off Section */}
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase">
                Crew & Sub-Contractor Signatures ({signatures.length})
              </h3>
              <p className="text-[11px] text-slate-400">
                Multiple workers, sub-contractors, or client reps can sign this single form.
              </p>
            </div>

            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => setSignatureModalOpen(true)}
                className="inline-flex items-center space-x-1 px-3 py-1.5 bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-300 rounded text-xs font-bold cursor-pointer transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{signatures.length > 0 ? 'Add Another Signature' : 'Add Signature'}</span>
              </button>
            </div>
          </div>

          {/* List of captured signatures */}
          {signatures.length === 0 ? (
            <div className="py-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded">
              No signatures added yet. Click "+ Add Signer" to sign or click "SIGN & SAVE" below.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {signatures.map((sig, idx) => (
                <div key={idx} className="p-3 bg-slate-50 border border-slate-200 rounded flex items-center justify-between">
                  <div className="space-y-0.5 min-w-0 pr-2">
                    <div className="flex items-center space-x-1.5">
                      <span className="text-xs font-bold text-slate-900 truncate">{sig.signerName}</span>
                      <span className="text-[10px] font-semibold uppercase px-1.5 py-0.2 bg-white border border-slate-200 rounded text-slate-600">
                        {sig.signerType === 'subcontractor'
                          ? `Sub: ${sig.subcontractorCompany || 'External'}`
                          : sig.signerType === 'client' && sig.subcontractorCompany
                            ? `Client: ${sig.subcontractorCompany}`
                            : sig.signerType}
                      </span>
                    </div>
                    <img src={sig.signatureData} alt="Sig" className="h-8 object-contain bg-white px-2 py-0.5 rounded border border-slate-200" />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveSignature(idx)}
                    className="p-1 text-slate-400 hover:text-rose-600"
                    title="Remove signature"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 4. Additional Photos Card */}
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs p-5 flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold text-slate-900">Additional Photos</h3>
            {photos.length > 0 && (
              <span className="text-[11px] text-slate-500">{photos.length} photo(s) attached</span>
            )}
          </div>

          <label className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-bold text-blue-600 border border-blue-500 hover:bg-blue-50 rounded uppercase cursor-pointer">
            <Camera className="w-3.5 h-3.5" />
            <span>ADD</span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handlePhotoUpload}
            />
          </label>
        </div>

        {/* Photo Previews with Descriptions */}
        {photos.length > 0 && (
          <div className="space-y-2 p-3 bg-white border border-slate-200 rounded-lg">
            {photos.map((p, i) => (
              <div key={i} className="flex items-center space-x-3 p-2 bg-slate-50 border border-slate-200 rounded">
                <img src={p.url} alt="Uploaded attachment" className="w-14 h-14 rounded object-cover border border-slate-200 shrink-0" />
                <input
                  type="text"
                  value={p.description || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPhotos((prev) => prev.map((item, idx) => (idx === i ? { ...item, description: val } : item)));
                  }}
                  placeholder="Photo description / caption..."
                  className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                  className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                  title="Remove photo"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* 5. Bottom Actions */}
        {(activeDraftId || duplicateIdParam || reviseIdParam || draftSavedMsg) && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              {draftSavedMsg ||
                (reviseIdParam
                  ? `Creating Revision (v${(parentRevision || 1) + 1}) of Submission #${reviseIdParam}`
                  : duplicateIdParam
                  ? `Duplicated from Previously Signed Form #${duplicateIdParam}`
                  : `Resuming In-Progress Draft #${activeDraftId}`)}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 pb-8">
          <Link
            to="/forms"
            className="text-xs font-semibold text-slate-500 hover:text-slate-800"
          >
            Cancel
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={savingDraft || submitting}
              onClick={handleSaveDraft}
              className="px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold rounded uppercase tracking-wider text-xs transition cursor-pointer disabled:opacity-50"
            >
              {savingDraft ? 'Saving Draft...' : 'Save In Progress'}
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={handleSignAndSaveClick}
              className="px-8 py-2.5 bg-green-600 hover:bg-green-700 active:bg-green-800 text-white font-extrabold rounded uppercase tracking-wider text-xs shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Submitting & Stamping...' : 'SIGN & SAVE'}
            </button>
          </div>
        </div>
      </div>

      {/* Select & Search Modal (Searchable worker typeahead) */}
      {selectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-sm p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-xs font-bold text-slate-900 uppercase">{selectModal.label}</h3>
              <button onClick={() => setSelectModal(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* If Worker, provide live search box! */}
            {selectModal.type === 'worker' && (
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={workerSearchTerm}
                  onChange={(e) => setWorkerSearchTerm(e.target.value)}
                  placeholder="Search worker by name or email..."
                  autoFocus
                  className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                />
              </div>
            )}

            <div className="space-y-1 max-h-60 overflow-y-auto divide-y divide-slate-100">
              {selectModal.type === 'job' ? (
                jobs.map((j) => (
                  <button
                    key={j.id}
                    onClick={() => {
                      setSelectedJob(j);
                      setSelectModal(null);
                    }}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 transition cursor-pointer font-medium text-slate-800"
                  >
                    #{j.job_number} - {j.title}
                  </button>
                ))
              ) : selectModal.type === 'division' ? (
                divisions.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => {
                      setSelectedDivision(d);
                      setSelectModal(null);
                    }}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 transition cursor-pointer font-medium text-slate-800"
                  >
                    {d.name}
                  </button>
                ))
              ) : selectModal.type === 'client' ? (
                <div className="space-y-2 p-1">
                  {Array.from(new Set(jobs.map((j) => j.client_name).filter(Boolean))).map((clientName) => (
                    <button
                      key={clientName}
                      type="button"
                      onClick={() => {
                        handleFieldChange(selectModal.fieldId, clientName);
                        setSelectModal(null);
                      }}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 transition cursor-pointer font-semibold text-slate-800 border-b border-slate-100 last:border-0"
                    >
                      {clientName}
                    </button>
                  ))}
                  <div className="pt-2 border-t border-slate-100 flex items-center space-x-1.5">
                    <input
                      type="text"
                      value={customClientInput}
                      onChange={(e) => setCustomClientInput(e.target.value)}
                      placeholder="Or enter client name..."
                      className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded text-xs text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!customClientInput.trim()) return;
                        handleFieldChange(selectModal.fieldId, customClientInput.trim());
                        setSelectModal(null);
                      }}
                      className="px-3 py-1.5 bg-blue-600 text-white rounded text-xs font-bold cursor-pointer"
                    >
                      Use
                    </button>
                  </div>
                </div>
              ) : selectModal.type === 'worker' ? (
                filteredModalWorkers.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-400">
                    No workers found matching "{workerSearchTerm}"
                  </div>
                ) : (
                  filteredModalWorkers.map((w) => {
                    const fullName = `${w.first_name} ${w.last_name}`;
                    return (
                      <button
                        key={w.id}
                        onClick={() => {
                          handleFieldChange(selectModal.fieldId, fullName);
                          setSelectModal(null);
                        }}
                        className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 transition cursor-pointer flex items-center justify-between"
                      >
                        <span className="font-semibold text-slate-900">{fullName}</span>
                        <span className="text-[10px] text-slate-400">{w.email}</span>
                      </button>
                    );
                  })
                )
              ) : (
                selectModal.options.map((opt, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      handleFieldChange(selectModal.fieldId, opt);
                      setSelectModal(null);
                    }}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 transition cursor-pointer font-medium text-slate-800"
                  >
                    {opt}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Signature Modal with Company Workers, Client Listings & Sub-Contractors */}
      <SignatureModal
        isOpen={signatureModalOpen}
        onClose={() => setSignatureModalOpen(false)}
        onSave={(sigData, opts) => {
          handleAddSignature(sigData);
          if (!opts?.keepOpen) setSignatureModalOpen(false);
        }}
        workers={workers}
        clients={Array.from(new Set(jobs.map((j) => j.client_name).filter(Boolean)))}
        vendors={vendors}
        allowAddAnother={true}
        signerName={signatures.length === 0 && user ? `${user.firstName} ${user.lastName}` : ''}
        title="Add Company, Client, or Sub-Contractor Signature"
      />
    </div>
  );
}

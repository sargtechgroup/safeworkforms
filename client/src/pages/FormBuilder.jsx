import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import {
  Plus,
  Trash2,
  ArrowLeft,
  PlusSquare,
  Upload,
  FileUp,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Eye,
  List,
  ArrowUp,
  ArrowDown,
  Check,
  X,
  User,
  Calendar,
  Clock,
  Building2,
  MapPin,
  PenTool,
  Copy,
  Tag,
  Navigation,
  FileCheck2,
  Repeat
} from 'lucide-react';
import EnergyWheelField from '../components/EnergyWheelField';
import EditableImageField from '../components/EditableImageField';

const FIELD_TYPES = [
  { value: 'yesno', label: 'Yes / No / N/A' },
  { value: '3way', label: 'Pass / Fail / N/A' },
  { value: 'checkbox', label: 'Checkbox (3-Way)' },
  { value: 'text', label: 'Short Text' },
  { value: 'textarea', label: 'Long Answer / Notes' },
  { value: 'date', label: 'Date Picker' },
  { value: 'time', label: 'Time Picker' },
  { value: 'coordinates', label: 'GPS Coordinates (Auto)' },
  { value: 'worker', label: 'Worker Selector' },
  { value: 'client', label: 'Client Dropdown' },
  { value: 'select', label: 'Dropdown Select' },
  { value: 'multiselect', label: 'Multi-Select Check Off' },
  { value: 'energy_wheel', label: 'Energy Wheel (Circle Factors)' },
  { value: 'image_annotate', label: 'Editable Image (Draw & Write)' },
  { value: 'jha_review', label: 'JHA Selection & Sign-Off' },
  { value: 'swp_review', label: 'Safe Work Practice & Sign-Off' },
  { value: 'info', label: 'Notice / Info Banner' }
];

export default function FormBuilder() {
  const { id: editFormId } = useParams();
  const isEditMode = !!editFormId;
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const fileInputRef = useRef(null);
  const [divisions, setDivisions] = useState([]);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [divisionId, setDivisionId] = useState('');
  const [requiresSignature, setRequiresSignature] = useState(true);
  const [safetyOnly, setSafetyOnly] = useState(false);
  const [fields, setFields] = useState([
    { id: 'f1', section: 'General Information', type: 'text', label: 'Work Area / Specific Location', required: true },
    { id: 'f2', section: 'Safety Verification', type: '3way', label: 'PPE inspected and verified (Hard Hat, Boots, Eye Protection, Gloves)' },
    { id: 'f3', section: 'Safety Verification', type: '3way', label: 'Lockout / Tagout (LOTO) energy isolation confirmed' },
    { id: 'f4', section: 'Safety Verification', type: 'select', label: 'Hazard Classification', options: ['Low Risk', 'Moderate Risk', 'Critical Hazard'], required: true },
    { id: 'f5', section: 'Notes & Actions', type: 'textarea', label: 'Special Precautions & Safety Notes' }
  ]);

  const [viewMode, setViewMode] = useState('preview'); // 'preview' | 'list'
  const [newFieldSection, setNewFieldSection] = useState('Safety Verification');
  const [newFieldSubcategory, setNewFieldSubcategory] = useState('');
  const [newFieldType, setNewFieldType] = useState('3way');
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldOptions, setNewFieldOptions] = useState('Pass, Fail, N/A');

  // Converter state
  const [converting, setConverting] = useState(false);
  const [convertStatus, setConvertStatus] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [newlyAddedId, setNewlyAddedId] = useState(null);
  const newLabelInputRef = useRef(null);

  useEffect(() => {
    fetch('/api/divisions', { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        setDivisions(data);
        if (data.length > 0 && !editFormId) setDivisionId(String(data[0].id));
      });
  }, [token, editFormId]);

  useEffect(() => {
    if (!editFormId || !token) return;
    fetch(`/api/forms/${editFormId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : null))
      .then((formData) => {
        if (!formData) return;
        setTitle(formData.title || '');
        setDescription(formData.description || '');
        setDivisionId(formData.division_id ? String(formData.division_id) : '');
        setRequiresSignature(Boolean(formData.requires_signature));
        setSafetyOnly(Boolean(formData.safety_only));
        try {
          const parsed = JSON.parse(formData.fields_json || '[]');
          if (Array.isArray(parsed)) setFields(parsed);
        } catch (e) {}
      })
      .catch(() => {});
  }, [editFormId, token]);

  const handleConvertFile = async (file) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.docx')) {
      setConvertStatus({
        type: 'error',
        message: 'Unsupported file type. Please upload a .pdf or .docx Word document.'
      });
      return;
    }

    setConverting(true);
    setConvertStatus(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/forms/convert', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });

      const data = await res.json();
      if (!res.ok) {
        setConvertStatus({
          type: 'error',
          message: data.error || 'Failed to convert file.'
        });
        return;
      }

      if (data.title) setTitle(data.title);
      if (data.description) setDescription(data.description);
      if (typeof data.requiresSignature === 'boolean') {
        setRequiresSignature(data.requiresSignature);
      }

      const convertedFields = Array.isArray(data.fields) ? data.fields : [];
      if (convertedFields.length > 0) {
        setFields(convertedFields);
        const lastSection = convertedFields[convertedFields.length - 1]?.section;
        if (lastSection) setNewFieldSection(lastSection);
      }

      setViewMode('preview');

      const sourceLabel =
        data.sourceType === 'pdf-acroform'
          ? 'Fillable PDF (AcroForm)'
          : data.sourceType === 'pdf-text'
          ? 'PDF Document'
          : 'Word Document (.docx)';

      setConvertStatus({
        type: 'success',
        message: `Converted ${convertedFields.length} field${convertedFields.length === 1 ? '' : 's'} from ${sourceLabel} "${file.name}". Review and edit directly in the Live Preview below before publishing.`
      });
    } catch (err) {
      setConvertStatus({
        type: 'error',
        message: 'Conversion failed: ' + err.message
      });
    } finally {
      setConverting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleConvertFile(e.dataTransfer.files[0]);
    }
  };

  const handleAddField = (sectionOverride = null, subcategoryOverride = null) => {
    const isFromSectionBtn = typeof sectionOverride === 'string' && sectionOverride.length > 0;
    const hasSubOverride = typeof subcategoryOverride === 'string' && subcategoryOverride.length > 0;
    const targetSection = isFromSectionBtn ? sectionOverride : (newFieldSection.trim() || 'General Information');
    const targetSubcategory = isFromSectionBtn ? (hasSubOverride ? subcategoryOverride : '') : newFieldSubcategory.trim();
    const labelText = isFromSectionBtn ? (hasSubOverride ? 'New Subcategory Item' : 'New Checklist / Field Item') : newFieldLabel.trim();
    if (!labelText) {
      newLabelInputRef.current?.focus();
      return;
    }

    const id = `f_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newField = {
      id,
      section: targetSection,
      ...(targetSubcategory ? { subcategory: targetSubcategory } : {}),
      type: isFromSectionBtn ? '3way' : newFieldType,
      label: labelText,
      required: false
    };

    if (newField.type === 'select' || newField.type === 'radio' || newField.type === 'multiselect') {
      newField.options = newFieldOptions.split(',').map((o) => o.trim()).filter(Boolean);
    }

    setFields((prev) => {
      if (!isFromSectionBtn) return [...prev, newField];
      // Insert right after the last field belonging to targetSubcategory (if set) or targetSection
      let lastIdx = -1;
      for (let i = prev.length - 1; i >= 0; i--) {
        const sameSection = (prev[i].section || 'New Section') === targetSection;
        if (hasSubOverride) {
          if (sameSection && (prev[i].subcategory || '') === targetSubcategory) {
            lastIdx = i;
            break;
          }
        } else if (sameSection) {
          lastIdx = i;
          break;
        }
      }
      if (lastIdx === -1) return [...prev, newField];
      const next = [...prev];
      next.splice(lastIdx + 1, 0, newField);
      return next;
    });

    setNewlyAddedId(id);
    setTimeout(() => setNewlyAddedId(null), 2000);
    if (!isFromSectionBtn) setNewFieldLabel('');
  };

  const handleAddSubcategory = (sectionTitle) => {
    const existingSubs = new Set(
      fields
        .filter((f) => (f.section || 'New Section') === sectionTitle && f.subcategory)
        .map((f) => f.subcategory)
    );
    let subName = 'New Subcategory';
    let counter = 2;
    while (existingSubs.has(subName)) {
      subName = `New Subcategory ${counter++}`;
    }
    handleAddField(sectionTitle, subName);
  };

  const handleRenameSubcategory = (sectionTitle, oldSub, newSub) => {
    setFields((prev) =>
      prev.map((f) =>
        (f.section || 'New Section') === sectionTitle && (f.subcategory || '') === oldSub
          ? { ...f, subcategory: newSub }
          : f
      )
    );
  };

  const handleUpdateField = (id, patch) => {
    setFields((prev) =>
      prev.map((f) => {
        if (f.id !== id) return f;
        const updated = { ...f, ...patch };
        if ((patch.type === 'select' || patch.type === 'radio') && (!updated.options || updated.options.length === 0)) {
          updated.options = ['Option 1', 'Option 2'];
        }
        return updated;
      })
    );
  };

  const handleRenameSection = (oldTitle, newTitle) => {
    setFields((prev) =>
      prev.map((f) => ((f.section || 'New Section') === oldTitle ? { ...f, section: newTitle } : f))
    );
  };

  const handleMoveField = (id, direction) => {
    setFields((prev) => {
      const idx = prev.findIndex((f) => f.id === id);
      if (idx === -1) return prev;
      const targetIdx = idx + direction;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, moved);
      return copy;
    });
  };

  const handleDuplicateField = (field) => {
    const copy = {
      ...field,
      id: `f_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: `${field.label} (Copy)`
    };
    setFields((prev) => {
      const idx = prev.findIndex((f) => f.id === field.id);
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const handleRemoveField = (id) => {
    setFields((prev) => prev.filter((f) => f.id !== id));
  };

  const handleToggleRepeatableSection = (sectionTitle) => {
    setFields((prev) => {
      const isCurrentlyRepeatable = prev.some(
        (f) => (f.section || 'New Section') === sectionTitle && f.repeatableSection
      );
      return prev.map((f) =>
        (f.section || 'New Section') === sectionTitle
          ? { ...f, repeatableSection: !isCurrentlyRepeatable }
          : f
      );
    });
  };

  const loadSafetySiteVisitTemplate = () => {
    setTitle('Safety Site Visit');
    setDescription('Safety supervisor / management site visit inspection, crew verification, hazard observations, and corrective actions.');
    setRequiresSignature(true);
    setSafetyOnly(true);
    setFields([
      { id: 'sv_date', type: 'date', label: 'Visit Date', required: true, section: 'Site Visit Information' },
      { id: 'sv_time', type: 'time', label: 'Visit Time', required: true, section: 'Site Visit Information' },
      { id: 'sv_job', type: 'job', label: 'Job Number', required: true, section: 'Site Visit Information' },
      { id: 'sv_visitor', type: 'worker', label: 'Safety Representative / Visitor', required: true, section: 'Site Visit Information' },
      { id: 'sv_foreman', type: 'worker', label: 'Site Foreman / Supervisor', required: true, section: 'Site Visit Information' },
      { id: 'sv_client', type: 'client', label: 'Client', required: false, section: 'Site Visit Information' },
      { id: 'sv_gps', type: 'coordinates', label: 'Site GPS Coordinates', required: false, section: 'Site Visit Information' },
      { id: 'sv_flha', type: '3way', label: 'Current FLHA / Tailgate Completed & Signed by Crew', required: true, section: 'Site Compliance & Safety Checks' },
      { id: 'sv_ppe', type: '3way', label: 'Mandatory PPE Worn Properly by All Personnel', required: true, section: 'Site Compliance & Safety Checks' },
      { id: 'sv_housekeeping', type: '3way', label: 'Site Housekeeping, Access & Walkways Clear', required: true, section: 'Site Compliance & Safety Checks' },
      { id: 'sv_erp', type: '3way', label: 'First Aid Kit, Fire Extinguisher & ERP Available on Site', required: true, section: 'Site Compliance & Safety Checks' },
      { id: 'sv_equipment', type: '3way', label: 'Equipment / Vehicles Inspected & Pre-Trips Completed', required: true, section: 'Site Compliance & Safety Checks' },
      { id: 'sv_permits', type: '3way', label: 'Required Permits, Locates & LOTO in Place', required: true, section: 'Site Compliance & Safety Checks' },
      { id: 'sv_positive', type: 'textarea', label: 'Positive Safety Observations / Recognition', required: false, section: 'Observations & Corrective Actions' },
      { id: 'sv_hazards', type: 'textarea', label: 'Hazards / Deficiencies Identified', required: false, section: 'Observations & Corrective Actions' },
      { id: 'sv_actions', type: 'textarea', label: 'Immediate Corrective Actions Taken / Assigned', required: false, section: 'Observations & Corrective Actions' },
      { id: 'sv_followup', type: 'yesno', label: 'Follow-Up Inspection Required?', required: true, section: 'Observations & Corrective Actions' }
    ]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || fields.length === 0) {
      alert('Please provide a form title and at least one safety verification item.');
      return;
    }

    try {
      const url = isEditMode ? `/api/forms/${editFormId}` : '/api/forms';
      const method = isEditMode ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          divisionId: divisionId || null,
          fields,
          requiresSignature,
          safetyOnly
        })
      });

      if (res.ok) {
        navigate('/forms');
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to save form');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    }
  };

  // Group fields into sections for Live Preview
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

  const renderFieldPreviewControl = (field) => {
    const is3Way = field.type === '3way' || field.type === 'checkbox';
    const isSelect = field.type === 'select' || field.type === 'radio';

    if (field.type === 'date') {
      return (
        <div className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-bold text-blue-600 border border-blue-500 bg-blue-50/30 rounded uppercase">
          <Calendar className="w-3.5 h-3.5" />
          <span>SELECT DATE</span>
        </div>
      );
    }

    if (field.type === 'time') {
      return (
        <div className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-bold text-blue-600 border border-blue-500 bg-blue-50/30 rounded uppercase">
          <Clock className="w-3.5 h-3.5" />
          <span>SELECT TIME</span>
        </div>
      );
    }

    if (field.type === 'worker') {
      return (
        <div className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-bold text-blue-600 border border-blue-500 bg-blue-50/30 rounded uppercase">
          <User className="w-3.5 h-3.5" />
          <span>SELECT WORKER</span>
        </div>
      );
    }

    if (field.type === 'client') {
      return (
        <div className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-bold text-blue-600 border border-blue-500 bg-blue-50/30 rounded uppercase">
          <Building2 className="w-3.5 h-3.5" />
          <span>SELECT CLIENT (Auto-populated from Jobs)</span>
        </div>
      );
    }

    if (field.type === 'coordinates') {
      return (
        <div className="inline-flex items-center space-x-2 px-3 py-1.5 text-xs font-bold text-emerald-700 border border-emerald-400 bg-emerald-50/50 rounded">
          <Navigation className="w-3.5 h-3.5" />
          <span>Auto GPS Coordinates (e.g. 53.404299, -110.391068) + View Map</span>
        </div>
      );
    }

    if (field.type === 'energy_wheel') {
      return <EnergyWheelField value="" onChange={() => {}} customImageUrl={field.imageUrl || null} readOnly />;
    }

    if (field.type === 'image_annotate') {
      return (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <label className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 border border-blue-300 rounded text-[11px] font-bold text-blue-700 cursor-pointer inline-flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" />
              <span>{field.imageUrl ? 'Replace Editable Image' : 'Upload Editable Image'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onloadend = () => handleUpdateField(field.id, { imageUrl: reader.result });
                  reader.readAsDataURL(file);
                }}
              />
            </label>
            {field.imageUrl && (
              <>
                <span className="text-[11px] text-emerald-700 font-semibold">
                  Users can draw &amp; write on this image when filling the form
                </span>
                <button
                  type="button"
                  onClick={() => handleUpdateField(field.id, { imageUrl: '' })}
                  className="text-[11px] text-red-600 hover:underline font-semibold cursor-pointer"
                >
                  Remove
                </button>
              </>
            )}
          </div>
          <EditableImageField baseImageUrl={field.imageUrl || null} label={field.label} readOnly />
        </div>
      );
    }

    if (field.type === 'jha_review' || field.type === 'swp_review') {
      return (
        <div className="px-3 py-2.5 bg-blue-50/50 border border-blue-200 rounded text-xs text-blue-900 flex items-center space-x-2">
          <FileCheck2 className="w-4 h-4 text-blue-600 shrink-0" />
          <span>
            Interactive {field.type === 'jha_review' ? 'JHA' : 'Safe Work Practice'} Selector &amp; Per-Document Sign-Off (linked to selected Job)
          </span>
        </div>
      );
    }

    if (field.type === 'info') {
      return (
        <div className="px-3 py-2 bg-emerald-50/50 border border-emerald-200 rounded text-xs text-emerald-900 font-medium">
          Informational Notice Banner (Read-only on site)
        </div>
      );
    }

    if (field.type === 'multiselect') {
      return (
        <div className="space-y-1.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {(field.options || ['Option 1', 'Option 2']).map((opt, idx) => (
              <div key={idx} className="flex items-center space-x-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded text-[11px] text-slate-700">
                <span className="w-3.5 h-3.5 rounded border border-slate-300 bg-white shrink-0" />
                <span className="truncate">{opt}</span>
              </div>
            ))}
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-[10px] font-bold uppercase text-slate-400 shrink-0">Check-off Options:</span>
            <input
              type="text"
              value={(field.options || []).join(', ')}
              onChange={(e) =>
                handleUpdateField(field.id, {
                  options: e.target.value.split(',').map((o) => o.trim()).filter(Boolean)
                })
              }
              placeholder="Comma separated options..."
              className="flex-1 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[11px] text-slate-700"
            />
          </div>
        </div>
      );
    }

    if (isSelect) {
      return (
        <div className="space-y-1.5">
          <div className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-bold text-blue-600 border border-blue-500 bg-blue-50/30 rounded uppercase">
            <Check className="w-3.5 h-3.5" />
            <span>SELECT ONE ({(field.options || []).length} options)</span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-[10px] font-bold uppercase text-slate-400 shrink-0">Options:</span>
            <input
              type="text"
              value={(field.options || []).join(', ')}
              onChange={(e) =>
                handleUpdateField(field.id, {
                  options: e.target.value.split(',').map((o) => o.trim()).filter(Boolean)
                })
              }
              placeholder="Comma separated options..."
              className="flex-1 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[11px] text-slate-700"
            />
          </div>
        </div>
      );
    }

    if (field.type === 'yesno') {
      return (
        <div className="flex items-center space-x-4 pt-1 text-xs font-bold text-slate-500">
          <span className="flex items-center space-x-1 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded">
            <Check className="w-3.5 h-3.5 text-green-600" />
            <span>YES</span>
          </span>
          <span className="flex items-center space-x-1 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded">
            <X className="w-3.5 h-3.5 text-rose-600" />
            <span>NO</span>
          </span>
          <span className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded">N/A</span>
        </div>
      );
    }

    if (is3Way) {
      return (
        <div className="flex items-center space-x-4 pt-1 text-xs font-bold text-slate-500">
          <span className="flex items-center space-x-1 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded">
            <Check className="w-3.5 h-3.5 text-green-600" />
            <span>PASS</span>
          </span>
          <span className="flex items-center space-x-1 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded">
            <X className="w-3.5 h-3.5 text-rose-600" />
            <span>FAIL</span>
          </span>
          <span className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded">N/A</span>
        </div>
      );
    }

    if (field.type === 'textarea') {
      return (
        <div className="w-full px-2 py-2 border-b border-dashed border-slate-300 text-[11px] text-slate-400">
          LONG ANSWER / NOTES AREA
        </div>
      );
    }

    return (
      <div className="w-full px-2 py-1.5 border-b border-dashed border-slate-300 text-[11px] text-slate-400">
        SHORT ANSWER INPUT
      </div>
    );
  };

  return (
    <div className="max-w-4xl mx-auto py-6 px-4 space-y-5">
      <div className="flex items-center justify-between">
        <Link
          to="/forms"
          className="inline-flex items-center space-x-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Forms</span>
        </Link>

        {/* View Mode Switcher */}
        <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
          <button
            type="button"
            onClick={() => setViewMode('preview')}
            className={`inline-flex items-center space-x-1.5 px-3 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
              viewMode === 'preview'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Eye className="w-3.5 h-3.5 text-amber-500" />
            <span>Live Preview & Edit</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center space-x-1.5 px-3 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
              viewMode === 'list'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Compact List ({fields.length})</span>
          </button>
        </div>
      </div>

      <div className="border-b border-slate-200 pb-3">
        <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <PlusSquare className="w-5 h-5 text-amber-500" />
          <span>Form Template Builder & Premade Form Converter</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Upload a premade PDF or Word (.docx) form, inspect the live site preview, and edit any section, label, or field type before publishing.
        </p>
      </div>

      {/* PDF / Word to Site Form Converter Card */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={`p-5 rounded-lg border-2 border-dashed transition ${
          dragActive
            ? 'border-amber-500 bg-amber-50/70'
            : 'border-slate-300 bg-slate-50/70 hover:border-amber-400'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start space-x-3">
            <div className="p-2.5 bg-amber-100 text-amber-700 rounded-lg shrink-0">
              {converting ? <Loader2 className="w-5 h-5 animate-spin" /> : <FileUp className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                Import & Convert Premade PDF or Word (.docx) Form
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Drag and drop a <strong>.pdf</strong> or <strong>.docx</strong> file here, or click to browse. The converted form will open in the editable Live Preview below.
              </p>
            </div>
          </div>

          <div className="shrink-0 flex flex-wrap items-center gap-2">
            {!isEditMode && (
              <button
                type="button"
                onClick={loadSafetySiteVisitTemplate}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold rounded-md text-xs transition cursor-pointer"
              >
                <FileCheck2 className="w-3.5 h-3.5 text-amber-600" />
                <span>Safety Site Visit Template</span>
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx"
              onChange={(e) => handleConvertFile(e.target.files?.[0])}
              className="hidden"
            />
            <button
              type="button"
              disabled={converting}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-md text-xs transition cursor-pointer disabled:opacity-50"
            >
              {converting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Converting...</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload PDF / Word</span>
                </>
              )}
            </button>
          </div>
        </div>

        {convertStatus && (
          <div
            className={`mt-3 p-2.5 rounded-md text-xs flex items-start space-x-2 ${
              convertStatus.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border border-rose-200 text-rose-800'
            }`}
          >
            {convertStatus.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            )}
            <span>{convertStatus.message}</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Form Settings Header */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1">Form Title *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Scaffolding & Fall Protection Verification"
                required
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900 font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1">Division</label>
              <select
                value={divisionId}
                onChange={(e) => setDivisionId(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
              >
                <option value="">All Divisions</option>
                {divisions.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex-1">
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1">Instructions</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional field instructions"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
              />
            </div>

            <div className="flex items-center space-x-2 pt-4">
              <input
                type="checkbox"
                id="reqSig"
                checked={requiresSignature}
                onChange={(e) => setRequiresSignature(e.target.checked)}
                className="rounded text-amber-500 cursor-pointer"
              />
              <label htmlFor="reqSig" className="text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap">
                Require Touch Signature
              </label>
            </div>

            <div className="flex items-center space-x-2 pt-4">
              <input
                type="checkbox"
                id="safetyOnly"
                checked={safetyOnly}
                onChange={(e) => setSafetyOnly(e.target.checked)}
                className="rounded text-amber-500 cursor-pointer"
              />
              <label htmlFor="safetyOnly" className="text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap">
                Safety &amp; Admin Only
              </label>
            </div>
          </div>
        </div>

        {/* MODE 1: INTERACTIVE LIVE PREVIEW & EDIT */}
        {viewMode === 'preview' ? (
          <div className="bg-[#f4f5f7] border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-amber-500" />
                <span>Interactive Site Form Preview (Click any text or dropdown to edit)</span>
              </span>
              {fields.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFields([])}
                  className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                >
                  Clear All Fields
                </button>
              )}
            </div>

            {/* Preview Title */}
            <div className="text-center">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Untitled Safety Form"
                className="text-center text-sm font-bold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-amber-500 focus:bg-white focus:outline-none px-3 py-1 rounded w-full max-w-lg"
              />
            </div>

            {/* Simulated Information Card */}
            <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden opacity-95">
              <div className="px-5 py-2.5 border-b border-slate-100 bg-slate-50/70">
                <h3 className="text-xs font-bold text-slate-900">Information</h3>
              </div>
              <div className="divide-y divide-slate-100 text-xs text-slate-700 font-medium">
                <div className="px-5 py-2.5 flex items-center justify-between">
                  <div className="flex items-center space-x-2.5">
                    <Tag className="w-4 h-4 text-slate-400" />
                    <span>2026-XXX (Job Number)</span>
                  </div>
                  <span className="text-[11px] text-blue-600 font-semibold">Switch</span>
                </div>
                <div className="px-5 py-2.5 flex items-center justify-between">
                  <div className="flex items-center space-x-2.5">
                    <MapPin className="w-4 h-4 text-slate-400" />
                    <span>
                      {divisions.find((d) => String(d.id) === String(divisionId))?.name || 'All Divisions'}
                    </span>
                  </div>
                  <span className="text-[11px] text-blue-600 font-semibold">Switch</span>
                </div>
                <div className="px-5 py-2.5 flex items-center justify-between">
                  <div className="flex items-center space-x-2.5">
                    <Calendar className="w-4 h-4 text-slate-400" />
                    <span>Auto Date &amp; Time (Editable on Site)</span>
                  </div>
                  <span className="text-[11px] text-blue-600 font-semibold">Change</span>
                </div>
              </div>
            </div>

            {/* Editable Sections & Fields */}
            {sections.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-xs text-slate-400">
                No fields yet. Upload a PDF/Word form above or click "+ Add Item" below.
              </div>
            ) : (
              sections.map((section, sIdx) => {
                const isRepeatable = section.fields.some((f) => f.repeatableSection);
                return (
                <div key={sIdx} className="space-y-0">
                <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
                  {/* Editable Section Header */}
                  <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/40 flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="text"
                      value={section.title}
                      onChange={(e) => handleRenameSection(section.title, e.target.value)}
                      className="text-xs font-bold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-amber-500 focus:bg-white focus:outline-none px-1 py-0.5 rounded flex-1 min-w-[160px]"
                      title="Edit Section Title"
                    />
                    <div className="flex items-center space-x-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleRepeatableSection(section.title)}
                        className={`inline-flex items-center space-x-1 text-[11px] font-bold px-2 py-0.5 rounded border transition cursor-pointer ${
                          isRepeatable
                            ? 'bg-blue-600 text-white border-blue-700'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                        title="Allow field workers to repeat this section when filling out the form"
                      >
                        <Repeat className="w-3 h-3" />
                        <span>{isRepeatable ? 'Repeatable: ON' : 'Repeatable'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddSubcategory(section.title)}
                        className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2 py-0.5 rounded transition cursor-pointer"
                      >
                        + Add Subcategory
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddField(section.title)}
                        className="text-[11px] font-bold text-amber-700 hover:text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2 py-0.5 rounded transition cursor-pointer"
                      >
                        + Add Field Here
                      </button>
                    </div>
                  </div>

                  {/* Editable Fields inside this Section (grouped with Subcategory headers when present) */}
                  <div className="divide-y divide-slate-100">
                    {section.fields.map((field, fIdx) => {
                      const globalIdx = fields.findIndex((f) => f.id === field.id);
                      const prevSub = fIdx > 0 ? (section.fields[fIdx - 1].subcategory || '') : null;
                      const currSub = field.subcategory || '';
                      const showSubHeader = currSub && currSub !== prevSub;

                      return (
                        <React.Fragment key={field.id}>
                          {showSubHeader && (
                            <div className="px-5 py-2 bg-indigo-50/50 border-y border-indigo-100 flex items-center justify-between gap-2">
                              <div className="flex items-center space-x-2 flex-1">
                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 bg-indigo-100 px-1.5 py-0.5 rounded">
                                  Subcategory
                                </span>
                                <input
                                  type="text"
                                  value={currSub}
                                  onChange={(e) => handleRenameSubcategory(section.title, currSub, e.target.value)}
                                  className="text-xs font-bold text-indigo-950 bg-transparent border-b border-transparent hover:border-indigo-300 focus:border-indigo-500 focus:bg-white focus:outline-none px-1 py-0.5 rounded flex-1"
                                  title="Edit Subcategory Name"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => handleAddField(section.title, currSub)}
                                className="text-[10px] font-bold text-indigo-700 hover:text-indigo-900 bg-white hover:bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded transition cursor-pointer shrink-0"
                              >
                                + Add Subcategory Item
                              </button>
                            </div>
                          )}

                          <div
                            className={`p-4 sm:p-5 space-y-2.5 transition group ${
                              newlyAddedId === field.id
                                ? 'bg-amber-50/80 ring-2 ring-inset ring-amber-400'
                                : 'hover:bg-amber-50/10'
                            }`}
                          >
                            {/* Top Edit Controls Bar */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex-1 min-w-[200px] flex items-center space-x-2">
                                <span className="text-[11px] font-bold text-slate-400 shrink-0">#{globalIdx + 1}</span>
                                <input
                                  type="text"
                                  autoFocus={newlyAddedId === field.id}
                                  value={field.label}
                                  onChange={(e) => handleUpdateField(field.id, { label: e.target.value })}
                                  className="w-full text-xs font-bold text-slate-900 bg-transparent border-b border-slate-200 hover:border-slate-400 focus:border-amber-500 focus:bg-white focus:outline-none py-0.5 px-1"
                                  title="Edit Question / Field Label"
                                />
                              </div>

                              <div className="flex items-center space-x-1.5 shrink-0">
                                <input
                                  type="text"
                                  value={field.subcategory || ''}
                                  onChange={(e) => handleUpdateField(field.id, { subcategory: e.target.value })}
                                  placeholder="Subcategory (opt)"
                                  className="w-28 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[11px] text-slate-600"
                                  title="Assign to Subcategory"
                                />

                                <select
                                  value={field.type}
                                  onChange={(e) => handleUpdateField(field.id, { type: e.target.value })}
                                  className="px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[11px] font-semibold text-slate-700 cursor-pointer"
                                  title="Change Field Type"
                                >
                                  {FIELD_TYPES.map((t) => (
                                    <option key={t.value} value={t.value}>{t.label}</option>
                                  ))}
                                </select>

                                <button
                                  type="button"
                                  onClick={() => handleUpdateField(field.id, { required: !field.required })}
                                  className={`px-2 py-1 rounded text-[10px] font-bold border cursor-pointer transition ${
                                    field.required
                                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                                      : 'bg-white text-slate-400 border-slate-200 hover:text-slate-700'
                                  }`}
                                  title="Toggle Required"
                                >
                                  {field.required ? 'Required' : 'Optional'}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleMoveField(field.id, -1)}
                                  disabled={globalIdx === 0}
                                  className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                                  title="Move Up"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoveField(field.id, 1)}
                                  disabled={globalIdx === fields.length - 1}
                                  className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                                  title="Move Down"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDuplicateField(field)}
                                  className="p-1 text-slate-400 hover:text-blue-600 cursor-pointer"
                                  title="Duplicate Field"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveField(field.id)}
                                  className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                  title="Delete Field"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="text-[10px] text-slate-400">
                              {field.required ? '<Required>' : '<Optional>'}
                            </div>

                            {/* Live Rendered Input Control Preview */}
                            <div>{renderFieldPreviewControl(field)}</div>
                          </div>
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
                {isRepeatable && (
                  <div className="flex justify-center -mt-3 relative z-10 pb-1">
                    <span className="px-5 py-1 bg-blue-600 text-white text-[11px] font-bold rounded-full shadow-xs">
                      Repeat Section
                    </span>
                  </div>
                )}
                </div>
                );
              })
            )}

            {/* Simulated Signature Block Preview */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <PenTool className={`w-4 h-4 ${requiresSignature ? 'text-amber-500' : 'text-slate-300'}`} />
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    {requiresSignature ? 'Digital Signatures Required (Workers, Subcontractors & Clients)' : 'Signatures Disabled'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Workers can sign on-device or be invited remotely via email/link.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRequiresSignature(!requiresSignature)}
                className={`px-3 py-1 rounded text-xs font-bold border cursor-pointer transition ${
                  requiresSignature,
          safetyOnly
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-100 text-slate-500 border-slate-200'
                }`}
              >
                {requiresSignature ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          </div>
        ) : (
          /* MODE 2: COMPACT LIST EDITOR */
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold uppercase text-slate-700">
                Form Fields & Checklist Items ({fields.length})
              </label>
              {fields.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFields([])}
                  className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                >
                  Clear All Fields
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-md bg-white">
              {fields.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No fields yet. Upload a PDF/Word form above or add items manually below.
                </div>
              ) : (
                fields.map((f, i) => (
                  <div key={f.id} className="p-3 space-y-2 hover:bg-slate-50/70 transition">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-400 text-xs w-5 shrink-0">{i + 1}.</span>

                      <input
                        type="text"
                        value={f.section || 'General Information'}
                        onChange={(e) => handleUpdateField(f.id, { section: e.target.value })}
                        placeholder="Section"
                        className="w-36 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[11px] font-semibold text-slate-600"
                      />

                      <input
                        type="text"
                        value={f.label}
                        onChange={(e) => handleUpdateField(f.id, { label: e.target.value })}
                        className="flex-1 min-w-[180px] px-2 py-1 bg-white border border-slate-200 rounded text-xs font-medium text-slate-900"
                      />

                      <select
                        value={f.type}
                        onChange={(e) => handleUpdateField(f.id, { type: e.target.value })}
                        className="px-2 py-1 bg-white border border-slate-200 rounded text-[11px] text-slate-700"
                      >
                        {FIELD_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                      </select>

                      <label className="flex items-center space-x-1 text-[11px] text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={!!f.required}
                          onChange={(e) => handleUpdateField(f.id, { required: e.target.checked })}
                          className="rounded text-amber-500"
                        />
                        <span>Req</span>
                      </label>

                      <button
                        type="button"
                        onClick={() => handleRemoveField(f.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Add Field Manually */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-2">
          <span className="text-[11px] font-bold uppercase text-slate-600 block">Add New Item Manually</span>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input
              type="text"
              value={newFieldSection}
              onChange={(e) => setNewFieldSection(e.target.value)}
              placeholder="Section name..."
              className="px-2 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
            />
            <input
              type="text"
              value={newFieldSubcategory}
              onChange={(e) => setNewFieldSubcategory(e.target.value)}
              placeholder="Subcategory (opt)..."
              className="px-2 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
            />
            <select
              value={newFieldType}
              onChange={(e) => setNewFieldType(e.target.value)}
              className="px-2 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
            >
              {FIELD_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
            <input
              ref={newLabelInputRef}
              type="text"
              value={newFieldLabel}
              onChange={(e) => setNewFieldLabel(e.target.value)}
              placeholder="Question or field label..."
              className="sm:col-span-2 px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
            />
          </div>

          {(newFieldType === 'select' || newFieldType === 'radio' || newFieldType === 'multiselect') && (
            <input
              type="text"
              value={newFieldOptions}
              onChange={(e) => setNewFieldOptions(e.target.value)}
              placeholder="Comma-separated options (e.g. Low, Medium, High)"
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
            />
          )}

          <button
            type="button"
            onClick={() => handleAddField()}
            className="px-3 py-1 bg-white hover:bg-slate-100 text-slate-700 font-semibold border border-slate-300 rounded text-xs cursor-pointer"
          >
            + Add Item
          </button>
        </div>

        <button
          type="submit"
          className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs cursor-pointer shadow-xs"
        >
          {isEditMode ? 'Save Form Changes' : 'Publish Form to Site'}
        </button>
      </form>
    </div>
  );
}

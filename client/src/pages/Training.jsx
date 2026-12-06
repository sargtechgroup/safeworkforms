import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useAuth } from '../context/useAuth';
import {
  GraduationCap,
  PlayCircle,
  Plus,
  CheckCircle2,
  Video,
  Youtube,
  Upload,
  HelpCircle,
  ArrowLeft,
  Trash2,
  Pencil,
  Users,
  Award,
  X,
  Loader2,
  ChevronRight,
  Download,
  FileText,
  Package,
  ShieldCheck,
  Calendar,
  Lock,
  Unlock,
  Sparkles,
  ClipboardCheck,
  Table2
} from 'lucide-react';
import DivisionMultiSelect from '../components/DivisionMultiSelect';
import SignatureModal from '../components/SignatureModal';

const CATEGORIES = [
  'Safety Orientation',
  'WHMIS / Chemical Safety',
  'Hazard Awareness',
  'Equipment & Fleet',
  'Emergency Response',
  'Leadership & Compliance'
];

function toYouTubeEmbedUrl(url) {
  if (!url) return '';
  const trimmed = url.trim();
  const embedMatch = trimmed.match(/youtube\.com\/embed\/([a-zA-Z0-9_-]{6,})/);
  if (embedMatch) return `https://www.youtube-nocookie.com/embed/${embedMatch[1]}?rel=0`;
  const watchMatch = trimmed.match(/[?&]v=([a-zA-Z0-9_-]{6,})/);
  if (watchMatch) return `https://www.youtube-nocookie.com/embed/${watchMatch[1]}?rel=0`;
  const shortMatch = trimmed.match(/youtu\.be\/([a-zA-Z0-9_-]{6,})/);
  if (shortMatch) return `https://www.youtube-nocookie.com/embed/${shortMatch[1]}?rel=0`;
  const shortsMatch = trimmed.match(/youtube\.com\/shorts\/([a-zA-Z0-9_-]{6,})/);
  if (shortsMatch) return `https://www.youtube-nocookie.com/embed/${shortsMatch[1]}?rel=0`;
  return trimmed;
}

function shuffleWithIndex(arr) {
  const copy = arr.map((item, idx) => ({ item, origIdx: idx }));
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function emptyQuestion() {
  return {
    id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    question: '',
    options: ['', '', '', ''],
    correctIndex: 0
  };
}

function emptyModule(idx = 1) {
  return {
    id: `mod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: `Module ${idx}`,
    videoSource: 'youtube', // 'youtube' | 'upload' | 'slides' | 'none'
    videoUrl: '',
    slidesUrl: '',
    content: '',
    quiz: []
  };
}

function QuizEditor({ questions, onChange, title = 'Quiz Questions' }) {
  const addQ = () => onChange([...questions, emptyQuestion()]);
  const removeQ = (idx) => onChange(questions.filter((_, i) => i !== idx));
  const updateQ = (idx, patch) =>
    onChange(questions.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  const updateOpt = (qIdx, optIdx, val) =>
    onChange(
      questions.map((q, i) =>
        i === qIdx ? { ...q, options: q.options.map((o, oi) => (oi === optIdx ? val : o)) } : q
      )
    );

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase text-slate-600 flex items-center gap-1">
          <HelpCircle className="w-3.5 h-3.5 text-blue-600" />
          <span>{title} ({questions.length})</span>
        </span>
        <button
          type="button"
          onClick={addQ}
          className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded text-[11px] font-bold cursor-pointer"
        >
          + Add Question
        </button>
      </div>

      {questions.map((q, qIdx) => (
        <div key={q.id || qIdx} className="p-3 bg-white border border-slate-200 rounded-lg space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-slate-400">Q{qIdx + 1}.</span>
            <input
              type="text"
              value={q.question}
              onChange={(e) => updateQ(qIdx, { question: e.target.value })}
              placeholder="Enter question..."
              className="flex-1 px-2.5 py-1.5 border border-slate-200 rounded text-xs font-medium"
            />
            <button type="button" onClick={() => removeQ(qIdx)} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pl-5">
            {q.options.map((opt, optIdx) => (
              <div key={optIdx} className="flex items-center gap-1.5">
                <input
                  type="radio"
                  name={`correct_${q.id || qIdx}`}
                  checked={Number(q.correctIndex) === optIdx}
                  onChange={() => updateQ(qIdx, { correctIndex: optIdx })}
                  title="Mark as correct answer"
                />
                <input
                  type="text"
                  value={opt}
                  onChange={(e) => updateOpt(qIdx, optIdx, e.target.value)}
                  placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                  className={`flex-1 px-2 py-1 border rounded text-xs ${
                    Number(q.correctIndex) === optIdx ? 'border-emerald-400 bg-emerald-50/40' : 'border-slate-200'
                  }`}
                />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

const MATRIX_STATUS_STYLE = {
  completed: { label: 'Completed', cls: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  pending_practical: { label: 'Needs Practical', cls: 'bg-blue-100 text-blue-800 border-blue-300' },
  overdue: { label: 'Overdue', cls: 'bg-rose-600 text-white border-rose-700' },
  locked_out: { label: 'Locked Out', cls: 'bg-rose-100 text-rose-800 border-rose-300' },
  in_progress: { label: 'In Progress', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  not_started: { label: '—', cls: 'bg-slate-50 text-slate-400 border-slate-200' }
};

export default function Training({ activeDivision }) {
  const { token, user, canViewAudits } = useAuth();
  const [lmsTab, setLmsTab] = useState('catalog'); // 'catalog' | 'assignments' | 'matrix' | 'practicals'
  const [courses, setCourses] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [matrixData, setMatrixData] = useState({ courses: [], matrix: [], pendingPracticals: [], lockedOutList: [] });
  const [loading, setLoading] = useState(true);
  const [seedingLib, setSeedingLib] = useState(false);

  // Assignment Form
  const [assignForm, setAssignForm] = useState({ courseId: '', targetType: 'all', targetId: '', dueDate: '' });
  const [savingAssign, setSavingAssign] = useState(false);

  // Inline Player state
  const [activeCourse, setActiveCourse] = useState(null);
  const [activeStep, setActiveStep] = useState(0); // 0..modules.length-1 | 'final_quiz' | 'scorm'
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);
  const [savingProgress, setSavingProgress] = useState(false);
  const [attestationSig, setAttestationSig] = useState(null);
  const [showAttestModal, setShowAttestModal] = useState(false);

  // Anti-skip video watch tracking
  const videoRef = useRef(null);
  const maxWatchedRef = useRef(0);
  const [watchPercent, setWatchPercent] = useState(0);

  // Course Builder modal
  const [showBuilder, setShowBuilder] = useState(false);
  const [editingCourseId, setEditingCourseId] = useState(null);
  const [savingCourse, setSavingCourse] = useState(false);
  const [uploadingKey, setUploadingKey] = useState(null);
  const [cForm, setCForm] = useState({
    title: '',
    description: '',
    category: 'Safety Orientation',
    divisionIds: [],
    passingScore: 80,
    issueCert: true,
    certValidityDays: 1095,
    antiSkip: true,
    randomizeQuiz: true,
    maxAttempts: 3,
    requireAttestation: true,
    requirePractical: false,
    practicalChecklistText: '',
    autoAssignNewHires: false,
    scormUrl: '',
    modules: [emptyModule(1)],
    finalQuiz: []
  });

  // Practical Sign-Off Modal
  const [practicalModal, setPracticalModal] = useState(null);
  const [practicalChecks, setPracticalChecks] = useState({});
  const [practicalNotes, setPracticalNotes] = useState('');

  // Completions modal + cert generator
  const [completionsCourse, setCompletionsCourse] = useState(null);
  const [completionsList, setCompletionsList] = useState([]);
  const [generatingCertFor, setGeneratingCertFor] = useState(null);

  const headers = { Authorization: `Bearer ${token}` };

  const loadData = async () => {
    try {
      const qs = activeDivision?.id ? `?divisionId=${activeDivision.id}` : '';
      const reqs = [
        fetch(`/api/training${qs}`, { headers }),
        fetch('/api/divisions', { headers })
      ];
      if (canViewAudits) {
        reqs.push(
          fetch('/api/training/assignments', { headers }),
          fetch('/api/training/matrix', { headers }),
          fetch('/api/auth/workers', { headers })
        );
      }
      const results = await Promise.all(reqs);
      if (results[0].ok) {
        const list = await results[0].json();
        setCourses(list);
        if (activeCourse) {
          const updated = list.find((x) => x.id === activeCourse.id);
          if (updated) setActiveCourse(updated);
        }
      }
      if (results[1].ok) setDivisions(await results[1].json());
      if (canViewAudits) {
        if (results[2]?.ok) setAssignments(await results[2].json());
        if (results[3]?.ok) setMatrixData(await results[3].json());
        if (results[4]?.ok) setWorkers(await results[4].json());
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token, activeDivision?.id, canViewAudits]);

  const handleSeedLibrary = async () => {
    setSeedingLib(true);
    try {
      const res = await fetch('/api/training/seed-library', { method: 'POST', headers });
      if (res.ok) {
        const d = await res.json();
        alert(d.added > 0 ? `Loaded ${d.added} core safety training course(s)!` : 'All 8 core safety courses are already in your library.');
        await loadData();
      }
    } finally {
      setSeedingLib(false);
    }
  };

  const handleCreateAssignment = async (e) => {
    e.preventDefault();
    if (!assignForm.courseId) return;
    setSavingAssign(true);
    try {
      const res = await fetch('/api/training/assignments', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(assignForm)
      });
      if (res.ok) {
        setAssignForm({ courseId: '', targetType: 'all', targetId: '', dueDate: '' });
        await loadData();
      }
    } finally {
      setSavingAssign(false);
    }
  };

  const handleDeleteAssignment = async (id) => {
    await fetch(`/api/training/assignments/${id}`, { method: 'DELETE', headers });
    await loadData();
  };

  const handleExportMatrixCsv = () => {
    const cols = matrixData.courses || [];
    const header = ['Worker', 'Email', ...cols.map((c) => `"${c.title.replace(/"/g, '""')}"`)];
    const rows = (matrixData.matrix || []).map((w) => [
      `"${w.firstName} ${w.lastName}"`,
      w.email || '',
      ...cols.map((c) => {
        const cell = w.cells?.[c.id];
        return cell ? `${cell.status}${cell.score != null ? ` (${cell.score}%)` : ''}` : 'not_started';
      })
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LMS_Training_Compliance_Matrix_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSignOffPractical = async (e) => {
    e.preventDefault();
    if (!practicalModal) return;
    const res = await fetch(`/api/training/${practicalModal.courseId}/practical-signoff`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: practicalModal.userId, notes: practicalNotes })
    });
    if (res.ok) {
      const d = await res.json();
      setPracticalModal(null);
      setPracticalNotes('');
      setPracticalChecks({});
      alert(`Practical competency signed off! Official PDF Certificate (${d.certNumber}) issued to worker profile.`);
      await loadData();
    }
  };

  const handleResetAttempts = async (courseId, userId) => {
    await fetch(`/api/training/${courseId}/reset-attempts`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId })
    });
    await loadData();
  };

  const handleGenerateCertificate = async (courseId, userId = null) => {
    const key = `${courseId}_${userId || 'me'}`;
    setGeneratingCertFor(key);
    try {
      const res = await fetch(`/api/training/${courseId}/certificate`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(userId ? { userId } : {})
      });
      if (res.ok) {
        const data = await res.json();
        if (data.pdfPath) window.open(data.pdfPath, '_blank', 'noopener,noreferrer');
      } else {
        const d = await res.json().catch(() => ({}));
        alert(d.error || 'Failed to generate certificate');
      }
    } finally {
      setGeneratingCertFor(null);
    }
  };

  const openCreateCourse = () => {
    setEditingCourseId(null);
    setCForm({
      title: '',
      description: '',
      category: 'Safety Orientation',
      divisionIds: [],
      passingScore: 80,
      issueCert: true,
      certValidityDays: 1095,
      antiSkip: true,
      randomizeQuiz: true,
      maxAttempts: 3,
      requireAttestation: true,
      requirePractical: false,
      practicalChecklistText: '',
      autoAssignNewHires: false,
      scormUrl: '',
      modules: [emptyModule(1)],
      finalQuiz: []
    });
    setShowBuilder(true);
  };

  const openEditCourse = (course) => {
    setEditingCourseId(course.id);
    setCForm({
      title: course.title || '',
      description: course.description || '',
      category: course.category || 'Safety Orientation',
      divisionIds: Array.isArray(course.division_ids) ? course.division_ids : [],
      passingScore: course.passing_score || 80,
      issueCert: Boolean(course.issue_cert),
      certValidityDays: course.cert_validity_days || 1095,
      antiSkip: course.anti_skip !== 0,
      randomizeQuiz: course.randomize_quiz !== 0,
      maxAttempts: course.max_attempts || 3,
      requireAttestation: course.require_attestation !== 0,
      requirePractical: Boolean(course.require_practical),
      practicalChecklistText: (course.practicalChecklist || []).join('\n'),
      autoAssignNewHires: Boolean(course.auto_assign_new_hires),
      scormUrl: course.scorm_url || '',
      modules: Array.isArray(course.modules) && course.modules.length > 0 ? course.modules : [emptyModule(1)],
      finalQuiz: Array.isArray(course.finalQuiz) ? course.finalQuiz : []
    });
    setShowBuilder(true);
  };

  const handleUploadModuleAsset = async (modIdx, file, kind) => {
    if (!file) return;
    setUploadingKey(`${kind}_${modIdx}`);
    try {
      const fd = new FormData();
      fd.append(kind === 'slides' ? 'slides' : 'video', file);
      const endpoint = kind === 'slides' ? '/api/training/upload-slides' : '/api/training/upload-video';
      const res = await fetch(endpoint, { method: 'POST', headers, body: fd });
      if (res.ok) {
        const data = await res.json();
        setCForm((prev) => ({
          ...prev,
          modules: prev.modules.map((m, i) =>
            i === modIdx
              ? kind === 'slides'
                ? { ...m, videoSource: 'slides', slidesUrl: data.slidesUrl }
                : { ...m, videoSource: 'upload', videoUrl: data.videoUrl }
              : m
          )
        }));
      } else {
        const d = await res.json().catch(() => ({}));
        alert(d.error || 'Upload failed');
      }
    } finally {
      setUploadingKey(null);
    }
  };

  const handleUploadScorm = async (file) => {
    if (!file) return;
    setUploadingKey('scorm');
    try {
      const fd = new FormData();
      fd.append('scorm', file);
      const res = await fetch('/api/training/upload-scorm', { method: 'POST', headers, body: fd });
      if (res.ok) {
        const data = await res.json();
        setCForm((p) => ({ ...p, scormUrl: data.scormUrl }));
      } else {
        const d = await res.json().catch(() => ({}));
        alert(d.error || 'SCORM import failed');
      }
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSaveCourse = async (e) => {
    e.preventDefault();
    if (!cForm.title.trim()) return;
    setSavingCourse(true);
    try {
      const practicalChecklist = cForm.practicalChecklistText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const url = editingCourseId ? `/api/training/${editingCourseId}` : '/api/training';
      const method = editingCourseId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...cForm, practicalChecklist })
      });
      if (res.ok) {
        setShowBuilder(false);
        await loadData();
      } else {
        const d = await res.json().catch(() => ({}));
        alert(d.error || 'Failed to save course');
      }
    } finally {
      setSavingCourse(false);
    }
  };

  const handleDeleteCourse = async (course) => {
    if (!window.confirm(`Delete training course "${course.title}"?`)) return;
    await fetch(`/api/training/${course.id}`, { method: 'DELETE', headers });
    await loadData();
  };

  const openCompletions = async (course) => {
    setCompletionsCourse(course);
    setCompletionsList([]);
    const res = await fetch(`/api/training/${course.id}/completions`, { headers });
    if (res.ok) setCompletionsList(await res.json());
  };

  const startCourse = (course) => {
    setActiveCourse(course);
    setActiveStep(course.scorm_url ? 'scorm' : 0);
    setQuizAnswers({});
    setQuizResult(null);
    setAttestationSig(null);
    maxWatchedRef.current = 0;
    setWatchPercent(0);
  };

  // Reset anti-skip tracker when switching modules
  useEffect(() => {
    maxWatchedRef.current = 0;
    setWatchPercent(0);
  }, [activeStep, activeCourse?.id]);

  // Randomized question/option order per active step (stable until step changes)
  const displayedQuestions = useMemo(() => {
    if (!activeCourse) return [];
    const raw =
      activeStep === 'final_quiz'
        ? activeCourse.finalQuiz || []
        : typeof activeStep === 'number'
          ? activeCourse.modules?.[activeStep]?.quiz || []
          : [];
    if (!raw.length) return [];
    if (activeCourse.randomize_quiz === 0) {
      return raw.map((q) => ({
        ...q,
        shuffledOptions: (q.options || []).map((text, origIdx) => ({ text, origIdx })).filter((o) => o.text)
      }));
    }
    return shuffleWithIndex(raw).map(({ item: q }) => ({
      ...q,
      shuffledOptions: shuffleWithIndex(q.options || [])
        .map(({ item: text, origIdx }) => ({ text, origIdx }))
        .filter((o) => o.text)
    }));
  }, [activeCourse?.id, activeStep]);

  const saveProgressToServer = async (payload) => {
    if (!activeCourse) return null;
    setSavingProgress(true);
    try {
      const res = await fetch(`/api/training/${activeCourse.id}/progress`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data.error || 'Unable to save training progress');
        return null;
      }
      await loadData();
      return data;
    } finally {
      setSavingProgress(false);
    }
  };

  const handleMarkModuleComplete = async (modId) => {
    if (!activeCourse) return;
    const prog = activeCourse.myProgress || { completedModules: [], moduleScores: {}, finalScore: null, passed: false };
    const nextCompleted = Array.from(new Set([...(prog.completedModules || []), modId]));
    const hasFinalQuiz = Array.isArray(activeCourse.finalQuiz) && activeCourse.finalQuiz.length > 0;
    const allModsDone = nextCompleted.length >= (activeCourse.modules || []).length;
    const coursePassed = prog.passed || (!hasFinalQuiz && allModsDone);

    await saveProgressToServer({
      completedModules: nextCompleted,
      moduleScores: prog.moduleScores || {},
      finalScore: coursePassed && prog.finalScore == null ? 100 : prog.finalScore,
      passed: coursePassed
    });

    if (typeof activeStep === 'number') {
      if (activeStep + 1 < activeCourse.modules.length) setActiveStep(activeStep + 1);
      else if (hasFinalQuiz) setActiveStep('final_quiz');
      setQuizAnswers({});
      setQuizResult(null);
    }
  };

  const handleSubmitQuiz = async (isFinalQuiz, modId = null) => {
    if (!activeCourse || !displayedQuestions.length) return;
    if (isFinalQuiz && activeCourse.require_attestation !== 0 && !attestationSig) {
      setShowAttestModal(true);
      return;
    }
    let correct = 0;
    displayedQuestions.forEach((q, idx) => {
      const key = q.id || idx;
      if (Number(quizAnswers[key]) === Number(q.correctIndex)) correct += 1;
    });
    const score = Math.round((correct / displayedQuestions.length) * 100);
    const passingReq = Number(activeCourse.passing_score) || 80;
    const passedThis = score >= passingReq;
    setQuizResult({ score, passed: passedThis, correct, total: displayedQuestions.length, passingReq });

    const prog = activeCourse.myProgress || { completedModules: [], moduleScores: {}, finalScore: null, passed: false };
    const nextScores = { ...(prog.moduleScores || {}) };
    const nextCompleted = [...(prog.completedModules || [])];

    if (!isFinalQuiz && modId) {
      nextScores[modId] = score;
      if (passedThis && !nextCompleted.includes(modId)) nextCompleted.push(modId);
      const hasFinalQuiz = Array.isArray(activeCourse.finalQuiz) && activeCourse.finalQuiz.length > 0;
      const allDone = nextCompleted.length >= (activeCourse.modules || []).length;
      await saveProgressToServer({
        completedModules: nextCompleted,
        moduleScores: nextScores,
        finalScore: !hasFinalQuiz && allDone ? score : prog.finalScore,
        passed: prog.passed || (!hasFinalQuiz && allDone),
        incrementAttempt: !passedThis
      });
    } else if (isFinalQuiz) {
      await saveProgressToServer({
        completedModules: nextCompleted,
        moduleScores: nextScores,
        finalScore: score,
        passed: prog.passed || passedThis,
        incrementAttempt: true,
        attestationSignature: attestationSig
      });
    }
  };

  // ===================== INLINE LMS PLAYER VIEW =====================
  if (activeCourse) {
    const modules = activeCourse.modules || [];
    const finalQuiz = activeCourse.finalQuiz || [];
    const prog = activeCourse.myProgress || { completedModules: [], moduleScores: {}, finalScore: null, passed: false, attemptsUsed: 0, lockedOut: false, practicalPassed: false };
    const currentMod = typeof activeStep === 'number' ? modules[activeStep] : null;
    const isFinal = activeStep === 'final_quiz';
    const isScorm = activeStep === 'scorm';
    const isUploadedVideo = currentMod?.videoSource === 'upload' && currentMod?.videoUrl;
    const antiSkipBlocked = Boolean(activeCourse.anti_skip !== 0 && isUploadedVideo && watchPercent < 90 && !(prog.completedModules || []).includes(currentMod?.id));
    const fullyCertified = prog.passed && (!activeCourse.require_practical || prog.practicalPassed);

    return (
      <div className="flex-1 bg-slate-50/50 min-h-full flex flex-col">
        <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setActiveCourse(null)} className="p-1.5 bg-slate-100 hover:bg-slate-200 rounded-md text-slate-700 cursor-pointer">
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">{activeCourse.title}</h1>
              <p className="text-[11px] text-slate-500">
                {activeCourse.category} • Pass: {activeCourse.passing_score || 80}% • Max Attempts: {activeCourse.max_attempts || 3}
                {activeCourse.require_practical === 1 ? ' • Requires Field Practical Sign-Off' : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {fullyCertified ? (
              <>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold">
                  <Award className="w-4 h-4" />
                  <span>Certified {prog.finalScore != null ? `(${prog.finalScore}%)` : ''}</span>
                </span>
                <button
                  type="button"
                  disabled={generatingCertFor === `${activeCourse.id}_me`}
                  onClick={() => handleGenerateCertificate(activeCourse.id)}
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-md text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Certificate PDF</span>
                </button>
              </>
            ) : prog.passed && activeCourse.require_practical === 1 ? (
              <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 border border-blue-300 text-xs font-bold">
                Theory Passed — Awaiting Supervisor Field Practical Sign-Off
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {/* Course Outline */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden h-fit">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700 uppercase">
              Course Outline ({(prog.completedModules || []).length}/{modules.length})
            </div>
            <div className="divide-y divide-slate-100">
              {activeCourse.scorm_url && (
                <button
                  type="button"
                  onClick={() => setActiveStep('scorm')}
                  className={`w-full px-4 py-3 text-left flex items-center justify-between gap-2 cursor-pointer ${isScorm ? 'bg-purple-50 border-l-4 border-purple-600' : 'hover:bg-slate-50'}`}
                >
                  <span className="flex items-center gap-2 text-xs font-bold text-slate-900">
                    <Package className="w-4 h-4 text-purple-600" />
                    <span>Interactive SCORM Package</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              )}

              {modules.map((m, idx) => {
                const done = (prog.completedModules || []).includes(m.id);
                const selected = activeStep === idx;
                return (
                  <button
                    key={m.id || idx}
                    type="button"
                    onClick={() => {
                      setActiveStep(idx);
                      setQuizAnswers({});
                      setQuizResult(null);
                    }}
                    className={`w-full px-4 py-3 text-left flex items-center justify-between gap-2 cursor-pointer ${selected ? 'bg-amber-50 border-l-4 border-amber-500' : 'hover:bg-slate-50'}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {done ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <PlayCircle className={`w-4 h-4 shrink-0 ${selected ? 'text-amber-600' : 'text-slate-400'}`} />}
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{m.title}</p>
                        <p className="text-[10px] text-slate-500">
                          {m.videoSource === 'slides' ? 'PDF Slides' : m.videoUrl ? (m.videoSource === 'youtube' ? 'YouTube Video' : 'Video (Anti-Skip)') : 'Lesson'}
                          {m.quiz?.length > 0 ? ` • ${m.quiz.length}Q Test` : ''}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>
                );
              })}

              {finalQuiz.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveStep('final_quiz');
                    setQuizAnswers({});
                    setQuizResult(null);
                  }}
                  className={`w-full px-4 py-3 text-left flex items-center justify-between gap-2 cursor-pointer ${isFinal ? 'bg-blue-50 border-l-4 border-blue-600' : 'hover:bg-slate-50'}`}
                >
                  <div className="flex items-center gap-2.5">
                    <HelpCircle className={`w-4 h-4 shrink-0 ${prog.passed ? 'text-emerald-600' : 'text-blue-600'}`} />
                    <div>
                      <p className="text-xs font-bold text-slate-900">Final Certification Exam</p>
                      <p className="text-[10px] text-slate-500">
                        {finalQuiz.length} Questions • Attempts: {prog.attemptsUsed}/{activeCourse.max_attempts || 3}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>
              )}
            </div>
          </div>

          {/* Inline Content Area */}
          <div className="lg:col-span-8 space-y-5">
            {isScorm && activeCourse.scorm_url && (
              <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">SCORM Interactive Module</h2>
                  <button
                    type="button"
                    onClick={() => saveProgressToServer({ completedModules: ['scorm'], moduleScores: {}, finalScore: 100, passed: true })}
                    className="px-3 py-1.5 bg-emerald-600 text-white font-bold rounded text-xs cursor-pointer"
                  >
                    Mark SCORM Complete
                  </button>
                </div>
                <iframe src={activeCourse.scorm_url} title="SCORM Course" className="w-full h-[65vh] border-0" />
              </div>
            )}

            {currentMod && (
              <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900">{currentMod.title}</h2>
                  {isUploadedVideo && activeCourse.anti_skip !== 0 && (
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${watchPercent >= 90 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                      Watched: {watchPercent}% {watchPercent < 90 ? '(Anti-Skip Active)' : '✓ Unlocked'}
                    </span>
                  )}
                </div>

                {/* YouTube or Anti-Skip Uploaded Video */}
                {currentMod.videoUrl && currentMod.videoSource !== 'slides' && (
                  <div className="bg-black w-full aspect-video">
                    {currentMod.videoSource === 'youtube' ? (
                      <iframe
                        src={toYouTubeEmbedUrl(currentMod.videoUrl)}
                        title={currentMod.title}
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <video
                        ref={videoRef}
                        key={currentMod.videoUrl}
                        src={currentMod.videoUrl}
                        controls
                        playsInline
                        onTimeUpdate={(e) => {
                          const v = e.currentTarget;
                          if (!v.duration) return;
                          if (v.currentTime <= maxWatchedRef.current + 2) {
                            maxWatchedRef.current = Math.max(maxWatchedRef.current, v.currentTime);
                            setWatchPercent(Math.min(100, Math.round((maxWatchedRef.current / v.duration) * 100)));
                          }
                        }}
                        onSeeking={(e) => {
                          if (activeCourse.anti_skip === 0) return;
                          const v = e.currentTarget;
                          if (v.currentTime > maxWatchedRef.current + 1.5) {
                            v.currentTime = maxWatchedRef.current;
                          }
                        }}
                        onEnded={() => setWatchPercent(100)}
                        className="w-full h-full"
                      />
                    )}
                  </div>
                )}

                {/* Inline PDF Slide Deck */}
                {currentMod.videoSource === 'slides' && currentMod.slidesUrl && (
                  <iframe src={currentMod.slidesUrl} title="PDF Slide Deck" className="w-full h-[60vh] border-0" />
                )}

                {currentMod.content && (
                  <div className="p-6 border-t border-slate-100 space-y-3 text-sm text-slate-700 leading-relaxed">
                    {String(currentMod.content)
                      .split(/\n{2,}/)
                      .map((block, bIdx) => {
                        const trimmed = block.trim();
                        if (!trimmed) return null;

                        // Highlighted regulatory / critical safety callout
                        const calloutMatch = trimmed.match(/^(CRITICAL|REGULATORY|FIELD RULE|FIELD PROCEDURE):\s*(.*)$/s);
                        if (calloutMatch) {
                          const [, label, body] = calloutMatch;
                          const isCritical = label === 'CRITICAL';
                          return (
                            <div
                              key={bIdx}
                              className={`p-3.5 rounded-lg border-l-4 text-xs sm:text-sm ${
                                isCritical
                                  ? 'bg-red-50 border-red-600 text-red-950'
                                  : 'bg-amber-50 border-amber-500 text-amber-950'
                              }`}
                            >
                              <span className="font-bold uppercase tracking-wide mr-1.5">{label}:</span>
                              <span>{body}</span>
                            </div>
                          );
                        }

                        const lines = trimmed.split('\n');
                        const hasHeading = lines[0].startsWith('## ');
                        const headingText = hasHeading ? lines[0].replace(/^##\s+/, '') : null;
                        const restLines = hasHeading ? lines.slice(1) : lines;

                        return (
                          <div key={bIdx} className="space-y-1.5">
                            {headingText && (
                              <h3 className="text-sm font-bold text-slate-900 pt-1 border-b border-slate-100 pb-1">
                                {headingText}
                              </h3>
                            )}
                            {restLines.map((line, lIdx) => {
                              const l = line.trim();
                              if (!l) return null;
                              if (l.startsWith('• ') || l.startsWith('- ')) {
                                return (
                                  <div key={lIdx} className="flex items-start gap-2 pl-2">
                                    <span className="text-amber-600 font-bold mt-0.5">•</span>
                                    <span>{l.replace(/^[•-]\s+/, '')}</span>
                                  </div>
                                );
                              }
                              const numMatch = l.match(/^(\d+\.)\s+(.*)$/);
                              if (numMatch) {
                                return (
                                  <div key={lIdx} className="flex items-start gap-2 pl-2">
                                    <span className="text-slate-900 font-bold shrink-0">{numMatch[1]}</span>
                                    <span>{numMatch[2]}</span>
                                  </div>
                                );
                              }
                              return <p key={lIdx}>{l}</p>;
                            })}
                          </div>
                        );
                      })}
                  </div>
                )}

                {displayedQuestions.length === 0 && (
                  <div className="px-5 py-4 bg-slate-50 border-t border-slate-100 flex justify-end">
                    <button
                      type="button"
                      disabled={savingProgress || antiSkipBlocked}
                      onClick={() => handleMarkModuleComplete(currentMod.id)}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white font-bold rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {antiSkipBlocked
                          ? 'Watch ≥ 90% of Video to Continue'
                          : activeStep + 1 < modules.length
                            ? 'Mark Complete & Next Module'
                            : finalQuiz.length > 0
                              ? 'Mark Complete & Take Final Exam'
                              : 'Complete Training Course'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Inline Randomized Quiz with Max Attempts & Digital Attestation */}
            {displayedQuestions.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {isFinal ? `Final Certification Exam — ${activeCourse.title}` : `Module Test: ${currentMod?.title}`}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Pass: {activeCourse.passing_score || 80}% • Randomized Questions • Attempts: {prog.attemptsUsed}/{activeCourse.max_attempts || 3}
                    </p>
                  </div>
                  {isFinal && activeCourse.require_attestation !== 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAttestModal(true)}
                      className={`px-3 py-1.5 rounded text-xs font-bold border cursor-pointer ${
                        attestationSig
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-amber-50 border-amber-300 text-amber-900'
                      }`}
                    >
                      {attestationSig ? '✓ Attestation Signed' : 'Sign Worker Attestation'}
                    </button>
                  )}
                </div>

                {prog.lockedOut && !prog.passed ? (
                  <div className="p-4 bg-rose-50 border border-rose-300 rounded-lg text-xs font-bold text-rose-800 flex items-center gap-2">
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>Maximum quiz attempts reached. Please ask a supervisor or admin to unlock your exam under Practical Sign-Offs &amp; Unlocks.</span>
                  </div>
                ) : antiSkipBlocked ? (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-xs font-semibold text-amber-900">
                    Please watch at least 90% of the module video above to unlock this test ({watchPercent}% watched).
                  </div>
                ) : (
                  <>
                    {quizResult && (
                      <div className={`p-3.5 rounded-lg border text-xs font-bold flex items-center justify-between ${quizResult.passed ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-rose-50 border-rose-300 text-rose-800'}`}>
                        <span>
                          {quizResult.passed
                            ? `Passed! You scored ${quizResult.score}% (${quizResult.correct}/${quizResult.total}).`
                            : `Scored ${quizResult.score}% (${quizResult.correct}/${quizResult.total}). Minimum ${quizResult.passingReq}% required.`}
                        </span>
                        {quizResult.passed && !isFinal && activeStep + 1 < modules.length && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveStep(activeStep + 1);
                              setQuizAnswers({});
                              setQuizResult(null);
                            }}
                            className="px-3 py-1 bg-emerald-600 text-white rounded text-xs cursor-pointer"
                          >
                            Next Module →
                          </button>
                        )}
                      </div>
                    )}

                    <div className="space-y-4">
                      {displayedQuestions.map((q, idx) => {
                        const key = q.id || idx;
                        return (
                          <div key={key} className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                            <p className="text-xs font-bold text-slate-900">{idx + 1}. {q.question}</p>
                            <div className="space-y-1.5">
                              {q.shuffledOptions.map((opt) => {
                                const chosen = Number(quizAnswers[key]) === Number(opt.origIdx);
                                return (
                                  <label
                                    key={opt.origIdx}
                                    className={`flex items-center gap-2 px-3 py-2 rounded-md border text-xs cursor-pointer transition ${chosen ? 'bg-blue-50 border-blue-400 text-blue-900 font-semibold' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'}`}
                                  >
                                    <input
                                      type="radio"
                                      name={`ans_${key}`}
                                      checked={chosen}
                                      onChange={() => setQuizAnswers((prev) => ({ ...prev, [key]: opt.origIdx }))}
                                    />
                                    <span>{opt.text}</span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={savingProgress}
                        onClick={() => handleSubmitQuiz(isFinal, currentMod?.id)}
                        className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-xs cursor-pointer shadow-xs"
                      >
                        {savingProgress ? 'Grading...' : 'Submit Test Answers'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Digital Worker Attestation Signature Modal */}
        <SignatureModal
          isOpen={showAttestModal}
          onClose={() => setShowAttestModal(false)}
          onSave={({ signatureData }) => {
            setAttestationSig(signatureData);
            setShowAttestModal(false);
          }}
          title={`Attestation: I personally completed "${activeCourse.title}"`}
          signerName={user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : ''}
          allowSignerType={false}
        />
      </div>
    );
  }

  // ===================== MAIN LMS DASHBOARD (4 TABS) =====================
  return (
    <div className="flex-1 bg-white min-h-full flex flex-col">
      <div className="border-b border-slate-200 px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-amber-500" />
            <span>Safety Training &amp; LMS</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Turnkey safety courses, inline video/PDF/SCORM modules, anti-skip enforcement, practical sign-offs &amp; compliance matrix.
          </p>
        </div>

        {canViewAudits && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleSeedLibrary}
              disabled={seedingLib}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-md text-xs cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>{seedingLib ? 'Loading...' : 'Load Core Safety Library (8)'}</span>
            </button>
            <button
              onClick={openCreateCourse}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Course</span>
            </button>
          </div>
        )}
      </div>

      {/* LMS Tabs */}
      <div className="px-4 sm:px-6 border-b border-slate-200 flex space-x-6 text-xs font-semibold overflow-x-auto">
        <button onClick={() => setLmsTab('catalog')} className={`py-3 border-b-2 whitespace-nowrap cursor-pointer ${lmsTab === 'catalog' ? 'border-amber-500 text-slate-900' : 'border-transparent text-slate-500'}`}>
          Courses ({courses.length})
        </button>
        {canViewAudits && (
          <>
            <button onClick={() => setLmsTab('assignments')} className={`py-3 border-b-2 whitespace-nowrap cursor-pointer ${lmsTab === 'assignments' ? 'border-amber-500 text-slate-900' : 'border-transparent text-slate-500'}`}>
              Required Assignments ({assignments.length})
            </button>
            <button onClick={() => setLmsTab('matrix')} className={`py-3 border-b-2 whitespace-nowrap inline-flex items-center gap-1 cursor-pointer ${lmsTab === 'matrix' ? 'border-amber-500 text-slate-900' : 'border-transparent text-slate-500'}`}>
              <Table2 className="w-3.5 h-3.5" />
              <span>Compliance Matrix</span>
            </button>
            <button onClick={() => setLmsTab('practicals')} className={`py-3 border-b-2 whitespace-nowrap inline-flex items-center gap-1 cursor-pointer ${lmsTab === 'practicals' ? 'border-amber-500 text-slate-900' : 'border-transparent text-slate-500'}`}>
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Practical Sign-Offs ({(matrixData.pendingPracticals?.length || 0) + (matrixData.lockedOutList?.length || 0)})</span>
            </button>
          </>
        )}
      </div>

      {/* TAB 1: CATALOG */}
      {lmsTab === 'catalog' && (
        <div className="flex-1 p-4 sm:p-6 bg-slate-50/40">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
              <span>Loading LMS courses...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {courses.map((c) => {
                const modCount = (c.modules || []).length;
                const doneCount = (c.myProgress?.completedModules || []).length;
                const pct = modCount > 0 ? Math.min(100, Math.round((doneCount / modCount) * 100)) : 0;
                const fullyCertified = c.myProgress?.passed && (!c.require_practical || c.myProgress?.practicalPassed);

                return (
                  <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 text-[10px] font-bold">
                          {c.category}
                        </span>
                        <div className="flex items-center gap-1">
                          {c.isRequiredForMe && !fullyCertified && (
                            <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                              Required{c.assignedDueDate ? ` • Due ${c.assignedDueDate}` : ''}
                            </span>
                          )}
                          {fullyCertified ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              <CheckCircle2 className="w-3 h-3" /> Certified
                            </span>
                          ) : c.myProgress?.passed && c.require_practical === 1 ? (
                            <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">Needs Practical</span>
                          ) : null}
                        </div>
                      </div>

                      <h3 className="text-sm font-bold text-slate-900">{c.title}</h3>
                      {c.description && <p className="text-xs text-slate-500 line-clamp-2">{c.description}</p>}

                      <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold text-slate-600">
                        <span className="px-2 py-0.5 bg-slate-100 rounded">{modCount} Modules</span>
                        {c.require_practical === 1 && <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded">Blended + Practical</span>}
                        {c.scorm_url && <span className="px-2 py-0.5 bg-purple-50 text-purple-700 rounded">SCORM</span>}
                        {c.auto_assign_new_hires === 1 && <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded">New Hire Path</span>}
                      </div>

                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-amber-500 transition-all" style={{ width: `${fullyCertified ? 100 : pct}%` }} />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                      <button onClick={() => startCourse(c)} className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs inline-flex items-center gap-1 cursor-pointer">
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>{fullyCertified ? 'Review' : doneCount > 0 ? 'Continue' : 'Start Training'}</span>
                      </button>
                      {fullyCertified && (
                        <button
                          type="button"
                          disabled={generatingCertFor === `${c.id}_me`}
                          onClick={() => handleGenerateCertificate(c.id)}
                          className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded text-xs inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Award className="w-3.5 h-3.5" />
                          <span>Cert PDF</span>
                        </button>
                      )}
                      {canViewAudits && (
                        <>
                          <button onClick={() => openCompletions(c)} className="px-2 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded text-xs inline-flex items-center gap-1 cursor-pointer">
                            <Users className="w-3.5 h-3.5" />
                            <span>{c.completions_count || 0}</span>
                          </button>
                          <button onClick={() => openEditCourse(c)} className="p-1.5 text-slate-400 hover:text-blue-600 rounded cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                          <button onClick={() => handleDeleteCourse(c)} className="ml-auto p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: REQUIRED ASSIGNMENTS & DUE DATES */}
      {lmsTab === 'assignments' && canViewAudits && (
        <div className="flex-1 p-4 sm:p-6 bg-slate-50/40 max-w-4xl space-y-5">
          <form onSubmit={handleCreateAssignment} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-2xs">
            <h2 className="text-sm font-bold text-slate-900">Assign Mandatory Training with Due Date</h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select required value={assignForm.courseId} onChange={(e) => setAssignForm({ ...assignForm, courseId: e.target.value })} className="px-3 py-2 border border-slate-200 rounded text-xs bg-white">
                <option value="">Select Course...</option>
                {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
              <select value={assignForm.targetType} onChange={(e) => setAssignForm({ ...assignForm, targetType: e.target.value, targetId: '' })} className="px-3 py-2 border border-slate-200 rounded text-xs bg-white">
                <option value="all">All Workers / New Hires</option>
                <option value="division">Specific Division</option>
                <option value="user">Specific Worker</option>
              </select>
              {assignForm.targetType === 'division' && (
                <select required value={assignForm.targetId} onChange={(e) => setAssignForm({ ...assignForm, targetId: e.target.value })} className="px-3 py-2 border border-slate-200 rounded text-xs bg-white">
                  <option value="">Select Division...</option>
                  {divisions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              )}
              {assignForm.targetType === 'user' && (
                <select required value={assignForm.targetId} onChange={(e) => setAssignForm({ ...assignForm, targetId: e.target.value })} className="px-3 py-2 border border-slate-200 rounded text-xs bg-white">
                  <option value="">Select Worker...</option>
                  {workers.map((w) => <option key={w.id} value={w.id}>{w.first_name} {w.last_name}</option>)}
                </select>
              )}
              <input type="date" value={assignForm.dueDate} onChange={(e) => setAssignForm({ ...assignForm, dueDate: e.target.value })} className="px-3 py-2 border border-slate-200 rounded text-xs" />
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={savingAssign} className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs cursor-pointer">
                {savingAssign ? 'Assigning...' : 'Assign Required Training'}
              </button>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 shadow-2xs overflow-hidden">
            {assignments.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-400">No training assignments yet.</p>
            ) : (
              assignments.map((a) => (
                <div key={a.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-slate-900">{a.course_title}</p>
                    <p className="text-[11px] text-slate-500">
                      Target: <strong className="uppercase">{a.target_type}</strong>
                      {a.due_date ? ` • Due: ${String(a.due_date).slice(0, 10)}` : ' • No due date'}
                    </p>
                  </div>
                  <button onClick={() => handleDeleteAssignment(a.id)} className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: LMS COMPLIANCE MATRIX */}
      {lmsTab === 'matrix' && canViewAudits && (
        <div className="flex-1 p-4 sm:p-6 bg-slate-50/40 space-y-3 overflow-auto">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">Workers × Required Courses Compliance Matrix</h2>
            <button onClick={handleExportMatrixCsv} className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded text-xs inline-flex items-center gap-1.5 cursor-pointer">
              <Download className="w-3.5 h-3.5" />
              <span>Export Audit CSV</span>
            </button>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-2xs">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="px-4 py-3 font-bold text-slate-700 sticky left-0 bg-slate-50 min-w-[170px]">Worker</th>
                  {(matrixData.courses || []).map((c) => (
                    <th key={c.id} className="px-3 py-3 font-bold text-slate-700 text-center whitespace-nowrap max-w-[160px] truncate" title={c.title}>
                      {c.title.length > 22 ? c.title.slice(0, 22) + '…' : c.title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(matrixData.matrix || []).map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-semibold text-slate-900 sticky left-0 bg-white border-r border-slate-100">
                      {w.firstName} {w.lastName}
                    </td>
                    {(matrixData.courses || []).map((c) => {
                      const cell = w.cells?.[c.id] || { status: 'not_started' };
                      const st = MATRIX_STATUS_STYLE[cell.status] || MATRIX_STATUS_STYLE.not_started;
                      return (
                        <td key={c.id} className="px-2 py-2 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold ${st.cls}`}>
                            {st.label}{cell.score != null && cell.status === 'completed' ? ` ${cell.score}%` : ''}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: PRACTICAL SIGN-OFFS & QUIZ UNLOCKS */}
      {lmsTab === 'practicals' && canViewAudits && (
        <div className="flex-1 p-4 sm:p-6 bg-slate-50/40 max-w-4xl space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-700">
              Pending Field Practical Competency Sign-Offs ({matrixData.pendingPracticals?.length || 0})
            </div>
            <div className="divide-y divide-slate-100">
              {(matrixData.pendingPracticals || []).length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-400">No workers currently awaiting hands-on practical sign-off.</p>
              ) : (
                matrixData.pendingPracticals.map((p, idx) => (
                  <div key={idx} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{p.workerName} — {p.courseTitle}</p>
                      <p className="text-[11px] text-slate-500">Online Theory Passed ({p.theoryScore ?? 100}%) • Ready for field evaluation</p>
                    </div>
                    <button
                      onClick={() => {
                        setPracticalModal(p);
                        setPracticalChecks({});
                        setPracticalNotes('');
                      }}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded text-xs cursor-pointer"
                    >
                      Evaluate &amp; Sign Off
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-rose-700">
              Locked Out Exams — Max Attempts Exceeded ({matrixData.lockedOutList?.length || 0})
            </div>
            <div className="divide-y divide-slate-100">
              {(matrixData.lockedOutList || []).length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-400">No workers currently locked out of exams.</p>
              ) : (
                matrixData.lockedOutList.map((l, idx) => (
                  <div key={idx} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{l.workerName} — {l.courseTitle}</p>
                      <p className="text-[11px] text-rose-600">{l.attemptsUsed} failed attempts</p>
                    </div>
                    <button
                      onClick={() => handleResetAttempts(l.courseId, l.userId)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Unlock className="w-3.5 h-3.5" /> Unlock Retries
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Practical Evaluation Modal */}
      {practicalModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Hands-On Practical Sign-Off</h3>
              <button onClick={() => setPracticalModal(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSignOffPractical} className="p-5 space-y-3">
              <p className="text-xs font-bold text-slate-800">{practicalModal.workerName} — {practicalModal.courseTitle}</p>
              {(practicalModal.checklist || []).length > 0 && (
                <div className="space-y-2 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <p className="text-[10px] font-bold uppercase text-slate-500">Observed Field Competencies</p>
                  {practicalModal.checklist.map((item, idx) => (
                    <label key={idx} className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                      <input type="checkbox" required checked={Boolean(practicalChecks[idx])} onChange={(e) => setPracticalChecks((p) => ({ ...p, [idx]: e.target.checked }))} className="mt-0.5" />
                      <span>{item}</span>
                    </label>
                  ))}
                </div>
              )}
              <textarea rows={2} value={practicalNotes} onChange={(e) => setPracticalNotes(e.target.value)} placeholder="Supervisor field observation notes..." className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPracticalModal(null)} className="px-3 py-1.5 text-xs text-slate-600">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded text-xs cursor-pointer">
                  Sign Off &amp; Issue Certificate PDF
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Course Builder Modal (Videos, PDF Slides, SCORM, Anti-Skip, Practical) */}
      {showBuilder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[94vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingCourseId ? 'Edit LMS Training Course' : 'Create LMS Training Course'}
              </h3>
              <button onClick={() => setShowBuilder(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>

            <form onSubmit={handleSaveCourse} className="p-5 overflow-y-auto space-y-4 flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Course Title *</label>
                  <input type="text" required value={cForm.title} onChange={(e) => setCForm({ ...cForm, title: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Category</label>
                  <select value={cForm.category} onChange={(e) => setCForm({ ...cForm, category: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded text-xs bg-white">
                    {CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                  </select>
                </div>
              </div>

              <textarea rows={2} value={cForm.description} onChange={(e) => setCForm({ ...cForm, description: e.target.value })} placeholder="Course description..." className="w-full px-3 py-2 border border-slate-200 rounded text-xs" />

              {/* Enterprise LMS Controls */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Pass Score (%)</label>
                  <input type="number" min={0} max={100} value={cForm.passingScore} onChange={(e) => setCForm({ ...cForm, passingScore: Number(e.target.value) })} className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Max Quiz Retries</label>
                  <input type="number" min={1} max={10} value={cForm.maxAttempts} onChange={(e) => setCForm({ ...cForm, maxAttempts: Number(e.target.value) })} className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Cert Valid (Days)</label>
                  <input type="number" min={30} value={cForm.certValidityDays} onChange={(e) => setCForm({ ...cForm, certValidityDays: Number(e.target.value) })} className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-xs" />
                </div>
                <div className="flex flex-col justify-center gap-1">
                  <label className="inline-flex items-center gap-1.5 font-semibold text-[11px] cursor-pointer">
                    <input type="checkbox" checked={cForm.antiSkip} onChange={(e) => setCForm({ ...cForm, antiSkip: e.target.checked })} /> Anti-Skip Video
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-semibold text-[11px] cursor-pointer">
                    <input type="checkbox" checked={cForm.randomizeQuiz} onChange={(e) => setCForm({ ...cForm, randomizeQuiz: e.target.checked })} /> Shuffle Quiz
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-700">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={cForm.requireAttestation} onChange={(e) => setCForm({ ...cForm, requireAttestation: e.target.checked })} /> Require Worker Digital Signature Attestation
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={cForm.autoAssignNewHires} onChange={(e) => setCForm({ ...cForm, autoAssignNewHires: e.target.checked })} /> Auto-Assign to All New Hires
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={cForm.requirePractical} onChange={(e) => setCForm({ ...cForm, requirePractical: e.target.checked })} /> Require Hands-On Field Practical Sign-Off
                </label>
              </div>

              {cForm.requirePractical && (
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Field Practical Observation Checklist (one item per line)</label>
                  <textarea rows={3} value={cForm.practicalChecklistText} onChange={(e) => setCForm({ ...cForm, practicalChecklistText: e.target.value })} placeholder="Inspects equipment before use&#10;Demonstrates safe operation&#10;Explains emergency stop / rescue" className="w-full px-3 py-2 border border-blue-200 rounded text-xs" />
                </div>
              )}

              {/* Optional SCORM .zip Import */}
              <div className="p-3 bg-purple-50/60 border border-purple-200 rounded-lg flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-purple-900 flex items-center gap-1.5"><Package className="w-4 h-4" /> Third-Party SCORM Package Import (Optional)</p>
                  <p className="text-[11px] text-purple-700">{cForm.scormUrl ? `Imported: ${cForm.scormUrl}` : 'Upload a standard SCORM .zip or HTML5 course package to play inline.'}</p>
                </div>
                <label className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded text-xs cursor-pointer">
                  {uploadingKey === 'scorm' ? 'Importing...' : 'Upload SCORM .zip'}
                  <input type="file" accept=".zip,.html,.htm" className="hidden" onChange={(e) => handleUploadScorm(e.target.files?.[0])} />
                </label>
              </div>

              <DivisionMultiSelect divisions={divisions} value={cForm.divisionIds} onChange={(ids) => setCForm({ ...cForm, divisionIds: ids })} label="Assign to Divisions" />

              {/* Modules */}
              <div className="space-y-3 border-t border-slate-200 pt-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase text-slate-800">Modules ({cForm.modules.length})</h4>
                  <button type="button" onClick={() => setCForm((p) => ({ ...p, modules: [...p.modules, emptyModule(p.modules.length + 1)] }))} className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded text-xs font-bold cursor-pointer">
                    + Add Module
                  </button>
                </div>

                {cForm.modules.map((mod, mIdx) => (
                  <div key={mod.id || mIdx} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-amber-700">#{mIdx + 1}</span>
                      <input type="text" required value={mod.title} onChange={(e) => setCForm((p) => ({ ...p, modules: p.modules.map((x, i) => (i === mIdx ? { ...x, title: e.target.value } : x)) }))} className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded text-xs font-bold" />
                      {cForm.modules.length > 1 && (
                        <button type="button" onClick={() => setCForm((p) => ({ ...p, modules: p.modules.filter((_, i) => i !== mIdx) }))} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: 'youtube', label: 'YouTube', icon: Youtube },
                        { id: 'upload', label: 'Upload Video', icon: Upload },
                        { id: 'slides', label: 'PDF Slide Deck', icon: FileText },
                        { id: 'none', label: 'Text Only', icon: null }
                      ].map((src) => (
                        <button
                          key={src.id}
                          type="button"
                          onClick={() => setCForm((p) => ({ ...p, modules: p.modules.map((x, i) => (i === mIdx ? { ...x, videoSource: src.id } : x)) }))}
                          className={`px-2.5 py-1 rounded text-xs font-bold border cursor-pointer ${mod.videoSource === src.id ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-200 text-slate-600'}`}
                        >
                          {src.label}
                        </button>
                      ))}
                    </div>

                    {mod.videoSource === 'youtube' && (
                      <input type="url" value={mod.videoUrl || ''} onChange={(e) => setCForm((p) => ({ ...p, modules: p.modules.map((x, i) => (i === mIdx ? { ...x, videoUrl: e.target.value } : x)) }))} placeholder="https://www.youtube.com/watch?v=..." className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded text-xs" />
                    )}
                    {mod.videoSource === 'upload' && (
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 border border-blue-200 rounded text-xs font-bold cursor-pointer">
                        <Video className="w-3.5 h-3.5" />
                        <span>{uploadingKey === `video_${mIdx}` ? 'Uploading...' : mod.videoUrl ? 'Replace Video' : 'Choose Video (.mp4/.webm)'}</span>
                        <input type="file" accept="video/*" className="hidden" onChange={(e) => handleUploadModuleAsset(mIdx, e.target.files?.[0], 'video')} />
                      </label>
                    )}
                    {mod.videoSource === 'slides' && (
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-900 border border-amber-300 rounded text-xs font-bold cursor-pointer">
                        <FileText className="w-3.5 h-3.5" />
                        <span>{uploadingKey === `slides_${mIdx}` ? 'Uploading...' : mod.slidesUrl ? 'Replace PDF Slides' : 'Upload PDF Slide Deck'}</span>
                        <input type="file" accept=".pdf" className="hidden" onChange={(e) => handleUploadModuleAsset(mIdx, e.target.files?.[0], 'slides')} />
                      </label>
                    )}

                    <textarea rows={2} value={mod.content || ''} onChange={(e) => setCForm((p) => ({ ...p, modules: p.modules.map((x, i) => (i === mIdx ? { ...x, content: e.target.value } : x)) }))} placeholder="Written lesson notes..." className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded text-xs" />

                    <QuizEditor title={`Test for ${mod.title || `Module #${mIdx + 1}`}`} questions={mod.quiz || []} onChange={(nextQ) => setCForm((p) => ({ ...p, modules: p.modules.map((x, i) => (i === mIdx ? { ...x, quiz: nextQ } : x)) }))} />
                  </div>
                ))}
              </div>

              <div className="p-4 bg-blue-50/40 border border-blue-200 rounded-xl">
                <QuizEditor title="Final Course Exam (Optional)" questions={cForm.finalQuiz || []} onChange={(nextQ) => setCForm((p) => ({ ...p, finalQuiz: nextQ }))} />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowBuilder(false)} className="px-3 py-1.5 text-xs text-slate-600">Cancel</button>
                <button type="submit" disabled={savingCourse || uploadingKey !== null} className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs cursor-pointer">
                  {savingCourse ? 'Saving...' : 'Save Course'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Completions Modal */}
      {completionsCourse && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setCompletionsCourse(null)}>
          <div className="bg-white rounded-xl max-w-lg w-full overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Completions — {completionsCourse.title}</h3>
              <button onClick={() => setCompletionsCourse(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 divide-y divide-slate-100 max-h-[60vh] overflow-y-auto">
              {completionsList.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">No workers have completed this course yet.</p>
              ) : (
                completionsList.map((row) => (
                  <div key={row.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{row.worker_name}</p>
                      <p className="text-[11px] text-slate-400">{row.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${row.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                        {row.passed ? `PASSED (${row.final_score ?? 100}%)` : 'IN PROGRESS'}
                      </span>
                      {row.passed === 1 && (
                        <button onClick={() => handleGenerateCertificate(completionsCourse.id, row.user_id)} className="px-2.5 py-1 bg-slate-900 text-white font-bold rounded text-[11px] inline-flex items-center gap-1 cursor-pointer">
                          <Download className="w-3 h-3" /> Cert PDF
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

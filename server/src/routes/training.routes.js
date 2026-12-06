import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { execFile } from 'child_process';
import { fileURLToPath } from 'url';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { ensureCertificationsTable } from './certification.routes.js';
import { generateTrainingCertificatePdf } from '../utils/pdfGenerator.js';
import { logActivity } from '../utils/activityLogger.js';
import { CORE_SAFETY_COURSES } from '../data/defaultCourses.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

const trainingUploadDir = path.join(__dirname, '../../uploads/training');
const scormUploadDir = path.join(trainingUploadDir, 'scorm');
[trainingUploadDir, scormUploadDir].forEach((d) => {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
});

const fileStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, trainingUploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.bin';
    cb(null, `training-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
  }
});

const uploadVideo = multer({
  storage: fileStorage,
  limits: { fileSize: 250 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('video/') || /\.(mp4|webm|mov|m4v|ogg)$/i.test(file.originalname)) cb(null, true);
    else cb(new Error('Only video files (.mp4, .webm, .mov, .ogg) are allowed.'));
  }
});

const uploadSlides = multer({
  storage: fileStorage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf' || /\.pdf$/i.test(file.originalname)) cb(null, true);
    else cb(new Error('Only PDF slide decks (.pdf) are allowed.'));
  }
});

const uploadScorm = multer({
  storage: fileStorage,
  limits: { fileSize: 200 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/\.(zip|html|htm)$/i.test(file.originalname)) cb(null, true);
    else cb(new Error('Upload a SCORM .zip package or .html launch file.'));
  }
});

let trainingTablesPromise = null;
export async function ensureTrainingTables() {
  if (!trainingTablesPromise) {
    trainingTablesPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS training_courses (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          title VARCHAR(255) NOT NULL,
          description TEXT NULL,
          category VARCHAR(80) NOT NULL DEFAULT 'Safety Orientation',
          division_ids TEXT NULL,
          passing_score INT NOT NULL DEFAULT 80,
          modules_json LONGTEXT NOT NULL,
          final_quiz_json LONGTEXT NULL,
          issue_cert TINYINT(1) NOT NULL DEFAULT 1,
          cert_validity_days INT NOT NULL DEFAULT 365,
          anti_skip TINYINT(1) NOT NULL DEFAULT 1,
          randomize_quiz TINYINT(1) NOT NULL DEFAULT 1,
          max_attempts INT NOT NULL DEFAULT 3,
          require_attestation TINYINT(1) NOT NULL DEFAULT 1,
          require_practical TINYINT(1) NOT NULL DEFAULT 0,
          practical_checklist_json TEXT NULL,
          auto_assign_new_hires TINYINT(1) NOT NULL DEFAULT 0,
          scorm_url VARCHAR(500) NULL,
          created_by INT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_tc_company (company_id)
        )
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS training_progress (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          course_id INT NOT NULL,
          user_id INT NOT NULL,
          worker_name VARCHAR(255) NULL,
          completed_modules_json TEXT NULL,
          module_scores_json TEXT NULL,
          final_score INT NULL,
          passed TINYINT(1) NOT NULL DEFAULT 0,
          attempts_used INT NOT NULL DEFAULT 0,
          locked_out TINYINT(1) NOT NULL DEFAULT 0,
          attestation_signature LONGTEXT NULL,
          practical_passed TINYINT(1) NOT NULL DEFAULT 0,
          practical_signed_by VARCHAR(255) NULL,
          practical_signed_at DATETIME NULL,
          practical_notes TEXT NULL,
          completed_at DATETIME NULL,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          UNIQUE KEY uk_tp_course_user (course_id, user_id),
          INDEX idx_tp_company (company_id)
        )
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS training_assignments (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          course_id INT NOT NULL,
          target_type VARCHAR(24) NOT NULL DEFAULT 'all',
          target_id INT NULL,
          due_date DATE NULL,
          assigned_by INT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_ta_company_course (company_id, course_id)
        )
      `);

      // Auto-migrate enterprise LMS columns on existing tables
      const colMigrations = [
        { table: 'training_courses', col: 'anti_skip', def: 'TINYINT(1) NOT NULL DEFAULT 1' },
        { table: 'training_courses', col: 'randomize_quiz', def: 'TINYINT(1) NOT NULL DEFAULT 1' },
        { table: 'training_courses', col: 'max_attempts', def: 'INT NOT NULL DEFAULT 3' },
        { table: 'training_courses', col: 'require_attestation', def: 'TINYINT(1) NOT NULL DEFAULT 1' },
        { table: 'training_courses', col: 'require_practical', def: 'TINYINT(1) NOT NULL DEFAULT 0' },
        { table: 'training_courses', col: 'practical_checklist_json', def: 'TEXT NULL' },
        { table: 'training_courses', col: 'auto_assign_new_hires', def: 'TINYINT(1) NOT NULL DEFAULT 0' },
        { table: 'training_courses', col: 'scorm_url', def: 'VARCHAR(500) NULL' },
        { table: 'training_progress', col: 'attempts_used', def: 'INT NOT NULL DEFAULT 0' },
        { table: 'training_progress', col: 'locked_out', def: 'TINYINT(1) NOT NULL DEFAULT 0' },
        { table: 'training_progress', col: 'attestation_signature', def: 'LONGTEXT NULL' },
        { table: 'training_progress', col: 'practical_passed', def: 'TINYINT(1) NOT NULL DEFAULT 0' },
        { table: 'training_progress', col: 'practical_signed_by', def: 'VARCHAR(255) NULL' },
        { table: 'training_progress', col: 'practical_signed_at', def: 'DATETIME NULL' },
        { table: 'training_progress', col: 'practical_notes', def: 'TEXT NULL' }
      ];
      for (const { table, col, def } of colMigrations) {
        const [rows] = await pool.query(
          `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
          [table, col]
        );
        if (rows.length === 0) {
          await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${col}\` ${def}`);
        }
      }
    })().catch((err) => {
      trainingTablesPromise = null;
      console.error('Failed to ensure training tables:', err.message);
    });
  }
  return trainingTablesPromise;
}

function safeParseJson(val, fallback) {
  if (!val) return fallback;
  try {
    return typeof val === 'string' ? JSON.parse(val) : val;
  } catch {
    return fallback;
  }
}

export async function seedCoreSafetyLibrary(companyId = 1) {
  await ensureTrainingTables();
  let addedCount = 0;
  for (const c of CORE_SAFETY_COURSES) {
    const [existing] = await pool.query(
      'SELECT id, modules_json, final_quiz_json FROM training_courses WHERE company_id = ? AND title = ? LIMIT 1',
      [companyId, c.title]
    );
    if (existing.length > 0) {
      // Auto-upgrade legacy thin core courses in place when the library has richer multi-module content
      const curMods = safeParseJson(existing[0].modules_json, []);
      const curFinal = safeParseJson(existing[0].final_quiz_json, []);
      if (
        curMods.length < (c.modules || []).length ||
        curFinal.length < (c.finalQuiz || []).length
      ) {
        await pool.query(
          `UPDATE training_courses
           SET description = ?,
               modules_json = ?,
               final_quiz_json = ?,
               practical_checklist_json = COALESCE(?, practical_checklist_json)
           WHERE id = ?`,
          [
            c.description,
            JSON.stringify(c.modules || []),
            JSON.stringify(c.finalQuiz || []),
            c.practicalChecklist ? JSON.stringify(c.practicalChecklist) : null,
            existing[0].id
          ]
        );
        addedCount += 1;
      }
      continue;
    }

    await pool.query(
      `INSERT INTO training_courses
        (company_id, title, description, category, division_ids, passing_score, modules_json, final_quiz_json, issue_cert, cert_validity_days, anti_skip, randomize_quiz, max_attempts, require_attestation, require_practical, practical_checklist_json, auto_assign_new_hires)
       VALUES (?, ?, ?, ?, NULL, ?, ?, ?, 1, ?, 1, 1, 3, 1, ?, ?, ?)`,
      [
        companyId,
        c.title,
        c.description,
        c.category,
        c.passingScore || 80,
        JSON.stringify(c.modules || []),
        JSON.stringify(c.finalQuiz || []),
        c.certValidityDays || 1095,
        c.requirePractical ? 1 : 0,
        c.practicalChecklist ? JSON.stringify(c.practicalChecklist) : null,
        c.autoAssignNewHires ? 1 : 0
      ]
    );
    addedCount += 1;
  }
  return addedCount;
}

async function issueTrainingCertificateForUser({ companyId, course, userId, score = 100, issuedBy }) {
  await ensureCertificationsTable();
  const [userRows] = await pool.query(
    'SELECT first_name, last_name, email, profile_photo FROM users WHERE id = ?',
    [userId]
  );
  const [compRows] = await pool.query(
    'SELECT name, logo_data FROM companies WHERE id = ?',
    [companyId]
  );
  const u = userRows[0] || {};
  const c = compRows[0] || {};
  const workerName = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email || 'Worker';
  const today = new Date().toISOString().slice(0, 10);
  const expDate = new Date(Date.now() + (Number(course.cert_validity_days) || 365) * 86400000)
    .toISOString()
    .slice(0, 10);

  const certPdf = await generateTrainingCertificatePdf({
    workerName,
    workerPhoto: u.profile_photo || null,
    companyName: c.name || 'SafetyDocs Enterprise',
    companyLogo: c.logo_data || null,
    courseTitle: course.title,
    category: course.category || 'Safety Training',
    score: score ?? 100,
    issueDate: today,
    expiryDate: expDate
  });

  const [existingCert] = await pool.query(
    'SELECT id FROM worker_certifications WHERE company_id = ? AND user_id = ? AND cert_type = ?',
    [companyId, userId, course.title]
  );
  if (existingCert.length > 0) {
    await pool.query(
      `UPDATE worker_certifications
       SET cert_number = ?, issuer = 'SafetyDocs LMS Training', issue_date = ?, expiry_date = ?,
           scan_data = ?, notes = ?, approval_status = 'approved', approved_at = NOW()
       WHERE id = ?`,
      [certPdf.certNumber, today, expDate, certPdf.dataUrl, `Generated upon passing training (${score ?? 100}%)`, existingCert[0].id]
    );
  } else {
    await pool.query(
      `INSERT INTO worker_certifications
        (company_id, user_id, cert_type, cert_number, issuer, issue_date, expiry_date, scan_data, notes, approval_status, approved_at, created_by)
       VALUES (?, ?, ?, ?, 'SafetyDocs LMS Training', ?, ?, ?, ?, 'approved', NOW(), ?)`,
      [companyId, userId, course.title, certPdf.certNumber, today, expDate, certPdf.dataUrl, `Generated upon passing training (${score ?? 100}%)`, issuedBy || userId]
    );
  }
  return certPdf;
}

// POST /api/training/seed-library - Load all 8 Turnkey Core Safety Courses (Admin/Safety)
router.post('/seed-library', authenticateToken, async (req, res) => {
  try {
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can load the core safety library.' });
    }
    const added = await seedCoreSafetyLibrary(req.user.companyId || 1);
    res.json({ success: true, added });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/training/upload-video
router.post('/upload-video', authenticateToken, uploadVideo.single('video'), async (req, res) => {
  try {
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can upload training videos.' });
    }
    if (!req.file) return res.status(400).json({ error: 'No video file uploaded.' });
    res.status(201).json({ videoUrl: `/uploads/training/${req.file.filename}`, originalName: req.file.originalname });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/training/upload-slides - Upload PDF Slide Deck for a module
router.post('/upload-slides', authenticateToken, uploadSlides.single('slides'), async (req, res) => {
  try {
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can upload slide decks.' });
    }
    if (!req.file) return res.status(400).json({ error: 'No PDF slide deck uploaded.' });
    res.status(201).json({ slidesUrl: `/uploads/training/${req.file.filename}`, originalName: req.file.originalname });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/training/upload-scorm - Import a SCORM .zip package or .html launch file
router.post('/upload-scorm', authenticateToken, uploadScorm.single('scorm'), async (req, res) => {
  try {
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can import SCORM packages.' });
    }
    if (!req.file) return res.status(400).json({ error: 'No SCORM package uploaded.' });

    if (/\.html?$/i.test(req.file.originalname)) {
      return res.status(201).json({ scormUrl: `/uploads/training/${req.file.filename}` });
    }

    const folderName = `pkg-${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const extractDir = path.join(scormUploadDir, folderName);
    fs.mkdirSync(extractDir, { recursive: true });

    await new Promise((resolve, reject) => {
      if (process.platform === 'win32') {
        execFile(
          'powershell.exe',
          ['-NoProfile', '-Command', `Expand-Archive -LiteralPath '${req.file.path.replace(/'/g, "''")}' -DestinationPath '${extractDir.replace(/'/g, "''")}' -Force`],
          (err) => (err ? reject(err) : resolve())
        );
      } else {
        execFile('unzip', ['-o', req.file.path, '-d', extractDir], (err) => (err ? reject(err) : resolve()));
      }
    });

    // Find entry HTML file (index.html, story.html, index_lms.html, launch.html)
    const findHtml = (dir, depth = 0) => {
      if (depth > 3) return null;
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      const preferred = ['index_lms.html', 'index.html', 'story.html', 'launch.html'];
      for (const p of preferred) {
        if (entries.some((e) => !e.isDirectory() && e.name.toLowerCase() === p)) {
          return path.join(dir, entries.find((e) => !e.isDirectory() && e.name.toLowerCase() === p).name);
        }
      }
      const anyHtml = entries.find((e) => !e.isDirectory() && /\.html?$/i.test(e.name));
      if (anyHtml) return path.join(dir, anyHtml.name);
      for (const e of entries.filter((x) => x.isDirectory())) {
        const hit = findHtml(path.join(dir, e.name), depth + 1);
        if (hit) return hit;
      }
      return null;
    };

    const entryAbs = findHtml(extractDir);
    if (!entryAbs) {
      return res.status(400).json({ error: 'SCORM .zip extracted, but no launch .html file was found inside.' });
    }
    const relPath = path.relative(path.join(__dirname, '../../uploads'), entryAbs).replace(/\\/g, '/');
    res.status(201).json({ scormUrl: `/uploads/${relPath}` });
  } catch (err) {
    res.status(500).json({ error: 'SCORM import failed: ' + err.message });
  }
});

// GET /api/training/assignments - List all required training assignments
router.get('/assignments', authenticateToken, async (req, res) => {
  try {
    await ensureTrainingTables();
    const companyId = req.user.companyId || 1;
    const [rows] = await pool.query(
      `SELECT ta.*, tc.title AS course_title, tc.category
       FROM training_assignments ta
       JOIN training_courses tc ON ta.course_id = tc.id
       WHERE ta.company_id = ?
       ORDER BY ta.due_date IS NULL ASC, ta.due_date ASC`,
      [companyId]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/training/assignments - Assign a required course to Worker, Group, Division, or All
router.post('/assignments', authenticateToken, async (req, res) => {
  try {
    await ensureTrainingTables();
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can assign required training.' });
    }
    const companyId = req.user.companyId || 1;
    const { courseId, targetType = 'all', targetId = null, dueDate = null } = req.body;
    if (!courseId) return res.status(400).json({ error: 'Course is required.' });

    const [result] = await pool.query(
      `INSERT INTO training_assignments (company_id, course_id, target_type, target_id, due_date, assigned_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [companyId, Number(courseId), targetType, targetId ? Number(targetId) : null, dueDate || null, req.user.id]
    );

    await logActivity(req, {
      action: 'TRAINING_ASSIGNED',
      entityType: 'training_assignment',
      entityId: result.insertId,
      details: { courseId: Number(courseId), targetType, targetId, dueDate }
    });

    res.status(201).json({ id: result.insertId, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/training/assignments/:id
router.delete('/assignments/:id', authenticateToken, async (req, res) => {
  try {
    await ensureTrainingTables();
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can remove assignments.' });
    }
    const companyId = req.user.companyId || 1;
    await pool.query('DELETE FROM training_assignments WHERE id = ? AND company_id = ?', [req.params.id, companyId]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/training/matrix - Workers × Required Courses Compliance Matrix + Pending Practicals & Lockouts
router.get('/matrix', authenticateToken, async (req, res) => {
  try {
    await ensureTrainingTables();
    const companyId = req.user.companyId || 1;
    const [courses] = await pool.query('SELECT id, title, category, require_practical, practical_checklist_json, auto_assign_new_hires FROM training_courses WHERE company_id = ? ORDER BY title ASC', [companyId]);
    const [workers] = await pool.query(
      `SELECT u.id, u.first_name, u.last_name, u.email, u.role, GROUP_CONCAT(ud.division_id) AS div_ids
       FROM users u LEFT JOIN user_divisions ud ON u.id = ud.user_id
       WHERE u.company_id = ? AND u.status = 'active'
       GROUP BY u.id ORDER BY u.first_name ASC`,
      [companyId]
    );
    const [progressRows] = await pool.query('SELECT * FROM training_progress WHERE company_id = ?', [companyId]);
    const [assignments] = await pool.query('SELECT * FROM training_assignments WHERE company_id = ?', [companyId]);

    const progMap = new Map();
    for (const p of progressRows) progMap.set(`${p.course_id}:${p.user_id}`, p);

    const today = new Date().toISOString().slice(0, 10);
    const pendingPracticals = [];
    const lockedOutList = [];

    const matrix = workers.map((w) => {
      const wDivs = w.div_ids ? w.div_ids.split(',').map(Number) : [];
      const cells = {};

      for (const c of courses) {
        const p = progMap.get(`${c.id}:${w.id}`);
        const matchingAssign = assignments.find(
          (a) =>
            Number(a.course_id) === Number(c.id) &&
            (a.target_type === 'all' ||
              (a.target_type === 'user' && Number(a.target_id) === Number(w.id)) ||
              (a.target_type === 'division' && wDivs.includes(Number(a.target_id))))
        );
        const isAssigned = Boolean(matchingAssign) || c.auto_assign_new_hires === 1;
        const dueDate = matchingAssign?.due_date ? String(matchingAssign.due_date).slice(0, 10) : null;
        const isOverdue = isAssigned && dueDate && dueDate < today && (!p || !p.passed || (c.require_practical && !p.practical_passed));

        let status = 'not_started';
        if (p?.locked_out) {
          status = 'locked_out';
          lockedOutList.push({
            courseId: c.id,
            courseTitle: c.title,
            userId: w.id,
            workerName: `${w.first_name} ${w.last_name}`,
            attemptsUsed: p.attempts_used
          });
        } else if (p?.passed && (!c.require_practical || p.practical_passed)) {
          status = 'completed';
        } else if (p?.passed && c.require_practical && !p.practical_passed) {
          status = 'pending_practical';
          pendingPracticals.push({
            courseId: c.id,
            courseTitle: c.title,
            checklist: safeParseJson(c.practical_checklist_json, []),
            userId: w.id,
            workerName: `${w.first_name} ${w.last_name}`,
            theoryScore: p.final_score
          });
        } else if (isOverdue) {
          status = 'overdue';
        } else if (p) {
          status = 'in_progress';
        }

        cells[c.id] = {
          status,
          score: p?.final_score ?? null,
          dueDate,
          isAssigned,
          completedAt: p?.completed_at || null
        };
      }

      return {
        id: w.id,
        firstName: w.first_name,
        lastName: w.last_name,
        email: w.email,
        divisionIds: wDivs,
        cells
      };
    });

    res.json({ courses, matrix, pendingPracticals, lockedOutList });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/training - List all courses with user progress & due dates
router.get('/', authenticateToken, async (req, res) => {
  try {
    await ensureTrainingTables();
    const companyId = req.user.companyId || 1;
    const { divisionId } = req.query;

    const [courses] = await pool.query(
      `SELECT tc.*,
              (SELECT COUNT(*) FROM training_progress tp WHERE tp.course_id = tc.id AND tp.passed = 1 AND (tc.require_practical = 0 OR tp.practical_passed = 1)) AS completions_count
       FROM training_courses tc
       WHERE tc.company_id = ?
       ORDER BY tc.created_at DESC`,
      [companyId]
    );

    const [myProgressRows] = await pool.query(
      'SELECT * FROM training_progress WHERE company_id = ? AND user_id = ?',
      [companyId, req.user.id]
    );
    const [assignments] = await pool.query(
      'SELECT * FROM training_assignments WHERE company_id = ?',
      [companyId]
    );
    const [myDivs] = await pool.query('SELECT division_id FROM user_divisions WHERE user_id = ?', [req.user.id]);
    const myDivIds = myDivs.map((d) => Number(d.division_id));

    const progMap = new Map();
    for (const p of myProgressRows) {
      progMap.set(Number(p.course_id), {
        completedModules: safeParseJson(p.completed_modules_json, []),
        moduleScores: safeParseJson(p.module_scores_json, {}),
        finalScore: p.final_score,
        passed: Boolean(p.passed),
        attemptsUsed: Number(p.attempts_used) || 0,
        lockedOut: Boolean(p.locked_out),
        practicalPassed: Boolean(p.practical_passed),
        practicalSignedBy: p.practical_signed_by || null,
        completedAt: p.completed_at
      });
    }

    const enriched = courses
      .map((c) => {
        const divIds = safeParseJson(c.division_ids, []);
        const assign = assignments.find(
          (a) =>
            Number(a.course_id) === Number(c.id) &&
            (a.target_type === 'all' ||
              (a.target_type === 'user' && Number(a.target_id) === Number(req.user.id)) ||
              (a.target_type === 'division' && myDivIds.includes(Number(a.target_id))))
        );
        return {
          ...c,
          division_ids: Array.isArray(divIds) ? divIds.map(Number) : [],
          modules: safeParseJson(c.modules_json, []),
          finalQuiz: safeParseJson(c.final_quiz_json, []),
          practicalChecklist: safeParseJson(c.practical_checklist_json, []),
          assignedDueDate: assign?.due_date ? String(assign.due_date).slice(0, 10) : null,
          isRequiredForMe: Boolean(assign) || c.auto_assign_new_hires === 1,
          myProgress: progMap.get(Number(c.id)) || {
            completedModules: [],
            moduleScores: {},
            finalScore: null,
            passed: false,
            attemptsUsed: 0,
            lockedOut: false,
            practicalPassed: false,
            completedAt: null
          }
        };
      })
      .filter((c) => {
        if (!divisionId) return true;
        if (!c.division_ids || c.division_ids.length === 0) return true;
        return c.division_ids.includes(Number(divisionId));
      });

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/training - Create a training course
router.post('/', authenticateToken, async (req, res) => {
  try {
    await ensureTrainingTables();
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can create training courses.' });
    }
    const companyId = req.user.companyId || 1;
    const {
      title,
      description = '',
      category = 'Safety Orientation',
      divisionIds = [],
      passingScore = 80,
      modules = [],
      finalQuiz = [],
      issueCert = true,
      certValidityDays = 365,
      antiSkip = true,
      randomizeQuiz = true,
      maxAttempts = 3,
      requireAttestation = true,
      requirePractical = false,
      practicalChecklist = [],
      autoAssignNewHires = false,
      scormUrl = null
    } = req.body;

    if (!title || !title.trim()) return res.status(400).json({ error: 'Course title is required.' });

    const [result] = await pool.query(
      `INSERT INTO training_courses
        (company_id, title, description, category, division_ids, passing_score, modules_json, final_quiz_json, issue_cert, cert_validity_days, anti_skip, randomize_quiz, max_attempts, require_attestation, require_practical, practical_checklist_json, auto_assign_new_hires, scorm_url, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        companyId,
        title.trim(),
        description || null,
        category,
        Array.isArray(divisionIds) && divisionIds.length > 0 ? JSON.stringify(divisionIds.map(Number)) : null,
        Math.min(100, Math.max(0, Number(passingScore) || 80)),
        JSON.stringify(Array.isArray(modules) ? modules : []),
        JSON.stringify(Array.isArray(finalQuiz) ? finalQuiz : []),
        issueCert ? 1 : 0,
        Number(certValidityDays) || 365,
        antiSkip ? 1 : 0,
        randomizeQuiz ? 1 : 0,
        Number(maxAttempts) || 3,
        requireAttestation ? 1 : 0,
        requirePractical ? 1 : 0,
        Array.isArray(practicalChecklist) && practicalChecklist.length > 0 ? JSON.stringify(practicalChecklist) : null,
        autoAssignNewHires ? 1 : 0,
        scormUrl || null,
        req.user.id
      ]
    );

    await logActivity(req, {
      action: 'TRAINING_COURSE_CREATED',
      entityType: 'training_course',
      entityId: result.insertId,
      details: { title: title.trim() }
    });

    res.status(201).json({ id: result.insertId, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/training/:id - Update a training course
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    await ensureTrainingTables();
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can edit training courses.' });
    }
    const companyId = req.user.companyId || 1;
    const {
      title,
      description = '',
      category = 'Safety Orientation',
      divisionIds = [],
      passingScore = 80,
      modules = [],
      finalQuiz = [],
      issueCert = true,
      certValidityDays = 365,
      antiSkip = true,
      randomizeQuiz = true,
      maxAttempts = 3,
      requireAttestation = true,
      requirePractical = false,
      practicalChecklist = [],
      autoAssignNewHires = false,
      scormUrl = null
    } = req.body;

    if (!title || !title.trim()) return res.status(400).json({ error: 'Course title is required.' });

    await pool.query(
      `UPDATE training_courses
       SET title = ?, description = ?, category = ?, division_ids = ?, passing_score = ?,
           modules_json = ?, final_quiz_json = ?, issue_cert = ?, cert_validity_days = ?,
           anti_skip = ?, randomize_quiz = ?, max_attempts = ?, require_attestation = ?,
           require_practical = ?, practical_checklist_json = ?, auto_assign_new_hires = ?, scorm_url = ?
       WHERE id = ? AND company_id = ?`,
      [
        title.trim(),
        description || null,
        category,
        Array.isArray(divisionIds) && divisionIds.length > 0 ? JSON.stringify(divisionIds.map(Number)) : null,
        Math.min(100, Math.max(0, Number(passingScore) || 80)),
        JSON.stringify(Array.isArray(modules) ? modules : []),
        JSON.stringify(Array.isArray(finalQuiz) ? finalQuiz : []),
        issueCert ? 1 : 0,
        Number(certValidityDays) || 365,
        antiSkip ? 1 : 0,
        randomizeQuiz ? 1 : 0,
        Number(maxAttempts) || 3,
        requireAttestation ? 1 : 0,
        requirePractical ? 1 : 0,
        Array.isArray(practicalChecklist) && practicalChecklist.length > 0 ? JSON.stringify(practicalChecklist) : null,
        autoAssignNewHires ? 1 : 0,
        scormUrl || null,
        req.params.id,
        companyId
      ]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/training/:id/certificate - Generate / download official PDF Safety Certificate
router.post('/:id/certificate', authenticateToken, async (req, res) => {
  try {
    await ensureTrainingTables();
    const companyId = req.user.companyId || 1;
    const courseId = Number(req.params.id);
    const isSafetyOrAdmin = req.user?.role === 'admin' || req.user?.role === 'safety';
    const targetUserId = isSafetyOrAdmin && req.body?.userId ? Number(req.body.userId) : Number(req.user.id);

    const [courses] = await pool.query('SELECT * FROM training_courses WHERE id = ? AND company_id = ?', [courseId, companyId]);
    if (courses.length === 0) return res.status(404).json({ error: 'Training course not found.' });
    const course = courses[0];

    const [progRows] = await pool.query(
      'SELECT * FROM training_progress WHERE course_id = ? AND user_id = ? AND company_id = ?',
      [courseId, targetUserId, companyId]
    );
    const prog = progRows[0];
    if (!isSafetyOrAdmin && (!prog?.passed || (course.require_practical === 1 && !prog?.practical_passed))) {
      return res.status(403).json({
        error: course.require_practical === 1
          ? 'Both online theory AND supervisor hands-on practical sign-off are required before certificate issuance.'
          : 'Complete and pass this training course first to generate your certificate.'
      });
    }

    const certPdf = await issueTrainingCertificateForUser({
      companyId,
      course,
      userId: targetUserId,
      score: prog?.final_score ?? 100,
      issuedBy: req.user.id
    });
    res.json({ success: true, pdfPath: certPdf.pdfPath, dataUrl: certPdf.dataUrl, certNumber: certPdf.certNumber });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/training/:id/progress - Save progress, track quiz attempts/lockout & attestation
router.post('/:id/progress', authenticateToken, async (req, res) => {
  try {
    await ensureTrainingTables();
    const companyId = req.user.companyId || 1;
    const courseId = Number(req.params.id);
    const {
      completedModules = [],
      moduleScores = {},
      finalScore = null,
      passed = false,
      incrementAttempt = false,
      attestationSignature = null
    } = req.body;

    const [courseRows] = await pool.query('SELECT * FROM training_courses WHERE id = ? AND company_id = ?', [courseId, companyId]);
    if (courseRows.length === 0) return res.status(404).json({ error: 'Training course not found.' });
    const course = courseRows[0];

    const [existingRows] = await pool.query(
      'SELECT * FROM training_progress WHERE course_id = ? AND user_id = ? AND company_id = ?',
      [courseId, req.user.id, companyId]
    );
    const prev = existingRows[0];
    if (prev?.locked_out && !prev?.passed) {
      return res.status(423).json({ error: 'Max quiz attempts reached. Ask a supervisor or admin to unlock your exam.' });
    }

    const nextAttempts = (Number(prev?.attempts_used) || 0) + (incrementAttempt ? 1 : 0);
    const maxAttempts = Number(course.max_attempts) || 3;
    const isPassed = Boolean(passed) || Boolean(prev?.passed);
    const shouldLock = !isPassed && incrementAttempt && maxAttempts > 0 && nextAttempts >= maxAttempts;

    const workerName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() || req.user.email;

    await pool.query(
      `INSERT INTO training_progress
        (company_id, course_id, user_id, worker_name, completed_modules_json, module_scores_json, final_score, passed, attempts_used, locked_out, attestation_signature, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
        worker_name = VALUES(worker_name),
        completed_modules_json = VALUES(completed_modules_json),
        module_scores_json = VALUES(module_scores_json),
        final_score = COALESCE(VALUES(final_score), final_score),
        passed = GREATEST(passed, VALUES(passed)),
        attempts_used = VALUES(attempts_used),
        locked_out = VALUES(locked_out),
        attestation_signature = COALESCE(VALUES(attestation_signature), attestation_signature),
        completed_at = IF(VALUES(passed) = 1 AND completed_at IS NULL, NOW(), completed_at)`,
      [
        companyId,
        courseId,
        req.user.id,
        workerName,
        JSON.stringify(completedModules),
        JSON.stringify(moduleScores),
        finalScore,
        isPassed ? 1 : 0,
        nextAttempts,
        shouldLock ? 1 : 0,
        attestationSignature || null,
        isPassed ? new Date() : null
      ]
    );

    let generatedCert = null;
    if (isPassed && course.require_practical !== 1) {
      try {
        generatedCert = await issueTrainingCertificateForUser({
          companyId,
          course,
          userId: req.user.id,
          score: finalScore ?? 100,
          issuedBy: req.user.id
        });
      } catch (certErr) {
        console.error('Certificate generation warning:', certErr.message);
      }
    }

    if (isPassed) {
      await logActivity(req, {
        action: 'TRAINING_COMPLETED',
        entityType: 'training_course',
        entityId: courseId,
        details: { courseTitle: course.title, finalScore, pendingPractical: course.require_practical === 1 }
      });
    }

    res.json({
      success: true,
      passed: isPassed,
      attemptsUsed: nextAttempts,
      lockedOut: shouldLock,
      pendingPractical: isPassed && course.require_practical === 1,
      certificatePdfPath: generatedCert?.pdfPath || null
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/training/:id/practical-signoff - Supervisor signs off hands-on practical competency & issues PDF Cert
router.post('/:id/practical-signoff', authenticateToken, async (req, res) => {
  try {
    await ensureTrainingTables();
    if (!['admin', 'safety', 'division_manager'].includes(req.user?.role)) {
      return res.status(403).json({ error: 'Only admins, safety officers, or supervisors can sign off practical competencies.' });
    }
    const companyId = req.user.companyId || 1;
    const courseId = Number(req.params.id);
    const { userId, notes = '' } = req.body;
    if (!userId) return res.status(400).json({ error: 'userId is required' });

    const [courses] = await pool.query('SELECT * FROM training_courses WHERE id = ? AND company_id = ?', [courseId, companyId]);
    if (courses.length === 0) return res.status(404).json({ error: 'Course not found' });
    const course = courses[0];

    const signerName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() || req.user.email;
    await pool.query(
      `UPDATE training_progress
       SET practical_passed = 1, practical_signed_by = ?, practical_signed_at = NOW(), practical_notes = ?
       WHERE course_id = ? AND user_id = ? AND company_id = ?`,
      [signerName, notes || null, courseId, Number(userId), companyId]
    );

    const [progRows] = await pool.query(
      'SELECT final_score FROM training_progress WHERE course_id = ? AND user_id = ? AND company_id = ?',
      [courseId, Number(userId), companyId]
    );

    const certPdf = await issueTrainingCertificateForUser({
      companyId,
      course,
      userId: Number(userId),
      score: progRows[0]?.final_score ?? 100,
      issuedBy: req.user.id
    });

    await logActivity(req, {
      action: 'PRACTICAL_COMPETENCY_SIGNED_OFF',
      entityType: 'training_course',
      entityId: courseId,
      details: { workerId: Number(userId), signedBy: signerName, certNumber: certPdf.certNumber }
    });

    res.json({ success: true, pdfPath: certPdf.pdfPath, certNumber: certPdf.certNumber });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/training/:id/reset-attempts - Supervisor unlocks a worker who exceeded max quiz attempts
router.post('/:id/reset-attempts', authenticateToken, async (req, res) => {
  try {
    await ensureTrainingTables();
    if (!['admin', 'safety', 'division_manager'].includes(req.user?.role)) {
      return res.status(403).json({ error: 'Only admins or supervisors can unlock quiz attempts.' });
    }
    const companyId = req.user.companyId || 1;
    const { userId } = req.body;
    await pool.query(
      'UPDATE training_progress SET attempts_used = 0, locked_out = 0 WHERE course_id = ? AND user_id = ? AND company_id = ?',
      [Number(req.params.id), Number(userId), companyId]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/training/:id/completions
router.get('/:id/completions', authenticateToken, async (req, res) => {
  try {
    await ensureTrainingTables();
    const companyId = req.user.companyId || 1;
    const [rows] = await pool.query(
      `SELECT tp.*, u.email
       FROM training_progress tp
       LEFT JOIN users u ON tp.user_id = u.id
       WHERE tp.company_id = ? AND tp.course_id = ?
       ORDER BY tp.passed DESC, tp.updated_at DESC`,
      [companyId, req.params.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/training/:id
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    await ensureTrainingTables();
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can delete training courses.' });
    }
    const companyId = req.user.companyId || 1;
    await pool.query('DELETE FROM training_assignments WHERE course_id = ? AND company_id = ?', [req.params.id, companyId]);
    await pool.query('DELETE FROM training_progress WHERE course_id = ? AND company_id = ?', [req.params.id, companyId]);
    await pool.query('DELETE FROM training_courses WHERE id = ? AND company_id = ?', [req.params.id, companyId]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;

import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

import authRoutes from './routes/auth.routes.js';
import divisionRoutes from './routes/division.routes.js';
import jobRoutes from './routes/job.routes.js';
import formRoutes from './routes/form.routes.js';
import documentRoutes from './routes/document.routes.js';
import auditRoutes from './routes/audit.routes.js';
import companyRoutes from './routes/company.routes.js';
import integrationRoutes from './routes/integration.routes.js';
import capaRoutes from './routes/capa.routes.js';
import certificationRoutes from './routes/certification.routes.js';
import equipmentRoutes from './routes/equipment.routes.js';
import scheduleRoutes from './routes/schedule.routes.js';
import enterpriseRoutes from './routes/enterprise.routes.js';
import incidentRoutes from './routes/incident.routes.js';
import permitRoutes from './routes/permit.routes.js';
import musterRoutes from './routes/muster.routes.js';
import sdsRoutes from './routes/sds.routes.js';
import vendorRoutes from './routes/vendor.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import trainingRoutes from './routes/training.routes.js';
import jhscRoutes from './routes/jhsc.routes.js';
import workerComplianceRoutes from './routes/workerCompliance.routes.js';
import journeyRoutes from './routes/journey.routes.js';
import { securityHeaders, authRateLimiter, apiRateLimiter } from './middleware/security.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

const app = express();
app.disable('x-powered-by');
const PORT = process.env.PORT || 5000;

// Ensure upload directories exist
const uploadRoot = path.join(__dirname, '../uploads');
const docUploadDir = path.join(uploadRoot, 'documents');
const signedUploadDir = path.join(uploadRoot, 'signed');

[uploadRoot, docUploadDir, signedUploadDir].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// Middlewares (SOC 2 Security Headers & Rate Limiting)
app.use(securityHeaders);
app.use(cors());
app.use(express.json({ limit: '25mb' })); // Support base64 signatures and form payload
app.use(express.urlencoded({ extended: true, limit: '25mb' }));
app.use('/api', apiRateLimiter);
app.use('/api/auth/login', authRateLimiter);
app.use('/api/auth/register', authRateLimiter);

// Static route for uploaded and generated files
app.use('/uploads', express.static(uploadRoot));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/divisions', divisionRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/forms', formRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/audits', auditRoutes);
app.use('/api/company', companyRoutes);
app.use('/api/integrations', integrationRoutes);
app.use('/api/capa', capaRoutes);
app.use('/api/certifications', certificationRoutes);
app.use('/api/equipment', equipmentRoutes);
app.use('/api/schedules', scheduleRoutes);
app.use('/api/enterprise', enterpriseRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/permits', permitRoutes);
app.use('/api/muster', musterRoutes);
app.use('/api/sds', sdsRoutes);
app.use('/api/vendors', vendorRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/training', trainingRoutes);
app.use('/api/jhsc', jhscRoutes);
app.use('/api/worker-compliance', workerComplianceRoutes);
app.use('/api/journey', journeyRoutes);

// Serve frontend build in production / standalone mode (supports both single-folder deploy/public and monorepo client/dist)
const candidateStaticDirs = [
  path.join(__dirname, '../public'),
  path.join(__dirname, '../../client/dist')
];
const clientDist = candidateStaticDirs.find((dir) => fs.existsSync(path.join(dir, 'index.html'))) || null;

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'SafetyDocs API',
    frontendLoaded: Boolean(clientDist),
    timestamp: new Date().toISOString()
  });
});

if (clientDist) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      return next();
    }
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('[SafetyDocs Server Error]', err.stack || err);
  res.status(err.status || 500).json({
    error: err.message || 'An unexpected server error occurred'
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`===============================================`);
  console.log(`🛡️  SafetyDocs Server running on port ${PORT}`);
  console.log(`📡 URL: http://localhost:${PORT}`);
  console.log(`===============================================`);
});

export default app;

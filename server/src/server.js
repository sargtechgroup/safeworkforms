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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

const app = express();
const PORT = process.env.PORT || 5000;

// Ensure upload directories exist
const uploadRoot = path.join(__dirname, '../uploads');
const docUploadDir = path.join(uploadRoot, 'documents');
const signedUploadDir = path.join(uploadRoot, 'signed');

[uploadRoot, docUploadDir, signedUploadDir].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// Middlewares
app.use(cors());
app.use(express.json({ limit: '25mb' })); // Support base64 signatures and form payload
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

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

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'SafetyDocs API',
    timestamp: new Date().toISOString()
  });
});

// Serve frontend client dist in production / standalone mode
const clientDist = path.join(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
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

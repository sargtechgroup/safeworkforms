import express from 'express';
import crypto from 'crypto';
import mysql from 'mysql2/promise';
import pool from '../db.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

/**
 * Helper: Normalize field names from Aimsio or any external ERP/database payload
 */
function extractJobFields(item) {
  // If wrapped in event data: { event: "...", data: { ... } }
  const data = item.data || item.payload || item;

  const jobNumber = data.jobNumber || data.job_number || data.JobNumber || data.number || data.code || data.afeNumber || data.id;
  const title = data.title || data.name || data.jobTitle || data.jobDescription || data.description || data.projectName || `Job ${jobNumber}`;
  const clientName = data.clientName || data.client_name || data.client || data.customer || data.customerName || null;
  const location = data.location || data.fieldLocation || data.site || data.siteName || data.address || null;
  const status = (data.status || data.state || 'active').toLowerCase() === 'completed' ? 'completed' : 'active';
  const externalId = String(data.id || data.externalId || data.aimsioId || jobNumber);

  return {
    jobNumber: jobNumber ? String(jobNumber).trim() : null,
    title: String(title).trim(),
    clientName: clientName ? String(clientName).trim() : null,
    location: location ? String(location).trim() : null,
    status,
    externalId
  };
}

/**
 * Helper: Upsert a single job into the company's Safety Site Docs database
 */
async function upsertJobForCompany(companyId, jobData, source = 'aimsio') {
  const { jobNumber, title, clientName, location, status, externalId } = jobData;

  if (!jobNumber) {
    throw new Error('Missing required job number in payload');
  }

  // Check if job exists
  const [existing] = await pool.query(
    'SELECT id, job_number, title FROM jobs WHERE company_id = ? AND job_number = ?',
    [companyId, jobNumber]
  );

  const now = new Date();

  if (existing.length > 0) {
    const currentId = existing[0].id;
    await pool.query(
      `UPDATE jobs
       SET title = ?, client_name = COALESCE(?, client_name), location = COALESCE(?, location),
           status = ?, source_system = ?, external_id = ?, last_synced_at = ?
       WHERE id = ?`,
      [title, clientName, location, status, source, externalId, now, currentId]
    );

    return { action: 'updated', jobId: currentId, jobNumber };
  } else {
    const [insertResult] = await pool.query(
      `INSERT INTO jobs (company_id, job_number, title, client_name, location, status, source_system, external_id, last_synced_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [companyId, jobNumber, title, clientName, location, status, source, externalId, now]
    );

    const newJobId = insertResult.insertId;

    return { action: 'created', jobId: newJobId, jobNumber };
  }
}

// ========================================================================
// 1. PUBLIC WEBHOOK: POST /api/integrations/aimsio/webhook
// Also aliases /api/integrations/jobs/webhook
// ========================================================================
const handleInboundWebhook = async (req, res) => {
  const clientIp = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress;
  const apiKey = req.headers['x-api-key'] ||
                 req.query.apiKey ||
                 (req.headers['authorization']?.startsWith('Bearer ') ? req.headers['authorization'].slice(7) : null);

  if (!apiKey) {
    return res.status(401).json({
      error: 'Missing API Key. Provide via x-api-key header or ?apiKey= query parameter.'
    });
  }

  // Look up company by API key
  const [companies] = await pool.query(
    'SELECT id, name, aimsio_webhook_enabled FROM companies WHERE api_key = ?',
    [apiKey]
  );

  if (companies.length === 0) {
    return res.status(401).json({ error: 'Invalid API Key' });
  }

  const company = companies[0];

  if (company.aimsio_webhook_enabled === 0) {
    return res.status(403).json({ error: 'Aimsio / Job webhook sync is disabled for this company.' });
  }

  try {
    const payload = req.body;
    let itemsToProcess = [];

    if (Array.isArray(payload)) {
      itemsToProcess = payload;
    } else if (payload.jobs && Array.isArray(payload.jobs)) {
      itemsToProcess = payload.jobs;
    } else {
      itemsToProcess = [payload];
    }

    const results = [];
    for (const item of itemsToProcess) {
      const extracted = extractJobFields(item);
      const resObj = await upsertJobForCompany(company.id, extracted, 'aimsio');
      results.push(resObj);
    }

    const summaryJobNumbers = results.map(r => r.jobNumber).join(', ');

    // Log the successful sync
    await pool.query(
      `INSERT INTO integration_logs (company_id, source, event_type, status, job_number, details, payload_summary, ip_address)
       VALUES (?, 'aimsio', ?, 'success', ?, ?, ?, ?)`,
      [
        company.id,
        req.body.event || 'job.sync',
        summaryJobNumbers.slice(0, 100),
        `Processed ${results.length} job(s): ${results.map(r => `${r.jobNumber} (${r.action})`).join(', ')}`,
        JSON.stringify(payload).slice(0, 2000),
        clientIp
      ]
    );

    res.status(200).json({
      success: true,
      message: `Successfully processed ${results.length} job(s) from Aimsio into Safety Site Docs`,
      processed: results.length,
      jobs: results
    });
  } catch (err) {
    console.error('[Aimsio Webhook Error]', err);

    // Log failure
    try {
      await pool.query(
        `INSERT INTO integration_logs (company_id, source, event_type, status, details, payload_summary, ip_address)
         VALUES (?, 'aimsio', 'job.sync', 'error', ?, ?, ?)`,
        [
          company.id,
          err.message,
          JSON.stringify(req.body).slice(0, 2000),
          clientIp
        ]
      );
    } catch (logErr) {}

    res.status(500).json({ error: 'Error processing webhook: ' + err.message });
  }
};

router.post('/aimsio/webhook', handleInboundWebhook);
router.post('/jobs/webhook', handleInboundWebhook);

// ========================================================================
// 2. ADMIN: GET /api/integrations/aimsio/config
// Returns company API key, webhook URL, and recent sync logs
// ========================================================================
router.get('/aimsio/config', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;

    let [comps] = await pool.query(
      'SELECT id, name, api_key, aimsio_webhook_enabled, external_db_config FROM companies WHERE id = ?',
      [companyId]
    );

    if (comps.length === 0) return res.status(404).json({ error: 'Company not found' });
    let comp = comps[0];

    // Ensure company has an API key
    if (!comp.api_key) {
      const newKey = 'ssd_live_' + crypto.randomBytes(24).toString('hex');
      await pool.query('UPDATE companies SET api_key = ? WHERE id = ?', [newKey, companyId]);
      comp.api_key = newKey;
    }

    // Fetch recent 20 logs
    const [logs] = await pool.query(
      'SELECT * FROM integration_logs WHERE company_id = ? ORDER BY created_at DESC LIMIT 20',
      [companyId]
    );

    let parsedDbConfig = null;
    try {
      if (comp.external_db_config) parsedDbConfig = JSON.parse(comp.external_db_config);
    } catch (e) {}

    res.json({
      apiKey: comp.api_key,
      webhookEnabled: Boolean(comp.aimsio_webhook_enabled),
      externalDbConfig: parsedDbConfig,
      logs
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========================================================================
// 3. ADMIN: POST /api/integrations/aimsio/regenerate-key
// ========================================================================
router.post('/aimsio/regenerate-key', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const newKey = 'ssd_live_' + crypto.randomBytes(24).toString('hex');

    await pool.query('UPDATE companies SET api_key = ? WHERE id = ?', [newKey, companyId]);

    res.json({
      message: 'New API key generated successfully',
      apiKey: newKey
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========================================================================
// 4. ADMIN: POST /api/integrations/aimsio/simulate-test
// Send a test job into Safety Site Docs as if it arrived from Aimsio
// ========================================================================
router.post('/aimsio/simulate-test', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const testJobNumber = `AIM-${randomSuffix}`;

    const testPayload = {
      event: 'job.created',
      data: {
        id: `aim_proj_${randomSuffix}`,
        jobNumber: testJobNumber,
        name: `Aimsio Field Project #${randomSuffix} - Pipeline Facility Check`,
        clientName: 'Suncor Energy / Enbridge',
        location: 'Redwater Terminal, AB',
        status: 'active'
      }
    };

    const extracted = extractJobFields(testPayload);
    const result = await upsertJobForCompany(companyId, extracted, 'aimsio');

    await pool.query(
      `INSERT INTO integration_logs (company_id, source, event_type, status, job_number, details, payload_summary, ip_address)
       VALUES (?, 'aimsio', 'test.simulation', 'success', ?, 'Simulated test job sync from web dashboard', ?, '127.0.0.1')`,
      [companyId, testJobNumber, JSON.stringify(testPayload)]
    );

    res.json({
      success: true,
      message: `Test job ${testJobNumber} successfully synced from simulated Aimsio webhook!`,
      result
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========================================================================
// 5. ADMIN: POST /api/integrations/external-db/sync
// Direct external database synchronization connector
// ========================================================================
router.post('/external-db/sync', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const { host, port, user, password, database, query, saveConfig } = req.body;

    if (!host || !user || !database) {
      return res.status(400).json({ error: 'Host, user, and database name are required.' });
    }

    if (saveConfig) {
      const configToStore = {
        host,
        port: port || 3306,
        user,
        database,
        query: query || 'SELECT job_number, title, client_name, location, status FROM jobs'
      };
      await pool.query(
        'UPDATE companies SET external_db_config = ? WHERE id = ?',
        [JSON.stringify(configToStore), companyId]
      );
    }

    const extConnection = await mysql.createConnection({
      host,
      port: parseInt(port || '3306', 10),
      user,
      password: password || '',
      database,
      connectTimeout: 7000
    });

    const sqlQuery = query || 'SELECT job_number, title, client_name, location, status FROM jobs LIMIT 100';
    const [rows] = await extConnection.query(sqlQuery);
    await extConnection.end();

    const syncedResults = [];
    for (const row of rows) {
      const extracted = extractJobFields(row);
      if (extracted.jobNumber) {
        const r = await upsertJobForCompany(companyId, extracted, 'external_db');
        syncedResults.push(r);
      }
    }

    await pool.query(
      `INSERT INTO integration_logs (company_id, source, event_type, status, details, ip_address)
       VALUES (?, 'external_db', 'db.direct_sync', 'success', ?, ?)`,
      [companyId, `Synced ${syncedResults.length} jobs from external database ${host}/${database}`, req.ip]
    );

    res.json({
      success: true,
      message: `Successfully connected to external database and synchronized ${syncedResults.length} jobs.`,
      syncedCount: syncedResults.length,
      jobs: syncedResults
    });
  } catch (err) {
    console.error('External DB sync error:', err);
    res.status(500).json({ error: 'External DB sync failed: ' + err.message });
  }
});

export default router;

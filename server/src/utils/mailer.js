import nodemailer from 'nodemailer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let cachedTransporter = null;

async function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  if (process.env.SMTP_HOST && process.env.SMTP_USER) {
    cachedTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_PORT === '465',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS || ''
      },
      tls: {
        rejectUnauthorized: false
      }
    });
    return cachedTransporter;
  }

  // Development fallback: Use Ethereal test account or simulated transporter
  try {
    const testAccount = await nodemailer.createTestAccount();
    cachedTransporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass
      }
    });
    console.log('[Mailer] Initialized Ethereal test mailer for development:', testAccount.user);
    return cachedTransporter;
  } catch (e) {
    // Basic JSON transporter fallback if offline
    console.warn('[Mailer] Falling back to console JSON transport');
    cachedTransporter = nodemailer.createTransport({
      jsonTransport: true
    });
    return cachedTransporter;
  }
}

/**
 * Send an official Safety Site Docs email to a client or worker
 */
export async function sendSafetyDocumentEmail({
  to,
  recipientName = 'Valued Partner',
  companyName = 'Maxxna Energy Services',
  formTitle = 'Safety Document',
  jobNumber = 'General',
  divisionName = 'Safety Operations',
  customMessage = '',
  pdfFilePath = null,
  remoteToken = null,
  isSignatureRequest = false,
  origin = 'http://localhost:5173'
}) {
  if (!to) {
    throw new Error('Recipient email address is required');
  }

  const transporter = await getTransporter();
  const fromAddress = process.env.SMTP_FROM || `"${companyName} Safety Site Docs" <safety@maxxna.com>`;

  const signUrl = remoteToken ? `${origin}/sign-remote/${remoteToken}` : null;
  const subject = isSignatureRequest
    ? `Action Required: Signature Request for ${formTitle} - Job #${jobNumber}`
    : `Official Safety Compliance Document: ${formTitle} - Job #${jobNumber}`;

  // Attachments
  const attachments = [];
  if (pdfFilePath) {
    const absolutePdfPath = path.isAbsolute(pdfFilePath)
      ? pdfFilePath
      : path.join(__dirname, '../../', pdfFilePath.replace(/^\//, ''));

    if (fs.existsSync(absolutePdfPath)) {
      attachments.push({
        filename: `${formTitle.replace(/[^a-zA-Z0-9_-]/g, '_')}_Job_${jobNumber}.pdf`,
        path: absolutePdfPath,
        contentType: 'application/pdf'
      });
    }
  }

  // Build clean HTML template
  const htmlContent = `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8">
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 20px; color: #1e293b; }
      .container { max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
      .header { background-color: #f97316; padding: 24px; text-align: left; }
      .header h1 { color: #0f172a; margin: 0; font-size: 18px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; }
      .header p { color: #431407; margin: 4px 0 0; font-size: 12px; font-weight: 600; }
      .content { padding: 28px 24px; }
      .greeting { font-size: 15px; font-weight: 600; color: #0f172a; margin-bottom: 12px; }
      .message-body { font-size: 13px; line-height: 1.6; color: #334155; margin-bottom: 20px; }
      .doc-card { background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 16px; margin: 20px 0; }
      .doc-card table { width: 100%; border-collapse: collapse; font-size: 12px; }
      .doc-card td { padding: 6px 0; }
      .doc-card td.label { color: #64748b; font-weight: 600; width: 35%; text-transform: uppercase; font-size: 11px; }
      .doc-card td.value { color: #0f172a; font-weight: 700; }
      .btn-container { text-align: center; margin: 28px 0; }
      .btn { display: inline-block; background-color: #f97316; color: #0f172a !important; font-weight: 800; font-size: 13px; text-decoration: none; padding: 12px 28px; border-radius: 6px; text-transform: uppercase; letter-spacing: 0.5px; }
      .custom-note { background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 12px; font-size: 12px; color: #78350f; margin: 16px 0; border-radius: 0 4px 4px 0; }
      .footer { background-color: #f1f5f9; padding: 16px 24px; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; }
    </style>
  </head>
  <body>
    <div class="container">
      <div class="header">
        <h1>Safety Site Docs</h1>
        <p>${companyName} • Field Compliance Portal</p>
      </div>
      <div class="content">
        <div class="greeting">Hello ${recipientName},</div>

        ${isSignatureRequest ? `
          <div class="message-body">
            You have been requested to review and affix your authorized digital signature to the following safety compliance document. You can sign directly on your phone, tablet, or computer using your touch screen or mouse.
          </div>
        ` : `
          <div class="message-body">
            Please find the official completed and signed safety document below for your records.
          </div>
        `}

        ${customMessage ? `
          <div class="custom-note">
            <strong>Message from sender:</strong><br/>
            ${customMessage.replace(/\n/g, '<br/>')}
          </div>
        ` : ''}

        <div class="doc-card">
          <table>
            <tr>
              <td class="label">Document Form</td>
              <td class="value">${formTitle}</td>
            </tr>
            <tr>
              <td class="label">Job Number</td>
              <td class="value">#${jobNumber}</td>
            </tr>
            <tr>
              <td class="label">Trade Division</td>
              <td class="value">${divisionName}</td>
            </tr>
            <tr>
              <td class="label">Company</td>
              <td class="value">${companyName}</td>
            </tr>
            <tr>
              <td class="label">PDF Attachment</td>
              <td class="value">${attachments.length > 0 ? '✓ Included in this email' : 'Available online'}</td>
            </tr>
          </table>
        </div>

        ${signUrl ? `
          <div class="btn-container">
            <a href="${signUrl}" class="btn" target="_blank">Review & Sign Document</a>
          </div>
          <p style="font-size: 11px; color: #64748b; text-align: center;">
            Or copy and paste this link into your browser:<br/>
            <a href="${signUrl}" style="color: #ea580c; word-break: break-all;">${signUrl}</a>
          </p>
        ` : ''}
      </div>

      <div class="footer">
        This is an automated safety document notification from Safety Site Docs on behalf of ${companyName}.<br/>
        All digital signatures are cryptographically timestamped and recorded for compliance auditing.
      </div>
    </div>
  </body>
  </html>
  `;

  const mailOptions = {
    from: fromAddress,
    to,
    subject,
    html: htmlContent,
    attachments
  };

  const info = await transporter.sendMail(mailOptions);
  let previewUrl = null;
  try {
    previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) console.log(`[Mailer] Email sent! Preview URL: ${previewUrl}`);
  } catch (e) {}

  return {
    success: true,
    messageId: info.messageId,
    previewUrl,
    recipient: to
  };
}

/**
 * Send multiple completed/signed Safety Site Docs in a single package to a client
 */
export async function sendBatchSafetyDocumentsEmail({
  to,
  recipientName = 'Valued Partner',
  companyName = 'Maxxna Energy Services',
  documents = [], // array of { formTitle, jobNumber, divisionName, pdfFilePath, remoteToken }
  customMessage = '',
  origin = 'http://localhost:5173'
}) {
  if (!to) {
    throw new Error('Recipient email address is required');
  }

  const transporter = await getTransporter();
  const fromAddress = process.env.SMTP_FROM || `"${companyName} Safety Site Docs" <safety@maxxna.com>`;
  const subject = `Official Safety Compliance Package (${documents.length} Documents) - ${companyName}`;

  // Attachments
  const attachments = [];
  documents.forEach((doc, idx) => {
    if (doc.pdfFilePath) {
      const absolutePdfPath = path.isAbsolute(doc.pdfFilePath)
        ? doc.pdfFilePath
        : path.join(__dirname, '../../', doc.pdfFilePath.replace(/^\//, ''));

      if (fs.existsSync(absolutePdfPath)) {
        const cleanTitle = (doc.formTitle || `Document_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_');
        attachments.push({
          filename: `${cleanTitle}_Job_${doc.jobNumber || 'General'}.pdf`,
          path: absolutePdfPath,
          contentType: 'application/pdf'
        });
      }
    }
  });

  const docRows = documents.map((doc, idx) => `
    <tr style="border-bottom: 1px solid #e2e8f0;">
      <td style="padding: 10px 8px; font-weight: 700; color: #0f172a;">${doc.formTitle}</td>
      <td style="padding: 10px 8px; font-family: monospace; font-size: 11px; color: #475569;">#${doc.jobNumber || 'General'}</td>
      <td style="padding: 10px 8px; color: #64748b;">${doc.divisionName || 'General Safety'}</td>
      <td style="padding: 10px 8px; text-align: right;">
        ${doc.remoteToken ? `<a href="${origin}/sign-remote/${doc.remoteToken}" style="display: inline-block; padding: 4px 10px; background-color: #ea580c; color: #ffffff !important; border-radius: 4px; font-size: 11px; font-weight: 700; text-decoration: none;">View / Sign</a>` : '<span style="color: #10b981; font-weight: 700; font-size: 11px;">✓ Attached</span>'}
      </td>
    </tr>
  `).join('');

  const htmlContent = `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8">
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 20px; color: #1e293b; }
      .container { max-width: 650px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
      .header { background-color: #f97316; padding: 24px; text-align: left; }
      .header h1 { color: #0f172a; margin: 0; font-size: 18px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; }
      .header p { color: #431407; margin: 4px 0 0; font-size: 12px; font-weight: 600; }
      .content { padding: 28px 24px; }
      .greeting { font-size: 15px; font-weight: 600; color: #0f172a; margin-bottom: 12px; }
      .message-body { font-size: 13px; line-height: 1.6; color: #334155; margin-bottom: 20px; }
      .doc-table { width: 100%; border-collapse: collapse; font-size: 12px; margin: 20px 0; border: 1px solid #e2e8f0; border-radius: 6px; overflow: hidden; }
      .doc-table th { background-color: #f1f5f9; padding: 10px 8px; text-align: left; font-size: 11px; text-transform: uppercase; color: #475569; font-weight: 700; }
      .custom-note { background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 12px; font-size: 12px; color: #78350f; margin: 16px 0; border-radius: 0 4px 4px 0; }
      .footer { background-color: #f1f5f9; padding: 16px 24px; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; }
    </style>
  </head>
  <body>
    <div class="container">
      <div class="header">
        <h1>Safety Site Docs</h1>
        <p>${companyName} • Field Compliance Package</p>
      </div>
      <div class="content">
        <div class="greeting">Hello ${recipientName},</div>
        <div class="message-body">
          Please find enclosed the official completed safety compliance documents (${documents.length} item${documents.length === 1 ? '' : 's'}) compiled from field operations.
        </div>

        ${customMessage ? `
          <div class="custom-note">
            <strong>Message from sender:</strong><br/>
            ${customMessage.replace(/\n/g, '<br/>')}
          </div>
        ` : ''}

        <table class="doc-table">
          <thead>
            <tr>
              <th>Document</th>
              <th>Job #</th>
              <th>Trade / Division</th>
              <th style="text-align: right;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${docRows}
          </tbody>
        </table>

        <p style="font-size: 12px; color: #64748b; margin-top: 16px;">
          All PDF documents are attached to this email for your compliance records and auditing.
        </p>
      </div>

      <div class="footer">
        This is an automated safety document notification from Safety Site Docs on behalf of ${companyName}.<br/>
        All digital signatures and inspection forms are cryptographically timestamped and recorded.
      </div>
    </div>
  </body>
  </html>
  `;

  const mailOptions = {
    from: fromAddress,
    to,
    subject,
    html: htmlContent,
    attachments
  };

  const info = await transporter.sendMail(mailOptions);
  let previewUrl = null;
  try {
    previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) console.log(`[Mailer] Batch email sent! Preview URL: ${previewUrl}`);
  } catch (e) {}

  return {
    success: true,
    messageId: info.messageId,
    previewUrl,
    recipient: to,
    documentCount: documents.length
  };
}

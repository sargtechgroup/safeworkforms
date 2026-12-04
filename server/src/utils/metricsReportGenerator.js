import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

function sanitizeWinAnsi(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/\u2022/g, '-')
    .replace(/\u2014|\u2013/g, '-')
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201C|\u201D/g, '"')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ');
}

function escapeXml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function generateSafetyMetricsReportPdf({
  metrics,
  companyName = 'Safety Site Docs',
  fromDate,
  toDate,
  jobNumber,
  divisionName
}) {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 612;
  const pageHeight = 792;
  const marginX = 44;
  const colorDark = rgb(0.1, 0.14, 0.22);
  const colorMuted = rgb(0.42, 0.46, 0.52);
  const colorAmber = rgb(0.85, 0.47, 0.02);
  const colorBorder = rgb(0.84, 0.87, 0.91);
  const colorBg = rgb(0.97, 0.98, 0.99);

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - 48;

  const ensureSpace = (needed = 40) => {
    if (y - needed < 48) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - 48;
    }
  };

  const drawSectionTitle = (title) => {
    ensureSpace(36);
    y -= 6;
    page.drawRectangle({
      x: marginX,
      y: y - 18,
      width: pageWidth - marginX * 2,
      height: 20,
      color: colorBg,
      borderColor: colorBorder,
      borderWidth: 0.75
    });
    page.drawText(sanitizeWinAnsi(title.toUpperCase()), {
      x: marginX + 8,
      y: y - 12,
      size: 9,
      font: fontBold,
      color: colorDark
    });
    y -= 28;
  };

  const drawRow = (label, value) => {
    ensureSpace(16);
    page.drawText(sanitizeWinAnsi(label), {
      x: marginX + 6,
      y,
      size: 9,
      font: fontBold,
      color: colorMuted
    });
    page.drawText(sanitizeWinAnsi(String(value)), {
      x: marginX + 210,
      y,
      size: 9,
      font: fontRegular,
      color: colorDark
    });
    y -= 15;
  };

  // Report Header
  page.drawText(sanitizeWinAnsi(companyName.toUpperCase()), {
    x: marginX,
    y,
    size: 10,
    font: fontBold,
    color: colorAmber
  });
  y -= 20;
  page.drawText('Canadian Safety Metrics & Compliance Report', {
    x: marginX,
    y,
    size: 16,
    font: fontBold,
    color: colorDark
  });
  y -= 16;

  const periodStr =
    fromDate || toDate
      ? `${fromDate || 'Beginning'} to ${toDate || 'Present'}`
      : 'All Dates';
  const filterMeta = [
    `Period: ${periodStr}`,
    `Job: ${jobNumber ? `#${jobNumber}` : 'All Jobs'}`,
    `Division: ${divisionName || 'All Divisions'}`,
    `Generated: ${new Date().toLocaleDateString()}`
  ].join('  |  ');

  page.drawText(sanitizeWinAnsi(filterMeta), {
    x: marginX,
    y,
    size: 8.5,
    font: fontRegular,
    color: colorMuted
  });
  y -= 12;

  page.drawLine({
    start: { x: marginX, y },
    end: { x: pageWidth - marginX, y },
    thickness: 1,
    color: colorBorder
  });
  y -= 16;

  // 1. Canadian Lagging Rates
  drawSectionTitle('1. Canadian Lagging Rates (200,000-Hr & 1,000,000-KM Base)');
  drawRow('Total Hours Worked:', `${metrics.canadianRates.totalHoursWorked.toLocaleString()} hrs`);
  drawRow('Total Kilometres Driven:', `${metrics.canadianRates.totalKmDriven.toLocaleString()} km`);
  drawRow('TRIF / TRIR (Total Recordable):', metrics.canadianRates.trif.toFixed(2));
  drawRow('LTIF / LTIR (Lost-Time):', metrics.canadianRates.ltif.toFixed(2));
  drawRow('DART Rate:', metrics.canadianRates.dartRate.toFixed(2));
  drawRow('Severity Rate:', metrics.canadianRates.severityRate.toFixed(2));
  drawRow('MVI Fleet Rate (per 1M km):', metrics.canadianRates.mviRate.toFixed(2));

  // 2. Incident & WCB Classification
  drawSectionTitle('2. Incident, WCB & Positive Safety Classification');
  drawRow('Fatalities:', metrics.incidents.fatality);
  drawRow('Lost-Time Injuries (LTI):', metrics.incidents.lostTime);
  drawRow('Restricted / Modified Work:', metrics.incidents.restrictedWork);
  drawRow('Medical Aid (Recordable):', metrics.incidents.medicalAid);
  drawRow('First Aid Only:', metrics.incidents.firstAid);
  drawRow('Near Misses:', metrics.incidents.nearMiss);
  drawRow('Motor Vehicle Incidents (MVI):', metrics.incidents.mvi);
  drawRow('Good Safety Practices (IIA):', metrics.iiaBreakdown?.positiveSafety || 0);
  drawRow('WCB Reportable Cases:', metrics.incidents.wcbReportable);
  drawRow('Open Corrective Actions:', metrics.incidents.openCount);

  // 3. COR / SECOR Leading Indicators
  drawSectionTitle('3. COR / SECOR Leading Indicators & Document Activity');
  drawRow('Total Safety Documents & Sign-Offs:', metrics.documents.total);
  drawRow('FLHA (Hazard Assessments):', metrics.documents.flha);
  drawRow('Daily Tailgate Meetings:', metrics.documents.tailgates);
  drawRow('Commercial Vehicle Pre-Trips:', metrics.documents.vehicles);
  drawRow('Gas Monitor Bump Tests:', metrics.documents.gasBumps);
  drawRow('IIA / Hazard & Near-Miss Cards:', metrics.documents.iiaCards);
  drawRow('Safety Site Visits:', metrics.documents.siteVisits);
  drawRow('JSA / SWP Resource Sign-Offs:', metrics.documents.jsaSwpSignoffs);
  drawRow('Safety Audits Total / Passed:', `${metrics.audits.total} total (${metrics.audits.passRate}% pass rate, Avg ${metrics.audits.avgScore}%)`);
  drawRow('Signature Requests (Pending / Overdue):', `${metrics.signatureRequests.pending} pending (${metrics.signatureRequests.overdue} overdue)`);

  // 4. Job Compliance Summary
  if (metrics.jobSummary?.length > 0) {
    drawSectionTitle('4. Job Compliance Summary (Excl. Mobilization & Demobilization)');
    for (const j of metrics.jobSummary) {
      const sched =
        j.start_date && j.end_date
          ? `${new Date(j.start_date).toLocaleDateString()}-${new Date(j.end_date).toLocaleDateString()} (${j.required_days} req days)`
          : 'No schedule set';
      const detail = `${j.docs_count} docs | Audits: ${j.passed_audits || 0}/${j.audits_count} | ${sched}`;
      drawRow(`#${j.job_number} ${j.title ? `- ${j.title.slice(0, 22)}` : ''}:`, detail);
    }
  }

  // 5. Recent Incidents
  if (metrics.recentIncidents?.length > 0) {
    drawSectionTitle('5. Incident & Near-Miss Register');
    for (const inc of metrics.recentIncidents) {
      const dateStr = new Date(inc.incident_date).toLocaleDateString();
      const summary = `[${inc.status.toUpperCase()}] ${inc.category} - ${(inc.description || '').slice(0, 65)}`;
      drawRow(`${dateStr}${inc.job_number ? ` (#${inc.job_number})` : ''}:`, summary);
    }
  }

  // Page numbers
  const pages = pdfDoc.getPages();
  pages.forEach((p, idx) => {
    const label = `Page ${idx + 1} of ${pages.length}`;
    p.drawText(label, {
      x: pageWidth - marginX - fontRegular.widthOfTextAtSize(label, 8),
      y: 24,
      size: 8,
      font: fontRegular,
      color: colorMuted
    });
  });

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}

export function generateSafetyMetricsExcelXml({
  metrics,
  companyName = 'Safety Site Docs',
  fromDate,
  toDate,
  jobNumber,
  divisionName
}) {
  const buildCell = (val, styleId) => {
    const isNum = typeof val === 'number' && !Number.isNaN(val);
    const type = isNum ? 'Number' : 'String';
    const styleAttr = styleId ? ` ss:StyleID="${styleId}"` : '';
    return `<Cell${styleAttr}><Data ss:Type="${type}">${escapeXml(val)}</Data></Cell>`;
  };

  const buildSheet = (name, rows) => {
    const rowsXml = rows
      .map(
        (r, idx) =>
          `<Row>${r.map((c) => buildCell(c, idx === 0 ? 'Header' : null)).join('')}</Row>`
      )
      .join('\n');
    return `<Worksheet ss:Name="${escapeXml(name.slice(0, 31))}"><Table>${rowsXml}</Table></Worksheet>`;
  };

  const periodStr =
    fromDate || toDate
      ? `${fromDate || 'Beginning'} to ${toDate || 'Present'}`
      : 'All Dates';

  const summaryRows = [
    ['Metric', 'Value', 'Notes'],
    ['Company', companyName, ''],
    ['Report Period', periodStr, ''],
    ['Job Filter', jobNumber ? `#${jobNumber}` : 'All Jobs', ''],
    ['Division Filter', divisionName || 'All Divisions', ''],
    ['Total Hours Worked', metrics.canadianRates.totalHoursWorked, 'Exposure hours'],
    ['Total KM Driven', metrics.canadianRates.totalKmDriven, 'Fleet exposure km'],
    ['TRIF / TRIR', metrics.canadianRates.trif, '(Recordables x 200,000) / Hours'],
    ['LTIF / LTIR', metrics.canadianRates.ltif, '(Lost-Time x 200,000) / Hours'],
    ['DART Rate', metrics.canadianRates.dartRate, '((LTI + Restricted) x 200,000) / Hours'],
    ['Severity Rate', metrics.canadianRates.severityRate, '((Lost + Restricted Days) x 200,000) / Hours'],
    ['MVI Rate', metrics.canadianRates.mviRate, '(MVIs x 1,000,000) / KM Driven'],
    ['Fatalities', metrics.incidents.fatality, 'Recordable'],
    ['Lost-Time Injuries (LTI)', metrics.incidents.lostTime, 'Recordable'],
    ['Restricted Work', metrics.incidents.restrictedWork, 'Recordable'],
    ['Medical Aid', metrics.incidents.medicalAid, 'Recordable'],
    ['First Aid Only', metrics.incidents.firstAid, 'Non-recordable'],
    ['Near Misses', metrics.incidents.nearMiss, 'Includes IIA Near Misses'],
    ['Motor Vehicle Incidents (MVI)', metrics.incidents.mvi, 'Fleet'],
    ['Good Safety Practices (IIA)', metrics.iiaBreakdown?.positiveSafety || 0, 'Proactive positive observation'],
    ['WCB Reportable Cases', metrics.incidents.wcbReportable, ''],
    ['Open Corrective Actions', metrics.incidents.openCount, ''],
    ['Audit Pass Rate (%)', metrics.audits.passRate, `${metrics.audits.passed} / ${metrics.audits.total} passed`],
    ['Average Audit Score (%)', metrics.audits.avgScore, '']
  ];

  const docsAndDivRows = [
    ['Category', 'Count'],
    ['Total Safety Documents & Sign-Offs', metrics.documents.total],
    ['FLHA', metrics.documents.flha],
    ['Daily Tailgates', metrics.documents.tailgates],
    ['Vehicle Pre-Trips', metrics.documents.vehicles],
    ['Gas Monitor Bump Tests', metrics.documents.gasBumps],
    ['IIA / Hazard Cards', metrics.documents.iiaCards],
    ['Safety Site Visits', metrics.documents.siteVisits],
    ['JSA / SWP Sign-Offs', metrics.documents.jsaSwpSignoffs],
    ['', ''],
    ['Division', 'Documents Count'],
    ...(metrics.byDivision || []).map((d) => [d.division_name, Number(d.doc_count || 0)])
  ];

  const jobRows = [
    ['Job Number', 'Title', 'Status', 'Start Date (Mob)', 'End Date (Demob)', 'Required Days (Excl. Mob/Demob)', 'Total Docs', 'FLHA', 'Tailgate', 'Pre-Trip', 'Gas Bump', 'Audits Total', 'Audits Passed'],
    ...(metrics.jobSummary || []).map((j) => [
      j.job_number,
      j.title,
      j.status,
      j.start_date ? String(j.start_date).slice(0, 10) : '',
      j.end_date ? String(j.end_date).slice(0, 10) : '',
      j.required_days ?? '',
      Number(j.docs_count || 0),
      Number(j.flha_count || 0),
      Number(j.tailgate_count || 0),
      Number(j.vehicle_count || 0),
      Number(j.gas_bump_count || 0),
      Number(j.audits_count || 0),
      Number(j.passed_audits || 0)
    ])
  ];

  const incidentRows = [
    ['Date', 'Job Number', 'Classification', 'Lost Days', 'Restricted Days', 'WCB Reportable', 'Status', 'Description', 'Corrective Action'],
    ...(metrics.recentIncidents || []).map((inc) => [
      inc.incident_date ? String(inc.incident_date).slice(0, 10) : '',
      inc.job_number || 'General',
      inc.category,
      Number(inc.lost_days || 0),
      Number(inc.restricted_days || 0),
      inc.wcb_reportable ? 'Yes' : 'No',
      inc.status,
      inc.description,
      inc.corrective_action || ''
    ])
  ];

  const exposureRows = [
    ['Period Date', 'Job Number', 'Hours Worked', 'KM Driven', 'Notes'],
    ...(metrics.exposureLogs || []).map((exp) => [
      exp.period_date ? String(exp.period_date).slice(0, 10) : '',
      exp.job_number || 'Company-Wide',
      Number(exp.hours_worked || 0),
      Number(exp.km_driven || 0),
      exp.notes || ''
    ])
  ];

  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Header">
   <Font ss:Bold="1"/>
   <Interior ss:Color="#F3F4F6" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 ${buildSheet('Summary & Rates', summaryRows)}
 ${buildSheet('Documents & Divisions', docsAndDivRows)}
 ${buildSheet('Job Compliance', jobRows)}
 ${buildSheet('Incidents & Near-Misses', incidentRows)}
 ${buildSheet('Exposure Hours & KM', exposureRows)}
</Workbook>`;
}

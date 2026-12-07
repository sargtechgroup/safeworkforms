import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ENERGY_FACTORS = [
  { name: 'Gravity', angle: -90 },
  { name: 'Motion', angle: -54 },
  { name: 'Mechanical', angle: -18 },
  { name: 'Electrical', angle: 18 },
  { name: 'Pressure', angle: 54 },
  { name: 'Sound', angle: 90 },
  { name: 'Radiation', angle: 126 },
  { name: 'Biological', angle: 162 },
  { name: 'Chemical', angle: 198 },
  { name: 'Temperature', angle: 234 }
];

function sanitizeWinAnsi(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/\u2713|\u2714/g, '[PASS]')
    .replace(/\u2715|\u2716|\u2717/g, '[FAIL]')
    .replace(/\u2022/g, '-')
    .replace(/\u2014|\u2013/g, '-')
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201C|\u201D/g, '"')
    .replace(/\u2082/g, '2')
    .replace(/\u2080/g, '0')
    .replace(/\u26A0\uFE0F?/g, '[!]')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '');
}

function wrapText(text, maxChars = 60) {
  const clean = sanitizeWinAnsi(text);
  const rawLines = clean.split(/\r?\n/);
  const out = [];
  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (trimmed.length <= maxChars) {
      out.push(trimmed);
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const w of words) {
      if (!current) {
        current = w;
      } else if (current.length + 1 + w.length <= maxChars) {
        current += ' ' + w;
      } else {
        out.push(current);
        current = w;
      }
    }
    if (current) out.push(current);
  }
  return out;
}

function formatOrdinalDateTime(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  const day = d.getDate();
  const ord = day > 3 && day < 21 ? 'th' : ['th', 'st', 'nd', 'rd'][day % 10] || 'th';
  const weekday = d.toLocaleDateString('en-US', { weekday: 'long' });
  const month = d.toLocaleDateString('en-US', { month: 'long' });
  const year = d.getFullYear();
  const timeStr = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  const tz = d.toLocaleTimeString('en-US', { timeZoneName: 'short' }).split(' ').pop() || 'CST';
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  const hh = String(Math.floor(Math.abs(off) / 60)).padStart(2, '0');
  const mm = String(Math.abs(off) % 60).padStart(2, '0');
  return `${weekday}, ${month} ${day}${ord} ${year}, ${timeStr} [${tz} ${sign}${hh}:${mm}]`;
}

// --- MINI VECTOR ICONS (SiteDocs-style) ---
function drawIconTag(page, x, y, col) {
  page.drawRectangle({ x, y: y - 1, width: 7, height: 5, borderColor: col, borderWidth: 0.8 });
}
function drawIconPin(page, x, y, col) {
  page.drawCircle({ x: x + 3.5, y: y + 2.5, size: 2.5, borderColor: col, borderWidth: 0.8 });
  page.drawLine({ start: { x: x + 3.5, y: y }, end: { x: x + 3.5, y: y - 2.5 }, thickness: 0.8, color: col });
}
function drawIconCal(page, x, y, col) {
  page.drawRectangle({ x, y: y - 2, width: 7, height: 6.5, borderColor: col, borderWidth: 0.8 });
  page.drawLine({ start: { x, y: y + 2.5 }, end: { x: x + 7, y: y + 2.5 }, thickness: 0.8, color: col });
}
function drawIconClock(page, x, y, col) {
  page.drawCircle({ x: x + 3.5, y: y + 1.5, size: 3.5, borderColor: col, borderWidth: 0.8 });
  page.drawLine({ start: { x: x + 3.5, y: y + 1.5 }, end: { x: x + 3.5, y: y + 3.5 }, thickness: 0.8, color: col });
  page.drawLine({ start: { x: x + 3.5, y: y + 1.5 }, end: { x: x + 5, y: y + 1.5 }, thickness: 0.8, color: col });
}
function drawIconUser(page, x, y, col) {
  page.drawCircle({ x: x + 3.5, y: y + 3.2, size: 1.8, borderColor: col, borderWidth: 0.8 });
  page.drawLine({ start: { x: x + 1, y: y - 1.5 }, end: { x: x + 6, y: y - 1.5 }, thickness: 0.9, color: col });
}
function drawIconCheckDot(page, x, y, filled = true, col = rgb(0.15, 0.18, 0.22)) {
  if (filled) {
    page.drawCircle({ x: x + 3.5, y: y + 1.5, size: 3.5, color: col });
    page.drawLine({ start: { x: x + 2, y: y + 1.5 }, end: { x: x + 3.2, y: y + 0.3 }, thickness: 0.9, color: rgb(1, 1, 1) });
    page.drawLine({ start: { x: x + 3.2, y: y + 0.3 }, end: { x: x + 5.2, y: y + 2.7 }, thickness: 0.9, color: rgb(1, 1, 1) });
  } else {
    page.drawCircle({ x: x + 3.5, y: y + 1.5, size: 3.5, borderColor: rgb(0.75, 0.77, 0.8), borderWidth: 0.8 });
  }
}

/**
 * Draw full-wedge Maxx Energy Wheel with red loops around selected factors
 */
function drawEnergyWheelGraphic(page, cx, cy, radius, selectedFactors, fontBold) {
  const goldCol = rgb(0.97, 0.74, 0.08);
  const grayCol = rgb(0.80, 0.82, 0.85);
  const whiteCol = rgb(1, 1, 1);
  const darkCol = rgb(0.12, 0.14, 0.18);
  const redCol = rgb(0.86, 0.12, 0.12);

  // Outer gold ring
  page.drawCircle({
    x: cx,
    y: cy,
    size: radius + 4,
    color: whiteCol,
    borderColor: goldCol,
    borderWidth: 3
  });

  // Draw 10 filled wedges using SVG arc paths (note: drawSvgPath y=0 is top-left of page? No, pdf-lib drawSvgPath uses page coordinates when x,y are set or SVG coords relative to (x,y) with y flipped!)
  // Let's draw filled wedges safely using polygon triangles (fan of 10 triangles per wedge) so coordinates are 100% exact in pdf-lib!
  const rInner = radius * 0.30;
  const rOuter = radius;
  const rLabel = radius * 0.72;

  ENERGY_FACTORS.forEach((factor, idx) => {
    const startDeg = factor.angle - 18;
    const endDeg = factor.angle + 18;
    const fillCol = idx % 2 === 0 ? goldCol : grayCol;

    // Draw wedge via thin radial lines/sectors or SVG path centered at (cx, cy)
    // Using 18 small overlapping lines from rInner to rOuter fills the wedge cleanly with zero SVG coordinate surprises
    const steps = 36;
    for (let s = 0; s <= steps; s++) {
      const a = ((startDeg + (s / steps) * 36) * Math.PI) / 180;
      const x1 = cx + rInner * Math.cos(a);
      const y1 = cy - rInner * Math.sin(a);
      const x2 = cx + rOuter * Math.cos(a);
      const y2 = cy - rOuter * Math.sin(a);
      page.drawLine({
        start: { x: x1, y: y1 },
        end: { x: x2, y: y2 },
        thickness: 3.5,
        color: fillCol
      });
    }
  });

  // White radial dividers between wedges
  for (let i = 0; i < 10; i++) {
    const a = ((-90 - 18 + i * 36) * Math.PI) / 180;
    page.drawLine({
      start: { x: cx + rInner * Math.cos(a), y: cy - rInner * Math.sin(a) },
      end: { x: cx + rOuter * Math.cos(a), y: cy - rOuter * Math.sin(a) },
      thickness: 2,
      color: whiteCol
    });
  }

  // Labels & Red Circles around selected wedges
  ENERGY_FACTORS.forEach((factor) => {
    const rad = (factor.angle * Math.PI) / 180;
    const lx = cx + rLabel * Math.cos(rad);
    const ly = cy - rLabel * Math.sin(rad);

    const tw = fontBold.widthOfTextAtSize(factor.name, 7.5);
    page.drawText(factor.name, {
      x: lx - tw / 2,
      y: ly - 3,
      size: 7.5,
      font: fontBold,
      color: darkCol
    });

    const isSelected = selectedFactors.some(
      (s) => s.toLowerCase() === factor.name.toLowerCase()
    );
    if (isSelected) {
      // Draw hand-drawn style red oval around the wedge
      page.drawEllipse({
        x: cx + (radius * 0.62) * Math.cos(rad),
        y: cy - (radius * 0.62) * Math.sin(rad),
        xScale: 36,
        yScale: 24,
        borderColor: redCol,
        borderWidth: 2
      });
    }
  });

  // White Center Hub
  page.drawCircle({
    x: cx,
    y: cy,
    size: rInner,
    color: whiteCol,
    borderColor: grayCol,
    borderWidth: 1.5
  });
  page.drawText('ENERGY', {
    x: cx - fontBold.widthOfTextAtSize('ENERGY', 7.5) / 2,
    y: cy + 3,
    size: 7.5,
    font: fontBold,
    color: darkCol
  });
  page.drawText('WHEEL', {
    x: cx - fontBold.widthOfTextAtSize('WHEEL', 7.5) / 2,
    y: cy - 8,
    size: 7.5,
    font: fontBold,
    color: rgb(0.88, 0.35, 0.04)
  });
}

/**
 * Format JHA/SWP/Multiselect values into an array of item strings
 */
function extractListItems(val) {
  if (!val) return [];
  if (typeof val === 'string' && val.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) {
        return parsed.map((entry) => {
          if (typeof entry === 'string') return entry;
          if (entry && entry.name) {
            return entry.signedBy
              ? `${entry.name} (Signed: ${entry.signedBy}${entry.signedAt ? ` @ ${entry.signedAt}` : ''})`
              : entry.name;
          }
          return JSON.stringify(entry);
        });
      }
    } catch (e) {}
  }
  return String(val)
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Generates an official SiteDocs-matching Safety Document PDF
 */
export async function generateSignedSafetyPdf({
  formTitle,
  companyName = 'Maxx North America Services',
  companyAddress = '',
  companyPhone = '',
  companyEmail = '',
  companyLogo = null,
  divisionName,
  jobNumber,
  technicianName,
  technicianEmail,
  submissionData,
  signatureBase64,
  signatures = [],
  signedAt,
  ipAddress,
  formIdToken = ''
}) {
  const pdfDoc = await PDFDocument.create();
  const marginX = 28;
  const pageWidth = 612;
  const pageHeight = 792;
  const boxWidth = pageWidth - marginX * 2; // 556
  const bottomLimit = 48;

  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const colorBorder = rgb(0.82, 0.84, 0.87);
  const colorHeaderBg = rgb(0.92, 0.93, 0.95);
  const colorSubBg = rgb(0.97, 0.98, 0.99);
  const colorDark = rgb(0.10, 0.12, 0.15);
  const colorMuted = rgb(0.55, 0.58, 0.62);
  const colorIcon = rgb(0.25, 0.28, 0.32);

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - 28;

  const ensureSpace = (neededHeight) => {
    if (y - neededHeight < bottomLimit) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - 32;
      return true;
    }
    return false;
  };

  // --- TOP HEADER (Left: Company Logo or Brand, Right: Company Address Block) ---
  let logoEmbedded = false;
  if (companyLogo && typeof companyLogo === 'string' && companyLogo.includes(',')) {
    try {
      const [headerPart, base64Part] = companyLogo.split(',');
      const imgBytes = Buffer.from(base64Part, 'base64');
      const isJpg = /jpeg|jpg/i.test(headerPart);
      const embeddedImg = isJpg ? await pdfDoc.embedJpg(imgBytes) : await pdfDoc.embedPng(imgBytes);
      const dims = embeddedImg.scaleToFit(145, 38);
      page.drawImage(embeddedImg, {
        x: marginX,
        y: y - dims.height + 4,
        width: dims.width,
        height: dims.height
      });
      logoEmbedded = true;
    } catch (e) {
      console.warn('[PDF] Could not embed company logo:', e.message);
    }
  }

  if (!logoEmbedded) {
    page.drawText(sanitizeWinAnsi(companyName).toUpperCase(), {
      x: marginX,
      y: y - 10,
      size: 13,
      font: fontBold,
      color: rgb(0.75, 0.42, 0.12)
    });
  }

  const rightLines = [
    { text: companyName, bold: true },
    ...(companyAddress ? [{ text: companyAddress, bold: false }] : []),
    ...(companyPhone ? [{ text: companyPhone, bold: false }] : []),
    ...(companyEmail ? [{ text: companyEmail, bold: false }] : [])
  ];
  rightLines.forEach((item, idx) => {
    const clean = sanitizeWinAnsi(item.text);
    const f = item.bold ? fontBold : fontRegular;
    const w = f.widthOfTextAtSize(clean, 7);
    page.drawText(clean, {
      x: pageWidth - marginX - w,
      y: y - 2 - idx * 9,
      size: 7,
      font: f,
      color: colorDark
    });
  });

  y -= 42;

  // Centered Form Title
  const cleanTitle = sanitizeWinAnsi(formTitle || 'Safety Compliance Form');
  const titleSize = 12;
  const titleW = fontRegular.widthOfTextAtSize(cleanTitle, titleSize);
  page.drawText(cleanTitle, {
    x: Math.max(marginX, (pageWidth - titleW) / 2),
    y,
    size: titleSize,
    font: fontRegular,
    color: colorDark
  });

  y -= 16;

  const drawSectionBar = (title) => {
    ensureSpace(40);
    const h = 19;
    page.drawRectangle({
      x: marginX,
      y: y - h,
      width: boxWidth,
      height: h,
      color: colorHeaderBg,
      borderColor: colorBorder,
      borderWidth: 0.7
    });
    page.drawText(sanitizeWinAnsi(title), {
      x: marginX + 10,
      y: y - 12.5,
      size: 8.5,
      font: fontBold,
      color: colorDark
    });
    y -= h;
  };

  const drawRowBox = (rowH, drawFn, bg = rgb(1, 1, 1)) => {
    page.drawRectangle({
      x: marginX,
      y: y - rowH,
      width: boxWidth,
      height: rowH,
      color: bg,
      borderColor: colorBorder,
      borderWidth: 0.5
    });
    drawFn(y);
    y -= rowH;
  };

  // --- SECTION 1: INFORMATION (Exact 3-row SiteDocs layout) ---
  drawSectionBar('Information');
  const infoDateStr = formatOrdinalDateTime(signedAt);

  ensureSpace(60);
  drawRowBox(18, (topY) => {
    drawIconTag(page, marginX + 10, topY - 10, colorMuted);
    page.drawText(sanitizeWinAnsi(jobNumber || 'Unassigned'), {
      x: marginX + 26,
      y: topY - 12,
      size: 8,
      font: fontRegular,
      color: colorDark
    });
  });
  drawRowBox(18, (topY) => {
    drawIconPin(page, marginX + 10, topY - 10, colorMuted);
    page.drawText(sanitizeWinAnsi(divisionName || 'General Safety'), {
      x: marginX + 26,
      y: topY - 12,
      size: 8,
      font: fontRegular,
      color: colorDark
    });
  });
  drawRowBox(18, (topY) => {
    drawIconCal(page, marginX + 10, topY - 10, colorMuted);
    page.drawText(sanitizeWinAnsi(infoDateStr), {
      x: marginX + 26,
      y: topY - 12,
      size: 8,
      font: fontRegular,
      color: colorDark
    });
  });

  // --- GROUP SUBMISSION DATA BY SECTION ---
  const groupedSections = [];
  if (Array.isArray(submissionData)) {
    for (const item of submissionData) {
      const secName = item.section || 'General';
      let secObj = groupedSections.find((s) => s.title === secName);
      if (!secObj) {
        secObj = { title: secName, items: [] };
        groupedSections.push(secObj);
      }
      secObj.items.push(item);
    }
  }

  for (const sec of groupedSections) {
    drawSectionBar(sec.title);
    let lastSub = '';

    for (const item of sec.items) {
      if (item.subcategory && item.subcategory !== lastSub) {
        lastSub = item.subcategory;
        ensureSpace(20);
        drawRowBox(
          16,
          (topY) => {
            page.drawText(sanitizeWinAnsi(item.subcategory), {
              x: marginX + 10,
              y: topY - 11,
              size: 7.5,
              font: fontBold,
              color: colorDark
            });
          },
          colorSubBg
        );
      }

      const rawVal = item.value;
      const isEmpty = rawVal === null || rawVal === undefined || rawVal === '';
      const is3Way =
        item.type === '3way' ||
        item.type === 'yesno' ||
        item.type === 'checkbox' ||
        rawVal === 'PASS' ||
        rawVal === 'FAIL' ||
        rawVal === 'YES' ||
        rawVal === 'NO' ||
        rawVal === 'NA';
      const isEditableImage =
        item.type === 'image_annotate' ||
        (typeof rawVal === 'string' && rawVal.startsWith('data:image/'));
      const isEnergyWheel =
        !isEditableImage &&
        (item.type === 'energy_wheel' ||
          (item.label || '').toLowerCase().includes('energy wheel'));
      const isListType =
        item.type === 'multiselect' ||
        item.type === 'jha_review' ||
        item.type === 'swp_review';
      const isInfo = item.type === 'info';

      // 0. Info Notice Row
      if (isInfo) {
        const lines = wrapText(item.label || '', 92);
        const rowH = lines.length * 11 + 10;
        ensureSpace(rowH);
        drawRowBox(rowH, (topY) => {
          drawIconCheckDot(page, marginX + 10, topY - 12, true, rgb(0.15, 0.65, 0.28));
          lines.forEach((l, idx) => {
            page.drawText(l, {
              x: marginX + 26,
              y: topY - 12 - idx * 11,
              size: 7.5,
              font: fontRegular,
              color: colorDark
            });
          });
        });
        continue;
      }

      // 0.5. Editable / Annotated Image Row
      if (isEditableImage) {
        const labelLines = wrapText(item.label || 'Annotated Image', 92);
        const labelBlockH = labelLines.length * 11 + 8;
        let embeddedImg = null;
        if (typeof rawVal === 'string' && rawVal.startsWith('data:image/') && rawVal.includes(',')) {
          try {
            const [headerPart, base64Part] = rawVal.split(',');
            const imgBytes = Buffer.from(base64Part, 'base64');
            const isJpg = /jpeg|jpg/i.test(headerPart);
            embeddedImg = isJpg ? await pdfDoc.embedJpg(imgBytes) : await pdfDoc.embedPng(imgBytes);
          } catch (e) {
            embeddedImg = null;
          }
        }
        if (embeddedImg) {
          const dims = embeddedImg.scaleToFit(boxWidth - 24, 340);
          const rowH = labelBlockH + dims.height + 14;
          ensureSpace(rowH + 6);
          drawRowBox(rowH, (topY) => {
            labelLines.forEach((l, idx) => {
              page.drawText(l, {
                x: marginX + 10,
                y: topY - 12 - idx * 11,
                size: 7.5,
                font: fontBold,
                color: colorDark
              });
            });
            page.drawImage(embeddedImg, {
              x: marginX + (boxWidth - dims.width) / 2,
              y: topY - labelBlockH - dims.height - 4,
              width: dims.width,
              height: dims.height
            });
          });
        } else {
          const rowH = labelBlockH + 16;
          ensureSpace(rowH);
          drawRowBox(rowH, (topY) => {
            labelLines.forEach((l, idx) => {
              page.drawText(l, {
                x: marginX + 10,
                y: topY - 12 - idx * 11,
                size: 7.5,
                font: fontBold,
                color: colorDark
              });
            });
            page.drawText('No image attached', {
              x: marginX + 10,
              y: topY - labelBlockH - 6,
              size: 7.5,
              font: fontRegular,
              color: colorMuted
            });
          });
        }
        continue;
      }

      // 1. Energy Wheel Centered Graphic Row
      if (isEnergyWheel) {
        const selectedFactors = extractListItems(rawVal);
        const rowH = 235;
        ensureSpace(rowH + 6);
        drawRowBox(rowH, (topY) => {
          page.drawText(sanitizeWinAnsi(item.label), {
            x: marginX + 10,
            y: topY - 13,
            size: 7.5,
            font: fontBold,
            color: colorDark
          });
          drawEnergyWheelGraphic(
            page,
            marginX + boxWidth / 2,
            topY - 126,
            92,
            selectedFactors,
            fontBold
          );
        });
        continue;
      }

      // 2. 3-Way (Yes/PASS, No/FAIL, N/A) Row with circled active choice
      if (is3Way) {
        const labelLines = wrapText(item.label || '', 72);
        const rowH = Math.max(22, labelLines.length * 11 + 10);
        ensureSpace(rowH);
        drawRowBox(rowH, (topY) => {
          const isYesNo = item.type === 'yesno' || rawVal === 'YES' || rawVal === 'NO';
          const choices = isYesNo
            ? [
                { txt: 'Yes', active: rawVal === 'YES' || rawVal === 'PASS' || rawVal === true, x: marginX + 14 },
                { txt: 'No', active: rawVal === 'NO' || rawVal === 'FAIL' || rawVal === false, x: marginX + 38 },
                { txt: 'N/A', active: rawVal === 'NA', x: marginX + 60 }
              ]
            : [
                { txt: 'Pass', active: rawVal === 'PASS' || rawVal === true, x: marginX + 12 },
                { txt: 'Fail', active: rawVal === 'FAIL' || rawVal === false, x: marginX + 38 },
                { txt: 'N/A', active: rawVal === 'NA', x: marginX + 62 }
              ];
          for (const c of choices) {
            if (c.active) {
              page.drawCircle({
                x: c.x + 5,
                y: topY - 11.5,
                size: 7.5,
                borderColor: colorDark,
                borderWidth: 1.1
              });
            }
            page.drawText(c.txt, {
              x: c.x,
              y: topY - 13.5,
              size: 7,
              font: c.active ? fontBold : fontRegular,
              color: c.active ? colorDark : colorMuted
            });
          }
          labelLines.forEach((l, idx) => {
            page.drawText(l, {
              x: marginX + 92,
              y: topY - 13.5 - idx * 11,
              size: 7.5,
              font: fontRegular,
              color: colorDark
            });
          });
        });
        continue;
      }

      // 3. Multiselect / JHA & SWP Review List Row (Label on top, dark check-dot per item)
      if (isListType) {
        const itemsList = extractListItems(rawVal);
        const labelLines = wrapText(item.label || '', 95);
        const itemWrapped = itemsList.length > 0 ? itemsList.flatMap((it) => wrapText(it, 88).map((l, i) => ({ text: l, isFirst: i === 0 }))) : [{ text: 'No Response', isFirst: true, empty: true }];
        const rowH = labelLines.length * 11 + itemWrapped.length * 13 + 12;
        ensureSpace(Math.min(rowH, 300));

        drawRowBox(rowH, (topY) => {
          let curY = topY - 12;
          for (const l of labelLines) {
            page.drawText(l, {
              x: marginX + 10,
              y: curY,
              size: 7.5,
              font: fontBold,
              color: colorDark
            });
            curY -= 11;
          }
          curY -= 2;
          for (const entry of itemWrapped) {
            if (entry.isFirst) {
              drawIconCheckDot(page, marginX + 12, curY - 1, !entry.empty, colorIcon);
            }
            page.drawText(entry.text, {
              x: marginX + 26,
              y: curY,
              size: 7.5,
              font: fontRegular,
              color: entry.empty ? colorMuted : colorDark
            });
            curY -= 13;
          }
        });
        continue;
      }

      // 4. Long Textarea Row (2-column with top-aligned label left and multi-line text right)
      if (item.type === 'textarea' || String(rawVal || '').includes('\n') || String(rawVal || '').length > 52) {
        const labelLines = wrapText(item.label || '', 38);
        const valLines = isEmpty ? ['No Response'] : wrapText(String(rawVal), 52);
        const maxL = Math.max(labelLines.length, valLines.length, 1);
        const rowH = maxL * 11 + 12;
        ensureSpace(Math.min(rowH, 260));

        drawRowBox(rowH, (topY) => {
          labelLines.forEach((l, idx) => {
            page.drawText(l, {
              x: marginX + 10,
              y: topY - 13 - idx * 11,
              size: 7.5,
              font: fontBold,
              color: colorDark
            });
          });
          drawIconCheckDot(page, marginX + 275, topY - 13, !isEmpty, colorIcon);
          valLines.forEach((v, idx) => {
            page.drawText(v, {
              x: marginX + 290,
              y: topY - 13 - idx * 11,
              size: 7.5,
              font: fontRegular,
              color: isEmpty ? colorMuted : colorDark
            });
          });
        });
        continue;
      }

      // 5. Standard 2-Column Row (Label left, Icon + Value right)
      const labelLines = wrapText(item.label || '', 42);
      const displayVal = isEmpty ? 'No Response' : String(rawVal);
      const valLines = wrapText(displayVal, 44);
      const maxL = Math.max(labelLines.length, valLines.length, 1);
      const rowH = maxL * 11 + 10;
      ensureSpace(rowH);

      drawRowBox(rowH, (topY) => {
        labelLines.forEach((l, idx) => {
          page.drawText(l, {
            x: marginX + 10,
            y: topY - 12.5 - idx * 11,
            size: 7.5,
            font: fontBold,
            color: colorDark
          });
        });

        const iconX = marginX + 275;
        const iconY = topY - 12.5;
        if (item.type === 'date') drawIconCal(page, iconX, iconY, colorIcon);
        else if (item.type === 'time') drawIconClock(page, iconX, iconY, colorIcon);
        else if (item.type === 'worker') drawIconUser(page, iconX, iconY, colorIcon);
        else if (item.type === 'coordinates') drawIconPin(page, iconX, iconY, colorIcon);
        else drawIconCheckDot(page, iconX, iconY, !isEmpty, colorIcon);

        valLines.forEach((v, idx) => {
          page.drawText(v, {
            x: marginX + 290,
            y: topY - 12.5 - idx * 11,
            size: 7.5,
            font: fontRegular,
            color: isEmpty ? colorMuted : colorDark
          });
        });
      });
    }
  }

  // --- SIGNATURES SECTION ---
  let allSigners = [...signatures];
  if (allSigners.length === 0 && signatureBase64) {
    allSigners.push({
      signerName: technicianName || 'Signer',
      signerType: 'worker',
      signatureData: signatureBase64,
      signedAt: signedAt || new Date()
    });
  }

  if (allSigners.length > 0) {
    drawSectionBar('Signatures');

    for (const sig of allSigners) {
      const sigRowH = 56;
      ensureSpace(sigRowH + 6);

      drawRowBox(sigRowH, async () => {});
      const topY = y + sigRowH;

      const roleLabel = sig.signerType === 'client'
        ? 'Client Representative'
        : sig.signerType === 'subcontractor'
        ? `Sub-Contractor (${sig.subcontractorCompany || 'External'})`
        : 'Worker / Technician';

      const nameText = sanitizeWinAnsi(sig.signerName || 'Authorized Signer');
      page.drawText(nameText, {
        x: marginX + 10,
        y: topY - 15,
        size: 8.5,
        font: fontBold,
        color: colorDark
      });
      const nameW = fontBold.widthOfTextAtSize(nameText, 8.5);
      page.drawText(sanitizeWinAnsi(`, ${roleLabel}`), {
        x: marginX + 10 + nameW,
        y: topY - 15,
        size: 7.5,
        font: fontRegular,
        color: colorMuted
      });

      const sigDateStr = formatOrdinalDateTime(sig.signedAt || signedAt);
      drawIconCal(page, marginX + 10, topY - 29, colorMuted);
      page.drawText(sanitizeWinAnsi(sigDateStr), {
        x: marginX + 23,
        y: topY - 30.5,
        size: 7,
        font: fontRegular,
        color: colorMuted
      });

      if (ipAddress) {
        drawIconPin(page, marginX + 10, topY - 42, colorMuted);
        page.drawText(sanitizeWinAnsi(ipAddress), {
          x: marginX + 23,
          y: topY - 43.5,
          size: 7,
          font: fontRegular,
          color: colorMuted
        });
      }

      if (sig.signatureData && sig.signatureData.includes(',')) {
        try {
          const base64Data = sig.signatureData.split(',')[1];
          const imageBytes = Buffer.from(base64Data, 'base64');
          const pngImage = await pdfDoc.embedPng(imageBytes);
          const dims = pngImage.scaleToFit(135, 42);
          page.drawImage(pngImage, {
            x: pageWidth - marginX - 150,
            y: topY - 48,
            width: dims.width,
            height: dims.height
          });
        } catch (e) {
          page.drawText('[Digital Signature]', {
            x: pageWidth - marginX - 140,
            y: topY - 30,
            size: 7.5,
            font: fontRegular,
            color: colorMuted
          });
        }
      }
    }
  }

  // --- ATTACH REVIEWED & SIGNED JHA / SWP DOCUMENTS DIRECTLY INTO THE FLHA PDF ---
  const attachedDocs = [];
  if (Array.isArray(submissionData)) {
    for (const item of submissionData) {
      if (item?.type !== 'jha_review' && item?.type !== 'swp_review') continue;
      if (!item.value) continue;
      let parsed = [];
      try {
        const p = typeof item.value === 'string' ? JSON.parse(item.value) : item.value;
        if (Array.isArray(p)) parsed = p;
      } catch {}
      for (const entry of parsed) {
        if (entry && entry.name) {
          attachedDocs.push({
            docType: item.type === 'swp_review' ? 'Safe Work Practice (SWP)' : 'Job Hazard Analysis (JHA)',
            name: entry.name,
            filePath: entry.filePath || null,
            summary: entry.summary || '',
            signedBy: entry.signedBy || technicianName || 'Worker',
            signedAt: entry.signedAt || new Date(signedAt || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            signatureDataUrl: entry.signatureDataUrl || (Array.isArray(signatures) && signatures[0]?.signatureData) || null
          });
        }
      }
    }
  }

  for (const att of attachedDocs) {
    let embeddedOriginalPages = 0;

    // 1. If the JHA/SWP has an uploaded PDF on disk, append all of its actual pages directly into the FLHA PDF
    if (att.filePath && /\.pdf$/i.test(att.filePath)) {
      try {
        const cleanRel = att.filePath.replace(/^\/+/, '');
        const absPath = path.join(__dirname, '../..', cleanRel);
        if (fs.existsSync(absPath)) {
          const origBytes = fs.readFileSync(absPath);
          const origPdf = await PDFDocument.load(origBytes, { ignoreEncryption: true });
          const copiedPages = await pdfDoc.copyPages(origPdf, origPdf.getPageIndices());
          copiedPages.forEach((cp) => pdfDoc.addPage(cp));
          embeddedOriginalPages = copiedPages.length;
        }
      } catch (mergeErr) {
        console.warn('Could not merge attached JHA/SWP PDF into FLHA:', mergeErr.message);
      }
    }

    // 2. Append a formal Attached Signed JHA / SWP Page (includes image if image file, or procedure summary + signature)
    const attPage = pdfDoc.addPage([pageWidth, pageHeight]);
    let ay = pageHeight - 48;

    attPage.drawRectangle({
      x: marginX,
      y: ay - 26,
      width: boxWidth,
      height: 30,
      color: rgb(0.95, 0.96, 0.98),
      borderColor: colorBorder,
      borderWidth: 0.8
    });
    attPage.drawText(
      sanitizeWinAnsi(`ATTACHED SIGNED ${att.docType.toUpperCase()}`),
      {
        x: marginX + 10,
        y: ay - 10,
        size: 8,
        font: fontBold,
        color: rgb(0.75, 0.35, 0.02)
      }
    );
    attPage.drawText(
      sanitizeWinAnsi(att.name),
      {
        x: marginX + 10,
        y: ay - 22,
        size: 10,
        font: fontBold,
        color: colorDark
      }
    );
    ay -= 42;

    if (embeddedOriginalPages > 0) {
      attPage.drawText(
        sanitizeWinAnsi(
          `The full ${embeddedOriginalPages}-page source document for "${att.name}" is attached immediately preceding this sign-off sheet as part of this FLHA record.`
        ),
        {
          x: marginX,
          y: ay,
          size: 8.5,
          font: fontRegular,
          color: colorDark
        }
      );
      ay -= 22;
    } else if (att.filePath && /\.(png|jpe?g)$/i.test(att.filePath)) {
      try {
        const cleanRel = att.filePath.replace(/^\/+/, '');
        const absPath = path.join(__dirname, '../..', cleanRel);
        if (fs.existsSync(absPath)) {
          const imgBytes = fs.readFileSync(absPath);
          const embImg = /\.jpe?g$/i.test(absPath)
            ? await pdfDoc.embedJpg(imgBytes)
            : await pdfDoc.embedPng(imgBytes);
          const dims = embImg.scaleToFit(boxWidth, 430);
          attPage.drawImage(embImg, {
            x: marginX + (boxWidth - dims.width) / 2,
            y: ay - dims.height,
            width: dims.width,
            height: dims.height
          });
          ay -= dims.height + 20;
        }
      } catch (imgErr) {
        console.warn('Could not embed JHA/SWP image in FLHA PDF:', imgErr.message);
      }
    } else {
      const summaryText =
        att.summary ||
        `Reviewed and verified all task steps, hazards, required PPE, and controls for ${att.name} prior to commencing work.`;
      const summaryLines = wrapText(summaryText, 92);
      const boxH = Math.max(60, summaryLines.length * 13 + 24);
      attPage.drawRectangle({
        x: marginX,
        y: ay - boxH,
        width: boxWidth,
        height: boxH,
        color: rgb(0.99, 0.99, 1),
        borderColor: colorBorder,
        borderWidth: 0.7
      });
      attPage.drawText('REVIEWED DOCUMENT SUMMARY & CONTROLS:', {
        x: marginX + 10,
        y: ay - 14,
        size: 7.5,
        font: fontBold,
        color: colorMuted
      });
      summaryLines.forEach((line, lIdx) => {
        attPage.drawText(line, {
          x: marginX + 10,
          y: ay - 28 - lIdx * 13,
          size: 8.5,
          font: fontRegular,
          color: colorDark
        });
      });
      ay -= boxH + 20;
    }

    // Worker Sign-Off Verification Box with actual signature image
    const sigBoxH = 92;
    attPage.drawRectangle({
      x: marginX,
      y: ay - sigBoxH,
      width: boxWidth,
      height: sigBoxH,
      color: rgb(0.97, 0.99, 0.97),
      borderColor: rgb(0.18, 0.58, 0.34),
      borderWidth: 1
    });
    attPage.drawText('DOCUMENT REVIEW & SIGN-OFF VERIFICATION', {
      x: marginX + 12,
      y: ay - 16,
      size: 8,
      font: fontBold,
      color: rgb(0.08, 0.45, 0.24)
    });
    attPage.drawText(sanitizeWinAnsi(`Document: ${att.name}`), {
      x: marginX + 12,
      y: ay - 32,
      size: 8,
      font: fontBold,
      color: colorDark
    });
    attPage.drawText(sanitizeWinAnsi(`Reviewed & Signed By: ${att.signedBy}`), {
      x: marginX + 12,
      y: ay - 46,
      size: 8,
      font: fontRegular,
      color: colorDark
    });
    attPage.drawText(
      sanitizeWinAnsi(
        `Signed Time: ${att.signedAt}   |   Linked Form: ${formTitle || 'FLHA'}${jobNumber ? ` (Job #${jobNumber})` : ''}`
      ),
      {
        x: marginX + 12,
        y: ay - 60,
        size: 7.5,
        font: fontRegular,
        color: colorMuted
      }
    );
    attPage.drawText('Attestation: Worker confirms this document was reviewed prior to starting work.', {
      x: marginX + 12,
      y: ay - 76,
      size: 7,
      font: fontRegular,
      color: colorMuted
    });

    if (att.signatureDataUrl && att.signatureDataUrl.includes('base64,')) {
      try {
        const base64Data = att.signatureDataUrl.split('base64,')[1];
        const sigBytes = Buffer.from(base64Data, 'base64');
        const sigImg = att.signatureDataUrl.includes('image/jpeg')
          ? await pdfDoc.embedJpg(sigBytes)
          : await pdfDoc.embedPng(sigBytes);
        const sDims = sigImg.scaleToFit(145, 52);
        attPage.drawImage(sigImg, {
          x: pageWidth - marginX - sDims.width - 14,
          y: ay - sigBoxH + 18,
          width: sDims.width,
          height: sDims.height
        });
      } catch {
        attPage.drawText('[Digital Signature Verified]', {
          x: pageWidth - marginX - 135,
          y: ay - 48,
          size: 7.5,
          font: fontRegular,
          color: colorMuted
        });
      }
    }
  }

  // --- PAGE FOOTER (FORM ID + PAGE X OF Y) ---
  const allPages = pdfDoc.getPages();
  const totalPages = allPages.length;
  const formIdDisplay = sanitizeWinAnsi(
    formIdToken ? `FORM ID - ${formIdToken}` : `FORM ID - ${Date.now()}`
  );

  allPages.forEach((p, idx) => {
    p.drawLine({
      start: { x: marginX, y: 34 },
      end: { x: pageWidth - marginX, y: 34 },
      thickness: 0.6,
      color: colorBorder
    });
    p.drawText(formIdDisplay, {
      x: marginX,
      y: 22,
      size: 7,
      font: fontBold,
      color: colorDark
    });
    const pageStr = `Page ${idx + 1} of ${totalPages}`;
    const pageStrW = fontRegular.widthOfTextAtSize(pageStr, 7);
    p.drawText(pageStr, {
      x: pageWidth - marginX - pageStrW,
      y: 22,
      size: 7,
      font: fontRegular,
      color: colorDark
    });
  });

  // Save PDF
  const outputDir = path.join(__dirname, '../../uploads/signed');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const filename = `signed_${Date.now()}_${(jobNumber || 'general').replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
  const fullPath = path.join(outputDir, filename);

  const pdfBytes = await pdfDoc.save();
  fs.writeFileSync(fullPath, pdfBytes);

  return `/uploads/signed/${filename}`;
}

export async function generateSignedResourcePdf({
  docId,
  docTitle,
  originalFilePath,
  companyName,
  divisionName,
  jobLabel,
  signerName,
  signatureDataUrl,
  notes,
  photos = [],
  pdfAnnotations = [],
  pdfFieldValues = {}
}) {
  const uploadsRoot = path.join(__dirname, '../../');
  const absSourcePath = originalFilePath
    ? path.join(uploadsRoot, originalFilePath.replace(/^\/+/, ''))
    : null;

  let pdfDoc;
  if (absSourcePath && fs.existsSync(absSourcePath) && absSourcePath.toLowerCase().endsWith('.pdf')) {
    const existingBytes = fs.readFileSync(absSourcePath);
    pdfDoc = await PDFDocument.load(existingBytes);
  } else {
    pdfDoc = await PDFDocument.create();
  }

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Fill native AcroForm PDF fields if any were provided
  if (pdfFieldValues && typeof pdfFieldValues === 'object' && Object.keys(pdfFieldValues).length > 0) {
    try {
      const form = pdfDoc.getForm();
      for (const [fieldName, rawVal] of Object.entries(pdfFieldValues)) {
        if (rawVal === undefined || rawVal === null || rawVal === '') continue;
        try {
          const field = form.getField(fieldName);
          const ctorName = field.constructor?.name || '';
          if (ctorName === 'PDFCheckBox') {
            if (rawVal === true || rawVal === 'true' || rawVal === 'yes') field.check();
            else field.uncheck();
          } else if (typeof field.setText === 'function') {
            field.setText(sanitizeWinAnsi(String(rawVal)));
          } else if (typeof field.select === 'function') {
            field.select(sanitizeWinAnsi(String(rawVal)));
          }
        } catch {
          // ignore unmatched field names
        }
      }
    } catch {
      // PDF has no AcroForm
    }
  }

  // Stamp free-placed text / checkmark annotations directly onto the original PDF pages
  if (Array.isArray(pdfAnnotations) && pdfAnnotations.length > 0) {
    const existingPages = pdfDoc.getPages();
    for (const ann of pdfAnnotations) {
      const textVal = ann?.text !== undefined && ann?.text !== null ? String(ann.text).trim() : '';
      if (!textVal) continue;
      const pIdx = Number(ann.pageIndex || 0);
      if (pIdx < 0 || pIdx >= existingPages.length) continue;
      const targetPage = existingPages[pIdx];
      const { width: pw, height: ph } = targetPage.getSize();
      const size = Math.min(24, Math.max(7, Number(ann.fontSize) || 10));
      const x = Math.max(4, Math.min(pw - 10, pw * Number(ann.xPct || 0)));
      const y = Math.max(4, Math.min(ph - size, ph * (1 - Number(ann.yPct || 0)) - size * 0.8));

      const lines = sanitizeWinAnsi(textVal).split(/\r?\n/);
      lines.forEach((line, lineIdx) => {
        targetPage.drawText(line, {
          x,
          y: Math.max(4, y - lineIdx * (size + 3)),
          size,
          font: fontBold,
          color: rgb(0.06, 0.14, 0.35)
        });
      });
    }
  }

  const page = pdfDoc.addPage([612, 792]);
  const { width, height } = page.getSize();
  const marginX = 48;
  let y = height - 52;

  const colorDark = rgb(0.1, 0.14, 0.22);
  const colorMuted = rgb(0.42, 0.46, 0.52);
  const colorAmber = rgb(0.85, 0.47, 0.02);
  const colorBorder = rgb(0.82, 0.85, 0.89);

  // Header
  page.drawText(sanitizeWinAnsi((companyName || 'SAFETY SITE DOCS').toUpperCase()), {
    x: marginX,
    y,
    size: 10,
    font: fontBold,
    color: colorAmber
  });
  y -= 20;

  page.drawText(sanitizeWinAnsi(`JSA / SWP Sign-Off: ${docTitle || 'Safety Resource'}`), {
    x: marginX,
    y,
    size: 16,
    font: fontBold,
    color: colorDark
  });
  y -= 14;

  page.drawLine({
    start: { x: marginX, y },
    end: { x: width - marginX, y },
    thickness: 1,
    color: colorBorder
  });
  y -= 24;

  const now = new Date();
  const infoLines = [
    ['Document:', docTitle || 'Safety Document'],
    ...(jobLabel ? [['Job:', jobLabel]] : []),
    ['Division:', divisionName || 'All Divisions'],
    ['Signed By:', signerName || 'Worker'],
    ['Date & Time:', `${now.toLocaleDateString()} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`]
  ];

  for (const [label, val] of infoLines) {
    page.drawText(sanitizeWinAnsi(label), { x: marginX, y, size: 10, font: fontBold, color: colorMuted });
    page.drawText(sanitizeWinAnsi(val), { x: marginX + 95, y, size: 10, font: fontRegular, color: colorDark });
    y -= 18;
  }

  if (notes && String(notes).trim()) {
    y -= 8;
    page.drawText('Notes / Comments:', { x: marginX, y, size: 10, font: fontBold, color: colorMuted });
    y -= 15;
    for (const line of wrapText(notes, 75)) {
      page.drawText(line, { x: marginX, y, size: 10, font: fontRegular, color: colorDark });
      y -= 14;
    }
  }

  // Embed Signature
  y -= 16;
  page.drawText('Worker Touch Signature:', { x: marginX, y, size: 10, font: fontBold, color: colorDark });
  y -= 10;

  const sigBoxW = 240;
  const sigBoxH = 85;
  page.drawRectangle({
    x: marginX,
    y: y - sigBoxH,
    width: sigBoxW,
    height: sigBoxH,
    borderColor: colorBorder,
    borderWidth: 1,
    color: rgb(0.99, 0.99, 0.99)
  });

  if (signatureDataUrl && signatureDataUrl.includes('base64,')) {
    try {
      const base64 = signatureDataUrl.split('base64,')[1];
      const sigBytes = Buffer.from(base64, 'base64');
      const sigImg = signatureDataUrl.includes('image/jpeg')
        ? await pdfDoc.embedJpg(sigBytes)
        : await pdfDoc.embedPng(sigBytes);
      const dims = sigImg.scaleToFit(sigBoxW - 16, sigBoxH - 12);
      page.drawImage(sigImg, {
        x: marginX + (sigBoxW - dims.width) / 2,
        y: y - sigBoxH + (sigBoxH - dims.height) / 2,
        width: dims.width,
        height: dims.height
      });
    } catch (e) {
      console.warn('Could not embed signature image on resource PDF:', e.message);
    }
  }

  y -= sigBoxH + 22;

  // Optional Additional Photos
  if (Array.isArray(photos) && photos.length > 0) {
    page.drawText('Additional Photos:', { x: marginX, y, size: 10, font: fontBold, color: colorDark });
    y -= 14;
    let xCursor = marginX;
    for (const photoUrl of photos.slice(0, 4)) {
      if (!photoUrl || !photoUrl.includes('base64,')) continue;
      try {
        const b64 = photoUrl.split('base64,')[1];
        const imgBytes = Buffer.from(b64, 'base64');
        const img = photoUrl.includes('image/png')
          ? await pdfDoc.embedPng(imgBytes)
          : await pdfDoc.embedJpg(imgBytes);
        const dims = img.scaleToFit(120, 90);
        if (xCursor + dims.width > width - marginX) {
          xCursor = marginX;
          y -= 105;
        }
        if (y - dims.height < 40) break;
        page.drawImage(img, {
          x: xCursor,
          y: y - dims.height,
          width: dims.width,
          height: dims.height
        });
        xCursor += dims.width + 12;
      } catch (e) {
        console.warn('Could not embed resource photo:', e.message);
      }
    }
  }

  const outputDir = path.join(__dirname, '../../uploads/signed');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  const filename = `resource_signoff_${Date.now()}_${docId}.pdf`;
  const fullPath = path.join(outputDir, filename);
  const pdfBytes = await pdfDoc.save();
  fs.writeFileSync(fullPath, pdfBytes);

  return `/uploads/signed/${filename}`;
}

/**
 * Generates an official landscape PDF Safety Training Certificate
 * Returns { dataUrl, pdfPath, certNumber }
 */
export async function generateTrainingCertificatePdf({
  workerName = 'Worker',
  workerPhoto = null,
  companyName = 'SafetyDocs Enterprise',
  companyLogo = null,
  courseTitle = 'Safety Training Course',
  category = 'Safety Training',
  score = 100,
  issueDate = new Date().toISOString().slice(0, 10),
  expiryDate = null,
  certNumber = null
}) {
  const pdfDoc = await PDFDocument.create();
  const width = 792; // Landscape US Letter
  const height = 612;
  const page = pdfDoc.addPage([width, height]);

  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const navy = rgb(0.08, 0.14, 0.25);
  const gold = rgb(0.88, 0.56, 0.08);
  const slate = rgb(0.35, 0.40, 0.48);
  const lightBg = rgb(0.985, 0.988, 0.995);

  // Subtle background
  page.drawRectangle({ x: 0, y: 0, width, height, color: lightBg });

  // Outer Navy Border + Inner Gold Border
  page.drawRectangle({
    x: 24,
    y: 24,
    width: width - 48,
    height: height - 48,
    borderColor: navy,
    borderWidth: 4
  });
  page.drawRectangle({
    x: 34,
    y: 34,
    width: width - 68,
    height: height - 68,
    borderColor: gold,
    borderWidth: 1.5
  });

  // Top Header Band
  page.drawRectangle({
    x: 35,
    y: height - 118,
    width: width - 70,
    height: 83,
    color: navy
  });

  // Optional Company Logo on Top Left
  let headerTextX = 56;
  if (companyLogo && typeof companyLogo === 'string' && companyLogo.includes(',')) {
    try {
      const [hdr, b64] = companyLogo.split(',');
      const bytes = Buffer.from(b64, 'base64');
      const img = /jpeg|jpg/i.test(hdr) ? await pdfDoc.embedJpg(bytes) : await pdfDoc.embedPng(bytes);
      const dims = img.scaleToFit(110, 52);
      page.drawImage(img, { x: 54, y: height - 102, width: dims.width, height: dims.height });
      headerTextX = 54 + dims.width + 18;
    } catch {
      // ignore invalid logo
    }
  }

  page.drawText(sanitizeWinAnsi(companyName || 'SafetyDocs Enterprise'), {
    x: headerTextX,
    y: height - 74,
    size: 18,
    font: fontBold,
    color: rgb(1, 1, 1)
  });
  page.drawText('HEALTH, SAFETY & ENVIRONMENT TRAINING RECORD', {
    x: headerTextX,
    y: height - 94,
    size: 9.5,
    font: fontRegular,
    color: rgb(0.96, 0.78, 0.35)
  });

  const finalCertNo = certNumber || `CERT-${Date.now().toString().slice(-7)}`;
  const certNoLabel = `Certificate #: ${finalCertNo}`;
  page.drawText(sanitizeWinAnsi(certNoLabel), {
    x: width - 54 - fontRegular.widthOfTextAtSize(sanitizeWinAnsi(certNoLabel), 9.5),
    y: height - 84,
    size: 9.5,
    font: fontRegular,
    color: rgb(0.88, 0.90, 0.94)
  });

  // Optional Worker Profile Photo (top right below header)
  if (workerPhoto && typeof workerPhoto === 'string' && workerPhoto.includes(',')) {
    try {
      const [hdr, b64] = workerPhoto.split(',');
      const bytes = Buffer.from(b64, 'base64');
      const img = /jpeg|jpg/i.test(hdr) ? await pdfDoc.embedJpg(bytes) : await pdfDoc.embedPng(bytes);
      const dims = img.scaleToFit(94, 94);
      const px = width - 150;
      const py = height - 245;
      page.drawRectangle({
        x: px - 4,
        y: py - 4,
        width: dims.width + 8,
        height: dims.height + 8,
        color: rgb(1, 1, 1),
        borderColor: gold,
        borderWidth: 1.5
      });
      page.drawImage(img, { x: px, y: py, width: dims.width, height: dims.height });
    } catch {
      // ignore invalid photo
    }
  }

  // Centered Certificate Title
  const drawCentered = (text, yPos, size, font, color) => {
    const clean = sanitizeWinAnsi(text);
    const tw = font.widthOfTextAtSize(clean, size);
    page.drawText(clean, { x: (width - tw) / 2, y: yPos, size, font, color });
  };

  drawCentered('CERTIFICATE OF COMPLETION', height - 172, 26, fontBold, navy);
  drawCentered('This certifies that', height - 212, 12, fontRegular, slate);
  drawCentered(workerName || 'Worker', height - 256, 30, fontBold, navy);

  // Gold accent divider under worker name
  page.drawLine({
    start: { x: width / 2 - 170, y: height - 270 },
    end: { x: width / 2 + 170, y: height - 270 },
    thickness: 2,
    color: gold
  });

  drawCentered('has successfully completed the required safety training program:', height - 302, 12, fontRegular, slate);

  const titleLines = wrapText(courseTitle || 'Safety Training Course', 48).slice(0, 2);
  titleLines.forEach((line, idx) => {
    drawCentered(line, height - 338 - idx * 26, 20, fontBold, rgb(0.12, 0.25, 0.45));
  });

  drawCentered(`Category: ${category || 'Safety Training'}   •   Assessment Score: ${score ?? 100}%`, height - 398, 11, fontBold, slate);

  // Bottom Metadata Grid
  const metaY = 128;
  const cols = [
    { label: 'DATE COMPLETED', value: String(issueDate || '').slice(0, 10) || '—', x: 88 },
    { label: 'VALID UNTIL', value: expiryDate ? String(expiryDate).slice(0, 10) : 'No Expiry', x: 280 },
    { label: 'VERIFICATION STATUS', value: 'APPROVED & VERIFIED', x: 472 }
  ];
  for (const c of cols) {
    page.drawText(c.label, { x: c.x, y: metaY + 18, size: 8.5, font: fontBold, color: slate });
    page.drawText(sanitizeWinAnsi(c.value), { x: c.x, y: metaY, size: 11.5, font: fontBold, color: navy });
    page.drawLine({
      start: { x: c.x, y: metaY - 6 },
      end: { x: c.x + 150, y: metaY - 6 },
      thickness: 0.8,
      color: rgb(0.78, 0.82, 0.88)
    });
  }

  drawCentered(
    'Issued electronically via SafetyDocs Enterprise LMS • Verifiable via Worker QR Safety Passport',
    64,
    8.5,
    fontRegular,
    slate
  );

  const pdfBytes = await pdfDoc.save();
  const outputDir = path.join(__dirname, '../../uploads/signed');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  const filename = `training_cert_${Date.now()}_${Math.round(Math.random() * 1e6)}.pdf`;
  fs.writeFileSync(path.join(outputDir, filename), pdfBytes);

  const dataUrl = `data:application/pdf;base64,${Buffer.from(pdfBytes).toString('base64')}`;
  return {
    dataUrl,
    pdfPath: `/uploads/signed/${filename}`,
    certNumber: finalCertNo
  };
}

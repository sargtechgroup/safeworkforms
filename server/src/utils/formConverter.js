import mammoth from 'mammoth';
import { PDFDocument, PDFCheckBox, PDFDropdown, PDFOptionList, PDFRadioGroup, PDFTextField } from 'pdf-lib';
import { PDFParse } from 'pdf-parse';

/**
 * Infer field type from label text
 */
function inferFieldType(label, hint = '') {
  const lower = `${label} ${hint}`.toLowerCase();

  if (/\b(pass\s*\/\s*fail|yes\s*\/\s*no|y\s*\/\s*n|ok\s*\/\s*def|safe\s*\/\s*unsafe|n\/a)\b/.test(lower)) {
    return '3way';
  }
  if (/\b(date|dob)\b/.test(lower) && !/\b(update|candidate)\b/.test(lower)) {
    return 'date';
  }
  if (/\b(time|hour)\b/.test(lower) && !/\b(timeline|anytime|overtime)\b/.test(lower)) {
    return 'time';
  }
  if (/\b(worker|foreman|supervisor|inspector|driver|operator|tester|employee|technician|crew lead|completed by|conducted by)\b/.test(lower)) {
    return 'worker';
  }
  if (/\b(comment|comments|note|notes|remark|remarks|description|details|corrective action|precaution|precautions|observation|observations|hazard|hazards|summary|explain)\b/.test(lower)) {
    return 'textarea';
  }
  return 'text';
}

/**
 * Clean a raw label string (remove trailing colons, underscores, brackets, bullet prefixes)
 */
function cleanLabel(raw) {
  return raw
    .replace(/^[\s•\-\*\[\]☐□☑✓✔○●]+/, '')
    .replace(/^\d+[\.\)]\s+/, '')
    .replace(/[:_\.\s]+$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Check if a line looks like a section heading
 */
function isSectionHeading(line) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length < 3 || trimmed.length > 75) return false;
  if (/^(section|part)\s+[a-z0-9]+[:\-\s]/i.test(trimmed)) return true;
  // ALL CAPS heading without underscores or trailing colon
  const lettersOnly = trimmed.replace(/[^a-zA-Z]/g, '');
  if (lettersOnly.length >= 4 && trimmed === trimmed.toUpperCase() && !trimmed.includes('___') && !trimmed.endsWith(':')) {
    return true;
  }
  return false;
}

/**
 * Parse inline options like "Hazard Level: (Low / Medium / High)" or "[ ] Gas [ ] Electric [ ] Diesel"
 */
function extractInlineOptions(line) {
  // Pattern 1: [ ] Opt1  [ ] Opt2  [ ] Opt3
  const boxMatches = [...line.matchAll(/(?:\[\s*\]|☐|□|○)\s*([A-Za-z0-9\s\/&-]{2,30}?)(?=\s*(?:\[\s*\]|☐|□|○|$))/g)];
  if (boxMatches.length >= 2) {
    const opts = boxMatches.map((m) => m[1].trim()).filter(Boolean);
    const prefixMatch = line.match(/^([^:]+):/);
    return {
      label: prefixMatch ? cleanLabel(prefixMatch[1]) : 'Select Option',
      options: opts
    };
  }

  // Pattern 2: Label: (Opt1 / Opt2 / Opt3) or Label (Opt1, Opt2, Opt3)
  const parenMatch = line.match(/^([^:(]+)[:\s]*\(([^)]+)\)\s*$/);
  if (parenMatch) {
    const rawOpts = parenMatch[2].split(/[\/,|]/).map((s) => s.trim()).filter(Boolean);
    if (rawOpts.length >= 2 && rawOpts.length <= 8) {
      // If it's just Pass/Fail/NA or Yes/No, treat as 3way
      const joined = rawOpts.join(' ').toLowerCase();
      if (/^(pass|yes|ok).*(fail|no)/.test(joined)) {
        return { label: cleanLabel(parenMatch[1]), is3Way: true };
      }
      return {
        label: cleanLabel(parenMatch[1]),
        options: rawOpts
      };
    }
  }

  return null;
}

/**
 * Convert an array of structured text/table lines into Safety Site Docs form fields
 */
function parseLinesToForm(lines, fallbackTitle = 'Imported Safety Form') {
  const cleanedLines = lines
    .map((l) => l.replace(/\r/g, '').trim())
    .filter((l) => {
      if (!l) return false;
      // Skip PDF page footers
      if (/^--\s*\d+\s+of\s+\d+\s*--$/i.test(l)) return false;
      if (/^page\s+\d+(\s+of\s+\d+)?$/i.test(l)) return false;
      return true;
    });

  let title = fallbackTitle;
  let startIdx = 0;

  if (cleanedLines.length > 0) {
    const first = cleanedLines[0];
    if (first.length <= 90 && !first.includes('___') && !/^(\[|☐|□)/.test(first)) {
      title = cleanLabel(first) || fallbackTitle;
      startIdx = 1;
    }
  }

  let currentSection = 'General Information';
  let requiresSignature = false;
  const fields = [];
  const seenLabels = new Set();

  const addField = (field) => {
    const label = cleanLabel(field.label);
    if (!label || label.length < 2) return;
    const key = `${currentSection}::${label.toLowerCase()}`;
    if (seenLabels.has(key)) return;
    seenLabels.add(key);

    fields.push({
      id: `f_${fields.length + 1}`,
      section: currentSection,
      type: field.type || 'text',
      label,
      required: field.required ?? false,
      ...(field.options ? { options: field.options } : {})
    });
  };

  for (let i = startIdx; i < cleanedLines.length; i++) {
    const line = cleanedLines[i];

    // Check for signature references
    if (/\b(signature|sign here|signed by)\b/i.test(line) && line.length < 80) {
      requiresSignature = true;
      // If the line also asks for Printed Name, keep a worker field
      if (/\b(printed name|print name|name)\b/i.test(line)) {
        addField({ type: 'worker', label: 'Signer / Worker Name', required: true });
      }
      continue;
    }

    // Section headings
    if (isSectionHeading(line)) {
      currentSection = line.replace(/[:\-]+$/, '').trim();
      // Normalize ALL CAPS to Title Case for cleaner UI
      if (currentSection === currentSection.toUpperCase()) {
        currentSection = currentSection
          .toLowerCase()
          .replace(/\b\w/g, (c) => c.toUpperCase());
      }
      continue;
    }

    // Split multi-column lines like "Date: ______   Job Number: ______"
    const multiParts = line.split(/(?:\s{3,}|\t+|(?<=_{2,})\s+)/).map((p) => p.trim()).filter(Boolean);
    if (multiParts.length > 1 && multiParts.every((p) => p.includes(':') || p.includes('___'))) {
      for (const part of multiParts) {
        const lbl = cleanLabel(part);
        if (lbl && !/^_+$/.test(lbl)) {
          addField({ type: inferFieldType(lbl), label: lbl });
        }
      }
      continue;
    }

    // Inline options / radio / select
    const inlineOpts = extractInlineOptions(line);
    if (inlineOpts) {
      if (inlineOpts.is3Way) {
        addField({ type: '3way', label: inlineOpts.label });
      } else {
        addField({ type: 'select', label: inlineOpts.label, options: inlineOpts.options });
      }
      continue;
    }

    // Checklist items: [ ], ☐, □, ☑, •, -, *, or numbered items
    if (/^(\[\s*\]|☐|□|☑|✓|✔|•|\*|\-\s*\[\s*\])/.test(line)) {
      const lbl = cleanLabel(line);
      if (lbl) {
        addField({ type: '3way', label: lbl });
      }
      continue;
    }

    // Numbered checklist item (e.g. "1. Brakes and tires inspected")
    if (/^\d{1,2}[\.\)]\s+\S+/.test(line)) {
      const lbl = cleanLabel(line);
      if (lbl) {
        const type = line.includes('___') || line.endsWith(':') ? inferFieldType(lbl) : '3way';
        addField({ type, label: lbl });
      }
      continue;
    }

    // Key-value fill-in lines: "Client Name: ______" or "Monitor ID:"
    if (line.includes(':') || /_{3,}/.test(line)) {
      const colonIdx = line.indexOf(':');
      if (colonIdx > 0 && colonIdx < 60) {
        const rawKey = line.slice(0, colonIdx);
        const rawVal = line.slice(colonIdx + 1).trim();
        const lbl = cleanLabel(rawKey);
        if (lbl) {
          // If value part is empty or underscores, it's definitely a field
          if (!rawVal || /^_+$/.test(rawVal) || rawVal.length < 40) {
            addField({ type: inferFieldType(lbl, rawVal), label: lbl });
            continue;
          }
        }
      } else if (/_{3,}/.test(line)) {
        const lbl = cleanLabel(line.replace(/_{3,}/g, ''));
        if (lbl) {
          addField({ type: inferFieldType(lbl), label: lbl });
          continue;
        }
      }
    }

    // Short standalone question ending with '?'
    if (line.endsWith('?') && line.length <= 120) {
      addField({ type: '3way', label: cleanLabel(line) });
    }
  }

  // Fallback if no fields were detected
  if (fields.length === 0 && cleanedLines.length > 1) {
    cleanedLines.slice(1, 25).forEach((line) => {
      const lbl = cleanLabel(line);
      if (lbl && lbl.length >= 3 && lbl.length <= 120) {
        addField({ type: inferFieldType(lbl), label: lbl });
      }
    });
  }

  return {
    title,
    description: `Imported from ${fallbackTitle}`,
    requiresSignature: requiresSignature || true,
    fields
  };
}

/**
 * Convert an uploaded PDF buffer to Safety Site Docs form schema
 */
export async function convertPdfToForm(buffer, originalName = 'Imported PDF Form') {
  const baseTitle = originalName.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
  let extractedText = '';
  let acroFields = [];

  // 1. Try inspecting AcroForm fields via pdf-lib
  try {
    const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
    const form = pdfDoc.getForm();
    const rawFields = form.getFields();

    if (rawFields && rawFields.length > 0) {
      acroFields = rawFields.map((f, idx) => {
        const rawName = f.getName() || `Field ${idx + 1}`;
        const label = cleanLabel(rawName.replace(/[_-]+/g, ' '));

        if (f instanceof PDFCheckBox) {
          return { id: `f_${idx + 1}`, section: 'Imported PDF Fields', type: '3way', label, required: false };
        }
        if (f instanceof PDFDropdown || f instanceof PDFOptionList || f instanceof PDFRadioGroup) {
          let options = [];
          try {
            options = f.getOptions();
          } catch (e) {}
          return {
            id: `f_${idx + 1}`,
            section: 'Imported PDF Fields',
            type: 'select',
            label,
            options: options.length > 0 ? options : ['Option 1', 'Option 2'],
            required: false
          };
        }
        if (f instanceof PDFTextField) {
          return {
            id: `f_${idx + 1}`,
            section: 'Imported PDF Fields',
            type: inferFieldType(label),
            label,
            required: false
          };
        }
        return {
          id: `f_${idx + 1}`,
          section: 'Imported PDF Fields',
          type: inferFieldType(label),
          label,
          required: false
        };
      });
    }
  } catch (err) {
    console.warn('[FormConverter] AcroForm check skipped:', err.message);
  }

  // 2. Extract raw text using pdf-parse v2
  const parser = new PDFParse({ data: buffer, verbosity: 0 });
  try {
    const textResult = await parser.getText();
    extractedText = textResult?.text || '';
  } finally {
    await parser.destroy?.().catch(() => {});
  }

  const lines = extractedText.split('\n');
  const parsedFromText = parseLinesToForm(lines, baseTitle);

  // If the PDF had AcroForm fields, prefer them (while keeping the detected title)
  if (acroFields.length > 0) {
    return {
      sourceType: 'pdf-acroform',
      title: parsedFromText.title || baseTitle,
      description: `Converted from fillable PDF (${originalName})`,
      requiresSignature: true,
      fields: acroFields,
      stats: { totalFields: acroFields.length, pagesTextLength: extractedText.length }
    };
  }

  return {
    sourceType: 'pdf-text',
    ...parsedFromText,
    description: `Converted from PDF (${originalName})`,
    stats: { totalFields: parsedFromText.fields.length, pagesTextLength: extractedText.length }
  };
}

/**
 * Convert an uploaded Word (.docx) buffer to Safety Site Docs form schema
 */
export async function convertWordToForm(buffer, originalName = 'Imported Word Form') {
  const baseTitle = originalName.replace(/\.docx?$/i, '').replace(/[_-]+/g, ' ').trim();

  const [rawRes, htmlRes] = await Promise.all([
    mammoth.extractRawText({ buffer }),
    mammoth.convertToHtml({ buffer })
  ]);

  const html = htmlRes?.value || '';
  const rawText = rawRes?.value || '';

  // Extract structured lines from HTML tags (headings, table rows, paragraphs, list items)
  const structuredLines = [];
  const blockMatches = html.matchAll(/<(h[1-6]|p|li|tr)[^>]*>([\s\S]*?)<\/\1>/gi);

  for (const match of blockMatches) {
    const tag = match[1].toLowerCase();
    let inner = match[2];

    if (tag === 'tr') {
      // Join table cells with tab so multi-column rows parse cleanly
      const cells = [...inner.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)]
        .map((c) => c[1].replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim())
        .filter(Boolean);
      if (cells.length > 0) {
        // If row has 2+ cells and looks like [Question, Pass/Fail/NA or empty box]
        if (cells.length >= 2 && /^(pass|fail|yes|no|y\/n|n\/a|ok|\[\s*\]|☐|□)+$/i.test(cells[cells.length - 1])) {
          structuredLines.push(`☐ ${cells[0]}`);
        } else {
          structuredLines.push(cells.join('\t'));
        }
      }
      continue;
    }

    const text = inner
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .trim();

    if (!text) continue;

    if (tag.startsWith('h') && structuredLines.length > 0) {
      // Mark headings as uppercase so parseLinesToForm detects them as sections
      structuredLines.push(text.toUpperCase());
    } else if (tag === 'li') {
      structuredLines.push(`☐ ${text}`);
    } else {
      text.split('\n').forEach((l) => {
        if (l.trim()) structuredLines.push(l.trim());
      });
    }
  }

  const linesToParse = structuredLines.length > 0 ? structuredLines : rawText.split('\n');
  const parsed = parseLinesToForm(linesToParse, baseTitle);

  return {
    sourceType: 'word-docx',
    ...parsed,
    description: `Converted from Word document (${originalName})`,
    stats: { totalFields: parsed.fields.length, textLength: rawText.length }
  };
}

import JSZip from 'jszip';
import DOMPurify from 'dompurify';
import mammoth from 'mammoth';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle
} from 'docx';

export const MAX_DOCX_BYTES = 20 * 1024 * 1024; // 20 MB

/**
 * Validate uploaded Word / document file before processing.
 */
export async function validateImportFile(file) {
  if (!file) return { ok: false, error: 'No file selected.' };
  if (file.size > MAX_DOCX_BYTES) {
    return { ok: false, error: `File exceeds the 20 MB safety limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).` };
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.docm')) {
    return { ok: false, error: 'Macro-enabled Word files (.docm) are blocked for security.' };
  }

  if (lower.endsWith('.docx')) {
    try {
      const zip = await JSZip.loadAsync(file);
      if (zip.file('word/vbaProject.bin')) {
        return { ok: false, error: 'Embedded VBA macros detected (vbaProject.bin). File rejected for security.' };
      }
    } catch {
      return { ok: false, error: 'Invalid or corrupted .docx archive.' };
    }
  }

  return { ok: true };
}

/**
 * Inspect .docx XML for features that cannot be mapped 1:1 into ProseMirror/TipTap.
 */
export async function analyzeDocxFidelity(fileOrBuffer) {
  const warnings = [];
  const stats = {
    hasTables: false,
    hasImages: false,
    hasLists: false,
    hasHeadersFooters: false,
    hasTrackedChanges: false
  };

  try {
    const zip = await JSZip.loadAsync(fileOrBuffer);
    const docXml = (await zip.file('word/document.xml')?.async('string')) || '';

    if (docXml.includes('<w:tbl')) stats.hasTables = true;
    if (docXml.includes('<w:numPr')) stats.hasLists = true;
    if (docXml.includes('<w:drawing') || docXml.includes('<w:pict')) stats.hasImages = true;

    const headerFiles = Object.keys(zip.files).filter(k => /^word\/(header|footer)\d*\.xml$/i.test(k));
    if (headerFiles.length > 0) {
      stats.hasHeadersFooters = true;
      warnings.push({
        type: 'headers_footers',
        severity: 'warning',
        label: 'Headers & Footers',
        detail: `${headerFiles.length} header/footer XML part(s) detected. TipTap displays chapter letterhead headers instead; original headers remain intact in the preserved .docx.`
      });
    }

    if (docXml.includes('<w:txbxContent')) {
      warnings.push({
        type: 'text_boxes',
        severity: 'warning',
        label: 'Text Boxes',
        detail: 'Floating text boxes were flattened into inline paragraphs.'
      });
    }

    if (Object.keys(zip.files).some(k => k.startsWith('word/diagrams/')) || docXml.includes('dgm:')) {
      warnings.push({
        type: 'smartart',
        severity: 'error',
        label: 'SmartArt Diagrams',
        detail: 'SmartArt graphics cannot be edited natively in TipTap; view Original mode for exact layout.'
      });
    }

    if (Object.keys(zip.files).some(k => k.startsWith('word/charts/')) || docXml.includes('c:chart')) {
      warnings.push({
        type: 'charts',
        severity: 'error',
        label: 'Embedded Charts',
        detail: 'Word charts are not editable in TipTap; original file preserves them.'
      });
    }

    if (docXml.includes('<m:oMath')) {
      warnings.push({
        type: 'equations',
        severity: 'warning',
        label: 'Math Equations',
        detail: 'OMML equations may appear as plain text in Editable mode.'
      });
    }

    if (docXml.includes('<w:cols') && /w:num="[2-9]"/.test(docXml)) {
      warnings.push({
        type: 'columns',
        severity: 'warning',
        label: 'Multi-column Layout',
        detail: 'Multi-column sections are linearized to single-column flow in Editable mode.'
      });
    }

    if (docXml.includes('<w:ins') || docXml.includes('<w:del')) {
      stats.hasTrackedChanges = true;
      warnings.push({
        type: 'tracked_changes',
        severity: 'warning',
        label: 'Tracked Changes',
        detail: 'Word revisions (w:ins / w:del) were detected; review before publishing.'
      });
    }

    const fontMatches = docXml.match(/w:ascii="([^"]+)"/g) || [];
    const uniqueFonts = [...new Set(fontMatches.map(m => m.replace(/w:ascii="|"/g, '')))];
    if (uniqueFonts.some(f => !['Calibri', 'Arial', 'Times New Roman', 'Inter', 'Georgia'].includes(f))) {
      warnings.push({
        type: 'custom_fonts',
        severity: 'info',
        label: 'Custom Fonts',
        detail: `Custom fonts (${uniqueFonts.slice(0, 4).join(', ')}) may fall back to system/Inter fonts.`
      });
    }
  } catch (err) {
    warnings.push({
      type: 'inspection_error',
      severity: 'warning',
      label: 'Partial Inspection',
      detail: 'Could not inspect all OOXML parts.'
    });
  }

  return {
    isExact: warnings.length === 0,
    warningCount: warnings.length,
    warnings,
    stats
  };
}

const MAMMOTH_STYLE_MAP = [
  "p[style-name='Title'] => h1:fresh",
  "p[style-name='Subtitle'] => h2:fresh",
  "p[style-name='Heading 1'] => h1:fresh",
  "p[style-name='Heading 2'] => h2:fresh",
  "p[style-name='Heading 3'] => h3:fresh",
  "p[style-name='Heading 4'] => h4:fresh",
  "p[style-name='Heading 5'] => h5:fresh",
  "p[style-name='Heading 6'] => h6:fresh",
  "p[style-name='Quote'] => blockquote:fresh",
  "p[style-name='Intense Quote'] => blockquote:fresh",
  "p[style-name='Code'] => pre:fresh",
  "p[style-name='AlignCenter'] => p.cq-align-center:fresh",
  "p[style-name='AlignRight'] => p.cq-align-right:fresh",
  "p[style-name='AlignJustify'] => p.cq-align-justify:fresh",
  "r[style-name='Strong'] => strong",
  "r[style-name='Emphasis'] => em",
  "u => u",
  "strike => s"
];

function preserveDocxParagraphAlignment(document) {
  if (!document || !Array.isArray(document.children)) return document;
  const mapEl = (el) => {
    if (!el || typeof el !== 'object') return el;
    const next = { ...el };
    if (next.type === 'paragraph' && next.alignment && !next.styleName) {
      if (next.alignment === 'center') next.styleName = 'AlignCenter';
      else if (next.alignment === 'right') next.styleName = 'AlignRight';
      else if (next.alignment === 'both' || next.alignment === 'justify') next.styleName = 'AlignJustify';
    }
    if (Array.isArray(next.children)) {
      next.children = next.children.map(mapEl);
    }
    return next;
  };
  return { ...document, children: document.children.map(mapEl) };
}

/**
 * Import .docx (or .txt/.md/.html/.rtf/.odt best-effort) -> sanitized HTML + Fidelity Report.
 */
export async function importWordOrTextFile(file) {
  const validation = await validateImportFile(file);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const lower = file.name.toLowerCase();

  if (lower.endsWith('.docx')) {
    const arrayBuffer = await file.arrayBuffer();
    const fidelityReport = await analyzeDocxFidelity(arrayBuffer);

    const result = await mammoth.convertToHtml(
      { arrayBuffer },
      {
        styleMap: MAMMOTH_STYLE_MAP,
        transformDocument: mammoth.transforms.paragraph(preserveDocxParagraphAlignment),
        includeDefaultStyleMap: true,
        convertImage: mammoth.images.imgElement((image) =>
          image.read('base64').then((imageBuffer) => ({
            src: `data:${image.contentType};base64,${imageBuffer}`
          }))
        )
      }
    );

    const alignedHtml = String(result.value || '<p></p>')
      .replace(/<p class="cq-align-center">/g, '<p style="text-align: center">')
      .replace(/<p class="cq-align-right">/g, '<p style="text-align: right">')
      .replace(/<p class="cq-align-justify">/g, '<p style="text-align: justify">');

    const cleanHtml = DOMPurify.sanitize(alignedHtml, {
      USE_PROFILES: { html: true },
      ADD_ATTR: ['colspan', 'rowspan', 'style', 'align', 'width', 'height'],
      ALLOW_DATA_ATTR: true
    });

    const mammothMessages = (result.messages || []).map(m => ({
      type: 'mammoth',
      severity: m.type === 'error' ? 'error' : 'info',
      label: 'Conversion Note',
      detail: m.message
    }));

    return {
      format: 'docx',
      html: cleanHtml,
      arrayBuffer,
      fidelityReport: {
        ...fidelityReport,
        warnings: [...fidelityReport.warnings, ...mammothMessages]
      }
    };
  }

  if (lower.endsWith('.txt') || lower.endsWith('.md')) {
    const raw = await file.text();
    const escaped = raw
      .split(/\r?\n\r?\n/)
      .map(block => {
        if (lower.endsWith('.md') && block.startsWith('# ')) return `<h1>${DOMPurify.sanitize(block.slice(2))}</h1>`;
        if (lower.endsWith('.md') && block.startsWith('## ')) return `<h2>${DOMPurify.sanitize(block.slice(3))}</h2>`;
        return `<p>${DOMPurify.sanitize(block).replace(/\r?\n/g, '<br/>')}</p>`;
      })
      .join('');
    return {
      format: lower.endsWith('.md') ? 'md' : 'txt',
      html: escaped || '<p></p>',
      arrayBuffer: null,
      fidelityReport: { isExact: true, warningCount: 0, warnings: [], stats: {} }
    };
  }

  if (lower.endsWith('.rtf')) {
    const raw = await file.text();
    // Strip basic RTF control words cleanly
    const plain = raw
      .replace(/\{\\[^{}]+\}/g, '')
      .replace(/\\[a-z]+\d*\s?/gi, ' ')
      .replace(/[{}]/g, '')
      .trim();
    const html = `<p>${DOMPurify.sanitize(plain).replace(/\s{2,}/g, ' ')}</p>`;
    return {
      format: 'rtf',
      html,
      arrayBuffer: null,
      fidelityReport: {
        isExact: false,
        warningCount: 1,
        warnings: [{ type: 'rtf', severity: 'warning', label: 'RTF Conversion', detail: 'Converted RTF text; complex RTF tables/styles are simplified.' }],
        stats: {}
      }
    };
  }

  if (lower.endsWith('.odt')) {
    try {
      const zip = await JSZip.loadAsync(file);
      const contentXml = await zip.file('content.xml')?.async('string');
      if (!contentXml) throw new Error('Missing content.xml');
      const textOnly = contentXml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      return {
        format: 'odt',
        html: `<p>${DOMPurify.sanitize(textOnly)}</p>`,
        arrayBuffer: null,
        fidelityReport: {
          isExact: false,
          warningCount: 1,
          warnings: [{ type: 'odt', severity: 'warning', label: 'ODT Text Import', detail: 'Extracted text from OpenDocument (.odt); styling simplified.' }],
          stats: {}
        }
      };
    } catch {
      throw new Error('Could not parse .odt archive. Please export as .docx from LibreOffice and re-upload.');
    }
  }

  if (lower.endsWith('.doc')) {
    throw new Error('Legacy binary .doc format cannot be parsed directly in the browser. Please save as .docx in Word/LibreOffice first.');
  }

  throw new Error('Unsupported file type. Supported formats: .docx, .txt, .md, .rtf, .odt');
}

function mapHeadingLevel(level) {
  const map = {
    1: HeadingLevel.HEADING_1,
    2: HeadingLevel.HEADING_2,
    3: HeadingLevel.HEADING_3,
    4: HeadingLevel.HEADING_4,
    5: HeadingLevel.HEADING_5,
    6: HeadingLevel.HEADING_6
  };
  return map[level] || HeadingLevel.HEADING_1;
}

function mapAlignment(align) {
  if (align === 'center') return AlignmentType.CENTER;
  if (align === 'right') return AlignmentType.RIGHT;
  if (align === 'justify') return AlignmentType.JUSTIFIED;
  return AlignmentType.LEFT;
}

function extractTextRuns(node) {
  if (!node) return [];
  if (node.type === 'text') {
    const marks = node.marks || [];
    const bold = marks.some(m => m.type === 'bold');
    const italics = marks.some(m => m.type === 'italic');
    const underline = marks.some(m => m.type === 'underline') ? {} : undefined;
    const strike = marks.some(m => m.type === 'strike');
    const subScript = marks.some(m => m.type === 'subscript');
    const superScript = marks.some(m => m.type === 'superscript');
    const colorMark = marks.find(m => m.type === 'textStyle' && m.attrs?.color);

    return [
      new TextRun({
        text: node.text || '',
        bold,
        italics,
        underline,
        strike,
        subScript,
        superScript,
        color: colorMark?.attrs?.color ? colorMark.attrs.color.replace('#', '') : undefined
      })
    ];
  }
  if (node.type === 'hardBreak') {
    return [new TextRun({ break: 1 })];
  }
  if (Array.isArray(node.content)) {
    return node.content.flatMap(extractTextRuns);
  }
  return [];
}

function tiptapNodeToDocxBlocks(node) {
  if (!node) return [];

  switch (node.type) {
    case 'heading':
      return [
        new Paragraph({
          heading: mapHeadingLevel(node.attrs?.level || 1),
          alignment: mapAlignment(node.attrs?.textAlign),
          children: extractTextRuns(node)
        })
      ];

    case 'paragraph':
      return [
        new Paragraph({
          alignment: mapAlignment(node.attrs?.textAlign),
          children: extractTextRuns(node)
        })
      ];

    case 'blockquote':
      return (node.content || []).flatMap(child =>
        new Paragraph({
          indent: { left: 720 },
          children: extractTextRuns(child)
        })
      );

    case 'codeBlock':
      return [
        new Paragraph({
          children: [
            new TextRun({
              text: (node.content || []).map(c => c.text || '').join('\n'),
              font: 'Courier New',
              size: 20
            })
          ]
        })
      ];

    case 'bulletList':
      return (node.content || []).flatMap(li =>
        (li.content || []).map(
          p =>
            new Paragraph({
              bullet: { level: 0 },
              children: extractTextRuns(p)
            })
        )
      );

    case 'orderedList':
      return (node.content || []).flatMap((li, idx) =>
        (li.content || []).map(
          p =>
            new Paragraph({
              children: [new TextRun({ text: `${idx + 1}. `, bold: true }), ...extractTextRuns(p)]
            })
        )
      );

    case 'horizontalRule':
      return [
        new Paragraph({
          border: {
            bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' }
          },
          children: []
        })
      ];

    case 'table': {
      const rows = (node.content || []).map(tr =>
        new TableRow({
          children: (tr.content || []).map(cell =>
            new TableCell({
              width: { size: 3000, type: WidthType.DXA },
              children: (cell.content || []).flatMap(tiptapNodeToDocxBlocks)
            })
          )
        })
      );
      return [new Table({ rows })];
    }

    default:
      if (Array.isArray(node.content)) {
        return node.content.flatMap(tiptapNodeToDocxBlocks);
      }
      return [];
  }
}

/**
 * Export TipTap JSON document into a valid MS Word (.docx) Blob.
 */
export async function exportTipTapToDocxBlob(tiptapJson, title = 'Document') {
  const children = (tiptapJson?.content || []).flatMap(tiptapNodeToDocxBlocks);
  const doc = new Document({
    title,
    sections: [
      {
        properties: {},
        children: children.length > 0 ? children : [new Paragraph('')]
      }
    ]
  });
  return Packer.toBlob(doc);
}

/**
 * Compute round-trip diff summary between original .docx stats and exported TipTap JSON.
 */
export function computeRoundTripDiff(originalFidelity, tiptapJson) {
  const nodes = tiptapJson?.content || [];
  const exportedTables = nodes.filter(n => n.type === 'table').length;
  const exportedLists = nodes.filter(n => n.type === 'bulletList' || n.type === 'orderedList').length;
  const exportedHeadings = nodes.filter(n => n.type === 'heading').length;

  return {
    exportedHeadings,
    exportedTables,
    exportedLists,
    unmappedOriginalWarnings: originalFidelity?.warnings?.length || 0,
    summary: originalFidelity?.isExact
      ? 'Clean round-trip: all structural elements preserved.'
      : `${originalFidelity?.warnings?.length || 0} original Word feature(s) (e.g. headers/textboxes/charts) were flattened or excluded from Editable mode.`
  };
}

// ============================================================================
// 100% WORD (.DOCX) SAVED TEMPLATE STORAGE & XML MERGE-FIELD ENGINE
// ============================================================================

export const SAVED_DOCX_TEMPLATE_EVENT = 'qcc-docx-template-updated';
const SAVED_DOCX_STORAGE_PREFIX = 'qcc_saved_docx_template_v1_';

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function escapeXmlValue(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function dispatchDocxTemplateUpdated(chapter) {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(SAVED_DOCX_TEMPLATE_EVENT, { detail: { chapter } }));
  }
}

/**
 * Save an untouched .docx ArrayBuffer as the active Official Letter Template for a chapter.
 * Preserves all headers, footers, XML parts, styles, borders, fonts, and embedded images.
 */
export function saveChapterDocxTemplate(chapter, { arrayBuffer, fileName = 'official-template.docx', title = 'Official Letter Template', docType = 'offer_letter', updatedBy = 'Admin' }) {
  if (!chapter || !arrayBuffer) {
    throw new Error('Chapter and .docx buffer are required to save template.');
  }
  const base64 = arrayBufferToBase64(arrayBuffer);
  const record = {
    chapter,
    fileName,
    title,
    docType,
    base64,
    size: arrayBuffer.byteLength,
    updatedAt: new Date().toISOString(),
    updatedBy
  };

  try {
    localStorage.setItem(`${SAVED_DOCX_STORAGE_PREFIX}${chapter}`, JSON.stringify(record));
  } catch (err) {
    throw new Error('Template file is too large for browser storage. Please keep embedded images under ~3 MB.');
  }

  dispatchDocxTemplateUpdated(chapter);
  return record;
}

/**
 * Retrieve the saved .docx Official Letter Template for a chapter, or null if none is saved.
 */
export function getChapterDocxTemplate(chapter) {
  if (!chapter) return null;
  try {
    const raw = localStorage.getItem(`${SAVED_DOCX_STORAGE_PREFIX}${chapter}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.base64) return null;
    return {
      ...parsed,
      arrayBuffer: base64ToArrayBuffer(parsed.base64)
    };
  } catch {
    return null;
  }
}

/**
 * Remove the saved .docx Official Letter Template for a chapter.
 */
export function clearChapterDocxTemplate(chapter) {
  if (!chapter) return;
  try {
    localStorage.removeItem(`${SAVED_DOCX_STORAGE_PREFIX}${chapter}`);
  } catch {
    // ignore
  }
  dispatchDocxTemplateUpdated(chapter);
}

/**
 * Build a case-insensitive lookup dictionary of merge-field placeholders for a member + config + club.
 */
function buildDocxMergeMap(member = {}, config = {}, clubConfig = {}) {
  const activeClub = clubConfig || {};
  const today = config.issueDate || new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
  const refNo = member?.letterRefId || config.letterRefId || `${activeClub.refPrefix || 'QCC'}-${member?._id?.substring(0, 5) || '001'}`;
  const isCoLead = Boolean(member?.isCoLead);
  const designation = member?.customTitle || (isCoLead ? 'CO-LEAD' : 'CORE TEAM MEMBER');
  const department = member?.department || 'Core Operations';
  const roleDisplay = `${designation} - ${department}`;
  const semester = member?.semester ? `Semester ${member.semester}` : '';
  const tenure = config.tenure || 'Academic Year 2026 – 2027';
  const chapterEmail = config.chapterEmail || activeClub.email || '';
  const studentEmail = member?.email || config.studentEmail || '';
  const responsibilities = Array.isArray(member?.responsibilities) ? member.responsibilities : [];
  const terminationDate = config.terminationDate?.trim() || today;
  const terminationReason = config.terminationReason?.trim() || 'Tenure Completion / Administrative Conclusion';

  const entries = {
    name: member?.name || '',
    member_name: member?.name || '',
    full_name: member?.name || '',
    role: roleDisplay,
    designation,
    department,
    semester,
    branch: member?.branch || 'B.Tech CSE',
    enrollment: member?.enrollment || member?.enrollmentNumber || '',
    email: studentEmail,
    student_email: studentEmail,
    ref_no: refNo,
    ref_number: refNo,
    letter_ref: refNo,
    date: today,
    issue_date: today,
    tenure,
    club_name: activeClub.name || '',
    chapter_name: activeClub.name || '',
    chapter_email: chapterEmail,
    location: activeClub.location || 'ITM (sls) Baroda University, Vadodara, Gujarat',
    organizer_name: config.organizerName || activeClub.organizer?.name || '',
    advisor_name: config.advisorName || activeClub.advisor?.name || '',
    mentor_name: config.mentorName || activeClub.mentor?.name || '',
    termination_date: terminationDate,
    termination_reason: terminationReason,
    responsibility_1: responsibilities[0] || '',
    responsibility_2: responsibilities[1] || '',
    responsibility_3: responsibilities[2] || ''
  };

  return entries;
}

/**
 * Replace {{KEY}} placeholders inside a Word XML string, handling Word's split <w:t> runs
 * so formatting (<w:rPr>) is preserved while headers, footers, and document XML stay valid.
 */
function replacePlaceholdersInWordXml(xmlText, mergeMap) {
  if (!xmlText || !xmlText.includes('{')) return xmlText;

  // Normalize contiguous <w:t> runs inside each paragraph when {{...}} spans multiple runs
  const normalized = xmlText.replace(/<w:p\b[\s\S]*?<\/w:p>/g, (paraXml) => {
    if (!paraXml.includes('{')) return paraXml;

    // Extract all <w:t ...>text</w:t> segments in order
    const tRegex = /(<w:t(?:\s+[^>]*)?>)([\s\S]*?)(<\/w:t>)/g;
    const matches = [];
    let m;
    while ((m = tRegex.exec(paraXml)) !== null) {
      matches.push({
        fullStart: m.index,
        fullEnd: m.index + m[0].length,
        openTag: m[1],
        text: m[2],
        closeTag: m[3]
      });
    }
    if (matches.length === 0) return paraXml;

    const combined = matches.map((x) => x.text).join('');
    if (!/\{\{\s*[a-zA-Z0-9_]+\s*\}\}/.test(combined)) return paraXml;

    // If a placeholder is already intact inside single <w:t> tags, direct replacement suffices.
    // Otherwise, check if any placeholder crosses <w:t> boundaries and coalesce into the first <w:t> of that span.
    const replacedCombined = combined.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (raw, key) => {
      const normalizedKey = key.toLowerCase();
      return Object.prototype.hasOwnProperty.call(mergeMap, normalizedKey)
        ? escapeXmlValue(mergeMap[normalizedKey])
        : raw;
    });

    if (replacedCombined === combined) return paraXml;

    // Distribute: put replacedCombined in the first <w:t> with xml:space="preserve" and empty subsequent <w:t>
    // ONLY when a placeholder actually spanned runs; otherwise do per-node replacement to keep mixed bold/color runs.
    const anyIntactChange = matches.some((seg) =>
      /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/.test(seg.text)
    );

    if (anyIntactChange) {
      let out = '';
      let cursor = 0;
      for (const seg of matches) {
        out += paraXml.slice(cursor, seg.fullStart);
        const updatedText = seg.text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (raw, key) => {
          const normalizedKey = key.toLowerCase();
          return Object.prototype.hasOwnProperty.call(mergeMap, normalizedKey)
            ? escapeXmlValue(mergeMap[normalizedKey])
            : raw;
        });
        out += `${seg.openTag}${updatedText}${seg.closeTag}`;
        cursor = seg.fullEnd;
      }
      out += paraXml.slice(cursor);
      // If all placeholders were resolved, return; otherwise fall through to cross-run merge
      if (!/\{\{\s*[a-zA-Z0-9_]+\s*\}\}/.test(out)) return out;
    }

    // Cross-run fallback: put full replaced paragraph text in first <w:t> and clear remaining <w:t> in this paragraph
    let out = '';
    let cursor = 0;
    matches.forEach((seg, idx) => {
      out += paraXml.slice(cursor, seg.fullStart);
      const openTag = idx === 0 && !seg.openTag.includes('xml:space')
        ? seg.openTag.replace('<w:t', '<w:t xml:space="preserve"')
        : seg.openTag;
      out += `${openTag}${idx === 0 ? replacedCombined : ''}${seg.closeTag}`;
      cursor = seg.fullEnd;
    });
    out += paraXml.slice(cursor);
    return out;
  });

  return normalized;
}

/**
 * Populate a saved .docx ArrayBuffer with member, config, and chapter merge fields
 * across word/document.xml, word/header*.xml, word/footer*.xml, footnotes, and endnotes.
 * Returns { arrayBuffer, blob }.
 */
export async function populateDocxTemplate(templateArrayBuffer, member, config = {}, clubConfig = {}) {
  const zip = await JSZip.loadAsync(templateArrayBuffer);
  const mergeMap = buildDocxMergeMap(member, config, clubConfig);

  // Discover header/footer parts from document.xml.rels as well as standard naming
  const relTargets = new Set();
  const relsXml = await zip.file('word/_rels/document.xml.rels')?.async('string');
  if (relsXml) {
    const relRegex = /Target="([^"]*(?:header|footer|footnote|endnote)[^"]*\.xml)"/gi;
    let rm;
    while ((rm = relRegex.exec(relsXml)) !== null) {
      const normalizedPath = rm[1].startsWith('word/') ? rm[1] : `word/${rm[1].replace(/^\/+/, '')}`;
      relTargets.add(normalizedPath);
    }
  }

  const xmlTargets = Array.from(new Set([
    ...Object.keys(zip.files).filter((name) =>
      /^word\/(document|header[\w-]*|footer[\w-]*|footnotes|endnotes)\.xml$/i.test(name)
    ),
    ...relTargets
  ]));

  await Promise.all(
    xmlTargets.map(async (xmlPath) => {
      const file = zip.file(xmlPath);
      if (!file) return;
      const xmlContent = await file.async('string');
      if (xmlContent.includes('{')) {
        const updatedXml = replacePlaceholdersInWordXml(xmlContent, mergeMap);
        if (updatedXml !== xmlContent) {
          zip.file(xmlPath, updatedXml);
        }
      }
    })
  );

  const arrayBuffer = await zip.generateAsync({
    type: 'arraybuffer',
    compression: 'DEFLATE'
  });
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  });

  return { arrayBuffer, blob };
}

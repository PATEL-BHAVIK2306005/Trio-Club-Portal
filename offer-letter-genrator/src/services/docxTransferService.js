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

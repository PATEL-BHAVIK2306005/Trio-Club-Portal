import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import { TextStyle } from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import FontFamily from '@tiptap/extension-font-family';
import { Table } from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import CharacterCount from '@tiptap/extension-character-count';
import { renderAsync } from 'docx-preview';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  Quote,
  Code,
  Minus,
  Table as TableIcon,
  Image as ImageIcon,
  Link as LinkIcon,
  Undo2,
  Redo2,
  Search,
  Upload,
  Download,
  Printer,
  FileText,
  History,
  MessageSquare,
  Layers,
  Sparkles,
  AlertTriangle,
  Eye,
  Edit3,
  Columns,
  Lock,
  Plus,
  Check
} from 'lucide-react';
import { Button, Badge, Card, Modal, useToast } from '../ui';
import { getActiveDocEngine, DOC_ENGINE_TYPES } from './DocEditorEngine';
import OnlyOfficePanel from './OnlyOfficePanel';
import FigmaImportModal from './FigmaImportModal';
import PdfTemplateOverlayModal from './PdfTemplateOverlayModal';
import { DOC_TEMPLATES } from './docTemplates';
import {
  MERGE_FIELDS,
  substituteMergeFields,
  canUserEditDocuments
} from '../../utils/docMergeFields';
import {
  listChapterDocuments,
  saveDocumentRecord,
  createDocumentVersion,
  listDocumentVersions,
  uploadOriginalDocx,
  downloadOriginalDocx,
  uploadDocumentAsset
} from '../../services/documentService';
import {
  importWordOrTextFile,
  exportTipTapToDocxBlob,
  computeRoundTripDiff,
  saveChapterDocxTemplate,
  getChapterDocxTemplate,
  clearChapterDocxTemplate,
  SAVED_DOCX_TEMPLATE_EVENT
} from '../../services/docxTransferService';
import './DocumentationEditor.css';

export default function DocumentationEditor({
  activeOrg = 'AWS_SBG',
  clubConfig = {},
  members = [],
  currentUser = null,
  itmbuLogo,
  clubLogo,
  onApplyClubBranding
}) {
  const { addToast } = useToast();
  const engineType = getActiveDocEngine();
  const canEdit = canUserEditDocuments(currentUser);

  // Document list & active record
  const [docs, setDocs] = useState([]);
  const [activeDoc, setActiveDoc] = useState({
    id: null,
    chapter: activeOrg,
    title: 'Untitled Official Document',
    doc_type: 'circular',
    status: 'draft',
    source_docx_path: null
  });
  const [saveState, setSaveState] = useState('Saved');

  // View / Layout controls
  const [viewMode, setViewMode] = useState('editable'); // 'original' | 'editable' | 'compare'
  const [hasEditedImportedDoc, setHasEditedImportedDoc] = useState(false);
  const [sourceDocxBuffer, setSourceDocxBuffer] = useState(null);
  const [sourceDocxBlob, setSourceDocxBlob] = useState(null);
  const [fidelityReport, setFidelityReport] = useState(null);
  const [isFidelityModalOpen, setIsFidelityModalOpen] = useState(false);
  const [savedDocxTemplate, setSavedDocxTemplate] = useState(() => getChapterDocxTemplate(activeOrg));

  // Formatting & Page controls
  const [pageSize, setPageSize] = useState('a4'); // 'a4' | 'letter'
  const [pageMargin, setPageMargin] = useState(56); // px
  const [zoom, setZoom] = useState(0.92);
  const [fontFamily, setFontFamily] = useState('Inter, sans-serif');
  const [fontSize, setFontSize] = useState('14px');
  const [lineHeight, setLineHeight] = useState('1.6');
  const [showSidePanel, setShowSidePanel] = useState(true);
  const [sideTab, setSideTab] = useState('docs'); // 'docs' | 'toc' | 'comments'

  // Modals & Bars
  const [showFindBar, setShowFindBar] = useState(false);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [suggestionMode, setSuggestionMode] = useState(false);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [versions, setVersions] = useState([]);
  const [isVersionsOpen, setIsVersionsOpen] = useState(false);
  const [isFigmaOpen, setIsFigmaOpen] = useState(false);
  const [isPdfOverlayOpen, setIsPdfOverlayOpen] = useState(false);
  const [uploadedPdfFile, setUploadedPdfFile] = useState(null);
  const pdfInputRef = useRef(null);
  const [selectedRosterIdx, setSelectedRosterIdx] = useState(0);
  const [paperBackgroundUrl, setPaperBackgroundUrl] = useState(null);

  const fileInputRef = useRef(null);
  const imageInputRef = useRef(null);
  const originalPreviewRef = useRef(null);
  const comparePreviewRef = useRef(null);
  const autosaveTimerRef = useRef(null);

  const chapterMembers = useMemo(
    () => members.filter(m => (m.organization || 'AWS_SBG') === activeOrg),
    [members, activeOrg]
  );
  const activeRosterMember = chapterMembers[selectedRosterIdx] || chapterMembers[0] || {};

  // TipTap Editor Instance
  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      Subscript,
      Superscript,
      FontFamily,
      Table.configure({ resizable: true }),
      TableRow,
      TableCell,
      TableHeader,
      Image,
      Link.configure({ openOnClick: false }),
      CharacterCount
    ],
    content: DOC_TEMPLATES[0].html,
    editable: canEdit,
    onUpdate: ({ editor: ed }) => {
      if (sourceDocxBuffer && !hasEditedImportedDoc) {
        setHasEditedImportedDoc(true);
      }
      scheduleAutosave(ed.getJSON());
    }
  });

  useEffect(() => {
    if (editor) editor.setEditable(canEdit);
  }, [editor, canEdit]);

  // Load chapter documents
  useEffect(() => {
    let mounted = true;
    listChapterDocuments(activeOrg).then(list => {
      if (!mounted) return;
      setDocs(list);
      if (list.length > 0 && !activeDoc.id) {
        const first = list[0];
        setActiveDoc(first);
        if (editor && first.content_json?.type === 'doc') {
          editor.commands.setContent(first.content_json);
        }
      }
    });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOrg]);

  // Keyboard shortcuts (Ctrl+F / Ctrl+H)
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'f' || e.key.toLowerCase() === 'h')) {
        e.preventDefault();
        setShowFindBar(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Sync saved official .docx template per chapter
  useEffect(() => {
    const syncSavedTemplate = () => {
      setSavedDocxTemplate(getChapterDocxTemplate(activeOrg));
    };
    syncSavedTemplate();
    window.addEventListener(SAVED_DOCX_TEMPLATE_EVENT, syncSavedTemplate);
    return () => window.removeEventListener(SAVED_DOCX_TEMPLATE_EVENT, syncSavedTemplate);
  }, [activeOrg]);

  // Render faithful docx-preview whenever Original or Compare view is active
  useEffect(() => {
    if (!sourceDocxBuffer) return;
    if (viewMode === 'original' && originalPreviewRef.current) {
      originalPreviewRef.current.innerHTML = '';
      renderAsync(sourceDocxBuffer, originalPreviewRef.current, undefined, {
        inWrapper: true,
        ignoreWidth: false,
        ignoreHeight: false,
        ignoreFonts: false,
        breakPages: true,
        useBase64URL: true
      }).catch(() => {});
    }
    if (viewMode === 'compare' && comparePreviewRef.current) {
      comparePreviewRef.current.innerHTML = '';
      renderAsync(sourceDocxBuffer, comparePreviewRef.current, undefined, {
        inWrapper: true,
        ignoreWidth: false,
        ignoreHeight: false,
        ignoreFonts: false,
        breakPages: true,
        useBase64URL: true
      }).catch(() => {});
    }
  }, [viewMode, sourceDocxBuffer]);

  const handleSaveAsOfficialTemplate = async () => {
    if (!sourceDocxBuffer) {
      addToast('Import a Word (.docx) file first to save it as the Official Letter Template.', 'warning');
      return;
    }
    try {
      const saved = saveChapterDocxTemplate(activeOrg, {
        arrayBuffer: sourceDocxBuffer,
        fileName: `${activeDoc.title || 'official-template'}.docx`,
        title: activeDoc.title || 'Official Word Template',
        docType: activeDoc.doc_type || 'offer_letter',
        updatedBy: currentUser?.displayName || currentUser?.username || 'Admin'
      });
      setSavedDocxTemplate({ ...saved, arrayBuffer: sourceDocxBuffer });
      if (editor && canEdit) {
        const res = await saveDocumentRecord({
          ...activeDoc,
          chapter: activeOrg,
          doc_type: 'official_word_template',
          content_json: editor.getJSON(),
          created_by: currentUser?.username || 'user'
        });
        if (res?.data) {
          setActiveDoc(res.data);
          setDocs(prev => [res.data, ...prev.filter(d => d.id !== res.data.id)]);
        }
      }
      setSaveState('Active Word Template');
      addToast(`Saved 100% Word template for ${clubConfig?.name || activeOrg} — now active in Live Preview!`, 'success', 4000);
    } catch (err) {
      addToast(err.message || 'Failed to save Word template', 'danger');
    }
  };

  const handleLoadSavedTemplate = () => {
    const tpl = getChapterDocxTemplate(activeOrg);
    if (!tpl?.arrayBuffer) return;
    setSourceDocxBuffer(tpl.arrayBuffer);
    setSourceDocxBlob(new Blob([tpl.arrayBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    }));
    setHasEditedImportedDoc(false);
    setActiveDoc(prev => ({
      ...prev,
      title: tpl.title || 'Official Word Template',
      doc_type: tpl.docType || 'official_word_template'
    }));
    setViewMode('original');
    addToast(`Loaded saved Word template "${tpl.title}"`, 'info');
  };

  const handleClearSavedTemplate = () => {
    clearChapterDocxTemplate(activeOrg);
    setSavedDocxTemplate(null);
    addToast('Cleared saved Word template — Live Preview reverted to built-in layout.', 'info');
  };

  const scheduleAutosave = useCallback(
    (json) => {
      if (!canEdit) return;
      setSaveState('Saving...');
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = setTimeout(async () => {
        const res = await saveDocumentRecord({
          ...activeDoc,
          chapter: activeOrg,
          content_json: json,
          created_by: currentUser?.username || 'user'
        });
        if (res?.data) {
          setActiveDoc(res.data);
          setDocs(prev => [res.data, ...prev.filter(d => d.id !== res.data.id)]);
        }
        setSaveState('Saved just now');
      }, 1000);
    },
    [canEdit, activeDoc, activeOrg, currentUser]
  );

  const handleManualSnapshot = async () => {
    if (!editor || !canEdit) return;
    const json = editor.getJSON();
    const res = await saveDocumentRecord({
      ...activeDoc,
      chapter: activeOrg,
      content_json: json,
      created_by: currentUser?.username || 'user'
    });
    if (res?.data) {
      setActiveDoc(res.data);
      await createDocumentVersion(res.data.id, json, 'Manual checkpoint', currentUser?.displayName || 'User');
      setSaveState('Saved snapshot');
      addToast('Document saved & version snapshot created', 'success');
    }
  };

  const handleOpenVersions = async () => {
    if (activeDoc?.id) {
      const list = await listDocumentVersions(activeDoc.id);
      setVersions(list);
    }
    setIsVersionsOpen(true);
  };

  const handleWordImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const imported = await importWordOrTextFile(file);

      // 1. Store untouched original in Supabase Storage (never overwrite)
      let originalPath = null;
      if (imported.format === 'docx') {
        const uploadRes = await uploadOriginalDocx(file, activeOrg);
        originalPath = uploadRes.path;
        setSourceDocxBuffer(imported.arrayBuffer);
        setSourceDocxBlob(file);
        setHasEditedImportedDoc(false);
        // Keep original format visible until the user chooses to edit
        setViewMode('original');
      } else {
        setSourceDocxBuffer(null);
        setSourceDocxBlob(null);
        setViewMode('editable');
      }

      if (editor) {
        editor.commands.setContent(imported.html);
      }

      setFidelityReport(imported.fidelityReport);
      setActiveDoc(prev => ({
        ...prev,
        id: null,
        title: file.name.replace(/\.[^.]+$/, ''),
        source_docx_path: originalPath
      }));

      if (imported.fidelityReport?.warningCount > 0) {
        setIsFidelityModalOpen(true);
      } else {
        addToast(`Imported "${file.name}" cleanly`, 'success');
      }
    } catch (err) {
      addToast(err.message || 'Failed to import file', 'danger');
    }
  };

  const handleExportDocx = async () => {
    // If imported .docx has NOT been changed yet, return the untouched original file!
    if (sourceDocxBlob && !hasEditedImportedDoc) {
      await downloadOriginalDocx(activeDoc.source_docx_path, sourceDocxBlob, `${activeDoc.title || 'document'}.docx`);
      addToast('Exported untouched original .docx', 'success');
      return;
    }

    if (!editor) return;
    const json = editor.getJSON();
    const blob = await exportTipTapToDocxBlob(json, activeDoc.title);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activeDoc.title || 'document').replace(/[^a-z0-9_-]/gi, '_')}.docx`;
    a.click();
    URL.revokeObjectURL(url);

    if (fidelityReport) {
      const diff = computeRoundTripDiff(fidelityReport, json);
      addToast(`Exported DOCX • ${diff.summary}`, 'info', 4500);
    } else {
      addToast('Exported DOCX successfully', 'success');
    }
  };

  const handleExportHtml = () => {
    if (!editor) return;
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${activeDoc.title}</title></head><body>${editor.getHTML()}</body></html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activeDoc.title || 'document').replace(/[^a-z0-9_-]/gi, '_')}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApplyTemplate = (tpl) => {
    if (!editor || !canEdit) return;
    const filled = substituteMergeFields(tpl.html, activeRosterMember, clubConfig);
    editor.commands.setContent(filled);
    setActiveDoc(prev => ({
      ...prev,
      title: tpl.title,
      doc_type: tpl.docType
    }));
    setViewMode('editable');
    addToast(`Loaded "${tpl.label}" template`, 'info');
  };

  const handleApplyMergeFieldsToDoc = () => {
    if (!editor || !canEdit) return;
    const html = editor.getHTML();
    const substituted = substituteMergeFields(html, activeRosterMember, clubConfig);
    editor.commands.setContent(substituted);
    addToast(`Applied merge fields for ${activeRosterMember?.name || 'selected member'}`, 'success');
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editor) return;
    const uploaded = await uploadDocumentAsset(file, activeOrg, file.name);
    editor.chain().focus().setImage({ src: uploaded.url, alt: file.name }).run();
  };

  const handleFindReplaceAll = () => {
    if (!editor || !findText) return;
    const html = editor.getHTML();
    const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const nextHtml = html.replace(new RegExp(escaped, 'g'), replaceText);
    editor.commands.setContent(nextHtml);
    addToast(`Replaced "${findText}"`, 'success');
  };

  // Extract headings for Table of Contents
  const tocHeadings = useMemo(() => {
    if (!editor) return [];
    const items = [];
    editor.state.doc.descendants((node) => {
      if (node.type.name === 'heading') {
        items.push({ level: node.attrs.level, text: node.textContent });
      }
    });
    return items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  if (engineType === DOC_ENGINE_TYPES.ONLYOFFICE) {
    return <OnlyOfficePanel documentRecord={activeDoc} currentUser={currentUser} />;
  }

  return (
    <div className="cq-doc-shell">
      {/* RBAC Read-Only Banner */}
      {!canEdit && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--color-warning-soft)',
            color: 'var(--color-warning)',
            fontSize: 'var(--text-xs)',
            fontWeight: 600
          }}
        >
          <Lock size={15} />
          <span>Read-only access: only Admin, Co-Lead, Legal Docs, and Core Member roles can edit official documents.</span>
        </div>
      )}

      {/* Top Document Bar */}
      <div className="cq-doc-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <FileText size={18} style={{ color: 'var(--chapter-accent)' }} />
          <input
            type="text"
            className="cq-doc-title-input"
            value={activeDoc.title}
            disabled={!canEdit}
            onChange={(e) => setActiveDoc(prev => ({ ...prev, title: e.target.value }))}
            aria-label="Document title"
          />
          <Badge tone="neutral">{activeDoc.doc_type}</Badge>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>{saveState}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <input
            ref={pdfInputRef}
            type="file"
            accept=".pdf,application/pdf"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setUploadedPdfFile(f);
                setIsPdfOverlayOpen(true);
              }
              e.target.value = '';
            }}
          />
          <Button variant="secondary" size="sm" onClick={() => pdfInputRef.current?.click()}>
            <Upload size={14} /> Upload PDF
          </Button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".docx,.doc,.rtf,.odt,.txt,.md"
            style={{ display: 'none' }}
            onChange={handleWordImport}
          />
          <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
            <Upload size={14} /> Import Word
          </Button>

          <Button variant="secondary" size="sm" onClick={() => setIsFigmaOpen(true)}>
            <Layers size={14} /> Figma
          </Button>

          {(sourceDocxBlob || activeDoc.source_docx_path) && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => downloadOriginalDocx(activeDoc.source_docx_path, sourceDocxBlob, `${activeDoc.title}.docx`)}
            >
              <Download size={14} /> Download Original
            </Button>
          )}

          {fidelityReport && (
            <Button variant="secondary" size="sm" onClick={() => setIsFidelityModalOpen(true)}>
              <AlertTriangle size={14} /> Fidelity ({fidelityReport.warningCount})
            </Button>
          )}

          <Button variant="secondary" size="sm" onClick={handleOpenVersions}>
            <History size={14} /> History
          </Button>

          {canEdit && (
            <Button variant="secondary" size="sm" onClick={handleManualSnapshot}>
              <Check size={14} /> Save Snapshot
            </Button>
          )}

          <Button variant="primary" size="sm" onClick={handleExportDocx}>
            <Download size={14} /> Export DOCX
          </Button>

          <Button variant="secondary" size="sm" onClick={handleExportHtml}>
            HTML
          </Button>

          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer size={14} /> PDF / Print
          </Button>
        </div>
      </div>

      {/* Mode Switcher when Word file imported */}
      {sourceDocxBuffer && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '8px 14px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            flexWrap: 'wrap'
          }}
        >
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
            {hasEditedImportedDoc
              ? 'Edited copy active (original .docx remains preserved safely in storage).'
              : 'Viewing exact original Word format. Original format stays untouched until you switch to Editable and make changes.'}
          </span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {canEdit && (
              <Button variant="primary" size="sm" onClick={handleSaveAsOfficialTemplate}>
                <Check size={13} /> Save as Official Letter Template
              </Button>
            )}
            <Button variant={viewMode === 'original' ? 'primary' : 'secondary'} size="sm" onClick={() => setViewMode('original')}>
              <Eye size={13} /> Original
            </Button>
            <Button variant={viewMode === 'editable' ? 'primary' : 'secondary'} size="sm" onClick={() => setViewMode('editable')}>
              <Edit3 size={13} /> Editable
            </Button>
            <Button variant={viewMode === 'compare' ? 'primary' : 'secondary'} size="sm" onClick={() => setViewMode('compare')}>
              <Columns size={13} /> Side-by-Side
            </Button>
          </div>
        </div>
      )}

      {/* Active Saved Word Template Status Bar */}
      {savedDocxTemplate && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '8px 14px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--color-success-soft, #ecfdf5)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            flexWrap: 'wrap'
          }}
        >
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text)', fontWeight: 500 }}>
            <strong>Active 100% Word Template:</strong> {savedDocxTemplate.title || savedDocxTemplate.fileName} (Headers, Footers &amp; XML preserved for Live Preview)
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            {!sourceDocxBuffer && (
              <Button variant="secondary" size="sm" onClick={handleLoadSavedTemplate}>
                <Eye size={13} /> Preview Saved Template
              </Button>
            )}
            {canEdit && (
              <Button variant="ghost" size="sm" onClick={handleClearSavedTemplate}>
                Clear Template
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Formatting Ribbon */}
      {viewMode !== 'original' && editor && (
        <div className="cq-doc-toolbar" role="toolbar" aria-label="Document formatting toolbar">
          <button type="button" className="cq-tb-btn" onClick={() => editor.chain().focus().undo().run()} disabled={!canEdit} aria-label="Undo (Ctrl+Z)" title="Undo">
            <Undo2 size={15} />
          </button>
          <button type="button" className="cq-tb-btn" onClick={() => editor.chain().focus().redo().run()} disabled={!canEdit} aria-label="Redo (Ctrl+Y)" title="Redo">
            <Redo2 size={15} />
          </button>

          <span className="cq-tb-sep" />

          <select
            className="cq-tb-select"
            aria-label="Heading level"
            disabled={!canEdit}
            value={
              [1, 2, 3, 4, 5, 6].find(lvl => editor.isActive('heading', { level: lvl })) || 0
            }
            onChange={(e) => {
              const lvl = Number(e.target.value);
              if (lvl === 0) editor.chain().focus().setParagraph().run();
              else editor.chain().focus().toggleHeading({ level: lvl }).run();
            }}
          >
            <option value={0}>Normal</option>
            <option value={1}>Heading 1</option>
            <option value={2}>Heading 2</option>
            <option value={3}>Heading 3</option>
            <option value={4}>Heading 4</option>
            <option value={5}>Heading 5</option>
            <option value={6}>Heading 6</option>
          </select>

          <select
            className="cq-tb-select"
            aria-label="Font family"
            value={fontFamily}
            onChange={(e) => {
              setFontFamily(e.target.value);
              editor.chain().focus().setFontFamily(e.target.value).run();
            }}
          >
            <option value="Inter, sans-serif">Inter</option>
            <option value="Georgia, serif">Georgia</option>
            <option value="'Times New Roman', serif">Times New Roman</option>
            <option value="'Fira Code', monospace">Fira Code</option>
          </select>

          <select className="cq-tb-select" aria-label="Font size" value={fontSize} onChange={(e) => setFontSize(e.target.value)}>
            <option value="12px">12px</option>
            <option value="14px">14px</option>
            <option value="16px">16px</option>
            <option value="18px">18px</option>
          </select>

          <select className="cq-tb-select" aria-label="Line spacing" value={lineHeight} onChange={(e) => setLineHeight(e.target.value)}>
            <option value="1.15">1.15x</option>
            <option value="1.5">1.5x</option>
            <option value="2.0">2.0x</option>
          </select>

          <span className="cq-tb-sep" />

          <button type="button" className={`cq-tb-btn ${editor.isActive('bold') ? 'is-active' : ''}`} onClick={() => editor.chain().focus().toggleBold().run()} disabled={!canEdit} aria-label="Bold (Ctrl+B)" title="Bold">
            <Bold size={15} />
          </button>
          <button type="button" className={`cq-tb-btn ${editor.isActive('italic') ? 'is-active' : ''}`} onClick={() => editor.chain().focus().toggleItalic().run()} disabled={!canEdit} aria-label="Italic (Ctrl+I)" title="Italic">
            <Italic size={15} />
          </button>
          <button type="button" className={`cq-tb-btn ${editor.isActive('underline') ? 'is-active' : ''}`} onClick={() => editor.chain().focus().toggleUnderline().run()} disabled={!canEdit} aria-label="Underline (Ctrl+U)" title="Underline">
            <UnderlineIcon size={15} />
          </button>
          <button type="button" className={`cq-tb-btn ${editor.isActive('strike') ? 'is-active' : ''}`} onClick={() => editor.chain().focus().toggleStrike().run()} disabled={!canEdit} aria-label="Strikethrough" title="Strikethrough">
            <Strikethrough size={15} />
          </button>
          <button type="button" className={`cq-tb-btn ${editor.isActive('subscript') ? 'is-active' : ''}`} onClick={() => editor.chain().focus().toggleSubscript().run()} disabled={!canEdit} aria-label="Subscript" title="Subscript">
            X₂
          </button>
          <button type="button" className={`cq-tb-btn ${editor.isActive('superscript') ? 'is-active' : ''}`} onClick={() => editor.chain().focus().toggleSuperscript().run()} disabled={!canEdit} aria-label="Superscript" title="Superscript">
            X²
          </button>

          <input
            type="color"
            aria-label="Text color"
            title="Text Color"
            disabled={!canEdit}
            onChange={(e) => editor.chain().focus().setColor(e.target.value).run()}
            style={{ width: 26, height: 26, border: 'none', background: 'transparent', cursor: 'pointer' }}
          />
          <button type="button" className={`cq-tb-btn ${editor.isActive('highlight') ? 'is-active' : ''}`} onClick={() => editor.chain().focus().toggleHighlight({ color: '#fef08a' }).run()} disabled={!canEdit} aria-label="Highlight" title="Highlight">
            Hi
          </button>

          <span className="cq-tb-sep" />

          <button type="button" className={`cq-tb-btn ${editor.isActive({ textAlign: 'left' }) ? 'is-active' : ''}`} onClick={() => editor.chain().focus().setTextAlign('left').run()} disabled={!canEdit} aria-label="Align left">
            <AlignLeft size={15} />
          </button>
          <button type="button" className={`cq-tb-btn ${editor.isActive({ textAlign: 'center' }) ? 'is-active' : ''}`} onClick={() => editor.chain().focus().setTextAlign('center').run()} disabled={!canEdit} aria-label="Align center">
            <AlignCenter size={15} />
          </button>
          <button type="button" className={`cq-tb-btn ${editor.isActive({ textAlign: 'right' }) ? 'is-active' : ''}`} onClick={() => editor.chain().focus().setTextAlign('right').run()} disabled={!canEdit} aria-label="Align right">
            <AlignRight size={15} />
          </button>
          <button type="button" className={`cq-tb-btn ${editor.isActive({ textAlign: 'justify' }) ? 'is-active' : ''}`} onClick={() => editor.chain().focus().setTextAlign('justify').run()} disabled={!canEdit} aria-label="Justify">
            <AlignJustify size={15} />
          </button>

          <span className="cq-tb-sep" />

          <button type="button" className={`cq-tb-btn ${editor.isActive('bulletList') ? 'is-active' : ''}`} onClick={() => editor.chain().focus().toggleBulletList().run()} disabled={!canEdit} aria-label="Bullet list">
            <List size={15} />
          </button>
          <button type="button" className={`cq-tb-btn ${editor.isActive('orderedList') ? 'is-active' : ''}`} onClick={() => editor.chain().focus().toggleOrderedList().run()} disabled={!canEdit} aria-label="Numbered list">
            <ListOrdered size={15} />
          </button>
          <button type="button" className={`cq-tb-btn ${editor.isActive('blockquote') ? 'is-active' : ''}`} onClick={() => editor.chain().focus().toggleBlockquote().run()} disabled={!canEdit} aria-label="Blockquote">
            <Quote size={15} />
          </button>
          <button type="button" className={`cq-tb-btn ${editor.isActive('codeBlock') ? 'is-active' : ''}`} onClick={() => editor.chain().focus().toggleCodeBlock().run()} disabled={!canEdit} aria-label="Code block">
            <Code size={15} />
          </button>
          <button type="button" className="cq-tb-btn" onClick={() => editor.chain().focus().setHorizontalRule().run()} disabled={!canEdit} aria-label="Horizontal rule" title="Horizontal Rule / Page Divider">
            <Minus size={15} />
          </button>

          <span className="cq-tb-sep" />

          <button
            type="button"
            className="cq-tb-btn"
            disabled={!canEdit}
            aria-label="Insert table"
            title="Insert 3x3 Table"
            onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
          >
            <TableIcon size={15} />
          </button>
          {editor.isActive('table') && (
            <>
              <button type="button" className="cq-tb-btn" onClick={() => editor.chain().focus().addRowAfter().run()} title="Add Row">+R</button>
              <button type="button" className="cq-tb-btn" onClick={() => editor.chain().focus().addColumnAfter().run()} title="Add Col">+C</button>
              <button type="button" className="cq-tb-btn" onClick={() => editor.chain().focus().mergeCells().run()} title="Merge Cells">M</button>
              <button type="button" className="cq-tb-btn" onClick={() => editor.chain().focus().deleteTable().run()} title="Delete Table">×T</button>
            </>
          )}

          <input ref={imageInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleImageUpload} />
          <button type="button" className="cq-tb-btn" onClick={() => imageInputRef.current?.click()} disabled={!canEdit} aria-label="Insert image" title="Upload Image">
            <ImageIcon size={15} />
          </button>

          <button
            type="button"
            className="cq-tb-btn"
            disabled={!canEdit}
            aria-label="Insert link"
            title="Insert Link (Ctrl+K)"
            onClick={() => {
              const url = window.prompt('Enter URL:');
              if (url) editor.chain().focus().setLink({ href: url }).run();
            }}
          >
            <LinkIcon size={15} />
          </button>

          <span className="cq-tb-sep" />

          <button
            type="button"
            className={`cq-tb-btn ${showFindBar ? 'is-active' : ''}`}
            onClick={() => setShowFindBar(prev => !prev)}
            aria-label="Find and replace"
            title="Find & Replace (Ctrl+F)"
          >
            <Search size={15} />
          </button>

          <button
            type="button"
            className={`cq-tb-btn ${suggestionMode ? 'is-active' : ''}`}
            onClick={() => setSuggestionMode(prev => !prev)}
            aria-label="Toggle suggestion mode"
            title="Suggestion / Track Changes Mode"
          >
            <MessageSquare size={15} />
          </button>
        </div>
      )}

      {/* Find & Replace Bar */}
      {showFindBar && (
        <Card style={{ padding: '8px 12px', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <input
            type="text"
            className="cq-field-input"
            style={{ height: 32, width: 180 }}
            placeholder="Find..."
            value={findText}
            onChange={(e) => setFindText(e.target.value)}
          />
          <input
            type="text"
            className="cq-field-input"
            style={{ height: 32, width: 180 }}
            placeholder="Replace with..."
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
          />
          <Button variant="primary" size="sm" onClick={handleFindReplaceAll}>Replace All</Button>
          <Button variant="ghost" size="sm" onClick={() => setShowFindBar(false)}>Close</Button>
        </Card>
      )}

      {/* Main Workspace: Left Panel + White Paper Canvas */}
      <div className={`cq-doc-workspace ${!showSidePanel ? 'no-side' : ''}`}>
        {showSidePanel && (
          <aside className="cq-doc-sidepanel" aria-label="Document tools">
            <div style={{ display: 'flex', gap: 4 }}>
              <Button variant={sideTab === 'docs' ? 'primary' : 'ghost'} size="sm" onClick={() => setSideTab('docs')}>Templates</Button>
              <Button variant={sideTab === 'toc' ? 'primary' : 'ghost'} size="sm" onClick={() => setSideTab('toc')}>Outline</Button>
              <Button variant={sideTab === 'comments' ? 'primary' : 'ghost'} size="sm" onClick={() => setSideTab('comments')}>Notes</Button>
            </div>

            {sideTab === 'docs' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                  MERGE FIELD TARGET
                </div>
                <select
                  className="cq-tb-select"
                  value={selectedRosterIdx}
                  onChange={(e) => setSelectedRosterIdx(Number(e.target.value))}
                >
                  {chapterMembers.map((m, i) => (
                    <option key={m._id || m.id || i} value={i}>{m.name}</option>
                  ))}
                </select>
                <Button variant="secondary" size="sm" onClick={handleApplyMergeFieldsToDoc} disabled={!canEdit}>
                  <Sparkles size={13} /> Fill Merge Fields
                </Button>

                <div style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--color-text-muted)', marginTop: 6 }}>
                  INSERT MERGE TAG
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {MERGE_FIELDS.slice(0, 6).map(f => (
                    <button
                      key={f.key}
                      type="button"
                      className="cq-btn cq-btn-secondary cq-btn-sm"
                      style={{ height: 24, fontSize: 11, padding: '0 6px' }}
                      disabled={!canEdit}
                      onClick={() => editor?.chain().focus().insertContent(f.key).run()}
                    >
                      {f.key}
                    </button>
                  ))}
                </div>

                <div style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--color-text-muted)', marginTop: 6 }}>
                  OFFICIAL TEMPLATES
                </div>
                {DOC_TEMPLATES.map(tpl => (
                  <button
                    key={tpl.id}
                    type="button"
                    className="cq-btn cq-btn-secondary cq-btn-sm"
                    style={{ justifyContent: 'flex-start' }}
                    disabled={!canEdit}
                    onClick={() => handleApplyTemplate(tpl)}
                  >
                    {tpl.label}
                  </button>
                ))}

                {docs.length > 0 && (
                  <>
                    <div style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--color-text-muted)', marginTop: 6 }}>
                      RECENT CHAPTER DOCS
                    </div>
                    {docs.slice(0, 5).map(d => (
                      <button
                        key={d.id}
                        type="button"
                        className="cq-btn cq-btn-ghost cq-btn-sm"
                        style={{ justifyContent: 'flex-start' }}
                        onClick={() => {
                          setActiveDoc(d);
                          if (editor && d.content_json?.type === 'doc') {
                            editor.commands.setContent(d.content_json);
                          }
                        }}
                      >
                        {d.title}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}

            {sideTab === 'toc' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                  TABLE OF CONTENTS
                </div>
                {tocHeadings.length === 0 ? (
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>Add Headings (H1–H3) to build an outline.</span>
                ) : (
                  tocHeadings.map((h, i) => (
                    <div key={i} style={{ paddingLeft: (h.level - 1) * 10, fontSize: 'var(--text-xs)', color: 'var(--color-text)' }}>
                      {h.text || 'Untitled Heading'}
                    </div>
                  ))
                )}
              </div>
            )}

            {sideTab === 'comments' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                  COMMENTS &amp; SUGGESTIONS
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <input
                    type="text"
                    className="cq-field-input"
                    style={{ height: 30, fontSize: 12, flex: 1 }}
                    placeholder="Add review note..."
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                  />
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      if (!newComment.trim()) return;
                      setComments(prev => [
                        { id: Date.now(), author: currentUser?.displayName || 'Reviewer', text: newComment.trim(), at: new Date().toLocaleTimeString() },
                        ...prev
                      ]);
                      setNewComment('');
                    }}
                  >
                    <Plus size={13} />
                  </Button>
                </div>
                {comments.map(c => (
                  <div key={c.id} style={{ padding: 8, borderRadius: 6, background: 'var(--color-surface-2)', fontSize: 12 }}>
                    <strong>{c.author}</strong> <span style={{ color: 'var(--color-text-muted)' }}>• {c.at}</span>
                    <div>{c.text}</div>
                  </div>
                ))}
              </div>
            )}
          </aside>
        )}

        {/* Paper Canvas */}
        <div className="cq-doc-canvas-wrap">
          {/* Page & Ruler Bar */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: pageSize === 'a4' ? 794 : 816, maxWidth: '100%', gap: 8 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <select className="cq-tb-select" value={pageSize} onChange={(e) => setPageSize(e.target.value)} aria-label="Page size">
                <option value="a4">A4 (210 × 297 mm)</option>
                <option value="letter">Letter (8.5 × 11 in)</option>
              </select>
              <select className="cq-tb-select" value={pageMargin} onChange={(e) => setPageMargin(Number(e.target.value))} aria-label="Margins">
                <option value={56}>Normal Margins</option>
                <option value={32}>Narrow Margins</option>
                <option value={76}>Wide Margins</option>
              </select>
              <Button variant="ghost" size="sm" onClick={() => setShowSidePanel(p => !p)}>
                {showSidePanel ? 'Hide Panel' : 'Show Panel'}
              </Button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Button variant="ghost" size="sm" onClick={() => setZoom(z => Math.max(0.7, Math.round((z - 0.1) * 100) / 100))}>-</Button>
              <span className="tabular-nums" style={{ fontSize: 12 }}>{Math.round(zoom * 100)}%</span>
              <Button variant="ghost" size="sm" onClick={() => setZoom(z => Math.min(1.3, Math.round((z + 0.1) * 100) / 100))}>+</Button>
            </div>
          </div>

          <div className="cq-doc-ruler" style={{ width: pageSize === 'a4' ? 794 : 816, maxWidth: '100%' }}>
            <span>0</span><span>2</span><span>4</span><span>6</span><span>8</span><span>10</span><span>12</span><span>14</span><span>16 cm</span>
          </div>

          {/* Original Mode */}
          {viewMode === 'original' && sourceDocxBuffer && (
            <div className="cq-docx-preview-box" style={{ width: '100%', maxWidth: 860 }} ref={originalPreviewRef} />
          )}

          {/* Compare Mode */}
          {viewMode === 'compare' && sourceDocxBuffer && (
            <div className="cq-compare-grid">
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Original Word Format</div>
                <div className="cq-docx-preview-box" ref={comparePreviewRef} />
              </div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Editable TipTap Document</div>
                <div
                  className={`cq-doc-paper size-${pageSize}`}
                  style={{
                    padding: pageMargin,
                    width: '100%',
                    '--doc-font-family': fontFamily,
                    '--doc-font-size': fontSize,
                    '--doc-line-height': lineHeight
                  }}
                >
                  <div className="cq-tiptap-editor">
                    <EditorContent editor={editor} />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Editable White Paper Mode */}
          {viewMode === 'editable' && (
            <div
              className={`cq-doc-paper size-${pageSize}`}
              style={{
                padding: pageMargin,
                transform: `scale(${zoom})`,
                backgroundImage: paperBackgroundUrl ? `url(${paperBackgroundUrl})` : undefined,
                backgroundSize: 'cover',
                '--doc-font-family': fontFamily,
                '--doc-font-size': fontSize,
                '--doc-line-height': lineHeight
              }}
            >
              <div className="cq-doc-letterhead">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {clubLogo && <img src={clubLogo} alt="Chapter logo" style={{ height: 34, objectFit: 'contain' }} />}
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{clubConfig?.name || activeOrg}</div>
                    <div style={{ fontSize: 11, color: '#475569' }}>ITM (sls) Baroda University • The Club Query</div>
                  </div>
                </div>
                {itmbuLogo && <img src={itmbuLogo} alt="University logo" style={{ height: 32, objectFit: 'contain' }} />}
              </div>

              <div className="cq-tiptap-editor">
                <EditorContent editor={editor} />
              </div>

              <div className="cq-doc-footer-bar">
                <span>{clubConfig?.shortName || activeOrg} Official Document</span>
                <span>Page 1</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Status Bar */}
      <div className="cq-doc-statusbar">
        <span>
          Words: <strong className="tabular-nums">{editor?.storage?.characterCount?.words() || 0}</strong> •
          Characters: <strong className="tabular-nums">{editor?.storage?.characterCount?.characters() || 0}</strong>
        </span>
        <span>
          Engine: <strong>TipTap (ProseMirror)</strong> • Mode: <strong>{suggestionMode ? 'Suggesting' : canEdit ? 'Editing' : 'Read-only'}</strong>
        </span>
      </div>

      {/* Fidelity Report Modal */}
      <Modal
        isOpen={isFidelityModalOpen}
        onClose={() => setIsFidelityModalOpen(false)}
        title="Word (.docx) Import Fidelity Report"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
            Your untouched original .docx is safely preserved. Review any formatting differences detected before switching to Editable mode:
          </p>
          {(fidelityReport?.warnings || []).length === 0 ? (
            <Badge tone="success">100% clean mapping — no unmapped elements detected.</Badge>
          ) : (
            fidelityReport.warnings.map((w, i) => (
              <div
                key={i}
                style={{
                  padding: 10,
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-surface-2)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                  <strong style={{ fontSize: 'var(--text-sm)' }}>{w.label}</strong>
                  <Badge tone={w.severity === 'error' ? 'danger' : w.severity === 'warning' ? 'warning' : 'info'}>
                    {w.severity}
                  </Badge>
                </div>
                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>{w.detail}</div>
              </div>
            ))
          )}
        </div>
      </Modal>

      {/* Version History Modal */}
      <Modal
        isOpen={isVersionsOpen}
        onClose={() => setIsVersionsOpen(false)}
        title="Document Version History"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {versions.length === 0 ? (
            <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
              No saved snapshots yet. Click "Save Snapshot" to create a restorable version.
            </p>
          ) : (
            versions.map(v => (
              <div
                key={v.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 10,
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border)'
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>Version #{v.version_number}</div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                    {v.summary} • {new Date(v.created_at).toLocaleString()}
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!canEdit}
                  onClick={() => {
                    if (editor && v.content_json) {
                      editor.commands.setContent(v.content_json);
                      setIsVersionsOpen(false);
                      addToast(`Restored Version #${v.version_number}`, 'success');
                    }
                  }}
                >
                  Restore
                </Button>
              </div>
            ))
          )}
        </div>
      </Modal>

      {/* Figma Import Modal */}
      <PdfTemplateOverlayModal
        isOpen={isPdfOverlayOpen}
        onClose={() => setIsPdfOverlayOpen(false)}
        activeOrg={activeOrg}
        initialFile={uploadedPdfFile}
      />
      <FigmaImportModal
        isOpen={isFigmaOpen}
        onClose={() => setIsFigmaOpen(false)}
        activeOrg={activeOrg}
        onInsertFrameImage={(url) => {
          editor?.chain().focus().setImage({ src: url, alt: 'Figma Frame' }).run();
          setViewMode('editable');
        }}
        onUseAsBackground={(url) => {
          setPaperBackgroundUrl(url);
          if (onApplyClubBranding) onApplyClubBranding(url);
        }}
      />
    </div>
  );
}

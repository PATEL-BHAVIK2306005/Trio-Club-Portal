import React, { useState, useRef, useEffect } from 'react';
import {
  FileUp,
  Plus,
  Trash2,
  Save,
  Printer,
  RotateCcw,
  Move
} from 'lucide-react';
import { Modal, Button, Badge, useToast } from '../ui';

const STORAGE_PREFIX = 'qcc_pdf_overlay_template_v1_';

const DEFAULT_FIELDS = [
  { id: 'f-name', key: 'name', label: 'Candidate Name', value: 'Bhavikkumar Patel', x: 50, y: 34, fontSize: 22, color: '#0f172a', bold: true, align: 'center', enabled: true },
  { id: 'f-role', key: 'designation', label: 'Designation / Role', value: 'Core Team Lead — Cloud', x: 50, y: 42, fontSize: 15, color: '#1e293b', bold: false, align: 'center', enabled: true },
  { id: 'f-date', key: 'date', label: 'Issue Date', value: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), x: 18, y: 18, fontSize: 12, color: '#334155', bold: false, align: 'left', enabled: true },
  { id: 'f-ref', key: 'ref_no', label: 'Reference ID', value: 'AWS-ITMBU-2026-001', x: 82, y: 18, fontSize: 11, color: '#334155', bold: true, align: 'right', enabled: true },
  { id: 'f-dept', key: 'department', label: 'Department', value: 'B.Tech CSE', x: 50, y: 49, fontSize: 13, color: '#475569', bold: false, align: 'center', enabled: false },
  { id: 'f-tenure', key: 'tenure', label: 'Tenure', value: 'Academic Year 2026 – 2027', x: 50, y: 55, fontSize: 12, color: '#475569', bold: false, align: 'center', enabled: false }
];

function loadSavedTemplate(chapter) {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${chapter}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function PdfTemplateOverlayModal({
  isOpen,
  onClose,
  activeOrg = 'AWS_SBG',
  initialFile = null
}) {
  const { addToast } = useToast();
  const fileInputRef = useRef(null);
  const stageRef = useRef(null);
  const [pdfUrl, setPdfUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [fields, setFields] = useState(() => {
    const saved = loadSavedTemplate(activeOrg);
    return Array.isArray(saved?.fields) ? saved.fields : DEFAULT_FIELDS;
  });
  const [selectedFieldId, setSelectedFieldId] = useState('f-name');
  const [draggingId, setDraggingId] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    const saved = loadSavedTemplate(activeOrg);
    if (saved) {
      if (saved.fileName) setFileName(saved.fileName);
      if (Array.isArray(saved.fields)) setFields(saved.fields);
    }
  }, [isOpen, activeOrg]);

  useEffect(() => {
    if (!initialFile) return undefined;
    const objectUrl = URL.createObjectURL(initialFile);
    setPdfUrl(objectUrl);
    setFileName(initialFile.name);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [initialFile]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      addToast('Please select a valid .pdf file.', 'warning');
      return;
    }
    if (pdfUrl && pdfUrl.startsWith('blob:')) {
      URL.revokeObjectURL(pdfUrl);
    }
    const nextUrl = URL.createObjectURL(file);
    setPdfUrl(nextUrl);
    setFileName(file.name);
    addToast(`Loaded PDF: ${file.name}`, 'success');
    e.target.value = '';
  };

  const handlePointerMove = (e) => {
    if (!draggingId || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.min(96, Math.max(4, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(96, Math.max(4, ((e.clientY - rect.top) / rect.height) * 100));
    setFields((prev) =>
      prev.map((f) => (f.id === draggingId ? { ...f, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 } : f))
    );
  };

  const handlePointerUp = () => {
    if (draggingId) setDraggingId(null);
  };

  const selectedField = fields.find((f) => f.id === selectedFieldId) || fields[0];

  const updateSelected = (patch) => {
    if (!selectedField) return;
    setFields((prev) => prev.map((f) => (f.id === selectedField.id ? { ...f, ...patch } : f)));
  };

  const handleAddCustomField = () => {
    const id = `f-custom-${Date.now()}`;
    const newField = {
      id,
      key: `custom_${fields.length + 1}`,
      label: `Custom Field ${fields.length + 1}`,
      value: 'Sample Text',
      x: 50,
      y: 62,
      fontSize: 13,
      color: '#0f172a',
      bold: false,
      align: 'center',
      enabled: true
    };
    setFields((prev) => [...prev, newField]);
    setSelectedFieldId(id);
  };

  const handleSaveTemplate = () => {
    try {
      localStorage.setItem(
        `${STORAGE_PREFIX}${activeOrg}`,
        JSON.stringify({
          chapter: activeOrg,
          fileName: fileName || 'uploaded-template.pdf',
          fields,
          updatedAt: new Date().toISOString()
        })
      );
      addToast(`Saved PDF overlay layout for ${activeOrg}`, 'success');
    } catch {
      addToast('Could not save PDF overlay layout.', 'danger');
    }
  };

  const handlePrintPdf = () => {
    if (!pdfUrl) {
      addToast('Upload a PDF file first.', 'warning');
      return;
    }
    window.print();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Upload PDF & Dynamic Overlay Fields (Name, Date, Ref ID)"
    >
      <div
        style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        {/* Top Action Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
            <Button variant="primary" size="sm" onClick={() => fileInputRef.current?.click()}>
              <FileUp size={14} /> {pdfUrl ? 'Change PDF' : 'Select PDF File'}
            </Button>
            {fileName && <Badge tone="neutral">{fileName}</Badge>}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <Button variant="secondary" size="sm" onClick={handleAddCustomField}>
              <Plus size={13} /> Add Field
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setFields(DEFAULT_FIELDS)}>
              <RotateCcw size={13} /> Reset
            </Button>
            <Button variant="secondary" size="sm" onClick={handleSaveTemplate}>
              <Save size={13} /> Save Layout
            </Button>
            <Button variant="primary" size="sm" onClick={handlePrintPdf}>
              <Printer size={13} /> Print / Save PDF
            </Button>
          </div>
        </div>

        {/* 2-Column Workspace: PDF Stage + Field Controls */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 1.5fr) minmax(230px, 1fr)', gap: 12, alignItems: 'start' }}>
          {/* PDF Stage with Draggable Overlay Fields */}
          <div
            ref={stageRef}
            style={{
              position: 'relative',
              width: '100%',
              minHeight: 420,
              aspectRatio: '210 / 297',
              border: '1px solid #cbd5e1',
              borderRadius: 10,
              overflow: 'hidden',
              background: '#f8fafc',
              userSelect: 'none'
            }}
          >
            {pdfUrl ? (
              <iframe
                title="Uploaded PDF Background"
                src={`${pdfUrl}#toolbar=0&navpanes=0&scrollbar=0`}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  border: 'none',
                  pointerEvents: 'none'
                }}
              />
            ) : (
              <div style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 20,
                textAlign: 'center',
                color: '#64748b',
                gap: 8
              }}>
                <FileUp size={28} />
                <div style={{ fontWeight: 700, color: '#0f172a' }}>Upload any Offer Letter / Certificate PDF</div>
                <div style={{ fontSize: 12.5 }}>
                  After uploading, drag <strong>Name</strong>, <strong>Date</strong>, <strong>Role</strong>, <strong>Ref ID</strong>, and custom fields directly onto the PDF canvas.
                </div>
              </div>
            )}

            {/* Draggable Fields Layer */}
            {fields
              .filter((f) => f.enabled)
              .map((f) => {
                const isSelected = selectedField?.id === f.id;
                const translateX = f.align === 'center' ? '-50%' : (f.align === 'right' ? '-100%' : '0%');
                return (
                  <div
                    key={f.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedFieldId(f.id);
                      setDraggingId(f.id);
                    }}
                    style={{
                      position: 'absolute',
                      left: `${f.x}%`,
                      top: `${f.y}%`,
                      transform: `translate(${translateX}, -50%)`,
                      fontSize: f.fontSize,
                      color: f.color,
                      fontWeight: f.bold ? 700 : 400,
                      textAlign: f.align,
                      whiteSpace: 'nowrap',
                      cursor: 'grab',
                      padding: '2px 6px',
                      borderRadius: 4,
                      border: isSelected ? '1.5px dashed #2563eb' : '1px dashed transparent',
                      background: isSelected ? 'rgba(239, 246, 255, 0.72)' : 'transparent',
                      zIndex: isSelected ? 10 : 5
                    }}
                    title={`Drag ${f.label}`}
                  >
                    {f.value || `{{${f.key}}}`}
                  </div>
                );
              })}
          </div>

          {/* Right Field Inspector */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 5 }}>
              <Move size={13} /> Active Overlay Fields
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 165, overflowY: 'auto' }}>
              {fields.map((f) => (
                <div
                  key={f.id}
                  onClick={() => setSelectedFieldId(f.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 6,
                    padding: '5px 8px',
                    borderRadius: 6,
                    fontSize: 12,
                    cursor: 'pointer',
                    border: `1px solid ${selectedField?.id === f.id ? '#2563eb' : '#e2e8f0'}`,
                    background: selectedField?.id === f.id ? '#eff6ff' : '#ffffff'
                  }}
                >
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', flex: 1 }}>
                    <input
                      type="checkbox"
                      checked={f.enabled}
                      onChange={(e) =>
                        setFields((prev) => prev.map((item) => (item.id === f.id ? { ...item, enabled: e.target.checked } : item)))
                      }
                    />
                    <span style={{ fontWeight: f.enabled ? 600 : 400 }}>{f.label}</span>
                  </label>
                  {f.id.startsWith('f-custom-') && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFields((prev) => prev.filter((item) => item.id !== f.id));
                      }}
                      style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: 2 }}
                      title="Remove custom field"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {selectedField && (
              <div style={{ padding: 10, borderRadius: 8, border: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: '#0f172a' }}>Edit: {selectedField.label}</div>
                <label className="cq-field">
                  <span className="cq-field-label">Value / Text</span>
                  <input
                    type="text"
                    className="cq-field-input"
                    value={selectedField.value}
                    onChange={(e) => updateSelected({ value: e.target.value })}
                  />
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <label className="cq-field">
                    <span className="cq-field-label">Font Size ({selectedField.fontSize}px)</span>
                    <input
                      type="range"
                      min="10"
                      max="42"
                      value={selectedField.fontSize}
                      onChange={(e) => updateSelected({ fontSize: Number(e.target.value) })}
                    />
                  </label>
                  <label className="cq-field">
                    <span className="cq-field-label">Color</span>
                    <input
                      type="color"
                      value={selectedField.color}
                      onChange={(e) => updateSelected({ color: e.target.value })}
                      style={{ width: '100%', height: 30, border: '1px solid #cbd5e1', borderRadius: 6 }}
                    />
                  </label>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <label className="cq-field">
                    <span className="cq-field-label">Align</span>
                    <select
                      className="cq-field-input"
                      value={selectedField.align}
                      onChange={(e) => updateSelected({ align: e.target.value })}
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </label>
                  <label className="cq-field" style={{ justifyContent: 'flex-end' }}>
                    <span className="cq-field-label">Weight</span>
                    <Button
                      type="button"
                      variant={selectedField.bold ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => updateSelected({ bold: !selectedField.bold })}
                    >
                      {selectedField.bold ? 'Bold' : 'Normal'}
                    </Button>
                  </label>
                </div>
                <div style={{ fontSize: 11, color: '#64748b' }}>
                  Position: X {selectedField.x}% &bull; Y {selectedField.y}% (drag on PDF to move)
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

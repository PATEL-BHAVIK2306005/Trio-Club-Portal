import React, { useState } from 'react';
import { Modal, Button, FormField, Badge, useToast } from '../ui';
import { uploadDocumentAsset } from '../../services/documentService';
import { Layers, Image as ImageIcon, Palette, AlertCircle } from 'lucide-react';

export default function FigmaImportModal({
  isOpen,
  onClose,
  activeOrg,
  onInsertFrameImage,
  onUseAsBackground
}) {
  const { addToast } = useToast();
  const [figmaUrl, setFigmaUrl] = useState('');
  const [format, setFormat] = useState('png');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [previewAccent, setPreviewAccent] = useState('#c2410c');

  const handleFetch = async (e) => {
    e.preventDefault();
    if (!figmaUrl.trim()) {
      setError('Paste a Figma file or frame URL first.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/figma', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: figmaUrl.trim(), format, scale: 2 })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Figma import failed');
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleStoreAndUse = async (frame, mode) => {
    try {
      const resp = await fetch(frame.imageUrl);
      const blob = await resp.blob();
      const uploaded = await uploadDocumentAsset(blob, activeOrg, `figma_${frame.id}.${format}`);
      if (mode === 'editor' && onInsertFrameImage) {
        onInsertFrameImage(uploaded.url);
        addToast('Figma frame inserted into document', 'success');
      } else if (mode === 'background' && onUseAsBackground) {
        onUseAsBackground(uploaded.url);
        addToast('Figma frame saved as letterhead/certificate background', 'success');
      }
      onClose();
    } catch (err) {
      addToast('Could not store frame in Supabase Storage; inserted direct URL.', 'warning');
      if (mode === 'editor' && onInsertFrameImage) onInsertFrameImage(frame.imageUrl);
      onClose();
    }
  };

  const handleApplyTokenPreview = () => {
    document.documentElement.style.setProperty('--chapter-accent', previewAccent);
    addToast('Design token preview applied to current session', 'success');
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Import from Figma">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <div
          style={{
            display: 'flex',
            gap: 8,
            padding: 10,
            borderRadius: 'var(--radius-sm)',
            background: 'var(--color-info-soft)',
            color: 'var(--color-info)',
            fontSize: 'var(--text-xs)'
          }}
        >
          <AlertCircle size={16} style={{ flexShrink: 0 }} />
          <span>
            Figma frames are imported as high-resolution PNG/SVG images (2x) for letterhead/certificate backgrounds or document blocks. Text layers inside frames become images, not editable Word text.
          </span>
        </div>

        <form onSubmit={handleFetch} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <FormField
            id="figma-url-input"
            label="Figma File or Frame URL"
            placeholder="https://www.figma.com/design/FILE_KEY/Title?node-id=1-2"
            value={figmaUrl}
            onChange={(e) => setFigmaUrl(e.target.value)}
            error={error}
          />

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <Button type="button" variant={format === 'png' ? 'primary' : 'secondary'} size="sm" onClick={() => setFormat('png')}>
                PNG (2x)
              </Button>
              <Button type="button" variant={format === 'svg' ? 'primary' : 'secondary'} size="sm" onClick={() => setFormat('svg')}>
                SVG
              </Button>
            </div>
            <Button type="submit" variant="primary" size="md" loading={loading}>
              <Layers size={15} />
              Fetch Frames
            </Button>
          </div>
        </form>

        {result && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <strong style={{ fontSize: 'var(--text-sm)' }}>{result.fileName}</strong>
              <Badge tone="info">{result.frames?.length || 0} frames</Badge>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 10 }}>
              {(result.frames || []).map(frame => (
                <div
                  key={frame.id}
                  style={{
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-sm)',
                    padding: 8,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8
                  }}
                >
                  <img
                    src={frame.imageUrl}
                    alt={`Figma frame ${frame.id}`}
                    style={{ width: '100%', height: 110, objectFit: 'contain', background: '#f8fafc', borderRadius: 4 }}
                  />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <Button variant="primary" size="sm" onClick={() => handleStoreAndUse(frame, 'editor')} style={{ flex: 1 }}>
                      <ImageIcon size={13} /> Insert
                    </Button>
                    {onUseAsBackground && (
                      <Button variant="secondary" size="sm" onClick={() => handleStoreAndUse(frame, 'background')}>
                        BG
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Optional Token Preview */}
            <div
              style={{
                borderTop: '1px solid var(--color-border)',
                paddingTop: 12,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 'var(--text-xs)' }}>
                <Palette size={14} /> Preview Accent Token:
                <input
                  type="color"
                  value={previewAccent}
                  onChange={(e) => setPreviewAccent(e.target.value)}
                  aria-label="Preview Figma accent color"
                />
              </span>
              <Button variant="secondary" size="sm" onClick={handleApplyTokenPreview}>
                Apply Token Preview
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

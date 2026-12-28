import React, { useEffect, useRef, useState } from 'react';
import { renderAsync } from 'docx-preview';
import { populateDocxTemplate } from '../services/docxTransferService';

/**
 * Renders a saved 100% Word (.docx) template inside #printable-letter
 * with dynamic XML merge-field substitution across document, headers, and footers.
 */
export default function SavedDocxPreview({
  templateRecord,
  member,
  config = {},
  clubConfig = {}
}) {
  const containerRef = useRef(null);
  const [renderError, setRenderError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    if (!templateRecord?.arrayBuffer || !containerRef.current) return undefined;

    setRenderError(null);

    (async () => {
      try {
        const { arrayBuffer } = await populateDocxTemplate(
          templateRecord.arrayBuffer,
          member,
          config,
          clubConfig
        );
        if (cancelled || !containerRef.current) return;
        containerRef.current.innerHTML = '';
        await renderAsync(arrayBuffer, containerRef.current, undefined, {
          inWrapper: true,
          ignoreWidth: false,
          ignoreHeight: false,
          ignoreFonts: false,
          breakPages: true,
          renderHeaders: true,
          renderFooters: true,
          renderFootnotes: true,
          renderEndnotes: true,
          useBase64URL: true,
          experimental: true
        });
      } catch (err) {
        if (!cancelled) {
          setRenderError(err?.message || 'Unable to render saved Word (.docx) template.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [templateRecord, member, config, clubConfig]);

  return (
    <div
      id="printable-letter"
      className="letter-sheet saved-docx-letter-sheet"
      style={{
        padding: 0,
        background: '#ffffff',
        boxShadow: '0 4px 24px rgba(15, 23, 42, 0.08)',
        overflow: 'hidden'
      }}
    >
      {renderError ? (
        <div style={{ padding: 24, color: '#b91c1c', fontSize: 13 }}>
          {renderError}
        </div>
      ) : (
        <div
          ref={containerRef}
          className="saved-docx-render-host"
          style={{ width: '100%' }}
        />
      )}
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Card, EmptyState, Button } from '../ui';
import { FileText, ExternalLink } from 'lucide-react';

export default function OnlyOfficePanel({ documentRecord, currentUser }) {
  const [config, setConfig] = useState(null);
  const [error, setError] = useState(null);
  const serverUrl = process.env.REACT_APP_ONLYOFFICE_URL || process.env.VITE_ONLYOFFICE_URL || '';

  useEffect(() => {
    let active = true;
    async function loadSignedConfig() {
      try {
        const res = await fetch('/api/onlyoffice-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            documentId: documentRecord?.id || 'draft-doc',
            title: documentRecord?.title || 'Untitled.docx',
            userName: currentUser?.displayName || currentUser?.username || 'User'
          })
        });
        if (!res.ok) throw new Error('ONLYOFFICE config endpoint returned an error.');
        const data = await res.json();
        if (active) setConfig(data);
      } catch (err) {
        if (active) setError(err.message);
      }
    }
    loadSignedConfig();
    return () => {
      active = false;
    };
  }, [documentRecord?.id, documentRecord?.title, currentUser]);

  if (!serverUrl || error) {
    return (
      <Card style={{ padding: 'var(--space-6)' }}>
        <EmptyState
          icon={FileText}
          title="ONLYOFFICE Document Server Not Connected"
          description={
            error ||
            'Set REACT_APP_ONLYOFFICE_URL / VITE_ONLYOFFICE_URL and ONLYOFFICE_JWT_SECRET to enable external ONLYOFFICE editing.'
          }
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => window.open('https://api.onlyoffice.com/editors/basic', '_blank', 'noopener,noreferrer')}
            >
              <ExternalLink size={14} />
              ONLYOFFICE Docs
            </Button>
          }
        />
      </Card>
    );
  }

  return (
    <Card style={{ overflow: 'hidden', height: 740 }}>
      <iframe
        title="ONLYOFFICE Document Editor"
        src={`${serverUrl}/web-apps/apps/api/documents/api.js?config=${encodeURIComponent(JSON.stringify(config || {}))}`}
        style={{ width: '100%', height: '100%', border: 'none' }}
      />
    </Card>
  );
}

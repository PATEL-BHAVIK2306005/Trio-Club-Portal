import React, { useState, useEffect } from 'react';
import { Download, Search } from 'lucide-react';
import { Modal, Button, Badge, EmptyState } from '../ui';
import { fetchAuditLogs } from '../../services/notificationsService';

export default function AuditLogModal({ isOpen, onClose, activeOrg }) {
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    fetchAuditLogs(activeOrg).then(res => {
      if (res.ok) setLogs(res.data || []);
      setLoading(false);
    });
  }, [isOpen, activeOrg]);

  const filtered = logs.filter(l => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (l.action || '').toLowerCase().includes(q) ||
      (l.actor_email || '').toLowerCase().includes(q) ||
      (l.entity_type || '').toLowerCase().includes(q)
    );
  });

  const handleExportCsv = () => {
    const headers = ['Timestamp', 'Actor', 'Action', 'Entity', 'EntityID'];
    const rows = filtered.map(l =>
      [l.created_at, l.actor_email, l.action, l.entity_type, l.entity_id || '']
        .map(v => `"${String(v || '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeOrg}_audit_logs.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Admin Audit Log Viewer">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--color-text-muted)' }} />
            <input
              type="text"
              className="cq-field-input"
              style={{ width: '100%', paddingLeft: 32, height: 36 }}
              placeholder="Filter by actor, action, entity..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            <Download size={14} /> CSV
          </Button>
        </div>

        {loading ? (
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>Loading audit logs...</p>
        ) : filtered.length === 0 ? (
          <EmptyState title="No audit logs found" description="Administrative actions and overrides appear here." />
        ) : (
          <div className="cq-table-wrap" style={{ maxHeight: 380 }}>
            <table className="cq-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Actor</th>
                  <th>Entity</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((l, i) => (
                  <tr key={l.id || i}>
                    <td><Badge tone="neutral">{l.action}</Badge></td>
                    <td style={{ fontSize: 12 }}>{l.actor_email || 'System'}</td>
                    <td style={{ fontSize: 12 }}>{l.entity_type}</td>
                    <td style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                      {l.created_at ? new Date(l.created_at).toLocaleString() : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Modal>
  );
}

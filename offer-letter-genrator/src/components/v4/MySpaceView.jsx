import React, { useMemo } from 'react';
import { FileText, Award, MessageSquare, ExternalLink } from 'lucide-react';
import { Card, Badge, Button, EmptyState } from '../ui';

export default function MySpaceView({
  currentUser,
  members = [],
  certificates = [],
  activeOrg = 'AWS_SBG',
  onOpenMyLetter,
  onOpenCertificates,
  onOpenQueries
}) {
  const emailLower = (currentUser?.email || currentUser?.username || '').toLowerCase();
  const nameLower = (currentUser?.displayName || '').toLowerCase();

  const myMember = useMemo(() => {
    return members.find(
      m =>
        (emailLower && m.email && m.email.toLowerCase() === emailLower) ||
        (nameLower && m.name && nameLower.includes(m.name.toLowerCase()))
    ) || members.find(m => (m.organization || 'AWS_SBG') === activeOrg);
  }, [members, emailLower, nameLower, activeOrg]);

  const myCertificates = useMemo(() => {
    return certificates.filter(
      c =>
        (emailLower && (c.recipientEmail || '').toLowerCase() === emailLower) ||
        (myMember?.name && (c.recipientName || '').toLowerCase() === myMember.name.toLowerCase())
    );
  }, [certificates, emailLower, myMember]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <div>
        <h2 style={{ margin: 0, fontSize: 'var(--text-xl)', fontWeight: 700 }}>My Space</h2>
        <p style={{ margin: '4px 0 0', fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
          Your personal appointment letter, verified certificates, and helpdesk queries.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 'var(--space-4)' }}>
        <Card style={{ padding: 'var(--space-4)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
              <FileText size={16} color="var(--chapter-accent)" /> My Offer Letter
            </span>
            <Badge tone="chapter">{myMember?.letterRefId || 'Registry'}</Badge>
          </div>
          <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
            {myMember ? `${myMember.name} • ${myMember.designation || myMember.roleType}` : 'No linked member record found yet.'}
          </div>
          <Button variant="primary" size="sm" onClick={() => onOpenMyLetter && onOpenMyLetter(myMember)}>
            <ExternalLink size={14} /> View &amp; Download Letter
          </Button>
        </Card>

        <Card style={{ padding: 'var(--space-4)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
              <Award size={16} color="var(--chapter-accent)" /> My Certificates
            </span>
            <Badge tone="success">{myCertificates.length} issued</Badge>
          </div>
          <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
            {myCertificates.length > 0
              ? `Latest: ${myCertificates[0].eventTitle || myCertificates[0].eventName || 'Verified Credential'}`
              : 'No personal certificates matched to your email yet.'}
          </div>
          <Button variant="secondary" size="sm" onClick={onOpenCertificates}>
            Open Certificate Vault
          </Button>
        </Card>

        <Card style={{ padding: 'var(--space-4)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
              <MessageSquare size={16} color="var(--chapter-accent)" /> Helpdesk &amp; Queries
            </span>
            <Badge tone="neutral">Live</Badge>
          </div>
          <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
            Raise a question or track responses from chapter leads.
          </div>
          <Button variant="secondary" size="sm" onClick={onOpenQueries}>
            Open Club Queries
          </Button>
        </Card>
      </div>

      {myCertificates.length > 0 ? (
        <Card style={{ padding: 'var(--space-4)' }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 'var(--text-base)' }}>My Verified Credentials</h3>
          <div className="cq-table-wrap">
            <table className="cq-table">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Credential ID</th>
                  <th>Issued</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {myCertificates.map((c, i) => (
                  <tr key={c.credentialId || c.id || i}>
                    <td style={{ fontWeight: 600 }}>{c.eventTitle || c.eventName || 'Event Certificate'}</td>
                    <td><code>{c.credentialId || c.id}</code></td>
                    <td>{c.issuedDate || '—'}</td>
                    <td><Badge tone={c.status === 'revoked' ? 'danger' : 'success'}>{c.status === 'revoked' ? 'Revoked' : 'Valid'}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <EmptyState
          icon={Award}
          title="No personal certificates yet"
          description="Certificates issued to your email address will appear here automatically."
        />
      )}
    </div>
  );
}

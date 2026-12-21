import React, { useState } from 'react';
import Swal from 'sweetalert2';
import { sendDirectReactEmail, getMasterSmtpConfig } from '../../services/reactEmailService';
import { buildCertificateEmailHtml } from '../../services/offerEmailTemplates';
import { CLUB_CONFIGS } from '../../data/teamData';

export default function CertificateEmailModal({
  isOpen,
  onClose,
  certificate,
  activeOrg = 'AWS_SBG',
  onUpdateRecipientEmail
}) {
  const activeClub = CLUB_CONFIGS[activeOrg] || CLUB_CONFIGS.AWS_SBG;
  const isAWS = activeOrg === 'AWS_SBG';
  const isTechno = activeOrg === 'TECHNO_LAB';

  const [recipientEmail, setRecipientEmail] = useState(() => certificate?.recipientEmail || '');
  const [customNote, setCustomNote] = useState('');
  const [isSending, setIsSending] = useState(false);

  if (!isOpen || !certificate) return null;

  const smtpMaster = getMasterSmtpConfig();
  const officialSenderEmail = (isAWS ? smtpMaster.awsEmail : (isTechno ? smtpMaster.technoEmail : smtpMaster.gdgocEmail)) || activeClub.email || smtpMaster.globalDefaultEmail || 'aws.itmbu@gmail.com';

  const certTitle = certificate.eventTitle || 'Campus Technical Event 2026';
  const certRole = certificate.roleOrAchievement || 'Verified Participant';
  const certId = certificate.credentialId || certificate.id || 'CERT-2026-001';
  const subject = `🎉 Verified Certificate of Achievement: ${certTitle} • ${certificate.recipientName}`;

  const verifyUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/?cert=${encodeURIComponent(certId)}`;
  const certificateHtml = buildCertificateEmailHtml({
    clubId: activeOrg,
    recipientName: certificate.recipientName,
    certRole,
    certTitle,
    issueDate: certificate.issueDate,
    certificateId: certId,
    verifyUrl,
    customNote
  });

  const handleSendCertificateEmail = async () => {
    if (!recipientEmail || !recipientEmail.includes('@')) {
      Swal.fire({
        icon: 'warning',
        title: 'Valid Email Required',
        text: 'Please provide a valid recipient email address.',
        background: '#ffffff',
        color: '#0f172a'
      });
      return;
    }

    setIsSending(true);
    try {
      if (onUpdateRecipientEmail) {
        onUpdateRecipientEmail(recipientEmail);
      }

      await sendDirectReactEmail({
        to: recipientEmail,
        subject: subject,
        html: certificateHtml,
        activeOrg: activeOrg
      });

      setIsSending(false);
      Swal.fire({
        icon: 'success',
        title: 'Certificate Dispatched!',
        text: `Official certificate email has been delivered to ${recipientEmail}`,
        background: '#ffffff',
        color: '#0f172a',
        confirmButtonColor: '#0f172a'
      });
      onClose();
    } catch (err) {
      setIsSending(false);
      console.error(err);
      Swal.fire({
        icon: 'error',
        title: 'Dispatch Failed',
        text: err.message || 'Could not send certificate email.',
        background: '#ffffff',
        color: '#0f172a',
        confirmButtonColor: '#0f172a'
      });
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-container modal-md" style={{ maxWidth: '580px' }} onClick={(e) => e.stopPropagation()}>
        
        {/* Modal Header */}
        <div className="modal-header">
          <div className="modal-title-group">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: '#f1f5f9',
                border: '1.5px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                  <polyline points="22,6 12,13 2,6"/>
                </svg>
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
                  Email Certificate to Candidate
                </h3>
                <span className="modal-club-badge" style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '11px',
                  fontWeight: 700,
                  color: '#475569',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  padding: '2px 8px',
                  borderRadius: '6px',
                  marginTop: '4px'
                }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: activeClub.themeColor || '#2563eb' }}></span>
                  Via {activeClub.shortName} Official SMTP
                </span>
              </div>
            </div>
          </div>
          <button className="btn-close-modal" onClick={onClose} title="Close Modal">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div className="modal-body" style={{ padding: '24px', gap: '16px' }}>
          
          <div style={{ background: '#f8fafc', padding: '14px 16px', borderRadius: '12px', border: '1.5px solid #e2e8f0' }}>
            <div style={{ fontSize: '13.5px', color: '#0f172a', fontWeight: 700 }}>
              {certificate.recipientName} &bull; <span style={{ color: '#475569' }}>{certRole}</span>
            </div>
            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
              {certTitle} &bull; Ref ID: <span style={{ color: '#0f172a', fontFamily: 'monospace', fontWeight: 700 }}>{certId}</span>
            </div>
          </div>

          <div className="form-group">
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>
              Recipient Email Address <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input
              type="email"
              className="form-input"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value.trim())}
              placeholder="candidate@gmail.com"
              required
            />
          </div>

          <div className="form-group">
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>
              Custom Congratulatory Note <span style={{ fontWeight: 400, color: '#64748b' }}>(Optional)</span>
            </label>
            <textarea
              className="form-input"
              style={{ height: '80px', fontSize: '13px', paddingTop: '10px' }}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="e.g. Outstanding performance in the Web Dev hackathon round!"
            />
          </div>

          <div style={{ background: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: '10px', padding: '10px 14px', fontSize: '12px', color: '#166534', fontWeight: 500 }}>
            Will send from: <strong>{officialSenderEmail}</strong> with high-resolution digital certificate attached.
          </div>

        </div>

        <div className="modal-footer" style={{
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: '12px',
          padding: '16px 24px',
          borderTop: '1.5px solid #f1f5f9'
        }}>
          <button type="button" className="btn-cancel" onClick={onClose} disabled={isSending}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary-action"
            onClick={handleSendCertificateEmail}
            disabled={isSending}
            style={{
              background: '#0f172a',
              color: '#ffffff',
              border: '1.5px solid #0f172a',
              borderRadius: '10px',
              padding: '10px 24px',
              fontSize: '13.5px',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              cursor: isSending ? 'wait' : 'pointer'
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="22" y1="2" x2="11" y2="13"/>
              <polygon points="22 2 15 22 11 13 2 9 22 2"/>
            </svg>
            {isSending ? 'Generating & Sending...' : 'Send Certificate Email'}
          </button>
        </div>
      </div>
    </div>
  );
}

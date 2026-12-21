import React, { useState, useEffect } from 'react';
import OfficialJoiningLetter from './OfficialJoiningLetter';
import { CLUB_CONFIGS } from '../data/teamData';
import { supabase } from '../lib/supabaseClient';

export default function PublicOfferLetterVerification({
  letterRefId,
  members = [],
  itmbuLogo,
  awsClubLogo,
  technoClubLogo,
  gdgocClubLogo,
  chapterSignatures = {},
  letterConfig = {},
  onNavigateHome
}) {
  const [copied, setCopied] = useState(false);
  const [verifiedRecord, setVerifiedRecord] = useState(null);
  const [cloudBranding, setCloudBranding] = useState(null);

  useEffect(() => {
    let active = true;
    async function verifyViaRpc() {
      if (!letterRefId || !supabase) return;
      try {
        const { data, error } = await supabase.rpc('verify_offer_letter', { p_ref_id: letterRefId });
        if (!error && data && active) {
          const row = Array.isArray(data) ? data[0] : data;
          if (row) setVerifiedRecord(row);
        }
      } catch {
        // fallback to local members if offline
      }
    }
    verifyViaRpc();
    return () => { active = false; };
  }, [letterRefId]);

  const localMember = members.find(m =>
    (m.letterRefId && m.letterRefId.toLowerCase() === letterRefId.toLowerCase()) ||
    (m._id && m._id.toLowerCase() === letterRefId.toLowerCase()) ||
    (m.id && m.id.toLowerCase() === letterRefId.toLowerCase())
  );

  const targetMember = verifiedRecord
    ? {
        name: verifiedRecord.full_name || verifiedRecord.name,
        letterRefId: verifiedRecord.letter_ref_id || letterRefId,
        designation: verifiedRecord.designation,
        department: verifiedRecord.department,
        organization: verifiedRecord.chapter_code || 'AWS_SBG',
        issueDate: verifiedRecord.issued_date || verifiedRecord.joined_date || null,
        tenure: verifiedRecord.tenure || 'Academic Year 2026 – 2027'
      }
    : localMember;

  const orgKey = targetMember?.organization || 'AWS_SBG';
  const clubConfig = CLUB_CONFIGS[orgKey] || CLUB_CONFIGS.AWS_SBG;
  const activeClubLogo = orgKey === 'AWS_SBG' ? awsClubLogo : (orgKey === 'TECHNO_LAB' ? technoClubLogo : gdgocClubLogo);

  useEffect(() => {
    let active = true;
    async function loadChapterBranding() {
      if (!orgKey || !supabase) return;
      try {
        const { data, error } = await supabase
          .from('brandings')
          .select('*')
          .eq('organization', orgKey)
          .maybeSingle();
        if (!error && data && active) {
          setCloudBranding(data);
        }
      } catch {
        // fallback to defaults / props
      }
    }
    loadChapterBranding();
    return () => { active = false; };
  }, [orgKey]);

  const localSigs = chapterSignatures[orgKey] || {};
  const cloudCfg = cloudBranding?.config || {};
  const resolvedOrganizerSig = localSigs.organizerSignatureImage || cloudBranding?.organizer_signature || cloudCfg.organizerSignatureImage || null;
  const resolvedAdvisorSig = localSigs.advisorSignatureImage || cloudBranding?.advisor_signature || cloudCfg.advisorSignatureImage || null;
  const resolvedMentorSig = localSigs.mentorSignatureImage || cloudBranding?.mentor_signature || cloudCfg.mentorSignatureImage || null;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  if (!targetMember) {
    return (
      <div style={{
        minHeight: '100vh',
        background: '#f8fafc',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        fontFamily: 'Inter, system-ui, sans-serif'
      }}>
        <div style={{
          maxWidth: '520px',
          width: '100%',
          background: '#ffffff',
          border: '1.5px solid #e2e8f0',
          borderRadius: '20px',
          padding: '36px',
          textAlign: 'center',
          boxShadow: '0 20px 50px rgba(0,0,0,0.06)'
        }}>
          <div style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            background: '#fee2e2',
            color: '#ef4444',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 20px auto',
            fontSize: '28px'
          }}>
            ⚠️
          </div>
          <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', margin: '0 0 10px 0' }}>
            Offer Letter Not Found
          </h2>
          <p style={{ fontSize: '13.5px', color: '#64748b', lineHeight: 1.6, margin: '0 0 24px 0' }}>
            The requested appointment letter with reference ID <code>{letterRefId}</code> could not be verified in the institutional registry. Please contact the chapter lead or university compliance office.
          </p>
          <button
            onClick={onNavigateHome}
            style={{
              background: '#0f172a',
              color: '#ffffff',
              border: 'none',
              padding: '11px 24px',
              borderRadius: '10px',
              fontWeight: 700,
              fontSize: '13.5px',
              cursor: 'pointer'
            }}
          >
            ← Return to Portal Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      minHeight: '100vh',
      background: '#f1f5f9',
      padding: '24px 16px 60px 16px',
      fontFamily: 'Inter, system-ui, sans-serif'
    }}>
      {/* Top Banner Navigation */}
      <div className="no-print" style={{
        maxWidth: '900px',
        margin: '0 auto 24px auto',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: '#ffffff',
        border: '1.5px solid #e2e8f0',
        borderRadius: '16px',
        padding: '14px 20px',
        boxShadow: '0 4px 20px rgba(0,0,0,0.04)',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '38px',
            height: '38px',
            borderRadius: '10px',
            background: '#f0fdf4',
            border: '1.5px solid #bbf7d0',
            color: '#16a34a',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '18px'
          }}>
            ✓
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <strong style={{ fontSize: '15px', color: '#0f172a' }}>Verified Official Appointment Letter</strong>
              <span style={{ fontSize: '11px', background: '#dcfce7', color: '#15803d', fontWeight: 800, padding: '2px 8px', borderRadius: '6px' }}>AUTHENTICATED</span>
            </div>
            <span style={{ fontSize: '12px', color: '#64748b' }}>
              Ref ID: <b>{targetMember.letterRefId || letterRefId}</b> &bull; {clubConfig.name}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={handleCopyLink}
            style={{
              background: '#f8fafc',
              border: '1.5px solid #cbd5e1',
              color: '#334155',
              padding: '9px 16px',
              borderRadius: '10px',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            {copied ? '✓ Link Copied!' : '🔗 Copy Verification Link'}
          </button>
          <button
            onClick={handlePrint}
            style={{
              background: '#0f172a',
              color: '#ffffff',
              border: '1.5px solid #0f172a',
              padding: '9px 20px',
              borderRadius: '10px',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            🖨️ Print / Download PDF
          </button>
        </div>
      </div>

      {/* Official Joining Letter Canvas */}
      <div style={{
        maxWidth: '900px',
        margin: '0 auto',
        background: '#ffffff',
        borderRadius: '12px',
        boxShadow: '0 20px 60px rgba(0,0,0,0.1)',
        overflow: 'hidden'
      }}>
        <OfficialJoiningLetter
          member={targetMember}
          config={{
            ...letterConfig,
            issueDate: targetMember.issueDate || targetMember.joiningDate || 'Recorded in Registry',
            tenure: targetMember.tenure || letterConfig.tenure || 'Academic Year 2026 – 2027',
            letterRefId: targetMember.letterRefId || letterRefId,
            organizerName: cloudCfg.organizerName || letterConfig.organizerName || clubConfig.organizer?.name,
            organizerTitle: cloudCfg.organizerTitle || letterConfig.organizerTitle || clubConfig.organizer?.title,
            organizerOrg: cloudCfg.organizerOrg || letterConfig.organizerOrg || clubConfig.organizer?.org,
            advisorName: cloudCfg.advisorName || letterConfig.advisorName || clubConfig.advisor?.name,
            advisorTitle: cloudCfg.advisorTitle || letterConfig.advisorTitle || clubConfig.advisor?.title,
            advisorOrg: cloudCfg.advisorOrg || letterConfig.advisorOrg || clubConfig.advisor?.org,
            mentorName: cloudCfg.mentorName || letterConfig.mentorName || clubConfig.mentor?.name,
            mentorTitle: cloudCfg.mentorTitle || letterConfig.mentorTitle || clubConfig.mentor?.title,
            mentorOrg: cloudCfg.mentorOrg || letterConfig.mentorOrg || clubConfig.mentor?.org
          }}
          clubConfig={clubConfig}
          itmbuLogo={itmbuLogo}
          clubLogo={activeClubLogo}
          organizerSignatureImage={resolvedOrganizerSig}
          advisorSignatureImage={resolvedAdvisorSig}
          mentorSignatureImage={resolvedMentorSig}
        />
      </div>

      {/* Footer Branding */}
      <div className="no-print" style={{
        textAlign: 'center',
        marginTop: '32px',
        fontSize: '12px',
        color: '#94a3b8'
      }}>
        ITM (sls) Baroda University &bull; Official Digital Offer Letter Verification Engine
      </div>
    </div>
  );
}

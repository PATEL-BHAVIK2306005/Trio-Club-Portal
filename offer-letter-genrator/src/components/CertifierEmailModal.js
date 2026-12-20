import React, { useState, useEffect } from 'react';
import { APP_NAME } from '../config/brand';
import { buildChapterEmailBannerHtml } from './GdgocBanner';
import DOMPurify from 'dompurify';
import Swal from 'sweetalert2';
import { sendDirectReactEmail, getEmailConfig, saveEmailConfig, getMasterSmtpConfig } from '../services/reactEmailService';

export default function CertifierEmailModal({
  isOpen,
  onClose,
  member,
  clubConfig,
  letterConfig = {},
  onUpdateMemberEmail
}) {
  const activeClub = clubConfig || {
    id: 'AWS_SBG',
    name: 'AWS Student Builder Group',
    shortName: 'AWS SBG',
    email: 'aws.itmbu@gmail.com',
    primaryColor: '#ff9900'
  };

  const isAWS = activeClub.id === 'AWS_SBG';
  const isTechno = activeClub.id === 'TECHNO_LAB';

  const defaultEmail = member?.email || (member?.name ? `${member.name.toLowerCase().replace(/[^a-z0-9]/g, '.')}@gmail.com` : '');
  const [recipientEmail, setRecipientEmail] = useState(defaultEmail);
  const [customGreetingNote, setCustomGreetingNote] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [activeTab, setActiveTab] = useState('compose'); // 'compose' | 'settings' | 'logs'
  const [letterType, setLetterType] = useState(letterConfig.letterType || 'joining'); // 'joining' | 'termination'
  const [mobileSubTab, setMobileSubTab] = useState('editor'); // 'editor' | 'preview'
  const [copiedStatus, setCopiedStatus] = useState(false);
  const [copiedTextStatus, setCopiedTextStatus] = useState(false);

  // EmailJS / Service Settings State (React equivalent to ASP.NET web.config / appsettings.json)
  const [emailConfig, setEmailConfigState] = useState(() => getEmailConfig());
  const [recentLogs, setRecentLogs] = useState([]);

  const memberKey = member ? (member._id || member.id || member.name) : null;

  useEffect(() => {
    if (isOpen && member) {
      setRecipientEmail(member.email || (member.name ? `${member.name.toLowerCase().replace(/[^a-z0-9]/g, '.')}@gmail.com` : ''));
      setLetterType(letterConfig.letterType || 'joining');
    }
    try {
      const logs = JSON.parse(localStorage.getItem('offer_gen_email_logs') || '[]');
      setRecentLogs(logs.slice(0, 10));
    } catch (e) { }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memberKey, isOpen]);

  if (!isOpen || !member) return null;

  const smtpMaster = getMasterSmtpConfig();
  const refId = member.letterRefId || letterConfig.letterRefId || `${activeClub.refPrefix || 'OFFER'}-${member._id?.substring(0, 5) || '001'}`;
  const tenure = letterConfig.tenure || 'Academic Year 2026 – 2027';
  const issueDate = letterConfig.issueDate || new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const officialSenderEmail = (isAWS ? smtpMaster.awsEmail : (isTechno ? smtpMaster.technoEmail : smtpMaster.gdgocEmail)) || activeClub.email || smtpMaster.globalDefaultEmail || 'aws.itmbu@gmail.com';

  const subject = letterType === 'termination'
    ? `Official Notice of Tenure Conclusion / Termination — ${member.name} | ${activeClub.name}`
    : `🎉 Congratulations ${member.name}! Official Appointment & Joining Letter from ${activeClub.name}`;

  const verifyHref = `${typeof window !== 'undefined' ? window.location.origin : ''}/?letter=${encodeURIComponent(refId)}`;
  const isGDGOC = activeClub.id === 'GDGOC';
  const isTerm = letterType === 'termination';

  // 100% Separate Chapter-Specific Email Templates & Content
  const certifierHtml = isGDGOC
    ? `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>${subject}</title>
</head>
<body style="margin:0;padding:0;width:100%!important;background:#EEF1F5;font-family:'Google Sans',Roboto,-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">
    ${isTerm ? `GDGoC ITMBU — Official Tenure Conclusion Notice (${refId})` : `GDGoC ITMBU — Official Appointment & Joining Letter (${refId})`}
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#EEF1F5;">
    <tr>
      <td align="center" style="padding:32px 12px 40px 12px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:640px;">
          <tr>
            <td style="border-radius:24px 24px 0 0;overflow:hidden;">
              ${buildChapterEmailBannerHtml('GDGOC', letterConfig.bannerVariant || 'dark')}
            </td>
          </tr>
          <tr>
            <td style="background:#FFFFFF;border-radius:0 0 24px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="padding:36px 40px 0 40px;">
                    <div style="display:inline-block;padding:4px 12px;border-radius:100px;background:${isTerm ? '#FCE8E6' : '#E8F0FE'};color:${isTerm ? '#C5221F' : '#1A73E8'};font-size:12px;font-weight:700;margin-bottom:16px;">
                      ${isTerm ? 'GDGoC · OFFICIAL TENURE CONCLUSION' : 'GDGoC · OFFICIAL VERIFIED APPOINTMENT'}
                    </div>
                    <p style="margin:0 0 16px 0;font-size:16px;line-height:24px;color:#444746;">Hi ${member.name},</p>
                    <p style="margin:0 0 16px 0;font-size:24px;line-height:32px;font-weight:600;color:#1f1f1f;letter-spacing:-0.3px;">
                      ${isTerm
                        ? `Notice of tenure conclusion as ${member.designation || member.roleType} at Google Developer Groups on Campus.`
                        : `Welcome to Google Developer Groups on Campus (GDGoC) as ${member.designation || member.roleType}!`}
                    </p>
                    <p style="margin:0 0 24px 0;font-size:15px;line-height:24px;color:#444746;">
                      ${isTerm
                        ? `This is an official communication from <strong>Google Developer Groups on Campus — ITM (SLS) Baroda University</strong> regarding the conclusion of your tenure in the <strong>${member.department || 'Core Team'}</strong> effective <strong>${issueDate}</strong>.`
                        : `On behalf of <strong>Google Developer Groups on Campus (GDGoC)</strong> at <strong>ITM (SLS) Baroda University</strong>, we are excited to confirm your appointment in the <strong>${member.department || 'Core Team'}</strong> for <strong>${tenure}</strong>. Join us in building Android, Flutter, Web, Cloud, and AI developer communities on campus.`}
                    </p>
                    ${customGreetingNote ? `
                    <div style="background:#F0F4F9;border-left:4px solid #1A73E8;border-radius:0 12px 12px 0;padding:14px 16px;margin:0 0 24px 0;font-size:14px;color:#1f1f1f;line-height:22px;">
                      <strong>Note from GDGoC Leadership:</strong><br/>${customGreetingNote}
                    </div>
                    ` : ''}
                    <table role="presentation" border="0" cellspacing="0" cellpadding="0">
                      <tr>
                        <td align="center" style="border-radius:100px;background:#1A73E8;">
                          <a href="${verifyHref}" target="_blank" rel="noopener" style="display:inline-block;padding:14px 36px;font-size:15px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:100px;">
                            ${isTerm ? 'View Official GDGoC Notice' : 'View &amp; Verify GDGoC Offer Letter'}&nbsp;&nbsp;&rarr;
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding:32px 40px 0 40px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td width="10" style="width:10px;"><div style="width:10px;height:10px;background:#1A73E8;border-radius:50%;"></div></td>
                        <td><div style="height:2px;background:#1A73E8;"></div></td>
                        <td width="10" style="width:10px;"><div style="width:10px;height:10px;background:#1A73E8;border-radius:50%;"></div></td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding:24px 40px 0 40px;">
                    <p style="margin:0 0 14px 0;font-size:20px;line-height:28px;font-weight:600;color:#1f1f1f;">GDGoC Credential Details:</p>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#F0F4F9;border-radius:20px;">
                      <tr>
                        <td style="padding:16px;">
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#FFFFFF;border:1px solid #E1E3E1;border-radius:16px;margin-bottom:12px;">
                            <tr>
                              <td style="padding:18px 20px;">
                                <p style="margin:0 0 4px 0;font-size:12px;font-weight:700;color:#188038;">GDGoC VERIFIED &middot; ${refId}</p>
                                <p style="margin:0 0 10px 0;font-size:17px;font-weight:600;color:#1f1f1f;">${member.name}</p>
                                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-size:13.5px;line-height:22px;color:#444746;">
                                  <tr><td width="40%"><strong>Role:</strong></td><td>${member.designation || member.roleType}</td></tr>
                                  <tr><td><strong>Wing:</strong></td><td>${member.department || 'Core Leadership'}</td></tr>
                                  <tr><td><strong>Tenure:</strong></td><td>${tenure}</td></tr>
                                  <tr><td><strong>Issue Date:</strong></td><td>${issueDate}</td></tr>
                                </table>
                              </td>
                            </tr>
                          </table>
                          ${member.responsibilities && member.responsibilities.length > 0 && !isTerm ? `
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#FFFFFF;border:1px solid #E1E3E1;border-radius:16px;">
                            <tr>
                              <td style="padding:18px 20px;">
                                <p style="margin:0 0 6px 0;font-size:12px;font-weight:700;color:#1A73E8;">KEY RESPONSIBILITIES</p>
                                <ul style="margin:0;padding-left:18px;font-size:13.5px;line-height:22px;color:#444746;">
                                  ${member.responsibilities.map(r => `<li style="margin-bottom:4px;">${r}</li>`).join('')}
                                </ul>
                              </td>
                            </tr>
                          </table>
                          ` : ''}
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding:28px 40px 36px 40px;">
                    <p style="margin:0;font-size:15px;line-height:24px;color:#444746;">Best regards,</p>
                    <p style="margin:2px 0 0 0;font-size:16px;line-height:24px;font-weight:600;color:#1f1f1f;">Google Developer Groups on Campus &middot; ITM (SLS) Baroda University</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:28px 40px 0 40px;">
              <table role="presentation" width="120" cellspacing="0" cellpadding="0" border="0" style="width:120px;">
                <tr>
                  <td width="30" height="4" style="width:30px;height:4px;background:#1A73E8;"></td>
                  <td width="30" height="4" style="width:30px;height:4px;background:#EA4335;"></td>
                  <td width="30" height="4" style="width:30px;height:4px;background:#FBBC04;"></td>
                  <td width="30" height="4" style="width:30px;height:4px;background:#34A853;"></td>
                </tr>
              </table>
              <p style="margin:16px 0 4px 0;font-size:13px;font-weight:600;color:#1f1f1f;">Google Developer Group &bull; ITM (SLS) Baroda University</p>
              <p style="margin:0;font-size:12px;color:#5e5e5e;"><a href="mailto:${officialSenderEmail}" style="color:#1A73E8;text-decoration:none;">${officialSenderEmail}</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
    : `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${subject}</title>
</head>
<body style="margin:0;padding:0;background-color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0f172a;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:620px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="padding:0;">
              ${buildChapterEmailBannerHtml(activeClub.id, letterConfig.bannerVariant)}
            </td>
          </tr>
          <tr>
            <td style="padding:32px 32px 20px 32px;text-align:left;">
              <div style="display:inline-block;padding:4px 12px;border-radius:20px;background:${isTerm ? '#fee2e2' : '#ffedd5'};color:${isTerm ? '#991b1b' : '#9a3412'};font-size:11px;font-weight:800;margin-bottom:14px;">
                ${isTerm ? 'OFFICIAL TENURE CONCLUSION NOTICE' : (isAWS ? 'AWS BUILDER CREDENTIAL' : 'TECHNO LAB CREDENTIAL')}
              </div>
              <h2 style="margin:0 0 10px 0;font-size:22px;font-weight:800;color:#0f172a;">
                ${isTerm ? `Notice of Tenure Conclusion, ${member.name}` : `Congratulations, ${member.name}!`}
              </h2>
              <p style="margin:0 0 18px 0;font-size:15px;color:#475569;line-height:1.6;">
                ${isTerm
                  ? `Your tenure as <strong>${member.designation || member.roleType}</strong> in <strong>${member.department || 'Core Team'}</strong> (${activeClub.name}) stands concluded effective <strong>${issueDate}</strong>.`
                  : isAWS
                    ? `You have been officially appointed as <strong>${member.designation || member.roleType}</strong> in <strong>${member.department || 'Core Team'}</strong> at <strong>${activeClub.name}</strong> for <strong>${tenure}</strong>. Get ready to lead cloud workshops, AWS labs, and campus hackathons.`
                    : `You have been officially appointed as <strong>${member.designation || member.roleType}</strong> in <strong>${member.department || 'Core Team'}</strong> at <strong>${activeClub.name}</strong> for <strong>${tenure}</strong>. Get ready to drive software engineering, technical workshops, and campus innovation.`}
              </p>
              ${customGreetingNote ? `
              <div style="background:#f8fafc;border-left:4px solid ${activeClub.primaryColor || '#0284c7'};padding:12px 14px;margin-bottom:18px;font-size:13.5px;color:#1e293b;">
                <strong>Leadership Note:</strong><br/>${customGreetingNote}
              </div>
              ` : ''}
              <div style="background:#0b1324;border-radius:12px;padding:18px 20px;color:#ffffff;margin-bottom:22px;">
                <div style="font-size:11px;color:${activeClub.primaryColor || '#38bdf8'};font-weight:800;margin-bottom:8px;">CREDENTIAL REFERENCE: ${refId}</div>
                <div style="font-size:13px;line-height:1.7;">
                  <div><strong>Name:</strong> ${member.name}</div>
                  <div><strong>Designation:</strong> ${member.designation || member.roleType}</div>
                  <div><strong>Department:</strong> ${member.department || 'Core Leadership'}</div>
                  <div><strong>Tenure:</strong> ${tenure} &bull; <strong>Issued:</strong> ${issueDate}</div>
                </div>
              </div>
              <div style="text-align:center;">
                <a href="${verifyHref}" target="_blank" rel="noopener" style="display:inline-block;padding:13px 30px;background:${activeClub.primaryColor || '#0f172a'};color:#ffffff;font-size:14px;font-weight:700;border-radius:8px;text-decoration:none;">
                  ${isTerm ? 'View Official Notice' : 'View &amp; Verify Official Letter'}
                </a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 24px;text-align:center;font-size:12px;color:#64748b;">
              <strong>${activeClub.name}</strong> &bull; ITM (SLS) Baroda University &bull; <a href="mailto:${officialSenderEmail}" style="color:#0284c7;text-decoration:none;">${officialSenderEmail}</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  // Plain Text Version
  const plainText = `🎉 CONGRATULATIONS, ${member.name.toUpperCase()}!

On behalf of ${activeClub.name} and ITM (sls) Baroda University, Department of Computer Science & Engineering, we are delighted to present your Official Appointment & Joining Letter.

==================================================
OFFICIAL APPOINTMENT CREDENTIALS
==================================================
• Candidate Name: ${member.name}
• Designation / Role: ${member.designation || member.roleType}
• Department / Wing: ${member.department || 'General Track'}
• Credential Ref ID: ${refId}
• Academic Tenure: ${tenure}
• Date of Issuance: ${issueDate}
• Institution: ITM (sls) Baroda University, Vadodara, Gujarat

${customGreetingNote ? `Message from Chapter Leadership:\n${customGreetingNote}\n\n` : ''}${member.responsibilities && member.responsibilities.length > 0 ? `Key Scope of Responsibilities:\n${member.responsibilities.map(r => `• ${r}`).join('\n')}\n\n` : ''}This document confirms your verified appointment. For inquiries, contact the official chapter desk at ${officialSenderEmail}.

Warm regards,
${activeClub.name} Leadership Team
Department of Computer Science & Engineering
ITM (sls) Baroda University, Vadodara
"Think Big... Think Beyond"`;

  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(recipientEmail)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(plainText)}`;
  const mailtoUrl = `mailto:${recipientEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(plainText)}`;

  // 1-Click Direct Email Service Dispatch (React / ASP.NET equivalent)
  const handleDirectEmailDispatch = async () => {
    if (!recipientEmail || !recipientEmail.includes('@')) {
      Swal.fire({
        icon: 'warning',
        title: 'Invalid Email Address',
        text: 'Please enter a valid candidate email (e.g. name@gmail.com).',
        background: '#0f172a',
        color: '#f8fafc',
        confirmButtonColor: '#ff9900'
      });
      return;
    }

    setIsSending(true);

    if (onUpdateMemberEmail) {
      onUpdateMemberEmail(recipientEmail);
    }

    try {
      // 1. Generate crystal clear PDF attachment from the active joining letter DOM
      let pdfBase64 = null;
      const letterElement = document.getElementById('printable-letter');
      if (letterElement) {
        try {
          const html2pdfModule = await import('html2pdf.js');
          const html2pdf = html2pdfModule.default || html2pdfModule;
          const opt = {
            margin: [0, 0, 0, 0],
            filename: `${(member.name || 'Joining_Letter').replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2.2, useCORS: true, letterRendering: true, logging: false },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
          };
          pdfBase64 = await html2pdf().set(opt).from(letterElement).outputPdf('datauristring');
        } catch (pdfErr) {
          console.warn('[PDF Attachment Generation Fallback]:', pdfErr);
        }
      }

      // 2. Dispatch email with PDF attachment via Nodemailer
      const result = await sendDirectReactEmail({
        toEmail: recipientEmail,
        toName: member.name,
        subject: subject,
        htmlContent: certifierHtml,
        plainText: plainText,
        pdfBase64: pdfBase64,
        clubConfig: activeClub,
        letterConfig: letterConfig,
        member: member,
        customNote: customGreetingNote
      });

      setIsSending(false);

      if (result.isDelivered) {
        Swal.fire({
          icon: 'success',
          title: 'Offer Letter Delivered!',
          html: `
            <div style="text-align: left; font-size: 13.5px; color: #cbd5e1; line-height: 1.6;">
              <p>Your official appointment letter and PDF attachment have been sent successfully via <strong>${result.deliveryMethod}</strong>:</p>
              <div style="background: rgba(15, 23, 42, 0.85); padding: 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1); margin: 10px 0;">
                <p style="margin: 0;"><strong>👤 Recipient:</strong> ${recipientEmail}</p>
                <p style="margin: 4px 0 0 0;"><strong>🏛️ From Desk:</strong> ${officialSenderEmail}</p>
                <p style="margin: 4px 0 0 0; color: #38bdf8;"><strong>⚡ Engine:</strong> ${result.deliveryMethod}</p>
                <p style="margin: 4px 0 0 0; color: #34d399;"><strong>✓ Status:</strong> Delivered to inbox with PDF attached 📎</p>
              </div>
              <div style="display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap;">
                <a href="${gmailUrl}" target="_blank" rel="noopener noreferrer" 
                   style="display: inline-flex; align-items: center; gap: 4px; padding: 8px 14px; background: #ea4335; color: #fff; text-decoration: none; border-radius: 6px; font-weight: 700; font-size: 12.5px;">
                  ✉️ Open Sent in Gmail
                </a>
                <a href="${mailtoUrl}" 
                   style="display: inline-flex; align-items: center; gap: 4px; padding: 8px 14px; background: #0284c7; color: #fff; text-decoration: none; border-radius: 6px; font-weight: 700; font-size: 12.5px;">
                  📧 Default Mail App
                </a>
              </div>
            </div>
          `,
          background: '#0f172a',
          color: '#f8fafc',
          confirmButtonColor: '#10b981',
          confirmButtonText: 'Done'
        });
      } else {
        Swal.fire({
          icon: 'warning',
          title: 'Direct SMTP Delivery Pending',
          html: `
            <div style="text-align: left; font-size: 13.5px; color: #cbd5e1; line-height: 1.6;">
              <p>The letter was logged to the database, but direct Nodemailer dispatch requires the Gmail App Password in Vercel.</p>
              <div style="background: rgba(15, 23, 42, 0.85); padding: 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1); margin: 10px 0;">
                <p style="margin: 0; color: #f59e0b;"><strong>⚠️ Reason:</strong> ${result.data?.message || 'SMTP Authentication required'}</p>
              </div>
              <p style="font-size: 12px; color: #94a3b8; margin: 8px 0;">You can send it manually with 1-click:</p>
              <div style="display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap;">
                <a href="${gmailUrl}" target="_blank" rel="noopener noreferrer" 
                   style="display: inline-flex; align-items: center; gap: 4px; padding: 8px 14px; background: #ea4335; color: #fff; text-decoration: none; border-radius: 6px; font-weight: 700; font-size: 12.5px;">
                  ✉️ Send via Gmail Web
                </a>
              </div>
            </div>
          `,
          background: '#0f172a',
          color: '#f8fafc',
          confirmButtonColor: '#f59e0b',
          confirmButtonText: 'OK'
        });
      }
    } catch (err) {
      setIsSending(false);
      Swal.fire({
        icon: 'error',
        title: 'Dispatch Failed',
        text: err.message || 'Could not send email.',
        background: '#0f172a',
        color: '#f8fafc'
      });
    }
  };

  const handleCopyHtml = () => {
    navigator.clipboard.writeText(certifierHtml);
    setCopiedStatus(true);
    setTimeout(() => setCopiedStatus(false), 2500);
  };

  const handleCopyText = () => {
    navigator.clipboard.writeText(plainText);
    setCopiedTextStatus(true);
    setTimeout(() => setCopiedTextStatus(false), 2500);
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    saveEmailConfig(emailConfig);
    Swal.fire({
      icon: 'success',
      title: 'Email Configuration Saved',
      text: 'React EmailJS / SMTP service keys updated successfully!',
      background: '#0f172a',
      color: '#f8fafc',
      confirmButtonColor: '#10b981'
    });
    setActiveTab('compose');
  };

  return (
    <div className="modal-overlay" style={{ background: 'rgba(10, 15, 29, 0.92)', backdropFilter: 'blur(10px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '10px' }}>
      <div className="modal-card certifier-email-modal-card">

        {/* Modal Header */}
        <div className="certifier-header-wrap">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '22px' }}>✨</span>
            <div>
              <h3 className="certifier-header-title" style={{ margin: 0, fontSize: '16.5px', fontWeight: 800, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                React Email Service &amp; Certifier Greeting Desk
                <span style={{ fontSize: '10px', background: 'rgba(56, 189, 248, 0.18)', color: '#38bdf8', padding: '2px 8px', borderRadius: '12px', border: '1px solid #38bdf8' }}>
                  ASP.NET Mail Equivalent
                </span>
              </h3>
              <p className="certifier-header-sub" style={{ margin: '2px 0 0 0', fontSize: '11.5px', color: '#94a3b8' }}>
                Official appointment sender: <strong>{officialSenderEmail}</strong>
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' }}>
            <div style={{ display: 'flex', background: 'rgba(30, 41, 59, 0.8)', padding: '3px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.08)' }}>
              <button
                type="button"
                onClick={() => setActiveTab('compose')}
                style={{ background: activeTab === 'compose' ? '#0284c7' : 'transparent', color: '#fff', border: 'none', borderRadius: '6px', padding: '5px 10px', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
              >
                ✉️ Compose
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                style={{ background: activeTab === 'settings' ? '#0284c7' : 'transparent', color: '#fff', border: 'none', borderRadius: '6px', padding: '5px 10px', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
              >
                ⚙️ Keys
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('logs')}
                style={{ background: activeTab === 'logs' ? '#0284c7' : 'transparent', color: '#fff', border: 'none', borderRadius: '6px', padding: '5px 10px', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
              >
                📜 Logs
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '20px', cursor: 'pointer', padding: '4px 6px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              title="Close Dialog"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Mobile Sub-Tab Switcher (Visible only on screens <= 860px) */}
        {activeTab === 'compose' && (
          <div className="certifier-mobile-tab-bar">
            <button
              type="button"
              onClick={() => setMobileSubTab('editor')}
              style={{
                flex: 1,
                background: mobileSubTab === 'editor' ? '#0284c7' : 'rgba(255,255,255,0.06)',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
                padding: '8px 12px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px'
              }}
            >
              ✍️ Email Controls &amp; Send
            </button>
            <button
              type="button"
              onClick={() => setMobileSubTab('preview')}
              style={{
                flex: 1,
                background: mobileSubTab === 'preview' ? '#0284c7' : 'rgba(255,255,255,0.06)',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
                padding: '8px 12px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px'
              }}
            >
              👁️ Live Certifier Preview
            </button>
          </div>
        )}

        {/* Modal Body Container */}
        {activeTab === 'compose' && (
          <div className="certifier-grid-layout">

            {/* Left Column: Dispatch Controls */}
            <div
              className="certifier-controls-col"
              style={{
                padding: '20px',
                borderRight: '1px solid rgba(255,255,255,0.08)',
                overflowY: 'auto',
                display: typeof window !== 'undefined' && window.innerWidth <= 860 && mobileSubTab === 'preview' ? 'none' : 'flex',
                flexDirection: 'column',
                gap: '14px',
                background: 'rgba(15, 23, 42, 0.6)'
              }}
            >

              {/* Letter Type Switcher: Joining vs Termination */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <button
                  type="button"
                  onClick={() => setLetterType('joining')}
                  style={{
                    padding: '8px 10px',
                    borderRadius: '8px',
                    border: letterType === 'joining' ? '1.5px solid #0284c7' : '1px solid rgba(255,255,255,0.12)',
                    background: letterType === 'joining' ? 'rgba(2, 132, 199, 0.2)' : 'rgba(30, 41, 59, 0.6)',
                    color: '#f8fafc',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Offer / Joining Email
                </button>
                <button
                  type="button"
                  onClick={() => setLetterType('termination')}
                  style={{
                    padding: '8px 10px',
                    borderRadius: '8px',
                    border: letterType === 'termination' ? '1.5px solid #ef4444' : '1px solid rgba(255,255,255,0.12)',
                    background: letterType === 'termination' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(30, 41, 59, 0.6)',
                    color: '#f8fafc',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Termination Letter Email
                </button>
              </div>

              {/* Official Sender Box */}
              <div style={{ background: 'rgba(30, 41, 59, 0.7)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '10px', padding: '12px' }}>
                <span style={{ fontSize: '10.5px', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>🏛️ Official Sender Desk</span>
                <div style={{ fontSize: '13.5px', fontWeight: 800, color: activeClub.primaryColor || '#38bdf8', marginTop: '2px' }}>
                  {activeClub.name}
                </div>
                <div style={{ fontSize: '12px', color: '#cbd5e1' }}>
                  &lt;{officialSenderEmail}&gt;
                </div>
              </div>

              {/* Recipient Email Input */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#f8fafc', marginBottom: '4px' }}>
                  🎓 Candidate Recipient Email:
                </label>
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRecipientEmail(val);
                    if (onUpdateMemberEmail) onUpdateMemberEmail(val);
                  }}
                  placeholder="e.g. candidate@gmail.com"
                  style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #475569', borderRadius: '8px', padding: '10px 12px', color: '#ffffff', fontSize: '13.5px', outline: 'none' }}
                />
                <span style={{ fontSize: '11px', color: '#38bdf8', marginTop: '4px', display: 'block' }}>
                  ✓ Direct delivery to any @gmail.com, Yahoo, Outlook, or institutional email
                </span>
              </div>

              {/* Personal Chapter Note */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#f8fafc', marginBottom: '4px' }}>
                  ✍️ Optional Leadership Congratulatory Note:
                </label>
                <textarea
                  value={customGreetingNote}
                  onChange={(e) => setCustomGreetingNote(e.target.value)}
                  placeholder="e.g. We are thrilled to welcome you to the core team! Looking forward to building revolutionary tech together."
                  rows={3}
                  style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #475569', borderRadius: '8px', padding: '10px 12px', color: '#ffffff', fontSize: '12.5px', outline: 'none', resize: 'vertical' }}
                />
              </div>

              {/* Letter Metadata Details */}
              <div style={{ background: 'rgba(2, 132, 199, 0.08)', borderLeft: '3px solid #38bdf8', padding: '10px 12px', borderRadius: '0 8px 8px 0', fontSize: '11.5px', color: '#94a3b8' }}>
                <div><strong>Candidate:</strong> <span style={{ color: '#fff' }}>{member.name}</span></div>
                <div><strong>Role:</strong> <span style={{ color: '#38bdf8' }}>{member.designation || member.roleType}</span></div>
                <div><strong>Ref ID:</strong> <span style={{ color: '#fbbf24' }}>{refId}</span></div>
              </div>

              {/* Action Buttons */}
              <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>

                {/* Primary Direct React Email Dispatch */}
                <button
                  type="button"
                  onClick={handleDirectEmailDispatch}
                  disabled={isSending}
                  style={{
                    background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '12px',
                    fontSize: '14px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    boxShadow: '0 4px 14px rgba(2, 132, 199, 0.4)',
                    minHeight: '44px'
                  }}
                >
                  <span>{isSending ? '⏳ Sending via React Service...' : '⚡ Send Direct to Candidate Inbox'}</span>
                </button>

                {/* 1-Click Gmail Composer Fallback */}
                <a
                  href={gmailUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    background: 'linear-gradient(135deg, #ea4335 0%, #c5221f 100%)',
                    color: '#ffffff',
                    textDecoration: 'none',
                    borderRadius: '8px',
                    padding: '10px',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    boxShadow: '0 4px 12px rgba(234, 67, 53, 0.3)',
                    minHeight: '40px'
                  }}
                >
                  <span>🚀 Launch 1-Click Official Gmail</span>
                </a>

                {/* Copy Buttons */}
                <div className="certifier-btn-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={handleCopyHtml}
                    style={{
                      background: '#1e293b',
                      color: copiedStatus ? '#34d399' : '#38bdf8',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '8px',
                      padding: '8px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '4px',
                      minHeight: '38px'
                    }}
                  >
                    <span>{copiedStatus ? '✅ Copied HTML!' : '📋 Copy Rich HTML'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyText}
                    style={{
                      background: '#1e293b',
                      color: copiedTextStatus ? '#34d399' : '#cbd5e1',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '8px',
                      padding: '8px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '4px',
                      minHeight: '38px'
                    }}
                  >
                    <span>{copiedTextStatus ? '✅ Copied Text!' : '📄 Copy Plain Text'}</span>
                  </button>
                </div>
              </div>

            </div>

            {/* Right Column: Live Certifier.io Email Preview */}
            <div
              className="certifier-preview-col"
              style={{
                display: typeof window !== 'undefined' && window.innerWidth <= 860 && mobileSubTab === 'editor' ? 'none' : 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                background: '#0f172a'
              }}
            >
              <div style={{ background: '#1e293b', padding: '10px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                <span style={{ fontSize: '11px', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  👁️ Live Certifier.io Template Preview
                </span>
                <span style={{ fontSize: '11px', color: '#38bdf8' }}>
                  Verified Official Letter
                </span>
              </div>

              {/* Embedded Live HTML Preview */}
              <div className="certifier-preview-frame">
                <div
                  dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(certifierHtml) }}
                  style={{ width: '100%', maxWidth: '620px' }}
                />
              </div>
            </div>

          </div>
        )}

        {/* Tab 2: Service Settings (ASP.NET appsettings.json equivalent) */}
        {activeTab === 'settings' && (
          <div style={{ padding: '24px', overflowY: 'auto', flex: 1, background: '#0b1324' }}>
            <div style={{ maxWidth: '600px', margin: '0 auto', background: 'rgba(30, 41, 59, 0.6)', padding: '20px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)' }}>
              <h4 style={{ margin: '0 0 8px 0', fontSize: '15px', color: '#f8fafc', fontWeight: 700 }}>
                ⚙️ React Email Engine Configuration (EmailJS / Custom Keys)
              </h4>
              <p style={{ margin: '0 0 16px 0', fontSize: '12px', color: '#94a3b8' }}>
                Just like configuring SMTP credentials in ASP.NET <code>web.config</code>, you can add your EmailJS keys here or leave empty to use backend Node SMTP and direct dispatch.
              </p>

              <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '4px' }}>
                    EmailJS Service ID:
                  </label>
                  <input
                    type="text"
                    value={emailConfig.serviceId}
                    onChange={(e) => setEmailConfigState({ ...emailConfig, serviceId: e.target.value })}
                    placeholder="e.g. service_aws_itmbu"
                    style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #475569', borderRadius: '6px', padding: '8px 10px', color: '#fff', fontSize: '13px' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '4px' }}>
                    EmailJS Template ID:
                  </label>
                  <input
                    type="text"
                    value={emailConfig.templateId}
                    onChange={(e) => setEmailConfigState({ ...emailConfig, templateId: e.target.value })}
                    placeholder="e.g. template_offer_letter"
                    style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #475569', borderRadius: '6px', padding: '8px 10px', color: '#fff', fontSize: '13px' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '4px' }}>
                    EmailJS Public Key:
                  </label>
                  <input
                    type="password"
                    value={emailConfig.publicKey}
                    onChange={(e) => setEmailConfigState({ ...emailConfig, publicKey: e.target.value })}
                    placeholder="e.g. user_xxxxxxxxxxxxxxx"
                    style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid #475569', borderRadius: '6px', padding: '8px 10px', color: '#fff', fontSize: '13px' }}
                  />
                </div>

                <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                  <button
                    type="submit"
                    style={{ background: '#0284c7', color: '#fff', border: 'none', borderRadius: '6px', padding: '10px 18px', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}
                  >
                    💾 Save Email Keys
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('compose')}
                    style={{ background: '#334155', color: '#fff', border: 'none', borderRadius: '6px', padding: '10px 16px', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}
                  >
                    Back to Compose
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Tab 3: Dispatch Logs */}
        {activeTab === 'logs' && (
          <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1, background: '#0b1324' }}>
            <h4 style={{ margin: '0 0 12px 0', fontSize: '15px', color: '#f8fafc', fontWeight: 700 }}>
              📜 Recent Offer Letter Dispatch Audit Logs
            </h4>
            {recentLogs.length === 0 ? (
              <p style={{ color: '#94a3b8', fontSize: '13px' }}>No dispatches recorded yet in this browser session.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {recentLogs.map((log) => (
                  <div key={log.id} style={{ background: 'rgba(30, 41, 59, 0.6)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '8px', padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <span style={{ fontWeight: 700, color: '#f8fafc', fontSize: '13px' }}>{log.recipient_name}</span>
                      <span style={{ color: '#94a3b8', fontSize: '12px', marginLeft: '6px' }}>&lt;{log.recipient_email}&gt;</span>
                      <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                        Ref: {log.ref_id} • Engine: {log.delivery_method} • {new Date(log.timestamp).toLocaleTimeString()}
                      </div>
                    </div>
                    <span style={{ fontSize: '11px', fontWeight: 800, color: log.delivery_status === 'DELIVERED' ? '#34d399' : '#38bdf8', background: 'rgba(56, 189, 248, 0.1)', padding: '3px 8px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)' }}>
                      {log.delivery_status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}

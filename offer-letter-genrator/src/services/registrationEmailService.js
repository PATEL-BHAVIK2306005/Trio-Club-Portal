import { sendDirectReactEmail, getMasterSmtpConfig } from './reactEmailService';

const CHAPTER_LABELS = {
  AWS_SBG: 'AWS Student Builder Group',
  TECHNO_LAB: 'Techno Lab',
  GDGOC: 'Google Developer Groups on Campus (GDGoC)'
};

const CHAPTER_COLORS = {
  AWS_SBG: '#FF9900',
  TECHNO_LAB: '#0EA5E9',
  GDGOC: '#1A73E8'
};

export function generateRegistrationToken() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const bytes = new Uint8Array(6);
    window.crypto.getRandomValues(bytes);
    for (let i = 0; i < bytes.length; i += 1) {
      suffix += alphabet[bytes[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < 6; i += 1) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  const year = new Date().getFullYear();
  return `QCC-${year}-${suffix}`;
}

function esc(val) {
  return String(val ?? '—')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function chapterLabel(code) {
  return CHAPTER_LABELS[code] || code || 'ITMBU Chapter';
}

function chapterAccent(code) {
  return CHAPTER_COLORS[code] || '#1A73E8';
}

function buildDetailRows(user) {
  const rows = [
    ['1. Full Name', user.full_name],
    ['2. College Email', user.email],
    ['3. Enrollment Number', user.enrollment],
    ['4. Phone / WhatsApp', user.phone],
    ['5. Chapter', chapterLabel(user.chapter)],
    ['6. Department / Branch', user.department],
    ['7. Semester / Year', user.semester],
    ['8. Wing / Track Interest', user.track_interest],
    ['9. GitHub / LinkedIn', user.profile_url],
    ['10. Skills / Reason to Join', user.statement]
  ];
  return rows
    .map(
      ([label, value]) =>
        `<tr>
          <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#475569;font-weight:600;width:42%;">${esc(label)}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;">${esc(value || '—')}</td>
        </tr>`
    )
    .join('');
}

function wrapEmailShell({ title, badge, accent, bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#eef2f6;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef2f6;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background:#0f172a;padding:20px 24px;border-bottom:4px solid ${accent};">
              <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:${accent};font-weight:700;">${esc(badge)}</div>
              <div style="font-size:20px;font-weight:700;color:#ffffff;margin-top:4px;">${esc(title)}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:14px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;text-align:center;">
              ITM (sls) Baroda University &bull; Trio Club Portal (AWS SBG &bull; Techno Lab &bull; GDGoC)
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function tokenBoxHtml(token, accent) {
  return `<div style="margin:18px 0;padding:16px;border-radius:10px;background:#f8fafc;border:2px dashed ${accent};text-align:center;">
    <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#475569;font-weight:700;">Registration Verification Token</div>
    <div style="font-size:22px;font-weight:800;letter-spacing:0.12em;color:#0f172a;margin-top:6px;font-family:'Courier New',monospace;">${esc(token)}</div>
    <div style="font-size:11px;color:#64748b;margin-top:4px;">Matched across User &bull; Portal &bull; Email</div>
  </div>`;
}

/**
 * Sends a notification email to the Super Admin when a new user registers.
 */
export async function sendSuperAdminRegistrationAlert({ token, user }) {
  const smtp = getMasterSmtpConfig();
  const adminEmail = smtp.globalDefaultEmail || 'bhavik.itmbu@gmail.com';
  const accent = chapterAccent(user.chapter);
  const portalUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/super_admin?tab=user_admin`
    : 'https://trio-club-portal.vercel.app/super_admin?tab=user_admin';

  const htmlContent = wrapEmailShell({
    title: 'New Chapter Registration Request',
    badge: 'Super Admin Alert',
    accent,
    bodyHtml: `
      <p style="margin:0 0 12px;font-size:14px;color:#1e293b;">
        <strong>${esc(user.full_name)}</strong> has submitted a new onboarding registration for <strong>${esc(chapterLabel(user.chapter))}</strong>.
      </p>
      ${tokenBoxHtml(token, accent)}
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;border-collapse:collapse;">
        ${buildDetailRows(user)}
      </table>
      <div style="margin-top:20px;text-align:center;">
        <a href="${portalUrl}" style="display:inline-block;padding:12px 24px;background:${accent};color:#ffffff;text-decoration:none;border-radius:8px;font-weight:700;font-size:14px;">
          Inspect &amp; Approve in User Admin &rarr;
        </a>
      </div>
    `
  });

  const plainText = `New Registration Request\nToken: ${token}\nName: ${user.full_name}\nEmail: ${user.email}\nEnrollment: ${user.enrollment}\nPhone: ${user.phone}\nChapter: ${chapterLabel(user.chapter)}\nDepartment: ${user.department}\nSemester: ${user.semester}\nTrack: ${user.track_interest}\nProfile: ${user.profile_url || '—'}\nStatement: ${user.statement || '—'}\n\nReview at: ${portalUrl}`;

  return sendDirectReactEmail({
    toEmail: adminEmail,
    toName: 'Super Admin',
    subject: `[New Registration] ${user.full_name} — Token ${token}`,
    htmlContent,
    plainText,
    clubConfig: { id: user.chapter || 'AWS_SBG', name: chapterLabel(user.chapter) },
    letterConfig: { letterRefId: token },
    member: { name: user.full_name, roleType: 'Applicant', designation: 'Pending Onboarding', department: user.department },
    customNote: `Registration Token: ${token}`
  });
}

/**
 * 11th Email — Separate Registration Confirmation Email sent to the user immediately on signup.
 */
export async function sendRegistrationConfirmationEmail({ token, user }) {
  const accent = chapterAccent(user.chapter);
  const htmlContent = wrapEmailShell({
    title: 'Registration Request Received',
    badge: 'Confirmation Email',
    accent,
    bodyHtml: `
      <p style="margin:0 0 12px;font-size:14px;color:#1e293b;">Hi <strong>${esc(user.full_name)}</strong>,</p>
      <p style="margin:0 0 12px;font-size:14px;color:#334155;line-height:1.5;">
        Thank you for submitting your onboarding application to <strong>${esc(chapterLabel(user.chapter))}</strong>.
        Your request is now queued for review by the chapter Super Admin.
      </p>
      ${tokenBoxHtml(token, accent)}
      <p style="margin:0 0 10px;font-size:12.5px;color:#475569;font-weight:700;">Summary of your submitted details:</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;border-collapse:collapse;">
        ${buildDetailRows(user)}
      </table>
      <p style="margin:16px 0 0;font-size:13px;color:#475569;line-height:1.5;">
        Please save your token <strong>${esc(token)}</strong>. Once your application is approved, you will receive a separate <strong>Welcome Email</strong> with portal sign-in details.
      </p>
    `
  });

  const plainText = `Hi ${user.full_name},\n\nWe received your registration request for ${chapterLabel(user.chapter)}.\nYour Registration Token: ${token}\n\nYour request is pending Super Admin approval. You will receive a separate Welcome Email once approved.`;

  return sendDirectReactEmail({
    toEmail: user.email,
    toName: user.full_name,
    subject: `Registration Confirmation — ${chapterLabel(user.chapter)} [${token}]`,
    htmlContent,
    plainText,
    clubConfig: { id: user.chapter || 'AWS_SBG', name: chapterLabel(user.chapter) },
    letterConfig: { letterRefId: token },
    member: { name: user.full_name, roleType: 'Applicant', designation: 'Pending Approval', department: user.department },
    customNote: `Registration Confirmation Token: ${token}`
  });
}

/**
 * 12th Email — Separate Welcome Email sent to the user when approved in User Admin.
 */
export async function sendRegistrationWelcomeEmail({ token, user }) {
  const accent = chapterAccent(user.chapter);
  const loginUrl = typeof window !== 'undefined'
    ? window.location.origin
    : 'https://trio-club-portal.vercel.app';
  const displayToken = token || user.registration_token || `QCC-${new Date().getFullYear()}-APPROVED`;

  const htmlContent = wrapEmailShell({
    title: `Welcome to ${chapterLabel(user.chapter)}!`,
    badge: 'Official Welcome Email',
    accent,
    bodyHtml: `
      <p style="margin:0 0 12px;font-size:14px;color:#1e293b;">Hi <strong>${esc(user.full_name)}</strong>,</p>
      <p style="margin:0 0 12px;font-size:14px;color:#334155;line-height:1.5;">
        Congratulations! Your registration has been <strong>approved</strong> by the Super Admin.
        You are now officially welcomed to <strong>${esc(chapterLabel(user.chapter))}</strong>.
      </p>
      ${tokenBoxHtml(displayToken, accent)}
      <div style="margin:14px 0;padding:12px 14px;border-radius:8px;background:#f0fdf4;border:1px solid #bbf7d0;font-size:13px;color:#166534;">
        <div><strong>Chapter:</strong> ${esc(chapterLabel(user.chapter))}</div>
        <div><strong>Assigned Role:</strong> ${esc(user.role || 'member')}</div>
        <div><strong>Track / Wing:</strong> ${esc(user.track_interest || user.department || 'Core Team')}</div>
      </div>
      <div style="margin-top:20px;text-align:center;">
        <a href="${loginUrl}" style="display:inline-block;padding:12px 26px;background:${accent};color:#ffffff;text-decoration:none;border-radius:8px;font-weight:700;font-size:14px;">
          Sign In to Portal &rarr;
        </a>
      </div>
    `
  });

  const plainText = `Hi ${user.full_name},\n\nWelcome to ${chapterLabel(user.chapter)}! Your registration has been approved.\nRegistration Token: ${displayToken}\nAssigned Role: ${user.role || 'member'}\n\nSign in at: ${loginUrl}`;

  return sendDirectReactEmail({
    toEmail: user.email,
    toName: user.full_name,
    subject: `Welcome to ${chapterLabel(user.chapter)}! [${displayToken}]`,
    htmlContent,
    plainText,
    clubConfig: { id: user.chapter || 'AWS_SBG', name: chapterLabel(user.chapter) },
    letterConfig: { letterRefId: displayToken },
    member: { name: user.full_name, roleType: user.role || 'member', designation: user.role || 'member', department: user.department },
    customNote: `Official Welcome Email (${displayToken})`
  });
}

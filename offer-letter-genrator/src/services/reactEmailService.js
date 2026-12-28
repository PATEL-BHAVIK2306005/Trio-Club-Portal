import emailjs from '@emailjs/browser';
import { supabase } from '../lib/supabaseClient';
import { generateWelcomeAdminEmailHtml } from './welcomeEmailTemplate';

// Email configuration defaults (stored per chapter & master superadmin vault)
export const EMAILJS_CONFIG_KEY = 'offer_gen_emailjs_config';
export const SMTP_MASTER_CONFIG_KEY = 'offer_gen_smtp_master_config';
export const DEFAULT_SENDER_EMAIL = 'b04165330noreply@gmail.com';
export const DEFAULT_SENDER_NAME = 'ITMBU Trio Club Portal (No-Reply)';

export function getMasterSmtpConfig() {
  const base = {
    awsEmail: DEFAULT_SENDER_EMAIL,
    technoEmail: DEFAULT_SENDER_EMAIL,
    gdgocEmail: DEFAULT_SENDER_EMAIL,
    globalDefaultEmail: DEFAULT_SENDER_EMAIL,
    globalDefaultSenderName: DEFAULT_SENDER_NAME,
    serviceId: process.env.REACT_APP_EMAILJS_SERVICE_ID || '',
    templateId: process.env.REACT_APP_EMAILJS_TEMPLATE_ID || '',
    publicKey: process.env.REACT_APP_EMAILJS_PUBLIC_KEY || ''
  };
  try {
    const saved = localStorage.getItem(SMTP_MASTER_CONFIG_KEY);
    if (saved) return { ...base, ...JSON.parse(saved) };
  } catch (e) {}
  return base;
}

export async function saveMasterSmtpConfig(cfg) {
  // Non-secret sender address, display name & EmailJS metadata only (SMTP passwords live strictly in server env vars / private DB)
  const sanitized = {
    awsEmail: (cfg?.awsEmail || DEFAULT_SENDER_EMAIL).trim(),
    technoEmail: (cfg?.technoEmail || DEFAULT_SENDER_EMAIL).trim(),
    gdgocEmail: (cfg?.gdgocEmail || DEFAULT_SENDER_EMAIL).trim(),
    globalDefaultEmail: (cfg?.globalDefaultEmail || DEFAULT_SENDER_EMAIL).trim(),
    globalDefaultSenderName: (cfg?.globalDefaultSenderName || DEFAULT_SENDER_NAME).trim(),
    serviceId: cfg?.serviceId || process.env.REACT_APP_EMAILJS_SERVICE_ID || '',
    templateId: cfg?.templateId || process.env.REACT_APP_EMAILJS_TEMPLATE_ID || '',
    publicKey: cfg?.publicKey || process.env.REACT_APP_EMAILJS_PUBLIC_KEY || ''
  };
  try {
    localStorage.setItem(SMTP_MASTER_CONFIG_KEY, JSON.stringify(sanitized));
  } catch (e) {}

  try {
    await supabase
      .from('brandings')
      .upsert(
        {
          organization: 'GLOBAL_SMTP_CONFIG',
          config: sanitized,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'organization' }
      );
  } catch (e) {
    console.warn('[Supabase SMTP Sync Notice]:', e?.message || e);
  }
  return sanitized;
}

/**
 * Write-only secure helper: saves a chapter's SMTP email & 16-char Google App Password
 * directly into the RLS-locked `server_smtp_secrets` table via the serverless admin API.
 * No SQL required for non-tech Super Admins; password is never returned to the browser.
 */
export async function saveSmtpSecretToServer({ clubId, smtpUser, smtpPass }) {
  const cleanPass = String(smtpPass || '').replace(/\s+/g, '');
  if (!cleanPass) return { ok: true, skipped: true };

  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData?.session?.access_token;
  if (!accessToken) {
    return { ok: false, error: 'Please sign in as Super Admin to save SMTP credentials.' };
  }

  try {
    const res = await fetch('/api/admin/save-smtp-secret', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        clubId: clubId || 'DEFAULT',
        smtpUser: String(smtpUser || '').trim(),
        smtpPass: cleanPass
      })
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.ok) {
      return { ok: false, error: json?.error || `HTTP ${res.status}` };
    }
    return { ok: true, clubId: json.clubId, smtpUser: json.smtpUser };
  } catch (err) {
    return { ok: false, error: err?.message || 'Network error saving SMTP secret.' };
  }
}

export async function fetchMasterSmtpConfigFromSupabase() {
  try {
    const { data, error } = await supabase
      .from('brandings')
      .select('config')
      .eq('organization', 'GLOBAL_SMTP_CONFIG')
      .maybeSingle();

    if (!error && data?.config) {
      const merged = { ...getMasterSmtpConfig(), ...data.config };
      try {
        localStorage.setItem(SMTP_MASTER_CONFIG_KEY, JSON.stringify(merged));
      } catch (e) {}
      return merged;
    }
  } catch (e) {
    console.warn('[Supabase SMTP Fetch Notice]:', e?.message || e);
  }
  return getMasterSmtpConfig();
}

export function subscribeToSmtpConfigRealtime(onUpdate) {
  try {
    const channel = supabase
      .channel(`realtime_smtp_cfg_${Date.now()}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'brandings', filter: 'organization=eq.GLOBAL_SMTP_CONFIG' },
        (payload) => {
          if (payload?.new?.config) {
            const merged = { ...getMasterSmtpConfig(), ...payload.new.config };
            try {
              localStorage.setItem(SMTP_MASTER_CONFIG_KEY, JSON.stringify(merged));
            } catch (e) {}
            onUpdate?.(merged);
          }
        }
      )
      .subscribe();
    return channel;
  } catch {
    return null;
  }
}

export function getEmailConfig() {
  const master = getMasterSmtpConfig();
  try {
    const saved = localStorage.getItem(EMAILJS_CONFIG_KEY);
    if (saved) return { ...master, ...JSON.parse(saved) };
  } catch (e) {}
  return master;
}

export async function saveEmailConfig(cfg) {
  localStorage.setItem(EMAILJS_CONFIG_KEY, JSON.stringify(cfg));
  await saveMasterSmtpConfig({ ...getMasterSmtpConfig(), ...cfg });
}

/**
 * Direct React Email Service
 * Routes through active delivery engine:
 * 1. Backend Nodemailer API (/api/send-offer-letter) with Chapter-Specific 16-Char App Password & PDF attachment
 * 2. EmailJS Browser SDK (Direct from React)
 * 3. Supabase Dispatch Audit Logging
 */
export async function sendDirectReactEmail({
  toEmail,
  toName,
  subject,
  htmlContent,
  plainText,
  pdfBase64 = null,
  clubConfig,
  letterConfig = {},
  member,
  customNote = ''
}) {
  if (!toEmail || !toEmail.includes('@')) {
    throw new Error('Valid recipient email address is required (e.g. candidate@gmail.com).');
  }

  const smtpMaster = getMasterSmtpConfig();
  let senderEmail = clubConfig?.email;
  const senderName = smtpMaster.globalDefaultSenderName || clubConfig?.name || DEFAULT_SENDER_NAME;

  if (clubConfig?.id === 'AWS_SBG') {
    senderEmail = smtpMaster.awsEmail || smtpMaster.globalDefaultEmail || DEFAULT_SENDER_EMAIL;
  } else if (clubConfig?.id === 'TECHNO_LAB') {
    senderEmail = smtpMaster.technoEmail || smtpMaster.globalDefaultEmail || DEFAULT_SENDER_EMAIL;
  } else if (clubConfig?.id === 'GDGOC') {
    senderEmail = smtpMaster.gdgocEmail || smtpMaster.globalDefaultEmail || DEFAULT_SENDER_EMAIL;
  } else {
    senderEmail = smtpMaster.globalDefaultEmail || DEFAULT_SENDER_EMAIL;
  }

  const clubName = clubConfig?.name || senderName;
  const refId = member?.letterRefId || letterConfig?.letterRefId || `${clubConfig?.refPrefix || 'OFFER'}-001`;

  const emailjsCfg = getEmailConfig();
  let deliveryMethod = 'Direct Dispatch';
  let isDelivered = false;
  let responseData = null;
  let lastError = null;
  const tierErrors = [];

  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData?.session?.access_token;

  const emailPayload = {
    recipientEmail: toEmail,
    recipientName: toName || member?.name,
    clubId: clubConfig?.id,
    clubName: clubName,
    senderName: senderName,
    senderEmail: senderEmail,
    letterRefId: refId,
    roleType: member?.roleType,
    designation: member?.designation || member?.roleType,
    department: member?.department,
    tenure: letterConfig?.tenure || 'Academic Year 2026 – 2027',
    subject: subject,
    htmlBody: htmlContent,
    plainText: plainText,
    pdfBase64: pdfBase64,
    customNote: customNote
  };

  // 4-Tier Cascading Email Delivery Pipeline
  // Tier 1: Same-origin Vercel Serverless (/api/send-offer-letter)
  // Tier 2: External Backend API (REACT_APP_API_URL/send-offer-letter)
  const apiTargets = ['/api/send-offer-letter'];
  if (process.env.REACT_APP_API_URL) {
    const extUrl = `${process.env.REACT_APP_API_URL.replace(/\/$/, '')}/send-offer-letter`;
    if (!apiTargets.includes(extUrl)) apiTargets.push(extUrl);
  }

  for (let i = 0; i < apiTargets.length && !isDelivered; i += 1) {
    const endpoint = apiTargets[i];
    const tierLabel = i === 0 ? 'Tier 1 (Vercel /api)' : 'Tier 2 (Backend API)';
    try {
      const backendRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
        },
        body: JSON.stringify(emailPayload)
      });

      if (backendRes.ok) {
        const json = await backendRes.json();
        responseData = json;
        if (json.success && json.dispatched) {
          deliveryMethod = i === 0 ? 'Vercel Serverless Nodemailer' : 'Backend Express Nodemailer';
          isDelivered = true;
        } else {
          tierErrors.push(`${tierLabel}: ${json.error || json.message || 'Not dispatched'}`);
        }
      } else {
        const errJson = await backendRes.json().catch(() => ({}));
        responseData = errJson;
        tierErrors.push(`${tierLabel} [${endpoint}]: ${errJson.error || `HTTP ${backendRes.status}`}`);
      }
    } catch (backendErr) {
      tierErrors.push(`${tierLabel} [${endpoint}]: ${backendErr.message || 'Network error'}`);
    }
  }

  // Tier 3: EmailJS Browser SDK if configured
  if (!isDelivered && emailjsCfg.serviceId && emailjsCfg.templateId && emailjsCfg.publicKey) {
    try {
      const emailjsRes = await emailjs.send(
        emailjsCfg.serviceId,
        emailjsCfg.templateId,
        {
          to_email: toEmail,
          to_name: toName || member?.name,
          from_email: senderEmail,
          from_name: clubName,
          subject: subject,
          candidate_role: member?.designation || member?.roleType,
          candidate_dept: member?.department || 'Core Team',
          ref_id: refId,
          tenure: letterConfig?.tenure || 'Academic Year 2026 – 2027',
          issue_date: letterConfig?.issueDate || new Date().toLocaleDateString('en-GB'),
          message_html: htmlContent,
          message_plain: plainText,
          custom_note: customNote
        },
        emailjsCfg.publicKey
      );

      if (emailjsRes.status === 200 || emailjsRes.text === 'OK') {
        deliveryMethod = 'EmailJS React Engine';
        isDelivered = true;
        responseData = emailjsRes;
      }
    } catch (ejsErr) {
      tierErrors.push(`Tier 3 (EmailJS): ${ejsErr?.text || ejsErr?.message || 'Failed'}`);
    }
  }

  // Tier 4: Supabase Edge Function ('send-offer-letter') if deployed
  if (!isDelivered && supabase?.functions?.invoke) {
    try {
      const { data: fnData, error: fnError } = await supabase.functions.invoke('send-offer-letter', {
        body: emailPayload
      });
      if (!fnError && (fnData?.success || fnData?.dispatched)) {
        deliveryMethod = 'Supabase Edge Function';
        isDelivered = true;
        responseData = fnData;
      } else if (fnError) {
        tierErrors.push(`Tier 4 (Supabase Edge): ${fnError.message || 'Unavailable'}`);
      }
    } catch (edgeErr) {
      tierErrors.push(`Tier 4 (Supabase Edge): ${edgeErr?.message || 'Unavailable'}`);
    }
  }

  if (!isDelivered && tierErrors.length > 0) {
    lastError = tierErrors.join(' | ');
  }

  // 3. Log to Supabase Audit DB & LocalStorage
  const logEntry = {
    id: `disp_${Date.now()}`,
    timestamp: new Date().toISOString(),
    recipient_email: toEmail,
    recipient_name: toName || member?.name,
    organization: clubConfig?.id || 'AWS_SBG',
    sender_email: senderEmail,
    ref_id: refId,
    subject: subject,
    delivery_status: isDelivered ? 'DELIVERED' : 'LOGGED_AND_READY',
    delivery_method: deliveryMethod,
    created_at: new Date().toISOString()
  };

  try {
    const existingLogs = JSON.parse(localStorage.getItem('offer_gen_email_logs') || '[]');
    existingLogs.unshift(logEntry);
    localStorage.setItem('offer_gen_email_logs', JSON.stringify(existingLogs.slice(0, 100)));

    if (supabase) {
      await supabase.from('email_dispatches').insert([logEntry]).select();
    }
  } catch (logErr) {
    console.error('Audit log error:', logErr);
  }

  return {
    success: true,
    isDelivered,
    deliveryMethod,
    recipientEmail: toEmail,
    senderEmail: senderEmail,
    refId: refId,
    timestamp: logEntry.timestamp,
    error: lastError,
    data: responseData
  };
}

/**
 * Dispatch 3000-Word Rich HTML Welcome Onboarding & Passkey Email to System Administrators / Users
 */
export async function sendWelcomeOnboardingEmail({
  recipientName,
  recipientEmail,
  username,
  password,
  roleTitle,
  roleBadge,
  clubName = 'AWS Student Builder Group & Techno Lab',
  clubId = 'AWS_SBG',
  scope = 'Dual-Club Universal Governance',
  issuedBy = 'Bhavikkumar Patel (Master Super Administrator)'
}) {
  const htmlContent = generateWelcomeAdminEmailHtml({
    recipientName,
    recipientEmail,
    username,
    password,
    roleTitle,
    roleBadge,
    clubName,
    clubId,
    scope,
    loginUrl: window.location.origin,
    issuedBy
  });

  const plainText = `Official Administrative Onboarding - ITM (sls) Baroda University\n\nDear ${recipientName},\n\nWelcome to the ITMBU Dual-Club Governance Portal. Your administrator account has been provisioned.\n\nUsername: @${username}\nEmail: ${recipientEmail}\nPasskey: ${password}\nRole: ${roleTitle} (${roleBadge})\nScope: ${scope}\n\nLogin at: ${window.location.origin}\n\nITM (sls) Baroda University, Vadodara`;

  return await sendDirectReactEmail({
    toEmail: recipientEmail,
    toName: recipientName,
    subject: `🔐 Official Administrator Access & Onboarding Clearance | ${roleTitle} [${username}]`,
    htmlContent,
    plainText,
    clubConfig: { id: clubId, name: clubName },
    letterConfig: { letterRefId: `ADMIN-ONBOARD-${Date.now().toString().slice(-4)}` },
    member: { name: recipientName, roleType: roleTitle, designation: roleTitle, department: 'Executive Directorate' },
    customNote: 'Official Onboarding Clearance and Security Credentials'
  });
}

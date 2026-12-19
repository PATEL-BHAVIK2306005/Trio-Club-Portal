import { supabase } from '../lib/supabaseClient';
import { handleServiceCall } from './serviceHelpers';

export async function fetchCertificates(chapterCode) {
  return handleServiceCall(async () => {
    let query = supabase.from('certificates').select('*').order('created_at', { ascending: false });
    if (chapterCode) query = query.eq('chapter_code', chapterCode);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }, 'certificateService.fetchCertificates');
}

export async function issueCertificate(cert) {
  return handleServiceCall(async () => {
    const { data, error } = await supabase
      .from('certificates')
      .upsert(cert, { onConflict: 'credential_id' })
      .select()
      .single();
    if (error) throw error;
    return data;
  }, 'certificateService.issueCertificate');
}

export async function revokeCertificate(credentialId, reason, actorEmail) {
  return handleServiceCall(async () => {
    if (!reason || !reason.trim()) throw new Error('Revocation reason is required.');
    const { data, error } = await supabase
      .from('certificates')
      .update({
        status: 'revoked',
        revoked_reason: reason.trim(),
        revoked_at: new Date().toISOString(),
        revoked_by: actorEmail || null
      })
      .eq('credential_id', credentialId)
      .select()
      .single();
    if (error) throw error;
    return data;
  }, 'certificateService.revokeCertificate');
}

export async function verifyCertificateRpc(code) {
  return handleServiceCall(async () => {
    const { data, error } = await supabase.rpc('verify_certificate', { p_code: code });
    if (error) throw error;
    return Array.isArray(data) ? data[0] || null : data;
  }, 'certificateService.verifyCertificateRpc');
}

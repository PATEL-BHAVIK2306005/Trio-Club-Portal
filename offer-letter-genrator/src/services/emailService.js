import { supabase } from '../lib/supabaseClient';
import { handleServiceCall } from './serviceHelpers';

export const sendVerificationEmail = async (email) => {
  try {
    const { data, error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin }
    });
    if (error) return { success: false, error: error.message };
    return { success: true, message: `Confirmation email dispatched to ${email}.`, data };
  } catch (err) {
    return { success: false, error: err.message };
  }
};

export const sendPasswordResetEmail = async (email) => {
  try {
    const { data, error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`
    });
    if (error) throw error;
    return { success: true, message: `Password reset instructions sent to ${email}`, data };
  } catch (err) {
    return { success: false, error: err.message };
  }
};

export const sendAppointmentLetterEmail = async ({
  recipientName,
  recipientEmail,
  designation,
  roleType,
  organization = 'AWS_SBG',
  letterRefId,
  issueDate
}) => {
  const chapterName = organization === 'TECHNO_LAB'
    ? 'Techno Lab Innovation Chapter'
    : organization === 'GDGOC'
      ? 'Google Developer Groups on Campus (GDGoC)'
      : 'AWS Student Builder Group (SBG)';
  const officialEmail = organization === 'TECHNO_LAB'
    ? 'technolabclub25@gmail.com'
    : organization === 'GDGOC'
      ? 'gdgoc.itmbu@gmail.com'
      : 'aws.itmbu@gmail.com';
  const emailSubject = `Official Appointment Letter — ${recipientName} | ${chapterName} (${issueDate || '2026-2027'})`;

  return {
    success: true,
    recipient: recipientEmail,
    subject: emailSubject,
    details: { chapterName, officialEmail, designation, roleType, letterRefId }
  };
};

export async function logEmailDispatch(entry) {
  return handleServiceCall(async () => {
    const { data, error } = await supabase.from('email_dispatches').insert(entry).select().single();
    if (error) throw error;
    return data;
  }, 'emailService.logEmailDispatch');
}

export async function fetchEmailDispatches(chapterCode) {
  return handleServiceCall(async () => {
    let query = supabase.from('email_dispatches').select('*').order('created_at', { ascending: false }).limit(200);
    if (chapterCode) query = query.eq('chapter_code', chapterCode);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }, 'emailService.fetchEmailDispatches');
}

const emailService = {
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendAppointmentLetterEmail,
  logEmailDispatch,
  fetchEmailDispatches
};

export default emailService;

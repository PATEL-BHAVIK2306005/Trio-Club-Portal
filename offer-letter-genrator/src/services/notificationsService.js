import { supabase } from '../lib/supabaseClient';
import { handleServiceCall } from './serviceHelpers';

export async function fetchNotifications(userId) {
  return handleServiceCall(async () => {
    let query = supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(50);
    if (userId) query = query.eq('user_id', userId);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }, 'notificationsService.fetchNotifications');
}

export async function markNotificationRead(id) {
  return handleServiceCall(async () => {
    const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    if (error) throw error;
    return true;
  }, 'notificationsService.markNotificationRead');
}

export async function fetchAuditLogs(chapterCode) {
  return handleServiceCall(async () => {
    let query = supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(300);
    if (chapterCode) query = query.eq('chapter_code', chapterCode);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }, 'notificationsService.fetchAuditLogs');
}

export async function logAuditEvent({ chapterCode, actorEmail, action, entityType, entityId, details = {} }) {
  return handleServiceCall(async () => {
    const { error } = await supabase.from('audit_logs').insert({
      chapter_code: chapterCode,
      actor_email: actorEmail,
      action,
      entity_type: entityType,
      entity_id: entityId ? String(entityId) : null,
      details
    });
    if (error) throw error;
    return true;
  }, 'notificationsService.logAuditEvent');
}

export async function recordEventAttendance(entry) {
  return handleServiceCall(async () => {
    const { data, error } = await supabase.from('event_attendance').insert(entry).select().single();
    if (error) throw error;
    return data;
  }, 'notificationsService.recordEventAttendance');
}

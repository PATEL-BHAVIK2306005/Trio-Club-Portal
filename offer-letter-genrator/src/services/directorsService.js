import { supabase } from '../lib/supabaseClient';
import { handleServiceCall } from './serviceHelpers';

export async function fetchDirectorsWorkspace(chapterCode) {
  return handleServiceCall(async () => {
    const [meetingsRes, cloudRes, partnersRes] = await Promise.all([
      supabase.from('meetings').select('*').eq('chapter_code', chapterCode).order('scheduled_at', { ascending: false }),
      supabase.from('cloud_services').select('*').eq('chapter_code', chapterCode).order('created_at', { ascending: false }),
      supabase.from('outreach_partners').select('*').eq('chapter_code', chapterCode).order('created_at', { ascending: false })
    ]);

    return {
      meetings: meetingsRes.data || [],
      cloudServices: cloudRes.data || [],
      outreachPartners: partnersRes.data || []
    };
  }, 'directorsService.fetchDirectorsWorkspace');
}

export async function upsertMeeting(meeting) {
  return handleServiceCall(async () => {
    const { data, error } = await supabase.from('meetings').upsert(meeting, { onConflict: 'id' }).select().single();
    if (error) throw error;
    return data;
  }, 'directorsService.upsertMeeting');
}

export async function upsertCloudService(service) {
  return handleServiceCall(async () => {
    const { data, error } = await supabase.from('cloud_services').upsert(service, { onConflict: 'id' }).select().single();
    if (error) throw error;
    return data;
  }, 'directorsService.upsertCloudService');
}

export async function upsertOutreachPartner(partner) {
  return handleServiceCall(async () => {
    const { data, error } = await supabase.from('outreach_partners').upsert(partner, { onConflict: 'id' }).select().single();
    if (error) throw error;
    return data;
  }, 'directorsService.upsertOutreachPartner');
}

import { supabase } from '../lib/supabaseClient';
import { handleServiceCall } from './serviceHelpers';

export async function fetchMembers(chapterCode) {
  return handleServiceCall(async () => {
    let query = supabase.from('members').select('*').order('created_at', { ascending: true });
    if (chapterCode) query = query.eq('chapter_code', chapterCode);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }, 'membersService.fetchMembers');
}

export async function upsertMember(member) {
  return handleServiceCall(async () => {
    const payload = {
      ...member,
      chapter_code: member.chapter_code || member.organization || 'AWS_SBG'
    };
    const { data, error } = await supabase
      .from('members')
      .upsert(payload, { onConflict: 'id' })
      .select()
      .single();
    if (error) throw error;
    return data;
  }, 'membersService.upsertMember');
}

export async function recordMemberHistory(memberId, action, details = {}, actorId = null) {
  return handleServiceCall(async () => {
    const { error } = await supabase.from('member_history').insert({
      member_id: memberId,
      action,
      details,
      actor_id: actorId
    });
    if (error) throw error;
    return true;
  }, 'membersService.recordMemberHistory');
}

export async function fetchDepartments(chapterCode) {
  return handleServiceCall(async () => {
    let query = supabase.from('departments').select('*').order('name', { ascending: true });
    if (chapterCode) query = query.eq('chapter_code', chapterCode);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }, 'membersService.fetchDepartments');
}

export function subscribeMembersRealtime(chapterCode, onChange) {
  return supabase
    .channel(`v4_members_${chapterCode || 'all'}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'members' },
      (payload) => onChange && onChange(payload)
    )
    .subscribe();
}

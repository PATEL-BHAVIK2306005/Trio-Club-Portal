import { supabase } from '../lib/supabaseClient';
import { handleServiceCall } from './serviceHelpers';

export async function fetchTickets(chapterCode) {
  return handleServiceCall(async () => {
    let query = supabase.from('tickets').select('*').order('created_at', { ascending: false });
    if (chapterCode) query = query.eq('chapter_code', chapterCode);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }, 'ticketService.fetchTickets');
}

export async function createTicket(ticket) {
  return handleServiceCall(async () => {
    const { data, error } = await supabase.from('tickets').insert(ticket).select().single();
    if (error) throw error;
    return data;
  }, 'ticketService.createTicket');
}

export async function fetchTicketMessages(ticketId) {
  return handleServiceCall(async () => {
    const { data, error } = await supabase
      .from('ticket_messages')
      .select('*')
      .eq('ticket_id', ticketId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  }, 'ticketService.fetchTicketMessages');
}

export async function postTicketMessage(msg) {
  return handleServiceCall(async () => {
    const { data, error } = await supabase.from('ticket_messages').insert(msg).select().single();
    if (error) throw error;
    return data;
  }, 'ticketService.postTicketMessage');
}

export function subscribeTicketsRealtime(chapterCode, onChange) {
  return supabase
    .channel(`v4_tickets_${chapterCode || 'all'}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'tickets' },
      (payload) => onChange && onChange(payload)
    )
    .subscribe();
}

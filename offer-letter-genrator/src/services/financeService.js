import { supabase } from '../lib/supabaseClient';
import { handleServiceCall } from './serviceHelpers';

export async function fetchFinanceDomain(chapterCode) {
  return handleServiceCall(async () => {
    const [swags, movements, allotments, budgets, vouchers, sponsorships, assets, loans, approvals] = await Promise.all([
      supabase.from('swag_items').select('*').eq('chapter_code', chapterCode),
      supabase.from('swag_movements').select('*').eq('chapter_code', chapterCode).order('created_at', { ascending: false }),
      supabase.from('swag_allotments').select('*').eq('chapter_code', chapterCode).order('created_at', { ascending: false }),
      supabase.from('budgets').select('*').eq('chapter_code', chapterCode),
      supabase.from('vouchers').select('*').eq('chapter_code', chapterCode).order('created_at', { ascending: false }),
      supabase.from('sponsorships').select('*').eq('chapter_code', chapterCode).order('created_at', { ascending: false }),
      supabase.from('hardware_assets').select('*').eq('chapter_code', chapterCode),
      supabase.from('hardware_loans').select('*').eq('chapter_code', chapterCode).order('due_date', { ascending: true }),
      supabase.from('approvals').select('*').eq('chapter_code', chapterCode).order('stage', { ascending: true })
    ]);

    return {
      swagItems: swags.data || [],
      swagMovements: movements.data || [],
      swagAllotments: allotments.data || [],
      budgets: budgets.data || [],
      vouchers: vouchers.data || [],
      sponsorships: sponsorships.data || [],
      hardwareAssets: assets.data || [],
      hardwareLoans: loans.data || [],
      approvals: approvals.data || []
    };
  }, 'financeService.fetchFinanceDomain');
}

export function computeSwagStockMap(swagItems = [], swagMovements = []) {
  const stockMap = new Map();
  swagItems.forEach(item => {
    stockMap.set(item.id, Number(item.initial_stock || 0));
  });
  swagMovements.forEach(mv => {
    const current = stockMap.get(mv.swag_item_id) || 0;
    stockMap.set(mv.swag_item_id, current + Number(mv.delta || 0));
  });
  return stockMap;
}

/**
 * Separation-of-duties validation:
 * 1) Submitter can never approve their own item.
 * 2) Same person cannot approve two different stages of the same item.
 */
export function validateApprovalDecision({ existingStages = [], submitterId, actorId, targetStage, isSuperAdminOverride = false, overrideReason = '' }) {
  if (!actorId) return { ok: false, error: 'Authenticated user required.' };
  if (isSuperAdminOverride) {
    if (!overrideReason || !overrideReason.trim()) {
      return { ok: false, error: 'Super Admin override requires a mandatory reason.' };
    }
    return { ok: true };
  }
  if (submitterId && String(submitterId) === String(actorId)) {
    return { ok: false, error: 'Separation of duties violation: submitter cannot approve their own item.' };
  }
  const alreadyApprovedOtherStage = existingStages.some(
    s => s.stage !== targetStage && s.status === 'approved' && String(s.approver_id) === String(actorId)
  );
  if (alreadyApprovedOtherStage) {
    return { ok: false, error: 'Separation of duties violation: one person cannot approve two stages of the same item.' };
  }
  return { ok: true };
}

export async function decideApprovalStage({
  approvalId,
  entityType,
  entityId,
  chapterCode,
  stage,
  decision, // 'approved' | 'rejected'
  reason = '',
  actorId,
  submitterId,
  existingStages = [],
  isSuperAdminOverride = false
}) {
  return handleServiceCall(async () => {
    const check = validateApprovalDecision({
      existingStages,
      submitterId,
      actorId,
      targetStage: stage,
      isSuperAdminOverride,
      overrideReason: reason
    });
    if (!check.ok) throw new Error(check.error);

    const { data, error } = await supabase
      .from('approvals')
      .upsert({
        id: approvalId,
        entity_type: entityType,
        entity_id: entityId,
        chapter_code: chapterCode,
        stage,
        approver_id: actorId,
        status: decision,
        reason: reason || null,
        decided_at: new Date().toISOString()
      }, { onConflict: 'id' })
      .select()
      .single();

    if (error) throw error;
    return data;
  }, 'financeService.decideApprovalStage');
}

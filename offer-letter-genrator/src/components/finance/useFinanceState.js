import { useState, useEffect, useMemo } from 'react';
import {
  fetchFinanceDomain,
  computeSwagStockMap,
  decideApprovalStage
} from '../../services/financeService';
import { logAuditEvent } from '../../services/notificationsService';

const DEFAULT_SWAG_ITEMS = [
  { id: 'swag-1', name: 'AWS Builder T-Shirt', initial_stock: 50, unit_cost: 350 },
  { id: 'swag-2', name: 'Cloud Sticker Pack', initial_stock: 120, unit_cost: 40 },
  { id: 'swag-3', name: 'Stainless Sipper Bottle', initial_stock: 30, unit_cost: 280 },
  { id: 'swag-4', name: 'Developer Notebook & Pen', initial_stock: 80, unit_cost: 120 }
];

const DEFAULT_BUDGETS = [
  { id: 'b-1', category: 'Workshops & Labs', sanctioned: 25000, spent: 11200 },
  { id: 'b-2', category: 'Swags & Merch', sanctioned: 30000, spent: 18500 },
  { id: 'b-3', category: 'Speaker & Hospitality', sanctioned: 15000, spent: 6400 }
];

export const DEFAULT_APPROVAL_STAGES = [
  { stage: 1, required_role: 'Treasurer / Lead', key: 'treasurer' },
  { stage: 2, required_role: 'Co-Organizer', key: 'co_lead' },
  { stage: 3, required_role: 'Faculty Advisor', key: 'faculty_advisor' },
  { stage: 4, required_role: 'Super Admin Seal', key: 'admin' },
  { stage: 5, required_role: 'Print Ready', key: 'print_ready' }
];

export function useFinanceState(activeOrg, currentUser) {
  const cacheKey = `tcq_finance_v4_${activeOrg}`;

  const [state, setState] = useState(() => {
    try {
      const raw = localStorage.getItem(cacheKey);
      if (raw) return JSON.parse(raw);
    } catch {}
    return {
      swagItems: DEFAULT_SWAG_ITEMS,
      swagMovements: [],
      swagAllotments: [],
      budgets: DEFAULT_BUDGETS,
      vouchers: [],
      sponsorships: [
        { id: 'sp-1', sponsor: 'AWS Community Grants', amount: 45000, received_on: '2026-09-10', status: 'Received' }
      ],
      hardwareAssets: [
        { id: 'hw-1', name: 'ESP32-S3 DevKit Pack (x10)', serial: 'TL-ESP-01', total_qty: 10 }
      ],
      hardwareLoans: [],
      approvals: []
    };
  });

  useEffect(() => {
    try {
      localStorage.setItem(cacheKey, JSON.stringify(state));
    } catch {}
  }, [cacheKey, state]);

  useEffect(() => {
    let mounted = true;
    fetchFinanceDomain(activeOrg).then(res => {
      if (!mounted || !res.ok || !res.data) return;
      const d = res.data;
      if (d.swagItems.length || d.budgets.length || d.vouchers.length || d.sponsorships.length) {
        setState(prev => ({
          ...prev,
          swagItems: d.swagItems.length ? d.swagItems : prev.swagItems,
          swagMovements: d.swagMovements,
          swagAllotments: d.swagAllotments,
          budgets: d.budgets.length ? d.budgets : prev.budgets,
          vouchers: d.vouchers,
          sponsorships: d.sponsorships.length ? d.sponsorships : prev.sponsorships,
          hardwareAssets: d.hardwareAssets.length ? d.hardwareAssets : prev.hardwareAssets,
          hardwareLoans: d.hardwareLoans,
          approvals: d.approvals
        }));
      }
    });
    return () => { mounted = false; };
  }, [activeOrg]);

  const stockMap = useMemo(
    () => computeSwagStockMap(state.swagItems, state.swagMovements),
    [state.swagItems, state.swagMovements]
  );

  const kpis = useMemo(() => {
    const sanctioned = state.budgets.reduce((s, b) => s + Number(b.sanctioned || 0), 0);
    const spent = state.budgets.reduce((s, b) => s + Number(b.spent || 0), 0) +
      state.vouchers.filter(v => v.status === 'approved').reduce((s, v) => s + Number(v.amount || 0), 0);
    const inflows = state.sponsorships.reduce((s, sp) => s + Number(sp.amount || 0), 0);
    const allotted = state.swagAllotments.length;
    const claimed = state.swagAllotments.filter(a => a.claimed).length;
    return { sanctioned, spent, inflows, allotted, claimed };
  }, [state]);

  const allotSwagKit = ({ memberName, items, remarks }) => {
    // Stock validation: cannot allot more than in stock
    for (const entry of items) {
      const available = stockMap.get(entry.swagId) || 0;
      if (entry.qty > available) {
        return { ok: false, error: `Insufficient stock for ${entry.name} (${available} left).` };
      }
    }

    const allotmentId = `allot-${Date.now()}`;
    const newAllotment = {
      id: allotmentId,
      member_name: memberName,
      items,
      remarks,
      claimed: false,
      approved: false,
      submitter_id: currentUser?.id || currentUser?.username,
      created_at: new Date().toISOString()
    };

    const newMovements = items.map(entry => ({
      id: `mv-${Date.now()}-${entry.swagId}`,
      swag_item_id: entry.swagId,
      delta: -Math.abs(entry.qty),
      reason: `Allotted to ${memberName}`,
      allotment_id: allotmentId,
      created_at: new Date().toISOString()
    }));

    setState(prev => ({
      ...prev,
      swagAllotments: [newAllotment, ...prev.swagAllotments],
      swagMovements: [...newMovements, ...prev.swagMovements]
    }));

    return { ok: true, allotmentId };
  };

  const undoAllotment = (allotmentId) => {
    setState(prev => ({
      ...prev,
      swagAllotments: prev.swagAllotments.filter(a => a.id !== allotmentId),
      swagMovements: prev.swagMovements.filter(m => m.allotment_id !== allotmentId)
    }));
  };

  const toggleClaimed = (allotmentId) => {
    setState(prev => ({
      ...prev,
      swagAllotments: prev.swagAllotments.map(a =>
        a.id === allotmentId ? { ...a, claimed: !a.claimed, claimed_at: new Date().toISOString() } : a
      )
    }));
  };

  const deleteAllotment = (allotmentId) => {
    undoAllotment(allotmentId);
  };

  const addVoucher = (voucher) => {
    const id = `v-${Date.now()}`;
    setState(prev => ({
      ...prev,
      vouchers: [{ ...voucher, id, status: 'pending', submitter_id: currentUser?.id || currentUser?.username, created_at: new Date().toISOString() }, ...prev.vouchers]
    }));
  };

  const addSponsorship = (sp) => {
    setState(prev => ({
      ...prev,
      sponsorships: [{ ...sp, id: `sp-${Date.now()}`, created_at: new Date().toISOString() }, ...prev.sponsorships]
    }));
  };

  const addHardwareLoan = (loan) => {
    setState(prev => ({
      ...prev,
      hardwareLoans: [{ ...loan, id: `hl-${Date.now()}`, returned: false, created_at: new Date().toISOString() }, ...prev.hardwareLoans]
    }));
  };

  const markHardwareReturned = (loanId) => {
    setState(prev => ({
      ...prev,
      hardwareLoans: prev.hardwareLoans.map(l => (l.id === loanId ? { ...l, returned: true, returned_at: new Date().toISOString() } : l))
    }));
  };

  const decideStage = async ({ entityType, entityId, stage, decision, reason = '', submitterId, isSuperAdminOverride = false }) => {
    const actorId = currentUser?.id || currentUser?.username || 'unknown';
    const existingStages = state.approvals.filter(a => a.entity_type === entityType && a.entity_id === entityId);

    const res = await decideApprovalStage({
      approvalId: `${entityType}-${entityId}-s${stage}`,
      entityType,
      entityId,
      chapterCode: activeOrg,
      stage,
      decision,
      reason,
      actorId,
      submitterId,
      existingStages,
      isSuperAdminOverride
    });

    if (!res.ok) return res;

    const record = {
      id: `${entityType}-${entityId}-s${stage}`,
      entity_type: entityType,
      entity_id: entityId,
      stage,
      approver_id: actorId,
      approver_name: currentUser?.displayName || actorId,
      status: decision,
      reason,
      decided_at: new Date().toISOString()
    };

    setState(prev => ({
      ...prev,
      approvals: [
        record,
        ...prev.approvals.filter(a => !(a.entity_type === entityType && a.entity_id === entityId && a.stage === stage))
      ]
    }));

    if (isSuperAdminOverride) {
      logAuditEvent({
        chapterCode: activeOrg,
        actorEmail: currentUser?.email || actorId,
        action: 'super_admin_approval_override',
        entityType,
        entityId,
        details: { stage, decision, reason }
      });
    }

    return { ok: true, data: record };
  };

  return {
    state,
    stockMap,
    kpis,
    allotSwagKit,
    undoAllotment,
    toggleClaimed,
    deleteAllotment,
    addVoucher,
    addSponsorship,
    addHardwareLoan,
    markHardwareReturned,
    decideStage
  };
}

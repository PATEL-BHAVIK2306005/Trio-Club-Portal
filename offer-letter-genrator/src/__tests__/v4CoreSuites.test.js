import { APP_ROLES, canAccessView, canOpenModal, canIssueExitLetters } from '../utils/rbac';
import { computeSwagStockMap, validateApprovalDecision } from '../services/financeService';
import {
  computeRosterKpis,
  findDuplicateMemberGroups,
  parseAndValidateRosterCsv
} from '../utils/rosterClassification';

describe('RBAC Matrix across all 8 canonical roles', () => {
  const allRoles = Object.values(APP_ROLES);

  test('verifies all 8 roles exist and enforce view boundaries', () => {
    expect(allRoles).toHaveLength(8);
    expect(canAccessView('admin', 'branding')).toBe(true);
    expect(canAccessView('co_lead', 'finance_hub')).toBe(true);
    expect(canAccessView('legal_doc', 'finance_hub')).toBe(false);
    expect(canAccessView('developer', 'branding')).toBe(true);
    expect(canAccessView('treasurer', 'finance_hub')).toBe(true);
    expect(canAccessView('faculty_advisor', 'directors_hub')).toBe(true);
    expect(canAccessView('media_creative', 'branding')).toBe(true);
    expect(canAccessView('member', 'my_space')).toBe(true);
    expect(canAccessView('member', 'finance_hub')).toBe(false);
  });

  test('enforces modal and exit-letter permissions', () => {
    expect(canOpenModal('admin', 'super_admin_console')).toBe(true);
    expect(canOpenModal('member', 'super_admin_console')).toBe(false);
    expect(canIssueExitLetters('legal_doc')).toBe(true);
    expect(canIssueExitLetters('treasurer')).toBe(false);
  });
});

describe('Finance Separation of Duties & Swag Stock Math', () => {
  test('computes swag stock from initial_stock + movements', () => {
    const items = [{ id: 's1', name: 'T-Shirt', initial_stock: 50 }];
    const movements = [
      { swag_item_id: 's1', delta: -5 },
      { swag_item_id: 's1', delta: 10 },
      { swag_item_id: 's1', delta: -3 }
    ];
    const stock = computeSwagStockMap(items, movements);
    expect(stock.get('s1')).toBe(52);
  });

  test('blocks self-approval and double-stage approval unless Super Admin override with reason', () => {
    const selfCheck = validateApprovalDecision({
      submitterId: 'u1',
      actorId: 'u1',
      targetStage: 1
    });
    expect(selfCheck.ok).toBe(false);

    const doubleCheck = validateApprovalDecision({
      submitterId: 'u1',
      actorId: 'u2',
      targetStage: 2,
      existingStages: [{ stage: 1, status: 'approved', approver_id: 'u2' }]
    });
    expect(doubleCheck.ok).toBe(false);

    const overrideNoReason = validateApprovalDecision({
      submitterId: 'u1',
      actorId: 'u1',
      targetStage: 1,
      isSuperAdminOverride: true,
      overrideReason: ''
    });
    expect(overrideNoReason.ok).toBe(false);

    const overrideWithReason = validateApprovalDecision({
      submitterId: 'u1',
      actorId: 'u1',
      targetStage: 1,
      isSuperAdminOverride: true,
      overrideReason: 'Emergency faculty absence'
    });
    expect(overrideWithReason.ok).toBe(true);
  });
});

describe('Team Roster Classification, Fuzzy Duplicates & CSV Validation', () => {
  test('accurately counts leadership vs general members', () => {
    const members = [
      { name: 'Bhavik', roleType: 'Organizer' },
      { name: 'Tanvi', roleType: 'Associate Coordinator', isCoLead: true },
      { name: 'Riya', roleType: 'Core Team Member' },
      { name: 'Karan', roleType: 'General Member' },
      { name: 'Meera' }
    ];
    const kpis = computeRosterKpis(members, ['All', 'Technical', 'Creative']);
    expect(kpis.total).toBe(5);
    expect(kpis.departments).toBe(2);
    expect(kpis.leadership).toBe(2);
    expect(kpis.generalMembers).toBe(3);
  });

  test('detects fuzzy name duplicates (Tanvi vs Tannvi) and email duplicates', () => {
    const groups = findDuplicateMemberGroups([
      { name: 'Tanvi Acharya', email: 'tanvi@itmbu.ac.in' },
      { name: 'Tannvi Acharya', email: 'other@itmbu.ac.in' },
      { name: 'Aarav Patel', email: 'aarav@itmbu.ac.in' },
      { name: 'Aarav P.', email: 'aarav@itmbu.ac.in' }
    ]);
    expect(groups).toHaveLength(2);
  });

  test('validates CSV rows and flags invalid emails', () => {
    const csv = `name,email,department,roleType\nAarav,aarav@itmbu.ac.in,Technical,Core Team Member\nBadRow,not-an-email,Technical,General Member`;
    const parsed = parseAndValidateRosterCsv(csv, 'AWS_SBG');
    expect(parsed.validRows).toHaveLength(1);
    expect(parsed.errors).toHaveLength(1);
  });
});

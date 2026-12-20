import { APP_NAME } from '../config/brand';
/**
 * Merge-field substitution and Document Editor RBAC helpers.
 */

export const MERGE_FIELDS = [
  { key: '{{member_name}}', label: 'Member Name' },
  { key: '{{ref_id}}', label: 'Reference ID' },
  { key: '{{date}}', label: 'Current Date' },
  { key: '{{designation}}', label: 'Designation' },
  { key: '{{department}}', label: 'Department' },
  { key: '{{chapter_name}}', label: 'Chapter Name' },
  { key: '{{email}}', label: 'Member Email' },
  { key: '{{semester}}', label: 'Semester' },
  { key: '{{branch}}', label: 'Branch' },
  { key: '{{academic_year}}', label: 'Academic Year' }
];

export function buildMergeContext(member = {}, clubConfig = {}) {
  const today = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });

  return {
    member_name: member?.name || 'Member Name',
    ref_id: member?.letterRefId || `${clubConfig?.refPrefix || 'TCQ'}/2026-27/DOC-01`,
    date: today,
    designation: member?.designation || 'Core Team Member',
    department: member?.department || 'Operations',
    chapter_name: clubConfig?.name || clubConfig?.shortName || APP_NAME,
    email: member?.email || clubConfig?.email || '',
    semester: member?.semester || '',
    branch: member?.branch || 'B.Tech CSE',
    academic_year: clubConfig?.academicYear || '2026-2027'
  };
}

export function substituteMergeFields(input, member = {}, clubConfig = {}) {
  if (typeof input !== 'string' || !input) return input || '';
  const ctx = buildMergeContext(member, clubConfig);
  return input.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
    return Object.prototype.hasOwnProperty.call(ctx, key) ? String(ctx[key]) : match;
  });
}

const ALLOWED_DOC_EDIT_ROLES = new Set([
  'admin',
  'super_admin',
  'co_lead',
  'legal_docs',
  'doc_provider',
  'core_member',
  'organizer'
]);

export function canUserEditDocuments(currentUser) {
  if (!currentUser || !currentUser.role) return false;
  const normalized = String(currentUser.role).trim().toLowerCase().replace(/[\s-]+/g, '_');
  return ALLOWED_DOC_EDIT_ROLES.has(normalized);
}

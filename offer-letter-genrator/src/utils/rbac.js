// Canonical V4 app_role mapping & RBAC helpers aligned with v4_schema.sql

export const APP_ROLES = {
  ADMIN: 'admin',
  CO_LEAD: 'co_lead',
  LEGAL_DOC: 'legal_doc',
  DEVELOPER: 'developer',
  TREASURER: 'treasurer',
  FACULTY_ADVISOR: 'faculty_advisor',
  MEDIA_CREATIVE: 'media_creative',
  MEMBER: 'member'
};

export const ROLE_TO_LEGACY_KEY = {
  admin: 'ADMIN',
  co_lead: 'CO-LEDS',
  legal_doc: 'DOCUMENT-PROVIDER(LEGAL ADVOCATE)',
  developer: 'DEVLOPER(FOR ADDING NEW FEATURE)',
  treasurer: 'TREASURER(FINANCE & SWAGS)',
  faculty_advisor: 'FACULTY_ADVISOR(MENTOR)',
  media_creative: 'MEDIA_CREATIVE_LEAD',
  member: 'CORE TEAM MEMBER'
};

export const ROLE_LABELS = {
  admin: 'Master Administrator',
  co_lead: 'Co-Lead Organizer',
  legal_doc: 'Document Provider & Legal Advocate',
  developer: 'Developer (Feature Engineering)',
  treasurer: 'Treasurer & Finance Head',
  faculty_advisor: 'Faculty Advisor & Academic Mentor',
  media_creative: 'Creative & Media Director',
  member: 'Member'
};

export const ROLE_ALLOWED_VIEWS = {
  admin: ['dashboard', 'letter_studio', 'certificate_studio', 'team_management', 'branding', 'finance_hub', 'directors_hub', 'my_space'],
  co_lead: ['dashboard', 'team_management', 'directors_hub', 'letter_studio', 'certificate_studio', 'finance_hub', 'my_space'],
  legal_doc: ['dashboard', 'letter_studio', 'certificate_studio', 'team_management', 'my_space'],
  developer: ['dashboard', 'branding', 'letter_studio', 'certificate_studio', 'directors_hub', 'my_space'],
  treasurer: ['dashboard', 'finance_hub', 'team_management', 'letter_studio', 'my_space'],
  faculty_advisor: ['dashboard', 'letter_studio', 'certificate_studio', 'team_management', 'finance_hub', 'directors_hub', 'my_space'],
  media_creative: ['dashboard', 'branding', 'letter_studio', 'certificate_studio', 'team_management', 'directors_hub', 'my_space'],
  member: ['dashboard', 'my_space', 'letter_studio', 'certificate_studio']
};

export const ROLE_ALLOWED_MODALS = {
  admin: ['super_admin_console', 'cloud_db', 'queries', 'add_member', 'bulk_add', 'promote_member', 'edit_member', 'batch_generator', 'branding_settings', 'certifier_email', 'exit_letters'],
  co_lead: ['queries', 'add_member', 'edit_member', 'promote_member', 'exit_letters'],
  legal_doc: ['batch_generator', 'certifier_email', 'queries', 'exit_letters'],
  developer: ['cloud_db', 'queries'],
  treasurer: ['queries'],
  faculty_advisor: ['queries'],
  media_creative: ['queries'],
  member: ['queries']
};

export function normalizeAppRole(rawRole) {
  const value = String(rawRole || '').trim().toLowerCase();
  if (Object.values(APP_ROLES).includes(value)) return value;
  if (value.includes('admin') || value.includes('super')) return APP_ROLES.ADMIN;
  if (value.includes('co-led') || value.includes('co-lead') || value.includes('co_lead') || value.includes('coordinator')) return APP_ROLES.CO_LEAD;
  if (value.includes('legal') || value.includes('document') || value.includes('certifier')) return APP_ROLES.LEGAL_DOC;
  if (value.includes('dev') || value.includes('engineer')) return APP_ROLES.DEVELOPER;
  if (value.includes('treasurer') || value.includes('finance')) return APP_ROLES.TREASURER;
  if (value.includes('faculty') || value.includes('mentor') || value.includes('advisor') || value.includes('staff')) return APP_ROLES.FACULTY_ADVISOR;
  if (value.includes('media') || value.includes('creative')) return APP_ROLES.MEDIA_CREATIVE;
  return APP_ROLES.MEMBER;
}

export function canAccessView(role, view) {
  const normalized = normalizeAppRole(role);
  return (ROLE_ALLOWED_VIEWS[normalized] || ROLE_ALLOWED_VIEWS.member).includes(view);
}

export function canOpenModal(role, modalKey) {
  const normalized = normalizeAppRole(role);
  return (ROLE_ALLOWED_MODALS[normalized] || []).includes(modalKey);
}

export function canIssueExitLetters(role) {
  const normalized = normalizeAppRole(role);
  return [APP_ROLES.ADMIN, APP_ROLES.CO_LEAD, APP_ROLES.LEGAL_DOC].includes(normalized);
}

export function buildUserSessionFromProfile(authUser, profile) {
  const appRole = normalizeAppRole(profile?.role || 'member');
  const legacyKey = ROLE_TO_LEGACY_KEY[appRole] || 'CORE TEAM MEMBER';
  const defaultChapter = profile?.chapter_code || 'AWS_SBG';
  const allowedOrgs =
    appRole === APP_ROLES.ADMIN || appRole === APP_ROLES.FACULTY_ADVISOR
      ? ['AWS_SBG', 'TECHNO_LAB', 'GDGOC']
      : Array.isArray(profile?.allowed_chapters) && profile.allowed_chapters.length > 0
      ? profile.allowed_chapters
      : [defaultChapter];

  return {
    id: authUser?.id || profile?.id,
    email: authUser?.email || profile?.email || '',
    username: authUser?.email || profile?.email || '',
    displayName: profile?.full_name || authUser?.email?.split('@')[0] || 'Member',
    appRole,
    role: legacyKey,
    roleType: legacyKey,
    status: profile?.status || 'pending',
    organization: defaultChapter,
    allowedOrgs,
    department: profile?.department || '',
    branch: profile?.branch || 'B.Tech CSE',
    semester: profile?.semester || '3',
    avatarPath: profile?.avatar_path || null,
    allowedViews: ROLE_ALLOWED_VIEWS[appRole] || ROLE_ALLOWED_VIEWS.member,
    loginTime: new Date().toISOString()
  };
}

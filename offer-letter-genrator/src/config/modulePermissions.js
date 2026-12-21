export const PORTAL_MODULES = [
  { id: 'public_page', label: 'View Public Page', description: 'Public news, events & chapter updates' },
  { id: 'member_portal', label: 'Member Portal (Public Home)', description: 'Personal hub showing only unlocked modules' },
  { id: 'dashboard', label: 'Dashboard / Overview', description: 'Chapter KPIs and quick overview' },
  { id: 'letter_studio', label: 'Letter Studio', description: 'View or generate offer / joining letters' },
  { id: 'certificate_studio', label: 'Certificates Studio', description: 'View or issue chapter certificates' },
  { id: 'team_management', label: 'Team Roster', description: 'Campus directory & team members' },
  { id: 'event_management', label: 'Event Management', description: 'Create, schedule & manage chapter events' },
  { id: 'finance_hub', label: 'Finance & Swags', description: 'Swags manifest, inventory & finance hub' },
  { id: 'branding', label: 'Branding', description: 'Chapter branding & templates' },
  { id: 'club_queries', label: 'Club Queries', description: 'Helpdesk & member discussions' },
  { id: 'my_space', label: 'My Space', description: 'Personal offer letter, certs & tickets' },
  { id: 'email_dispatch', label: 'Email Dispatch', description: 'Send chapter emails & certificates' },
  { id: 'verify_qr', label: 'Verify QR Credential', description: 'Public verification engine' },
  { id: 'event_checkin', label: 'Event Check-In', description: 'QR check-in & attendance desk' }
];

export const DEFAULT_MEMBER_MODULES = ['public_page', 'member_portal', 'my_space', 'verify_qr'];

const LOCAL_USERS_KEY = 'qcc_user_admin_local_overrides_v1';
const CREATED_USERS_KEY = 'qcc_user_admin_created_users_v1';
const PENDING_ONBOARDING_KEY = 'qcc_pending_onboarding_requests_v1';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Resolves the module IDs explicitly allowed for a user.
 * Returns `null` when the user has unrestricted role-based access (e.g. admin / super_admin).
 */
export function getAllowedModulesForUser(user) {
  if (!user) return null;
  const role = String(user.role || user.roleType || '').trim().toLowerCase();
  if (role === 'super_admin' || role === 'admin') {
    return null;
  }

  // 1. Direct property on user object (e.g. from Supabase profiles)
  if (Array.isArray(user.allowed_modules) && user.allowed_modules.length > 0) {
    return user.allowed_modules;
  }
  if (Array.isArray(user.allowedModules) && user.allowedModules.length > 0) {
    return user.allowedModules;
  }

  // 2. Check UserAdmin local overrides / created / onboarding cache by id or email
  const overrides = readJson(LOCAL_USERS_KEY, {});
  const email = String(user.email || '').trim().toLowerCase();
  const byId = user.id && overrides[user.id];
  if (Array.isArray(byId?.allowed_modules) && byId.allowed_modules.length > 0) {
    return byId.allowed_modules;
  }

  if (email) {
    const created = readJson(CREATED_USERS_KEY, []);
    const matchedCreated = (Array.isArray(created) ? created : []).find(
      (u) => String(u?.email || '').trim().toLowerCase() === email
    );
    if (Array.isArray(matchedCreated?.allowed_modules) && matchedCreated.allowed_modules.length > 0) {
      return matchedCreated.allowed_modules;
    }

    const pending = readJson(PENDING_ONBOARDING_KEY, []);
    const matchedPending = (Array.isArray(pending) ? pending : []).find(
      (u) => String(u?.email || '').trim().toLowerCase() === email
    );
    if (Array.isArray(matchedPending?.allowed_modules) && matchedPending.allowed_modules.length > 0) {
      return matchedPending.allowed_modules;
    }
  }

  // 3. Plain member without explicit promotion defaults to Member Portal basics
  if (role === 'member') {
    return DEFAULT_MEMBER_MODULES;
  }

  return null;
}

export function isModuleAllowed(moduleId, allowedModules) {
  if (!Array.isArray(allowedModules)) return true;
  return allowedModules.includes(moduleId);
}

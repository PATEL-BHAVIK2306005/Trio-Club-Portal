import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  UserCheck,
  UserX,
  UserPlus,
  KeyRound,
  Search,
  RefreshCw,
  Shield,
  Users,
  Clock,
  CheckCircle2,
  Ban,
  Eye,
  Pencil,
  Save,
  Trash2,
  ExternalLink,
  X,
  Copy,
  Mail
} from 'lucide-react';
import { Card, Button, Badge, Modal, EmptyState, useToast } from '../ui';
import { supabase } from '../../lib/supabaseClient';
import {
  PENDING_ONBOARDING_KEY,
  SEMESTER_OPTIONS,
  TRACK_OPTIONS
} from '../../features/auth/authService';
import {
  generateRegistrationToken,
  sendRegistrationConfirmationEmail,
  sendRegistrationWelcomeEmail
} from '../../services/registrationEmailService';
import {
  PORTAL_MODULES,
  DEFAULT_MEMBER_MODULES
} from '../../config/modulePermissions';

const ROLE_OPTIONS = [
  { value: 'member', label: 'Member' },
  { value: 'core_member', label: 'Core Member' },
  { value: 'co_lead', label: 'Co-Lead Organizer' },
  { value: 'treasurer', label: 'Treasurer & Finance' },
  { value: 'doc_provider', label: 'Legal / Doc Authority' },
  { value: 'faculty', label: 'Faculty Advisor' },
  { value: 'developer', label: 'Developer' },
  { value: 'admin', label: 'Admin' },
  { value: 'super_admin', label: 'Super Admin' }
];

const CHAPTER_OPTIONS = [
  { value: 'AWS_SBG', label: 'AWS SBG' },
  { value: 'TECHNO_LAB', label: 'Techno Lab' },
  { value: 'GDGOC', label: 'GDGoC ITMBU' }
];

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'pending', label: 'Pending' },
  { value: 'suspended', label: 'Suspended' }
];

const ACTIVITY_KEY = 'qcc_user_admin_activity_v1';
const LOCAL_USERS_KEY = 'qcc_user_admin_local_overrides_v1';
const CREATED_USERS_KEY = 'qcc_user_admin_created_users_v1';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

function buildEmptyForm(defaultChapter = 'AWS_SBG') {
  return {
    full_name: '',
    email: '',
    enrollment: '',
    phone: '',
    chapter: defaultChapter,
    department: 'B.Tech CSE',
    semester: 'Semester 3',
    track_interest: 'Web Development',
    profile_url: '',
    statement: '',
    role: 'member',
    status: 'active',
    allowed_modules: [...DEFAULT_MEMBER_MODULES]
  };
}

function safeExternalUrl(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  return `https://${value}`;
}

export default function UserAdminHub({
  activeOrg = 'AWS_SBG',
  members = [],
  currentUser = null
}) {
  const { addToast } = useToast();
  const [subTab, setSubTab] = useState('overview'); // 'overview' | 'pending' | 'resets'
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [search, setSearch] = useState('');
  const [chapterFilter, setChapterFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [selectedUser, setSelectedUser] = useState(null);
  const [isEditingUser, setIsEditingUser] = useState(false);
  const [editDraft, setEditDraft] = useState(() => buildEmptyForm(activeOrg));
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addForm, setAddForm] = useState(() => buildEmptyForm(activeOrg));
  const [addError, setAddError] = useState('');
  const [manualResetEmail, setManualResetEmail] = useState('');
  const [activityLog, setActivityLog] = useState(() => readJson(ACTIVITY_KEY, []));

  const logAction = useCallback((action, target, detail = '') => {
    const entry = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      action,
      target,
      detail,
      actor: currentUser?.displayName || currentUser?.username || 'Super Admin',
      timestamp: new Date().toISOString()
    };
    setActivityLog(prev => {
      const next = [entry, ...prev].slice(0, 80);
      writeJson(ACTIVITY_KEY, next);
      return next;
    });
  }, [currentUser]);

  const loadProfiles = useCallback(async () => {
    setLoading(true);
    const localOverrides = readJson(LOCAL_USERS_KEY, {});
    const createdUsers = readJson(CREATED_USERS_KEY, []);
    const onboardingRequests = readJson(PENDING_ONBOARDING_KEY, []);
    const onboardingByEmail = new Map(
      (Array.isArray(onboardingRequests) ? onboardingRequests : [])
        .filter(r => r?.email)
        .map(r => [r.email.toLowerCase(), r])
    );

    let cloudRows = [];
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: false });
        if (!error && Array.isArray(data)) {
          cloudRows = data.map(row => {
            const ov = localOverrides[row.id] || {};
            const emailKey = (row.email || '').toLowerCase();
            const onb = onboardingByEmail.get(emailKey) || {};
            return {
              id: row.id,
              registration_token: ov.registration_token ?? row.registration_token ?? onb.registration_token ?? '',
              full_name: ov.full_name ?? row.full_name ?? row.display_name ?? row.name ?? row.username ?? onb.full_name ?? 'Unnamed User',
              email: ov.email ?? row.email ?? onb.email ?? '',
              enrollment: ov.enrollment ?? row.enrollment_number ?? row.enrollment ?? onb.enrollment ?? '',
              phone: ov.phone ?? row.phone ?? onb.phone ?? '',
              chapter: ov.chapter ?? row.chapter_code ?? row.chapter ?? row.organization ?? onb.chapter ?? activeOrg,
              department: ov.department ?? row.department ?? onb.department ?? 'B.Tech CSE',
              semester: ov.semester ?? row.semester ?? onb.semester ?? '',
              track_interest: ov.track_interest ?? row.track_interest ?? onb.track_interest ?? '',
              profile_url: ov.profile_url ?? row.profile_url ?? onb.profile_url ?? '',
              statement: ov.statement ?? row.statement ?? onb.statement ?? '',
              role: ov.role ?? row.role ?? 'member',
              status: ov.status ?? row.status ?? 'active',
              allowed_modules: Array.isArray(ov.allowed_modules)
                ? ov.allowed_modules
                : (Array.isArray(row.allowed_modules) ? row.allowed_modules : [...DEFAULT_MEMBER_MODULES]),
              created_at: row.created_at || onb.created_at || '',
              source: 'supabase'
            };
          });
        }
      } catch {
        // fallback to local & roster below
      }
    }

    const seenEmails = new Set(cloudRows.map(u => (u.email || '').toLowerCase()).filter(Boolean));
    const seenIds = new Set(cloudRows.map(u => String(u.id)));

    const mergedOnboarding = (Array.isArray(onboardingRequests) ? onboardingRequests : [])
      .filter(r => {
        const em = (r?.email || '').toLowerCase();
        return (!em || !seenEmails.has(em)) && !seenIds.has(String(r.id));
      })
      .map(r => {
        const ov = localOverrides[r.id] || {};
        if (r.email) seenEmails.add(r.email.toLowerCase());
        seenIds.add(String(r.id));
        return {
          ...r,
          ...ov,
          full_name: ov.full_name ?? r.full_name ?? 'Applicant',
          email: ov.email ?? r.email ?? '',
          enrollment: ov.enrollment ?? r.enrollment ?? '',
          phone: ov.phone ?? r.phone ?? '',
          chapter: ov.chapter ?? r.chapter ?? activeOrg,
          department: ov.department ?? r.department ?? '',
          semester: ov.semester ?? r.semester ?? '',
          track_interest: ov.track_interest ?? r.track_interest ?? '',
          profile_url: ov.profile_url ?? r.profile_url ?? '',
          statement: ov.statement ?? r.statement ?? '',
          role: ov.role ?? r.role ?? 'member',
          status: ov.status ?? r.status ?? 'pending',
          source: 'onboarding'
        };
      });

    const mergedCreated = (Array.isArray(createdUsers) ? createdUsers : [])
      .filter(c => {
        const em = (c?.email || '').toLowerCase();
        return (!em || !seenEmails.has(em)) && !seenIds.has(String(c.id));
      })
      .map(c => {
        const ov = localOverrides[c.id] || {};
        if (c.email) seenEmails.add(c.email.toLowerCase());
        seenIds.add(String(c.id));
        return {
          ...c,
          ...ov,
          source: 'admin_added'
        };
      });

    // Merge chapter roster members not yet in profiles so admin sees everyone in one desk
    const fallbackRows = (members || [])
      .filter(m => !m.email || !seenEmails.has(m.email.toLowerCase()))
      .map(m => {
        const id = m._id || m.id || `roster-${m.name}`;
        const ov = localOverrides[id] || {};
        return {
          id,
          full_name: ov.full_name ?? m.name ?? 'Member',
          email: ov.email ?? m.email ?? '',
          enrollment: ov.enrollment ?? m.enrollment ?? m.enrollmentNumber ?? '',
          phone: ov.phone ?? m.phone ?? m.mobile ?? '',
          chapter: ov.chapter ?? m.organization ?? activeOrg,
          department: ov.department ?? m.department ?? 'Core Operations',
          semester: ov.semester ?? m.semester ?? '',
          track_interest: ov.track_interest ?? m.wing ?? m.domain ?? m.roleTitle ?? '',
          profile_url: ov.profile_url ?? m.linkedin ?? m.github ?? '',
          statement: ov.statement ?? m.bio ?? m.notes ?? '',
          role: ov.role ?? (m.isCoLead ? 'co_lead' : 'core_member'),
          status: ov.status ?? m.status ?? 'active',
          created_at: m.joiningDate || m.createdAt || '',
          source: 'roster'
        };
      });

    setProfiles([...mergedOnboarding, ...mergedCreated, ...cloudRows, ...fallbackRows]);
    setLoading(false);
  }, [activeOrg, members]);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  const persistLocalOverride = (id, patch) => {
    const all = readJson(LOCAL_USERS_KEY, {});
    all[id] = { ...(all[id] || {}), ...patch };
    writeJson(LOCAL_USERS_KEY, all);
  };

  const openInspectModal = (user, editMode = false) => {
    setSelectedUser(user);
    setEditDraft({
      full_name: user.full_name || '',
      email: user.email || '',
      enrollment: user.enrollment || '',
      phone: user.phone || '',
      chapter: user.chapter || activeOrg,
      department: user.department || '',
      semester: user.semester || 'Semester 3',
      track_interest: user.track_interest || 'Web Development',
      profile_url: user.profile_url || '',
      statement: user.statement || '',
      role: user.role || 'member',
      status: user.status || 'active',
      allowed_modules: Array.isArray(user.allowed_modules) && user.allowed_modules.length > 0
        ? user.allowed_modules
        : [...DEFAULT_MEMBER_MODULES]
    });
    setIsEditingUser(editMode);
  };

  const handleUpdateUser = async (user, patch, actionLabel) => {
    setBusyId(user.id);
    const updatedUser = { ...user, ...patch };
    setProfiles(prev => prev.map(u => (u.id === user.id ? updatedUser : u)));
    setSelectedUser(prev => (prev && prev.id === user.id ? updatedUser : prev));
    persistLocalOverride(user.id, patch);

    if (user.source === 'admin_added') {
      const list = readJson(CREATED_USERS_KEY, []);
      writeJson(
        CREATED_USERS_KEY,
        (Array.isArray(list) ? list : []).map(item => (item.id === user.id ? { ...item, ...patch } : item))
      );
    } else if (user.source === 'onboarding') {
      const list = readJson(PENDING_ONBOARDING_KEY, []);
      writeJson(
        PENDING_ONBOARDING_KEY,
        (Array.isArray(list) ? list : []).map(item => (item.id === user.id ? { ...item, ...patch } : item))
      );
    }

    if (user.source === 'supabase' && supabase) {
      const dbPatch = {};
      if ('full_name' in patch) dbPatch.full_name = patch.full_name;
      if ('email' in patch) dbPatch.email = patch.email;
      if ('enrollment' in patch) dbPatch.enrollment_number = patch.enrollment;
      if ('phone' in patch) dbPatch.phone = patch.phone;
      if ('chapter' in patch) dbPatch.chapter_code = patch.chapter;
      if ('department' in patch) dbPatch.department = patch.department;
      if ('semester' in patch) dbPatch.semester = patch.semester;
      if ('role' in patch) dbPatch.role = patch.role;
      if ('status' in patch) dbPatch.status = patch.status;
      if ('allowed_modules' in patch) dbPatch.allowed_modules = patch.allowed_modules;

      try {
        const { error } = await supabase
          .from('profiles')
          .update(Object.keys(dbPatch).length > 0 ? dbPatch : patch)
          .eq('id', user.id);
        if (error) {
          addToast(`Updated locally (${error.message})`, 'warning');
        } else {
          addToast(`${actionLabel}: ${updatedUser.full_name}`, 'success');
        }
      } catch {
        addToast(`${actionLabel} saved locally`, 'warning');
      }
    } else {
      addToast(`${actionLabel}: ${updatedUser.full_name}`, 'success');
    }

    logAction(actionLabel, updatedUser.full_name, Object.entries(patch).map(([k, v]) => `${k}: ${v}`).join(', '));

    // Automatically send separate Welcome Email (12th) when approving a pending user
    if (patch.status === 'active' && user.status !== 'active' && updatedUser.email) {
      sendRegistrationWelcomeEmail({
        token: updatedUser.registration_token,
        user: updatedUser
      }).then((res) => {
        if (res?.isDelivered) {
          addToast(`Welcome Email sent to ${updatedUser.email}`, 'success');
          logAction('Welcome Email Sent', updatedUser.full_name, updatedUser.registration_token || updatedUser.email);
        }
      }).catch(() => {});
    }

    setBusyId(null);
  };

  const handleSaveInspectEdits = async () => {
    if (!selectedUser) return;
    if (!editDraft.full_name.trim() || !editDraft.email.trim()) {
      addToast('Full name and email are required.', 'warning');
      return;
    }
    const patch = {
      full_name: editDraft.full_name.trim(),
      email: editDraft.email.trim().toLowerCase(),
      enrollment: editDraft.enrollment.trim(),
      phone: editDraft.phone.trim(),
      chapter: editDraft.chapter,
      department: editDraft.department.trim(),
      semester: editDraft.semester,
      track_interest: editDraft.track_interest,
      profile_url: editDraft.profile_url.trim(),
      statement: editDraft.statement.trim(),
      role: editDraft.role,
      status: editDraft.status,
      allowed_modules: Array.isArray(editDraft.allowed_modules) && editDraft.allowed_modules.length > 0
        ? editDraft.allowed_modules
        : [...DEFAULT_MEMBER_MODULES]
    };
    await handleUpdateUser(selectedUser, patch, 'Edited User Profile');
    setIsEditingUser(false);
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setAddError('');
    if (!addForm.full_name.trim()) {
      setAddError('Full name is required.');
      return;
    }
    if (!addForm.email.trim() || !addForm.email.includes('@')) {
      setAddError('Enter a valid college email address.');
      return;
    }
    if (!addForm.enrollment.trim()) {
      setAddError('Enrollment number is required.');
      return;
    }
    if (!addForm.phone.trim()) {
      setAddError('Phone / WhatsApp number is required.');
      return;
    }

    const cleanEmail = addForm.email.trim().toLowerCase();
    const registrationToken = generateRegistrationToken();
    const newUser = {
      id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      registration_token: registrationToken,
      full_name: addForm.full_name.trim(),
      email: cleanEmail,
      enrollment: addForm.enrollment.trim(),
      phone: addForm.phone.trim(),
      chapter: addForm.chapter,
      department: addForm.department.trim() || 'B.Tech CSE',
      semester: addForm.semester,
      track_interest: addForm.track_interest,
      profile_url: addForm.profile_url.trim(),
      statement: addForm.statement.trim(),
      role: addForm.role,
      status: addForm.status,
      allowed_modules: Array.isArray(addForm.allowed_modules) && addForm.allowed_modules.length > 0
        ? addForm.allowed_modules
        : [...DEFAULT_MEMBER_MODULES],
      created_at: new Date().toISOString(),
      source: 'admin_added'
    };

    const existing = readJson(CREATED_USERS_KEY, []);
    writeJson(CREATED_USERS_KEY, [newUser, ...(Array.isArray(existing) ? existing : [])]);
    setProfiles(prev => [newUser, ...prev.filter(u => (u.email || '').toLowerCase() !== cleanEmail)]);

    // Best-effort Supabase sync
    if (supabase) {
      try {
        await supabase.from('profiles').upsert({
          email: cleanEmail,
          full_name: newUser.full_name,
          chapter_code: newUser.chapter,
          department: newUser.department,
          semester: newUser.semester,
          role: newUser.role,
          status: newUser.status
        }, { onConflict: 'email' });
      } catch {
        // local copy already persisted
      }
    }

    logAction('Added User', newUser.full_name, `${newUser.chapter} • ${newUser.role} • ${newUser.status}`);
    addToast(`User added: ${newUser.full_name}`, 'success');
    setAddForm(buildEmptyForm(activeOrg));
    setIsAddOpen(false);
  };

  const handleDeleteLocalUser = (user) => {
    if (!user || (user.source !== 'admin_added' && user.source !== 'onboarding')) return;
    if (user.source === 'admin_added') {
      const list = readJson(CREATED_USERS_KEY, []);
      writeJson(CREATED_USERS_KEY, (Array.isArray(list) ? list : []).filter(item => item.id !== user.id));
    }
    if (user.source === 'onboarding') {
      const list = readJson(PENDING_ONBOARDING_KEY, []);
      writeJson(PENDING_ONBOARDING_KEY, (Array.isArray(list) ? list : []).filter(item => item.id !== user.id));
    }
    setProfiles(prev => prev.filter(u => u.id !== user.id));
    setSelectedUser(null);
    logAction('Removed Record', user.full_name, user.source);
    addToast(`Removed ${user.full_name}`, 'info');
  };

  const handleResetPassword = async (email, labelName = '') => {
    const targetEmail = (email || '').trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      addToast('Valid email address is required for password reset.', 'warning');
      return;
    }
    setBusyId(targetEmail);
    try {
      if (supabase?.auth?.resetPasswordForEmail) {
        const redirectTo = `${window.location.origin}/reset-password`;
        const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, { redirectTo });
        if (error) {
          addToast(`Password reset error: ${error.message}`, 'danger');
          logAction('Password Reset Failed', labelName || targetEmail, error.message);
        } else {
          addToast(`Password reset email sent to ${targetEmail}`, 'success');
          logAction('Password Reset Sent', labelName || targetEmail, targetEmail);
          setManualResetEmail('');
        }
      } else {
        addToast('Supabase Auth is not configured for email reset.', 'warning');
      }
    } catch (err) {
      addToast(err?.message || 'Unable to trigger password reset', 'danger');
    }
    setBusyId(null);
  };

  const stats = useMemo(() => {
    const total = profiles.length;
    const pending = profiles.filter(u => u.status === 'pending').length;
    const active = profiles.filter(u => u.status === 'active').length;
    const suspended = profiles.filter(u => u.status === 'suspended').length;
    const resets = activityLog.filter(a => a.action.toLowerCase().includes('reset')).length;
    return { total, pending, active, suspended, resets };
  }, [profiles, activityLog]);

  const pendingUsers = useMemo(
    () => profiles.filter(u => u.status === 'pending'),
    [profiles]
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return profiles.filter(u => {
      if (chapterFilter !== 'ALL' && u.chapter !== chapterFilter) return false;
      if (statusFilter !== 'ALL' && u.status !== statusFilter) return false;
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        (u.full_name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.enrollment || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.department || '').toLowerCase().includes(q) ||
        (u.track_interest || '').toLowerCase().includes(q) ||
        (u.registration_token || '').toLowerCase().includes(q)
      );
    });
  }, [profiles, search, chapterFilter, statusFilter, roleFilter]);

  const statusTone = (status) => {
    if (status === 'active') return 'success';
    if (status === 'pending') return 'warning';
    return 'danger';
  };

  const sourceLabel = (source) => {
    if (source === 'onboarding') return 'Onboarding Form';
    if (source === 'admin_added') return 'Admin Added';
    if (source === 'supabase') return 'Supabase Cloud';
    return 'Chapter Roster';
  };

  const detailItems = selectedUser ? [
    { label: '1. Full Name', value: selectedUser.full_name },
    { label: '2. College Email', value: selectedUser.email },
    { label: '3. Enrollment Number', value: selectedUser.enrollment },
    { label: '4. Phone / WhatsApp', value: selectedUser.phone },
    { label: '5. Chapter', value: selectedUser.chapter },
    { label: '6. Department / Branch', value: selectedUser.department },
    { label: '7. Semester / Year', value: selectedUser.semester },
    { label: '8. Wing / Track Interest', value: selectedUser.track_interest },
    {
      label: '9. GitHub / LinkedIn URL',
      value: selectedUser.profile_url,
      isLink: true
    },
    {
      label: '10. Skills / Reason to Join',
      value: selectedUser.statement,
      fullWidth: true
    }
  ] : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Shield size={20} style={{ color: 'var(--chapter-accent)' }} />
            <h2 style={{ margin: 0, fontSize: 'var(--text-xl)', fontWeight: 700 }}>User Admin Console</h2>
            <Badge tone="neutral">All-in-One Access Ops</Badge>
          </div>
          <p style={{ margin: '3px 0 0', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
            Inspect 10-point onboarding details, add users directly, approve registrations, manage roles &amp; chapters, and reset passwords.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setAddForm(buildEmptyForm(activeOrg));
              setAddError('');
              setIsAddOpen(true);
            }}
          >
            <UserPlus size={14} /> Add User
          </Button>
          <Button variant="secondary" size="sm" onClick={loadProfiles} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : ''} /> Refresh
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
        <Card style={{ padding: 12 }}>
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
            <Users size={13} /> Total Accounts
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{stats.total}</div>
        </Card>
        <Card style={{ padding: 12, cursor: 'pointer' }} onClick={() => setSubTab('pending')}>
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
            <Clock size={13} /> Pending Approvals
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4, color: stats.pending > 0 ? '#d97706' : 'inherit' }}>{stats.pending}</div>
        </Card>
        <Card style={{ padding: 12 }}>
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
            <CheckCircle2 size={13} /> Active Users
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4, color: '#059669' }}>{stats.active}</div>
        </Card>
        <Card style={{ padding: 12 }}>
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
            <Ban size={13} /> Suspended
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4, color: '#dc2626' }}>{stats.suspended}</div>
        </Card>
        <Card style={{ padding: 12, cursor: 'pointer' }} onClick={() => setSubTab('resets')}>
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
            <KeyRound size={13} /> Password Resets
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{stats.resets}</div>
        </Card>
      </div>

      {/* Sub-tabs */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <Button variant={subTab === 'overview' ? 'primary' : 'secondary'} size="sm" onClick={() => setSubTab('overview')}>
          All Operations ({stats.total})
        </Button>
        <Button variant={subTab === 'pending' ? 'primary' : 'secondary'} size="sm" onClick={() => setSubTab('pending')}>
          Registration Approvals ({stats.pending})
        </Button>
        <Button variant={subTab === 'resets' ? 'primary' : 'secondary'} size="sm" onClick={() => setSubTab('resets')}>
          Password Resets &amp; Activity ({activityLog.length})
        </Button>
      </div>

      {/* Pending Approvals Queue */}
      {(subTab === 'pending' || (subTab === 'overview' && pendingUsers.length > 0)) && (
        <Card style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8, flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>
              Pending Registration Requests ({pendingUsers.length})
            </h3>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setAddForm({ ...buildEmptyForm(activeOrg), status: 'pending' });
                setAddError('');
                setIsAddOpen(true);
              }}
            >
              <UserPlus size={13} /> Add Request / User
            </Button>
          </div>
          {pendingUsers.length === 0 ? (
            <EmptyState
              title="No pending requests"
              description="All registration requests have been reviewed. New 10-detail onboarding requests will appear here, or you can add a user directly."
              action={
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setAddForm(buildEmptyForm(activeOrg));
                    setAddError('');
                    setIsAddOpen(true);
                  }}
                >
                  <UserPlus size={13} /> Add User Manually
                </Button>
              }
            />
          ) : (
            <div className="cq-table-wrap">
              <table className="cq-table">
                <thead>
                  <tr>
                    <th>Name / Token</th>
                    <th>Email / Phone</th>
                    <th>Enrollment</th>
                    <th>Chapter</th>
                    <th>Track / Sem</th>
                    <th style={{ textAlign: 'right' }}>Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingUsers.map(u => (
                    <tr key={u.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{u.full_name}</div>
                        {u.registration_token && (
                          <div style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--chapter-accent, #2563eb)', marginTop: 2 }}>
                            {u.registration_token}
                          </div>
                        )}
                      </td>
                      <td>
                        <div>{u.email || '—'}</div>
                        {u.phone && <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>{u.phone}</div>}
                      </td>
                      <td>{u.enrollment || '—'}</td>
                      <td><Badge tone="neutral">{u.chapter}</Badge></td>
                      <td style={{ fontSize: 12 }}>
                        <div>{u.track_interest || u.department || '—'}</div>
                        {u.semester && <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{u.semester}</div>}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          <Button variant="secondary" size="sm" onClick={() => openInspectModal(u, false)}>
                            <Eye size={13} /> Inspect
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={busyId === u.id}
                            onClick={() => handleUpdateUser(u, { status: 'active' }, 'Approved Registration')}
                          >
                            <UserCheck size={13} /> Approve
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={busyId === u.id}
                            onClick={() => handleUpdateUser(u, { status: 'suspended' }, 'Rejected Request')}
                          >
                            <UserX size={13} /> Reject
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Password Reset Desk & Activity Log */}
      {subTab === 'resets' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Card style={{ padding: 14 }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 14, fontWeight: 700 }}>Direct Password Reset Link</h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="email"
                className="cq-field-input"
                style={{ flex: 1, minWidth: 220 }}
                placeholder="Enter user email to send Supabase password reset link..."
                value={manualResetEmail}
                onChange={(e) => setManualResetEmail(e.target.value)}
              />
              <Button
                variant="primary"
                size="sm"
                disabled={busyId === manualResetEmail}
                onClick={() => handleResetPassword(manualResetEmail)}
              >
                <KeyRound size={14} /> Send Reset Email
              </Button>
            </div>
          </Card>

          <Card style={{ padding: 14 }}>
            <h3 style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 700 }}>Recent User Admin Activity</h3>
            {activityLog.length === 0 ? (
              <EmptyState title="No operations recorded yet" description="Approvals, new users, edits, suspensions, and password resets will appear here." />
            ) : (
              <div className="cq-table-wrap">
                <table className="cq-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Action</th>
                      <th>Target</th>
                      <th>Detail</th>
                      <th>By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activityLog.map(item => (
                      <tr key={item.id}>
                        <td style={{ fontSize: 11.5 }}>{new Date(item.timestamp).toLocaleString('en-GB')}</td>
                        <td><Badge tone="neutral">{item.action}</Badge></td>
                        <td style={{ fontWeight: 600 }}>{item.target}</td>
                        <td style={{ fontSize: 12 }}>{item.detail || '—'}</td>
                        <td style={{ fontSize: 12 }}>{item.actor}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Full Users Directory & Operations Table */}
      {subTab === 'overview' && (
        <Card style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', opacity: 0.6 }} />
              <input
                type="text"
                className="cq-field-input"
                style={{ paddingLeft: 32, width: '100%' }}
                placeholder="Search by name, email, phone, enrollment, department, or track..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <select className="cq-tb-select" value={chapterFilter} onChange={(e) => setChapterFilter(e.target.value)} aria-label="Filter by chapter">
                <option value="ALL">All Chapters</option>
                {CHAPTER_OPTIONS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
              <select className="cq-tb-select" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="Filter by role">
                <option value="ALL">All Roles</option>
                {ROLE_OPTIONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
              <select className="cq-tb-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
                <option value="ALL">All Statuses</option>
                {STATUS_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <EmptyState title="No matching users" description="Adjust search or filters to view accounts." />
          ) : (
            <div className="cq-table-wrap">
              <table className="cq-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Chapter</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Operations</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map(u => (
                    <tr key={u.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{u.full_name}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>
                          {u.email || 'No email'}
                          {u.enrollment ? ` • ${u.enrollment}` : ''}
                          {u.phone ? ` • ${u.phone}` : ''}
                        </div>
                      </td>
                      <td>
                        <select
                          className="cq-tb-select"
                          value={u.chapter}
                          disabled={busyId === u.id}
                          onChange={(e) => handleUpdateUser(u, { chapter: e.target.value }, 'Updated Chapter')}
                        >
                          {CHAPTER_OPTIONS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                        </select>
                      </td>
                      <td>
                        <select
                          className="cq-tb-select"
                          value={u.role}
                          disabled={busyId === u.id}
                          onChange={(e) => handleUpdateUser(u, { role: e.target.value }, 'Updated Role')}
                        >
                          {ROLE_OPTIONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                        </select>
                      </td>
                      <td>
                        <Badge tone={statusTone(u.status)}>{u.status}</Badge>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 5, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openInspectModal(u, false)}
                            aria-label={`Inspect ${u.full_name}`}
                          >
                            <Eye size={13} /> Inspect
                          </Button>
                          {u.status !== 'active' ? (
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={busyId === u.id}
                              onClick={() => handleUpdateUser(u, { status: 'active' }, 'Approved / Activated')}
                            >
                              <UserCheck size={12} /> Approve
                            </Button>
                          ) : (
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={busyId === u.id}
                              onClick={() => handleUpdateUser(u, { status: 'suspended' }, 'Suspended Account')}
                            >
                              <UserX size={12} /> Suspend
                            </Button>
                          )}
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={!u.email || busyId === u.email}
                            title={!u.email ? 'No email attached' : 'Send password reset email'}
                            onClick={() => handleResetPassword(u.email, u.full_name)}
                          >
                            <KeyRound size={12} /> Reset PW
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Add User Modal (10 Onboarding Details + Role & Status) */}
      <Modal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Add / Onboard New User (10 Details)"
      >
        <form onSubmit={handleCreateUser} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {addError && (
            <div style={{ padding: '8px 10px', borderRadius: 8, background: '#fef2f2', color: '#b91c1c', fontSize: 12.5, border: '1px solid #fecaca' }}>
              {addError}
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
            <label className="cq-field">
              <span className="cq-field-label">1. Full Name *</span>
              <input
                type="text"
                className="cq-field-input"
                placeholder="e.g. Aarav Shah"
                value={addForm.full_name}
                onChange={(e) => setAddForm(prev => ({ ...prev, full_name: e.target.value }))}
                required
              />
            </label>
            <label className="cq-field">
              <span className="cq-field-label">2. College Email *</span>
              <input
                type="email"
                className="cq-field-input"
                placeholder="name@itmbu.ac.in"
                value={addForm.email}
                onChange={(e) => setAddForm(prev => ({ ...prev, email: e.target.value }))}
                required
              />
            </label>
            <label className="cq-field">
              <span className="cq-field-label">3. Enrollment Number *</span>
              <input
                type="text"
                className="cq-field-input"
                placeholder="e.g. 23010101001"
                value={addForm.enrollment}
                onChange={(e) => setAddForm(prev => ({ ...prev, enrollment: e.target.value }))}
                required
              />
            </label>
            <label className="cq-field">
              <span className="cq-field-label">4. Phone / WhatsApp *</span>
              <input
                type="tel"
                className="cq-field-input"
                placeholder="+91 98765 43210"
                value={addForm.phone}
                onChange={(e) => setAddForm(prev => ({ ...prev, phone: e.target.value }))}
                required
              />
            </label>
            <label className="cq-field">
              <span className="cq-field-label">5. Chapter</span>
              <select
                className="cq-field-input"
                value={addForm.chapter}
                onChange={(e) => setAddForm(prev => ({ ...prev, chapter: e.target.value }))}
              >
                {CHAPTER_OPTIONS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </label>
            <label className="cq-field">
              <span className="cq-field-label">6. Department / Branch</span>
              <input
                type="text"
                className="cq-field-input"
                placeholder="B.Tech CSE"
                value={addForm.department}
                onChange={(e) => setAddForm(prev => ({ ...prev, department: e.target.value }))}
              />
            </label>
            <label className="cq-field">
              <span className="cq-field-label">7. Semester / Year</span>
              <select
                className="cq-field-input"
                value={addForm.semester}
                onChange={(e) => setAddForm(prev => ({ ...prev, semester: e.target.value }))}
              >
                {SEMESTER_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="cq-field">
              <span className="cq-field-label">8. Wing / Track Interest</span>
              <select
                className="cq-field-input"
                value={addForm.track_interest}
                onChange={(e) => setAddForm(prev => ({ ...prev, track_interest: e.target.value }))}
              >
                {TRACK_OPTIONS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <label className="cq-field">
              <span className="cq-field-label">Assigned Role</span>
              <select
                className="cq-field-input"
                value={addForm.role}
                onChange={(e) => setAddForm(prev => ({ ...prev, role: e.target.value }))}
              >
                {ROLE_OPTIONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </label>
            <label className="cq-field">
              <span className="cq-field-label">Initial Status</span>
              <select
                className="cq-field-input"
                value={addForm.status}
                onChange={(e) => setAddForm(prev => ({ ...prev, status: e.target.value }))}
              >
                {STATUS_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </label>
          </div>
          <label className="cq-field">
            <span className="cq-field-label">9. GitHub / LinkedIn Profile URL</span>
            <input
              type="url"
              className="cq-field-input"
              placeholder="https://github.com/username"
              value={addForm.profile_url}
              onChange={(e) => setAddForm(prev => ({ ...prev, profile_url: e.target.value }))}
            />
          </label>
          <label className="cq-field">
            <span className="cq-field-label">10. Skills / Reason to Join</span>
            <textarea
              className="cq-field-input"
              rows={2}
              placeholder="Key skills, projects, or onboarding notes..."
              value={addForm.statement}
              onChange={(e) => setAddForm(prev => ({ ...prev, statement: e.target.value }))}
            />
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
            <Button type="button" variant="secondary" size="sm" onClick={() => setIsAddOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm">
              <UserPlus size={13} /> Save User
            </Button>
          </div>
        </form>
      </Modal>

      {/* Inspect & Manage User Modal */}
      <Modal
        isOpen={Boolean(selectedUser)}
        onClose={() => {
          setSelectedUser(null);
          setIsEditingUser(false);
        }}
        title={selectedUser ? `Inspect User — ${selectedUser.full_name}` : 'Inspect User'}
      >
        {selectedUser && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13 }}>
            {/* Status & Metadata Strip */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: '8px 10px', borderRadius: 8, background: 'var(--color-surface-alt, #f8fafc)', border: '1px solid var(--color-border, #e2e8f0)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Badge tone={statusTone(selectedUser.status)}>{selectedUser.status}</Badge>
                <Badge tone="neutral">{selectedUser.role}</Badge>
                <Badge tone="neutral">{sourceLabel(selectedUser.source)}</Badge>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setIsEditingUser(prev => !prev)}
              >
                {isEditingUser ? <><X size={12} /> Cancel Edit</> : <><Pencil size={12} /> Edit Details</>}
              </Button>
            </div>

            {/* 3-Way Registration Token Banner */}
            {selectedUser.registration_token && (
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                flexWrap: 'wrap',
                padding: '9px 12px',
                borderRadius: 8,
                border: '1px dashed var(--chapter-accent, #2563eb)',
                background: 'var(--color-surface-alt, #f8fafc)'
              }}>
                <div>
                  <div style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--color-text-muted)', fontWeight: 700 }}>
                    Registration Token (User &bull; Portal &bull; Email)
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 800, fontFamily: 'monospace', letterSpacing: '0.08em' }}>
                    {selectedUser.registration_token}
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(selectedUser.registration_token).catch(() => {});
                    addToast(`Copied token ${selectedUser.registration_token}`, 'info');
                  }}
                >
                  <Copy size={12} /> Copy
                </Button>
              </div>
            )}

            {isEditingUser ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
                  <label className="cq-field">
                    <span className="cq-field-label">1. Full Name</span>
                    <input className="cq-field-input" value={editDraft.full_name} onChange={(e) => setEditDraft(p => ({ ...p, full_name: e.target.value }))} />
                  </label>
                  <label className="cq-field">
                    <span className="cq-field-label">2. College Email</span>
                    <input className="cq-field-input" value={editDraft.email} onChange={(e) => setEditDraft(p => ({ ...p, email: e.target.value }))} />
                  </label>
                  <label className="cq-field">
                    <span className="cq-field-label">3. Enrollment Number</span>
                    <input className="cq-field-input" value={editDraft.enrollment} onChange={(e) => setEditDraft(p => ({ ...p, enrollment: e.target.value }))} />
                  </label>
                  <label className="cq-field">
                    <span className="cq-field-label">4. Phone / WhatsApp</span>
                    <input className="cq-field-input" value={editDraft.phone} onChange={(e) => setEditDraft(p => ({ ...p, phone: e.target.value }))} />
                  </label>
                  <label className="cq-field">
                    <span className="cq-field-label">5. Chapter</span>
                    <select className="cq-field-input" value={editDraft.chapter} onChange={(e) => setEditDraft(p => ({ ...p, chapter: e.target.value }))}>
                      {CHAPTER_OPTIONS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                  </label>
                  <label className="cq-field">
                    <span className="cq-field-label">6. Department / Branch</span>
                    <input className="cq-field-input" value={editDraft.department} onChange={(e) => setEditDraft(p => ({ ...p, department: e.target.value }))} />
                  </label>
                  <label className="cq-field">
                    <span className="cq-field-label">7. Semester / Year</span>
                    <select className="cq-field-input" value={editDraft.semester} onChange={(e) => setEditDraft(p => ({ ...p, semester: e.target.value }))}>
                      <option value="">Not specified</option>
                      {SEMESTER_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </label>
                  <label className="cq-field">
                    <span className="cq-field-label">8. Wing / Track Interest</span>
                    <select className="cq-field-input" value={editDraft.track_interest} onChange={(e) => setEditDraft(p => ({ ...p, track_interest: e.target.value }))}>
                      <option value="">Not specified</option>
                      {TRACK_OPTIONS.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </label>
                  <label className="cq-field">
                    <span className="cq-field-label">Role</span>
                    <select className="cq-field-input" value={editDraft.role} onChange={(e) => setEditDraft(p => ({ ...p, role: e.target.value }))}>
                      {ROLE_OPTIONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                    </select>
                  </label>
                  <label className="cq-field">
                    <span className="cq-field-label">Status</span>
                    <select className="cq-field-input" value={editDraft.status} onChange={(e) => setEditDraft(p => ({ ...p, status: e.target.value }))}>
                      {STATUS_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>
                  </label>
                </div>
                <label className="cq-field">
                  <span className="cq-field-label">9. GitHub / LinkedIn URL</span>
                  <input className="cq-field-input" value={editDraft.profile_url} onChange={(e) => setEditDraft(p => ({ ...p, profile_url: e.target.value }))} />
                </label>
                <label className="cq-field">
                  <span className="cq-field-label">10. Skills / Reason to Join</span>
                  <textarea className="cq-field-input" rows={2} value={editDraft.statement} onChange={(e) => setEditDraft(p => ({ ...p, statement: e.target.value }))} />
                </label>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <Button variant="secondary" size="sm" onClick={() => setIsEditingUser(false)}>Cancel</Button>
                  <Button variant="primary" size="sm" disabled={busyId === selectedUser.id} onClick={handleSaveInspectEdits}>
                    <Save size={13} /> Save Changes
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 8 }}>
                  {detailItems.map(item => (
                    <div
                      key={item.label}
                      style={{
                        gridColumn: item.fullWidth ? '1 / -1' : 'auto',
                        padding: '8px 10px',
                        borderRadius: 8,
                        border: '1px solid var(--color-border, #e2e8f0)',
                        background: 'var(--color-surface, #fff)'
                      }}
                    >
                      <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginBottom: 2 }}>{item.label}</div>
                      {item.isLink && item.value ? (
                        <a
                          href={safeExternalUrl(item.value)}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: 'var(--chapter-accent, #2563eb)', display: 'inline-flex', alignItems: 'center', gap: 4, wordBreak: 'break-all' }}
                        >
                          {item.value} <ExternalLink size={12} />
                        </a>
                      ) : (
                        <div style={{ fontWeight: 500, wordBreak: 'break-word' }}>{item.value || '—'}</div>
                      )}
                    </div>
                  ))}
                </div>

                <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)', display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                  <span><strong>ID:</strong> {selectedUser.id}</span>
                  <span><strong>Created:</strong> {selectedUser.created_at ? new Date(selectedUser.created_at).toLocaleString('en-GB') : '—'}</span>
                </div>

                {/* Member Public Site Module Access Control */}
                <div style={{
                  padding: '10px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--color-border, #e2e8f0)',
                  background: 'var(--color-surface-alt, #f8fafc)'
                }}>
                  <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
                    Visible Modules for Member Public Site
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginBottom: 8 }}>
                    Choose exactly which modules this user can see when promoted (Super Admin / Admin always keep full access).
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 6 }}>
                    {PORTAL_MODULES.map((mod) => {
                      const currentList = Array.isArray(selectedUser.allowed_modules) && selectedUser.allowed_modules.length > 0
                        ? selectedUser.allowed_modules
                        : DEFAULT_MEMBER_MODULES;
                      const checked = currentList.includes(mod.id);
                      return (
                        <label
                          key={mod.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                            fontSize: 12,
                            padding: '5px 8px',
                            borderRadius: 6,
                            background: checked ? '#eff6ff' : '#ffffff',
                            border: `1px solid ${checked ? '#93c5fd' : '#e2e8f0'}`,
                            cursor: 'pointer'
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={busyId === selectedUser.id}
                            onChange={() => {
                              const next = checked
                                ? currentList.filter((id) => id !== mod.id)
                                : [...currentList, mod.id];
                              const finalList = next.length > 0 ? next : ['member_portal'];
                              handleUpdateUser(selectedUser, { allowed_modules: finalList }, 'Updated Module Access');
                            }}
                          />
                          <span style={{ fontWeight: checked ? 600 : 400 }}>{mod.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Quick Manage Actions */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, paddingTop: 8, borderTop: '1px solid var(--color-border, #e2e8f0)' }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {selectedUser.status !== 'active' ? (
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={busyId === selectedUser.id}
                        onClick={() => handleUpdateUser(selectedUser, { status: 'active' }, 'Approved / Activated')}
                      >
                        <UserCheck size={13} /> Approve
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busyId === selectedUser.id}
                        onClick={() => handleUpdateUser(selectedUser, { status: 'suspended' }, 'Suspended Account')}
                      >
                        <UserX size={13} /> Suspend
                      </Button>
                    )}
                    {selectedUser.email && (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busyId === selectedUser.email}
                          onClick={() => handleResetPassword(selectedUser.email, selectedUser.full_name)}
                        >
                          <KeyRound size={13} /> Reset PW
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={async () => {
                            const tok = selectedUser.registration_token || generateRegistrationToken();
                            const res = await sendRegistrationConfirmationEmail({ token: tok, user: selectedUser });
                            addToast(res?.isDelivered ? `Confirmation email sent to ${selectedUser.email}` : 'Confirmation email logged (SMTP unavailable)', res?.isDelivered ? 'success' : 'warning');
                            logAction('Confirmation Email Sent', selectedUser.full_name, tok);
                          }}
                        >
                          <Mail size={13} /> Send Confirmation
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={async () => {
                            const tok = selectedUser.registration_token || generateRegistrationToken();
                            const res = await sendRegistrationWelcomeEmail({ token: tok, user: selectedUser });
                            addToast(res?.isDelivered ? `Welcome email sent to ${selectedUser.email}` : 'Welcome email logged (SMTP unavailable)', res?.isDelivered ? 'success' : 'warning');
                            logAction('Welcome Email Sent', selectedUser.full_name, tok);
                          }}
                        >
                          <Mail size={13} /> Send Welcome
                        </Button>
                      </>
                    )}
                    {(selectedUser.source === 'admin_added' || selectedUser.source === 'onboarding') && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleDeleteLocalUser(selectedUser)}
                        style={{ color: '#dc2626' }}
                      >
                        <Trash2 size={13} /> Remove
                      </Button>
                    )}
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setSelectedUser(null)}>Close</Button>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

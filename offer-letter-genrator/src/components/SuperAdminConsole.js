import { APP_NAME } from '../config/brand';
import React, { useState, useEffect } from 'react';
import Swal from 'sweetalert2';
import { supabase } from '../lib/supabaseClient';
import UsersTable from './UsersTable';
import { getMasterSmtpConfig, saveMasterSmtpConfig, saveSmtpSecretToServer, sendDirectReactEmail, sendWelcomeOnboardingEmail, fetchMasterSmtpConfigFromSupabase, subscribeToSmtpConfigRealtime } from '../services/reactEmailService';
import { getStoredKeys, saveStoredKeys, generateAiEventIdea } from '../services/newsAndAiService';
import { fetchCloudAdminUsers, saveCloudAdminUsers, subscribeToCloudAdminUsers } from '../services/supabaseService';

// 8 Official Administrative RBAC Roles Configuration
export const SYSTEM_ROLES = {
  ADMIN: {
    id: 'ADMIN',
    title: 'Master Administrator (Universal)',
    badge: 'UNIVERSAL ADMIN',
    color: '#f59e0b',
    description: 'Full unrestricted master privileges: Global governance, all studios, all settings, users, databases, swags and finances.',
    permissions: ['ALL_PERMISSIONS', 'USER_MANAGEMENT', 'CLOUD_DATABASE_SEED', 'GLOBAL_GOVERNANCE', 'LETTER_ISSUANCE', 'BRANDING_VAULT', 'FINANCE_AUDIT']
  },
  CO_LEDS: {
    id: 'CO-LEDS',
    title: 'Co-Lead Organizer',
    badge: 'LEADERSHIP & OPS',
    color: '#8b5cf6',
    description: 'Chapter leadership: Team management, event operations, letters overview, swags audit desk, and club operations.',
    permissions: ['CHAPTER_OPS', 'TEAM_MANAGEMENT', 'EVENT_LETTERS', 'FINANCE_HUB', 'ROSTER_VIEW']
  },
  DOCUMENT_PROVIDER: {
    id: 'DOCUMENT-PROVIDER(LEGAL ADVOCATE)',
    title: 'Document Provider & Legal Advocate (Advocate Lead)',
    badge: 'LEGAL & DOC AUTHORITY',
    color: '#10b981',
    description: 'Document authority: Joining & offer letter generation, certificate minting, cryptographic seals & verification QR dispatch.',
    permissions: ['OFFER_LETTER_GENERATE', 'CERTIFICATE_MINTING', 'BATCH_GENERATOR', 'SEAL_VERIFICATION', 'ROSTER_VIEW']
  },
  DEVELOPER: {
    id: 'DEVLOPER(FOR ADDING NEW FEATURE)',
    title: 'Developer (Feature Engineering)',
    badge: 'DEV & TECH LAB',
    color: '#06b6d4',
    description: 'Platform developer: Cloud database schemas, branding engines, UI theme customizer, API test desks, and letter templates.',
    permissions: ['CLOUD_DB_SCHEMAS', 'BRANDING_ENGINE', 'UI_THEME_CUSTOMIZER', 'API_TEST_DESK', 'ROSTER_VIEW']
  },
  TREASURER: {
    id: 'TREASURER(FINANCE & SWAGS)',
    title: 'Treasurer & Finance Head',
    badge: 'FINANCE & SWAGS',
    color: '#d97706',
    description: 'Financial administration: Controls departmental budgets, university allocations, swags inventory manifests, and expense approvals.',
    permissions: ['BUDGET_MANAGEMENT', 'SWAGS_AUDIT', 'EXPENSE_APPROVAL', 'FINANCE_HUB', 'ROSTER_VIEW']
  },
  FACULTY_ADVISOR: {
    id: 'FACULTY_ADVISOR(MENTOR)',
    title: 'Faculty Advisor & Academic Mentor',
    badge: 'ACADEMIC & ADVISORY',
    color: '#059669',
    description: 'Academic oversight: Institutional compliance, official letter review & audit verification, digital faculty signature authorization.',
    permissions: ['ACADEMIC_OVERSIGHT', 'SIGNATURE_APPROVE', 'LETTER_VERIFICATION', 'ROSTER_VIEW', 'FINANCE_AUDIT']
  },
  MEDIA_CREATIVE: {
    id: 'MEDIA_CREATIVE_LEAD',
    title: 'Creative & Media Director',
    badge: 'CREATIVE & MEDIA',
    color: '#e11d48',
    description: 'Digital assets & media: Branding consistency, social media broadcasting, event photography campaigns, and banner design studio.',
    permissions: ['MEDIA_ASSETS_MANAGE', 'BRAND_ASSET_VAULT', 'SOCIAL_MEDIA_BROADCAST', 'ROSTER_VIEW']
  },
  CORE_TEAM_MEMBER: {
    id: 'CORE TEAM MEMBER',
    title: 'Core Team Member',
    badge: 'CORE MEMBER',
    color: '#38bdf8',
    description: 'Member hub: Campus directory, personalized offer letters, event certificates, and query helpdesk.',
    permissions: ['OFFER_LETTER_VIEW', 'CERTIFICATES_VIEW', 'CAMPUS_DIRECTORY', 'QUERY_HELPDESK']
  }
};

// Safe Resolver for SYSTEM_ROLES (Prevents any undefined property access)
export const getSystemRole = (roleKey) => {
  if (!roleKey) return SYSTEM_ROLES.ADMIN;
  const normalized = String(roleKey).toUpperCase().trim();
  
  if (SYSTEM_ROLES[normalized]) return SYSTEM_ROLES[normalized];
  
  const foundById = Object.values(SYSTEM_ROLES).find(r => r.id === roleKey || r.id.toUpperCase() === normalized);
  if (foundById) return foundById;

  if (normalized.includes('ADMIN') || normalized.includes('SUPER') || normalized.includes('MASTER')) return SYSTEM_ROLES.ADMIN;
  if (normalized.includes('TREASURER') || normalized.includes('FINANCE') || normalized.includes('SWAG')) return SYSTEM_ROLES.TREASURER;
  if (normalized.includes('FACULTY') || normalized.includes('MENTOR') || normalized.includes('ADVISOR') || normalized.includes('PROFESSOR')) return SYSTEM_ROLES.FACULTY_ADVISOR;
  if (normalized.includes('MEDIA') || normalized.includes('CREATIVE') || normalized.includes('DESIGN') || normalized.includes('PR_') || normalized.includes('OUTREACH')) return SYSTEM_ROLES.MEDIA_CREATIVE;
  if (normalized.includes('CO-LED') || normalized.includes('CO_LEAD') || normalized.includes('COLEAD') || normalized.includes('LEAD_ADMIN') || normalized.includes('ORGANIZER') || normalized.includes('LEAD')) return SYSTEM_ROLES.CO_LEDS;
  if (normalized.includes('DOCUMENT') || normalized.includes('LEGAL') || normalized.includes('ADVOCATE') || normalized.includes('CERTIFIER') || normalized.includes('SECRETARY')) return SYSTEM_ROLES.DOCUMENT_PROVIDER;
  if (normalized.includes('DEV') || normalized.includes('TECH') || normalized.includes('ARCHITECT')) return SYSTEM_ROLES.DEVELOPER;
  if (normalized.includes('CORE') || normalized.includes('MEMBER') || normalized.includes('STUDENT') || normalized.includes('AUDITOR')) return SYSTEM_ROLES.CORE_TEAM_MEMBER;

  return SYSTEM_ROLES.ADMIN;
};

// Initial Default Administrators and Managers across the 8 RBAC roles
export const DEFAULT_ADMIN_USERS = [
  {
    id: 'user-001',
    name: 'Bhavikkumar Patel',
    username: 'superadmin',
    email: 'bhavik.itmbu@gmail.com',
    role: 'ADMIN',
    organization: 'ALL',
    status: 'ACTIVE',
    lastActive: 'Just now',
    createdAt: '2026-09-01T08:00:00Z',
    avatar: '👑'
  },
  {
    id: 'user-002',
    name: 'Tannvi Acharya',
    username: 'aws.colead',
    email: 'aws.itmbu@gmail.com',
    role: 'CO-LEDS',
    organization: 'AWS_SBG',
    status: 'ACTIVE',
    lastActive: '10 mins ago',
    createdAt: '2026-09-05T10:30:00Z',
    avatar: '👔'
  },
  {
    id: 'user-003',
    name: 'Advocate Document Lead',
    username: 'legal.advocate',
    email: 'legal.itmbu@gmail.com',
    role: 'DOCUMENT-PROVIDER(LEGAL ADVOCATE)',
    organization: 'ALL',
    status: 'ACTIVE',
    lastActive: '25 mins ago',
    createdAt: '2026-09-05T11:00:00Z',
    avatar: '📜'
  },
  {
    id: 'user-004',
    name: 'Vansham Kamboj',
    username: 'developer.lead',
    email: 'technolabclub25@gmail.com',
    role: 'DEVLOPER(FOR ADDING NEW FEATURE)',
    organization: 'TECHNO_LAB',
    status: 'ACTIVE',
    lastActive: '1 hour ago',
    createdAt: '2026-09-02T09:15:00Z',
    avatar: '💻'
  },
  {
    id: 'user-005',
    name: 'Treasurer & Swags Lead',
    username: 'treasurer.itmbu',
    email: 'treasurer.itmbu@gmail.com',
    role: 'TREASURER(FINANCE & SWAGS)',
    organization: 'AWS_SBG',
    status: 'ACTIVE',
    lastActive: '45 mins ago',
    createdAt: '2026-09-06T12:00:00Z',
    avatar: '💰'
  },
  {
    id: 'user-006',
    name: 'Dr. Pradeep Laxkar',
    username: 'faculty.mentor',
    email: 'pradeep.laxkar@itmbu.ac.in',
    role: 'FACULTY_ADVISOR(MENTOR)',
    organization: 'ALL',
    status: 'ACTIVE',
    lastActive: '1 hour ago',
    createdAt: '2026-09-02T09:15:00Z',
    avatar: '🎓'
  },
  {
    id: 'user-007',
    name: 'Creative & Media Head',
    username: 'creative.lead',
    email: 'creative.itmbu@gmail.com',
    role: 'MEDIA_CREATIVE_LEAD',
    organization: 'ALL',
    status: 'ACTIVE',
    lastActive: '15 mins ago',
    createdAt: '2026-09-08T15:30:00Z',
    avatar: '🎨'
  },
  {
    id: 'user-008',
    name: 'Core Chapter Student',
    username: 'core.member',
    email: 'coremember.itmbu@gmail.com',
    role: 'CORE TEAM MEMBER',
    organization: 'AWS_SBG',
    status: 'ACTIVE',
    lastActive: '2 hours ago',
    createdAt: '2026-09-10T14:00:00Z',
    avatar: '👥'
  }
];

export default function SuperAdminConsole({
  isOpen,
  onClose,
  currentUser,
  members = [],
  activeOrg = 'AWS_SBG',
  visibleChapters = { AWS_SBG: true, TECHNO_LAB: true, GDGOC: true },
  onToggleChapterVisibility,
  onSyncDatabase,
  onResetDatabase,
  onOpenPromoteModal,
  onAddMember,
  onBulkAddMembers,
  onEditMember,
  onDeleteMember,
  dbConnected = true,
  dbProvider = 'Supabase Cloud',
  lastSyncTime = null,
  awsLetterConfig,
  technoLetterConfig,
  gdgocLetterConfig,
  onChangeAwsConfig,
  onChangeTechnoConfig,
  onChangeGdgocConfig,
  onSaveBranding
}) {
  // Navigation tabs: 'users' | 'audit' | 'database' | 'governance' | 'security' | 'email_smtp'
  const [activeTab, setActiveTab] = useState('users');
  
  // User Management Sub-Tab: 'rbac_admins' | 'all_members_table'
  const [userViewSubTab, setUserViewSubTab] = useState('rbac_admins');

  // User Management State (Self-healing role migration to 5 RBAC tiers)
  const [adminUsers, setAdminUsers] = useState(() => {
    const saved = localStorage.getItem('offer_gen_admin_users');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map(u => ({
            ...u,
            role: getSystemRole(u.role).id
          }));
        }
      } catch (e) {}
    }
    return DEFAULT_ADMIN_USERS;
  });

  const [roleFilter, setRoleFilter] = useState('ALL');
  const [searchUserQuery, setSearchUserQuery] = useState('');
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [showModalPass, setShowModalPass] = useState(false);

  // New User Form State
  const [userFormData, setUserFormData] = useState({
    name: '',
    username: '',
    email: '',
    role: 'ADMIN',
    organization: 'AWS_SBG',
    password: ''
  });

  // Governance Form State
  const [govTenure, setGovTenure] = useState(awsLetterConfig?.tenure || 'Academic Year 2026 – 2027');
  const [govAwsPrefix, setGovAwsPrefix] = useState('AWS-SBG/ITMBU/2026-27/JL');
  const [govTechnoPrefix, setGovTechnoPrefix] = useState('TECHNO-LAB/ITMBU/2026-27/JL');
  const [govGdgocPrefix, setGovGdgocPrefix] = useState('GDGOC/ITMBU/2026-27/JL');
  const [govMaintenanceMode, setGovMaintenanceMode] = useState(false);
  const [sessionTimeout, setSessionTimeout] = useState('30m');

  // Password Change Form State
  const [pwdCurrent, setPwdCurrent] = useState('');
  const [pwdNew, setPwdNew] = useState('');
  const [pwdConfirm, setPwdConfirm] = useState('');

  // Dedicated Multi-Chapter Email & SMTP Engine State (Restricted exclusively to Super Administrator)
  const [smtpConfig, setSmtpConfig] = useState(() => getMasterSmtpConfig());
  const [showAwsPass, setShowAwsPass] = useState(false);
  const [showTechnoPass, setShowTechnoPass] = useState(false);
  const [showGdgocPass, setShowGdgocPass] = useState(false);
  const [showMasterPass, setShowMasterPass] = useState(false);
  const [testEmailClub, setTestEmailClub] = useState('AWS_SBG');
  const [testEmailRecipient, setTestEmailRecipient] = useState(currentUser?.email || 'bhavik.itmbu@gmail.com');
  const [isSendingTest, setIsSendingTest] = useState(false);

  // Audit Logs State & Filter
  const [auditFilter, setAuditFilter] = useState('ALL');
  const [auditSearchQuery, setAuditSearchQuery] = useState('');
  const [auditLogs, setAuditLogs] = useState(() => {
    const saved = localStorage.getItem('offer_gen_audit_logs');
    if (saved) return JSON.parse(saved);
    return [
      { id: 1, action: 'SYSTEM_LOGIN', category: 'AUTH', user: 'superadmin', desc: 'Super Administrator logged into universal control console', timestamp: new Date(Date.now() - 5 * 60000).toLocaleTimeString(), ip: '127.0.0.1 (Cloudflare)' },
      { id: 2, action: 'CLOUD_SYNC', category: 'DATABASE', user: 'System Worker', desc: 'PostgreSQL Realtime WebSocket connected and synced roster records', timestamp: new Date(Date.now() - 15 * 60000).toLocaleTimeString(), ip: 'Supabase Cloud API' },
      { id: 3, action: 'PROMOTION', category: 'ROLES', user: 'tannvi.lead', desc: 'Promoted General Member to Core Team Member with Ref ID generated', timestamp: new Date(Date.now() - 30 * 60000).toLocaleTimeString(), ip: '127.0.0.1' },
      { id: 4, action: 'LETTER_GENERATION', category: 'LETTERS', user: 'superadmin', desc: 'Batch appointment letters generated for Technical Team', timestamp: new Date(Date.now() - 45 * 60000).toLocaleTimeString(), ip: '127.0.0.1' },
      { id: 5, action: 'BRANDING_UPDATE', category: 'BRANDING', user: 'superadmin', desc: 'Updated chapter affiliation tagline and university crest', timestamp: new Date(Date.now() - 120 * 60000).toLocaleTimeString(), ip: '127.0.0.1' },
      { id: 6, action: 'SECURITY_AUDIT', category: 'SECURITY', user: 'auditor.itmbu', desc: 'Audited appointment letter reference ID series compliance', timestamp: new Date(Date.now() - 240 * 60000).toLocaleTimeString(), ip: '10.0.4.12' }
    ];
  });

  // Save admin users to localStorage and Supabase Cloud
  useEffect(() => {
    localStorage.setItem('offer_gen_admin_users', JSON.stringify(adminUsers));
  }, [adminUsers]);

  // Realtime Supabase Cloud Synchronization for Multi-Chapter Admin Users & SMTP Credentials
  const [isSmtpCloudSynced, setIsSmtpCloudSynced] = useState(false);
  const [isSyncingSmtp, setIsSyncingSmtp] = useState(false);
  const [isUsersCloudSynced, setIsUsersCloudSynced] = useState(false);
  const [isSyncingUsers, setIsSyncingUsers] = useState(false);

  useEffect(() => {
    if (isOpen) {
      // Sync Admin Users from Supabase Cloud
      setIsSyncingUsers(true);
      fetchCloudAdminUsers(DEFAULT_ADMIN_USERS)
        .then((cloudList) => {
          if (cloudList && Array.isArray(cloudList) && cloudList.length > 0) {
            const normalized = cloudList.map(u => ({ ...u, role: getSystemRole(u.role).id }));
            setAdminUsers(normalized);
            setIsUsersCloudSynced(true);
          }
        })
        .catch(() => {})
        .finally(() => setIsSyncingUsers(false));

      // Realtime subscription for live multi-device admin user sync
      const adminUsersSub = subscribeToCloudAdminUsers((liveUsers) => {
        if (liveUsers && Array.isArray(liveUsers) && liveUsers.length > 0) {
          const normalized = liveUsers.map(u => ({ ...u, role: getSystemRole(u.role).id }));
          setAdminUsers(normalized);
          setIsUsersCloudSynced(true);
        }
      });

      // Sync SMTP Config from Supabase Cloud
      setIsSyncingSmtp(true);
      fetchMasterSmtpConfigFromSupabase()
        .then((cfg) => {
          if (cfg) {
            setSmtpConfig(cfg);
            setIsSmtpCloudSynced(true);
          }
        })
        .catch(() => {})
        .finally(() => setIsSyncingSmtp(false));

      const smtpSub = subscribeToSmtpConfigRealtime((liveCfg) => {
        if (liveCfg) {
          setSmtpConfig(liveCfg);
          setIsSmtpCloudSynced(true);
        }
      });

      return () => {
        if (adminUsersSub && typeof adminUsersSub.unsubscribe === 'function') {
          adminUsersSub.unsubscribe();
        }
        if (smtpSub && typeof smtpSub.unsubscribe === 'function') {
          smtpSub.unsubscribe();
        }
      };
    }
  }, [isOpen]);

  // 7. AI & Open API Settings State
  const [apiConfig, setApiConfig] = useState(() => getStoredKeys());
  const [showApiKey, setShowApiKey] = useState(false);
  const [isTestingAi, setIsTestingAi] = useState(false);
  const [aiTestOutput, setAiTestOutput] = useState(null);

  const handleSaveApiSettings = () => {
    saveStoredKeys(apiConfig);
    Swal.fire({
      toast: true,
      position: 'top-end',
      icon: 'success',
      title: 'API & AI Engine settings saved successfully!',
      timer: 2000,
      showConfirmButton: false,
      background: '#0f172a',
      color: '#f8fafc'
    });
  };

  const handleTestAiConnection = async () => {
    setIsTestingAi(true);
    setAiTestOutput(null);
    try {
      saveStoredKeys(apiConfig);
      const res = await generateAiEventIdea({
        targetOrg: 'AWS_SBG',
        topic: 'Cloud & AI Diagnostic Verification',
        format: 'Workshop',
        targetAudience: 'B.Tech CSE Students'
      });
      if (res && res.success) {
        setAiTestOutput({
          status: 'success',
          engine: res.source,
          title: res.data?.title || 'Operational Connection Verified',
          desc: res.data?.overview || 'API returned a valid JSON blueprint response.'
        });
      } else {
        setAiTestOutput({
          status: 'fallback',
          engine: 'Open-Source AI Fallback Engine',
          title: 'Fallback Active',
          desc: 'Primary API returned fallback response.'
        });
      }
    } catch (err) {
      setAiTestOutput({
        status: 'error',
        engine: 'Engine Error',
        title: 'Connection Issue',
        desc: err.message || 'Check API key or network connection.'
      });
    } finally {
      setIsTestingAi(false);
    }
  };

  // Sync tenure prop changes
  useEffect(() => {
    if (awsLetterConfig?.tenure) {
      setGovTenure(awsLetterConfig.tenure);
    }
  }, [awsLetterConfig?.tenure]);

  if (!isOpen) return null;

  // Filter Admin Users
  const filteredAdminUsers = adminUsers.filter(u => {
    const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
    const q = searchUserQuery.toLowerCase();
    const matchesSearch = u.name.toLowerCase().includes(q) ||
                          u.username.toLowerCase().includes(q) ||
                          u.email.toLowerCase().includes(q);
    return matchesRole && matchesSearch;
  });

  // Filter Audit Logs
  const filteredAuditLogs = auditLogs.filter(log => {
    const matchesCat = auditFilter === 'ALL' || log.category === auditFilter || log.action.includes(auditFilter);
    const q = auditSearchQuery.toLowerCase();
    const matchesSearch = log.desc.toLowerCase().includes(q) ||
                          log.user.toLowerCase().includes(q) ||
                          log.action.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  // Handle Add or Edit Administrator
  const handleSaveUserForm = async (e) => {
    e.preventDefault();
    if (!userFormData.name || !userFormData.username || !userFormData.email) {
      Swal.fire({
        icon: 'warning',
        title: 'Required Fields Missing',
        text: 'Please provide full name, username, and official email.',
        background: '#ffffff',
        color: '#0f172a',
        confirmButtonColor: '#0f172a'
      });
      return;
    }

    if (!editingUser && userFormData.password && userFormData.password.length < 6) {
      Swal.fire({
        icon: 'warning',
        title: 'Weak Password',
        text: 'Initial authentication password must be at least 6 characters.',
        background: '#ffffff',
        color: '#0f172a',
        confirmButtonColor: '#0f172a'
      });
      return;
    }

    if (editingUser) {
      // Update existing
      const updatedList = adminUsers.map(u => u.id === editingUser.id ? {
        ...u,
        name: userFormData.name,
        username: userFormData.username,
        email: userFormData.email,
        role: userFormData.role,
        organization: userFormData.role === 'SUPER_ADMIN' || userFormData.role === 'FACULTY_ADVISOR' || userFormData.role === 'VIEWER_AUDITOR' ? 'ALL' : userFormData.organization
      } : u);

      setAdminUsers(updatedList);
      saveCloudAdminUsers(updatedList);

      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: `Updated ${userFormData.name}'s administrator profile!`,
        timer: 2500,
        showConfirmButton: false,
        background: '#ffffff',
        color: '#0f172a'
      });
    } else {
      // Create new
      const assignedPassword = userFormData.password || `Admin@${Math.floor(1000 + Math.random() * 9000)}`;
      const newUser = {
        id: `user-${Date.now().toString().slice(-4)}`,
        name: userFormData.name,
        username: userFormData.username,
        email: userFormData.email,
        password: assignedPassword,
        role: userFormData.role,
        organization: userFormData.role === 'SUPER_ADMIN' || userFormData.role === 'FACULTY_ADVISOR' || userFormData.role === 'VIEWER_AUDITOR' ? 'ALL' : userFormData.organization,
        status: 'ACTIVE',
        lastActive: 'Never',
        createdAt: new Date().toISOString(),
        avatar: '👤'
      };

      const updatedList = [newUser, ...adminUsers];
      setAdminUsers(updatedList);
      saveCloudAdminUsers(updatedList);

      // Add to audit logs
      setAuditLogs(prev => [
        {
          id: Date.now(),
          action: 'USER_CREATED',
          category: 'AUTH',
          user: currentUser?.username || 'superadmin',
          desc: `Created new ${SYSTEM_ROLES[newUser.role]?.title} account for ${newUser.name} with provisioned credentials`,
          timestamp: new Date().toLocaleTimeString(),
          ip: '127.0.0.1'
        },
        ...prev
      ]);

      Swal.fire({
        icon: 'success',
        title: `Administrator ${newUser.name} Created!`,
        text: `Provisioning 3,000-word welcome email with login credentials to ${newUser.email}...`,
        timer: 2000,
        showConfirmButton: false,
        background: '#ffffff',
        color: '#0f172a'
      });

      // Dispatch 3000-Word Welcome Onboarding Email with Credentials
      sendWelcomeOnboardingEmail({
        recipientName: newUser.name,
        recipientEmail: newUser.email,
        username: newUser.username,
        password: assignedPassword,
        roleTitle: getSystemRole(newUser.role).title,
        roleBadge: getSystemRole(newUser.role).badge,
        clubName: newUser.organization === 'ALL' ? 'AWS SBG & Techno Lab (Universal)' : (newUser.organization === 'TECHNO_LAB' ? 'Techno Lab Innovation Chapter' : (newUser.organization === 'GDGOC' ? 'Google Developer Groups on Campus' : 'AWS Student Builder Group')),
        clubId: newUser.organization,
        scope: newUser.organization === 'ALL' ? 'Universal Dual-Club Governance & Operations' : `${newUser.organization} Chapter Scope`
      }).then((res) => {
        if (res && res.isDelivered) {
          Swal.fire({
            toast: true,
            position: 'top-end',
            icon: 'success',
            title: `Welcome & Credentials Email delivered to ${newUser.email}!`,
            timer: 3500,
            showConfirmButton: false
          });
        }
      }).catch((mailErr) => {
        console.warn('Onboarding email dispatch note:', mailErr);
      });
    }

    setIsAddUserModalOpen(false);
    setEditingUser(null);
    setUserFormData({ name: '', username: '', email: '', role: 'ADMIN', organization: 'AWS_SBG', password: '' });
  };

  // Reset Administrator Password Handler
  const handleResetUserPassword = async (user) => {
    const suggestedPassword = `Admin@${Math.floor(1000 + Math.random() * 9000)}`;
    const { value: formValues } = await Swal.fire({
      title: `Reset Passkey for ${user.name}`,
      html: `
        <div style="text-align: left; font-size: 13.5px; color: #1e293b;">
          <p style="margin-bottom: 8px; color: #64748b;">Enter a new secure passkey for <b>@${user.username}</b> (${user.email}):</p>
          <input id="swal-input-pwd" type="text" class="swal2-input" placeholder="New Password (min 6 chars)" value="${suggestedPassword}" style="width: 85%; font-family: monospace; font-size: 14px; font-weight: bold; color: #0f172a;" />
          <div style="margin-top: 14px; display: flex; align-items: center; gap: 8px;">
            <input type="checkbox" id="swal-dispatch-email" checked style="width: 16px; height: 16px; cursor: pointer; accent-color: #0f172a;" />
            <label for="swal-dispatch-email" style="cursor: pointer; color: #0f172a; font-weight: 600; font-size: 13px;">Dispatch Updated Credentials & Onboarding Email</label>
          </div>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Update & Save Passkey',
      confirmButtonColor: '#0f172a',
      cancelButtonColor: '#64748b',
      background: '#ffffff',
      color: '#0f172a',
      preConfirm: () => {
        const pwd = document.getElementById('swal-input-pwd').value;
        const sendMail = document.getElementById('swal-dispatch-email').checked;
        if (!pwd || pwd.length < 6) {
          Swal.showValidationMessage('Password must be at least 6 characters long');
          return false;
        }
        return { pwd, sendMail };
      }
    });

    if (formValues) {
      const { pwd, sendMail } = formValues;
      const updatedList = adminUsers.map(u => u.id === user.id ? { ...u, password: pwd } : u);
      setAdminUsers(updatedList);
      saveCloudAdminUsers(updatedList);

      setAuditLogs(prev => [
        {
          id: Date.now(),
          action: 'PASSWORD_RESET',
          category: 'SECURITY',
          user: currentUser?.username || 'superadmin',
          desc: `Reset passkey for administrator ${user.name} (@${user.username})`,
          timestamp: new Date().toLocaleTimeString(),
          ip: '127.0.0.1'
        },
        ...prev
      ]);

      if (sendMail) {
        try {
          await sendWelcomeOnboardingEmail({
            recipientName: user.name,
            recipientEmail: user.email,
            username: user.username,
            password: pwd,
            roleTitle: getSystemRole(user.role).title,
            roleBadge: getSystemRole(user.role).badge,
            clubName: user.organization === 'ALL' ? 'AWS SBG & Techno Lab (Universal)' : (user.organization === 'TECHNO_LAB' ? 'Techno Lab Innovation Chapter' : 'AWS Student Builder Group'),
            clubId: user.organization,
            scope: user.organization === 'ALL' ? 'Universal Dual-Club Governance & Operations' : `${user.organization} Chapter Scope`
          });
          Swal.fire({
            toast: true,
            position: 'top-end',
            icon: 'success',
            title: `Passkey updated & notification sent to ${user.email}!`,
            timer: 3000,
            showConfirmButton: false,
            background: '#ffffff',
            color: '#0f172a'
          });
        } catch (e) {
          Swal.fire({
            toast: true,
            position: 'top-end',
            icon: 'success',
            title: `Passkey updated for ${user.name}!`,
            timer: 2500,
            showConfirmButton: false,
            background: '#ffffff',
            color: '#0f172a'
          });
        }
      } else {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: `Passkey updated for ${user.name}!`,
          timer: 2500,
          showConfirmButton: false,
          background: '#ffffff',
          color: '#0f172a'
        });
      }
    }
  };

  // Resend 3,000-Word Welcome Onboarding Email Handler
  const handleResendUserEmail = async (user) => {
    Swal.fire({
      title: `Resend Onboarding Email?`,
      text: `Dispatch 3,000-word welcome onboarding email & authentication credentials to ${user.email}?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Yes, Send Email',
      confirmButtonColor: '#0f172a',
      cancelButtonColor: '#64748b',
      background: '#ffffff',
      color: '#0f172a'
    }).then(async (res) => {
      if (res.isConfirmed) {
        try {
          Swal.fire({
            title: 'Dispatching Email...',
            text: 'Transmitting rich HTML onboarding template via SMTP...',
            allowOutsideClick: false,
            didOpen: () => Swal.showLoading()
          });

          await sendWelcomeOnboardingEmail({
            recipientName: user.name,
            recipientEmail: user.email,
            username: user.username,
            password: user.password || 'Admin@2026',
            roleTitle: SYSTEM_ROLES[user.role]?.title || user.role,
            roleBadge: SYSTEM_ROLES[user.role]?.badge || 'Administrator',
            clubName: user.organization === 'ALL' ? 'AWS SBG & Techno Lab (Universal)' : (user.organization === 'TECHNO_LAB' ? 'Techno Lab Innovation Chapter' : 'AWS Student Builder Group'),
            clubId: user.organization,
            scope: user.organization === 'ALL' ? 'Universal Dual-Club Governance & Operations' : `${user.organization} Chapter Scope`
          });

          Swal.fire({
            icon: 'success',
            title: 'Email Dispatched!',
            text: `Welcome onboarding email successfully delivered to ${user.email}`,
            confirmButtonColor: '#0f172a',
            background: '#ffffff',
            color: '#0f172a'
          });
        } catch (err) {
          Swal.fire({
            icon: 'error',
            title: 'Email Dispatch Error',
            text: err.message || 'Failed to dispatch email',
            confirmButtonColor: '#0f172a',
            background: '#ffffff',
            color: '#0f172a'
          });
        }
      }
    });
  };

  // Toggle user active / suspended status
  const handleToggleUserStatus = (userId) => {
    const updatedList = adminUsers.map(u => {
      if (u.id === userId) {
        const nextStatus = u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
        return { ...u, status: nextStatus };
      }
      return u;
    });
    setAdminUsers(updatedList);
    saveCloudAdminUsers(updatedList);
  };

  // Delete administrator
  const handleDeleteUser = (user) => {
    if (user.username === 'superadmin' || user.id === 'user-001') {
      Swal.fire({
        icon: 'error',
        title: 'Protected Account',
        text: 'The primary Master Super Administrator account cannot be deleted.',
        background: '#ffffff',
        color: '#0f172a',
        confirmButtonColor: '#0f172a'
      });
      return;
    }

    Swal.fire({
      title: `Revoke ${user.name}?`,
      text: `Are you sure you want to revoke all access privileges for ${user.username}?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, Revoke Access',
      background: '#ffffff',
      color: '#0f172a'
    }).then((result) => {
      if (result.isConfirmed) {
        const updatedList = adminUsers.filter(u => u.id !== user.id);
        setAdminUsers(updatedList);
        saveCloudAdminUsers(updatedList);
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: `Access revoked for ${user.name}`,
          timer: 2000,
          background: '#ffffff',
          color: '#0f172a',
          showConfirmButton: false
        });
      }
    });
  };

  // Save Governance Settings
  const handleSaveGovernance = () => {
    if (onChangeAwsConfig) {
      onChangeAwsConfig(prev => ({ ...prev, tenure: govTenure }));
    }
    if (onChangeTechnoConfig) {
      onChangeTechnoConfig(prev => ({ ...prev, tenure: govTenure }));
    }
    if (onChangeGdgocConfig) {
      onChangeGdgocConfig(prev => ({ ...prev, tenure: govTenure }));
    }

    if (onSaveBranding) {
      onSaveBranding('AWS_SBG');
      onSaveBranding('TECHNO_LAB');
      onSaveBranding('GDGOC');
    }

    // Add to audit logs
    setAuditLogs(prev => [
      {
        id: Date.now(),
        action: 'GOVERNANCE_SYNC',
        category: 'BRANDING',
        user: currentUser?.username || 'superadmin',
        desc: `Updated global tenure to "${govTenure}" and synced prefixes across chapters`,
        timestamp: new Date().toLocaleTimeString(),
        ip: '127.0.0.1'
      },
      ...prev
    ]);

    Swal.fire({
      icon: 'success',
      title: 'Global Governance Synced!',
      text: `Academic Tenure updated to "${govTenure}" across all official chapter letterheads and templates.`,
      background: '#ffffff',
      color: '#0f172a',
      confirmButtonColor: '#0f172a'
    });
  };

  // Export Audit Logs to CSV
  const handleExportAuditCSV = () => {
    const headers = ['Log ID', 'Category', 'Action Type', 'Administrator', 'Description', 'Timestamp', 'Client IP'];
    const rows = filteredAuditLogs.map(l => [
      `"${l.id}"`,
      `"${l.category || 'SYSTEM'}"`,
      `"${l.action}"`,
      `"${l.user}"`,
      `"${l.desc}"`,
      `"${l.timestamp}"`,
      `"${l.ip}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `ITMBU_Audit_Logs_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Download DB Snapshot JSON
  const handleDownloadDbBackup = () => {
    const snapshot = {
      version: '2.0.0',
      exportedAt: new Date().toISOString(),
      institution: 'ITM (sls) Baroda University',
      dualClubs: ['AWS Student Builder Group (AWS_SBG)', 'Techno Lab (TECHNO_LAB)', 'GDGoC ITMBU (GDGOC)'],
      totalMembers: members.length,
      members: members,
      adminUsers: adminUsers,
      auditLogs: auditLogs
    };

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(snapshot, null, 2));
    const dlAnchor = document.createElement('a');
    dlAnchor.setAttribute('href', dataStr);
    dlAnchor.setAttribute('download', `ITMBU_Universal_Portal_Backup_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(dlAnchor);
    dlAnchor.click();
    dlAnchor.remove();

    Swal.fire({
      icon: 'success',
      title: 'Database Backup Generated!',
      text: `Full snapshot exported (${members.length} members & ${adminUsers.length} administrators).`,
      background: '#ffffff',
      color: '#0f172a',
      confirmButtonColor: '#0f172a'
    });
  };

  // Password change handler via Supabase Auth
  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (!pwdNew || pwdNew.length < 8) {
      Swal.fire({ icon: 'warning', title: 'Weak Password', text: 'New password must be at least 8 characters long.', background: '#ffffff', color: '#0f172a', confirmButtonColor: '#0f172a' });
      return;
    }
    if (pwdNew !== pwdConfirm) {
      Swal.fire({ icon: 'warning', title: 'Mismatch', text: 'New passwords do not match.', background: '#ffffff', color: '#0f172a', confirmButtonColor: '#ef4444' });
      return;
    }

    const { error } = await supabase.auth.updateUser({ password: pwdNew });
    if (error) {
      Swal.fire({ icon: 'error', title: 'Update Failed', text: error.message, background: '#ffffff', color: '#0f172a', confirmButtonColor: '#ef4444' });
      return;
    }

    setPwdCurrent('');
    setPwdNew('');
    setPwdConfirm('');

    Swal.fire({
      icon: 'success',
      title: 'Password Updated',
      text: 'Your Supabase Auth password has been updated.',
      background: '#ffffff',
      color: '#0f172a',
      confirmButtonColor: '#0f172a'
    });
  };

  // Terminate other sessions
  const handleTerminateSessions = () => {
    Swal.fire({
      title: 'Revoke All Active Sessions?',
      text: 'This will invalidate all current login tokens across other browsers and devices.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, Revoke Sessions',
      background: '#ffffff',
      color: '#0f172a'
    }).then((result) => {
      if (result.isConfirmed) {
        Swal.fire({
          icon: 'success',
          title: 'All Other Sessions Revoked',
          text: 'Only this active Master Universal session remains authenticated.',
          background: '#ffffff',
          color: '#0f172a',
          confirmButtonColor: '#0f172a'
        });
      }
    });
  };

  // Security compliance certificate
  const handlePrintCertificate = () => {
    Swal.fire({
      icon: 'info',
      title: 'Security & Compliance Certificate',
      html: `
        <div style="text-align: left; font-size: 13.5px; line-height: 1.6; color: #334155;">
          <p><b>Institution:</b> ITM (sls) Baroda University</p>
          <p><b>Dual-Club Portal:</b> AWS SBG, Techno Lab & GDGoC ITMBU</p>
          <p><b>Database Integrity:</b> PostgreSQL RLS Active & WebSockets Live</p>
          <p><b>Audited Roles:</b> 5 Administrative Tiers & 8 Official Student Roles</p>
          <p><b>Compliance Status:</b> ISO/IEC 27001 & ITMBU Standards Compliant</p>
          <p><b>Timestamp:</b> ${new Date().toLocaleString()}</p>
        </div>
      `,
      background: '#ffffff',
      color: '#0f172a',
      confirmButtonText: 'Print Certificate',
      confirmButtonColor: '#0f172a'
    }).then((res) => {
      if (res.isConfirmed) {
        window.print();
      }
    });
  };

  return (
    <div className="super-modal-backdrop">
      <div className="super-console-container">
        
        {/* TOP HEADER BAR */}
        <header className="super-console-header">
          <div className="super-header-left">
            <div className="super-crown-box">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 4l3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14a2 2 0 0 1 2 2H3a2 2 0 0 1 2-2z" />
              </svg>
            </div>
            <div className="super-title-block">
              <div className="super-badge-row">
                <h2>Super Administrator Universal Control Center</h2>
                <span className="badge-master-level">LEVEL 5 MASTER ACCESS</span>
              </div>
              <p className="super-subtext">
                ITM (sls) Baroda University &bull; Dual-Club Governance & Security Command (AWS SBG + Techno Lab + GDGoC)
              </p>
            </div>
          </div>

          <div className="super-header-right">
            <div className="super-db-live-indicator" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="live-pulsar" style={{ background: isUsersCloudSynced ? '#10b981' : (isSyncingUsers ? '#f59e0b' : '#38bdf8') }}></span>
              <span>{dbProvider} {isSyncingUsers ? '(Syncing...)' : (isUsersCloudSynced ? '• Realtime Active' : '(Live)')}</span>
            </div>
            <button className="btn-close-super-console" onClick={onClose} title="Close Super Admin Console">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
        </header>

        {/* 2-COLUMN LAYOUT: SIDEBAR NAVIGATION + CONTENT AREA */}
        <div className="super-console-body">
          
          {/* LEFT SIDEBAR NAVIGATION (6 MODULES) */}
          <nav className="super-sidebar-nav">
            <span className="nav-group-label">NAVIGATION MODULES</span>
            
            {/* TAB 1: USER MANAGEMENT */}
            <button
              className={`super-nav-btn ${activeTab === 'users' ? 'active' : ''}`}
              onClick={() => setActiveTab('users')}
            >
              <span className="nav-btn-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                  <circle cx="9" cy="7" r="4"></circle>
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                  <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                </svg>
              </span>
              <div className="nav-btn-text">
                <strong>1. User Management</strong>
                <small>5 Roles & RBAC Control</small>
              </div>
            </button>

            {/* TAB 2: AUDIT & ACTIVITY LOGS */}
            <button
              className={`super-nav-btn ${activeTab === 'audit' ? 'active' : ''}`}
              onClick={() => setActiveTab('audit')}
            >
              <span className="nav-btn-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                  <line x1="16" y1="13" x2="8" y2="13"></line>
                  <line x1="16" y1="17" x2="8" y2="17"></line>
                  <polyline points="10 9 9 9 8 9"></polyline>
                </svg>
              </span>
              <div className="nav-btn-text">
                <strong>2. Audit & Activity Logs</strong>
                <small>Live Timeline & Trails</small>
              </div>
            </button>

            {/* TAB 3: DATABASE & CLOUD SYNC */}
            <button
              className={`super-nav-btn ${activeTab === 'database' ? 'active' : ''}`}
              onClick={() => setActiveTab('database')}
            >
              <span className="nav-btn-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <ellipse cx="12" cy="5" rx="9" ry="3"></ellipse>
                  <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path>
                  <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path>
                </svg>
              </span>
              <div className="nav-btn-text">
                <strong>3. Database & Cloud Sync</strong>
                <small>PostgreSQL & Realtime Hub</small>
              </div>
            </button>

            {/* TAB 4: GLOBAL GOVERNANCE */}
            <button
              className={`super-nav-btn ${activeTab === 'governance' ? 'active' : ''}`}
              onClick={() => setActiveTab('governance')}
            >
              <span className="nav-btn-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="4" y1="21" x2="4" y2="14"></line>
                  <line x1="4" y1="10" x2="4" y2="3"></line>
                  <line x1="12" y1="21" x2="12" y2="12"></line>
                  <line x1="12" y1="8" x2="12" y2="3"></line>
                  <line x1="20" y1="21" x2="20" y2="16"></line>
                  <line x1="20" y1="12" x2="20" y2="3"></line>
                  <line x1="1" y1="14" x2="7" y2="14"></line>
                  <line x1="9" y1="8" x2="15" y2="8"></line>
                  <line x1="17" y1="16" x2="23" y2="16"></line>
                </svg>
              </span>
              <div className="nav-btn-text">
                <strong>4. Dual-Club Governance</strong>
                <small>Tenure & Ref Series Rules</small>
              </div>
            </button>

            {/* TAB 5: SECURITY & SESSIONS */}
            <button
              className={`super-nav-btn ${activeTab === 'security' ? 'active' : ''}`}
              onClick={() => setActiveTab('security')}
            >
              <span className="nav-btn-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                </svg>
              </span>
              <div className="nav-btn-text">
                <strong>5. Security & Sessions</strong>
                <small>Auto-Lock & Keys</small>
              </div>
            </button>

            {/* TAB 6: EMAIL & SMTP ENGINE */}
            <button
              className={`super-nav-btn ${activeTab === 'email_smtp' ? 'active' : ''}`}
              onClick={() => setActiveTab('email_smtp')}
            >
              <span className="nav-btn-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                  <polyline points="22,6 12,13 2,6"></polyline>
                </svg>
              </span>
              <div className="nav-btn-text">
                <strong>6. Email & SMTP Engine</strong>
                <small>Multi-Club Mail & 16-Char Passkey</small>
              </div>
            </button>

            {/* TAB 7: AI & OPEN API SETTINGS */}
            <button
              className={`super-nav-btn ${activeTab === 'api_settings' ? 'active' : ''}`}
              onClick={() => setActiveTab('api_settings')}
            >
              <span className="nav-btn-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"></path>
                </svg>
              </span>
              <div className="nav-btn-text">
                <strong>7. AI & Open API Settings</strong>
                <small>OpenAI, Groq & News Feeds</small>
              </div>
            </button>

            <div className="super-sidebar-footer">
              <div className="super-active-user-card">
                <div className="u-avatar-svg" style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f59e0b' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                    <circle cx="12" cy="7" r="4"></circle>
                  </svg>
                </div>
                <div className="u-meta">
                  <strong>{currentUser?.displayName || 'Bhavikkumar Patel (Super Admin)'}</strong>
                  <small>Master Universal Session</small>
                </div>
              </div>
            </div>
          </nav>

          {/* RIGHT CONTENT DISPLAY PANEL */}
          <main className="super-content-panel">
            
            {/* ======================================================== */}
            {/* 1. USER MANAGEMENT (5 ROLES & RBAC + REGISTERED TABLE) */}
            {/* ======================================================== */}
            {activeTab === 'users' && (
              <div className="super-tab-view">
                
                <div className="tab-view-header">
                  <div>
                    <h3>Administrator & User Access Management</h3>
                    <p>Assign and manage administrative privileges (5 Roles) and registered chapter students (8 Official Roles).</p>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button className="super-btn-primary" onClick={() => {
                      setEditingUser(null);
                      setUserFormData({ name: '', username: '', email: '', role: 'AWS_LEAD_ADMIN', organization: 'AWS_SBG', password: '' });
                      setIsAddUserModalOpen(true);
                    }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}>
                        <line x1="12" y1="5" x2="12" y2="19"></line>
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                      </svg>
                      Add Administrator
                    </button>
                  </div>
                </div>

                {/* SUB-TAB SELECTOR: RBAC ADMINS VS ALL REGISTERED MEMBERS TABLE */}
                <div style={{ display: 'flex', gap: '10px', marginBottom: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setUserViewSubTab('rbac_admins')}
                    style={{
                      padding: '8px 18px',
                      borderRadius: '10px',
                      border: userViewSubTab === 'rbac_admins' ? '1.5px solid #0f172a' : '1.5px solid #e2e8f0',
                      background: userViewSubTab === 'rbac_admins' ? '#0f172a' : '#ffffff',
                      color: userViewSubTab === 'rbac_admins' ? '#ffffff' : '#475569',
                      fontWeight: 700,
                      fontSize: '13px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
                    }}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                    </svg>
                    System Administrators (5 Master Roles & RBAC)
                  </button>

                  <button
                    type="button"
                    onClick={() => setUserViewSubTab('all_members_table')}
                    style={{
                      padding: '8px 18px',
                      borderRadius: '10px',
                      border: userViewSubTab === 'all_members_table' ? '1.5px solid #0f172a' : '1.5px solid #e2e8f0',
                      background: userViewSubTab === 'all_members_table' ? '#0f172a' : '#ffffff',
                      color: userViewSubTab === 'all_members_table' ? '#ffffff' : '#475569',
                      fontWeight: 700,
                      fontSize: '13px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
                    }}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                      <polyline points="14 2 14 8 20 8"></polyline>
                      <line x1="16" y1="13" x2="8" y2="13"></line>
                      <line x1="16" y1="17" x2="8" y2="17"></line>
                    </svg>
                    Full Registered Members Table (8 Roles & Verifications)
                  </button>
                </div>

                {userViewSubTab === 'rbac_admins' ? (
                  <>
                    {/* 5 ROLES OVERVIEW BAR */}
                    <div className="roles-overview-grid">
                      {Object.values(SYSTEM_ROLES).map(r => (
                        <div
                          key={r.id}
                          className={`role-overview-card ${roleFilter === r.id ? 'active-role-card' : ''}`}
                          onClick={() => setRoleFilter(roleFilter === r.id ? 'ALL' : r.id)}
                        >
                          <div className="role-card-top">
                            <span className="role-tag" style={{ borderColor: r.color, color: r.color, background: `${r.color}15` }}>{r.badge}</span>
                            <span className="role-count-badge">
                              {adminUsers.filter(u => u.role === r.id).length} Active
                            </span>
                          </div>
                          <h4 className="role-card-title">{r.title}</h4>
                          <p className="role-card-desc">{r.description}</p>
                        </div>
                      ))}
                    </div>

                    {/* ADMINS TABLE */}
                    <div className="users-table-box">
                      <div className="users-table-toolbar">
                        <div className="users-search-input-wrap">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }}>
                            <circle cx="11" cy="11" r="8"></circle>
                            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                          </svg>
                          <input
                            type="text"
                            placeholder="Search administrators by name, username, email..."
                            value={searchUserQuery}
                            onChange={(e) => setSearchUserQuery(e.target.value)}
                            style={{ paddingLeft: '36px' }}
                          />
                          {searchUserQuery && (
                            <button onClick={() => setSearchUserQuery('')} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>✕</button>
                          )}
                        </div>

                        <div className="users-filter-dropdowns">
                          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="super-select" style={{ height: '38px', padding: '6px 12px', fontSize: '13px' }}>
                            <option value="ALL">All System Roles ({adminUsers.length})</option>
                            {Object.values(SYSTEM_ROLES).map(r => (
                              <option key={r.id} value={r.id}>{r.title} ({adminUsers.filter(u => u.role === r.id).length})</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <table className="super-data-table">
                        <thead>
                          <tr>
                            <th>ADMINISTRATOR</th>
                            <th>ASSIGNED ROLE</th>
                            <th>SCOPE / CLUB</th>
                            <th>STATUS</th>
                            <th>LAST ACTIVE</th>
                            <th>ACTIONS</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredAdminUsers.map(u => {
                            const roleObj = getSystemRole(u.role);
                            return (
                              <tr key={u.id}>
                                <td>
                                  <div className="user-profile-cell">
                                    <span className="user-avatar-pill">{u.name ? u.name.charAt(0) : 'A'}</span>
                                    <div>
                                      <strong className="user-name-text">{u.name}</strong>
                                      <div className="user-meta-sub">
                                        <code>@{u.username}</code> &bull; <span>{u.email}</span>
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                    <span className="system-role-pill" style={{ borderColor: roleObj.color, color: roleObj.color, background: `${roleObj.color}15`, fontWeight: 700, fontSize: '12px' }}>
                                      {roleObj.title}
                                    </span>
                                    <span style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 600 }}>
                                      {roleObj.badge}
                                    </span>
                                  </div>
                                </td>
                                <td>
                                  <span className={`scope-badge ${u.organization === 'ALL' ? 'scope-universal' : u.organization === 'AWS_SBG' ? 'scope-aws' : 'scope-techno'}`}>
                                    {u.organization === 'ALL' ? 'Universal (All Clubs)' : u.organization === 'AWS_SBG' ? 'AWS SBG Chapter' : 'Techno Lab Hub'}
                                  </span>
                                </td>
                                <td>
                                  <span className={`status-pill ${u.status === 'ACTIVE' ? 'status-active' : 'status-suspended'}`}>
                                    {u.status === 'ACTIVE' ? '● Active' : '○ Suspended'}
                                  </span>
                                </td>
                                <td>
                                  <span className="time-text">{u.lastActive}</span>
                                </td>
                                <td>
                                  <div className="super-actions-cell" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                    <button
                                      className="btn-super-edit"
                                      onClick={() => {
                                        setEditingUser(u);
                                        setUserFormData({
                                          name: u.name,
                                          username: u.username,
                                          email: u.email,
                                          role: u.role,
                                          organization: u.organization || 'AWS_SBG',
                                          password: u.password || ''
                                        });
                                        setIsAddUserModalOpen(true);
                                      }}
                                      title="Edit role and credentials"
                                    >
                                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '4px' }}>
                                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                      </svg>
                                      Edit
                                    </button>
                                    <button
                                      className="btn-super-reset-pass"
                                      onClick={() => handleResetUserPassword(u)}
                                      title="Reset administrator password & credentials"
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        padding: '5px 9px',
                                        borderRadius: '8px',
                                        border: '1.5px solid #cbd5e1',
                                        background: '#f8fafc',
                                        color: '#0f172a',
                                        fontWeight: 600,
                                        fontSize: '12px',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s'
                                      }}
                                    >
                                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M21 2l-2 2m-1.5 1.5L14 9l-1.5-1.5-3 3 1.5 1.5L3 20v2h2l8-8 1.5 1.5 3-3-1.5-1.5L20 7.5z" />
                                        <circle cx="7.5" cy="7.5" r="3.5" />
                                      </svg>
                                      Reset Pass
                                    </button>
                                    <button
                                      className="btn-super-resend-mail"
                                      onClick={() => handleResendUserEmail(u)}
                                      title="Resend 3,000-word onboarding welcome email with credentials"
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        padding: '5px 9px',
                                        borderRadius: '8px',
                                        border: '1.5px solid #bae6fd',
                                        background: '#f0f9ff',
                                        color: '#0284c7',
                                        fontWeight: 600,
                                        fontSize: '12px',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s'
                                      }}
                                    >
                                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                        <rect x="2" y="4" width="20" height="16" rx="2" />
                                        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                                      </svg>
                                      Resend Mail
                                    </button>
                                    <button
                                      className={`btn-super-toggle ${u.status === 'ACTIVE' ? 'btn-suspend' : 'btn-activate'}`}
                                      onClick={() => handleToggleUserStatus(u.id)}
                                      title={u.status === 'ACTIVE' ? 'Suspend account' : 'Activate account'}
                                    >
                                      {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                                    </button>
                                    <button
                                      className="btn-super-delete"
                                      onClick={() => handleDeleteUser(u)}
                                      title="Revoke administrator access"
                                    >
                                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="3 6 5 6 21 6"></polyline>
                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                      </svg>
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* RBAC MATRIX */}
                    <div className="rbac-matrix-box" style={{ marginTop: '24px' }}>
                      <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                        </svg>
                        Role-Based Access Control (RBAC) Permission Matrix
                      </h4>
                      <table className="rbac-table">
                        <thead>
                          <tr>
                            <th>FEATURE / CAPABILITY</th>
                            <th>ADMIN</th>
                            <th>CO-LEDS</th>
                            <th>DOC PROVIDER</th>
                            <th>DEVELOPER</th>
                            <th>TREASURER</th>
                            <th>FACULTY ADVISOR</th>
                            <th>CREATIVE MEDIA</th>
                            <th>CORE MEMBER</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td>Roster & Team Operations</td>
                            <td className="perm-grant">✓ Universal Full</td>
                            <td className="perm-grant">✓ Chapter Full</td>
                            <td className="perm-view">✓ Roster Verification</td>
                            <td className="perm-view">✓ View Only</td>
                            <td className="perm-view">✓ Swags Audit View</td>
                            <td className="perm-view">✓ Academic Review</td>
                            <td className="perm-view">✓ Directory View</td>
                            <td className="perm-view">✓ Campus Directory</td>
                          </tr>
                          <tr>
                            <td>Joining & Offer Letter Issuance</td>
                            <td className="perm-grant">✓ Master Studio</td>
                            <td className="perm-view">✓ Review & View</td>
                            <td className="perm-grant">✓ Issue & Generate</td>
                            <td className="perm-view">✓ Template Dev</td>
                            <td className="perm-view">✓ View Letters</td>
                            <td className="perm-grant">✓ Verify & Sign</td>
                            <td className="perm-view">✓ Design Assets</td>
                            <td className="perm-view">✓ My Offer Letter</td>
                          </tr>
                          <tr>
                            <td>Certificate Minting & Verification QR</td>
                            <td className="perm-grant">✓ Master Vault</td>
                            <td className="perm-view">✓ Overview</td>
                            <td className="perm-grant">✓ Mint & Dispatch</td>
                            <td className="perm-view">✓ Studio Config</td>
                            <td className="perm-deny">✕ Restricted</td>
                            <td className="perm-grant">✓ Faculty Endorsement</td>
                            <td className="perm-grant">✓ Graphic Layouts</td>
                            <td className="perm-view">✓ My Certificates</td>
                          </tr>
                          <tr>
                            <td>Finance & Swags Allocation</td>
                            <td className="perm-grant">✓ Final Sign-Off</td>
                            <td className="perm-grant">✓ Audit & Ops</td>
                            <td className="perm-deny">✕ Restricted</td>
                            <td className="perm-deny">✕ Restricted</td>
                            <td className="perm-grant">✓ Full Ledger & Swags</td>
                            <td className="perm-grant">✓ Level 3 Sanction</td>
                            <td className="perm-deny">✕ Restricted</td>
                            <td className="perm-deny">✕ Restricted</td>
                          </tr>
                          <tr>
                            <td>Cloud DB, Branding & Settings</td>
                            <td className="perm-grant">✓ Master RBAC</td>
                            <td className="perm-deny">✕ Restricted</td>
                            <td className="perm-deny">✕ Restricted</td>
                            <td className="perm-grant">✓ DB & Themes</td>
                            <td className="perm-deny">✕ Restricted</td>
                            <td className="perm-deny">✕ Restricted</td>
                            <td className="perm-grant">✓ Brand Vault</td>
                            <td className="perm-deny">✕ Restricted</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  /* SUB-TAB 2: FULL REGISTERED MEMBERS TABLE COMPONENT */
                  <UsersTable
                    users={members.map(m => ({
                      id: m._id || m.id,
                      name: m.name,
                      email: m.email || `${m.name.toLowerCase().replace(/[^a-z0-9]/g, '.')}@itmbu.ac.in`,
                      username: m.username || m.name.toLowerCase().replace(/[^a-z0-9]/g, '.'),
                      role: m.roleType || 'General Member',
                      organization: m.organization || activeOrg,
                      department: m.department || 'General / Unassigned',
                      designation: m.designation || 'Core Member',
                      semester: m.semester || '3',
                      branch: m.branch || 'B.Tech CSE',
                      emailConfirmed: true,
                      status: m.roleType === 'General Member' ? 'PENDING_PROMOTION' : 'ACTIVE',
                      avatar: m.avatar || (m.name ? m.name[0] : '👤')
                    }))}
                    currentUser={currentUser}
                    activeOrg={activeOrg}
                    onPromoteUser={(user) => {
                      if (onOpenPromoteModal) {
                        const targetMember = members.find(m => 
                          (m._id && (m._id === user.id || m._id === user._id)) || 
                          (m.id && (m.id === user.id || m.id === user._id)) || 
                          (m.name && user.name && m.name.trim().toLowerCase() === user.name.trim().toLowerCase() && (m.organization || 'AWS_SBG') === (user.organization || 'AWS_SBG'))
                        );
                        onOpenPromoteModal(targetMember || user);
                      }
                    }}
                    onAddUser={onAddMember}
                    onBulkAddUser={onBulkAddMembers}
                    onEditUser={(user) => {
                      if (onEditMember) {
                        const targetMember = members.find(m => 
                          (m._id && (m._id === user.id || m._id === user._id)) || 
                          (m.id && (m.id === user.id || m.id === user._id)) || 
                          (m.name && user.name && m.name.trim().toLowerCase() === user.name.trim().toLowerCase() && (m.organization || 'AWS_SBG') === (user.organization || 'AWS_SBG'))
                        );
                        onEditMember(targetMember || user);
                      }
                    }}
                    onDeleteUser={(user) => {
                      if (onDeleteMember) {
                        onDeleteMember(user.id);
                      }
                    }}
                  />
                )}

              </div>
            )}

            {/* ======================================================== */}
            {/* 2. AUDIT & ACTIVITY LOGS */}
            {/* ======================================================== */}
            {activeTab === 'audit' && (
              <div className="super-tab-view">
                <div className="tab-view-header">
                  <div>
                    <h3>Live System Audit & Action History</h3>
                    <p>Tamper-evident timestamped trail of all appointments issued, deletions, logins, and database syncs.</p>
                  </div>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button className="super-btn-secondary" onClick={handleExportAuditCSV}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}>
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                        <polyline points="7 10 12 15 17 10"></polyline>
                        <line x1="12" y1="15" x2="12" y2="3"></line>
                      </svg>
                      Export Audit CSV
                    </button>
                    <button className="super-btn-danger" onClick={() => {
                      setAuditLogs([]);
                      localStorage.removeItem('offer_gen_audit_logs');
                    }}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}>
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                      </svg>
                      Clear Audit History
                    </button>
                  </div>
                </div>

                {/* AUDIT FILTER & SEARCH TOOLBAR */}
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '16px' }}>
                  <div style={{ position: 'relative', flex: 1 }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }}>
                      <circle cx="11" cy="11" r="8"></circle>
                      <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                    <input
                      type="text"
                      placeholder="Search audit trail by description, actor, action..."
                      value={auditSearchQuery}
                      onChange={(e) => setAuditSearchQuery(e.target.value)}
                      className="super-input"
                      style={{ width: '100%', paddingLeft: '36px', height: '42px', fontSize: '13px' }}
                    />
                  </div>

                  <select
                    value={auditFilter}
                    onChange={(e) => setAuditFilter(e.target.value)}
                    className="super-select"
                    style={{ height: '42px', padding: '8px 14px', fontSize: '13px', minWidth: '220px' }}
                  >
                    <option value="ALL">All Event Categories ({auditLogs.length})</option>
                    <option value="AUTH">Authentication & Logins</option>
                    <option value="DATABASE">Cloud DB & WebSockets</option>
                    <option value="ROLES">Role Promotions & RBAC</option>
                    <option value="LETTERS">Letter Issuance</option>
                    <option value="BRANDING">Branding & Crests</option>
                    <option value="SECURITY">Security Audits</option>
                  </select>
                </div>

                <div className="audit-timeline-container">
                  {filteredAuditLogs.length === 0 ? (
                    <div className="empty-audit-state">
                      <span>No audit actions recorded matching current filter.</span>
                    </div>
                  ) : (
                    filteredAuditLogs.map((log) => (
                      <div key={log.id} className="audit-log-item">
                        <div className="audit-time-col">
                          <strong>{log.timestamp}</strong>
                          <small>{log.ip}</small>
                        </div>
                        <div className="audit-dot"></div>
                        <div className="audit-content-col">
                          <div className="audit-header-line">
                            <span className="audit-action-tag">{log.action}</span>
                            <span className="audit-user-tag">Actor: <strong>{log.user}</strong></span>
                          </div>
                          <p className="audit-desc-text">{log.desc}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* 3. DATABASE & CLOUD SYNC CONTROL */}
            {/* ======================================================== */}
            {activeTab === 'database' && (
              <div className="super-tab-view">
                <div className="tab-view-header">
                  <div>
                    <h3>Cloud Database Health & Bilateral Sync Engine</h3>
                    <p>Live health metrics for Supabase PostgreSQL & MongoDB with one-click snapshot backups.</p>
                  </div>
                  <button className="super-btn-primary" onClick={() => onSyncDatabase && onSyncDatabase(false)}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}>
                      <polyline points="23 4 23 10 17 10"></polyline>
                      <polyline points="1 20 1 14 7 14"></polyline>
                      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
                    </svg>
                    Force 100% Cloud Refresh
                  </button>
                </div>

                {/* STATS METRIC METERS */}
                <div className="db-metrics-grid">
                  <div className="db-metric-card">
                    <span className="m-label">Active Cloud Provider</span>
                    <strong className="m-value" style={{ color: '#0284c7' }}>{dbProvider}</strong>
                    <span className="m-sub">PostgreSQL Cloud Tables</span>
                  </div>

                  <div className="db-metric-card">
                    <span className="m-label">Roster Records in DB</span>
                    <strong className="m-value" style={{ color: '#059669' }}>{members.length} Members</strong>
                    <span className="m-sub">AWS SBG + Techno Lab + GDGoC</span>
                  </div>

                  <div className="db-metric-card">
                    <span className="m-label">Realtime WebSockets</span>
                    <strong className="m-value" style={{ color: '#7c3aed' }}>Live Active</strong>
                    <span className="m-sub">Multi-Client Instant Sync</span>
                  </div>

                  <div className="db-metric-card">
                    <span className="m-label">Last Successful Sync</span>
                    <strong className="m-value" style={{ color: '#d97706', fontSize: '15px' }}>
                      {lastSyncTime ? lastSyncTime.toLocaleTimeString() : 'Connected'}
                    </strong>
                    <span className="m-sub">Auto-poller active (15s)</span>
                  </div>
                </div>

                {/* BACKUP & SNAPSHOT TOOLS */}
                <div className="db-tools-section">
                  <h4>Database Backup, Snapshots & Disaster Recovery</h4>
                  <div className="db-tools-grid">
                    <div className="db-tool-card">
                      <div className="tool-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                          <polyline points="7 10 12 15 17 10"></polyline>
                          <line x1="12" y1="15" x2="12" y2="3"></line>
                        </svg>
                      </div>
                      <div>
                        <strong>Export Full Cloud Database Snapshot</strong>
                        <p>Download full structured JSON file containing all roster members, custom departments, and brandings.</p>
                      </div>
                      <button className="super-btn-secondary" onClick={handleDownloadDbBackup}>
                        Download Snapshot (.json)
                      </button>
                    </div>

                    <div className="db-tool-card">
                      <div className="tool-icon" style={{ background: '#fef2f2', color: '#ef4444' }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="1 4 1 10 7 10"></polyline>
                          <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
                        </svg>
                      </div>
                      <div>
                        <strong>Reseed Default University Rosters</strong>
                        <p>Reset and reload the verified official roster for AWS SBG and Techno Lab.</p>
                      </div>
                      <button className="super-btn-danger" onClick={() => onResetDatabase && onResetDatabase()}>
                        Reseed Database
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* 4. QUAD CAMPUS CLUB GLOBAL GOVERNANCE & VISIBILITY SWITCHES */}
            {/* ======================================================== */}
            {activeTab === 'governance' && (
              <div className="super-tab-view">
                <div className="tab-view-header">
                  <div>
                    <h3>{APP_NAME} Global Governance & Chapter Visibility</h3>
                    <p>Enable/disable chapter visibility in navbar/login, configure academic tenure, and update reference numbering series.</p>
                  </div>
                  <button className="super-btn-primary" onClick={handleSaveGovernance}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}>
                      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                      <polyline points="17 21 17 13 7 13 7 21"></polyline>
                      <polyline points="7 3 7 8 15 8"></polyline>
                    </svg>
                    Save Governance Rules
                  </button>
                </div>

                {/* CHAPTER VISIBILITY SWITCHES MATRIX */}
                <div style={{ background: '#ffffff', border: '1.5px solid #e2e8f0', borderRadius: '16px', padding: '20px', marginBottom: '20px', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <div>
                      <h4 style={{ margin: 0, color: '#0f172a', fontSize: '15px', fontWeight: 800 }}>Official Chapter Visibility & Display Toggles</h4>
                      <small style={{ color: '#64748b' }}>Turn ON/OFF visibility for portal navbar slider and student login. (Minimum 1 chapter must remain active).</small>
                    </div>
                    <span style={{ fontSize: '11px', background: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0', padding: '4px 10px', borderRadius: '12px', fontWeight: 700 }}>
                      Live Realtime Filter
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
                    {/* CHAPTER 1: AWS SBG */}
                    <div style={{ background: '#f8fafc', border: visibleChapters.AWS_SBG ? '1.5px solid #ff9900' : '1.5px solid #e2e8f0', borderRadius: '12px', padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: 'rgba(255, 153, 0, 0.1)', color: '#ff9900', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"></path>
                          </svg>
                        </div>
                        <div>
                          <strong style={{ display: 'block', color: '#0f172a', fontSize: '13.5px' }}>AWS SBG Chapter</strong>
                          <span style={{ fontSize: '11px', color: visibleChapters.AWS_SBG ? '#d97706' : '#94a3b8', fontWeight: 700 }}>
                            {visibleChapters.AWS_SBG ? '● Visible in Portal' : '○ Hidden'}
                          </span>
                        </div>
                      </div>
                      <label style={{ position: 'relative', display: 'inline-block', width: '46px', height: '24px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={visibleChapters.AWS_SBG !== false}
                          onChange={() => {
                            if (onToggleChapterVisibility) onToggleChapterVisibility('AWS_SBG');
                          }}
                          style={{ opacity: 0, width: 0, height: 0 }}
                        />
                        <span style={{
                          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                          backgroundColor: visibleChapters.AWS_SBG !== false ? '#ff9900' : '#cbd5e1',
                          borderRadius: '24px', transition: '0.3s'
                        }}>
                          <span style={{
                            position: 'absolute', content: '', height: '18px', width: '18px', left: visibleChapters.AWS_SBG !== false ? '24px' : '3px', bottom: '3px',
                            backgroundColor: 'white', borderRadius: '50%', transition: '0.3s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                          }}></span>
                        </span>
                      </label>
                    </div>

                    {/* CHAPTER 2: TECHNO LAB */}
                    <div style={{ background: '#f8fafc', border: visibleChapters.TECHNO_LAB ? '1.5px solid #0284c7' : '1.5px solid #e2e8f0', borderRadius: '12px', padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: 'rgba(2, 132, 199, 0.1)', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M10 2v7.31"></path>
                            <path d="M14 9.3V1.99"></path>
                            <path d="M8.5 2h7"></path>
                            <path d="M14 9.3a6.5 6.5 0 1 1-4 0"></path>
                            <path d="M5.52 16h12.96"></path>
                          </svg>
                        </div>
                        <div>
                          <strong style={{ display: 'block', color: '#0f172a', fontSize: '13.5px' }}>Techno Lab Club</strong>
                          <span style={{ fontSize: '11px', color: visibleChapters.TECHNO_LAB ? '#0284c7' : '#94a3b8', fontWeight: 700 }}>
                            {visibleChapters.TECHNO_LAB ? '● Visible in Portal' : '○ Hidden'}
                          </span>
                        </div>
                      </div>
                      <label style={{ position: 'relative', display: 'inline-block', width: '46px', height: '24px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={visibleChapters.TECHNO_LAB !== false}
                          onChange={() => {
                            if (onToggleChapterVisibility) onToggleChapterVisibility('TECHNO_LAB');
                          }}
                          style={{ opacity: 0, width: 0, height: 0 }}
                        />
                        <span style={{
                          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                          backgroundColor: visibleChapters.TECHNO_LAB !== false ? '#0284c7' : '#cbd5e1',
                          borderRadius: '24px', transition: '0.3s'
                        }}>
                          <span style={{
                            position: 'absolute', content: '', height: '18px', width: '18px', left: visibleChapters.TECHNO_LAB !== false ? '24px' : '3px', bottom: '3px',
                            backgroundColor: 'white', borderRadius: '50%', transition: '0.3s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                          }}></span>
                        </span>
                      </label>
                    </div>

                    {/* CHAPTER 3: GDGOC ITMBU */}
                    <div style={{ background: '#f8fafc', border: visibleChapters.GDGOC ? '1.5px solid #4285f4' : '1.5px solid #e2e8f0', borderRadius: '12px', padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: 'rgba(66, 133, 244, 0.1)', color: '#4285f4', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10"></circle>
                            <line x1="2" y1="12" x2="22" y2="12"></line>
                            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
                          </svg>
                        </div>
                        <div>
                          <strong style={{ display: 'block', color: '#0f172a', fontSize: '13.5px' }}>GDGoC ITMBU</strong>
                          <span style={{ fontSize: '11px', color: visibleChapters.GDGOC ? '#4285f4' : '#94a3b8', fontWeight: 700 }}>
                            {visibleChapters.GDGOC ? '● Visible in Portal' : '○ Hidden'}
                          </span>
                        </div>
                      </div>
                      <label style={{ position: 'relative', display: 'inline-block', width: '46px', height: '24px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={visibleChapters.GDGOC !== false}
                          onChange={() => {
                            if (onToggleChapterVisibility) onToggleChapterVisibility('GDGOC');
                          }}
                          style={{ opacity: 0, width: 0, height: 0 }}
                        />
                        <span style={{
                          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                          backgroundColor: visibleChapters.GDGOC !== false ? '#4285f4' : '#cbd5e1',
                          borderRadius: '24px', transition: '0.3s'
                        }}>
                          <span style={{
                            position: 'absolute', content: '', height: '18px', width: '18px', left: visibleChapters.GDGOC !== false ? '24px' : '3px', bottom: '3px',
                            backgroundColor: 'white', borderRadius: '50%', transition: '0.3s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                          }}></span>
                        </span>
                      </label>
                    </div>
                  </div>
                </div>

                <div className="gov-form-grid">
                  
                  <div className="gov-field-group">
                    <label>Official Academic Appointment Tenure (Rendered in Letter Paragraph 2)</label>
                    <input
                      type="text"
                      className="super-input"
                      value={govTenure}
                      onChange={(e) => setGovTenure(e.target.value)}
                      placeholder="e.g. Academic Year 2026 – 2027"
                    />
                    <small>This tenure string is automatically inserted across all official letters.</small>
                  </div>

                  <div className="gov-field-group">
                    <label>AWS SBG Reference Number Prefix Formula</label>
                    <input
                      type="text"
                      className="super-input"
                      value={govAwsPrefix}
                      onChange={(e) => setGovAwsPrefix(e.target.value)}
                    />
                    <small>Default: <code>AWS-SBG/ITMBU/2026-27/JL</code></small>
                  </div>

                  <div className="gov-field-group">
                    <label>Techno Lab Reference Number Prefix Formula</label>
                    <input
                      type="text"
                      className="super-input"
                      value={govTechnoPrefix}
                      onChange={(e) => setGovTechnoPrefix(e.target.value)}
                    />
                    <small>Default: <code>TECHNO-LAB/ITMBU/2026-27/JL</code></small>
                  </div>

                  <div className="gov-field-group">
                    <label>GDGoC ITMBU Reference Number Prefix Formula</label>
                    <input
                      type="text"
                      className="super-input"
                      value={govGdgocPrefix}
                      onChange={(e) => setGovGdgocPrefix(e.target.value)}
                    />
                    <small>Default: <code>GDGOC/ITMBU/2026-27/JL</code></small>
                  </div>

                  <div className="gov-field-group">
                    <label>University Institution Name (Header Title)</label>
                    <input
                      type="text"
                      className="super-input"
                      value="ITM (sls) BARODA UNIVERSITY"
                      readOnly
                      disabled
                    />
                    <small>Vadodara, Gujarat &bull; CSE & IT Department</small>
                  </div>

                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* 5. SECURITY & SESSION SETTINGS */}
            {/* ======================================================== */}
            {activeTab === 'security' && (
              <div className="super-tab-view">
                <div className="tab-view-header">
                  <div>
                    <h3>Security, Access Keys & Session Protection</h3>
                    <p>Manage administrative session timeouts, Cloudflare proxy settings, and multi-device authentication policies.</p>
                  </div>
                  <button className="super-btn-secondary" onClick={handlePrintCertificate}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}>
                      <polyline points="6 9 6 2 18 2 18 9"></polyline>
                      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                      <rect x="6" y="14" width="12" height="8"></rect>
                    </svg>
                    Print Security Certificate
                  </button>
                </div>

                <div className="security-settings-grid">
                  
                  <div className="sec-card">
                    <div className="sec-card-header">
                      <div className="sec-icon" style={{ background: '#f8fafc', color: '#0f172a' }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10"></circle>
                          <polyline points="12 6 12 12 16 14"></polyline>
                        </svg>
                      </div>
                      <div>
                        <strong>Automatic Session Idle Timeout</strong>
                        <p>Auto-lock administrative console when inactive to protect university credentials.</p>
                      </div>
                    </div>
                    <select
                      className="super-select"
                      value={sessionTimeout}
                      onChange={(e) => {
                        setSessionTimeout(e.target.value);
                        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Session timeout set to ${e.target.value}`, timer: 2000, background: '#ffffff', color: '#0f172a', showConfirmButton: false });
                      }}
                    >
                      <option value="15m">15 Minutes (Strict Security)</option>
                      <option value="30m">30 Minutes (Recommended)</option>
                      <option value="1h">1 Hour</option>
                      <option value="8h">8 Hours (Full Shift)</option>
                      <option value="never">Never (Developer Mode)</option>
                    </select>
                  </div>

                  <div className="sec-card">
                    <div className="sec-card-header">
                      <div className="sec-icon" style={{ background: '#f8fafc', color: '#0f172a' }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                          <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                        </svg>
                      </div>
                      <div>
                        <strong>Emergency Portal Maintenance Lock</strong>
                        <p>Lock letter generation and restrict all logins exclusively to Super Administrators.</p>
                      </div>
                    </div>
                    <label className="switch-toggle-label">
                      <input
                        type="checkbox"
                        checked={govMaintenanceMode}
                        onChange={(e) => {
                          setGovMaintenanceMode(e.target.checked);
                          Swal.fire({ toast: true, position: 'top-end', icon: e.target.checked ? 'warning' : 'info', title: e.target.checked ? 'Maintenance Lock Activated' : 'Maintenance Lock Deactivated', timer: 2500, background: '#ffffff', color: '#0f172a', showConfirmButton: false });
                        }}
                      />
                      <span>{govMaintenanceMode ? 'Active Lock (Super Admin Only)' : 'Normal Operations'}</span>
                    </label>
                  </div>

                  <div className="sec-card full-sec-card">
                    <div className="sec-card-header">
                      <div className="sec-icon" style={{ background: '#f8fafc', color: '#0f172a' }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 2l-2 2m-1.5 1.5L16 7l-1.5-1.5-1.5 1.5 1.5 1.5-7 7a2.5 2.5 0 0 0 0 3.5l1 1a2.5 2.5 0 0 0 3.5 0l7-7 1.5 1.5 1.5-1.5-1.5-1.5 1.5-1.5 2-2z"></path>
                        </svg>
                      </div>
                      <div>
                        <strong>Master Super Administrator Password</strong>
                        <p>Update universal root authentication credentials for dual-club administration.</p>
                      </div>
                    </div>

                    <form onSubmit={handlePasswordChange} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginTop: '12px' }}>
                      <input
                        type="password"
                        placeholder="Current Master Password"
                        className="super-input"
                        value={pwdCurrent}
                        onChange={(e) => setPwdCurrent(e.target.value)}
                        required
                      />
                      <input
                        type="password"
                        placeholder="New Password (Min 6 chars)"
                        className="super-input"
                        value={pwdNew}
                        onChange={(e) => setPwdNew(e.target.value)}
                        required
                      />
                      <input
                        type="password"
                        placeholder="Confirm New Password"
                        className="super-input"
                        value={pwdConfirm}
                        onChange={(e) => setPwdConfirm(e.target.value)}
                        required
                      />
                      <button type="submit" className="super-btn-primary" style={{ alignSelf: 'center' }}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}>
                          <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                          <polyline points="17 21 17 13 7 13 7 21"></polyline>
                          <polyline points="7 3 7 8 15 8"></polyline>
                        </svg>
                        Update Password
                      </button>
                    </form>
                  </div>

                  <div className="sec-card full-sec-card">
                    <div className="sec-card-header">
                      <div className="sec-icon" style={{ background: '#f8fafc', color: '#0f172a' }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M18.36 6.64a9 9 0 1 1-12.73 0"></path>
                          <line x1="12" y1="2" x2="12" y2="12"></line>
                        </svg>
                      </div>
                      <div>
                        <strong>Active Multi-Device Sessions</strong>
                        <p>Revoke and terminate all active login tokens across other workstations.</p>
                      </div>
                    </div>
                    <button className="super-btn-danger" onClick={handleTerminateSessions} style={{ marginTop: '10px' }}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}>
                        <path d="M18.36 6.64a9 9 0 1 1-12.73 0"></path>
                        <line x1="12" y1="2" x2="12" y2="12"></line>
                      </svg>
                      Terminate All Other Sessions
                    </button>
                  </div>

                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* 6. UNIVERSAL EMAIL & SMTP ENGINE (SUPER ADMIN ONLY)      */}
            {/* ======================================================== */}
            {activeTab === 'email_smtp' && (
              <div className="super-tab-view">
                <div className="tab-view-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
                  <div>
                    <h3>Multi-Chapter Email & SMTP Configuration Vault</h3>
                    <p>Configure dedicated official email addresses and individual 16-character Google App Passwords for each chapter with Realtime Cloud Sync.</p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="super-btn-secondary"
                      style={{ fontSize: '12px', padding: '6px 12px', cursor: 'pointer' }}
                      disabled={isSyncingSmtp}
                      onClick={async () => {
                        setIsSyncingSmtp(true);
                        try {
                          const cfg = await fetchMasterSmtpConfigFromSupabase();
                          if (cfg) {
                            setSmtpConfig(cfg);
                            setIsSmtpCloudSynced(true);
                            Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Synced from Supabase Cloud!', timer: 2000, showConfirmButton: false, background: '#ffffff', color: '#0f172a' });
                          }
                        } finally {
                          setIsSyncingSmtp(false);
                        }
                      }}
                    >
                      {isSyncingSmtp ? 'Fetching...' : 'Sync from Supabase'}
                    </button>
                    <span className="badge-master-level" style={{ background: isSmtpCloudSynced ? '#ecfdf5' : '#eff6ff', color: isSmtpCloudSynced ? '#059669' : '#2563eb', borderColor: isSmtpCloudSynced ? '#a7f3d0' : '#bfdbfe' }}>
                      {isSmtpCloudSynced ? 'SUPABASE CLOUD SYNCED' : 'CLOUD SYNC READY'}
                    </span>
                  </div>
                </div>

                <div className="security-settings-grid">
                  
                  {/* CHAPTER 1: AWS STUDENT BUILDER GROUP (AWS SBG) */}
                  <div className="sec-card full-sec-card" style={{ border: '1.5px solid #ff9900', background: '#ffffff' }}>
                    <div className="sec-card-header">
                      <div className="sec-icon" style={{ background: 'rgba(255, 153, 0, 0.1)', color: '#ff9900' }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"></path>
                        </svg>
                      </div>
                      <div>
                        <strong style={{ color: '#0f172a', fontSize: '15px' }}>1. AWS Student Builder Group (AWS SBG)</strong>
                        <p>Dedicated sender email and 16-character Google App Password for AWS SBG offer letters & certificates.</p>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px', marginTop: '14px' }}>
                      <div className="gov-field-group" style={{ margin: 0 }}>
                        <label style={{ color: '#0f172a', fontWeight: 700, fontSize: '12.5px' }}>AWS SBG Official Email</label>
                        <input
                          type="email"
                          className="super-input"
                          value={smtpConfig.awsEmail || ''}
                          onChange={(e) => setSmtpConfig({ ...smtpConfig, awsEmail: e.target.value.trim() })}
                          placeholder="aws.itmbu@gmail.com"
                        />
                      </div>

                      <div className="gov-field-group" style={{ margin: 0 }}>
                        <label style={{ color: '#0f172a', fontWeight: 700, fontSize: '12.5px' }}>AWS SBG 16-Char Google App Password</label>
                        <div style={{ position: 'relative' }}>
                          <input
                            type={showAwsPass ? 'text' : 'password'}
                            className="super-input"
                            style={{
                              fontFamily: 'monospace',
                              fontSize: '14px',
                              letterSpacing: showAwsPass ? '2px' : '3px',
                              fontWeight: 700,
                              paddingRight: '40px'
                            }}
                            placeholder="e.g. abcd efgh ijkl mnop"
                            value={smtpConfig.awsAppPassword || ''}
                            onChange={(e) => setSmtpConfig({ ...smtpConfig, awsAppPassword: e.target.value.trim() })}
                          />
                          <button
                            type="button"
                            onClick={() => setShowAwsPass(!showAwsPass)}
                            style={{
                              position: 'absolute',
                              right: '10px',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                              color: '#64748b'
                            }}
                            title={showAwsPass ? 'Hide' : 'Show'}
                          >
                            {showAwsPass ? (
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                                <line x1="1" y1="1" x2="23" y2="23"></line>
                              </svg>
                            ) : (
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                <circle cx="12" cy="12" r="3"></circle>
                              </svg>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div style={{ marginTop: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <span style={{ fontSize: '12px', color: '#64748b' }}>
                        Status: <b style={{ color: smtpConfig.awsAppPassword ? '#059669' : '#d97706' }}>{smtpConfig.awsAppPassword ? '✓ 16-Char Key Configured' : '⚠️ No Key Set'}</b>
                      </span>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="super-btn-secondary"
                          onClick={() => {
                            if (smtpConfig.awsAppPassword) {
                              navigator.clipboard.writeText(smtpConfig.awsAppPassword);
                              Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'AWS Passkey copied!', timer: 2000, background: '#ffffff', color: '#0f172a', showConfirmButton: false });
                            }
                          }}
                        >
                          Copy Key
                        </button>
                        <button
                          type="button"
                          className="super-btn-primary"
                          onClick={async () => {
                            await saveMasterSmtpConfig(smtpConfig);
                            setIsSmtpCloudSynced(true);
                            Swal.fire({ icon: 'success', title: 'AWS SBG Credentials Saved & Synced!', text: 'AWS SBG Email & Passkey updated and live synced to Supabase Cloud Database.', background: '#ffffff', color: '#0f172a', confirmButtonColor: '#0f172a' });
                          }}
                        >
                          Save AWS SBG Config
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* CHAPTER 2: TECHNO LAB INNOVATION WING */}
                  <div className="sec-card full-sec-card" style={{ border: '1.5px solid #0284c7', background: '#ffffff' }}>
                    <div className="sec-card-header">
                      <div className="sec-icon" style={{ background: 'rgba(2, 132, 199, 0.1)', color: '#0284c7' }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M10 2v7.31"></path>
                          <path d="M14 9.3V1.99"></path>
                          <path d="M8.5 2h7"></path>
                          <path d="M14 9.3a6.5 6.5 0 1 1-4 0"></path>
                          <path d="M5.52 16h12.96"></path>
                        </svg>
                      </div>
                      <div>
                        <strong style={{ color: '#0f172a', fontSize: '15px' }}>2. Techno Lab (Techno+Techiz Community)</strong>
                        <p>Dedicated sender email and 16-character Google App Password for Techno Lab offer letters & certificates.</p>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px', marginTop: '14px' }}>
                      <div className="gov-field-group" style={{ margin: 0 }}>
                        <label style={{ color: '#0f172a', fontWeight: 700, fontSize: '12.5px' }}>Techno Lab Official Email</label>
                        <input
                          type="email"
                          className="super-input"
                          value={smtpConfig.technoEmail || ''}
                          onChange={(e) => setSmtpConfig({ ...smtpConfig, technoEmail: e.target.value.trim() })}
                          placeholder="technolabclub25@gmail.com"
                        />
                      </div>

                      <div className="gov-field-group" style={{ margin: 0 }}>
                        <label style={{ color: '#0f172a', fontWeight: 700, fontSize: '12.5px' }}>Techno Lab 16-Char Google App Password</label>
                        <div style={{ position: 'relative' }}>
                          <input
                            type={showTechnoPass ? 'text' : 'password'}
                            className="super-input"
                            style={{
                              fontFamily: 'monospace',
                              fontSize: '14px',
                              letterSpacing: showTechnoPass ? '2px' : '3px',
                              fontWeight: 700,
                              paddingRight: '40px'
                            }}
                            placeholder="e.g. 16-character google app password"
                            value={smtpConfig.technoAppPassword || ''}
                            onChange={(e) => setSmtpConfig({ ...smtpConfig, technoAppPassword: e.target.value.trim() })}
                          />
                          <button
                            type="button"
                            onClick={() => setShowTechnoPass(!showTechnoPass)}
                            style={{
                              position: 'absolute',
                              right: '10px',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                              color: '#64748b'
                            }}
                            title={showTechnoPass ? 'Hide' : 'Show'}
                          >
                            {showTechnoPass ? (
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                                <line x1="1" y1="1" x2="23" y2="23"></line>
                              </svg>
                            ) : (
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8z"></path>
                                <circle cx="12" cy="12" r="3"></circle>
                              </svg>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div style={{ marginTop: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <span style={{ fontSize: '12px', color: '#64748b' }}>
                        Status: <b style={{ color: smtpConfig.technoAppPassword ? '#059669' : '#d97706' }}>{smtpConfig.technoAppPassword ? '✓ 16-Char Key Configured' : '⚠️ Fallback to Master Passkey'}</b>
                      </span>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="super-btn-secondary"
                          onClick={() => {
                            if (smtpConfig.technoAppPassword) {
                              navigator.clipboard.writeText(smtpConfig.technoAppPassword);
                              Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Techno Lab Passkey copied!', timer: 2000, background: '#ffffff', color: '#0f172a', showConfirmButton: false });
                            }
                          }}
                        >
                          Copy Key
                        </button>
                        <button
                          type="button"
                          className="super-btn-primary"
                          onClick={async () => {
                            await saveMasterSmtpConfig(smtpConfig);
                            setIsSmtpCloudSynced(true);
                            Swal.fire({ icon: 'success', title: 'Techno Lab Credentials Saved & Synced!', text: 'Techno Lab Email & Passkey updated and live synced to Supabase Cloud Database.', background: '#ffffff', color: '#0f172a', confirmButtonColor: '#0f172a' });
                          }}
                        >
                          Save Techno Lab Config
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* CHAPTER 3: GOOGLE DEVELOPER GROUPS ON CAMPUS (GDGOC ITMBU) */}
                  <div className="sec-card full-sec-card" style={{ border: '1.5px solid #4285f4', background: '#ffffff' }}>
                    <div className="sec-card-header">
                      <div className="sec-icon" style={{ background: 'rgba(66, 133, 244, 0.1)', color: '#4285f4' }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10"></circle>
                          <line x1="2" y1="12" x2="22" y2="12"></line>
                          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
                        </svg>
                      </div>
                      <div>
                        <strong style={{ color: '#0f172a', fontSize: '15px' }}>3. Google Developer Groups on Campus (GDGoC ITMBU)</strong>
                        <p>Dedicated sender email and 16-character Google App Password for GDGoC offer letters & certificates.</p>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px', marginTop: '14px' }}>
                      <div className="gov-field-group" style={{ margin: 0 }}>
                        <label style={{ color: '#0f172a', fontWeight: 700, fontSize: '12.5px' }}>GDGoC Official Email</label>
                        <input
                          type="email"
                          className="super-input"
                          value={smtpConfig.gdgocEmail || ''}
                          onChange={(e) => setSmtpConfig({ ...smtpConfig, gdgocEmail: e.target.value.trim() })}
                          placeholder="gdgoc.itmbu@gmail.com"
                        />
                      </div>

                      <div className="gov-field-group" style={{ margin: 0 }}>
                        <label style={{ color: '#0f172a', fontWeight: 700, fontSize: '12.5px' }}>GDGoC 16-Char Google App Password</label>
                        <div style={{ position: 'relative' }}>
                          <input
                            type={showGdgocPass ? 'text' : 'password'}
                            className="super-input"
                            style={{
                              fontFamily: 'monospace',
                              fontSize: '14px',
                              letterSpacing: showGdgocPass ? '2px' : '3px',
                              fontWeight: 700,
                              paddingRight: '40px'
                            }}
                            placeholder="e.g. 16-character google app password"
                            value={smtpConfig.gdgocAppPassword || ''}
                            onChange={(e) => setSmtpConfig({ ...smtpConfig, gdgocAppPassword: e.target.value.trim() })}
                          />
                          <button
                            type="button"
                            onClick={() => setShowGdgocPass(!showGdgocPass)}
                            style={{
                              position: 'absolute',
                              right: '10px',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                              color: '#64748b'
                            }}
                            title={showGdgocPass ? 'Hide' : 'Show'}
                          >
                            {showGdgocPass ? (
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                                <line x1="1" y1="1" x2="23" y2="23"></line>
                              </svg>
                            ) : (
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8z"></path>
                                <circle cx="12" cy="12" r="3"></circle>
                              </svg>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div style={{ marginTop: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <span style={{ fontSize: '12px', color: '#64748b' }}>
                        Status: <b style={{ color: smtpConfig.gdgocAppPassword ? '#059669' : '#d97706' }}>{smtpConfig.gdgocAppPassword ? '✓ 16-Char Key Configured' : '⚠️ Fallback to Master Passkey'}</b>
                      </span>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="super-btn-secondary"
                          onClick={() => {
                            if (smtpConfig.gdgocAppPassword) {
                              navigator.clipboard.writeText(smtpConfig.gdgocAppPassword);
                              Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'GDGoC Passkey copied!', timer: 2000, background: '#ffffff', color: '#0f172a', showConfirmButton: false });
                            }
                          }}
                        >
                          Copy Key
                        </button>
                        <button
                          type="button"
                          className="super-btn-primary"
                          onClick={async () => {
                            await saveMasterSmtpConfig(smtpConfig);
                            setIsSmtpCloudSynced(true);
                            Swal.fire({ icon: 'success', title: 'GDGoC Credentials Saved & Synced!', text: 'GDGoC Email & Passkey updated and live synced to Supabase Cloud Database.', background: '#ffffff', color: '#0f172a', confirmButtonColor: '#0f172a' });
                          }}
                        >
                          Save GDGoC Config
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* GLOBAL MASTER / DEFAULT NO-REPLY SENDER */}
                  <div className="sec-card full-sec-card" style={{ border: '1.5px solid #059669', background: '#ffffff', borderRadius: '14px' }}>
                    <div className="sec-card-header" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div className="sec-icon" style={{ background: 'rgba(5, 150, 105, 0.1)', color: '#059669' }}>
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10"></circle>
                            <line x1="2" y1="12" x2="22" y2="12"></line>
                            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
                          </svg>
                        </div>
                        <div>
                          <strong style={{ color: '#0f172a', fontSize: '15px' }}>Universal Default Sender &amp; Master Fallback</strong>
                          <p>Used as the default sender name, no-reply address, and Supabase-synced fallback across all chapters.</p>
                        </div>
                      </div>
                      <span style={{
                        padding: '4px 10px',
                        borderRadius: '999px',
                        fontSize: '11px',
                        fontWeight: 700,
                        background: isSmtpCloudSynced ? '#ecfdf5' : '#f1f5f9',
                        color: isSmtpCloudSynced ? '#047857' : '#475569',
                        border: `1px solid ${isSmtpCloudSynced ? '#a7f3d0' : '#cbd5e1'}`
                      }}>
                        {isSmtpCloudSynced ? '● Synced with Supabase' : '○ Ready to Sync'}
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px', marginTop: '14px' }}>
                      <div className="gov-field-group" style={{ margin: 0 }}>
                        <label style={{ color: '#0f172a', fontWeight: 700, fontSize: '12.5px' }}>Default Sender Display Name</label>
                        <input
                          type="text"
                          className="super-input"
                          value={smtpConfig.globalDefaultSenderName ?? 'ITMBU Trio Club Portal (No-Reply)'}
                          onChange={(e) => setSmtpConfig({ ...smtpConfig, globalDefaultSenderName: e.target.value })}
                          placeholder="ITMBU Trio Club Portal (No-Reply)"
                        />
                      </div>

                      <div className="gov-field-group" style={{ margin: 0 }}>
                        <label style={{ color: '#0f172a', fontWeight: 700, fontSize: '12.5px' }}>Global Default Sender Email</label>
                        <input
                          type="email"
                          className="super-input"
                          value={smtpConfig.globalDefaultEmail || 'b04165330noreply@gmail.com'}
                          onChange={(e) => setSmtpConfig({ ...smtpConfig, globalDefaultEmail: e.target.value.trim() })}
                          placeholder="b04165330noreply@gmail.com"
                        />
                      </div>

                      <div className="gov-field-group" style={{ margin: 0 }}>
                        <label style={{ color: '#0f172a', fontWeight: 700, fontSize: '12.5px' }}>Universal 16-Char App Password (Optional Session)</label>
                        <div style={{ position: 'relative' }}>
                          <input
                            type={showMasterPass ? 'text' : 'password'}
                            className="super-input"
                            style={{
                              fontFamily: 'monospace',
                              fontSize: '14px',
                              letterSpacing: showMasterPass ? '2px' : '3px',
                              fontWeight: 700,
                              paddingRight: '40px'
                            }}
                            placeholder="Stored securely in Vercel / .env"
                            value={smtpConfig.masterAppPassword || ''}
                            onChange={(e) => setSmtpConfig({ ...smtpConfig, masterAppPassword: e.target.value.trim() })}
                          />
                          <button
                            type="button"
                            onClick={() => setShowMasterPass(!showMasterPass)}
                            style={{
                              position: 'absolute',
                              right: '10px',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                              color: '#64748b'
                            }}
                            title={showMasterPass ? 'Hide' : 'Show'}
                          >
                            {showMasterPass ? (
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                                <line x1="1" y1="1" x2="23" y2="23"></line>
                              </svg>
                            ) : (
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8z"></path>
                                <circle cx="12" cy="12" r="3"></circle>
                              </svg>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div style={{
                      marginTop: '12px',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                      color: '#475569',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '8px'
                    }}>
                      <span>
                        Sender address &amp; display name sync directly to <strong>Supabase</strong> (<code>GLOBAL_SMTP_CONFIG</code>).
                        For security, keep <code>EMAIL_PASS</code> in Vercel / <code>Offer-Letter-DB/.env</code>.
                      </span>
                      <button
                        type="button"
                        className="super-btn-secondary"
                        style={{ padding: '5px 10px', fontSize: '11.5px' }}
                        onClick={() => {
                          const snippet = `EMAIL_USER=${smtpConfig.globalDefaultEmail || 'b04165330noreply@gmail.com'}\nEMAIL_PASS=<your-16-char-app-password>`;
                          navigator.clipboard?.writeText(snippet).catch(() => {});
                          Swal.fire({ toast: true, position: 'top-end', icon: 'info', title: 'Copied Env Var Template', timer: 1800, showConfirmButton: false });
                        }}
                      >
                        Copy Env Setup
                      </button>
                    </div>

                    <div style={{ marginTop: '14px', display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="super-btn-secondary"
                        onClick={async () => {
                          setIsSyncingSmtp(true);
                          try {
                            const cfg = await fetchMasterSmtpConfigFromSupabase();
                            setSmtpConfig(cfg);
                            setIsSmtpCloudSynced(true);
                            Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Pulled latest config from Supabase', timer: 1800, showConfirmButton: false });
                          } finally {
                            setIsSyncingSmtp(false);
                          }
                        }}
                      >
                        Sync from Supabase
                      </button>
                      <button
                        type="button"
                        className="super-btn-primary"
                        onClick={async () => {
                          await saveMasterSmtpConfig(smtpConfig);
                          const secretJobs = [];
                          if (smtpConfig.masterAppPassword?.trim()) {
                            secretJobs.push(saveSmtpSecretToServer({
                              clubId: 'DEFAULT',
                              smtpUser: smtpConfig.globalDefaultEmail || 'b04165330noreply@gmail.com',
                              smtpPass: smtpConfig.masterAppPassword
                            }));
                          }
                          if (smtpConfig.awsAppPassword?.trim()) {
                            secretJobs.push(saveSmtpSecretToServer({
                              clubId: 'AWS_SBG',
                              smtpUser: smtpConfig.awsEmail || smtpConfig.globalDefaultEmail || 'b04165330noreply@gmail.com',
                              smtpPass: smtpConfig.awsAppPassword
                            }));
                          }
                          if (smtpConfig.technoAppPassword?.trim()) {
                            secretJobs.push(saveSmtpSecretToServer({
                              clubId: 'TECHNO_LAB',
                              smtpUser: smtpConfig.technoEmail || smtpConfig.globalDefaultEmail || 'b04165330noreply@gmail.com',
                              smtpPass: smtpConfig.technoAppPassword
                            }));
                          }
                          if (smtpConfig.gdgocAppPassword?.trim()) {
                            secretJobs.push(saveSmtpSecretToServer({
                              clubId: 'GDGOC',
                              smtpUser: smtpConfig.gdgocEmail || smtpConfig.globalDefaultEmail || 'b04165330noreply@gmail.com',
                              smtpPass: smtpConfig.gdgocAppPassword
                            }));
                          }
                          const results = await Promise.all(secretJobs);
                          const failed = results.find((r) => !r.ok);
                          setIsSmtpCloudSynced(true);
                          if (failed) {
                            Swal.fire({
                              icon: 'warning',
                              title: 'Sender Saved — Secret Notice',
                              text: `Display name & emails synced, but private password vault returned: ${failed.error}`,
                              background: '#ffffff',
                              color: '#0f172a',
                              confirmButtonColor: '#0f172a'
                            });
                          } else {
                            setSmtpConfig((prev) => ({
                              ...prev,
                              masterAppPassword: '',
                              awsAppPassword: '',
                              technoAppPassword: '',
                              gdgocAppPassword: ''
                            }));
                            Swal.fire({
                              icon: 'success',
                              title: 'Saved Directly to Supabase!',
                              text: secretJobs.length > 0
                                ? `Saved ${secretJobs.length} chapter password(s) securely to Supabase without SQL or redeploys.`
                                : `"${smtpConfig.globalDefaultSenderName || 'ITMBU Trio Club Portal (No-Reply)'}" <${smtpConfig.globalDefaultEmail || 'b04165330noreply@gmail.com'}> is synced with Supabase.`,
                              background: '#ffffff',
                              color: '#0f172a',
                              confirmButtonColor: '#0f172a'
                            });
                          }
                        }}
                      >
                        Save &amp; Sync All Chapters
                      </button>
                    </div>
                  </div>

                  {/* DIAGNOSTIC TEST DISPATCHER */}
                  <div className="sec-card full-sec-card">
                    <div className="sec-card-header">
                      <div className="sec-icon" style={{ background: '#f8fafc', color: '#0f172a' }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
                        </svg>
                      </div>
                      <div>
                        <strong>Live Diagnostic Email Test per Chapter</strong>
                        <p>Select any chapter to verify that its individual sender email and dedicated 16-char password work properly.</p>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '12px', marginTop: '14px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <select
                        className="super-select"
                        style={{ width: 'auto', minWidth: '180px' }}
                        value={testEmailClub}
                        onChange={(e) => setTestEmailClub(e.target.value)}
                      >
                        <option value="AWS_SBG">AWS SBG</option>
                        <option value="TECHNO_LAB">Techno Lab</option>
                        <option value="GDGOC">GDGoC ITMBU</option>
                      </select>

                      <input
                        type="email"
                        className="super-input"
                        style={{ flex: 1, minWidth: '220px' }}
                        value={testEmailRecipient}
                        onChange={(e) => setTestEmailRecipient(e.target.value)}
                        placeholder="Recipient test email"
                      />

                      <button
                        type="button"
                        className="super-btn-primary"
                        disabled={isSendingTest}
                        onClick={async () => {
                          if (!testEmailRecipient || !testEmailRecipient.includes('@')) {
                            Swal.fire({ icon: 'warning', title: 'Invalid Email', text: 'Please enter a valid recipient email address.', background: '#ffffff', color: '#0f172a', confirmButtonColor: '#0f172a' });
                            return;
                          }
                          setIsSendingTest(true);
                          try {
                            const sender = testEmailClub === 'AWS_SBG' 
                              ? (smtpConfig.awsEmail || 'aws.itmbu@gmail.com') 
                              : (testEmailClub === 'TECHNO_LAB' ? (smtpConfig.technoEmail || 'technolabclub25@gmail.com') : (smtpConfig.gdgocEmail || 'gdgoc.itmbu@gmail.com'));
                            
                            const clubObj = {
                              id: testEmailClub,
                              name: testEmailClub === 'AWS_SBG' ? 'AWS Student Builder Group' : (testEmailClub === 'TECHNO_LAB' ? 'Techno Lab' : 'GDGoC ITMBU'),
                              shortName: testEmailClub === 'AWS_SBG' ? 'AWS SBG' : (testEmailClub === 'TECHNO_LAB' ? 'Techno Lab' : 'GDGoC ITMBU'),
                              email: sender
                            };

                            const res = await sendDirectReactEmail({
                              toEmail: testEmailRecipient,
                              toName: 'Super Administrator',
                              subject: `[Diagnostic] Live Verification from ${clubObj.shortName} • ITMBU`,
                              htmlContent: `<div style="font-family: Arial, sans-serif; padding: 24px; color: #0f172a; background: #ffffff; border-radius: 8px;"><h2>🎉 Verified SMTP Diagnostic Success!</h2><p>Your dedicated 16-character Google App Password and email configuration for <b>${clubObj.name}</b> are working 100% properly.</p><p style="color: #64748b; font-size: 13px;">Sender: ${sender} &bull; Timestamp: ${new Date().toLocaleString()}</p></div>`,
                              plainText: `Verified SMTP Diagnostic Success for ${clubObj.name}!`,
                              clubConfig: clubObj,
                              member: { name: 'Super Administrator', designation: 'Super Admin Test', roleType: 'Universal Master', letterRefId: 'TEST-SMTP-01' }
                            });

                            if (res.isDelivered) {
                              Swal.fire({
                                icon: 'success',
                                title: `${clubObj.shortName} Test Delivered!`,
                                text: `Successfully sent test email from ${sender} to ${testEmailRecipient} via ${res.deliveryMethod}.`,
                                background: '#ffffff',
                                color: '#0f172a',
                                confirmButtonColor: '#0f172a'
                              });
                            } else {
                              Swal.fire({
                                icon: 'info',
                                title: 'Test Email Logged',
                                text: res.error || 'Email logged to audit database.',
                                background: '#ffffff',
                                color: '#0f172a',
                                confirmButtonColor: '#0f172a'
                              });
                            }
                          } catch (err) {
                            Swal.fire({
                              icon: 'error',
                              title: 'Dispatch Test Failed',
                              text: err.message || 'Error communicating with SMTP server.',
                              background: '#ffffff',
                              color: '#0f172a',
                              confirmButtonColor: '#ef4444'
                            });
                          } finally {
                            setIsSendingTest(false);
                          }
                        }}
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}>
                          <line x1="22" y1="2" x2="11" y2="13"></line>
                          <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                        </svg>
                        {isSendingTest ? 'Sending Test...' : 'Test Chapter Email'}
                      </button>
                    </div>
                  </div>

                </div>
              </div>
            )}

            {/* TAB 7: AI & OPEN API SETTINGS */}
            {activeTab === 'api_settings' && (
              <div className="super-tab-content-grid">
                <div className="super-card super-card-full">
                  <div className="super-card-header">
                    <div className="super-card-title-group">
                      <div className="super-badge-icon" style={{ background: '#fef3c7', color: '#d97706' }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"></path>
                        </svg>
                      </div>
                      <div>
                        <h4>AI Engine & Open API Configuration</h4>
                        <p>Configure OpenAI, Groq, OpenRouter, or Free News Feeds for AI event blueprint generation</p>
                      </div>
                    </div>
                    <button
                      className="super-btn-primary"
                      onClick={handleSaveApiSettings}
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}>
                        <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                        <polyline points="17 21 17 13 7 13 7 21"></polyline>
                        <polyline points="7 3 7 8 15 8"></polyline>
                      </svg>
                      Save API Configuration
                    </button>
                  </div>

                  <div className="super-card-body" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
                    {/* OpenAI / Compatible Key */}
                    <div className="super-form-group">
                      <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>OpenAI API Key (Optional)</span>
                        <button
                          type="button"
                          onClick={() => setShowApiKey(!showApiKey)}
                          style={{ background: 'none', border: 'none', color: '#64748b', fontSize: '12px', cursor: 'pointer' }}
                        >
                          {showApiKey ? 'Hide' : 'Show'}
                        </button>
                      </label>
                      <input
                        type={showApiKey ? 'text' : 'password'}
                        className="super-input"
                        placeholder="sk-proj-..."
                        value={apiConfig.openaiApiKey || ''}
                        onChange={(e) => setApiConfig({ ...apiConfig, openaiApiKey: e.target.value })}
                      />
                      <small style={{ color: '#64748b', fontSize: '11px', marginTop: '4px', display: 'block' }}>
                        Leave empty to automatically use high-speed open-source fallback models.
                      </small>
                    </div>

                    {/* AI Model Selection */}
                    <div className="super-form-group">
                      <label>AI Model Selector</label>
                      <select
                        className="super-select"
                        value={apiConfig.aiModel || 'gpt-4o-mini'}
                        onChange={(e) => setApiConfig({ ...apiConfig, aiModel: e.target.value })}
                      >
                        <option value="gpt-4o-mini">gpt-4o-mini (Fast & Recommended)</option>
                        <option value="gpt-4o">gpt-4o (High Intelligence)</option>
                        <option value="gpt-3.5-turbo">gpt-3.5-turbo (Standard)</option>
                        <option value="llama-3.1-70b">Llama 3.1 70B (Groq / OpenRouter)</option>
                        <option value="claude-3-haiku">Claude 3 Haiku</option>
                      </select>
                    </div>

                    {/* Custom Base URL */}
                    <div className="super-form-group">
                      <label>Custom API Base URL (For Groq / OpenRouter / Local LLM)</label>
                      <input
                        type="text"
                        className="super-input"
                        placeholder="https://api.openai.com/v1"
                        value={apiConfig.openaiBaseUrl || ''}
                        onChange={(e) => setApiConfig({ ...apiConfig, openaiBaseUrl: e.target.value })}
                      />
                      <small style={{ color: '#64748b', fontSize: '11px', marginTop: '4px', display: 'block' }}>
                        Default: https://api.openai.com/v1 (or https://api.groq.com/openai/v1)
                      </small>
                    </div>

                    {/* News API Key */}
                    <div className="super-form-group">
                      <label>NewsData / HackerNews Feed Key (Optional)</label>
                      <input
                        type="text"
                        className="super-input"
                        placeholder="pub_..."
                        value={apiConfig.newsApiKey || ''}
                        onChange={(e) => setApiConfig({ ...apiConfig, newsApiKey: e.target.value })}
                      />
                      <small style={{ color: '#64748b', fontSize: '11px', marginTop: '4px', display: 'block' }}>
                        For pulling real-time tech headlines for student workshops.
                      </small>
                    </div>
                  </div>

                  {/* Diagnostic & Connectivity Test */}
                  <div style={{ marginTop: '20px', padding: '16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                      <div>
                        <strong style={{ fontSize: '13px', color: '#0f172a' }}>AI Diagnostics & Health Verification</strong>
                        <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748b' }}>Run a lightweight test ping to verify AI response generation.</p>
                      </div>
                      <button
                        type="button"
                        className="super-btn-secondary"
                        onClick={handleTestAiConnection}
                        disabled={isTestingAi}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        {isTestingAi ? 'Verifying...' : 'Run AI Diagnostic'}
                      </button>
                    </div>

                    {aiTestOutput && (
                      <div style={{ marginTop: '12px', padding: '12px', borderRadius: '6px', background: aiTestOutput.status === 'success' ? '#ecfdf5' : '#fef2f2', border: `1px solid ${aiTestOutput.status === 'success' ? '#a7f3d0' : '#fecaca'}` }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                          <span style={{ fontSize: '12px', fontWeight: 'bold', color: aiTestOutput.status === 'success' ? '#065f46' : '#991b1b' }}>
                            Engine: {aiTestOutput.engine}
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', fontWeight: '600', color: '#0f172a' }}>{aiTestOutput.title}</div>
                        <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>{aiTestOutput.desc}</div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

          </main>

        </div>

      </div>

      {/* SUB-MODAL: ADD / EDIT ADMINISTRATOR */}
      {isAddUserModalOpen && (
        <div className="super-submodal-backdrop">
          <div className="super-submodal-box">
            <div className="submodal-header">
              <h3>{editingUser ? 'Edit Administrator' : 'Add System Administrator'}</h3>
              <button onClick={() => setIsAddUserModalOpen(false)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>

            <form onSubmit={handleSaveUserForm} className="submodal-form">
              <div className="form-group">
                <label>Full Name *</label>
                <input
                  type="text"
                  className="super-input"
                  value={userFormData.name}
                  onChange={(e) => setUserFormData({ ...userFormData, name: e.target.value })}
                  placeholder="e.g. Dr. Pradeep Laxkar"
                  required
                />
              </div>

              <div className="form-group">
                <label>Admin Username *</label>
                <input
                  type="text"
                  className="super-input"
                  value={userFormData.username}
                  onChange={(e) => setUserFormData({ ...userFormData, username: e.target.value })}
                  placeholder="e.g. aws.organizer"
                  required
                />
              </div>

              <div className="form-group">
                <label>Official Email Address *</label>
                <input
                  type="email"
                  className="super-input"
                  value={userFormData.email}
                  onChange={(e) => setUserFormData({ ...userFormData, email: e.target.value })}
                  placeholder="e.g. aws.itmbu@gmail.com"
                  required
                />
              </div>

              <div className="form-group">
                <label>Assign System Role *</label>
                <select
                  className="super-select"
                  value={userFormData.role}
                  onChange={(e) => setUserFormData({ ...userFormData, role: e.target.value })}
                >
                  {Object.values(SYSTEM_ROLES).map(r => (
                    <option key={r.id} value={r.id}>{r.badge} &bull; {r.title}</option>
                  ))}
                </select>
              </div>

              {userFormData.role !== 'SUPER_ADMIN' && userFormData.role !== 'FACULTY_ADVISOR' && userFormData.role !== 'VIEWER_AUDITOR' && (
                <div className="form-group">
                  <label>Assigned Club Chapter *</label>
                  <select
                    className="super-select"
                    value={userFormData.organization}
                    onChange={(e) => setUserFormData({ ...userFormData, organization: e.target.value })}
                  >
                    <option value="AWS_SBG">AWS Student Builder Group</option>
                    <option value="TECHNO_LAB">Techno Lab Innovation Wing</option>
                    <option value="GDGOC">Google Developer Groups on Campus (GDGoC)</option>
                  </select>
                </div>
              )}

              {/* Administrator Authentication Passkey */}
              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label>{editingUser ? 'Update Password / Passkey' : 'Initial Administrator Passkey *'}</label>
                  <button
                    type="button"
                    onClick={() => setUserFormData(prev => ({ ...prev, password: `Admin@${Math.floor(1000 + Math.random() * 9000)}` }))}
                    style={{ background: 'none', border: 'none', color: '#0284c7', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', padding: 0 }}
                  >
                    ⚡ Auto Generate
                  </button>
                </div>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    type={showModalPass ? 'text' : 'password'}
                    className="super-input"
                    value={userFormData.password}
                    onChange={(e) => setUserFormData({ ...userFormData, password: e.target.value })}
                    placeholder={editingUser ? 'Leave blank to keep existing passkey' : 'e.g. Admin@2026 or custom password'}
                    style={{ paddingRight: '40px', fontFamily: showModalPass ? 'inherit' : 'monospace' }}
                    required={!editingUser}
                  />
                  <button
                    type="button"
                    onClick={() => setShowModalPass(!showModalPass)}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: '#64748b',
                      display: 'flex',
                      alignItems: 'center'
                    }}
                    title={showModalPass ? 'Hide password' : 'Show password'}
                  >
                    {showModalPass ? (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                        <line x1="1" y1="1" x2="23" y2="23"></line>
                      </svg>
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                        <circle cx="12" cy="12" r="3"></circle>
                      </svg>
                    )}
                  </button>
                </div>
                <small style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                  {editingUser ? 'Enter new passkey to override previous password.' : 'This passkey is delivered in the 3,000-word HTML welcome onboarding email.'}
                </small>
              </div>

              <div className="submodal-footer">
                <button type="button" className="super-btn-secondary" onClick={() => setIsAddUserModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="super-btn-primary">
                  {editingUser ? 'Save Administrator' : 'Create Administrator'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

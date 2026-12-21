import React, { useState, useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  FileText,
  Award,
  Users,
  DollarSign,
  Palette,
  MessageSquare,
  Shield,
  Mail,
  QrCode,
  RefreshCw,
  Database,
  LogOut,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Cpu,
  Globe,
  Menu,
  X,
  Check,
  UserCheck,
  UserCog,
  CalendarDays,
  History
} from 'lucide-react';
import { APP_NAME, APP_SUBTITLE } from '../../config/brand';
import './Sidebar.css';

const STORAGE_LIMIT_MB = 500;

function Sidebar({
  activeOrg,
  activeClub,
  activeClubLogo,
  awsChipLogo,
  itmbuLogo,
  clubConfigs,
  availableChaptersList,
  onSwitchOrg,
  currentView,
  onSelectView,
  isMobileDrawerOpen,
  onSetMobileDrawerOpen,
  isAdmin,
  isCoLeads,
  isDocProvider,
  isDeveloper,
  isCoreMember,
  rolePerspectiveBadge,
  activeOrgMembersCount,
  certificatesCount,
  unreadQueriesCount = 0,
  dbConnected,
  isSavingToDb,
  onSyncDatabase,
  onOpenQueries,
  onOpenSuperAdmin,
  onOpenEmailDispatch,
  onOpenStorageModal,
  onOpenPublicVerify,
  onOpenAuditLogs,
  onOpenEventCheckIn,
  onLogout,
  storageUsedMb,
  allowedModules = null
}) {
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem('tcq_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [isChapterMenuOpen, setIsChapterMenuOpen] = useState(false);
  const chapterMenuRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem('tcq_sidebar_collapsed', String(isCollapsed));
    } catch {
      // ignore storage errors
    }
  }, [isCollapsed]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (chapterMenuRef.current && !chapterMenuRef.current.contains(e.target)) {
        setIsChapterMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Compute storage bar metrics (MB used out of 500 MB)
  const estimatedMb = typeof storageUsedMb === 'number'
    ? storageUsedMb
    : Math.max(4, Math.round((activeOrgMembersCount * 0.45 + certificatesCount * 1.2 + 8) * 10) / 10);
  const storagePercent = Math.min(100, Math.round((estimatedMb / STORAGE_LIMIT_MB) * 100));
  const storageTone = storagePercent >= 95 ? 'is-red' : storagePercent >= 80 ? 'is-amber' : '';

  const navigate = (view) => {
    onSelectView(view);
    onSetMobileDrawerOpen(false);
  };

  const renderChapterIcon = (orgKey, size = 16) => {
    if (orgKey === 'AWS_SBG') {
      return <img src={awsChipLogo} alt="AWS" style={{ width: size, height: size, objectFit: 'contain' }} />;
    }
    if (orgKey === 'TECHNO_LAB') return <Cpu size={size} />;
    return <Globe size={size} />;
  };

  const canSeeModule = (moduleId) => {
    if (moduleId === 'public_page') return true;
    if (!Array.isArray(allowedModules)) return true;
    return allowedModules.includes(moduleId);
  };

  const workspaceItems = [
    {
      id: 'member_portal',
      label: 'Member Portal',
      icon: UserCheck,
      visible: Array.isArray(allowedModules) || isCoreMember,
      active: currentView === 'member_portal',
      tooltip: 'Your unlocked chapter modules',
      onClick: () => navigate('member_portal')
    },
    {
      id: 'dashboard',
      label: isCoreMember ? 'My Overview' : isDeveloper ? 'Telemetry & Health' : 'Dashboard',
      icon: LayoutDashboard,
      visible: true,
      active: currentView === 'dashboard',
      onClick: () => navigate('dashboard')
    },
    {
      id: 'public_page',
      label: 'View Public Page',
      icon: Globe,
      visible: true,
      active: currentView === 'public_page',
      tooltip: 'Public News, Events & Chapter Updates',
      onClick: () => navigate('public_page')
    },
    {
      id: 'letter_studio',
      label: isCoreMember ? 'My Offer Letter' : isDocProvider ? 'Joining Letter Studio' : isDeveloper ? 'Letter Templates' : 'Letter Studio',
      icon: FileText,
      visible: true,
      active: currentView === 'letter_studio',
      count: isCoreMember ? null : `${activeOrgMembersCount || 0}`,
      onClick: () => navigate('letter_studio')
    },
    {
      id: 'certificate_studio',
      label: isCoreMember ? 'My Certificates' : isDocProvider ? 'Certificate Authority' : isDeveloper ? 'Cert Studio Engine' : 'Certificates',
      icon: Award,
      visible: true,
      active: currentView === 'certificate_studio',
      count: `${certificatesCount || 0}`,
      onClick: () => navigate('certificate_studio')
    },
    {
      id: 'team_management',
      label: isCoreMember ? 'Campus Directory' : isDocProvider ? 'Roster Verification' : 'Team Roster',
      icon: Users,
      visible: !isDeveloper,
      active: currentView === 'team_management',
      onClick: () => navigate('team_management')
    },
    {
      id: 'finance_hub',
      label: 'Finance & Swags',
      icon: DollarSign,
      visible: isAdmin || isCoLeads,
      active: currentView === 'finance_hub',
      tooltip: 'Treasurer & Finance Command Center (Audit Desk)',
      onClick: () => navigate('finance_hub')
    },
    {
      id: 'branding',
      label: isDeveloper ? 'Theme & Feature Lab' : 'Branding',
      icon: Palette,
      visible: isAdmin || isDeveloper,
      active: currentView === 'branding',
      onClick: () => navigate('branding')
    },
    {
      id: 'club_queries',
      label: 'Club Queries',
      icon: MessageSquare,
      visible: true,
      active: false,
      attention: unreadQueriesCount > 0,
      tooltip: 'Club Queries & Helpdesk Discussions',
      onClick: () => {
        onOpenQueries();
        onSetMobileDrawerOpen(false);
      }
    },
    {
      id: 'my_space',
      label: 'My Space',
      icon: UserCheck,
      visible: true,
      active: currentView === 'my_space',
      tooltip: 'My Offer Letter, Certificates & Tickets',
      onClick: () => navigate('my_space')
    }
  ].filter(item => item.visible && canSeeModule(item.id));

  const adminItems = [
    {
      id: 'super_admin',
      label: 'Super Admin',
      icon: Shield,
      visible: isAdmin,
      tooltip: 'Universal Super Admin Console (Root)',
      onClick: () => {
        onOpenSuperAdmin();
        onSetMobileDrawerOpen(false);
      }
    },
    {
      id: 'user_admin',
      label: 'User Admin',
      icon: UserCog,
      visible: isAdmin,
      active: currentView === 'user_admin',
      tooltip: 'Registration Approvals, Roles, Status & Password Resets',
      onClick: () => navigate('user_admin')
    },
    {
      id: 'event_management',
      label: 'Event Management',
      icon: CalendarDays,
      visible: isAdmin || isCoLeads,
      active: currentView === 'event_management',
      tooltip: 'Create, Schedule & Manage Chapter Events',
      onClick: () => navigate('event_management')
    },
    {
      id: 'email_dispatch',
      label: 'Email Dispatch',
      icon: Mail,
      visible: isDocProvider || isAdmin,
      tooltip: 'Email Dispatch & Certificate Issuer',
      onClick: () => {
        onOpenEmailDispatch();
        onSetMobileDrawerOpen(false);
      }
    },
    {
      id: 'verify_qr',
      label: 'Verify QR Credential',
      icon: QrCode,
      visible: isDocProvider || isCoreMember || isCoLeads,
      tooltip: 'Public Certificate Verification Hub',
      onClick: () => {
        onOpenPublicVerify();
        onSetMobileDrawerOpen(false);
      }
    },
    {
      id: 'event_checkin',
      label: 'Event Check-In',
      icon: QrCode,
      visible: isAdmin || isCoLeads || isDocProvider,
      tooltip: 'QR Check-In & 1-Click Certificate Issue',
      onClick: () => {
        onOpenEventCheckIn && onOpenEventCheckIn();
        onSetMobileDrawerOpen(false);
      }
    },
    {
      id: 'audit_logs',
      label: 'Audit Logs',
      icon: History,
      visible: isAdmin,
      tooltip: 'Admin Audit Log Viewer & CSV Export',
      onClick: () => {
        onOpenAuditLogs && onOpenAuditLogs();
        onSetMobileDrawerOpen(false);
      }
    },
    {
      id: 'sync_db',
      label: 'Sync Cloud DB',
      icon: RefreshCw,
      visible: isAdmin || isDeveloper,
      spinning: isSavingToDb,
      statusDot: dbConnected ? 'is-online' : 'is-offline',
      attention: !dbConnected,
      tooltip: dbConnected ? 'Supabase Realtime Connected • Click to sync' : 'Database Offline • Click to retry sync',
      onClick: () => {
        onSyncDatabase(false);
        onSetMobileDrawerOpen(false);
      }
    }
  ].filter(item => item.visible && (!Array.isArray(allowedModules) || canSeeModule(item.id)));

  return (
    <>
      {/* Mobile Backdrop */}
      <div
        className={`cq-sidebar-backdrop ${isMobileDrawerOpen ? 'is-open' : ''} no-print`}
        onClick={() => onSetMobileDrawerOpen(false)}
        aria-hidden="true"
      />

      <aside
        className={`cq-sidebar ${isCollapsed ? 'is-collapsed' : ''} ${isMobileDrawerOpen ? 'is-mobile-open' : ''} no-print`}
        aria-label="Primary Navigation"
      >
        {/* Brand Header */}
        <div className="cq-sidebar-header">
          <button
            type="button"
            className="cq-brand-btn"
            onClick={() => navigate('dashboard')}
            title={`${APP_NAME} — Go to Dashboard`}
          >
            <div className="cq-brand-logo">
              {activeOrg === 'AWS_SBG' ? (
                <img src={awsChipLogo} alt="AWS Builder" />
              ) : activeClubLogo ? (
                <img src={activeClubLogo} alt={activeClub?.name || 'Chapter'} />
              ) : itmbuLogo ? (
                <img src={itmbuLogo} alt="ITMBU" />
              ) : (
                renderChapterIcon(activeOrg, 18)
              )}
            </div>
            {!isCollapsed && (
              <div className="cq-brand-text">
                <span className="cq-brand-name">{APP_NAME}</span>
                <span className="cq-brand-sub">{APP_SUBTITLE}</span>
              </div>
            )}
          </button>

          <button
            type="button"
            className="cq-collapse-btn"
            onClick={() => setIsCollapsed(prev => !prev)}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
          </button>

          <button
            type="button"
            className="cq-mobile-close-btn"
            onClick={() => onSetMobileDrawerOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Compact Chapter Switcher */}
        <div className="cq-chapter-switcher" ref={chapterMenuRef}>
          <button
            type="button"
            className="cq-chapter-trigger"
            onClick={() => availableChaptersList.length > 1 && setIsChapterMenuOpen(prev => !prev)}
            aria-haspopup="listbox"
            aria-expanded={isChapterMenuOpen}
            title={isCollapsed ? `${activeClub?.shortName} • ${rolePerspectiveBadge.title}` : 'Switch active chapter'}
          >
            <span className="cq-chapter-trigger-left">
              <span className="cq-chapter-dot" aria-hidden="true" />
              {!isCollapsed && (
                <span className="cq-chapter-meta">
                  <span className="cq-chapter-name">{activeClub?.shortName || activeOrg}</span>
                  <span className="cq-chapter-role">{rolePerspectiveBadge.title}</span>
                </span>
              )}
            </span>
            {!isCollapsed && availableChaptersList.length > 1 && (
              <ChevronDown size={14} style={{ color: 'var(--color-text-muted)', flexShrink: 0 }} />
            )}
          </button>

          {isChapterMenuOpen && availableChaptersList.length > 1 && (
            <div className="cq-chapter-menu" role="listbox" aria-label="Select chapter">
              {availableChaptersList.map((orgKey) => {
                const cfg = clubConfigs[orgKey];
                const isSelected = orgKey === activeOrg;
                return (
                  <button
                    key={orgKey}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`cq-chapter-option ${isSelected ? 'is-active' : ''}`}
                    onClick={() => {
                      onSwitchOrg(orgKey);
                      setIsChapterMenuOpen(false);
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      {renderChapterIcon(orgKey, 15)}
                      <span>{cfg?.shortName || orgKey}</span>
                    </span>
                    {isSelected && <Check size={14} />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Single Scrollable Navigation Area */}
        <div className="cq-sidebar-scroll">
          <div className="cq-nav-group">
            {!isCollapsed && <span className="cq-nav-group-label">Workspace</span>}
            <nav className="cq-nav-list" aria-label="Workspace">
              {workspaceItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`cq-nav-item ${item.active ? 'is-active' : ''}`}
                    onClick={item.onClick}
                    title={isCollapsed ? item.label : (item.tooltip || undefined)}
                    aria-current={item.active ? 'page' : undefined}
                  >
                    <span className="cq-nav-item-main">
                      <Icon size={18} className="cq-nav-icon" />
                      {!isCollapsed && <span className="cq-nav-label">{item.label}</span>}
                    </span>
                    {!isCollapsed && ((item.count !== undefined && item.count !== null) || item.attention) && (
                      <span className="cq-nav-right">
                        {item.attention && <span className="cq-attention-dot" title="Needs attention" />}
                        {item.count !== undefined && item.count !== null && (
                          <span className="cq-nav-pill">{item.count}</span>
                        )}
                      </span>
                    )}
                    {isCollapsed && item.attention && <span className="cq-attention-dot" />}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="cq-nav-group">
            {!isCollapsed && <span className="cq-nav-group-label">Admin</span>}
            <nav className="cq-nav-list" aria-label="Administration">
              {adminItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="cq-nav-item"
                    onClick={item.onClick}
                    title={isCollapsed ? `${item.label}${item.tooltip ? ` — ${item.tooltip}` : ''}` : item.tooltip}
                  >
                    <span className="cq-nav-item-main">
                      <Icon size={18} className={`cq-nav-icon ${item.spinning ? 'spin-anim' : ''}`} />
                      {!isCollapsed && <span className="cq-nav-label">{item.label}</span>}
                    </span>
                    {!isCollapsed && item.statusDot && (
                      <span className={`cq-status-dot ${item.statusDot}`} />
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                className="cq-nav-item is-danger"
                onClick={() => {
                  onLogout();
                  onSetMobileDrawerOpen(false);
                }}
                title={isCollapsed ? 'Sign out' : undefined}
              >
                <span className="cq-nav-item-main">
                  <LogOut size={18} className="cq-nav-icon" />
                  {!isCollapsed && <span className="cq-nav-label">Sign Out</span>}
                </span>
              </button>
            </nav>
          </div>
        </div>

        {/* Slim Storage Progress Bar Footer */}
        {(isAdmin || isDeveloper) && (
          <div className="cq-sidebar-footer">
            <button
              type="button"
              className="cq-storage-btn"
              onClick={() => {
                onOpenStorageModal();
                onSetMobileDrawerOpen(false);
              }}
              title={`Storage: ${estimatedMb} MB / ${STORAGE_LIMIT_MB} MB (${storagePercent}%) — Click to inspect`}
              aria-label={`Database storage ${estimatedMb} of ${STORAGE_LIMIT_MB} MB used`}
            >
              {isCollapsed ? (
                <Database size={18} style={{ color: 'var(--color-text-muted)' }} />
              ) : (
                <>
                  <div className="cq-storage-header">
                    <span className="cq-storage-title">
                      <Database size={13} />
                      Storage
                    </span>
                    <span className="tabular-nums">{estimatedMb} / {STORAGE_LIMIT_MB} MB</span>
                  </div>
                  <div className="cq-storage-track" role="progressbar" aria-valuenow={storagePercent} aria-valuemin={0} aria-valuemax={100}>
                    <div
                      className={`cq-storage-fill ${storageTone}`}
                      style={{ width: `${storagePercent}%` }}
                    />
                  </div>
                </>
              )}
            </button>
          </div>
        )}
      </aside>

      {/* Mobile 5-Item Bottom Navigation Bar */}
      <nav className="cq-mobile-bottom-nav no-print" aria-label="Mobile Navigation">
        <button
          type="button"
          className={`cq-bottom-nav-btn ${currentView === 'dashboard' ? 'is-active' : ''}`}
          onClick={() => navigate('dashboard')}
        >
          <LayoutDashboard size={18} />
          <span>Home</span>
        </button>
        <button
          type="button"
          className={`cq-bottom-nav-btn ${currentView === 'letter_studio' ? 'is-active' : ''}`}
          onClick={() => navigate('letter_studio')}
        >
          <FileText size={18} />
          <span>Letters</span>
        </button>
        <button
          type="button"
          className={`cq-bottom-nav-btn ${currentView === 'certificate_studio' ? 'is-active' : ''}`}
          onClick={() => navigate('certificate_studio')}
        >
          <Award size={18} />
          <span>Certs</span>
        </button>
        <button
          type="button"
          className={`cq-bottom-nav-btn ${currentView === 'team_management' ? 'is-active' : ''}`}
          onClick={() => (!isDeveloper ? navigate('team_management') : onOpenQueries())}
        >
          {!isDeveloper ? <Users size={18} /> : <MessageSquare size={18} />}
          <span>{!isDeveloper ? 'Roster' : 'Queries'}</span>
        </button>
        <button
          type="button"
          className="cq-bottom-nav-btn"
          onClick={() => onSetMobileDrawerOpen(true)}
        >
          <Menu size={18} />
          <span>More</span>
        </button>
      </nav>
    </>
  );
}

export default Sidebar;

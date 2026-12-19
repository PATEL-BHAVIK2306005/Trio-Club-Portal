import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  Sun,
  Moon,
  Bell,
  Mail,
  QrCode,
  Plus,
  ChevronDown,
  Menu,
  User,
  LogOut,
  Users,
  Award,
  FileText,
  MessageSquare,
  CornerDownLeft,
  X
} from 'lucide-react';
import './TopBar.css';

const VIEW_LABELS = {
  dashboard: 'Executive Dashboard',
  letter_studio: 'Letter Studio',
  certificate_studio: 'Certificates',
  team_management: 'Team Roster',
  finance_hub: 'Finance & Swags',
  branding: 'Branding & Settings'
};

function TopBar({
  currentView,
  activeOrg,
  activeClub,
  appTheme,
  onToggleTheme,
  currentUser,
  rolePerspectiveBadge,
  canAddMember,
  onOpenAddMember,
  onOpenMobileDrawer,
  onOpenEmailDispatch,
  onOpenPublicVerify,
  onOpenProfileModal,
  onOpenQueries,
  onLogout,
  members = [],
  certificates = [],
  onSelectMemberForLetter,
  onNavigateView,
  onSwitchOrg,
  dbConnected
}) {
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const paletteInputRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const isMac = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /Mac|iPod|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '');
  }, []);

  const shortcutLabel = isMac ? '⌘K' : 'Ctrl K';

  // Global Cmd/Ctrl + K listener
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsPaletteOpen(prev => !prev);
      } else if (e.key === 'Escape' && isPaletteOpen) {
        setIsPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPaletteOpen]);

  useEffect(() => {
    if (isPaletteOpen) {
      setPaletteQuery('');
      setSelectedIndex(0);
      setTimeout(() => paletteInputRef.current?.focus(), 20);
    }
  }, [isPaletteOpen]);

  // Close dropdowns on outside click
  useEffect(() => {
    const onOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setIsNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setIsProfileOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  // Build grouped command palette results
  const groupedResults = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();

    const memberItems = members
      .filter(m =>
        !q ||
        (m.name || '').toLowerCase().includes(q) ||
        (m.position || '').toLowerCase().includes(q) ||
        (m.department || '').toLowerCase().includes(q)
      )
      .slice(0, 5)
      .map(m => ({
        id: `member-${m._id || m.id || m.name}`,
        group: 'Members',
        icon: Users,
        title: m.name,
        subtitle: `${m.position || 'Member'} • ${m.organization || activeOrg}`,
        action: () => {
          onSelectMemberForLetter(m);
          if (m.organization) onSwitchOrg(m.organization);
          onNavigateView('team_management');
        }
      }));

    const letterItems = members
      .filter(m =>
        !q ||
        (m.name || '').toLowerCase().includes(q) ||
        (m.letterRefId || '').toLowerCase().includes(q) ||
        'offer letter joining'.includes(q)
      )
      .slice(0, 4)
      .map(m => ({
        id: `letter-${m._id || m.id || m.name}`,
        group: 'Letters',
        icon: FileText,
        title: `${m.name} — Offer Letter`,
        subtitle: m.letterRefId ? `Ref: ${m.letterRefId}` : `${m.position || 'Appointment Letter'}`,
        action: () => {
          onSelectMemberForLetter(m);
          if (m.organization) onSwitchOrg(m.organization);
          onNavigateView('letter_studio');
        }
      }));

    const certItems = certificates
      .filter(c =>
        !q ||
        (c.recipientName || c.name || '').toLowerCase().includes(q) ||
        (c.certificateId || c.id || '').toLowerCase().includes(q) ||
        (c.eventName || '').toLowerCase().includes(q)
      )
      .slice(0, 4)
      .map(c => ({
        id: `cert-${c.certificateId || c.id || c.recipientName}`,
        group: 'Certificates',
        icon: Award,
        title: c.recipientName || c.name || 'Certificate',
        subtitle: `${c.eventName || 'Verified Credential'} • ${c.certificateId || c.id || ''}`,
        action: () => onNavigateView('certificate_studio')
      }));

    const queryItems = [
      {
        id: 'query-hub',
        group: 'Queries',
        icon: MessageSquare,
        title: 'Open Club Queries & Helpdesk',
        subtitle: 'View and respond to chapter discussions',
        action: () => onOpenQueries()
      }
    ].filter(item => !q || item.title.toLowerCase().includes(q) || 'helpdesk query support'.includes(q));

    return [
      { group: 'Members', items: memberItems },
      { group: 'Letters', items: letterItems },
      { group: 'Certificates', items: certItems },
      { group: 'Queries', items: queryItems }
    ].filter(g => g.items.length > 0);
  }, [paletteQuery, members, certificates, activeOrg, onSelectMemberForLetter, onSwitchOrg, onNavigateView, onOpenQueries]);

  const flatItems = useMemo(
    () => groupedResults.flatMap(g => g.items),
    [groupedResults]
  );

  const handlePaletteKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (flatItems.length ? (prev + 1) % flatItems.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (flatItems.length ? (prev - 1 + flatItems.length) % flatItems.length : 0));
    } else if (e.key === 'Enter' && flatItems[selectedIndex]) {
      e.preventDefault();
      flatItems[selectedIndex].action();
      setIsPaletteOpen(false);
    }
  };

  // Sample contextual notifications derived from real state
  const notifications = useMemo(() => {
    const list = [];
    if (!dbConnected) {
      list.push({
        id: 'db-offline',
        title: 'Cloud Sync Offline',
        desc: 'Working from local cache. Click Sync in sidebar to reconnect.',
        action: () => onNavigateView('dashboard')
      });
    }
    const pendingCerts = certificates.filter(c => !c.emailed && !c.emailSent).length;
    if (pendingCerts > 0) {
      list.push({
        id: 'certs-pending',
        title: `${pendingCerts} certificate(s) awaiting email`,
        desc: 'Open Email Dispatch to send credentials.',
        action: () => onOpenEmailDispatch()
      });
    }
    list.push({
      id: 'queries-check',
      title: 'Club Queries Desk',
      desc: 'Review active member questions and tickets.',
      action: () => onOpenQueries()
    });
    return list;
  }, [dbConnected, certificates, onNavigateView, onOpenEmailDispatch, onOpenQueries]);

  const avatarSrc =
    currentUser?.avatar ||
    `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(currentUser?.displayName || currentUser?.username || 'User')}`;

  return (
    <>
      <header className="cq-topbar no-print">
        {/* Left: Mobile Menu + Breadcrumb / Page Title */}
        <div className="cq-topbar-left">
          <button
            type="button"
            className="cq-mobile-menu-btn"
            onClick={onOpenMobileDrawer}
            aria-label="Open navigation menu"
            title="Open navigation menu"
          >
            <Menu size={18} />
          </button>

          <nav className="cq-breadcrumb" aria-label="Breadcrumb">
            <span className="cq-breadcrumb-chapter">{activeClub?.shortName || activeOrg}</span>
            <span className="cq-breadcrumb-sep" aria-hidden="true">/</span>
            <h1 className="cq-page-title">{VIEW_LABELS[currentView] || 'Dashboard'}</h1>
          </nav>
        </div>

        {/* Center: Command Palette Search Trigger */}
        <div className="cq-topbar-center">
          <button
            type="button"
            className="cq-search-trigger"
            onClick={() => setIsPaletteOpen(true)}
            aria-label={`Search members, certificates, letters, and queries (${shortcutLabel})`}
            title={`Quick Search (${shortcutLabel})`}
          >
            <span className="cq-search-trigger-left">
              <Search size={15} />
              <span className="cq-search-placeholder">Search members, letters, certs...</span>
            </span>
            <kbd className="cq-kbd-shortcut">{shortcutLabel}</kbd>
          </button>
        </div>

        {/* Right: Primary CTA + Icon Controls + Profile Dropdown */}
        <div className="cq-topbar-right">
          {canAddMember && (
            <button
              type="button"
              className="cq-primary-cta"
              onClick={onOpenAddMember}
              aria-label="Add Member"
              title="Add a new chapter member"
            >
              <Plus size={16} />
              <span>Add Member</span>
            </button>
          )}

          {/* Theme Toggle */}
          <button
            type="button"
            className="cq-icon-btn"
            onClick={onToggleTheme}
            aria-label={`Switch to ${appTheme === 'dark' ? 'Light' : 'Dark'} mode`}
            title={`Switch to ${appTheme === 'dark' ? 'Light' : 'Dark'} mode`}
          >
            {appTheme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>

          {/* Notifications Dropdown */}
          <div className="cq-dropdown-wrap" ref={notifRef}>
            <button
              type="button"
              className="cq-icon-btn"
              onClick={() => setIsNotifOpen(prev => !prev)}
              aria-label={`Notifications (${notifications.length} unread)`}
              aria-expanded={isNotifOpen}
              title="Notifications"
            >
              <Bell size={17} />
              {notifications.length > 0 && (
                <span className="cq-notif-badge">{notifications.length}</span>
              )}
            </button>

            {isNotifOpen && (
              <div className="cq-dropdown-panel" role="menu" aria-label="Notifications">
                <div className="cq-dropdown-header">
                  <span className="cq-dropdown-title">Notifications</span>
                  <span className="cq-dropdown-sub">{notifications.length} items</span>
                </div>
                <div className="cq-notif-list">
                  {notifications.map(n => (
                    <button
                      key={n.id}
                      type="button"
                      className="cq-notif-item"
                      onClick={() => {
                        n.action();
                        setIsNotifOpen(false);
                      }}
                    >
                      <span className="cq-notif-item-title">{n.title}</span>
                      <span className="cq-notif-item-desc">{n.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Messages / Email Dispatch or QR Verify */}
          {canAddMember ? (
            <button
              type="button"
              className="cq-icon-btn"
              onClick={onOpenEmailDispatch}
              aria-label="Messages and Email Dispatch"
              title="Email Dispatch & Messages"
            >
              <Mail size={17} />
            </button>
          ) : (
            <button
              type="button"
              className="cq-icon-btn"
              onClick={onOpenPublicVerify}
              aria-label="Verify Certificate Credential"
              title="Verify QR Credential"
            >
              <QrCode size={17} />
            </button>
          )}

          {/* Profile Dropdown */}
          <div className="cq-dropdown-wrap" ref={profileRef}>
            <button
              type="button"
              className="cq-profile-trigger"
              onClick={() => setIsProfileOpen(prev => !prev)}
              aria-label="Account menu"
              aria-expanded={isProfileOpen}
              title={`${currentUser?.displayName || currentUser?.username || 'Account'} • ${rolePerspectiveBadge?.title}`}
            >
              <img src={avatarSrc} alt="User avatar" className="cq-profile-avatar" />
              <ChevronDown size={14} style={{ color: 'var(--color-text-muted)' }} />
            </button>

            {isProfileOpen && (
              <div className="cq-dropdown-panel is-profile" role="menu" aria-label="User profile menu">
                <div className="cq-dropdown-header" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
                  <span className="cq-dropdown-title">
                    {currentUser?.displayName || currentUser?.username || 'User'}
                  </span>
                  <span className="cq-dropdown-sub">
                    {rolePerspectiveBadge?.title} • {activeClub?.shortName}
                  </span>
                </div>
                <div className="cq-profile-menu-list">
                  <button
                    type="button"
                    className="cq-profile-menu-item"
                    onClick={() => {
                      setIsProfileOpen(false);
                      onOpenProfileModal();
                    }}
                  >
                    <User size={15} />
                    <span>Profile &amp; Avatar</span>
                  </button>
                  <button
                    type="button"
                    className="cq-profile-menu-item is-danger"
                    onClick={() => {
                      setIsProfileOpen(false);
                      onLogout();
                    }}
                  >
                    <LogOut size={15} />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Command Palette Modal */}
      {isPaletteOpen && (
        <div
          className="cq-palette-overlay no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Global Command Palette"
          onClick={() => setIsPaletteOpen(false)}
        >
          <div className="cq-palette-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="cq-palette-input-row">
              <Search size={18} style={{ color: 'var(--color-text-muted)', flexShrink: 0 }} />
              <input
                ref={paletteInputRef}
                type="text"
                className="cq-palette-input"
                placeholder="Search members, certificates, letters, or queries..."
                value={paletteQuery}
                onChange={(e) => {
                  setPaletteQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={handlePaletteKeyDown}
              />
              <button
                type="button"
                className="cq-icon-btn"
                style={{ width: 28, height: 28 }}
                onClick={() => setIsPaletteOpen(false)}
                aria-label="Close search"
              >
                <X size={15} />
              </button>
            </div>

            <div className="cq-palette-results">
              {groupedResults.length > 0 ? (
                groupedResults.map((group) => (
                  <div key={group.group} className="cq-palette-group">
                    <div className="cq-palette-group-title">{group.group}</div>
                    {group.items.map((item) => {
                      const flatIdx = flatItems.findIndex(f => f.id === item.id);
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`cq-palette-item ${flatIdx === selectedIndex ? 'is-selected' : ''}`}
                          onMouseEnter={() => setSelectedIndex(flatIdx)}
                          onClick={() => {
                            item.action();
                            setIsPaletteOpen(false);
                          }}
                        >
                          <span className="cq-palette-item-left">
                            <Icon size={16} style={{ color: 'var(--chapter-accent)', flexShrink: 0 }} />
                            <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                              <span className="cq-palette-item-title">{item.title}</span>
                              <span className="cq-palette-item-sub">{item.subtitle}</span>
                            </span>
                          </span>
                          <CornerDownLeft size={14} style={{ color: 'var(--color-text-muted)', flexShrink: 0 }} />
                        </button>
                      );
                    })}
                  </div>
                ))
              ) : (
                <div className="cq-palette-empty">
                  No results found for "{paletteQuery}".
                </div>
              )}
            </div>

            <div className="cq-palette-footer">
              <span>↑↓ to navigate • Enter to open • Esc to close</span>
              <span>The Club Query</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default TopBar;

import React, { useState, useMemo } from 'react';
import { CLUB_CONFIGS } from '../data/teamData';
import { Search, Plus, AlertTriangle, GitMerge, ArrowRight, Check, Users } from 'lucide-react';
import { Button, Badge, Modal, EmptyState } from './ui';

const ROW_HEIGHT = 104;
const VIEWPORT_HEIGHT = 520;

export default function TeamRosterGrid({
  members = [],
  selectedMember,
  onSelectMember,
  onOpenAddMemberModal,
  onOpenPromoteModal,
  onDeleteMember,
  onMergeDuplicates,
  activeOrg = 'AWS_SBG',
  currentUser = null
}) {
  const [selectedDept, setSelectedDept] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [scrollTop, setScrollTop] = useState(0);
  const [isMergeOpen, setIsMergeOpen] = useState(false);

  const activeClub = CLUB_CONFIGS[activeOrg] || CLUB_CONFIGS.AWS_SBG;
  const isAWS = activeOrg === 'AWS_SBG';

  const canPromote = Boolean(
    currentUser && (
      currentUser.role === 'SUPER_ADMIN' ||
      currentUser.role === 'ORGANIZER' ||
      currentUser.role === 'CO_LEAD' ||
      currentUser.role === 'ADMIN' ||
      currentUser.username?.toLowerCase().includes('organizer') ||
      currentUser.username?.toLowerCase().includes('lead') ||
      currentUser.username?.toLowerCase().includes('admin')
    )
  );

  const orgMembers = useMemo(
    () => members.filter(m => !m.organization || m.organization === activeOrg),
    [members, activeOrg]
  );

  // Detect duplicate members (same name + chapter OR same non-empty email)
  const duplicateGroups = useMemo(() => {
    const byName = new Map();
    const byEmail = new Map();
    const groups = [];
    const seenIds = new Set();

    orgMembers.forEach((m, idx) => {
      const keyName = `${(m.name || '').trim().toLowerCase()}::${m.organization || activeOrg}`;
      const keyEmail = (m.email || '').trim().toLowerCase();
      if (keyName) {
        if (!byName.has(keyName)) byName.set(keyName, []);
        byName.get(keyName).push({ m, idx });
      }
      if (keyEmail) {
        if (!byEmail.has(keyEmail)) byEmail.set(keyEmail, []);
        byEmail.get(keyEmail).push({ m, idx });
      }
    });

    const addGroup = (reason, list) => {
      if (list.length < 2) return;
      const sig = list.map(x => x.m._id || x.m.id || x.idx).sort().join(',');
      if (seenIds.has(sig)) return;
      seenIds.add(sig);
      groups.push({ reason, items: list.map(x => x.m) });
    };

    byName.forEach((list) => addGroup('Same name in chapter', list));
    byEmail.forEach((list) => addGroup('Same email address', list));
    return groups;
  }, [orgMembers, activeOrg]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orgMembers.filter(member => {
      const matchesDept = selectedDept === 'All' || member.department === selectedDept;
      const matchesSearch = !q ||
        (member.name || '').toLowerCase().includes(q) ||
        (member.designation || '').toLowerCase().includes(q) ||
        (member.department || '').toLowerCase().includes(q) ||
        (member.roleType || '').toLowerCase().includes(q) ||
        (member.email || '').toLowerCase().includes(q);
      return matchesDept && matchesSearch;
    });
  }, [orgMembers, selectedDept, searchQuery]);

  const getDeptColor = (dept) => {
    switch (dept) {
      case 'Executive Leadership':
      case 'Core Leadership': return isAWS ? '#d97706' : '#0284c7';
      case 'Event Management':
      case 'Outreach & Event Operations': return '#10b981';
      case 'Technical Team':
      case 'Robotics & IoT Wing': return '#d97706';
      case 'Designing Team':
      case 'Creative & Media Wing': return '#8b5cf6';
      case 'Social Media + HOST':
      case 'AI & Machine Learning Wing': return '#06b6d4';
      case 'Outreach and PR':
      case 'Web & App Development': return '#3b82f6';
      case 'Community Partner':
      case 'Cyber Security & CP Wing': return '#ec4899';
      case 'Faculty Mentors':
      case 'Advisory & Mentors': return '#f97316';
      default: return 'var(--chapter-accent)';
    }
  };

  const departmentsList = activeClub.departments || ['All'];

  // Virtualization window for 100+ members
  const shouldVirtualize = filteredMembers.length > 40;
  const totalHeight = filteredMembers.length * ROW_HEIGHT;
  const startIdx = shouldVirtualize ? Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - 2) : 0;
  const visibleCount = shouldVirtualize ? Math.ceil(VIEWPORT_HEIGHT / ROW_HEIGHT) + 5 : filteredMembers.length;
  const visibleMembers = filteredMembers.slice(startIdx, startIdx + visibleCount);

  const handleMergeGroup = (group) => {
    const [primary, ...rest] = group.items;
    if (onMergeDuplicates) {
      onMergeDuplicates(primary, rest);
    } else if (onDeleteMember) {
      rest.forEach(dup => onDeleteMember(dup));
    }
  };

  return (
    <div className="cq-roster-panel">
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 'var(--text-base)', fontWeight: 700, color: 'var(--color-text)' }}>
            Roster
          </h2>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
            {filteredMembers.length} in {activeClub.shortName}
          </span>
        </div>

        {onOpenAddMemberModal && (
          <Button variant="secondary" size="sm" onClick={onOpenAddMemberModal}>
            <Plus size={14} />
            Add
          </Button>
        )}
      </div>

      {/* Duplicate Warning Banner */}
      {duplicateGroups.length > 0 && (
        <div className="cq-dup-banner">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <AlertTriangle size={14} />
            {duplicateGroups.length} duplicate group(s)
          </span>
          <Button variant="secondary" size="sm" onClick={() => setIsMergeOpen(true)}>
            <GitMerge size={13} />
            Merge duplicates
          </Button>
        </div>
      )}

      {/* Search */}
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <Search size={14} style={{ position: 'absolute', left: 10, color: 'var(--color-text-muted)' }} />
        <input
          type="text"
          placeholder={`Search ${activeClub.shortName} members...`}
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setScrollTop(0);
          }}
          className="cq-field-input"
          style={{ width: '100%', paddingLeft: 32, height: 34, fontSize: 'var(--text-xs)' }}
          aria-label="Search roster members"
        />
      </div>

      {/* Filter Chips */}
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
        {departmentsList.map((dept) => {
          const count = dept === 'All'
            ? orgMembers.length
            : orgMembers.filter(m => m.department === dept).length;
          const isActive = selectedDept === dept;
          return (
            <button
              type="button"
              key={dept}
              onClick={() => {
                setSelectedDept(dept);
                setScrollTop(0);
              }}
              className={`cq-btn cq-btn-sm ${isActive ? 'cq-btn-primary' : 'cq-btn-secondary'}`}
              style={{ flexShrink: 0, height: 28, padding: '0 10px' }}
            >
              <span>{dept}</span>
              <span style={{ opacity: 0.8 }}>({count})</span>
            </button>
          );
        })}
      </div>

      {/* Virtualized Member List */}
      <div
        style={{
          height: shouldVirtualize ? VIEWPORT_HEIGHT : 'auto',
          maxHeight: 560,
          overflowY: 'auto',
          position: 'relative'
        }}
        onScroll={(e) => shouldVirtualize && setScrollTop(e.currentTarget.scrollTop)}
      >
        {filteredMembers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No matching members"
            description="Try clearing your search or switching department filter."
          />
        ) : (
          <div
            style={{
              height: shouldVirtualize ? totalHeight : 'auto',
              position: 'relative',
              display: shouldVirtualize ? 'block' : 'flex',
              flexDirection: 'column',
              gap: 8
            }}
          >
            {visibleMembers.map((member, i) => {
              const absoluteIdx = startIdx + i;
              const isSelected = selectedMember && (
                (selectedMember._id && member._id && selectedMember._id === member._id) ||
                (selectedMember.id && member.id && selectedMember.id === member.id) ||
                (selectedMember.name && member.name && selectedMember.name.trim().toLowerCase() === member.name.trim().toLowerCase())
              );
              const isGeneral = member.roleType === 'General Member';
              const roleLabel = member.isCoLead
                ? 'Assoc Coord'
                : member.roleType || 'Core Member';

              const subtext = [
                member.semester && member.semester !== 'Faculty' ? `Sem ${member.semester}` : null,
                member.branch || 'B.Tech CSE'
              ].filter(Boolean).join(' · ');

              return (
                <div
                  key={member._id || member.id || `${member.name}-${absoluteIdx}`}
                  className={`cq-roster-card ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => onSelectMember(member)}
                  style={{
                    borderLeftColor: getDeptColor(member.department),
                    ...(shouldVirtualize
                      ? {
                          position: 'absolute',
                          top: absoluteIdx * ROW_HEIGHT,
                          left: 0,
                          right: 0,
                          height: ROW_HEIGHT - 8
                        }
                      : {})
                  }}
                >
                  <p className="cq-roster-card-name">{member.name}</p>
                  <p className="cq-roster-card-sub">{subtext}</p>

                  <div className="cq-roster-card-bottom">
                    <Badge tone={isSelected ? 'chapter' : 'neutral'}>{roleLabel}</Badge>

                    {canPromote && onOpenPromoteModal && isGeneral ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        style={{ height: 26, padding: '0 8px' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenPromoteModal(member);
                        }}
                      >
                        Promote
                      </Button>
                    ) : (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: 'var(--text-xs)',
                          fontWeight: 600,
                          color: isSelected ? 'var(--chapter-accent)' : 'var(--color-text-muted)'
                        }}
                      >
                        {isSelected ? <><Check size={13} /> Viewing</> : <>Letter <ArrowRight size={13} /></>}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Merge Duplicates Modal */}
      <Modal
        isOpen={isMergeOpen}
        onClose={() => setIsMergeOpen(false)}
        title="Merge Duplicate Members"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
            Review detected duplicates below. Merging keeps the primary record and removes extra copies cleanly without silent deletion.
          </p>
          {duplicateGroups.map((group, idx) => (
            <div
              key={idx}
              style={{
                padding: 12,
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--color-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>
                  {group.items[0]?.name} ({group.items.length} records)
                </div>
                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                  {group.reason} • {group.items[0]?.email || 'No email'}
                </div>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  handleMergeGroup(group);
                  if (duplicateGroups.length <= 1) setIsMergeOpen(false);
                }}
              >
                Merge
              </Button>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}

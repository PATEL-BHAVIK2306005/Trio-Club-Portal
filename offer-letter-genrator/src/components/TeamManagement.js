import React, { useState, useMemo, useRef } from 'react';
import { CLUB_CONFIGS } from '../data/teamData';
import ManageDepartmentsModal from './ManageDepartmentsModal';
import {
  Search,
  Plus,
  Download,
  RefreshCw,
  Trash2,
  Edit,
  Star,
  FileText,
  LayoutGrid,
  Table as TableIcon,
  Building,
  Users,
  MoreVertical,
  Copy,
  GitMerge,
  Upload,
  Bookmark
} from 'lucide-react';
import {
  Button,
  Card,
  Badge,
  Modal,
  EmptyState,
  ConfirmDialog,
  DropdownMenu,
  useToast
} from './ui';
import {
  computeRosterKpis,
  findDuplicateMemberGroups,
  parseAndValidateRosterCsv,
  isLeadershipMember
} from '../utils/rosterClassification';
import { recordMemberHistory } from '../services/membersService';
import './TeamManagement.css';

export const OFFICIAL_ROLES = [
  'Organizer',
  'Associate Coordinator',
  'Executive Secretary',
  'Treasurer & Finance Head',
  'Technical Lead & Architect',
  'Creative & Media Director',
  'Outreach & PR Head',
  'Core Team Member',
  'Club Head',
  'University Event + Club Coordinator',
  'Auditor & Compliance Officer',
  'Advisor',
  'Admin',
  'General Member',
  'Faculty Mentor'
];

export default function TeamManagement({
  members = [],
  activeOrg = 'AWS_SBG',
  departments = [],
  currentUser = null,
  onAddDepartment,
  onDeleteDepartment,
  onSelectMemberForLetter,
  onOpenAddMemberModal,
  onOpenBulkAddModal,
  onOpenEditMemberModal,
  onOpenPromoteModal,
  onDeleteMember,
  onBulkDeleteMembers,
  onOpenBatchModal,
  onSyncDatabase,
  isSavingToDb = false
}) {
  const { addToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('All');
  const [selectedRole, setSelectedRole] = useState('All');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'grid'
  const [selectedIds, setSelectedIds] = useState([]);
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const [isDeptModalOpen, setIsDeptModalOpen] = useState(false);
  const [isMergeModalOpen, setIsMergeModalOpen] = useState(false);
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [csvPreview, setCsvPreview] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isBulkDeleteConfirmOpen, setIsBulkDeleteConfirmOpen] = useState(false);
  const [savedFilters, setSavedFilters] = useState(() => {
    try {
      const raw = localStorage.getItem('tcq_roster_saved_filters');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const csvInputRef = useRef(null);
  const activeClub = CLUB_CONFIGS[activeOrg] || CLUB_CONFIGS.AWS_SBG;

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

  const departmentsList = useMemo(
    () => (departments && departments.length > 0 ? departments : (activeClub.departments || ['All'])),
    [departments, activeClub]
  );

  const kpis = useMemo(
    () => computeRosterKpis(orgMembers, departmentsList),
    [orgMembers, departmentsList]
  );

  const duplicateGroups = useMemo(
    () => findDuplicateMemberGroups(orgMembers),
    [orgMembers]
  );

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orgMembers.filter(member => {
      const matchesDept = selectedDept === 'All' || member.department === selectedDept;
      const matchesRole = selectedRole === 'All' || member.roleType === selectedRole;
      const matchesSearch = !q ||
        (member.name || '').toLowerCase().includes(q) ||
        (member.designation || '').toLowerCase().includes(q) ||
        (member.department || '').toLowerCase().includes(q) ||
        (member.letterRefId || '').toLowerCase().includes(q) ||
        (member.email || '').toLowerCase().includes(q) ||
        (member.branch || '').toLowerCase().includes(q);
      return matchesDept && matchesRole && matchesSearch;
    });
  }, [orgMembers, selectedDept, selectedRole, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredMembers.length / pageSize));
  const pagedMembers = filteredMembers.slice((page - 1) * pageSize, page * pageSize);

  const getMemberKey = (m) => m._id || m.id || m.name;

  const handleToggleSelect = (key) => {
    setSelectedIds(prev => (prev.includes(key) ? prev.filter(x => x !== key) : [...prev, key]));
  };

  const handleSelectAllVisible = () => {
    const visibleKeys = pagedMembers.map(getMemberKey);
    const allSelected = visibleKeys.length > 0 && visibleKeys.every(k => selectedIds.includes(k));
    if (allSelected) {
      setSelectedIds(prev => prev.filter(k => !visibleKeys.includes(k)));
    } else {
      setSelectedIds(prev => Array.from(new Set([...prev, ...visibleKeys])));
    }
  };

  const handleCopyRef = (refId) => {
    if (!refId) return;
    navigator.clipboard?.writeText(refId);
    addToast(`Copied Ref ID: ${refId}`, 'info');
  };

  const handleExportCsv = (listToExport = filteredMembers) => {
    const headers = ['Name', 'Email', 'Department', 'Role', 'Designation', 'Branch', 'Semester', 'RefID'];
    const rows = listToExport.map(m => [
      m.name || '',
      m.email || '',
      m.department || '',
      m.roleType || 'General Member',
      m.designation || '',
      m.branch || '',
      m.semester || '',
      m.letterRefId || ''
    ].map(val => `"${String(val).replace(/"/g, '""')}"`).join(','));

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeOrg}_roster_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    addToast(`Exported ${listToExport.length} members to CSV`, 'success');
  };

  const handleSaveCurrentFilter = () => {
    const preset = {
      id: Date.now(),
      label: `${selectedDept} • ${selectedRole}${searchQuery ? ` • "${searchQuery}"` : ''}`,
      dept: selectedDept,
      role: selectedRole,
      search: searchQuery
    };
    const next = [preset, ...savedFilters].slice(0, 5);
    setSavedFilters(next);
    try {
      localStorage.setItem('tcq_roster_saved_filters', JSON.stringify(next));
    } catch {}
    addToast('Filter preset saved', 'success');
  };

  const handleCsvFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const parsed = parseAndValidateRosterCsv(text, activeOrg);
    setCsvPreview({ fileName: file.name, ...parsed });
    setIsCsvModalOpen(true);
  };

  const handleMergeGroup = async (group) => {
    const [primary, ...duplicates] = group.items;
    if (!primary || duplicates.length === 0) return;

    await recordMemberHistory(
      primary._id || primary.id || primary.name,
      'merged_duplicates',
      { mergedIds: duplicates.map(d => d._id || d.id || d.name), reason: group.reason },
      currentUser?.id || null
    );

    duplicates.forEach(d => onDeleteMember && onDeleteMember(d));
    addToast(`Merged ${duplicates.length} duplicate record(s) into ${primary.name}`, 'success');
    if (duplicateGroups.length <= 1) setIsMergeModalOpen(false);
  };

  const selectedMembersList = orgMembers.filter(m => selectedIds.includes(getMemberKey(m)));

  return (
    <div className="cq-tm-shell">
      {/* KPI Row */}
      <div className="cq-tm-kpis">
        <Card className="cq-tm-kpi-card">
          <span className="cq-tm-kpi-label">Total Members</span>
          <span className="cq-tm-kpi-val">{kpis.total}</span>
        </Card>
        <Card className="cq-tm-kpi-card">
          <span className="cq-tm-kpi-label">Departments</span>
          <span className="cq-tm-kpi-val">{kpis.departments}</span>
        </Card>
        <Card className="cq-tm-kpi-card">
          <span className="cq-tm-kpi-label">Leadership</span>
          <span className="cq-tm-kpi-val">{kpis.leadership}</span>
        </Card>
        <Card className="cq-tm-kpi-card">
          <span className="cq-tm-kpi-label">General Members</span>
          <span className="cq-tm-kpi-val">{kpis.generalMembers}</span>
        </Card>
      </div>

      {/* Duplicate Detection Banner */}
      {duplicateGroups.length > 0 && (
        <div className="cq-dup-banner">
          <span>
            {duplicateGroups.length} potential duplicate group(s) detected (fuzzy name / email / enrollment).
          </span>
          <Button variant="secondary" size="sm" onClick={() => setIsMergeModalOpen(true)}>
            <GitMerge size={14} /> Review &amp; Merge
          </Button>
        </div>
      )}

      {/* Single Aligned Toolbar */}
      <div className="cq-tm-toolbar">
        <div className="cq-tm-filters">
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Search size={14} style={{ position: 'absolute', left: 10, color: 'var(--color-text-muted)' }} />
            <input
              type="text"
              className="cq-field-input"
              style={{ height: 34, paddingLeft: 32, width: 220 }}
              placeholder="Search name, email, ref..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
              aria-label="Search roster"
            />
          </div>

          <select
            className="cq-tb-select"
            style={{ height: 34 }}
            value={selectedDept}
            onChange={(e) => { setSelectedDept(e.target.value); setPage(1); }}
            aria-label="Filter by department"
          >
            {departmentsList.map(d => (
              <option key={d} value={d}>{d === 'All' ? 'All Departments' : d}</option>
            ))}
          </select>

          <select
            className="cq-tb-select"
            style={{ height: 34 }}
            value={selectedRole}
            onChange={(e) => { setSelectedRole(e.target.value); setPage(1); }}
            aria-label="Filter by role"
          >
            <option value="All">All Roles</option>
            {OFFICIAL_ROLES.map(r => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>

          <Button variant="ghost" size="sm" onClick={handleSaveCurrentFilter} title="Save current filter preset">
            <Bookmark size={14} /> Save Filter
          </Button>
        </div>

        <div className="cq-tm-actions">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setViewMode(m => (m === 'table' ? 'grid' : 'table'))}
            aria-label="Toggle table or grid view"
          >
            {viewMode === 'table' ? <LayoutGrid size={14} /> : <TableIcon size={14} />}
          </Button>

          {onOpenAddMemberModal && (
            <Button variant="primary" size="md" onClick={onOpenAddMemberModal}>
              <Plus size={15} /> Add Member
            </Button>
          )}

          <input
            ref={csvInputRef}
            type="file"
            accept=".csv"
            style={{ display: 'none' }}
            onChange={handleCsvFileChange}
          />

          <DropdownMenu
            trigger={
              <Button variant="secondary" size="md" aria-label="More roster actions">
                More <MoreVertical size={15} />
              </Button>
            }
            items={[
              { id: 'bulk-add', label: 'Bulk Add Members', icon: Users, onClick: () => onOpenBulkAddModal && onOpenBulkAddModal() },
              { id: 'csv-import', label: 'Import CSV (Dry-Run)', icon: Upload, onClick: () => csvInputRef.current?.click() },
              { id: 'export-csv', label: 'Export CSV', icon: Download, onClick: () => handleExportCsv(filteredMembers) },
              { id: 'manage-depts', label: 'Manage Departments', icon: Building, onClick: () => setIsDeptModalOpen(true) },
              { id: 'sync-db', label: isSavingToDb ? 'Syncing...' : 'Sync Cloud DB', icon: RefreshCw, onClick: () => onSyncDatabase && onSyncDatabase(false) }
            ]}
          />
        </div>
      </div>

      {/* Saved Filter Chips */}
      {savedFilters.length > 0 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>Saved:</span>
          {savedFilters.map(f => (
            <Button
              key={f.id}
              variant="secondary"
              size="sm"
              style={{ height: 26, fontSize: 12 }}
              onClick={() => {
                setSelectedDept(f.dept);
                setSelectedRole(f.role);
                setSearchQuery(f.search);
              }}
            >
              {f.label}
            </Button>
          ))}
        </div>
      )}

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="cq-tm-bulk-bar">
          <span style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
            {selectedIds.length} member(s) selected
          </span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button variant="secondary" size="sm" onClick={() => handleExportCsv(selectedMembersList)}>
              <Download size={14} /> Export Selected
            </Button>
            {onOpenBatchModal && (
              <Button variant="secondary" size="sm" onClick={onOpenBatchModal}>
                <FileText size={14} /> Send / Batch Letters
              </Button>
            )}
            {onBulkDeleteMembers && (
              <Button variant="danger" size="sm" onClick={() => setIsBulkDeleteConfirmOpen(true)}>
                <Trash2 size={14} /> Delete Selected
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => setSelectedIds([])}>Clear</Button>
          </div>
        </div>
      )}

      {/* Table or Grid */}
      {filteredMembers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No members match your filters"
          description="Clear search or department filters, or add a new member to this chapter."
          action={onOpenAddMemberModal && <Button variant="primary" size="sm" onClick={onOpenAddMemberModal}>Add Member</Button>}
        />
      ) : viewMode === 'table' ? (
        <div className="cq-table-wrap">
          <table className="cq-table">
            <thead>
              <tr>
                <th style={{ width: 38 }}>
                  <input
                    type="checkbox"
                    aria-label="Select all visible members"
                    checked={pagedMembers.length > 0 && pagedMembers.every(m => selectedIds.includes(getMemberKey(m)))}
                    onChange={handleSelectAllVisible}
                  />
                </th>
                <th>Member</th>
                <th>Department</th>
                <th>Role</th>
                <th>Designation</th>
                <th>Ref ID</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pagedMembers.map((m, idx) => {
                const key = getMemberKey(m);
                const leadership = isLeadershipMember(m);
                return (
                  <tr key={key || idx}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Select ${m.name}`}
                        checked={selectedIds.includes(key)}
                        onChange={() => handleToggleSelect(key)}
                      />
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{m.name}</div>
                      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                        {m.semester && m.semester !== 'Faculty' ? `Sem ${m.semester} · ` : ''}{m.branch || 'B.Tech CSE'}
                      </div>
                    </td>
                    <td>{m.department || 'General'}</td>
                    <td>
                      <Badge tone={leadership ? 'chapter' : 'neutral'}>
                        {m.roleType || 'General Member'}
                      </Badge>
                    </td>
                    <td>
                      <span className="cq-tm-desig-clamp" title={m.designation || ''}>
                        {m.designation || '—'}
                      </span>
                    </td>
                    <td>
                      {m.letterRefId ? (
                        <button
                          type="button"
                          className="cq-ref-chip"
                          onClick={() => handleCopyRef(m.letterRefId)}
                          title="Copy Reference ID"
                        >
                          <span>{m.letterRefId}</span>
                          <Copy size={11} />
                        </button>
                      ) : '—'}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <DropdownMenu
                        trigger={
                          <Button variant="ghost" size="sm" aria-label={`Actions for ${m.name}`}>
                            <MoreVertical size={15} />
                          </Button>
                        }
                        items={[
                          canPromote && onOpenPromoteModal ? {
                            id: 'elevate',
                            label: 'Elevate / Promote',
                            icon: Star,
                            onClick: () => onOpenPromoteModal(m)
                          } : null,
                          onSelectMemberForLetter ? {
                            id: 'letter',
                            label: 'Open Letter',
                            icon: FileText,
                            onClick: () => onSelectMemberForLetter(m)
                          } : null,
                          onOpenEditMemberModal ? {
                            id: 'edit',
                            label: 'Edit Member',
                            icon: Edit,
                            onClick: () => onOpenEditMemberModal(m)
                          } : null,
                          onDeleteMember ? {
                            id: 'delete',
                            label: 'Delete Member',
                            icon: Trash2,
                            danger: true,
                            onClick: () => setDeleteTarget(m)
                          } : null
                        ].filter(Boolean)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="cq-tm-grid">
          {pagedMembers.map((m, idx) => {
            const leadership = isLeadershipMember(m);
            return (
              <Card key={getMemberKey(m) || idx} className="cq-tm-member-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 'var(--text-base)' }}>{m.name}</div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                      {m.semester && m.semester !== 'Faculty' ? `Sem ${m.semester} · ` : ''}{m.branch || 'B.Tech CSE'}
                    </div>
                  </div>
                  <Badge tone={leadership ? 'chapter' : 'neutral'}>{m.roleType || 'General Member'}</Badge>
                </div>
                <div className="cq-tm-desig-clamp" title={m.designation || ''}>
                  {m.designation || m.department || 'General'}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 8 }}>
                  <Button variant="secondary" size="sm" onClick={() => onSelectMemberForLetter && onSelectMemberForLetter(m)}>
                    <FileText size={13} /> Letter
                  </Button>
                  {onOpenEditMemberModal && (
                    <Button variant="ghost" size="sm" onClick={() => onOpenEditMemberModal(m)}>
                      <Edit size={13} /> Edit
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
          <span>Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filteredMembers.length)} of {filteredMembers.length}</span>
          <div style={{ display: 'flex', gap: 6 }}>
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</Button>
            <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        </div>
      )}

      {/* Manage Departments Modal */}
      <ManageDepartmentsModal
        isOpen={isDeptModalOpen}
        onClose={() => setIsDeptModalOpen(false)}
        departments={departmentsList}
        onAddDepartment={onAddDepartment}
        onDeleteDepartment={onDeleteDepartment}
        activeOrg={activeOrg}
      />

      {/* Merge Duplicates Modal */}
      <Modal isOpen={isMergeModalOpen} onClose={() => setIsMergeModalOpen(false)} title="Merge Duplicate Members">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
            Side-by-side duplicate resolution. Merging preserves history in member_history and never deletes silently.
          </p>
          {duplicateGroups.map((g, i) => (
            <Card key={i} style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>
                  {g.items.map(x => x.name).join(' ↔ ')}
                </div>
                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                  {g.reason} • {g.items[0]?.email || 'No email'}
                </div>
              </div>
              <Button variant="primary" size="sm" onClick={() => handleMergeGroup(g)}>Merge</Button>
            </Card>
          ))}
        </div>
      </Modal>

      {/* CSV Dry-Run Preview Modal */}
      <Modal isOpen={isCsvModalOpen} onClose={() => setIsCsvModalOpen(false)} title="CSV Bulk Import Preview (Dry-Run)">
        {csvPreview && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <Badge tone="success">{csvPreview.validRows.length} valid rows</Badge>
              <Badge tone={csvPreview.errors.length > 0 ? 'danger' : 'neutral'}>{csvPreview.errors.length} validation errors</Badge>
            </div>
            {csvPreview.errors.length > 0 && (
              <div style={{ maxHeight: 140, overflowY: 'auto', fontSize: 12, color: 'var(--color-danger)' }}>
                {csvPreview.errors.map((err, i) => (
                  <div key={i}>Row {err.row}: {err.message}</div>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button variant="secondary" size="sm" onClick={() => setIsCsvModalOpen(false)}>Close</Button>
              <Button
                variant="primary"
                size="sm"
                disabled={csvPreview.validRows.length === 0}
                onClick={() => {
                  setIsCsvModalOpen(false);
                  if (onOpenBulkAddModal) onOpenBulkAddModal();
                  addToast(`Validated ${csvPreview.validRows.length} rows ready for import`, 'success');
                }}
              >
                Proceed to Import
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Single Delete Confirm */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Member"
        description={`Remove ${deleteTarget?.name || 'this member'} from ${activeClub.shortName}?`}
        confirmLabel="Delete"
        danger
        onConfirm={() => deleteTarget && onDeleteMember && onDeleteMember(deleteTarget)}
      />

      {/* Bulk Delete Typed Confirm */}
      <ConfirmDialog
        isOpen={isBulkDeleteConfirmOpen}
        onClose={() => setIsBulkDeleteConfirmOpen(false)}
        title="Delete Selected Members"
        description={`This will remove ${selectedIds.length} selected member(s) from ${activeClub.shortName}.`}
        confirmLabel="Delete Selected"
        confirmPhrase="DELETE"
        danger
        onConfirm={() => {
          onBulkDeleteMembers && onBulkDeleteMembers(selectedIds);
          setSelectedIds([]);
        }}
      />
    </div>
  );
}

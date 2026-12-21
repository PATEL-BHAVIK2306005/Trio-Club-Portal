import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  UserCheck,
  UserX,
  KeyRound,
  Search,
  RefreshCw,
  Shield,
  Users,
  Clock,
  CheckCircle2,
  Ban,
  Eye
} from 'lucide-react';
import { Card, Button, Badge, Modal, EmptyState, useToast } from '../ui';
import { supabase } from '../../lib/supabaseClient';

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

const ACTIVITY_KEY = 'qcc_user_admin_activity_v1';
const LOCAL_USERS_KEY = 'qcc_user_admin_local_overrides_v1';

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
    let cloudRows = [];

    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: false });
        if (!error && Array.isArray(data)) {
          cloudRows = data.map(row => ({
            id: row.id,
            full_name: row.full_name || row.display_name || row.name || row.username || 'Unnamed User',
            email: row.email || '',
            enrollment: row.enrollment_number || row.enrollment || '',
            chapter: row.chapter || row.organization || activeOrg,
            department: row.department || 'B.Tech CSE',
            role: row.role || 'member',
            status: row.status || 'active',
            created_at: row.created_at || '',
            source: 'supabase'
          }));
        }
      } catch {
        // fallback to roster below
      }
    }

    // Merge chapter roster members not yet in profiles so admin sees everyone in one desk
    const seenEmails = new Set(cloudRows.map(u => (u.email || '').toLowerCase()).filter(Boolean));
    const fallbackRows = (members || [])
      .filter(m => !m.email || !seenEmails.has(m.email.toLowerCase()))
      .map(m => {
        const id = m._id || m.id || `roster-${m.name}`;
        const ov = localOverrides[id] || {};
        return {
          id,
          full_name: m.name || 'Member',
          email: m.email || '',
          enrollment: m.enrollment || m.enrollmentNumber || '',
          chapter: ov.chapter || m.organization || activeOrg,
          department: m.department || 'Core Operations',
          role: ov.role || (m.isCoLead ? 'co_lead' : 'core_member'),
          status: ov.status || m.status || 'active',
          created_at: m.joiningDate || m.createdAt || '',
          source: 'roster'
        };
      });

    setProfiles([...cloudRows, ...fallbackRows]);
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

  const handleUpdateUser = async (user, patch, actionLabel) => {
    setBusyId(user.id);
    setProfiles(prev => prev.map(u => (u.id === user.id ? { ...u, ...patch } : u)));
    persistLocalOverride(user.id, patch);

    if (user.source === 'supabase' && supabase) {
      try {
        const { error } = await supabase
          .from('profiles')
          .update(patch)
          .eq('id', user.id);
        if (error) {
          addToast(`Updated locally (${error.message})`, 'warning');
        } else {
          addToast(`${actionLabel}: ${user.full_name}`, 'success');
        }
      } catch {
        addToast(`${actionLabel} saved locally`, 'warning');
      }
    } else {
      addToast(`${actionLabel}: ${user.full_name}`, 'success');
    }

    logAction(actionLabel, user.full_name, Object.entries(patch).map(([k, v]) => `${k}: ${v}`).join(', '));
    setBusyId(null);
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
        (u.department || '').toLowerCase().includes(q)
      );
    });
  }, [profiles, search, chapterFilter, statusFilter, roleFilter]);

  const statusTone = (status) => {
    if (status === 'active') return 'success';
    if (status === 'pending') return 'warning';
    return 'danger';
  };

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
            Registration approvals, role &amp; chapter access, account suspension, and password resets in one view.
          </p>
        </div>

        <Button variant="secondary" size="sm" onClick={loadProfiles} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'spin' : ''} /> Refresh
        </Button>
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

      {/* Pending Approvals Queue (shown in Overview when pending exist, and always in Pending tab) */}
      {(subTab === 'pending' || (subTab === 'overview' && pendingUsers.length > 0)) && (
        <Card style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>
              Pending Registration Requests ({pendingUsers.length})
            </h3>
          </div>
          {pendingUsers.length === 0 ? (
            <EmptyState
              title="No pending requests"
              description="All registration requests have been reviewed."
            />
          ) : (
            <div className="cq-table-wrap">
              <table className="cq-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Enrollment</th>
                    <th>Chapter</th>
                    <th>Department</th>
                    <th style={{ textAlign: 'right' }}>Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingUsers.map(u => (
                    <tr key={u.id}>
                      <td style={{ fontWeight: 600 }}>{u.full_name}</td>
                      <td>{u.email || '—'}</td>
                      <td>{u.enrollment || '—'}</td>
                      <td><Badge tone="neutral">{u.chapter}</Badge></td>
                      <td>{u.department || '—'}</td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 6 }}>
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
              <EmptyState title="No operations recorded yet" description="Approvals, role edits, suspensions, and password resets will appear here." />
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
                placeholder="Search by name, email, enrollment, or department..."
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
                <option value="active">Active</option>
                <option value="pending">Pending</option>
                <option value="suspended">Suspended</option>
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
                          {u.email || 'No email'}{u.enrollment ? ` • ${u.enrollment}` : ''}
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
                        <div style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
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
                          <Button variant="ghost" size="sm" onClick={() => setSelectedUser(u)} aria-label="View user details">
                            <Eye size={13} />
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

      {/* User Detail Modal */}
      <Modal isOpen={Boolean(selectedUser)} onClose={() => setSelectedUser(null)} title="User Account Details">
        {selectedUser && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
            <div><strong>Full Name:</strong> {selectedUser.full_name}</div>
            <div><strong>Email:</strong> {selectedUser.email || '—'}</div>
            <div><strong>Enrollment:</strong> {selectedUser.enrollment || '—'}</div>
            <div><strong>Chapter:</strong> {selectedUser.chapter}</div>
            <div><strong>Department:</strong> {selectedUser.department || '—'}</div>
            <div><strong>Role:</strong> {selectedUser.role}</div>
            <div><strong>Status:</strong> <Badge tone={statusTone(selectedUser.status)}>{selectedUser.status}</Badge></div>
            <div><strong>Source:</strong> {selectedUser.source}</div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
              {selectedUser.email && (
                <Button variant="secondary" size="sm" onClick={() => handleResetPassword(selectedUser.email, selectedUser.full_name)}>
                  <KeyRound size={13} /> Send Password Reset
                </Button>
              )}
              <Button variant="primary" size="sm" onClick={() => setSelectedUser(null)}>Close</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

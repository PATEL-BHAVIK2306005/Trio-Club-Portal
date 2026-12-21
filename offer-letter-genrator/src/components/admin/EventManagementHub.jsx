import React, { useState, useEffect, useMemo } from 'react';
import {
  CalendarDays,
  Plus,
  Search,
  MapPin,
  Clock,
  Users,
  Trash2,
  Edit3,
  QrCode,
  ExternalLink
} from 'lucide-react';
import { Card, Button, Badge, Modal, FormField, EmptyState, useToast } from '../ui';
import { supabase } from '../../lib/supabaseClient';

const STORAGE_KEY = 'qcc_events_v1';

const CHAPTER_OPTIONS = [
  { value: 'AWS_SBG', label: 'AWS SBG' },
  { value: 'TECHNO_LAB', label: 'Techno Lab' },
  { value: 'GDGOC', label: 'GDGoC ITMBU' }
];

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'live', label: 'Live Now' },
  { value: 'completed', label: 'Completed' }
];

const TRACK_OPTIONS = ['Workshop', 'Hackathon', 'Buildathon', 'Bootcamp', 'Seminar', 'Meetup'];

function loadLocalEvents() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalEvents(events) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  } catch {
    // ignore storage errors
  }
}

export default function EventManagementHub({
  activeOrg = 'AWS_SBG',
  onOpenEventCheckIn
}) {
  const { addToast } = useToast();
  const [events, setEvents] = useState(() => loadLocalEvents());
  const [search, setSearch] = useState('');
  const [chapterFilter, setChapterFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    title: '',
    chapter: activeOrg,
    category: 'Workshop',
    date: '',
    time: '10:00 AM',
    venue: 'ITMBU Auditorium',
    capacity: 120,
    registrationUrl: '',
    status: 'upcoming',
    description: ''
  });

  useEffect(() => {
    let active = true;
    async function syncFromSupabase() {
      if (!supabase) return;
      try {
        const { data, error } = await supabase
          .from('events')
          .select('*')
          .order('date', { ascending: true });
        if (!error && Array.isArray(data) && active && data.length > 0) {
          setEvents(data);
          saveLocalEvents(data);
        }
      } catch {
        // local storage fallback
      }
    }
    syncFromSupabase();
    return () => { active = false; };
  }, []);

  const persist = (next) => {
    setEvents(next);
    saveLocalEvents(next);
  };

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      title: '',
      chapter: activeOrg,
      category: 'Workshop',
      date: '',
      time: '10:00 AM',
      venue: 'ITMBU Auditorium',
      capacity: 120,
      registrationUrl: '',
      status: 'upcoming',
      description: ''
    });
    setIsModalOpen(true);
  };

  const openEditModal = (ev) => {
    setEditingId(ev.id);
    setForm({
      title: ev.title || '',
      chapter: ev.chapter || activeOrg,
      category: ev.category || 'Workshop',
      date: ev.date || '',
      time: ev.time || '10:00 AM',
      venue: ev.venue || '',
      capacity: ev.capacity || 100,
      registrationUrl: ev.registrationUrl || '',
      status: ev.status || 'upcoming',
      description: ev.description || ''
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      addToast('Event title is required', 'warning');
      return;
    }

    const record = {
      id: editingId || `evt-${Date.now()}`,
      ...form,
      title: form.title.trim(),
      capacity: Number(form.capacity) || 0,
      updatedAt: new Date().toISOString()
    };

    const next = editingId
      ? events.map(ev => (ev.id === editingId ? record : ev))
      : [record, ...events];
    persist(next);

    if (supabase) {
      try {
        await supabase.from('events').upsert(record, { onConflict: 'id' });
      } catch {
        // local cache still saved
      }
    }

    addToast(editingId ? 'Event updated' : 'Event created', 'success');
    setIsModalOpen(false);
  };

  const handleStatusChange = async (ev, status) => {
    const updated = { ...ev, status, updatedAt: new Date().toISOString() };
    persist(events.map(item => (item.id === ev.id ? updated : item)));
    if (supabase) {
      try {
        await supabase.from('events').update({ status }).eq('id', ev.id);
      } catch {
        // ignore
      }
    }
    addToast(`Status updated to ${status}`, 'info');
  };

  const handleDelete = async (id) => {
    persist(events.filter(ev => ev.id !== id));
    if (supabase) {
      try {
        await supabase.from('events').delete().eq('id', id);
      } catch {
        // ignore
      }
    }
    addToast('Event deleted', 'info');
  };

  const stats = useMemo(() => ({
    total: events.length,
    upcoming: events.filter(e => e.status === 'upcoming').length,
    live: events.filter(e => e.status === 'live').length,
    completed: events.filter(e => e.status === 'completed').length,
    capacity: events.reduce((acc, e) => acc + (Number(e.capacity) || 0), 0)
  }), [events]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter(e => {
      if (chapterFilter !== 'ALL' && e.chapter !== chapterFilter) return false;
      if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (e.title || '').toLowerCase().includes(q) ||
        (e.venue || '').toLowerCase().includes(q) ||
        (e.category || '').toLowerCase().includes(q)
      );
    });
  }, [events, search, chapterFilter, statusFilter]);

  const toneForStatus = (s) => {
    if (s === 'live') return 'success';
    if (s === 'upcoming') return 'chapter';
    if (s === 'completed') return 'neutral';
    return 'warning';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CalendarDays size={20} style={{ color: 'var(--chapter-accent)' }} />
            <h2 style={{ margin: 0, fontSize: 'var(--text-xl)', fontWeight: 700 }}>Event Management</h2>
            <Badge tone="neutral">All Chapters</Badge>
          </div>
          <p style={{ margin: '3px 0 0', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
            Create, schedule, publish, and manage chapter events, hackathons, and QR check-ins.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          {onOpenEventCheckIn && (
            <Button variant="secondary" size="sm" onClick={onOpenEventCheckIn}>
              <QrCode size={14} /> Open Check-In
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={openCreateModal}>
            <Plus size={14} /> New Event
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 10 }}>
        <Card style={{ padding: 12 }}>
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Total Events</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{stats.total}</div>
        </Card>
        <Card style={{ padding: 12 }}>
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Upcoming</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{stats.upcoming}</div>
        </Card>
        <Card style={{ padding: 12 }}>
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Live Now</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4, color: '#059669' }}>{stats.live}</div>
        </Card>
        <Card style={{ padding: 12 }}>
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Completed</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{stats.completed}</div>
        </Card>
        <Card style={{ padding: 12 }}>
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Total Capacity</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{stats.capacity}</div>
        </Card>
      </div>

      {/* Toolbar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', opacity: 0.6 }} />
          <input
            type="text"
            className="cq-field-input"
            style={{ paddingLeft: 32, width: '100%' }}
            placeholder="Search events by title, venue, or track..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <select className="cq-tb-select" value={chapterFilter} onChange={(e) => setChapterFilter(e.target.value)}>
            <option value="ALL">All Chapters</option>
            {CHAPTER_OPTIONS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
          <select className="cq-tb-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            {STATUS_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
      </div>

      {/* Events List */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No events yet"
          description="Create your first chapter event, workshop, or hackathon."
          action={<Button variant="primary" size="sm" onClick={openCreateModal}><Plus size={14} /> New Event</Button>}
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 12 }}>
          {filtered.map(ev => (
            <Card key={ev.id} style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                    <Badge tone="neutral">{ev.chapter}</Badge>
                    <Badge tone={toneForStatus(ev.status)}>{ev.status}</Badge>
                  </div>
                  <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{ev.title}</h3>
                  <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)', marginTop: 2 }}>{ev.category}</div>
                </div>
                <select
                  className="cq-tb-select"
                  value={ev.status}
                  onChange={(e) => handleStatusChange(ev, e.target.value)}
                  aria-label="Event status"
                >
                  {STATUS_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </div>

              {ev.description && (
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--color-text-muted)', lineHeight: 1.45 }}>
                  {ev.description}
                </p>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--color-text)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Clock size={13} style={{ opacity: 0.7 }} />
                  <span>{ev.date || 'Date TBD'}{ev.time ? ` • ${ev.time}` : ''}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <MapPin size={13} style={{ opacity: 0.7 }} />
                  <span>{ev.venue || 'Venue TBD'}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Users size={13} style={{ opacity: 0.7 }} />
                  <span>Capacity: {ev.capacity || 0}</span>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 8, borderTop: '1px solid var(--color-border)' }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  {onOpenEventCheckIn && (
                    <Button variant="secondary" size="sm" onClick={onOpenEventCheckIn}>
                      <QrCode size={13} /> Check-In
                    </Button>
                  )}
                  {ev.registrationUrl && (
                    <a
                      href={ev.registrationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cq-btn cq-btn-ghost cq-btn-sm"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}
                    >
                      <ExternalLink size={13} /> Link
                    </a>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <Button variant="ghost" size="sm" onClick={() => openEditModal(ev)} aria-label="Edit event">
                    <Edit3 size={13} />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => handleDelete(ev.id)} aria-label="Delete event">
                    <Trash2 size={13} />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingId ? 'Edit Event' : 'Create New Event'}
      >
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <FormField
            id="evt-title"
            label="Event Title"
            value={form.title}
            onChange={(e) => setForm(p => ({ ...p, title: e.target.value }))}
            placeholder="e.g., AWS Cloud Practitioner Bootcamp"
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div className="cq-field">
              <label className="cq-field-label" htmlFor="evt-chapter">Chapter</label>
              <select id="evt-chapter" className="cq-field-input" value={form.chapter} onChange={(e) => setForm(p => ({ ...p, chapter: e.target.value }))}>
                {CHAPTER_OPTIONS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div className="cq-field">
              <label className="cq-field-label" htmlFor="evt-category">Track / Category</label>
              <select id="evt-category" className="cq-field-input" value={form.category} onChange={(e) => setForm(p => ({ ...p, category: e.target.value }))}>
                {TRACK_OPTIONS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <FormField id="evt-date" label="Date" type="date" value={form.date} onChange={(e) => setForm(p => ({ ...p, date: e.target.value }))} />
            <FormField id="evt-time" label="Time" value={form.time} onChange={(e) => setForm(p => ({ ...p, time: e.target.value }))} placeholder="10:00 AM" />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 8 }}>
            <FormField id="evt-venue" label="Venue" value={form.venue} onChange={(e) => setForm(p => ({ ...p, venue: e.target.value }))} />
            <FormField id="evt-cap" label="Capacity" type="number" min={0} value={form.capacity} onChange={(e) => setForm(p => ({ ...p, capacity: e.target.value }))} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <FormField id="evt-url" label="Registration URL" value={form.registrationUrl} onChange={(e) => setForm(p => ({ ...p, registrationUrl: e.target.value }))} placeholder="https://..." />
            <div className="cq-field">
              <label className="cq-field-label" htmlFor="evt-status">Status</label>
              <select id="evt-status" className="cq-field-input" value={form.status} onChange={(e) => setForm(p => ({ ...p, status: e.target.value }))}>
                {STATUS_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
          </div>

          <div className="cq-field">
            <label className="cq-field-label" htmlFor="evt-desc">Description</label>
            <textarea
              id="evt-desc"
              className="cq-field-input"
              rows={3}
              value={form.description}
              onChange={(e) => setForm(p => ({ ...p, description: e.target.value }))}
              placeholder="Brief overview, prerequisites, or highlights..."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
            <Button type="button" variant="secondary" size="md" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" size="md">{editingId ? 'Save Changes' : 'Create Event'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

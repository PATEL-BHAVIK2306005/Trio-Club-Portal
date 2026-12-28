import React, { useEffect, useState, useMemo } from 'react';
import {
  Globe,
  CalendarDays,
  Newspaper,
  Megaphone,
  ShieldCheck,
  MapPin,
  Clock,
  ArrowRight,
  Users,
  Sparkles,
  ExternalLink
} from 'lucide-react';
import { Card, Badge, Button } from '../ui';
import ShutterGlyphFooter from '../ui/ShutterGlyphFooter';
import { supabase } from '../../lib/supabaseClient';

const EVENTS_KEY = 'qcc_events_v1';

const CHAPTER_META = [
  {
    code: 'AWS_SBG',
    name: 'AWS Student Builder Group',
    accent: '#FF9900',
    tagline: 'Cloud architecture, serverless engineering, DevOps labs, and AWS certification sprints.'
  },
  {
    code: 'TECHNO_LAB',
    name: 'Techno Lab',
    accent: '#0EA5E9',
    tagline: 'Full-stack web engineering, AI/ML research prototypes, system design, and campus hackathons.'
  },
  {
    code: 'GDGOC',
    name: 'Google Developer Groups on Campus',
    accent: '#1A73E8',
    tagline: 'Android, Flutter, Gemini AI, Google Cloud Study Jams, and open-source developer community.'
  }
];

const PUBLIC_UPDATES = [
  {
    id: 'upd-1',
    tag: 'Announcement',
    date: 'Academic Year 2026–27',
    title: 'Chapter Onboarding Applications Are Open',
    summary: 'Students from ITM (sls) Baroda University can submit their 10-point onboarding profile to join AWS SBG, Techno Lab, or GDGoC. Every application receives a 3-way verified Registration Token.'
  },
  {
    id: 'upd-2',
    tag: 'Verification',
    date: 'Live Engine',
    title: 'Instant Public QR Credential Verification',
    summary: 'Verify issued offer letters and event certificates publicly using the official reference ID or QR code — no login required.'
  },
  {
    id: 'upd-3',
    tag: 'Community',
    date: 'Upcoming Cycle',
    title: 'Weekly Tech Talks, Study Jams & Buildathons',
    summary: 'Stay tuned for upcoming workshops, speaker sessions, hands-on cloud labs, and inter-college buildathons hosted across all three chapters.'
  }
];

function readLocalEvents() {
  try {
    const raw = localStorage.getItem(EVENTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function PublicPortalPage({
  activeOrg = 'AWS_SBG',
  clubConfigs = {},
  onOpenPublicVerify,
  onSignIn,
  standalone = false
}) {
  const [events, setEvents] = useState(() => readLocalEvents());
  const [chapterFilter, setChapterFilter] = useState('ALL');
  const [loadingEvents, setLoadingEvents] = useState(false);

  useEffect(() => {
    let active = true;
    const loadEvents = async () => {
      if (!supabase) return;
      setLoadingEvents(true);
      try {
        const { data, error } = await supabase
          .from('events')
          .select('id, title, chapter, track, date, time, venue, status, description, registration_url')
          .order('date', { ascending: true });
        if (!error && Array.isArray(data) && active) {
          setEvents(data);
        }
      } catch {
        // fallback to localStorage events
      } finally {
        if (active) setLoadingEvents(false);
      }
    };
    loadEvents();
    return () => {
      active = false;
    };
  }, []);

  const publicEvents = useMemo(() => {
    return events.filter((ev) => {
      const status = String(ev.status || '').toLowerCase();
      if (status === 'cancelled' || status === 'draft') return false;
      if (chapterFilter !== 'ALL' && ev.chapter !== chapterFilter) return false;
      return true;
    });
  }, [events, chapterFilter]);

  const activeClubName = clubConfigs?.[activeOrg]?.name || 'ITMBU Trio Club Community';

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: 16,
      maxWidth: standalone ? 1120 : '100%',
      margin: standalone ? '0 auto' : 0,
      padding: standalone ? '20px 16px 40px' : 0
    }}>
      {/* Hero Banner */}
      <Card style={{
        padding: '22px 24px',
        background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
        color: '#ffffff',
        border: 'none'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
          <div style={{ maxWidth: 680 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, background: 'rgba(255,255,255,0.12)', fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              <Globe size={13} /> Public Community Page
            </div>
            <h1 style={{ margin: '10px 0 6px', fontSize: 24, fontWeight: 800, lineHeight: 1.2 }}>
              ITMBU Campus Chapters — News, Events &amp; Updates
            </h1>
            <p style={{ margin: 0, fontSize: 13.5, color: 'rgba(255,255,255,0.82)', lineHeight: 1.55 }}>
              Official public hub for <strong>AWS SBG</strong>, <strong>Techno Lab</strong>, and <strong>GDGoC ITMBU</strong> ({activeClubName}).
              Internal tools, member directories, letters, and admin dashboards stay strictly private.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {onOpenPublicVerify && (
              <Button variant="secondary" size="sm" onClick={onOpenPublicVerify}>
                <ShieldCheck size={14} /> Verify Credential
              </Button>
            )}
            {standalone && onSignIn && (
              <Button variant="primary" size="sm" onClick={onSignIn}>
                Member Sign In <ArrowRight size={14} />
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Public Safety Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
        <Card style={{ padding: 12 }}>
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
            <CalendarDays size={13} /> Published Events
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{publicEvents.length}</div>
        </Card>
        <Card style={{ padding: 12 }}>
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
            <Newspaper size={13} /> News &amp; Updates
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{PUBLIC_UPDATES.length}</div>
        </Card>
        <Card style={{ padding: 12 }}>
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
            <Users size={13} /> Active Chapters
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>3</div>
        </Card>
        <Card style={{ padding: 12 }}>
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
            <ShieldCheck size={13} /> Internal Modules
          </div>
          <div style={{ fontSize: 14, fontWeight: 700, marginTop: 8, color: '#059669' }}>Protected (Login Required)</div>
        </Card>
      </div>

      {/* Upcoming Public Events */}
      <Card style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CalendarDays size={18} style={{ color: 'var(--chapter-accent, #2563eb)' }} />
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Upcoming Events &amp; Workshops</h2>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {['ALL', 'AWS_SBG', 'TECHNO_LAB', 'GDGOC'].map((code) => (
              <Button
                key={code}
                variant={chapterFilter === code ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setChapterFilter(code)}
              >
                {code === 'ALL' ? 'All Chapters' : code.replace('_', ' ')}
              </Button>
            ))}
          </div>
        </div>

        {loadingEvents ? (
          <div style={{ fontSize: 13, color: 'var(--color-text-muted)', padding: '16px 0' }}>Loading published events...</div>
        ) : publicEvents.length === 0 ? (
          <div style={{ padding: '20px 14px', textAlign: 'center', borderRadius: 8, border: '1px dashed var(--color-border, #cbd5e1)', color: 'var(--color-text-muted)', fontSize: 13 }}>
            No public events scheduled for this filter yet. Check back soon for upcoming workshops and buildathons!
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
            {publicEvents.map((ev) => (
              <Card key={ev.id} style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <Badge tone="neutral">{ev.chapter || 'ALL'}</Badge>
                  {ev.status && <Badge tone={ev.status === 'live' ? 'success' : 'neutral'}>{ev.status}</Badge>}
                </div>
                <div style={{ fontWeight: 700, fontSize: 14.5 }}>{ev.title}</div>
                {ev.description && (
                  <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)', lineHeight: 1.45 }}>{ev.description}</div>
                )}
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)', display: 'flex', flexDirection: 'column', gap: 3, marginTop: 'auto' }}>
                  {ev.date && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Clock size={12} /> {ev.date}{ev.time ? ` • ${ev.time}` : ''}
                    </span>
                  )}
                  {ev.venue && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <MapPin size={12} /> {ev.venue}
                    </span>
                  )}
                </div>
                {ev.registration_url && (
                  <a
                    href={ev.registration_url}
                    target="_blank"
                    rel="noreferrer"
                    style={{ marginTop: 6, fontSize: 12.5, fontWeight: 600, color: 'var(--chapter-accent, #2563eb)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    Register for Event <ExternalLink size={12} />
                  </a>
                )}
              </Card>
            ))}
          </div>
        )}
      </Card>

      {/* News & Updates */}
      <Card style={{ padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <Megaphone size={18} style={{ color: 'var(--chapter-accent, #2563eb)' }} />
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>News &amp; Chapter Updates</h2>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
          {PUBLIC_UPDATES.map((item) => (
            <div
              key={item.id}
              style={{
                padding: 14,
                borderRadius: 10,
                border: '1px solid var(--color-border, #e2e8f0)',
                background: 'var(--color-surface-alt, #f8fafc)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <Badge tone="neutral">{item.tag}</Badge>
                <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{item.date}</span>
              </div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{item.title}</div>
              <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)', lineHeight: 1.45 }}>{item.summary}</div>
            </div>
          ))}
        </div>
      </Card>

      {/* Three Chapters Overview */}
      <Card style={{ padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <Sparkles size={18} style={{ color: 'var(--chapter-accent, #2563eb)' }} />
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Our Campus Chapters</h2>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
          {CHAPTER_META.map((ch) => (
            <div
              key={ch.code}
              style={{
                padding: 14,
                borderRadius: 10,
                border: '1px solid var(--color-border, #e2e8f0)',
                borderTop: `3px solid ${ch.accent}`
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 4 }}>{ch.name}</div>
              <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)', lineHeight: 1.45 }}>{ch.tagline}</div>
            </div>
          ))}
        </div>
      </Card>
      {/* Interactive Geometric Footer (ShutterGlyphFooter) */}
      <ShutterGlyphFooter
        wordmark="TRIO"
        shutterAt={2}
        company="ITMBU Trio Club Portal"
        since={2024}
        signupLabel="Subscribe to campus events, workshops & buildathons"
        onLinkClick={(label) => {
          if (label === 'Verify Credential' && onOpenPublicVerify) {
            onOpenPublicVerify();
          }
        }}
      />
    </div>
  );
}

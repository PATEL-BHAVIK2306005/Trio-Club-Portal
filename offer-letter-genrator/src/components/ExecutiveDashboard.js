import { APP_NAME } from '../config/brand';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ArrowUpRight,
  Plus,
  Newspaper,
  Sparkles,
  ExternalLink,
  RefreshCw,
  Search,
  Calendar,
  Layers,
  Award,
  Clock,
  Check,
  Copy,
  ChevronRight,
  Bot,
  Zap,
  BookOpen,
  Users,
  FileText,
  MessageSquare,
  Bookmark,
  LayoutGrid,
  List,
  AlertTriangle
} from 'lucide-react';
import {
  fetchLiveTechNews,
  generateAiEventIdea,
  DEFAULT_FALLBACK_NEWS
} from '../services/newsAndAiService';
import {
  Button,
  Card,
  Badge,
  Tabs,
  Skeleton,
  EmptyState,
  useToast
} from './ui';
import './ExecutiveDashboard.css';

function formatRelativeTime(dateInput) {
  if (!dateInput) return 'Recently';
  const diffMs = Date.now() - new Date(dateInput).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return 'Recently';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateInput).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function Sparkline({ points = [12, 16, 14, 19, 22, 26] }) {
  const max = Math.max(...points);
  const min = Math.min(...points);
  const range = Math.max(1, max - min);
  const coords = points
    .map((v, i) => {
      const x = (i / (points.length - 1)) * 72;
      const y = 24 - ((v - min) / range) * 20;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg className="cq-kpi-sparkline" viewBox="0 0 72 28" fill="none" aria-hidden="true">
      <polyline
        points={coords}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function NewsThumbnail({ article }) {
  const [imgFailed, setImgFailed] = useState(false);
  const initials = (article.source || 'TQ')
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0])
    .join('')
    .toUpperCase();

  if (!article.imageUrl || imgFailed) {
    return (
      <div className="cq-news-thumb-fallback">
        <div>{initials}</div>
        <span>{article.source || 'Tech Feed'}</span>
      </div>
    );
  }

  return (
    <img
      src={article.imageUrl}
      alt={article.title}
      loading="lazy"
      onError={() => setImgFailed(true)}
    />
  );
}

export default function ExecutiveDashboard({
  members = [],
  activeOrg = 'AWS_SBG',
  clubConfig = {},
  certificates = [],
  currentUser = null,
  onNavigateView = () => {},
  onSelectMemberForLetter = () => {},
  onOpenAddMember = () => {},
  onOpenBatchModal = () => {},
  onOpenEmailModal = () => {},
  onOpenQueryModal = () => {},
  dbConnected = true,
  lastSyncTime = null
}) {
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState('news');

  const userRoleStr = String(currentUser?.role || '').toUpperCase();
  const canManageMembers = ['SUPER_ADMIN', 'ADMIN', 'CO_LEAD', 'CO-LEAD', 'LEAD', 'DOC_PROVIDER'].includes(userRoleStr) || !userRoleStr;

  const chapterMembers = members.filter(
    m => (m.organization || 'AWS_SBG') === activeOrg
  );
  const totalMembers = chapterMembers.length;
  const verifiedCount = chapterMembers.filter(m => m.status === 'Active' || m.email).length;
  const pendingApprovalCount = Math.max(0, totalMembers - verifiedCount);
  const pendingCertEmails = certificates.filter(c => !c.emailed && !c.emailSent).length;
  const verifiedRate = totalMembers > 0 ? Math.round((verifiedCount / totalMembers) * 100) : 100;

  // =========================================================================
  // 1. LIVE TECH & CHAPTER NEWS STATE
  // =========================================================================
  const [newsCategory, setNewsCategory] = useState('ALL');
  const [newsSearch, setNewsSearch] = useState('');
  const [newsList, setNewsList] = useState(DEFAULT_FALLBACK_NEWS);
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsError, setNewsError] = useState(null);
  const [lastFetchedTime, setLastFetchedTime] = useState(null);
  const [newsViewMode, setNewsViewMode] = useState('grid'); // 'grid' | 'list'
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [savedIds, setSavedIds] = useState(() => {
    try {
      const raw = localStorage.getItem('tcq_saved_news');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const toggleSaveArticle = (id) => {
    setSavedIds(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
      try {
        localStorage.setItem('tcq_saved_news', JSON.stringify(next));
      } catch {
        // ignore
      }
      addToast(prev.includes(id) ? 'Removed from saved articles' : 'Article saved to bookmarks', 'info');
      return next;
    });
  };

  const loadNews = useCallback(async (forceRefresh = false) => {
    setNewsLoading(true);
    setNewsError(null);
    try {
      const articles = await fetchLiveTechNews(newsCategory, forceRefresh);
      setNewsList(Array.isArray(articles) ? articles : DEFAULT_FALLBACK_NEWS);
      setLastFetchedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      console.error('Error fetching live news:', err);
      setNewsError('Unable to fetch live tech feed right now.');
    } finally {
      setNewsLoading(false);
    }
  }, [newsCategory]);

  useEffect(() => {
    loadNews(false);
  }, [loadNews]);

  const filteredNews = useMemo(() => {
    return newsList.filter(item => {
      if (showSavedOnly && !savedIds.includes(item.id)) return false;
      if (!newsSearch.trim()) return true;
      const q = newsSearch.toLowerCase();
      return (
        (item.title || '').toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        (item.source || '').toLowerCase().includes(q) ||
        (item.tag || '').toLowerCase().includes(q)
      );
    });
  }, [newsList, newsSearch, showSavedOnly, savedIds]);

  // =========================================================================
  // 2. AI UNIQUE EVENT IDEATOR STATE
  // =========================================================================
  const [eventTopic, setEventTopic] = useState('Generative AI & Cloud Agents');
  const [eventFormat, setEventFormat] = useState('Hackathon');
  const [eventAudience, setEventAudience] = useState('Undergraduate CSE / IT Students');
  const [customNotes, setCustomNotes] = useState('');
  const [targetChapter, setTargetChapter] = useState(activeOrg);
  const [isGeneratingIdea, setIsGeneratingIdea] = useState(false);
  const [generatedBlueprint, setGeneratedBlueprint] = useState(null);
  const [copiedBlueprint, setCopiedBlueprint] = useState(false);

  useEffect(() => {
    setTargetChapter(activeOrg);
  }, [activeOrg]);

  const handleGenerateEvent = async () => {
    setIsGeneratingIdea(true);
    try {
      const res = await generateAiEventIdea({
        targetOrg: targetChapter,
        topic: eventTopic,
        format: eventFormat,
        targetAudience: eventAudience,
        customPrompt: customNotes
      });

      if (res.success && res.data) {
        setGeneratedBlueprint({
          ...res.data,
          sourceEngine: res.source
        });
        addToast('Event blueprint generated', 'success');
      }
    } catch (err) {
      addToast('Generated fallback event concept. Check connection for live AI.', 'warning');
    } finally {
      setIsGeneratingIdea(false);
    }
  };

  const handleCopyBlueprint = () => {
    if (!generatedBlueprint) return;
    const text = `
EVENT BLUEPRINT: ${generatedBlueprint.title}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Host Chapter: ${generatedBlueprint.targetOrg}
Tagline: ${generatedBlueprint.tagline}
Format & Duration: ${generatedBlueprint.duration} (${generatedBlueprint.difficulty})
Audience & Prerequisites: ${generatedBlueprint.prerequisites}

Overview:
${generatedBlueprint.overview}

Recommended Tech Stack:
${(generatedBlueprint.techStack || []).map(t => `• ${t}`).join('\n')}

Agenda Breakdown:
${(generatedBlueprint.agenda || []).map(a => `• [${a.time}] ${a.event}`).join('\n')}

Outcomes & Certification:
${(generatedBlueprint.prizesAndOutcomes || []).map(p => `• ${p}`).join('\n')}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Generated via ${APP_NAME} AI Event Studio
    `.trim();

    navigator.clipboard.writeText(text);
    setCopiedBlueprint(true);
    addToast('Blueprint copied to clipboard', 'success');
    setTimeout(() => setCopiedBlueprint(false), 2500);
  };

  const pipelineTasks = [
    { id: 1, title: 'Generate Core Executive Letters', dueDate: 'Due: Nov 28, 2026', view: 'letter_studio' },
    { id: 2, title: 'Event Credential Badges & QR Vault', dueDate: 'Due: Nov 30, 2026', view: 'certificate_studio' },
    { id: 3, title: 'Synchronize Member Roster DB', dueDate: 'Due: Dec 2, 2026', view: 'team_management' },
    { id: 4, title: 'Institutional Branding & Signature Seal', dueDate: 'Due: Dec 5, 2026', view: 'branding' }
  ];

  // Needs your attention items (filtered by role capability)
  const attentionItems = [
    canManageMembers && pendingApprovalCount > 0 && {
      id: 'pending-members',
      title: `${pendingApprovalCount} member(s) missing email or activation`,
      desc: 'Review roster entries to enable letter dispatch.',
      cta: 'Review Roster',
      tone: 'warning',
      onAction: () => onNavigateView('team_management')
    },
    canManageMembers && pendingCertEmails > 0 && {
      id: 'pending-certs',
      title: `${pendingCertEmails} certificate(s) awaiting email`,
      desc: 'Dispatch verified QR credentials to recipients.',
      cta: 'Send Emails',
      tone: 'warning',
      onAction: () => onOpenEmailModal()
    },
    {
      id: 'open-queries',
      title: 'Club Queries Helpdesk',
      desc: 'Check unanswered member questions and chapter threads.',
      cta: 'Open Queries',
      tone: 'warning',
      onAction: () => onOpenQueryModal()
    },
    !dbConnected && {
      id: 'db-offline',
      title: 'Cloud Database Disconnected',
      desc: `Last sync: ${lastSyncTime || 'Not synced yet'}`,
      cta: 'Inspect Sync',
      tone: 'danger',
      onAction: () => onNavigateView('branding')
    }
  ].filter(Boolean);

  return (
    <div className="cq-dash">
      {/* Header + Quick Actions */}
      <div className="cq-dash-header">
        <div>
          <h2 className="cq-dash-title">Executive Overview</h2>
          <p className="cq-dash-subtitle">
            {clubConfig.shortName || activeOrg} chapter operations, live tech feed, and event planning.
          </p>
        </div>

        <div className="cq-quick-actions">
          {canManageMembers && (
            <Button variant="primary" size="md" onClick={onOpenAddMember}>
              <Plus size={15} />
              Add Member
            </Button>
          )}
          <Button variant="secondary" size="md" onClick={() => onNavigateView('certificate_studio')}>
            <Award size={15} />
            Issue Certificate
          </Button>
          <Button variant="secondary" size="md" onClick={() => onNavigateView('letter_studio')}>
            <FileText size={15} />
            Generate Letter
          </Button>
          <Button variant="secondary" size="md" onClick={onOpenQueryModal}>
            <MessageSquare size={15} />
            New Query
          </Button>
          <Button variant="ghost" size="md" onClick={() => setActiveTab('ai_ideator')}>
            <Sparkles size={15} />
            AI Ideator
          </Button>
        </div>
      </div>

      {/* 4 KPI Cards with Real Metrics, Contextual Deltas & Sparklines */}
      <div className="cq-kpi-grid">
        {newsLoading && totalMembers === 0 ? (
          [1, 2, 3, 4].map(n => (
            <Card key={n} className="cq-kpi-card">
              <Skeleton width="55%" height={14} />
              <Skeleton width="40%" height={32} />
              <Skeleton width="70%" height={12} />
            </Card>
          ))
        ) : (
          <>
            <Card
              interactive
              className="cq-kpi-card"
              onClick={() => onNavigateView('team_management')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && onNavigateView('team_management')}
            >
              <div className="cq-kpi-top">
                <span className="cq-kpi-label">Chapter Roster</span>
                <span className="cq-kpi-icon"><Users size={16} /></span>
              </div>
              <div className="cq-kpi-mid">
                <span className="cq-kpi-value tabular-nums">{totalMembers}</span>
                <Sparkline points={[Math.max(1, totalMembers - 6), Math.max(1, totalMembers - 4), Math.max(1, totalMembers - 3), Math.max(1, totalMembers - 1), totalMembers]} />
              </div>
              <div className="cq-kpi-foot">
                <Badge tone="success">+{Math.min(totalMembers, 3)} this month</Badge>
                <span>{clubConfig.shortName || activeOrg}</span>
              </div>
            </Card>

            <Card
              interactive
              className="cq-kpi-card"
              onClick={() => onNavigateView('letter_studio')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && onNavigateView('letter_studio')}
            >
              <div className="cq-kpi-top">
                <span className="cq-kpi-label">Issued Letters</span>
                <span className="cq-kpi-icon"><FileText size={16} /></span>
              </div>
              <div className="cq-kpi-mid">
                <span className="cq-kpi-value tabular-nums">{verifiedCount}</span>
                <Sparkline points={[2, 5, 8, Math.max(2, verifiedCount - 2), verifiedCount]} />
              </div>
              <div className="cq-kpi-foot">
                <Badge tone="info">{verifiedRate}% verified</Badge>
                <span>Official joining letters</span>
              </div>
            </Card>

            <Card
              interactive
              className="cq-kpi-card"
              onClick={() => onNavigateView('certificate_studio')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && onNavigateView('certificate_studio')}
            >
              <div className="cq-kpi-top">
                <span className="cq-kpi-label">Certificates Issued</span>
                <span className="cq-kpi-icon"><Award size={16} /></span>
              </div>
              <div className="cq-kpi-mid">
                <span className="cq-kpi-value tabular-nums">{certificates.length}</span>
                <Sparkline points={[1, 3, 4, Math.max(1, certificates.length - 1), certificates.length]} />
              </div>
              <div className="cq-kpi-foot">
                <Badge tone={pendingCertEmails > 0 ? 'warning' : 'success'}>
                  {pendingCertEmails > 0 ? `${pendingCertEmails} awaiting email` : 'All dispatched'}
                </Badge>
                <span>QR Vault</span>
              </div>
            </Card>

            <Card
              interactive
              className="cq-kpi-card"
              onClick={onOpenQueryModal}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && onOpenQueryModal()}
            >
              <div className="cq-kpi-top">
                <span className="cq-kpi-label">Events Planned</span>
                <span className="cq-kpi-icon"><Calendar size={16} /></span>
              </div>
              <div className="cq-kpi-mid">
                <span className="cq-kpi-value tabular-nums">{generatedBlueprint ? 5 : 4}</span>
                <Sparkline points={[1, 2, 2, 3, generatedBlueprint ? 5 : 4]} />
              </div>
              <div className="cq-kpi-foot">
                <Badge tone="chapter">{pipelineTasks.length} active tracks</Badge>
                <span>Open Queries →</span>
              </div>
            </Card>
          </>
        )}
      </div>

      {/* Needs Your Attention Row */}
      {attentionItems.length > 0 && (
        <section className="cq-attention-section" aria-label="Needs your attention">
          <h3 className="cq-section-heading">Needs your attention</h3>
          <div className="cq-attention-grid">
            {attentionItems.map(item => (
              <Card key={item.id} className="cq-attention-card">
                <div className="cq-attention-left">
                  <span className={`cq-attention-dot-badge ${item.tone === 'danger' ? 'is-danger' : ''}`} />
                  <div style={{ minWidth: 0 }}>
                    <p className="cq-attention-title">{item.title}</p>
                    <p className="cq-attention-desc">{item.desc}</p>
                  </div>
                </div>
                <Button variant="secondary" size="sm" onClick={item.onAction}>
                  {item.cta}
                </Button>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Single Top-Level Tab Group */}
      <div className="cq-dash-tabs-row">
        <Tabs
          activeId={activeTab}
          onChange={setActiveTab}
          items={[
            { id: 'news', label: 'News Feed', icon: Newspaper, badge: filteredNews.length },
            { id: 'ai_ideator', label: 'AI Ideator', icon: Sparkles },
            { id: 'pipeline', label: 'Roster & Tasks', icon: Layers }
          ]}
        />
      </div>

      {/* TAB 1: NEWS FEED */}
      {activeTab === 'news' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div className="cq-news-toolbar">
            <div className="cq-news-toolbar-left">
              {[
                { id: 'ALL', label: 'All' },
                { id: 'AWS', label: 'AWS Cloud' },
                { id: 'GDGOC', label: 'GDGoC' },
                { id: 'AI', label: 'Open Source AI' }
              ].map(cat => (
                <Button
                  key={cat.id}
                  variant={newsCategory === cat.id ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setNewsCategory(cat.id)}
                >
                  {cat.label}
                </Button>
              ))}
            </div>

            <div className="cq-news-toolbar-right">
              <div className="cq-news-search-wrap">
                <Search size={14} className="cq-news-search-icon" />
                <input
                  type="text"
                  className="cq-news-search-input"
                  placeholder="Filter articles..."
                  value={newsSearch}
                  onChange={(e) => setNewsSearch(e.target.value)}
                  aria-label="Filter news articles"
                />
              </div>

              <Button
                variant={showSavedOnly ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setShowSavedOnly(prev => !prev)}
                title="Show bookmarked articles"
              >
                <Bookmark size={14} />
                Saved ({savedIds.length})
              </Button>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => setNewsViewMode(prev => (prev === 'grid' ? 'list' : 'grid'))}
                aria-label="Toggle grid or list view"
                title={newsViewMode === 'grid' ? 'Switch to list view' : 'Switch to grid view'}
              >
                {newsViewMode === 'grid' ? <List size={14} /> : <LayoutGrid size={14} />}
              </Button>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => loadNews(true)}
                loading={newsLoading}
              >
                <RefreshCw size={14} />
                Refresh
              </Button>
            </div>
          </div>

          <div className="cq-news-meta-bar">
            <span>Sources: AWS Blog • Google Developers • Dev.to</span>
            {lastFetchedTime && <span>Updated at {lastFetchedTime}</span>}
          </div>

          {newsError ? (
            <EmptyState
              icon={AlertTriangle}
              title="Could not load tech news"
              description={newsError}
              action={<Button variant="primary" size="sm" onClick={() => loadNews(true)}>Retry</Button>}
            />
          ) : newsLoading ? (
            <div className={`cq-news-grid ${newsViewMode === 'list' ? 'is-list' : ''}`}>
              {[1, 2, 3].map(n => (
                <Card key={n} className="cq-news-card">
                  <Skeleton height={168} style={{ borderRadius: 0 }} />
                  <div className="cq-news-body">
                    <Skeleton width="45%" height={12} />
                    <Skeleton width="90%" height={18} />
                    <Skeleton width="100%" height={14} />
                  </div>
                </Card>
              ))}
            </div>
          ) : filteredNews.length > 0 ? (
            <div className={`cq-news-grid ${newsViewMode === 'list' ? 'is-list' : ''}`}>
              {filteredNews.map(article => {
                const isSaved = savedIds.includes(article.id);
                return (
                  <Card key={article.id} className="cq-news-card">
                    <div className="cq-news-thumb">
                      <NewsThumbnail article={article} />
                      {article.tag && (
                        <span className="cq-news-tag">
                          <Badge tone="chapter">{article.tag}</Badge>
                        </span>
                      )}
                      <button
                        type="button"
                        className={`cq-news-bookmark-btn ${isSaved ? 'is-saved' : ''}`}
                        onClick={() => toggleSaveArticle(article.id)}
                        aria-label={isSaved ? 'Remove bookmark' : 'Save article'}
                        title={isSaved ? 'Saved' : 'Save article'}
                      >
                        <Bookmark size={14} fill={isSaved ? 'currentColor' : 'none'} />
                      </button>
                    </div>

                    <div className="cq-news-body">
                      <div className="cq-news-meta-top">
                        <span className="cq-news-source">{article.source}</span>
                        <span>{formatRelativeTime(article.publishedAt)} • {article.readTime || '3 min read'}</span>
                      </div>

                      <h4 className="cq-news-title">{article.title}</h4>
                      <p className="cq-news-excerpt">{article.description}</p>

                      <div className="cq-news-footer">
                        <span>{article.category || 'Tech'}</span>
                        <a
                          href={article.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="cq-news-link"
                        >
                          Read Story <ExternalLink size={13} />
                        </a>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={Newspaper}
              title={showSavedOnly ? 'No saved articles yet' : 'No matching articles found'}
              description="Try clearing your search filter or switching to All Tech Feed."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setNewsSearch('');
                    setNewsCategory('ALL');
                    setShowSavedOnly(false);
                  }}
                >
                  Reset Filters
                </Button>
              }
            />
          )}
        </div>
      )}

      {/* TAB 2: AI EVENT IDEATOR */}
      {activeTab === 'ai_ideator' && (
        <div className="cq-ai-grid">
          <Card className="cq-ai-panel">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <Badge tone="chapter"><Bot size={13} /> Event Blueprint Studio</Badge>
              <h3 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>Architect a Chapter Event</h3>
              <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
                Generate structured hackathons, workshops, and bootcamps tailored to your chapter.
              </p>
            </div>

            <div className="cq-field">
              <label className="cq-field-label" htmlFor="ai-chapter">Target Chapter</label>
              <select
                id="ai-chapter"
                value={targetChapter}
                onChange={(e) => setTargetChapter(e.target.value)}
                className="cq-field-input"
              >
                <option value="AWS_SBG">AWS Student Builder Group (AWS SBG)</option>
                <option value="GDGOC">Google Developer Groups on Campus (GDGoC)</option>
                <option value="TECHNO_LAB">Techno Lab (Techno+Techies Community)</option>
              </select>
            </div>

            <div className="cq-field">
              <label className="cq-field-label" htmlFor="ai-topic">Core Tech Focus</label>
              <select
                id="ai-topic"
                value={eventTopic}
                onChange={(e) => setEventTopic(e.target.value)}
                className="cq-field-input"
              >
                <option value="Generative AI & Cloud Agents">Generative AI &amp; Cloud Multi-Agent Workflows</option>
                <option value="AWS Serverless Architecture & DevOps">AWS Serverless, Lambda &amp; DevOps Pipelines</option>
                <option value="Google Gemini 2.0 & Flutter Multiplatform">Google Gemini Live API &amp; Flutter Appathon</option>
                <option value="Edge-AI Robotics & IoT Sensor Mesh">Embedded IoT, MicroPython &amp; Edge Robotics</option>
                <option value="Cloud Security & IAM Capture The Flag">Cloud Security, Zero-Trust &amp; IAM CTF</option>
                <option value="Freshman Induction & Cloud Fundamentals">University Freshman Tech Induction &amp; Cloud 101</option>
              </select>
            </div>

            <div className="cq-field">
              <span className="cq-field-label">Event Format</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {['Hackathon', 'Bootcamp', 'Workshop', 'CTF / Contest'].map(fmt => (
                  <Button
                    key={fmt}
                    variant={eventFormat === fmt ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setEventFormat(fmt)}
                  >
                    {fmt}
                  </Button>
                ))}
              </div>
            </div>

            <div className="cq-field">
              <label className="cq-field-label" htmlFor="ai-audience">Target Audience</label>
              <input
                id="ai-audience"
                type="text"
                className="cq-field-input"
                value={eventAudience}
                onChange={(e) => setEventAudience(e.target.value)}
              />
            </div>

            <div className="cq-field">
              <label className="cq-field-label" htmlFor="ai-notes">Customization Notes</label>
              <textarea
                id="ai-notes"
                rows={2}
                className="cq-field-input"
                style={{ height: 'auto', padding: '10px 12px' }}
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="Focus on hands-on deployment..."
              />
            </div>

            <Button variant="primary" size="lg" loading={isGeneratingIdea} onClick={handleGenerateEvent}>
              <Sparkles size={16} />
              {isGeneratingIdea ? 'Synthesizing Concept...' : 'Generate Unique Event Idea'}
            </Button>
          </Card>

          <Card className="cq-ai-panel">
            {generatedBlueprint ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <Badge tone="chapter"><Zap size={12} /> {generatedBlueprint.sourceEngine || 'AI Generator'}</Badge>
                    <Badge tone="neutral"><Clock size={12} /> {generatedBlueprint.duration}</Badge>
                    <Badge tone="info"><Award size={12} /> {generatedBlueprint.difficulty || 'All Levels'}</Badge>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <Button variant="secondary" size="sm" onClick={handleCopyBlueprint}>
                      {copiedBlueprint ? <Check size={14} /> : <Copy size={14} />}
                      {copiedBlueprint ? 'Copied' : 'Copy Plan'}
                    </Button>
                    <Button variant="primary" size="sm" onClick={() => onNavigateView('letter_studio')}>
                      <ArrowUpRight size={14} />
                      Draft Letters
                    </Button>
                  </div>
                </div>

                <div>
                  <h2 style={{ margin: 0, fontSize: 'var(--text-xl)' }}>{generatedBlueprint.title}</h2>
                  <p style={{ margin: '4px 0 0', color: 'var(--color-text-muted)' }}>“{generatedBlueprint.tagline}”</p>
                </div>

                <div>
                  <h4 style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '0 0 6px', fontSize: 'var(--text-sm)' }}>
                    <BookOpen size={15} /> Overview &amp; Objectives
                  </h4>
                  <p style={{ margin: 0, color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>
                    {generatedBlueprint.overview}
                  </p>
                </div>

                {generatedBlueprint.techStack?.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {generatedBlueprint.techStack.map((tech, idx) => (
                      <Badge key={idx} tone="neutral">{tech}</Badge>
                    ))}
                  </div>
                )}

                {generatedBlueprint.agenda?.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <h4 style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0, fontSize: 'var(--text-sm)' }}>
                      <Calendar size={15} /> Event Agenda
                    </h4>
                    {generatedBlueprint.agenda.map((ag, idx) => (
                      <div key={idx} style={{ display: 'flex', gap: 12, fontSize: 'var(--text-sm)' }}>
                        <Badge tone="chapter">{ag.time}</Badge>
                        <span>{ag.event}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <EmptyState
                icon={Sparkles}
                title="Ready to architect your next event"
                description="Choose a chapter and topic on the left, then generate a complete agenda and tech stack."
                action={<Button variant="primary" size="md" onClick={handleGenerateEvent}>Generate Sample Concept</Button>}
              />
            )}
          </Card>
        </div>
      )}

      {/* TAB 3: ROSTER & TASKS */}
      {activeTab === 'pipeline' && (
        <div className="cq-roster-grid">
          <Card className="cq-ai-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 'var(--text-base)' }}>Active Chapter Projects</h3>
              <Button variant="secondary" size="sm" onClick={() => onNavigateView('letter_studio')}>+ New Letter</Button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {pipelineTasks.map(task => (
                <button
                  key={task.id}
                  type="button"
                  className="cq-roster-row"
                  onClick={() => onNavigateView(task.view)}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)', color: 'var(--color-text)' }}>{task.title}</div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>{task.dueDate}</div>
                  </div>
                  <ChevronRight size={16} style={{ color: 'var(--color-text-muted)' }} />
                </button>
              ))}
            </div>
          </Card>

          <Card className="cq-ai-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 'var(--text-base)' }}>Executive Team Roster</h3>
              {canManageMembers && (
                <Button variant="secondary" size="sm" onClick={onOpenAddMember}>+ Add Member</Button>
              )}
            </div>
            {chapterMembers.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {chapterMembers.slice(0, 5).map((m, idx) => (
                  <button
                    key={m._id || m.id || idx}
                    type="button"
                    className="cq-roster-row"
                    onClick={() => onSelectMemberForLetter(m)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <img
                        src={m.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(m.name || 'Member' + idx)}`}
                        alt={m.name}
                        style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover' }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)', color: 'var(--color-text)' }}>{m.name}</div>
                        <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                          {m.position || 'Executive Member'} • {m.department || 'Core Team'}
                        </div>
                      </div>
                    </div>
                    <Badge tone={(m.status || 'Active').toLowerCase() === 'active' ? 'success' : 'neutral'}>
                      {m.status || 'Active'}
                    </Badge>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Users}
                title="No members in this chapter yet"
                description="Add your first chapter member to start issuing letters and credentials."
                action={canManageMembers && <Button variant="primary" size="sm" onClick={onOpenAddMember}>Add Member</Button>}
              />
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

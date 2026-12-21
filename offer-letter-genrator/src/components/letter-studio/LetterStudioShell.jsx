import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import {
  Users,
  FileText,
  Download,
  MoreVertical,
  Mail,
  Printer,
  Zap,
  Save,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Eye
} from 'lucide-react';
import TeamRosterGrid from '../TeamRosterGrid';
import LetterControls from '../LetterControls';
import OfficialJoiningLetter from '../OfficialJoiningLetter';
import { Button, Tabs, Skeleton, Tooltip } from '../ui';
import './LetterStudioShell.css';

const DocumentationEditor = lazy(() => import('../docs/DocumentationEditor'));

export default function LetterStudioShell({
  members,
  activeOrg,
  activeClub,
  currentUser,
  selectedMember,
  onSelectMember,
  onOpenAddMemberModal,
  onOpenBatchModal,
  onOpenPromoteModal,
  onOpenEditModal,
  onDeleteMember,
  onMergeDuplicates,
  letterConfig,
  onChangeConfig,
  onSaveConfig,
  itmbuLogo,
  onUploadItmbuLogo,
  clubLogo,
  onUploadClubLogo,
  organizerSignatureImage,
  onUploadOrganizerSignature,
  advisorSignatureImage,
  onUploadAdvisorSignature,
  mentorSignatureImage,
  onUploadMentorSignature,
  onPrint,
  onDownloadPdf,
  onSendEmail,
  onApplyClubBranding
}) {
  const [studioTab, setStudioTab] = useState('team'); // 'team' | 'docs'
  const [mobilePane, setMobilePane] = useState('editor'); // 'roster' | 'editor' | 'preview'
  const [previewZoom, setPreviewZoom] = useState(0.68);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState('Saved'); // 'Saving...' | 'Saved just now' | 'Saved'
  const [hasLoadedDocs, setHasLoadedDocs] = useState(false);

  const moreRef = useRef(null);
  const autosaveTimerRef = useRef(null);
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (studioTab === 'docs') setHasLoadedDocs(true);
  }, [studioTab]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (moreRef.current && !moreRef.current.contains(e.target)) {
        setIsMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // 1-second debounced autosave on letterConfig change
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    setSaveStatus('Saving...');
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      if (onSaveConfig) onSaveConfig(true);
      setSaveStatus('Saved just now');
    }, 1000);
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [letterConfig]);

  const handleManualSave = () => {
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    if (onSaveConfig) onSaveConfig(false);
    setSaveStatus('Saved just now');
  };

  const hasMember = Boolean(selectedMember);
  const hasEmail = Boolean(selectedMember?.email || letterConfig?.memberEmail);

  return (
    <div className="cq-ls-shell no-print">
      {/* Sticky Top Studio Header */}
      <div className="cq-ls-sticky-bar">
        <div className="cq-ls-sticky-left">
          <Tabs
            activeId={studioTab}
            onChange={setStudioTab}
            items={[
              { id: 'team', label: 'Team', icon: Users },
              { id: 'docs', label: 'Documentation Editor', icon: FileText }
            ]}
          />

          <span className="cq-live-sync-pill" title="Changes sync to live preview & cloud">
            <span className="cq-live-dot" />
            Live sync
          </span>
        </div>

        {studioTab === 'team' && (
          <div className="cq-ls-sticky-right">
            <span className="cq-autosave-text">{saveStatus}</span>

            <Button variant="secondary" size="md" onClick={handleManualSave}>
              <Save size={15} />
              Save
            </Button>

            <Tooltip text={!hasMember ? 'Select a member from the roster first' : 'Download Full HD PDF'}>
              <Button
                variant="primary"
                size="md"
                disabled={!hasMember}
                onClick={onDownloadPdf}
              >
                <Download size={15} />
                Download PDF
              </Button>
            </Tooltip>

            <Tooltip text={!hasMember ? 'Select a member first' : (!hasEmail ? 'Add recipient email first' : `Send letter to ${selectedMember?.name}`)}>
              <Button
                variant="secondary"
                size="md"
                disabled={!hasMember || !hasEmail}
                onClick={onSendEmail}
              >
                <Mail size={15} />
                Send
              </Button>
            </Tooltip>

            <div className="cq-more-wrap" ref={moreRef}>
              <Button
                variant="secondary"
                size="md"
                onClick={() => setIsMoreOpen(prev => !prev)}
                aria-label="More letter actions"
                aria-expanded={isMoreOpen}
              >
                <span>More</span>
                <MoreVertical size={15} />
              </Button>

              {isMoreOpen && (
                <div className="cq-more-menu" role="menu">
                  <button
                    type="button"
                    className="cq-more-item"
                    disabled={!hasMember || !hasEmail}
                    title={!hasEmail ? 'Add recipient student email first' : `Send letter to ${selectedMember?.name}`}
                    onClick={() => {
                      setIsMoreOpen(false);
                      onSendEmail();
                    }}
                  >
                    <Mail size={15} />
                    <span>Send via Mail</span>
                  </button>

                  <button
                    type="button"
                    className="cq-more-item"
                    disabled={!hasMember}
                    title={!hasMember ? 'Select a member first' : 'Print joining letter'}
                    onClick={() => {
                      setIsMoreOpen(false);
                      onPrint();
                    }}
                  >
                    <Printer size={15} />
                    <span>Print</span>
                  </button>

                  <button
                    type="button"
                    className="cq-more-item"
                    onClick={() => {
                      setIsMoreOpen(false);
                      onOpenBatchModal();
                    }}
                  >
                    <Zap size={15} />
                    <span>Batch Print</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* TAB 1: TEAM (Always mounted to preserve state when switching tabs) */}
      <div style={{ display: studioTab === 'team' ? 'flex' : 'none', flexDirection: 'column', gap: 'var(--space-4)' }}>
        {/* Mobile 3-pane toggle */}
        <div className="cq-ls-mobile-toggle">
          <Button
            variant={mobilePane === 'roster' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setMobilePane('roster')}
          >
            <Users size={14} /> Roster
          </Button>
          <Button
            variant={mobilePane === 'editor' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setMobilePane('editor')}
          >
            <FileText size={14} /> Editor
          </Button>
          <Button
            variant={mobilePane === 'preview' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setMobilePane('preview')}
          >
            <Eye size={14} /> Preview
          </Button>
        </div>

        <div className="cq-ls-team-grid">
          {/* Left: Roster */}
          <div className={`cq-ls-col ${mobilePane !== 'roster' ? 'is-mobile-hidden' : ''}`}>
            <TeamRosterGrid
              members={members}
              activeOrg={activeOrg}
              currentUser={currentUser}
              selectedMember={selectedMember}
              onSelectMember={(m) => {
                onSelectMember(m);
                setMobilePane('editor');
              }}
              onOpenAddMemberModal={onOpenAddMemberModal}
              onOpenPromoteModal={onOpenPromoteModal}
              onDeleteMember={onDeleteMember}
              onMergeDuplicates={onMergeDuplicates}
            />
          </div>

          {/* Center: Editor Fields */}
          <div className={`cq-ls-col ${mobilePane !== 'editor' ? 'is-mobile-hidden' : ''}`}>
            <LetterControls
              member={selectedMember}
              config={letterConfig}
              clubConfig={activeClub}
              onChangeConfig={onChangeConfig}
              onEditMemberInRoster={onOpenEditModal}
              onSendEmail={onSendEmail}
              hasEmail={hasEmail}
              itmbuLogo={itmbuLogo}
              onUploadItmbuLogo={onUploadItmbuLogo}
              clubLogo={clubLogo}
              onUploadClubLogo={onUploadClubLogo}
              organizerSignatureImage={organizerSignatureImage}
              onUploadOrganizerSignature={onUploadOrganizerSignature}
              advisorSignatureImage={advisorSignatureImage}
              onUploadAdvisorSignature={onUploadAdvisorSignature}
              mentorSignatureImage={mentorSignatureImage}
              onUploadMentorSignature={onUploadMentorSignature}
            />
          </div>

          {/* Right: Always-Visible Live Letter Preview */}
          <div className={`cq-ls-col cq-ls-col-preview ${mobilePane !== 'preview' ? 'is-mobile-hidden' : ''}`}>
            <div className="cq-ls-preview-card">
              <div className="cq-ls-preview-bar">
                <span>Live Preview • {selectedMember?.name || 'No member selected'}</span>
                <div className="cq-ls-zoom-controls">
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={!hasMember || !hasEmail}
                    onClick={onSendEmail}
                    title={!hasEmail ? 'Add recipient email first' : `Send letter to ${selectedMember?.name}`}
                  >
                    <Mail size={13} />
                    <span>Send</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setPreviewZoom(z => Math.max(0.4, Math.round((z - 0.1) * 100) / 100))}
                    aria-label="Zoom out preview"
                  >
                    <ZoomOut size={14} />
                  </Button>
                  <span className="tabular-nums" style={{ minWidth: 38, textAlign: 'center' }}>
                    {Math.round(previewZoom * 100)}%
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setPreviewZoom(z => Math.min(1.2, Math.round((z + 0.1) * 100) / 100))}
                    aria-label="Zoom in preview"
                  >
                    <ZoomIn size={14} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setPreviewZoom(0.62)}
                    aria-label="Fit preview"
                    title="Fit to column"
                  >
                    <Maximize2 size={14} />
                  </Button>
                </div>
              </div>

              <div className="cq-ls-preview-viewport">
                <div
                  className="cq-ls-preview-scaler"
                  style={{
                    transform: `scale(${previewZoom})`,
                    width: 794,
                    marginBottom: `-${Math.round((1 - previewZoom) * 1123)}px`
                  }}
                >
                  <OfficialJoiningLetter
                    member={selectedMember}
                    config={letterConfig}
                    clubConfig={activeClub}
                    itmbuLogo={itmbuLogo}
                    clubLogo={clubLogo}
                    organizerSignatureImage={organizerSignatureImage}
                    advisorSignatureImage={advisorSignatureImage}
                    mentorSignatureImage={mentorSignatureImage}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* TAB 2: DOCUMENTATION EDITOR (Lazy-loaded on first open, then kept mounted) */}
      {hasLoadedDocs && (
        <div style={{ display: studioTab === 'docs' ? 'block' : 'none' }}>
          <Suspense fallback={<Skeleton height={520} />}>
            <DocumentationEditor
              activeOrg={activeOrg}
              clubConfig={activeClub}
              members={members}
              currentUser={currentUser}
              itmbuLogo={itmbuLogo}
              clubLogo={clubLogo}
              onApplyClubBranding={onApplyClubBranding}
            />
          </Suspense>
        </div>
      )}
    </div>
  );
}

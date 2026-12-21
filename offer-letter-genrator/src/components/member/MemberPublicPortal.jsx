import React from 'react';
import {
  LayoutDashboard,
  FileText,
  Award,
  Users,
  CalendarDays,
  DollarSign,
  Palette,
  MessageSquare,
  UserCheck,
  Mail,
  QrCode,
  ShieldCheck,
  ArrowRight
} from 'lucide-react';
import { Card, Badge, Button } from '../ui';
import { PORTAL_MODULES, DEFAULT_MEMBER_MODULES } from '../../config/modulePermissions';

const MODULE_ICONS = {
  member_portal: ShieldCheck,
  dashboard: LayoutDashboard,
  letter_studio: FileText,
  certificate_studio: Award,
  team_management: Users,
  event_management: CalendarDays,
  finance_hub: DollarSign,
  branding: Palette,
  club_queries: MessageSquare,
  my_space: UserCheck,
  email_dispatch: Mail,
  verify_qr: QrCode,
  event_checkin: QrCode
};

export default function MemberPublicPortal({
  currentUser,
  activeOrg = 'AWS_SBG',
  activeClub,
  allowedModules,
  onOpenModule
}) {
  const effectiveModules = Array.isArray(allowedModules) && allowedModules.length > 0
    ? allowedModules
    : DEFAULT_MEMBER_MODULES;

  const visibleCards = PORTAL_MODULES.filter(
    (m) => m.id !== 'member_portal' && effectiveModules.includes(m.id)
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Hero Banner */}
      <Card style={{ padding: 20, borderLeft: '4px solid var(--chapter-accent, #2563eb)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <ShieldCheck size={20} style={{ color: 'var(--chapter-accent, #2563eb)' }} />
              <h2 style={{ margin: 0, fontSize: 'var(--text-xl)', fontWeight: 700 }}>
                Welcome, {currentUser?.name || currentUser?.displayName || 'Member'}
              </h2>
              <Badge tone="neutral">{activeClub?.shortName || activeOrg}</Badge>
              <Badge tone="success">{currentUser?.role || 'member'}</Badge>
            </div>
            <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--color-text-muted)' }}>
              Your Member Portal displays only the modules enabled for you by your chapter Admin / Super Admin.
            </p>
          </div>

          {currentUser?.registration_token && (
            <div style={{
              padding: '8px 12px',
              borderRadius: 8,
              border: '1px dashed var(--chapter-accent, #2563eb)',
              background: 'var(--color-surface-alt, #f8fafc)'
            }}>
              <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--color-text-muted)', fontWeight: 700 }}>
                Registration Token
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, fontFamily: 'monospace' }}>
                {currentUser.registration_token}
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Assigned Modules Grid */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>
            Your Unlocked Modules ({visibleCards.length})
          </h3>
        </div>

        {visibleCards.length === 0 ? (
          <Card style={{ padding: 24, textAlign: 'center' }}>
            <p style={{ margin: 0, fontWeight: 600 }}>No extra modules assigned yet</p>
            <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--color-text-muted)' }}>
              When your Super Admin or Admin promotes your account, the modules they choose will appear here automatically.
            </p>
          </Card>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
            {visibleCards.map((mod) => {
              const Icon = MODULE_ICONS[mod.id] || ShieldCheck;
              return (
                <Card
                  key={mod.id}
                  style={{
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 12
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <span style={{
                        width: 32,
                        height: 32,
                        borderRadius: 8,
                        background: 'var(--color-surface-alt, #f1f5f9)',
                        color: 'var(--chapter-accent, #2563eb)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        <Icon size={17} />
                      </span>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{mod.label}</div>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)', lineHeight: 1.45 }}>
                      {mod.description}
                    </div>
                  </div>
                  <div>
                    <Button variant="secondary" size="sm" onClick={() => onOpenModule(mod.id)}>
                      Open Module <ArrowRight size={13} />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

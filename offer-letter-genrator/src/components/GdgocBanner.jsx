import React from 'react';

export const GDGOC_BANNER_THEMES = {
  yellow: { id: 'yellow', label: 'Gold / Yellow', bg: '#FFE680', accent: '#F9AB00', dot: '#E37400', ink: '#1E293B', sub: '#78350F' },
  blue: { id: 'blue', label: 'Sky / Blue', bg: '#CBEFFF', accent: '#22C1F1', dot: '#1D4ED8', ink: '#0F172A', sub: '#1E3A8A' },
  green: { id: 'green', label: 'Mint / Green', bg: '#C8F7C5', accent: '#22C55E', dot: '#15803D', ink: '#0F172A', sub: '#14532D' },
  pink: { id: 'pink', label: 'Coral / Pink', bg: '#FFD6E0', accent: '#F45D96', dot: '#DC2626', ink: '#0F172A', sub: '#881337' },
  dark: { id: 'dark', label: 'Dark Neon', bg: '#16181D', accent: '#38BDF8', dot: '#2563EB', ink: '#F8FAFC', sub: '#60A5FA' }
};

export const CHAPTER_BANNER_PRESETS = {
  AWS_SBG: {
    title: 'AWS Student Builder Group',
    subtitle: 'ITM (SLS) Baroda University',
    defaultVariant: 'amber',
    variants: {
      amber: { id: 'amber', label: 'AWS Amber', bg: '#FFEDD5', accent: '#FF9900', dot: '#C2410C', ink: '#0F172A', sub: '#7C2D12' },
      dark: { id: 'dark', label: 'AWS Squid Ink', bg: '#131A22', accent: '#FF9900', dot: '#38BDF8', ink: '#F8FAFC', sub: '#FDBA74' },
      blue: { id: 'blue', label: 'Cloud Blue', bg: '#DBEAFE', accent: '#3B82F6', dot: '#1D4ED8', ink: '#0F172A', sub: '#1E3A8A' },
      teal: { id: 'teal', label: 'Builder Teal', bg: '#CCFBF1', accent: '#14B8A6', dot: '#0F766E', ink: '#0F172A', sub: '#134E4A' }
    }
  },
  TECHNO_LAB: {
    title: 'Techno Lab',
    subtitle: 'Techno+Techies Community • ITM (SLS) Baroda University',
    defaultVariant: 'cyan',
    variants: {
      cyan: { id: 'cyan', label: 'Techno Cyan', bg: '#CFFAFE', accent: '#06B6D4', dot: '#0E7490', ink: '#0F172A', sub: '#164E63' },
      dark: { id: 'dark', label: 'Lab Dark', bg: '#0F172A', accent: '#22D3EE', dot: '#818CF8', ink: '#F8FAFC', sub: '#67E8F9' },
      indigo: { id: 'indigo', label: 'Research Indigo', bg: '#E0E7FF', accent: '#6366F1', dot: '#4338CA', ink: '#0F172A', sub: '#312E81' },
      green: { id: 'green', label: 'Lab Emerald', bg: '#D1FAE5', accent: '#10B981', dot: '#047857', ink: '#0F172A', sub: '#064E3B' }
    }
  },
  GDGOC: {
    title: 'Google Developer Group',
    subtitle: 'ITM (SLS) Baroda University',
    defaultVariant: 'yellow',
    variants: GDGOC_BANNER_THEMES
  }
};

export function getChapterBannerPalette(clubId = 'GDGOC', variant) {
  const preset = CHAPTER_BANNER_PRESETS[clubId] || CHAPTER_BANNER_PRESETS.GDGOC;
  const chosenKey = variant && preset.variants[variant] ? variant : preset.defaultVariant;
  return {
    title: preset.title,
    subtitle: preset.subtitle,
    variants: preset.variants,
    theme: preset.variants[chosenKey]
  };
}

/**
 * Generates chapter-specific geometric banner HTML for emails (AWS SBG, Techno Lab, GDGoC).
 */
export function buildChapterEmailBannerHtml(clubId = 'GDGOC', variant) {
  const { title, subtitle, theme: t } = getChapterBannerPalette(clubId, variant);

  if (clubId === 'AWS_SBG') {
    return `
      <div style="background-color:${t.bg};padding:22px 24px;border-bottom:2px solid ${t.accent};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="vertical-align:middle;">
              <svg width="240" height="52" viewBox="0 0 240 52" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;max-width:100%;">
                <rect x="4" y="8" width="54" height="28" rx="8" fill="${t.accent}" stroke="${t.ink}" stroke-width="1.6"/>
                <text x="31" y="27" text-anchor="middle" fill="${t.ink}" font-family="Arial,sans-serif" font-size="14" font-weight="900">AWS</text>
                <path d="M10 42 Q31 50 52 40" stroke="${t.dot}" stroke-width="2.5" stroke-linecap="round" fill="none"/>
                <path d="M78 34 H116 A10 10 0 0 0 116 14 A14 14 0 0 0 88 12 A11 11 0 0 0 78 34 Z" fill="none" stroke="${t.ink}" stroke-width="1.8"/>
                <rect x="136" y="10" width="24" height="24" rx="5" fill="${t.accent}" stroke="${t.ink}" stroke-width="1.6"/>
                <circle cx="148" cy="22" r="4" fill="${t.ink}"/>
                <line x1="168" y1="22" x2="210" y2="22" stroke="${t.dot}" stroke-width="2" stroke-dasharray="4 3"/>
                <circle cx="218" cy="22" r="6" fill="${t.accent}" stroke="${t.ink}" stroke-width="1.6"/>
              </svg>
              <div style="margin-top:8px;font-size:18px;font-weight:800;color:${t.ink};letter-spacing:-0.3px;">${title}</div>
              <div style="font-size:13px;font-weight:600;color:${t.sub};margin-top:2px;">${subtitle}</div>
            </td>
            <td align="right" style="vertical-align:middle;width:88px;">
              <svg width="80" height="80" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="12" y="14" width="56" height="14" rx="5" fill="${t.accent}" stroke="${t.ink}" stroke-width="1.6"/>
                <rect x="12" y="33" width="56" height="14" rx="5" fill="${t.dot}" stroke="${t.ink}" stroke-width="1.6"/>
                <path d="M16 58 Q40 70 64 56" stroke="${t.accent}" stroke-width="3" stroke-linecap="round" fill="none"/>
              </svg>
            </td>
          </tr>
        </table>
      </div>
    `;
  }

  if (clubId === 'TECHNO_LAB') {
    return `
      <div style="background-color:${t.bg};padding:22px 24px;border-bottom:2px solid ${t.accent};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="vertical-align:middle;">
              <svg width="240" height="52" viewBox="0 0 240 52" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;max-width:100%;">
                <polygon points="24,6 40,15 40,33 24,42 8,33 8,15" fill="${t.accent}" stroke="${t.ink}" stroke-width="1.6"/>
                <circle cx="24" cy="24" r="6" fill="${t.ink}"/>
                <line x1="40" y1="24" x2="72" y2="24" stroke="${t.ink}" stroke-width="1.8"/>
                <circle cx="80" cy="24" r="8" fill="none" stroke="${t.dot}" stroke-width="2"/>
                <circle cx="80" cy="24" r="3" fill="${t.dot}"/>
                <line x1="88" y1="24" x2="120" y2="24" stroke="${t.ink}" stroke-width="1.8"/>
                <rect x="122" y="10" width="90" height="28" rx="6" fill="none" stroke="${t.ink}" stroke-width="1.6"/>
                <text x="167" y="29" text-anchor="middle" fill="${t.ink}" font-family="monospace" font-size="13" font-weight="800">&lt;TECHNO/&gt;</text>
              </svg>
              <div style="margin-top:8px;font-size:18px;font-weight:800;color:${t.ink};letter-spacing:-0.3px;">${title}</div>
              <div style="font-size:13px;font-weight:600;color:${t.sub};margin-top:2px;">${subtitle}</div>
            </td>
            <td align="right" style="vertical-align:middle;width:88px;">
              <svg width="80" height="80" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
                <polygon points="40,10 66,25 66,55 40,70 14,55 14,25" fill="${t.accent}" stroke="${t.ink}" stroke-width="1.6"/>
                <circle cx="40" cy="40" r="11" fill="${t.bg}" stroke="${t.ink}" stroke-width="1.6"/>
                <circle cx="40" cy="40" r="4" fill="${t.dot}"/>
              </svg>
            </td>
          </tr>
        </table>
      </div>
    `;
  }

  // Default: GDGoC Google Developer Group Banner
  return `
    <div style="background-color:${t.bg};padding:22px 24px;border-bottom:2px solid ${t.ink};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
        <tr>
          <td style="vertical-align:middle;">
            <svg width="260" height="60" viewBox="0 0 260 60" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;max-width:100%;">
              <circle cx="24" cy="18" r="11" fill="${t.accent}" stroke="${t.ink}" stroke-width="1.6"/>
              <path d="M11 43 C11 33, 37 33, 37 43" stroke="${t.ink}" stroke-width="1.6" fill="none"/>
              <circle cx="50" cy="18" r="11" fill="${t.accent}" stroke="${t.ink}" stroke-width="1.6"/>
              <path d="M37 43 C37 33, 63 33, 63 43" stroke="${t.ink}" stroke-width="1.6" fill="none"/>
              <circle cx="76" cy="18" r="11" fill="${t.accent}" stroke="${t.ink}" stroke-width="1.6"/>
              <path d="M63 43 C63 33, 89 33, 89 43" stroke="${t.ink}" stroke-width="1.6" fill="none"/>
              <circle cx="102" cy="18" r="11" fill="${t.accent}" stroke="${t.ink}" stroke-width="1.6"/>
              <path d="M89 43 C89 33, 115 33, 115 43" stroke="${t.ink}" stroke-width="1.6" fill="none"/>
              <text x="128" y="38" fill="${t.ink}" font-size="36" font-weight="300" font-family="monospace">{</text>
              <circle cx="164" cy="28" r="18" stroke="${t.ink}" stroke-width="1.5" fill="none"/>
              <ellipse cx="164" cy="28" rx="8" ry="18" stroke="${t.ink}" stroke-width="1.3" fill="none"/>
              <line x1="146" y1="28" x2="182" y2="28" stroke="${t.ink}" stroke-width="1.3"/>
              <line x1="149" y1="19" x2="179" y2="19" stroke="${t.ink}" stroke-width="1.2"/>
              <line x1="149" y1="37" x2="179" y2="37" stroke="${t.ink}" stroke-width="1.2"/>
              <text x="188" y="38" fill="${t.ink}" font-size="36" font-weight="300" font-family="monospace">}</text>
            </svg>
            <div style="margin-top:8px;font-size:18px;font-weight:800;color:${t.ink};letter-spacing:-0.3px;">${title}</div>
            <div style="font-size:13px;font-weight:600;color:${t.sub};margin-top:2px;">${subtitle}</div>
          </td>
          <td align="right" style="vertical-align:middle;width:90px;">
            <svg width="84" height="84" viewBox="0 0 84 84" fill="none" xmlns="http://www.w3.org/2000/svg">
              <polygon points="18,10 34,10 20,74 4,74" fill="${t.accent}" stroke="${t.ink}" stroke-width="1.6"/>
              <polygon points="44,10 60,10 46,74 30,74" fill="${t.accent}" stroke="${t.ink}" stroke-width="1.6"/>
              <circle cx="70" cy="48" r="8" fill="${t.dot}" stroke="${t.ink}" stroke-width="1.6"/>
              <circle cx="67" cy="68" r="8" fill="${t.dot}" stroke="${t.ink}" stroke-width="1.6"/>
            </svg>
          </td>
        </tr>
      </table>
    </div>
  `;
}

export const buildGdgocEmailBannerHtml = (variant = 'yellow') =>
  buildChapterEmailBannerHtml('GDGOC', variant);

/**
 * Distinct Official Header Banner per Chapter (AWS SBG, Techno Lab, GDGoC) for Letter Studio & Preview.
 */
export default function ChapterBanner({ clubId = 'GDGOC', variant, clubLogo = null }) {
  const { title, subtitle, theme: t } = getChapterBannerPalette(clubId, variant);

  if (clubId === 'AWS_SBG') {
    return (
      <div
        className="gdgoc-official-banner"
        style={{
          backgroundColor: t.bg,
          border: `1.5px solid ${t.accent}`,
          borderRadius: 10,
          padding: '10px 16px',
          marginBottom: 12,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          <svg width="220" height="40" viewBox="0 0 240 44" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <rect x="2" y="4" width="52" height="24" rx="7" fill={t.accent} stroke={t.ink} strokeWidth="1.5" />
            <text x="28" y="21" textAnchor="middle" fill={t.ink} fontFamily="Arial, sans-serif" fontSize="13" fontWeight="900">AWS</text>
            <path d="M8 34 Q28 42 48 33" stroke={t.dot} strokeWidth="2.4" strokeLinecap="round" fill="none" />
            <path d="M72 28 H108 A9 9 0 0 0 108 10 A13 13 0 0 0 82 8 A10 10 0 0 0 72 28 Z" fill="none" stroke={t.ink} strokeWidth="1.6" />
            <rect x="128" y="6" width="22" height="22" rx="5" fill={t.accent} stroke={t.ink} strokeWidth="1.5" />
            <circle cx="139" cy="17" r="3.5" fill={t.ink} />
            <line x1="158" y1="17" x2="196" y2="17" stroke={t.dot} strokeWidth="2" strokeDasharray="4 3" />
            <circle cx="204" cy="17" r="5" fill={t.accent} stroke={t.ink} strokeWidth="1.5" />
          </svg>
          <div>
            <div style={{ fontSize: 15.5, fontWeight: 800, color: t.ink, lineHeight: 1.15 }}>{title}</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: t.sub }}>{subtitle}</div>
          </div>
        </div>

        <svg width="64" height="64" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <rect x="12" y="14" width="56" height="14" rx="5" fill={t.accent} stroke={t.ink} strokeWidth="1.6" />
          <rect x="12" y="33" width="56" height="14" rx="5" fill={t.dot} stroke={t.ink} strokeWidth="1.6" />
          <path d="M16 58 Q40 70 64 56" stroke={t.accent} strokeWidth="3" strokeLinecap="round" fill="none" />
        </svg>
      </div>
    );
  }

  if (clubId === 'TECHNO_LAB') {
    return (
      <div
        className="gdgoc-official-banner"
        style={{
          backgroundColor: t.bg,
          border: `1.5px solid ${t.accent}`,
          borderRadius: 10,
          padding: '10px 16px',
          marginBottom: 12,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          <svg width="220" height="40" viewBox="0 0 240 44" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <polygon points="22,4 37,13 37,30 22,39 7,30 7,13" fill={t.accent} stroke={t.ink} strokeWidth="1.5" />
            <circle cx="22" cy="21" r="5" fill={t.ink} />
            <line x1="37" y1="21" x2="68" y2="21" stroke={t.ink} strokeWidth="1.6" />
            <circle cx="76" cy="21" r="7" fill="none" stroke={t.dot} strokeWidth="2" />
            <circle cx="76" cy="21" r="2.5" fill={t.dot} />
            <line x1="83" y1="21" x2="114" y2="21" stroke={t.ink} strokeWidth="1.6" />
            <rect x="116" y="8" width="90" height="26" rx="6" fill="none" stroke={t.ink} strokeWidth="1.5" />
            <text x="161" y="25" textAnchor="middle" fill={t.ink} fontFamily="monospace" fontSize="12" fontWeight="800">&lt;TECHNO/&gt;</text>
          </svg>
          <div>
            <div style={{ fontSize: 15.5, fontWeight: 800, color: t.ink, lineHeight: 1.15 }}>{title}</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: t.sub }}>{subtitle}</div>
          </div>
        </div>

        {clubLogo ? (
          <img
            src={clubLogo}
            alt="Techno Lab Logo"
            style={{ height: 56, maxWidth: 110, objectFit: 'contain', borderRadius: 8 }}
          />
        ) : (
          <div
            style={{
              padding: '8px 14px',
              borderRadius: 10,
              background: t.accent,
              border: `1.5px solid ${t.ink}`,
              color: t.ink,
              fontWeight: 900,
              fontSize: 13,
              letterSpacing: '0.5px',
              textAlign: 'center',
              lineHeight: 1.2
            }}
          >
            TECHNO<br />LAB
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="gdgoc-official-banner"
      style={{
        backgroundColor: t.bg,
        border: `1.5px solid ${t.ink}`,
        borderRadius: 10,
        padding: '10px 16px',
        marginBottom: 12,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <svg width="230" height="44" viewBox="0 0 260 54" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <circle cx="22" cy="16" r="10" fill={t.accent} stroke={t.ink} strokeWidth="1.6" />
          <path d="M10 39 C10 30, 34 30, 34 39" stroke={t.ink} strokeWidth="1.6" fill="none" />
          <circle cx="46" cy="16" r="10" fill={t.accent} stroke={t.ink} strokeWidth="1.6" />
          <path d="M34 39 C34 30, 58 30, 58 39" stroke={t.ink} strokeWidth="1.6" fill="none" />
          <circle cx="70" cy="16" r="10" fill={t.accent} stroke={t.ink} strokeWidth="1.6" />
          <path d="M58 39 C58 30, 82 30, 82 39" stroke={t.ink} strokeWidth="1.6" fill="none" />
          <circle cx="94" cy="16" r="10" fill={t.accent} stroke={t.ink} strokeWidth="1.6" />
          <path d="M82 39 C82 30, 106 30, 106 39" stroke={t.ink} strokeWidth="1.6" fill="none" />

          <text x="118" y="34" fill={t.ink} fontSize="34" fontWeight="300" fontFamily="monospace">{'{'}</text>
          <circle cx="152" cy="24" r="16" stroke={t.ink} strokeWidth="1.5" fill="none" />
          <ellipse cx="152" cy="24" rx="7" ry="16" stroke={t.ink} strokeWidth="1.3" fill="none" />
          <line x1="136" y1="24" x2="168" y2="24" stroke={t.ink} strokeWidth="1.3" />
          <line x1="139" y1="16" x2="165" y2="16" stroke={t.ink} strokeWidth="1.2" />
          <line x1="139" y1="32" x2="165" y2="32" stroke={t.ink} strokeWidth="1.2" />
          <text x="174" y="34" fill={t.ink} fontSize="34" fontWeight="300" fontFamily="monospace">{'}'}</text>
        </svg>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <svg width="32" height="19" viewBox="0 0 120 76" fill="none" aria-hidden="true">
            <line x1="42" y1="12" x2="16" y2="38" stroke={t.dot} strokeWidth="14" strokeLinecap="round" />
            <line x1="16" y1="38" x2="42" y2="64" stroke={t.accent} strokeWidth="14" strokeLinecap="round" />
            <line x1="78" y1="12" x2="104" y2="38" stroke={t.accent} strokeWidth="14" strokeLinecap="round" />
            <line x1="104" y1="38" x2="78" y2="64" stroke={t.dot} strokeWidth="14" strokeLinecap="round" />
          </svg>
          <div>
            <div style={{ fontSize: 15.5, fontWeight: 800, color: t.ink, lineHeight: 1.15 }}>
              {title}
            </div>
            <div style={{ fontSize: 11, fontWeight: 700, color: t.sub }}>
              {subtitle}
            </div>
          </div>
        </div>
      </div>

      <svg width="66" height="66" viewBox="0 0 84 84" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <polygon points="18,10 34,10 20,74 4,74" fill={t.accent} stroke={t.ink} strokeWidth="1.6" />
        <polygon points="44,10 60,10 46,74 30,74" fill={t.accent} stroke={t.ink} strokeWidth="1.6" />
        <circle cx="70" cy="48" r="8" fill={t.dot} stroke={t.ink} strokeWidth="1.6" />
        <circle cx="67" cy="68" r="8" fill={t.dot} stroke={t.ink} strokeWidth="1.6" />
      </svg>
    </div>
  );
}

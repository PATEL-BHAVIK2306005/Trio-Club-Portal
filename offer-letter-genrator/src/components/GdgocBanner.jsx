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
      blue: { id: 'blue', label: 'Cloud Blue', bg: '#DBEAFE', accent: '#3B82F6', dot: '#1D4ED8', ink: '#0F172A', sub: '#1E3A8A' },
      teal: { id: 'teal', label: 'Builder Teal', bg: '#CCFBF1', accent: '#14B8A6', dot: '#0F766E', ink: '#0F172A', sub: '#134E4A' },
      yellow: { id: 'yellow', label: 'Gold', bg: '#FEF3C7', accent: '#F59E0B', dot: '#B45309', ink: '#0F172A', sub: '#78350F' }
    }
  },
  TECHNO_LAB: {
    title: 'Techno Lab',
    subtitle: 'ITM (SLS) Baroda University',
    defaultVariant: 'cyan',
    variants: {
      cyan: { id: 'cyan', label: 'Techno Cyan', bg: '#CFFAFE', accent: '#06B6D4', dot: '#0E7490', ink: '#0F172A', sub: '#164E63' },
      indigo: { id: 'indigo', label: 'Research Indigo', bg: '#E0E7FF', accent: '#6366F1', dot: '#4338CA', ink: '#0F172A', sub: '#312E81' },
      green: { id: 'green', label: 'Lab Emerald', bg: '#D1FAE5', accent: '#10B981', dot: '#047857', ink: '#0F172A', sub: '#064E3B' },
      pink: { id: 'pink', label: 'Innovation Coral', bg: '#FCE7F3', accent: '#EC4899', dot: '#BE185D', ink: '#0F172A', sub: '#831843' }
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
 * Generates unified geometric banner HTML for emails across GDGoC, AWS SBG, and Techno Lab.
 */
export function buildChapterEmailBannerHtml(clubId = 'GDGOC', variant) {
  const { title, subtitle, theme: t } = getChapterBannerPalette(clubId, variant);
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
 * Official geometric chapter banner for GDGoC, AWS SBG, and Techno Lab letters.
 */
export default function ChapterBanner({ clubId = 'GDGOC', variant }) {
  const { title, subtitle, theme: t } = getChapterBannerPalette(clubId, variant);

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

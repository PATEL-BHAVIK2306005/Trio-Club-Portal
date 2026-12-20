/**
 * Centralized Quad Campus Club (QCC) Brand Configuration
 * Single source of truth for product name, initials, subtitle, and page titles.
 */

export const APP_NAME = 'Quad Campus Club';
export const APP_SHORT_NAME = 'QCC';
export const APP_SUBTITLE = 'ITM (SLS) Baroda University';
export const LOGO_INITIALS = 'QC';
export const PAGE_TITLE_SUFFIX = 'Quad Campus Club Offerletter';

export const BRAND_CHAPTER_SLOTS = [
  { code: 'AWS_SBG', label: 'AWS SBG', color: '#ff9900', active: true },
  { code: 'TECHNO_LAB', label: 'Techno Lab', color: '#38bdf8', active: true },
  { code: 'GDGOC', label: 'GDGoC', color: '#4285f4', active: true },
  { code: 'CHAPTER_4', label: '4th Club Coming Soon', color: '#94a3b8', active: false }
];

export function formatPageTitle(pageTitle) {
  return pageTitle ? `${pageTitle} | ${PAGE_TITLE_SUFFIX}` : PAGE_TITLE_SUFFIX;
}

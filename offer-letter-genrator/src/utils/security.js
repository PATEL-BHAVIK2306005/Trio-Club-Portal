import DOMPurify from 'dompurify';

/**
 * Escape untrusted text before interpolating into HTML email templates or strings.
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Sanitize an HTML fragment with DOMPurify before passing to dangerouslySetInnerHTML.
 */
export function sanitizeHtml(dirtyHtml, options = {}) {
  if (!dirtyHtml) return '';
  return DOMPurify.sanitize(String(dirtyHtml), {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur'],
    ...options
  });
}

/**
 * Strip HTML tags safely without writing raw HTML to innerHTML on a live DOM node.
 */
export function stripHtml(dirtyHtml) {
  if (!dirtyHtml) return '';
  return DOMPurify.sanitize(String(dirtyHtml), { ALLOWED_TAGS: [], ALLOWED_ATTR: [] }).trim();
}

/**
 * Build Authorization Bearer header from the active Supabase session.
 */
export async function getSupabaseAuthHeaders(supabaseClient) {
  if (!supabaseClient) return {};
  try {
    const { data } = await supabaseClient.auth.getSession();
    const token = data?.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

/**
 * Validate external URL schemes so javascript: / data: links cannot sneak into templates.
 */
export function safeUrl(url, fallback = '#') {
  if (!url) return fallback;
  try {
    const parsed = new URL(String(url), window.location.origin);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
      return parsed.href;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

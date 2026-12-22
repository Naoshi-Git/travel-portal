/* ==========================================================================
   Travel Portal Core — Shared Utilities
   ========================================================================== */

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function safeHref(url) {
  const s = String(url ?? '').trim();
  if (/^(?:https?:\/\/|tel:|\.\.?\/|#)/i.test(s)) return s;
  return '#';
}

export function prefersReducedMotion() {
  try {
    return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  } catch {
    return false;
  }
}

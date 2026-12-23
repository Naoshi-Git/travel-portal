/* ==========================================================================
   Travel Portal Core — 座標計算（点はすべて [lng, lat, 標高m?]）
   ========================================================================== */

const RAD = Math.PI / 180;
const EARTH_M = 6371008.8;

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smoother = (t) => { const x = clamp(t, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
/** a から b への最短回転を -180〜180 で返す */
export const turn = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;

export function distanceM(a, b) {
  const dLat = (b[1] - a[1]) * RAD;
  const dLng = (b[0] - a[0]) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function bearing(a, b) {
  const dLng = (b[0] - a[0]) * RAD;
  const y = Math.sin(dLng) * Math.cos(b[1] * RAD);
  const x = Math.cos(a[1] * RAD) * Math.sin(b[1] * RAD) - Math.sin(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.cos(dLng);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}

export function greatCircle(a, b, steps = 48) {
  const v = (p) => [Math.cos(p[1] * RAD) * Math.cos(p[0] * RAD), Math.cos(p[1] * RAD) * Math.sin(p[0] * RAD), Math.sin(p[1] * RAD)];
  const va = v(a);
  const vb = v(b);
  const w = distanceM(a, b) / EARTH_M;
  if (w < 1e-9) return [a, b];
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const p = va.map((x, k) => (Math.sin((1 - t) * w) * x + Math.sin(t * w) * vb[k]) / Math.sin(w));
    return [Math.atan2(p[1], p[0]) / RAD, Math.atan2(p[2], Math.hypot(p[0], p[1])) / RAD, mix(a[2] || 0, b[2] || 0, t)];
  });
}

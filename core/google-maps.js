/* ==========================================================================
   Travel Portal Core — Google Maps JavaScript API の読み込みと失敗検知
   キー未設定・オフライン・認証エラー・無料枠上限のときは例外を投げ、
   呼び出し側が Leaflet / MapLibre へ切り替える
   ========================================================================== */

import { GOOGLE_MAPS_API_KEY } from './maps-config.js';

const LOAD_TIMEOUT_MS = 8000;
const PAUSE_KEY = 'tp_google_paused_until';
const PAUSE_MS = 30 * 60 * 1000;
const SLOW_PAUSE_MS = 2 * 60 * 1000;

let loading = null;
let pausedInMemory = 0; // sessionStorage が使えない環境用
const failureListeners = new Set();

function pausedUntil() {
  try { return Math.max(pausedInMemory, Number(sessionStorage.getItem(PAUSE_KEY)) || 0); } catch { return pausedInMemory; }
}

export function canUseGoogleMaps() {
  return Boolean(GOOGLE_MAPS_API_KEY) && navigator.onLine !== false && Date.now() > pausedUntil();
}

function pause(ms) {
  pausedInMemory = Date.now() + ms;
  try { sessionStorage.setItem(PAUSE_KEY, String(pausedInMemory)); } catch {}
}

/** 認証・上限エラーの後は、しばらく Google へ再要求しない */
export function reportGoogleFailure() {
  if (Date.now() <= pausedUntil()) return;
  pause(PAUSE_MS);
  for (const fn of [...failureListeners]) fn();
}

export function onGoogleFailure(fn) {
  failureListeners.add(fn);
  return () => failureListeners.delete(fn);
}

/**
 * 無料枠の上限（OverQuotaMapError）では gm_authFailure も gmp-error も呼ばれず、
 * コンソールにだけ出る（2026-12 に上限 0 で実測）。そのため出力を見て検知する。
 */
let watching = false;
function watchConsoleErrors() {
  if (watching) return;
  watching = true;
  const original = console.error;
  console.error = (...args) => {
    original.apply(console, args);
    if (/^Google Maps JavaScript API error: \w+MapError/.test(String(args[0]))) reportGoogleFailure();
  };
}

function loadScript() {
  watchConsoleErrors();
  if (window.google?.maps?.importLibrary) return Promise.resolve(); // 時間切れの後に遅れて届いていた場合
  return new Promise((resolve, reject) => {
    window.gm_authFailure = reportGoogleFailure;
    window.__tpGoogleReady = () => { clearTimeout(timer); resolve(); };
    const s = document.createElement('script');
    const timer = setTimeout(() => {
      s.remove();
      pause(SLOW_PAUSE_MS); // 電波が弱い場所で、開くたびに待たせない
      reject(new Error('Google Maps: timeout'));
    }, LOAD_TIMEOUT_MS);
    const q = new URLSearchParams({
      key: GOOGLE_MAPS_API_KEY,
      v: 'quarterly',
      language: 'ja',
      loading: 'async',
      callback: '__tpGoogleReady',
      auth_referrer_policy: 'origin'
    });
    s.src = `https://maps.googleapis.com/maps/api/js?${q}`;
    s.onerror = () => { clearTimeout(timer); s.remove(); reject(new Error('Google Maps: network')); };
    document.head.append(s);
  });
}

export async function importGoogleLibrary(name) {
  if (!canUseGoogleMaps()) throw new Error('Google Maps: unavailable');
  loading ||= loadScript().catch((err) => { loading = null; throw err; });
  await loading;
  return window.google.maps.importLibrary(name);
}

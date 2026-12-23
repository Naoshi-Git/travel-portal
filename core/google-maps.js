/* ==========================================================================
   Travel Portal Core — Google Maps JavaScript API の読み込みと失敗検知
   キー未設定・オフライン・認証エラー・無料枠上限のときは例外を投げ、
   2D は呼び出し側が Leaflet へ切り替え、3D は入口ごと隠す
   ========================================================================== */

import { GOOGLE_MAPS_API_KEY } from './maps-config.js';

const LOAD_TIMEOUT_MS = 8000;
const PAUSE_MS = 30 * 60 * 1000;
const SLOW_PAUSE_MS = 2 * 60 * 1000;

let loading = null;
let reportedUntil = 0; // このページで通知済みの期限（別タブの記録とは分ける）
const failureListeners = new Set();
const pauseListeners = new Set();

/** 失敗したあと、しばらく使わないための時刻。無料枠は 2D と 3D で別なので分けて持つ */
function createPause(key, getStore) {
  let memory = 0; // 保存領域が使えない環境用
  return {
    active() {
      try { memory = Math.max(memory, Number(getStore().getItem(key)) || 0); } catch {}
      return Date.now() <= memory;
    },
    set(ms) {
      memory = Date.now() + ms;
      try { getStore().setItem(key, String(memory)); } catch {}
      for (const fn of [...pauseListeners]) fn();
    }
  };
}
const mapPause = createPause('tp_google_paused_until', () => sessionStorage);
const flyPause = createPause('tp_fly_paused_until', () => localStorage);
let scope = mapPause;

/** 3D 画面での失敗は 3D だけの停止として記録する */
export function useFlyScope() { scope = flyPause; }

export function canUseGoogleMaps() {
  return Boolean(GOOGLE_MAPS_API_KEY) && navigator.onLine !== false && !mapPause.active();
}

/** 3Dフライトを開けるか。開けないときは入口を出さない */
export function canFly() {
  return canUseGoogleMaps() && !flyPause.active();
}

/** 3Dフライトを開けるかどうかが変わりうるときに呼ぶ */
export function watchCanFly(fn) {
  const check = () => fn(canFly());
  for (const type of ['online', 'offline', 'pageshow', 'focus']) window.addEventListener(type, check);
  document.addEventListener('visibilitychange', check);
  setInterval(check, 60 * 1000); // 停止の期限切れ
  pauseListeners.add(check);
  check();
}

/** 認証・上限エラーの後は、しばらく Google へ再要求しない */
export function reportGoogleFailure() {
  if (Date.now() <= reportedUntil) return;
  reportedUntil = Date.now() + PAUSE_MS;
  scope.set(PAUSE_MS);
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
      mapPause.set(SLOW_PAUSE_MS); // 電波が弱い場所で、開くたびに待たせない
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

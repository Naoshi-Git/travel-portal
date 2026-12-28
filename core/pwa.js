/* ==========================================================================
   Travel Portal Core — PWA Install Guide & Service Worker Helpers
   ========================================================================== */

import { esc } from './utils.js';

export function isStandalone() {
  try {
    return Boolean(
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.navigator?.standalone === true
    );
  } catch {
    return false;
  }
}

export function detectInstallEnv() {
  const ua = String(navigator.userAgent || '');
  const isIos = /iP(?:hone|ad|od)/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIos) {
    if (/(GSA\/|Instagram|FBAN|FBAV|\bLine\/|Twitter|MicroMessenger)/i.test(ua)) return 'ios-inapp';
    if (/CriOS/i.test(ua)) return 'ios-chrome';
    if (!/Safari/i.test(ua)) return 'ios-inapp';
    return 'ios-safari';
  }
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

const SVG_SAFARI_SHARE = `
<svg viewBox="0 0 320 62" width="100%" height="62" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Safariの共有ボタン">
  <rect x="2" y="4" width="316" height="54" rx="10" fill="var(--t3-surface)" stroke="var(--t3-border-strong)"/>
  <path d="M30 31l8-8m-8 8l8 8" stroke="var(--t3-text-muted)" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M78 31l-8-8m8 8l-8 8" stroke="var(--t3-text-muted)" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.4"/>
  <rect x="138" y="10" width="44" height="42" rx="8" fill="var(--t3-accent-soft)" stroke="var(--t3-accent)" stroke-width="1.6"/>
  <path d="M160 19v15m0-15l-5 5m5-5l5 5" stroke="var(--t3-accent)" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M152 29v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V29" stroke="var(--t3-accent)" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  <rect x="228" y="21" width="16" height="20" rx="2" fill="none" stroke="var(--t3-text-muted)" stroke-width="1.8"/>
  <rect x="274" y="22" width="18" height="18" rx="3" fill="none" stroke="var(--t3-text-muted)" stroke-width="1.8"/>
</svg>`;

const SVG_ADD_HOME = `
<svg viewBox="0 0 320 52" width="100%" height="52" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="ホーム画面に追加">
  <rect x="2" y="4" width="316" height="44" rx="8" fill="var(--t3-surface)" stroke="var(--t3-accent)" stroke-width="1.5"/>
  <text x="18" y="31" font-size="13.5" font-weight="700" fill="var(--t3-text)" font-family="sans-serif">ホーム画面に追加</text>
  <rect x="276" y="14" width="24" height="24" rx="5" fill="none" stroke="var(--t3-accent)" stroke-width="2"/>
  <path d="M288 20v12m-6-6h12" stroke="var(--t3-accent)" stroke-width="2" stroke-linecap="round"/>
</svg>`;

const SVG_INAPP_OPEN = `
<svg viewBox="0 0 320 56" width="100%" height="56" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Safariで開く">
  <rect x="2" y="4" width="316" height="48" rx="8" fill="var(--t3-surface)" stroke="var(--t3-border-strong)"/>
  <text x="16" y="33" font-size="12.5" font-weight="700" fill="var(--t3-text)" font-family="sans-serif">右下のコンパス / 「デフォルトのブラウザで開く」</text>
  <circle cx="290" cy="28" r="13" fill="var(--t3-accent-soft)" stroke="var(--t3-accent)" stroke-width="1.6"/>
  <polygon points="295,23 288,26 285,33 292,30" fill="var(--t3-accent)"/>
</svg>`;

export function buildPwaGuideHtml(env = detectInstallEnv(), { appTitle = 'Travel Portal', offlineHint = '電波が弱い移動先でもアプリのように素早く開けます。' } = {}) {
  if (env === 'ios-inapp') {
    return `
      <p style="font-size:13px;color:var(--t3-text-secondary);margin:0 0 12px;">
        LINEやGoogleアプリ内のブラウザからはホーム画面に追加できません。先に <strong>Safari</strong> で開き直してください。
      </p>
      <div class="pwa-step">
        <div class="pwa-step-num">1</div>
        <div style="flex:1;">
          <div style="font-size:13px;font-weight:700;">右下のメニューから「Safariで開く」をタップ</div>
          <div class="pwa-svg-box">${SVG_INAPP_OPEN}</div>
        </div>
      </div>
      <div class="pwa-step">
        <div class="pwa-step-num">2</div>
        <div style="flex:1;">
          <div style="font-size:13px;font-weight:700;">Safari下部の「共有」→「ホーム画面に追加」</div>
          <div class="pwa-svg-box">${SVG_ADD_HOME}</div>
        </div>
      </div>
    `;
  }

  if (env === 'ios-chrome') {
    return `
      <p style="font-size:13px;color:var(--t3-text-secondary);margin:0 0 12px;">
        iPhoneのChromeからホーム画面に追加すると、${esc(offlineHint)}
      </p>
      <div class="pwa-step">
        <div class="pwa-step-num">1</div>
        <div style="flex:1;">
          <div style="font-size:13px;font-weight:700;">アドレスバー右端の「共有」アイコンをタップ</div>
          <div class="pwa-svg-box">${SVG_SAFARI_SHARE}</div>
        </div>
      </div>
      <div class="pwa-step">
        <div class="pwa-step-num">2</div>
        <div style="flex:1;">
          <div style="font-size:13px;font-weight:700;">下にスクロールして「ホーム画面に追加」→「追加」</div>
          <div class="pwa-svg-box">${SVG_ADD_HOME}</div>
        </div>
      </div>
    `;
  }

  if (env === 'android') {
    return `
      <p style="font-size:13px;color:var(--t3-text-secondary);margin:0 0 12px;">
        AndroidのChromeから「アプリをインストール」すると、ホーム画面に ${esc(appTitle)} のアイコンが追加されます。
      </p>
      <div class="pwa-step">
        <div class="pwa-step-num">1</div>
        <div><strong style="font-size:13px;">右上のメニュー（⋮）をタップ</strong></div>
      </div>
      <div class="pwa-step">
        <div class="pwa-step-num">2</div>
        <div><strong style="font-size:13px;">「ホーム画面に追加」または「アプリをインストール」を選択</strong></div>
      </div>
    `;
  }

  if (env === 'desktop') {
    return `
      <p style="font-size:13px;color:var(--t3-text-secondary);margin:0 0 12px;">
        PCブラウザでも ${esc(appTitle)} をアプリとして追加できます。${esc(offlineHint)}
      </p>
      <div class="pwa-step">
        <div class="pwa-step-num">1</div>
        <div style="flex:1;">
          <div style="font-size:13px;font-weight:700;">Chrome / Edge のアドレスバー右端にあるインストールアイコンをクリック</div>
          <div style="font-size:11.5px;color:var(--t3-text-muted);margin-top:2px;">表示されない場合は右上メニューから「アプリ」または「キャスト、保存、共有」→「インストール」を選びます。</div>
        </div>
      </div>
      <div class="pwa-step">
        <div class="pwa-step-num">2</div>
        <div style="flex:1;">
          <div style="font-size:13px;font-weight:700;">Mac の Safari ではメニューバーの「ファイル」→「Dock に追加…」を選択</div>
          <div style="font-size:11.5px;color:var(--t3-text-muted);margin-top:2px;">独立したアプリウィンドウとして起動できるようになります。</div>
        </div>
      </div>
      <div class="pwa-step">
        <div class="pwa-step-num">3</div>
        <div style="flex:1;">
          <div style="font-size:13px;font-weight:700;">スマートフォンで使う場合は、端末のブラウザから同じURLを開く</div>
          <div style="font-size:11.5px;color:var(--t3-text-muted);margin-top:2px;">iPhone（Safari / Chrome）や Android（Chrome）で開くと、それぞれの「ホーム画面に追加」手順が表示されます。</div>
        </div>
      </div>
    `;
  }

  return `
    <p style="font-size:13px;color:var(--t3-text-secondary);margin:0 0 12px;">
      ホーム画面に追加しておくと、${esc(offlineHint)}
    </p>
    <div class="pwa-step">
      <div class="pwa-step-num">1</div>
      <div style="flex:1;">
        <div style="font-size:13px;font-weight:700;">Safari下部の「共有」ボタンをタップ</div>
        <div class="pwa-svg-box">${SVG_SAFARI_SHARE}</div>
      </div>
    </div>
    <div class="pwa-step">
      <div class="pwa-step-num">2</div>
      <div style="flex:1;">
        <div style="font-size:13px;font-weight:700;">少し下にスクロールして「ホーム画面に追加」</div>
        <div class="pwa-svg-box">${SVG_ADD_HOME}</div>
      </div>
    </div>
    <div class="pwa-step">
      <div class="pwa-step-num">3</div>
      <div style="flex:1;">
        <div style="font-size:13px;font-weight:700;">右上の「追加」をタップして完了</div>
        <div style="font-size:11.5px;color:var(--t3-text-muted);margin-top:2px;">アプリアイコンがホーム画面に並びます。</div>
      </div>
    </div>
  `;
}

export function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
        reg.update().catch(() => {});
      }).catch(() => {});
    });
  }
}

export function cleanCacheBustParam() {
  try {
    const u = new URL(window.location.href);
    if (u.searchParams.has('_cb')) {
      u.searchParams.delete('_cb');
      history.replaceState(null, '', u.pathname + (u.search ? u.search : '') + u.hash);
    }
  } catch {}
}

async function checkOnlineReachable(timeoutMs = 3000) {
  if (navigator.onLine === false) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`./trips/manifest.json?_ping=${Date.now()}`, { cache: 'no-store', signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function reloadFresh({ clearAll = false } = {}) {
  try {
    if (clearAll) {
      const online = await checkOnlineReachable();
      if (!online) return { ok: false, reason: 'offline' };
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } else if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) await reg.update().catch(() => {});
    }
  } catch {
    return { ok: false, reason: 'error' };
  }
  const u = new URL(window.location.href);
  u.searchParams.set('_cb', String(Date.now()));
  window.location.replace(u.toString());
  return { ok: true };
}

export async function clearPwaCache() {
  return await reloadFresh({ clearAll: true });
}

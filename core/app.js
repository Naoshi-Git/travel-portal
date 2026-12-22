/* ==========================================================================
   Travel Portal Core — Multi-Trip Mobile-First SPA Controller
   Loads trips/manifest.json + trips/<id>/data.json + trips/<id>/theme.css
   ========================================================================== */

import {
  isStandalone,
  detectInstallEnv,
  buildPwaGuideHtml,
  registerServiceWorker,
  cleanCacheBustParam,
  reloadFresh,
  clearPwaCache
} from './pwa.js';
import { createMapController, haversineKm } from './map.js';
import { renderGuideView, bindGuideEvents } from './guide.js';

const GLOBAL_KEYS = {
  theme: 'tp_theme',
  lastTrip: 'tp_last_trip',
  pwaDismissed: 'tp_pwa_dismissed'
};

const SVG_ICONS = {
  chevronLeft: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  chevronRight: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
  car: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h14v-5l-2-5H7l-2 5v5z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/><path d="M5 12h14"/></svg>',
  train: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="14" rx="2"/><path d="M4 11h16M8 17l-2 4m10-4l2 4"/><circle cx="8" cy="14" r="1"/><circle cx="16" cy="14" r="1"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  pin: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/></svg>',
  book: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  stay: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10l9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/></svg>',
  cube: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.27 6.96L12 12.01l8.73-5.05M12 22.08V12"/></svg>',
  layers: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
  maximize: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
  directions: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>',
  external: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
  phone: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
  share: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0-12l-4 4m4-4l4 4"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
  close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'
};

const QUICK_ICON_MAP = {
  plan: SVG_ICONS.calendar,
  map: SVG_ICONS.pin,
  guide: SVG_ICONS.book,
  stay: SVG_ICONS.stay,
  '3d': SVG_ICONS.cube,
  external: SVG_ICONS.external
};

let manifest = { defaultTripId: '', trips: [] };
let trip = null;
let splashTimer = null;
let heroAutoTimer = null;
let loadSeq = 0;

function safeHref(url) {
  const s = String(url ?? '').trim();
  if (/^(?:https?:|tel:|\.?\/)/i.test(s)) return s;
  return '#';
}

function loadLegacyJson(newKey, legacyKey, fallback) {
  const v = loadJson(newKey, undefined);
  if (v !== undefined) return v;
  const legacy = loadJson(legacyKey, undefined);
  return legacy !== undefined ? legacy : fallback;
}

const state = {
  tab: 'home',
  heroIndex: 0,
  planDayIdx: 0,
  dayCourseMap: {},
  planSlideDir: null,
  mapFilter: 'all',
  mapLayer: 'pale',
  selectedSpotId: null,
  userLoc: null,
  guideChapterId: null,
  guideZoom: { scale: 1, x: 0, y: 0 },
  openDiscoveryId: null,
  checklist: {},
  pwaDismissed: loadLegacyJson(GLOBAL_KEYS.pwaDismissed, 'ymg26_pwa_dismissed', false)
};

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw !== null ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('is-show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('is-show'), 2100);
}

function isIOSDevice() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function googleMapsUrl(spot) {
  return `https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lng}&travelmode=driving`;
}

function openGoogleMapsApp(spot, event) {
  if (isIOSDevice()) {
    if (event) event.preventDefault();
    window.location.href = `comgooglemaps://?daddr=${spot.lat},${spot.lng}&directionsmode=driving`;
  }
}

function tripStorageKey(name) {
  return `tp_${trip.id}_${name}`;
}

function getHeroBadgeText() {
  if (trip.meta?.departureIso) {
    const diffMs = new Date(trip.meta.departureIso).getTime() - Date.now();
    const days = Math.ceil(diffMs / 86400000);
    if (days > 0) return `出発まであと ${days} 日`;
    if (days === 0) return 'いよいよ出発日';
  }
  return trip.meta?.heroBadge || trip.meta?.dateRange || '';
}

const mapCtrl = createMapController({
  esc,
  icons: SVG_ICONS,
  showToast,
  openSpotSheet: (spotId, opts) => openSpotSheet(spotId, opts)
});

/* ---- Theme & Document Metadata ---- */
function initTheme() {
  document.documentElement.setAttribute('data-theme', loadLegacyJson(GLOBAL_KEYS.theme, 'ymg26_theme', 'light'));
}

function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') || 'light';
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  saveJson(GLOBAL_KEYS.theme, next);
  showToast(next === 'dark' ? 'ダークテーマ' : 'ライトテーマ');
}

function applyTripChrome() {
  const m = trip.meta || {};
  document.title = m.pageTitle || `${m.brand || trip.id}｜Travel Portal`;
  document.querySelector('meta[name="description"]')?.setAttribute('content', m.description || '');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', m.themeColor || '#0B3C5D');
  document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', m.pwaTitle || m.brand || 'Travel Portal');

  document.getElementById('topbar-title').textContent = m.brand || trip.id.toUpperCase();
  document.getElementById('topbar-sub').textContent = m.dateRange || '';
  document.getElementById('trip-switch-label').textContent = m.shortLabel || '切替';
  document.getElementById('nav-guide-label').textContent = m.guideTabLabel || 'ガイド';
}

function loadThemeStylesheet(tripId) {
  return new Promise((resolve) => {
    const link = document.getElementById('trip-theme-css');
    if (!link) { resolve(); return; }
    const targetHref = `./trips/${encodeURIComponent(tripId)}/theme.css`;
    if (link.getAttribute('href') === targetHref) { resolve(); return; }
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    const t = setTimeout(finish, 1200);
    link.onload = () => { clearTimeout(t); finish(); };
    link.onerror = () => { clearTimeout(t); finish(); };
    link.href = targetHref;
  });
}

/* ---- Opening Splash ---- */
function renderSplash(forceShow = false) {
  const root = document.getElementById('splash-root');
  const sp = trip?.splash;
  if (!root || !sp) return;

  const svgBlock = sp.svgPath
    ? `
      <svg class="splash-svg" viewBox="${esc(sp.viewBox || '22 20 178 136')}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <filter id="tp-edge-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <path class="splash-edge-glow" id="splash-edge-glow" d="${esc(sp.svgPath)}" filter="url(#tp-edge-glow)" />
        <path class="splash-edge-core" id="splash-edge-core" d="${esc(sp.svgPath)}" />
      </svg>
    `
    : '';

  root.innerHTML = `
    <div class="opening-splash" id="opening-splash" role="button" tabindex="0" aria-label="${esc(sp.ariaLabel || 'ポータルを開始')}">
      <div class="splash-stage">
        ${svgBlock}
        <div class="splash-copy" id="splash-copy">
          <div class="splash-kicker">${esc(sp.kicker || 'TRAVEL PORTAL')}</div>
          <h1 class="splash-title">${esc(sp.title || trip.meta?.brand || '')}</h1>
        </div>
      </div>
      <div class="splash-bottom" id="splash-bottom">
        <div class="splash-date-pill">${esc(sp.datePill || trip.meta?.dateRange || '')}</div>
        <div class="splash-skip">タップでスキップ</div>
      </div>
    </div>
  `;

  const splashEl = document.getElementById('opening-splash');
  const corePath = document.getElementById('splash-edge-core');
  const glowPath = document.getElementById('splash-edge-glow');
  const copyEl = document.getElementById('splash-copy');
  const bottomEl = document.getElementById('splash-bottom');

  if (corePath && typeof corePath.getTotalLength === 'function') {
    const len = Math.ceil(corePath.getTotalLength()) + 4;
    [corePath, glowPath].forEach((p) => {
      if (!p) return;
      p.style.strokeDasharray = `${len}`;
      p.style.strokeDashoffset = `${len}`;
    });
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (typeof corePath.animate === 'function') {
          corePath.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 1080, easing: 'cubic-bezier(0.32, 0, 0.16, 1)', fill: 'forwards' });
          glowPath?.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 1080, easing: 'cubic-bezier(0.32, 0, 0.16, 1)', fill: 'forwards' });
          glowPath?.animate([{ opacity: 0.12 }, { opacity: 0.85, offset: 0.35 }, { opacity: 0.36 }], { duration: 900, delay: 960, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });
        } else {
          corePath.style.transition = 'stroke-dashoffset 1.08s cubic-bezier(0.32, 0, 0.16, 1)';
          corePath.style.strokeDashoffset = '0';
          if (glowPath) { glowPath.style.strokeDashoffset = '0'; glowPath.style.opacity = '0.45'; }
        }
        setTimeout(() => copyEl?.classList.add('is-visible'), 520);
        setTimeout(() => bottomEl?.classList.add('is-visible'), 820);
      });
    });
  } else {
    requestAnimationFrame(() => {
      copyEl?.classList.add('is-visible');
      setTimeout(() => bottomEl?.classList.add('is-visible'), 220);
    });
  }

  const dismiss = () => {
    clearTimeout(splashTimer);
    splashEl?.classList.add('is-hidden');
  };
  splashEl.addEventListener('click', dismiss);
  splashEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') dismiss();
  });

  clearTimeout(splashTimer);
  splashTimer = setTimeout(dismiss, forceShow ? 2350 : sp.svgPath ? 2150 : 1450);
}

/* ---- Bottom Sheet ---- */
function initSheetTouchDrag() {
  const backdrop = document.getElementById('sheet-backdrop');
  const panel = backdrop?.querySelector('.sheet-panel');
  if (!backdrop || !panel || panel.dataset.dragBound) return;
  panel.dataset.dragBound = '1';

  let startY = 0, currentY = 0, startTime = 0, dragging = false;

  panel.addEventListener('touchstart', (e) => {
    if (panel.scrollTop > 2) return;
    startY = e.touches[0].clientY;
    currentY = 0;
    startTime = Date.now();
    dragging = true;
  }, { passive: true });

  panel.addEventListener('touchmove', (e) => {
    if (!dragging) return;
    const dy = e.touches[0].clientY - startY;
    if (dy <= 0) {
      if (currentY > 0) { currentY = 0; panel.style.transform = ''; backdrop.style.opacity = ''; }
      return;
    }
    currentY = dy;
    panel.classList.add('is-dragging');
    panel.style.transform = `translateY(${dy}px)`;
    backdrop.style.opacity = String(Math.max(0.15, 1 - dy / 340));
  }, { passive: true });

  const finishDrag = () => {
    if (!dragging) return;
    dragging = false;
    panel.classList.remove('is-dragging');
    const velocity = currentY / Math.max(1, Date.now() - startTime);
    if (currentY > 92 || (currentY > 36 && velocity > 0.45)) {
      panel.style.transform = 'translateY(100%)';
      backdrop.style.opacity = '0';
      setTimeout(() => { closeSheet(); panel.style.transform = ''; backdrop.style.opacity = ''; }, 240);
    } else {
      panel.style.transform = '';
      backdrop.style.opacity = '';
    }
    currentY = 0;
  };

  panel.addEventListener('touchend', finishDrag, { passive: true });
  panel.addEventListener('touchcancel', finishDrag, { passive: true });
}

function openSheet(innerHtml, { mapMode = false } = {}) {
  const backdrop = document.getElementById('sheet-backdrop');
  const content = document.getElementById('sheet-content');
  const panel = backdrop?.querySelector('.sheet-panel');
  if (!backdrop || !content) return;
  if (panel) { panel.scrollTop = 0; panel.style.transform = ''; }
  backdrop.style.opacity = '';
  backdrop.classList.toggle('is-map-sheet', mapMode);
  content.innerHTML = innerHtml;
  backdrop.classList.add('is-open');
}

function closeSheet() {
  document.getElementById('sheet-backdrop')?.classList.remove('is-open');
}

function openSpotSheet(spotId, { fromMap = false } = {}) {
  const spot = trip.spots?.find((s) => s.id === spotId);
  if (!spot) return;

  const distText = state.userLoc
    ? `現在地から ${haversineKm(state.userLoc.lat, state.userLoc.lng, spot.lat, spot.lng).toFixed(1)} km`
    : null;
  const catLabel = trip.categoryLabels?.[spot.category] || 'スポット';
  const hasViewer = Boolean(trip.guide?.viewer?.chapters?.length);
  const scheduleHtml = Array.isArray(spot.schedule) && spot.schedule.length
    ? `
      <div class="gm-status-line">
        ${spot.schedule
          .map((item, i) => `${i > 0 ? '<span class="gm-status-sep">·</span>' : ''}<span class="gm-status-${esc(item.status || 'open')}">${esc(item.label)} ${esc(item.text)}</span>`)
          .join('')}
      </div>
    `
    : '';

  openSheet(
    `
    <div class="gm-header">
      <h2 class="gm-title">${esc(spot.name)}</h2>
      <div class="gm-header-actions">
        <button class="gm-circle-btn" id="sheet-share-btn" aria-label="共有" title="共有">${SVG_ICONS.share}</button>
        <button class="gm-circle-btn" id="sheet-close-btn" aria-label="閉じる" title="閉じる">${SVG_ICONS.close}</button>
      </div>
    </div>

    <div class="gm-meta-line">
      ${spot.must ? '<span class="status-badge status-closed">MUST</span>' : ''}
      <span>${esc(catLabel)}</span>
      ${spot.guideBadge ? `<span>·</span><span>${esc(spot.guideBadge)}</span>` : ''}
      ${distText ? `<span>·</span><span>${esc(distText)}</span>` : ''}
    </div>

    ${scheduleHtml}

    <div class="gm-action-pills">
      <a class="gm-pill gm-pill-primary" id="sheet-directions-btn" href="${googleMapsUrl(spot)}" target="_blank" rel="noopener noreferrer">
        ${SVG_ICONS.directions}経路
      </a>
      ${!fromMap ? `<button class="gm-pill gm-pill-soft" id="sheet-go-map">${SVG_ICONS.pin}マップ</button>` : ''}
      ${
        hasViewer && spot.guideChapterId
          ? `<button type="button" class="gm-pill gm-pill-soft" id="sheet-guide-btn" data-open-guide="${esc(spot.guideChapterId)}">${SVG_ICONS.book}${esc(spot.guideBadge || 'ガイド')}</button>`
          : ''
      }
      ${spot.officialUrl ? `<a class="gm-pill gm-pill-soft" href="${esc(safeHref(spot.officialUrl))}" target="_blank" rel="noopener noreferrer">${SVG_ICONS.external}公式</a>` : ''}
      ${spot.tel ? `<a class="gm-pill gm-pill-soft" href="tel:${esc(spot.tel)}">${SVG_ICONS.phone}電話</a>` : ''}
    </div>

    <img class="gm-photo" src="${esc(spot.photo)}" alt="${esc(spot.name)}">
    <p class="gm-desc">${esc(spot.desc)}</p>

    <div class="sheet-meta-list">
      ${
        spot.address
          ? `<div class="sheet-meta-row"><span class="sheet-meta-k">住所</span><span class="sheet-meta-v"><a class="sheet-link-inline" id="sheet-address-map-btn" href="${googleMapsUrl(spot)}" target="_blank" rel="noopener noreferrer">${esc(spot.address)} ↗</a></span></div>`
          : ''
      }
      ${
        spot.tel
          ? `<div class="sheet-meta-row"><span class="sheet-meta-k">電話</span><span class="sheet-meta-v"><a class="sheet-link-inline" href="tel:${esc(spot.tel)}">${esc(spot.tel)}</a></span></div>`
          : ''
      }
    </div>
  `,
    { mapMode: fromMap }
  );

  if (fromMap) {
    requestAnimationFrame(() => mapCtrl.centerSpot(spot, { sheetOpen: true, animate: true }));
  }

  document.getElementById('sheet-close-btn')?.addEventListener('click', closeSheet);
  document.getElementById('sheet-directions-btn')?.addEventListener('click', (e) => openGoogleMapsApp(spot, e));
  document.getElementById('sheet-address-map-btn')?.addEventListener('click', (e) => openGoogleMapsApp(spot, e));
  document.getElementById('sheet-share-btn')?.addEventListener('click', async () => {
    const shareText = `${spot.name}${spot.address ? `（${spot.address}）` : ''}`;
    const shareUrl = googleMapsUrl(spot);
    try {
      if (navigator.share) await navigator.share({ title: spot.name, text: shareText, url: shareUrl });
      else if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
        showToast('スポット情報をコピーしました');
      }
    } catch {}
  });
  document.getElementById('sheet-go-map')?.addEventListener('click', () => {
    closeSheet();
    state.selectedSpotId = spot.id;
    switchTab('map');
  });
  document.getElementById('sheet-guide-btn')?.addEventListener('click', (e) => {
    closeSheet();
    openGuideChapter(e.currentTarget.dataset.openGuide);
  });
}

function openTripSwitcherSheet() {
  const cardsHtml = (manifest.trips || [])
    .map((item) => {
      const isCur = item.id === trip?.id;
      return `
        <div class="portal-trip-card ${isCur ? 'is-current' : ''}">
          <img class="portal-trip-thumb" src="${esc(item.cover)}" alt="${esc(item.title)}">
          <div class="portal-trip-body">
            <div class="portal-trip-top">
              <span class="portal-trip-title">${esc(item.title)}</span>
              ${isCur ? '<span class="status-badge status-open">表示中</span>' : ''}
            </div>
            <div class="portal-trip-sub">${esc(item.subtitle)}</div>
            <div class="portal-trip-date">${esc(item.dateRange)}</div>
            <div class="portal-trip-actions">
              <button class="portal-trip-open" data-switch-trip="${esc(item.id)}">${isCur ? '開く' : '切り替える'}</button>
              ${item.has3d ? `<a class="portal-trip-3d" href="./3d.html?trip=${encodeURIComponent(item.id)}">3D地形 ↗</a>` : ''}
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  openSheet(`
    <div class="gm-header" style="margin-bottom:6px;">
      <h2 class="gm-title" style="font-size:18px;">Travel Portal</h2>
      <div class="gm-header-actions">
        <button class="gm-circle-btn" id="sheet-close-btn" aria-label="閉じる">${SVG_ICONS.close}</button>
      </div>
    </div>
    <p style="margin:0 0 8px;font-size:12px;color:var(--t3-text-secondary);">共通ポータルから表示する旅行プランを切り替えられます。</p>
    <div class="portal-trip-list">${cardsHtml}</div>
  `);

  document.getElementById('sheet-close-btn')?.addEventListener('click', closeSheet);
  document.querySelectorAll('[data-switch-trip]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const nextId = btn.dataset.switchTrip;
      closeSheet();
      if (nextId !== trip?.id) {
        try {
          await loadTrip(nextId, { pushHistory: true, playSplash: false });
        } catch {
          showToast('オフラインのためこの旅行データを読み込めませんでした');
        }
      }
    });
  });
}

function openPwaSheet() {
  const env = detectInstallEnv();
  const envLabel = {
    'ios-safari': 'iOS Safari',
    'ios-chrome': 'iOS Chrome',
    'ios-inapp': 'アプリ内ブラウザ',
    android: 'Android',
    desktop: 'PC / プレビュー'
  }[env];

  openSheet(`
    <div class="gm-header" style="margin-bottom:8px;">
      <h2 class="gm-title" style="font-size:17px;">ホーム画面に追加（PWA）</h2>
      <div class="gm-header-actions">
        <span class="status-badge status-guide">${esc(envLabel)}</span>
        <button class="gm-circle-btn" id="sheet-close-btn" aria-label="閉じる">${SVG_ICONS.close}</button>
      </div>
    </div>
    ${buildPwaGuideHtml(env, {
      appTitle: trip.meta?.pwaTitle || trip.meta?.brand || 'Travel Portal',
      offlineHint: trip.meta?.offlineHint || '電波が弱い移動先でも全画面の旅アプリとして素早く開けます。'
    })}
    <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--t3-border-subtle);display:flex;gap:8px;">
      <button class="t3-btn t3-btn-secondary" id="btn-replay-splash">オープニング再生</button>
      <button class="t3-btn t3-btn-secondary" id="btn-clear-cache">キャッシュ更新</button>
    </div>
  `);

  document.getElementById('sheet-close-btn')?.addEventListener('click', closeSheet);
  document.getElementById('btn-replay-splash')?.addEventListener('click', () => {
    closeSheet();
    renderSplash(true);
  });
  document.getElementById('btn-clear-cache')?.addEventListener('click', async () => {
    closeSheet();
    showToast('最新版を取得しています…');
    await clearPwaCache();
  });
}

/* ---- Hero Carousel ---- */
function updateHeroSlide(idx) {
  const slides = trip?.home?.heroSlides || [];
  if (!slides.length) return;
  state.heroIndex = (idx + slides.length) % slides.length;
  const track = document.getElementById('hero-track');
  if (track) track.style.transform = `translateX(-${state.heroIndex * 100}%)`;
  const tag = document.getElementById('hero-slide-tag');
  if (tag) tag.textContent = slides[state.heroIndex].tag;
  document.querySelectorAll('.hero-dot').forEach((d, i) => d.classList.toggle('is-active', i === state.heroIndex));
}

function startHeroAuto() {
  clearInterval(heroAutoTimer);
  heroAutoTimer = setInterval(() => {
    if (state.tab === 'home' && document.visibilityState === 'visible') updateHeroSlide(state.heroIndex + 1);
  }, 4600);
}

/* ---- Views ---- */
function renderFooterCredits() {
  const credits = trip.credits || {};
  const photos = credits.photos || [];
  const extra = credits.extra || [];
  return `
    <footer class="portal-footer">
      <details class="credits-details">
        <summary>
          <span>${esc(credits.summary || '写真クレジット・出典情報')}</span>
          <span>▾</span>
        </summary>
        <ul class="credits-list">
          ${photos.map((c) => `<li>${esc(c.label)}: <a href="${esc(safeHref(c.url))}" target="_blank" rel="noopener noreferrer">${esc(c.author)}</a> (${esc(c.license)})</li>`).join('')}
          ${extra.map((line) => `<li>${esc(line)}</li>`).join('')}
        </ul>
      </details>
    </footer>
  `;
}

function renderCallout() {
  const co = trip.home?.callout;
  if (!co) return '';
  const bodyHtml = Array.isArray(co.segments)
    ? co.segments.map((seg) => (seg.bold ? `<strong>${esc(seg.text)}</strong>` : esc(seg.text))).join('')
    : esc(co.text || '');
  return `
    <section class="section">
      <div class="callout-card">
        <span class="callout-tag">${esc(co.tag)}</span>
        <div class="callout-text">${bodyHtml}</div>
      </div>
    </section>
  `;
}

function renderStayCard() {
  const st = trip.home?.stay;
  if (!st) return '';
  const meterHtml = st.meter
    ? `
      <div class="stay-meter-card">
        <div class="stay-meter-head">
          <div class="stay-meter-num-wrap">
            <span class="stay-meter-prefix">${esc(st.meter.prefix)}</span>
            <span class="stay-meter-num">${esc(st.meter.value)}</span>
          </div>
          <span class="stay-meter-tag">${esc(st.meter.tag)}</span>
        </div>
        <div class="meter-scale-bar" aria-label="${esc(st.meter.ariaLabel || st.meter.tag)}">
          <div class="meter-scale-marker" style="left:${Number(st.meter.percent ?? 50)}%;"></div>
        </div>
        <div class="meter-scale-labels">
          ${(st.meter.scaleLabels || []).map((lbl) => `<span>${esc(lbl)}</span>`).join('')}
        </div>
      </div>
    `
    : '';

  const chipsHtml = Array.isArray(st.highlights) && st.highlights.length
    ? `<div class="stay-chips">${st.highlights.map((h) => `<span class="stay-chip">${esc(h)}</span>`).join('')}</div>`
    : '';

  const hasViewer = Boolean(trip.guide?.viewer?.chapters?.length);
  return `
    <section class="section">
      <div class="section-head">
        <h3 class="section-title">${esc(st.sectionTitle || '宿泊拠点')}</h3>
        ${hasViewer && st.guideChapterId ? `<button type="button" class="status-badge status-guide" data-open-guide="${esc(st.guideChapterId)}">${esc(st.guideBadgeLabel || 'ガイド')}</button>` : ''}
      </div>
      <div class="stay-card">
        <div class="stay-media" ${st.spotId ? `data-spot-id="${esc(st.spotId)}"` : ''}>
          <img src="${esc(st.photo)}" alt="${esc(st.name)}">
          ${st.badge ? `<span class="stay-media-badge">${esc(st.badge)}</span>` : ''}
        </div>
        <div class="stay-body">
          <h4 class="stay-name">${esc(st.name)}</h4>
          ${st.features ? `<p class="stay-features">${esc(st.features)}</p>` : ''}
          ${
            st.checkin || st.checkout
              ? `
                <div class="stay-time-grid">
                  <div class="stay-time-cell"><span class="stay-time-k">CHECK IN</span><span class="stay-time-v">${esc(st.checkin || '—')}</span></div>
                  <div class="stay-time-cell"><span class="stay-time-k">CHECK OUT</span><span class="stay-time-v">${esc(st.checkout || '—')}</span></div>
                </div>
              `
              : ''
          }
          ${meterHtml}
          ${chipsHtml}
          <div class="btn-row">
            ${st.url ? `<a class="t3-btn t3-btn-primary" href="${esc(safeHref(st.url))}" target="_blank" rel="noopener noreferrer">${esc(st.ctaLabel || '公式サイト ↗')}</a>` : ''}
            ${st.tel ? `<a class="t3-btn t3-btn-secondary" href="tel:${esc(st.tel)}">電話する</a>` : st.spotId ? `<button type="button" class="t3-btn t3-btn-secondary" data-spot-id="${esc(st.spotId)}">詳細を見る</button>` : ''}
          </div>
        </div>
      </div>
    </section>
  `;
}

function renderHome() {
  const home = trip.home || {};
  const slides = home.heroSlides || [];
  const hasViewer = Boolean(trip.guide?.viewer?.chapters?.length);

  const quickActionsHtml = (home.quickActions || [])
    .slice(0, 4)
    .map((qa) => {
      const iconSvg = QUICK_ICON_MAP[qa.icon] || SVG_ICONS.external;
      if (qa.type === 'tab') {
        return `<button class="quick-btn" data-go-tab="${esc(qa.target)}">${iconSvg}${esc(qa.label)}</button>`;
      }
      if (qa.type === '3d') {
        return `<a class="quick-btn" href="./3d.html?trip=${encodeURIComponent(trip.id)}">${iconSvg}${esc(qa.label)}</a>`;
      }
      return `<a class="quick-btn" href="${esc(safeHref(qa.target))}" target="_blank" rel="noopener noreferrer">${iconSvg}${esc(qa.label)}</a>`;
    })
    .join('');

  const mosaicHtml = (home.mosaic || [])
    .map(({ spotId, wide }) => {
      const s = trip.spots?.find((x) => x.id === spotId);
      if (!s) return '';
      const subText = s.mapSubline || (s.schedule?.[0] ? `${s.schedule[0].label} ${s.schedule[0].text}` : s.tagline);
      return `
        <article class="mosaic-card ${wide ? 'is-wide' : ''}" data-spot-id="${esc(s.id)}" role="button" tabindex="0">
          <img src="${esc(s.photo)}" alt="${esc(s.name)}" loading="lazy" decoding="async">
          <div class="mosaic-overlay">
            <div class="mosaic-top">
              <span class="mosaic-badge ${s.must ? 'is-must' : ''}">${s.must ? 'MUST' : esc(s.dayBadge || `DAY ${s.day}`)}</span>
              ${
                hasViewer && s.guideChapterId
                  ? `<button type="button" class="mosaic-badge is-guide-link" data-open-guide="${esc(s.guideChapterId)}" data-stop-prop>${esc(s.guideBadge || 'ガイド')}</button>`
                  : s.area ? `<span class="mosaic-badge">${esc(s.area)}</span>` : ''
              }
            </div>
            <div>
              <div class="mosaic-name">${esc(s.shortName)}</div>
              <div class="mosaic-sub">${esc(subText)}</div>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  const showPwaNudge = !isStandalone() && !state.pwaDismissed;

  return `
    <div>
      <section class="hero-carousel" id="hero-carousel">
        <div class="hero-track" id="hero-track" style="transform:translateX(-${state.heroIndex * 100}%);">
          ${slides
            .map((sl) => `<div class="hero-slide" data-spot-id="${esc(sl.spotId)}"><img class="hero-img" src="${esc(sl.photo)}" alt="${esc(sl.tag)}"></div>`)
            .join('')}
        </div>
        <div class="hero-scrim"></div>
        <div class="hero-top-row">
          <div class="hero-countdown"><span class="dot"></span>${esc(getHeroBadgeText())}</div>
          <div class="hero-slide-tag" id="hero-slide-tag">${esc(slides[state.heroIndex]?.tag || '')}</div>
        </div>
        ${slides.length > 1 ? `<button class="hero-nav-btn prev" id="hero-prev" aria-label="前の写真">${SVG_ICONS.chevronLeft}</button><button class="hero-nav-btn next" id="hero-next" aria-label="次の写真">${SVG_ICONS.chevronRight}</button>` : ''}
        <div class="hero-body">
          <div class="hero-date">${esc(trip.meta?.dateRange || '')}</div>
          <h2 class="hero-title">${esc(home.heroTitle || trip.meta?.subtitle || '')}</h2>
          ${home.heroMeta ? `<div class="hero-meta">${SVG_ICONS.stay}<span>${esc(home.heroMeta)}</span></div>` : ''}
        </div>
        ${slides.length > 1 ? `<div class="hero-dots">${slides.map((_, i) => `<button class="hero-dot ${i === state.heroIndex ? 'is-active' : ''}" data-hero-dot="${i}" aria-label="スライド${i + 1}"></button>`).join('')}</div>` : ''}
      </section>

      <div class="quick-strip">${quickActionsHtml}</div>

      ${showPwaNudge ? `
        <div class="pwa-nudge" id="pwa-nudge">
          <div class="pwa-nudge-left">
            <img class="pwa-nudge-icon" src="./assets/icons/icon-192.png" alt="アイコン">
            <div>
              <div class="pwa-nudge-title">ホーム画面にアプリ追加</div>
              <div class="pwa-nudge-sub">道中でもオフラインですぐ開けます</div>
            </div>
          </div>
          <div class="pwa-nudge-actions">
            <button class="pwa-nudge-cta" id="open-pwa-from-nudge">手順</button>
            <button class="icon-btn" id="dismiss-pwa-nudge" aria-label="閉じる">${SVG_ICONS.close}</button>
          </div>
        </div>
      ` : ''}

      ${renderCallout()}

      <section class="section">
        <div class="section-head">
          <h3 class="section-title">${esc(home.mosaicTitle || 'ハイライト')}</h3>
          <button class="section-link" data-go-tab="map">マップで見る →</button>
        </div>
        <div class="photo-mosaic">${mosaicHtml}</div>
      </section>

      ${renderStayCard()}
      ${renderFooterCredits()}
    </div>
  `;
}

function renderPlan() {
  const days = trip.plan?.days || [];
  if (!days.length) return renderFooterCredits();

  const idx = Math.max(0, Math.min(days.length - 1, state.planDayIdx));
  state.planDayIdx = idx;
  const day = days[idx];
  const courses = Array.isArray(day.courses) && day.courses.length > 0 ? day.courses : null;
  const savedCourseId = state.dayCourseMap[day.id];
  const activeCourse = courses ? (courses.find((c) => c.id === savedCourseId) || courses[0]) : day;
  const hasViewer = Boolean(trip.guide?.viewer?.chapters?.length);

  const daySelector = days.length === 2
    ? `<div class="seg-bar">${days.map((d, i) => `<button class="seg-btn ${i === idx ? 'is-active' : ''}" data-plan-idx="${i}">${esc(d.label)}</button>`).join('')}</div>`
    : `<div class="day-pills" role="tablist">${days.map((d, i) => `<button class="day-pill ${i === idx ? 'is-active' : ''}" data-plan-idx="${i}">${esc(d.label)}</button>`).join('')}</div>`;

  const coursePills = courses
    ? `<div class="course-pills" role="tablist">${courses.map((c) => `<button class="chip-btn ${c.id === activeCourse.id ? 'is-active' : ''}" data-course-id="${esc(c.id)}" data-day-id="${esc(day.id)}">${esc(c.label)}</button>`).join('')}</div>`
    : '';

  const stopsHtml = (activeCourse.stops || [])
    .map((st) => {
      const spot = st.spotId ? trip.spots?.find((x) => x.id === st.spotId) : null;
      const transitIcon = st.transitMode === 'train' ? SVG_ICONS.train : SVG_ICONS.car;
      return `
        <div class="tl-item">
          <div class="tl-time-col">
            <div class="tl-time">${esc(st.time)}</div>
            <div class="tl-dot ${spot?.must ? 'is-must' : ''}"></div>
          </div>
          <div>
            <div class="tl-card" ${spot ? `data-spot-id="${esc(spot.id)}"` : ''}>
              ${spot ? `<img class="tl-hero-img" src="${esc(spot.photo)}" alt="${esc(spot.shortName)}" loading="lazy" decoding="async">` : ''}
              <div class="tl-card-body">
                <div class="tl-badges">
                  ${st.badge ? `<span class="status-badge status-${esc(st.badge.type || 'guide')}">${esc(st.badge.text)}</span>` : ''}
                  ${spot && hasViewer && spot.guideChapterId ? `<button type="button" class="status-badge status-guide" data-open-guide="${esc(spot.guideChapterId)}" data-stop-prop>${esc(spot.guideBadge || 'ガイド')}</button>` : ''}
                </div>
                <div class="tl-title-row">
                  <h4 class="tl-title">${esc(st.title)}</h4>
                  ${spot ? `<button class="tl-map-icon" data-map-spot="${esc(spot.id)}" data-stop-prop aria-label="地図で見る">${SVG_ICONS.pin}</button>` : ''}
                </div>
                <p class="tl-desc">${esc(st.desc)}</p>
              </div>
            </div>
            ${st.nextTransit ? `<div class="tl-transit">${transitIcon}<span>${esc(st.nextTransit)}</span></div>` : '<div style="height:10px;"></div>'}
          </div>
        </div>
      `;
    })
    .join('');

  const checklist = trip.plan?.checklist || [];
  const doneCount = checklist.filter((c) => state.checklist[c.id]).length;
  const checklistSection = checklist.length
    ? `
      <section class="section">
        <details class="checklist-details">
          <summary class="checklist-summary">
            <span>${esc(trip.plan?.checklistTitle || '出発前チェックリスト')}</span>
            <span class="section-count">${doneCount} / ${checklist.length} ▾</span>
          </summary>
          ${checklist
            .map(
              (c) => `<label class="check-row ${state.checklist[c.id] ? 'is-done' : ''}"><input type="checkbox" data-check-id="${esc(c.id)}" ${state.checklist[c.id] ? 'checked' : ''}><span>${esc(c.text)}</span></label>`
            )
            .join('')}
        </details>
      </section>
    `
    : '';

  const slideCls = state.planSlideDir === 'left' ? 'plan-slide-from-right' : state.planSlideDir === 'right' ? 'plan-slide-from-left' : '';
  state.planSlideDir = null;

  return `
    <div id="plan-swipe-area" class="${slideCls}">
      <section class="section">
        ${daySelector}
        ${coursePills}
        <div class="route-summary-bar">
          <span>${esc(activeCourse.routeLabel || day.routeLabel || '')}</span>
          <strong>${esc(activeCourse.metrics || day.metrics || '')}</strong>
        </div>
        <div class="timeline">${stopsHtml}</div>
      </section>
      ${checklistSection}
      ${renderFooterCredits()}
    </div>
  `;
}

/* ---- Master Render & Events ---- */
function openGuideChapter(chId) {
  state.guideChapterId = chId || trip.guide?.viewer?.chapters?.[0]?.id || null;
  state.tab = 'guide';
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function switchTab(tab) {
  if (state.tab === tab && tab !== 'map') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  if (state.tab === 'map' && tab !== 'map') mapCtrl.destroy();
  state.guideZoom = { scale: 1, x: 0, y: 0 };
  state.tab = tab;
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function render() {
  const main = document.getElementById('main-view');
  if (!main || !trip) return;
  main.classList.toggle('is-map-mode', state.tab === 'map');

  if (state.tab === 'home') main.innerHTML = renderHome();
  else if (state.tab === 'plan') main.innerHTML = renderPlan();
  else if (state.tab === 'map') main.innerHTML = mapCtrl.renderShell(trip, state);
  else if (state.tab === 'guide') main.innerHTML = renderGuideView(trip, state, { esc, renderFooterCredits });

  document.querySelectorAll('.nav-item').forEach((btn) => btn.classList.toggle('is-active', btn.dataset.tab === state.tab));
  bindViewEvents();
  if (state.tab === 'map') mapCtrl.init(trip, state);
}

function bindViewEvents() {
  const main = document.getElementById('main-view');
  if (!main) return;
  main.querySelectorAll('[data-stop-prop]').forEach((el) => el.addEventListener('click', (e) => e.stopPropagation()));
  main.querySelectorAll('[data-go-tab]').forEach((el) => el.addEventListener('click', () => switchTab(el.dataset.goTab)));
  main.querySelectorAll('[data-open-guide]').forEach((el) => el.addEventListener('click', (e) => { e.stopPropagation(); openGuideChapter(el.dataset.openGuide); }));
  main.querySelectorAll('[data-spot-id]').forEach((el) => el.addEventListener('click', () => openSpotSheet(el.dataset.spotId)));
  main.querySelectorAll('[data-map-spot]').forEach((el) => el.addEventListener('click', () => { state.selectedSpotId = el.dataset.mapSpot; switchTab('map'); }));

  main.querySelector('#hero-prev')?.addEventListener('click', (e) => { e.stopPropagation(); updateHeroSlide(state.heroIndex - 1); startHeroAuto(); });
  main.querySelector('#hero-next')?.addEventListener('click', (e) => { e.stopPropagation(); updateHeroSlide(state.heroIndex + 1); startHeroAuto(); });
  main.querySelectorAll('[data-hero-dot]').forEach((dot) => dot.addEventListener('click', (e) => { e.stopPropagation(); updateHeroSlide(Number(dot.dataset.heroDot)); startHeroAuto(); }));

  const carousel = main.querySelector('#hero-carousel');
  if (carousel) {
    let startX = 0;
    carousel.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
    carousel.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 36) { updateHeroSlide(state.heroIndex + (dx < 0 ? 1 : -1)); startHeroAuto(); }
    }, { passive: true });
  }

  main.querySelector('#open-pwa-from-nudge')?.addEventListener('click', openPwaSheet);
  main.querySelector('#dismiss-pwa-nudge')?.addEventListener('click', () => {
    state.pwaDismissed = true;
    saveJson(GLOBAL_KEYS.pwaDismissed, true);
    main.querySelector('#pwa-nudge')?.remove();
  });

  if (state.tab === 'plan') {
    main.querySelectorAll('[data-plan-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextIdx = Number(btn.dataset.planIdx);
        if (nextIdx === state.planDayIdx) return;
        state.planSlideDir = nextIdx > state.planDayIdx ? 'left' : 'right';
        state.planDayIdx = nextIdx;
        render();
      });
    });
    main.querySelector('.day-pill.is-active')?.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });

    const swipeArea = main.querySelector('#plan-swipe-area');
    const dayCount = (trip.plan?.days || []).length;
    if (swipeArea && dayCount > 1) {
      let sx = 0, sy = 0, ignore = false;
      swipeArea.addEventListener('touchstart', (e) => {
        ignore = Boolean(e.target.closest('.course-pills, .day-pills, .table-scroll-wrap'));
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
      }, { passive: true });
      swipeArea.addEventListener('touchend', (e) => {
        if (ignore) return;
        const dx = e.changedTouches[0].clientX - sx;
        const dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          if (dx < 0 && state.planDayIdx < dayCount - 1) { state.planSlideDir = 'left'; state.planDayIdx++; render(); }
          else if (dx > 0 && state.planDayIdx > 0) { state.planSlideDir = 'right'; state.planDayIdx--; render(); }
        }
      }, { passive: true });
    }
    main.querySelectorAll('[data-course-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.dayCourseMap[btn.dataset.dayId] = btn.dataset.courseId;
        saveJson(tripStorageKey('dayCourse'), state.dayCourseMap);
        render();
      });
    });
    main.querySelectorAll('[data-check-id]').forEach((cb) => {
      cb.addEventListener('change', () => {
        state.checklist[cb.dataset.checkId] = cb.checked;
        saveJson(tripStorageKey('checklist'), state.checklist);
        cb.closest('.check-row')?.classList.toggle('is-done', cb.checked);
        const list = trip.plan?.checklist || [];
        const done = list.filter((c) => state.checklist[c.id]).length;
        const countEl = main.querySelector('.checklist-summary .section-count');
        if (countEl) countEl.textContent = `${done} / ${list.length} ▾`;
      });
    });
  }

  if (state.tab === 'map') mapCtrl.bindEvents();
  if (state.tab === 'guide') bindGuideEvents(trip, state, { esc, openSpotSheet });
}

/* ---- Trip Loader ---- */
async function loadTrip(tripId, { pushHistory = false, playSplash = false } = {}) {
  const seq = ++loadSeq;
  const validIds = new Set((manifest.trips || []).map((t) => t.id));
  const resolvedId = validIds.has(tripId) ? tripId : manifest.defaultTripId;
  const res = await fetch(`./trips/${encodeURIComponent(resolvedId)}/data.json`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Failed to load trip: ${resolvedId}`);
  const nextTrip = await res.json();
  if (seq !== loadSeq) return;

  mapCtrl.destroy();
  trip = nextTrip;
  saveJson(GLOBAL_KEYS.lastTrip, trip.id);

  await loadThemeStylesheet(trip.id);
  if (seq !== loadSeq) return;

  state.heroIndex = 0;
  state.planDayIdx = 0;
  state.mapFilter = 'all';
  state.mapLayer = 'pale';
  state.selectedSpotId = null;
  state.openDiscoveryId = null;
  state.guideZoom = { scale: 1, x: 0, y: 0 };
  state.guideChapterId = trip.guide?.viewer?.chapters?.[0]?.id || null;
  state.dayCourseMap = trip.id === 'yamaguchi-2026'
    ? loadJson(tripStorageKey('dayCourse'), null) || (() => {
        const old = loadJson('ymg26_day2_course', null);
        return old ? { day2: old } : {};
      })()
    : loadJson(tripStorageKey('dayCourse'), {});
  state.checklist = trip.id === 'yamaguchi-2026'
    ? loadLegacyJson(tripStorageKey('checklist'), 'ymg26_checklist', {})
    : loadJson(tripStorageKey('checklist'), {});

  if (pushHistory) {
    const u = new URL(window.location.href);
    u.searchParams.set('trip', trip.id);
    u.searchParams.delete('view');
    history.pushState({ tripId: trip.id }, '', u.pathname + u.search + u.hash);
  }

  applyTripChrome();
  if (playSplash) renderSplash(false);
  startHeroAuto();
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/* ---- Pull-to-Refresh (iOS PWA standalone) ---- */
function initPullToRefresh() {
  if (!isStandalone()) return;
  const el = document.createElement('div');
  el.id = 'ptr-indicator';
  el.className = 'ptr-indicator';
  el.innerHTML = `<svg class="ptr-spinner" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg><span id="ptr-label">引いて更新</span>`;
  document.body.appendChild(el);
  const label = document.getElementById('ptr-label');
  const spinner = el.querySelector('.ptr-spinner');
  const THRESHOLD = 66;
  let pulling = false, startY = 0, startX = 0, pullDist = 0, refreshing = false;

  document.addEventListener('touchstart', (e) => {
    if (refreshing || state.tab === 'map' || document.getElementById('sheet-backdrop')?.classList.contains('is-open')) return;
    if (state.guideZoom.scale > 1.02 || window.scrollY > 2 || e.touches.length !== 1) return;
    pulling = true; startY = e.touches[0].clientY; startX = e.touches[0].clientX; pullDist = 0;
  }, { passive: true });

  document.addEventListener('touchmove', (e) => {
    if (!pulling || refreshing) return;
    const dy = e.touches[0].clientY - startY;
    const dx = Math.abs(e.touches[0].clientX - startX);
    if (dy <= 0 || dx > dy * 0.85 || window.scrollY > 2) {
      if (pullDist > 0) { pullDist = 0; el.classList.remove('is-pulling'); el.style.opacity = ''; el.style.transform = ''; }
      pulling = false;
      return;
    }
    pullDist = Math.min(92, dy * 0.48);
    const ratio = Math.min(1, pullDist / THRESHOLD);
    el.classList.add('is-pulling');
    el.style.opacity = String(Math.min(1, ratio * 1.15));
    el.style.transform = `translate3d(-50%, ${-24 + pullDist * 0.45}px, 0) scale(${0.92 + 0.08 * ratio})`;
    if (spinner) spinner.style.transform = `rotate(${Math.round(ratio * 240)}deg)`;
    if (label) label.textContent = pullDist >= THRESHOLD ? '離して更新' : '引いて更新';
  }, { passive: true });

  const finishPull = () => {
    if (!pulling || refreshing) return;
    pulling = false;
    el.classList.remove('is-pulling');
    if (pullDist >= THRESHOLD) {
      refreshing = true; el.style.opacity = ''; el.style.transform = '';
      if (spinner) spinner.style.transform = '';
      if (label) label.textContent = '更新中…';
      el.classList.add('is-refreshing');
      setTimeout(() => reloadFresh({ clearAll: false }), 220);
    } else {
      el.style.opacity = ''; el.style.transform = '';
      if (spinner) spinner.style.transform = '';
    }
    pullDist = 0;
  };
  document.addEventListener('touchend', finishPull, { passive: true });
  document.addEventListener('touchcancel', finishPull, { passive: true });
}

/* ---- Boot ---- */
async function boot() {
  cleanCacheBustParam();
  if (isStandalone() && isIOSDevice()) document.documentElement.classList.add('is-ios-pwa');
  initTheme();
  registerServiceWorker();
  initSheetTouchDrag();
  initPullToRefresh();

  document.getElementById('brand-home-btn')?.addEventListener('click', () => switchTab('home'));
  document.querySelectorAll('.nav-item').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
  document.getElementById('btn-trip-switcher')?.addEventListener('click', openTripSwitcherSheet);
  document.getElementById('btn-theme-toggle')?.addEventListener('click', toggleTheme);
  document.getElementById('btn-pwa-open')?.addEventListener('click', openPwaSheet);
  document.getElementById('sheet-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'sheet-backdrop') closeSheet();
  });

  window.addEventListener('popstate', async (e) => {
    const id = e.state?.tripId || new URLSearchParams(window.location.search).get('trip') || manifest.defaultTripId;
    if (id && id !== trip?.id) {
      try {
        await loadTrip(id, { pushHistory: false, playSplash: false });
      } catch {
        showToast('オフラインのためこの旅行データを読み込めませんでした');
      }
    }
  });

  const mRes = await fetch('./trips/manifest.json', { cache: 'no-store' });
  if (!mRes.ok) throw new Error(`Failed to load manifest: HTTP ${mRes.status}`);
  manifest = await mRes.json();
  const validIds = new Set((manifest.trips || []).map((t) => t.id));
  const params = new URLSearchParams(window.location.search);
  const queryTrip = params.get('trip');
  const savedTrip = loadJson(GLOBAL_KEYS.lastTrip, null);
  const initialTripId =
    queryTrip && validIds.has(queryTrip)
      ? queryTrip
      : savedTrip && validIds.has(savedTrip)
        ? savedTrip
        : manifest.defaultTripId;

  await loadTrip(initialTripId, { pushHistory: false, playSplash: params.get('view') !== 'portal' });
  history.replaceState({ tripId: trip.id }, '', window.location.pathname + window.location.search + window.location.hash);
  if (params.get('view') === 'portal') openTripSwitcherSheet();
}

boot().catch((err) => {
  const main = document.getElementById('main-view');
  if (main) {
    main.innerHTML = `<section class="section"><div class="tip-card"><h4 class="tip-card-title">読み込みエラー</h4><p class="tip-card-body">${esc(err?.message || 'データを読み込めませんでした。')}</p></div></section>`;
  }
});

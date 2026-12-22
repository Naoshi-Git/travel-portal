/* ==========================================================================
   YAMAGUCHI 2026–27 — Interactive Mobile-First SPA Controller (v4)
   ========================================================================== */

import {
  TRIP_META,
  HERO_SLIDES,
  RURUBU_CHAPTERS,
  RURUBU_FULL_PDF_URL,
  SPOTS,
  ITINERARY_DAY1,
  ITINERARY_DAY2_COURSES,
  HOLIDAY_HOURS_MATRIX,
  DISCOVERY_CARDS,
  CHECKLIST_DEFAULT,
  PHOTO_CREDITS
} from './data.js';
import { YAMAGUCHI_MAINLAND_PATH } from './yamaguchi-svg.js';
import {
  isStandalone,
  detectInstallEnv,
  buildPwaGuideHtml,
  registerServiceWorker,
  cleanCacheBustParam,
  reloadFresh,
  clearPwaCache
} from './pwa.js';

const STORAGE_KEYS = {
  theme: 'ymg26_theme',
  checklist: 'ymg26_checklist',
  pwaDismissed: 'ymg26_pwa_dismissed',
  day2Course: 'ymg26_day2_course'
};

const YAMAGUCHI_CENTER = { lat: 34.3, lng: 131.2 };
const MAX_FIT_USER_KM = 120;

const CATEGORY_LABELS = {
  scenic: '絶景スポット',
  stay: '宿・温泉',
  food: 'グルメ・道の駅',
  day2: '元旦観光候補'
};

const SVG_ICONS = {
  chevronLeft: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  chevronRight: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
  car: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h14v-5l-2-5H7l-2 5v5z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/><path d="M5 12h14"/></svg>',
  ryokan: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10l9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/></svg>',
  layers: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
  maximize: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
  directions: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>',
  pin: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/></svg>',
  book: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  external: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
  phone: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
  share: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0-12l-4 4m4-4l4 4"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
  close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'
};

const state = {
  tab: 'home', // home | plan | map | guide
  heroIndex: 0,
  planDay: 1,
  day2Course: loadJson(STORAGE_KEYS.day2Course, 'akiyoshido'),
  mapFilter: 'all',
  mapLayer: 'pale', // pale | photo
  selectedSpotId: null,
  userLoc: null,
  rurubuChapterId: 'p50',
  planSlideDir: null,
  rurubuZoom: { scale: 1, x: 0, y: 0 },
  openDiscoveryId: null,
  checklist: loadJson(STORAGE_KEYS.checklist, {}),
  pwaDismissed: loadJson(STORAGE_KEYS.pwaDismissed, false)
};

let leafletMap = null;
let baseTileLayer = null;
let markerLayer = null;
let routeLayer = null;
let userMarker = null;
let splashTimer = null;
let heroAutoTimer = null;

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

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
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
    // Direct iOS URL scheme to native Google Maps app — no forced timer fallback so tapping Cancel stays in-app
    window.location.href = `comgooglemaps://?daddr=${spot.lat},${spot.lng}&directionsmode=driving`;
  }
}

function getCountdownLabel() {
  const diffMs = new Date(TRIP_META.departureIso).getTime() - Date.now();
  const days = Math.ceil(diffMs / 86400000);
  if (days > 0) return `出発まであと ${days} 日`;
  if (days === 0) return 'いよいよ出発日';
  if (days === -1) return 'DAY 2｜元旦';
  return '2026.12.31 – 01.01';
}

/* ---- Theme ---- */
function initTheme() {
  document.documentElement.setAttribute('data-theme', loadJson(STORAGE_KEYS.theme, 'light'));
}

function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') || 'light';
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  saveJson(STORAGE_KEYS.theme, next);
  showToast(next === 'dark' ? 'ダークテーマ' : 'ライトテーマ');
}

/* ---- Opening Splash (100% Cross-Browser Native SVG Glow + JS-Driven Stroke Trace) ---- */
function renderSplash(forceShow = false) {
  const root = document.getElementById('splash-root');
  if (!root) return;

  root.innerHTML = `
    <div class="opening-splash" id="opening-splash" role="button" tabindex="0" aria-label="山口ポータルを開始">
      <div class="splash-stage">
        <svg class="splash-svg" viewBox="22 20 178 136" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <filter id="ymg-edge-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="2.8" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <path class="splash-edge-glow" id="splash-edge-glow" d="${YAMAGUCHI_MAINLAND_PATH}" filter="url(#ymg-edge-glow)" />
          <path class="splash-edge-core" id="splash-edge-core" d="${YAMAGUCHI_MAINLAND_PATH}" />
        </svg>
        <div class="splash-copy" id="splash-copy">
          <div class="splash-kicker">DISCOVER YAMAGUCHI</div>
          <h1 class="splash-title">新発見、山口</h1>
        </div>
      </div>
      <div class="splash-bottom" id="splash-bottom">
        <div class="splash-date-pill">2026.12.31 – 2027.01.01</div>
        <div class="splash-skip">タップでスキップ</div>
      </div>
    </div>
  `;

  const splashEl = document.getElementById('opening-splash');
  const corePath = document.getElementById('splash-edge-core');
  const glowPath = document.getElementById('splash-edge-glow');
  const copyEl = document.getElementById('splash-copy');
  const bottomEl = document.getElementById('splash-bottom');

  // Drive stroke drawing explicitly in JS so PC Chrome/Edge/Safari & iOS Safari behave identically
  if (corePath && typeof corePath.getTotalLength === 'function') {
    const len = Math.ceil(corePath.getTotalLength()) + 4;
    [corePath, glowPath].forEach((p) => {
      if (!p) return;
      p.style.strokeDasharray = `${len}`;
      p.style.strokeDashoffset = `${len}`;
    });

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        // 1. Crisp one-stroke trace (0ms -> 1080ms)
        if (typeof corePath.animate === 'function') {
          corePath.animate(
            [{ strokeDashoffset: len }, { strokeDashoffset: 0 }],
            { duration: 1080, easing: 'cubic-bezier(0.32, 0, 0.16, 1)', fill: 'forwards' }
          );
          glowPath?.animate(
            [{ strokeDashoffset: len }, { strokeDashoffset: 0 }],
            { duration: 1080, easing: 'cubic-bezier(0.32, 0, 0.16, 1)', fill: 'forwards' }
          );
          // 2. Refined luminous edge pulse right as stroke closes (960ms -> 1860ms)
          glowPath?.animate(
            [
              { opacity: 0.12 },
              { opacity: 0.85, offset: 0.35 },
              { opacity: 0.36 }
            ],
            { duration: 900, delay: 960, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
          );
        } else {
          corePath.style.transition = 'stroke-dashoffset 1.08s cubic-bezier(0.32, 0, 0.16, 1)';
          corePath.style.strokeDashoffset = '0';
          if (glowPath) {
            glowPath.style.transition = 'stroke-dashoffset 1.08s cubic-bezier(0.32, 0, 0.16, 1), opacity 0.6s ease 0.95s';
            glowPath.style.strokeDashoffset = '0';
            glowPath.style.opacity = '0.45';
          }
        }
        setTimeout(() => copyEl?.classList.add('is-visible'), 520);
        setTimeout(() => bottomEl?.classList.add('is-visible'), 820);
      });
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
  splashTimer = setTimeout(dismiss, forceShow ? 2350 : 2150);
}

/* ---- Interactive Touch-Draggable Bottom Sheet (Google Maps Physics) ---- */
function initSheetTouchDrag() {
  const backdrop = document.getElementById('sheet-backdrop');
  const panel = backdrop?.querySelector('.sheet-panel');
  if (!backdrop || !panel || panel.dataset.dragBound) return;
  panel.dataset.dragBound = '1';

  let startY = 0;
  let currentY = 0;
  let startTime = 0;
  let dragging = false;

  panel.addEventListener(
    'touchstart',
    (e) => {
      if (panel.scrollTop > 2) return;
      startY = e.touches[0].clientY;
      currentY = 0;
      startTime = Date.now();
      dragging = true;
    },
    { passive: true }
  );

  panel.addEventListener(
    'touchmove',
    (e) => {
      if (!dragging) return;
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0) {
        if (currentY > 0) {
          currentY = 0;
          panel.style.transform = '';
          backdrop.style.opacity = '';
        }
        return;
      }
      currentY = dy;
      panel.classList.add('is-dragging');
      panel.style.transform = `translateY(${dy}px)`;
      const ratio = Math.max(0.15, 1 - dy / 340);
      backdrop.style.opacity = String(ratio);
    },
    { passive: true }
  );

  const finishDrag = () => {
    if (!dragging) return;
    dragging = false;
    panel.classList.remove('is-dragging');
    const dt = Math.max(1, Date.now() - startTime);
    const velocity = currentY / dt; // px/ms

    if (currentY > 92 || (currentY > 36 && velocity > 0.45)) {
      panel.style.transform = 'translateY(100%)';
      backdrop.style.opacity = '0';
      setTimeout(() => {
        closeSheet();
        panel.style.transform = '';
        backdrop.style.opacity = '';
      }, 240);
    } else {
      panel.style.transform = '';
      backdrop.style.opacity = '';
    }
    currentY = 0;
  };

  panel.addEventListener('touchend', finishDrag, { passive: true });
  panel.addEventListener('touchcancel', finishDrag, { passive: true });
}

/* ---- Unified Google Maps–Style Spot Detail Sheet ---- */
function openSpotSheet(spotId, { fromMap = false } = {}) {
  const spot = SPOTS.find((s) => s.id === spotId);
  if (!spot) return;

  const distText = state.userLoc
    ? `現在地から ${haversineKm(state.userLoc.lat, state.userLoc.lng, spot.lat, spot.lng).toFixed(1)} km`
    : null;
  const catLabel = CATEGORY_LABELS[spot.category] || 'スポット';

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
      <span>·</span>
      <span>るるぶ ${esc(spot.rurubuPage)}</span>
      ${distText ? `<span>·</span><span>${esc(distText)}</span>` : ''}
    </div>

    <div class="gm-status-line">
      <span class="gm-status-${spot.status1231}">12/31 ${esc(spot.hours1231)}</span>
      <span class="gm-status-sep">·</span>
      <span class="gm-status-${spot.status0101}">1/1 ${esc(spot.hours0101)}</span>
    </div>

    <div class="gm-action-pills">
      <a class="gm-pill gm-pill-primary" id="sheet-directions-btn" href="${googleMapsUrl(spot)}" target="_blank" rel="noopener noreferrer">
        ${SVG_ICONS.directions}経路
      </a>
      ${
        !fromMap
          ? `<button class="gm-pill gm-pill-soft" id="sheet-go-map">${SVG_ICONS.pin}マップ</button>`
          : ''
      }
      <button type="button" class="gm-pill gm-pill-soft" id="sheet-rurubu-btn" data-open-rurubu="${esc(spot.rurubuChapterId || 'p50')}">
        ${SVG_ICONS.book}るるぶ ${esc(spot.rurubuPage)}
      </button>
      <a class="gm-pill gm-pill-soft" href="${esc(spot.officialUrl)}" target="_blank" rel="noopener noreferrer">
        ${SVG_ICONS.external}公式
      </a>
      ${
        spot.tel
          ? `<a class="gm-pill gm-pill-soft" href="tel:${esc(spot.tel)}">${SVG_ICONS.phone}電話</a>`
          : ''
      }
    </div>

    <img class="gm-photo" src="${esc(spot.photo)}" alt="${esc(spot.name)}">
    <p class="gm-desc">${esc(spot.desc)}</p>

    <div class="sheet-meta-list">
      <div class="sheet-meta-row">
        <span class="sheet-meta-k">住所</span>
        <span class="sheet-meta-v"><a class="sheet-link-inline" id="sheet-address-map-btn" href="${googleMapsUrl(spot)}" target="_blank" rel="noopener noreferrer">${esc(spot.address)} ↗</a></span>
      </div>
      ${
        spot.tel
          ? `<div class="sheet-meta-row"><span class="sheet-meta-k">電話</span><span class="sheet-meta-v"><a class="sheet-link-inline" href="tel:${esc(spot.tel)}">${esc(spot.tel)}</a></span></div>`
          : ''
      }
    </div>
  `,
    { mapMode: fromMap }
  );

  // If opened on the Map tab, center the pin precisely in the visible strip above the sheet
  if (fromMap && leafletMap) {
    requestAnimationFrame(() => {
      centerMapSpotInVisibleArea(spot, { sheetOpen: true, animate: true });
    });
  }

  document.getElementById('sheet-close-btn')?.addEventListener('click', closeSheet);
  document.getElementById('sheet-directions-btn')?.addEventListener('click', (e) => openGoogleMapsApp(spot, e));
  document.getElementById('sheet-address-map-btn')?.addEventListener('click', (e) => openGoogleMapsApp(spot, e));
  document.getElementById('sheet-share-btn')?.addEventListener('click', async () => {
    const shareText = `${spot.name}（${spot.address}）`;
    const shareUrl = googleMapsUrl(spot);
    try {
      if (navigator.share) {
        await navigator.share({ title: spot.name, text: shareText, url: shareUrl });
      } else if (navigator.clipboard) {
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
  document.getElementById('sheet-rurubu-btn')?.addEventListener('click', (e) => {
    const chId = e.currentTarget.dataset.openRurubu;
    closeSheet();
    openRurubuInApp(chId);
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

  openSheet(
    `
    <div class="gm-header" style="margin-bottom:8px;">
      <h2 class="gm-title" style="font-size:17px;">ホーム画面に追加（PWA）</h2>
      <div class="gm-header-actions">
        <span class="status-badge status-rurubu">${esc(envLabel)}</span>
        <button class="gm-circle-btn" id="sheet-close-btn" aria-label="閉じる">${SVG_ICONS.close}</button>
      </div>
    </div>
    ${buildPwaGuideHtml(env)}
    <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--t3-border-subtle);display:flex;gap:8px;">
      <button class="t3-btn t3-btn-secondary" id="btn-replay-splash">オープニング再生</button>
      <button class="t3-btn t3-btn-secondary" id="btn-clear-cache">キャッシュ更新</button>
    </div>
  `,
    { mapMode: false }
  );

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

function openSheet(innerHtml, { mapMode = false } = {}) {
  const backdrop = document.getElementById('sheet-backdrop');
  const content = document.getElementById('sheet-content');
  const panel = backdrop?.querySelector('.sheet-panel');
  if (!backdrop || !content) return;
  if (panel) {
    panel.scrollTop = 0;
    panel.style.transform = '';
  }
  backdrop.style.opacity = '';
  backdrop.classList.toggle('is-map-sheet', mapMode);
  content.innerHTML = innerHtml;
  backdrop.classList.add('is-open');
}

function closeSheet() {
  const backdrop = document.getElementById('sheet-backdrop');
  if (!backdrop) return;
  backdrop.classList.remove('is-open');
}

/* ---- Hero Carousel Helpers ---- */
function updateHeroSlide(idx) {
  state.heroIndex = (idx + HERO_SLIDES.length) % HERO_SLIDES.length;
  const track = document.getElementById('hero-track');
  if (track) track.style.transform = `translateX(-${state.heroIndex * 100}%)`;
  const tag = document.getElementById('hero-slide-tag');
  if (tag) tag.textContent = HERO_SLIDES[state.heroIndex].tag;
  document.querySelectorAll('.hero-dot').forEach((d, i) => {
    d.classList.toggle('is-active', i === state.heroIndex);
  });
}

function startHeroAuto() {
  clearInterval(heroAutoTimer);
  heroAutoTimer = setInterval(() => {
    if (state.tab === 'home' && document.visibilityState === 'visible') updateHeroSlide(state.heroIndex + 1);
  }, 4600);
}

/* ---- View 1: Home ---- */
function renderHome() {
  const mosaicIds = [
    { id: 'motonosumi', wide: true },
    { id: 'kawarasoba-takase', wide: false },
    { id: 'tsunoshima-lighthouse', wide: false },
    { id: 'akiyoshido', wide: false },
    { id: 'kintaikyo', wide: false }
  ];

  const mosaicHtml = mosaicIds
    .map(({ id, wide }) => {
      const s = SPOTS.find((x) => x.id === id);
      if (!s) return '';
      return `
        <article class="mosaic-card ${wide ? 'is-wide' : ''}" data-spot-id="${s.id}" role="button" tabindex="0">
          <img src="${esc(s.photo)}" alt="${esc(s.name)}" loading="lazy" decoding="async">
          <div class="mosaic-overlay">
            <div class="mosaic-top">
              <span class="mosaic-badge ${s.must ? 'is-must' : ''}">${s.must ? 'MUST' : 'DAY ' + s.day}</span>
              <button type="button" class="mosaic-badge is-rurubu-link" data-open-rurubu="${esc(s.rurubuChapterId || 'p50')}" data-stop-prop>るるぶ ${esc(s.rurubuPage)}</button>
            </div>
            <div>
              <div class="mosaic-name">${esc(s.shortName)}</div>
              <div class="mosaic-sub">${esc(s.hours1231)}</div>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  const showPwaNudge = !isStandalone() && !state.pwaDismissed;

  return `
    <div class="view-enter">
      <section class="hero-carousel" id="hero-carousel">
        <div class="hero-track" id="hero-track" style="transform:translateX(-${state.heroIndex * 100}%);">
          ${HERO_SLIDES.map(
            (sl) => `
              <div class="hero-slide" data-spot-id="${sl.spotId}">
                <img class="hero-img" src="${esc(sl.photo)}" alt="${esc(sl.tag)}">
              </div>
            `
          ).join('')}
        </div>
        <div class="hero-scrim"></div>
        <div class="hero-top-row">
          <div class="hero-countdown"><span class="dot"></span>${esc(getCountdownLabel())}</div>
          <div class="hero-slide-tag" id="hero-slide-tag">${esc(HERO_SLIDES[state.heroIndex].tag)}</div>
        </div>
        <button class="hero-nav-btn prev" id="hero-prev" aria-label="前の写真">${SVG_ICONS.chevronLeft}</button>
        <button class="hero-nav-btn next" id="hero-next" aria-label="次の写真">${SVG_ICONS.chevronRight}</button>
        <div class="hero-body">
          <div class="hero-date">${esc(TRIP_META.dateRangeEn)}</div>
          <h2 class="hero-title">角島・元乃隅・長門湯本</h2>
          <div class="hero-meta">${SVG_ICONS.ryokan}<span>山村別館 泊</span></div>
        </div>
        <div class="hero-dots">
          ${HERO_SLIDES.map(
            (_, i) => `<button class="hero-dot ${i === state.heroIndex ? 'is-active' : ''}" data-hero-dot="${i}" aria-label="スライド${i + 1}"></button>`
          ).join('')}
        </div>
      </section>

      <div class="quick-strip">
        <button class="quick-btn" data-go-tab="plan">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
          予定表
        </button>
        <button class="quick-btn" data-go-tab="map">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/></svg>
          マップ
        </button>
        <button class="quick-btn" data-go-tab="guide">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
          るるぶ2027
        </button>
        <a class="quick-btn" href="${esc(TRIP_META.ryokan.url)}" target="_blank" rel="noopener noreferrer">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10l9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/></svg>
          山村別館
        </a>
      </div>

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

      <section class="section">
        <div class="bbc-callout">
          <span class="bbc-tag">BBC 2027</span>
          <div class="bbc-text">
            宿泊先の<strong>長門湯本温泉</strong>が英国BBC「<strong>2027年に行くべき世界の20か所</strong>」に選出（日本から2か所のみ）。開湯600年の節目を先取り！
          </div>
        </div>
      </section>

      <section class="section">
        <div class="section-head">
          <h3 class="section-title">絶景＆グルメ</h3>
          <button class="section-link" data-go-tab="map">マップで見る →</button>
        </div>
        <div class="photo-mosaic">${mosaicHtml}</div>
      </section>

      <section class="section">
        <div class="section-head">
          <h3 class="section-title">12/31 宿泊のお宿</h3>
          <button type="button" class="status-badge status-rurubu" data-open-rurubu="p106">るるぶ P.106</button>
        </div>
        <div class="stay-card">
          <div class="stay-media" data-spot-id="yamamura-bekkan">
            <img src="./assets/photos/nagato-onsen-town.jpg" alt="長門湯本温泉">
            <span class="stay-media-badge">創業1925年・長門湯本温泉</span>
          </div>
          <div class="stay-body">
            <h4 class="stay-name">${esc(TRIP_META.ryokan.name)}</h4>
            <p style="margin:4px 0 0;font-size:12px;color:var(--t3-text-secondary);">${esc(TRIP_META.ryokan.features)}</p>

            <div class="stay-time-grid">
              <div class="stay-time-cell">
                <span class="stay-time-k">CHECK IN</span>
                <span class="stay-time-v">${esc(TRIP_META.ryokan.checkin)}</span>
              </div>
              <div class="stay-time-cell">
                <span class="stay-time-k">CHECK OUT</span>
                <span class="stay-time-v">${esc(TRIP_META.ryokan.checkout)}</span>
              </div>
            </div>

            <div class="stay-ph-card">
              <div class="stay-ph-head">
                <div class="stay-ph-num-wrap">
                  <span class="stay-ph-prefix">pH</span>
                  <span class="stay-ph-num">9.7</span>
                </div>
                <span class="stay-ph-tag">美肌の湯 · 強アルカリ性</span>
              </div>
              <div class="ph-scale-bar" aria-label="pHスケール 9.7 強アルカリ性">
                <div class="ph-scale-marker"></div>
              </div>
              <div class="ph-scale-labels">
                <span>中性 7.0</span>
                <span>弱アルカリ 8.5</span>
                <span>強アルカリ 10.5+</span>
              </div>
            </div>

            <div class="btn-row">
              <a class="t3-btn t3-btn-primary" href="${esc(TRIP_META.ryokan.url)}" target="_blank" rel="noopener noreferrer">公式サイト ↗</a>
              <a class="t3-btn t3-btn-secondary" href="tel:${esc(TRIP_META.ryokan.tel)}">電話する</a>
            </div>
          </div>
        </div>
      </section>

      ${renderFooterCredits()}
    </div>
  `;
}

/* ---- View 2: Itinerary ---- */
function renderPlan() {
  const isDay1 = state.planDay === 1;
  const activeCourse = ITINERARY_DAY2_COURSES[state.day2Course] || ITINERARY_DAY2_COURSES.akiyoshido;
  const data = isDay1 ? ITINERARY_DAY1 : activeCourse;

  const coursePills = !isDay1
    ? `
      <div class="course-pills" role="tablist">
        ${Object.values(ITINERARY_DAY2_COURSES)
          .map(
            (c) => `<button class="chip-btn ${c.id === activeCourse.id ? 'is-active' : ''}" data-course="${c.id}">${esc(c.label)}</button>`
          )
          .join('')}
      </div>
    `
    : '';

  const stopsHtml = data.stops
    .map((st) => {
      const spot = st.spotId ? SPOTS.find((x) => x.id === st.spotId) : null;
      return `
        <div class="tl-item">
          <div class="tl-time-col">
            <div class="tl-time">${esc(st.time)}</div>
            <div class="tl-dot ${spot?.must ? 'is-must' : ''}"></div>
          </div>
          <div>
            <div class="tl-card" ${spot ? `data-spot-id="${spot.id}"` : ''}>
              ${spot ? `<img class="tl-hero-img" src="${esc(spot.photo)}" alt="${esc(spot.shortName)}" loading="lazy" decoding="async">` : ''}
              <div class="tl-card-body">
                <div class="tl-badges">
                  <span class="status-badge status-${st.badge.type}">${esc(st.badge.text)}</span>
                  ${spot ? `<button type="button" class="status-badge status-rurubu" data-open-rurubu="${esc(spot.rurubuChapterId || 'p50')}" data-stop-prop>るるぶ ${esc(spot.rurubuPage)}</button>` : ''}
                </div>
                <div class="tl-title-row">
                  <h4 class="tl-title">${esc(st.title)}</h4>
                  ${
                    spot
                      ? `<button class="tl-map-icon" data-map-spot="${spot.id}" data-stop-prop aria-label="地図で見る">${SVG_ICONS.pin}</button>`
                      : ''
                  }
                </div>
                <p class="tl-desc">${esc(st.desc)}</p>
              </div>
            </div>
            ${
              st.nextTransit
                ? `<div class="tl-transit">${SVG_ICONS.car}<span>${esc(st.nextTransit)}</span></div>`
                : '<div style="height:10px;"></div>'
            }
          </div>
        </div>
      `;
    })
    .join('');

  const doneCount = CHECKLIST_DEFAULT.filter((c) => state.checklist[c.id]).length;
  const checklistHtml = CHECKLIST_DEFAULT.map(
    (c) => `
      <label class="check-row ${state.checklist[c.id] ? 'is-done' : ''}">
        <input type="checkbox" data-check-id="${c.id}" ${state.checklist[c.id] ? 'checked' : ''}>
        <span>${esc(c.text)}</span>
      </label>
    `
  ).join('');

  const slideCls =
    state.planSlideDir === 'left'
      ? 'plan-slide-from-right'
      : state.planSlideDir === 'right'
        ? 'plan-slide-from-left'
        : 'view-enter';
  state.planSlideDir = null;

  return `
    <div id="plan-swipe-area" class="${slideCls}">
      <section class="section">
        <div class="seg-bar">
          <button class="seg-btn ${isDay1 ? 'is-active' : ''}" data-plan-day="1">12/31 Thu</button>
          <button class="seg-btn ${!isDay1 ? 'is-active' : ''}" data-plan-day="2">01/01 Fri</button>
        </div>
        ${coursePills}
        <div class="route-summary-bar">
          <span>${esc(data.routeLabel)}</span>
          <strong>${esc(data.metrics)}</strong>
        </div>
        <div class="timeline">${stopsHtml}</div>
      </section>

      <section class="section">
        <details class="checklist-details">
          <summary class="checklist-summary">
            <span>出発前チェックリスト</span>
            <span class="section-count">${doneCount} / ${CHECKLIST_DEFAULT.length} ▾</span>
          </summary>
          ${checklistHtml}
        </details>
      </section>

      ${renderFooterCredits()}
    </div>
  `;
}

/* ---- View 3: Zero-Flicker Full-Bleed Interactive Map ---- */
function getFilteredSpots() {
  if (state.mapFilter === 'all') return SPOTS;
  if (state.mapFilter === 'must') return SPOTS.filter((s) => s.must);
  return SPOTS.filter((s) => s.category === state.mapFilter);
}

function buildMapCarouselHtml(spots) {
  return spots
    .map((s) => {
      const dist = state.userLoc
        ? `現在地から ${haversineKm(state.userLoc.lat, state.userLoc.lng, s.lat, s.lng).toFixed(1)} km`
        : `12/31 ${s.hours1231}`;
      return `
        <div class="map-spot-chip ${s.id === state.selectedSpotId ? 'is-selected' : ''}" data-focus-spot="${s.id}" role="button" tabindex="0">
          <img src="${esc(s.photo)}" alt="${esc(s.shortName)}">
          <div class="map-spot-chip-body">
            <div class="map-spot-chip-name">${esc(s.shortName)}</div>
            <div class="map-spot-chip-meta">${esc(s.tagline)}</div>
            <div class="map-spot-chip-row">
              <span class="map-spot-chip-dist">${esc(dist)}</span>
            </div>
          </div>
          <span class="map-spot-chip-chevron" aria-hidden="true">${SVG_ICONS.chevronRight}</span>
        </div>
      `;
    })
    .join('');
}

function renderMapShell() {
  const filters = [
    { id: 'all', label: 'すべて' },
    { id: 'must', label: 'MUST' },
    { id: 'scenic', label: '絶景' },
    { id: 'stay', label: '宿・温泉' },
    { id: 'food', label: '食' },
    { id: 'day2', label: '1/1候補' }
  ];

  const spots = getFilteredSpots();

  return `
    <div class="map-view-wrap view-enter">
      <div class="map-filter-bar">
        ${filters
          .map(
            (f) => `<button class="chip-btn ${state.mapFilter === f.id ? 'is-active' : ''}" data-map-filter="${f.id}">${esc(f.label)}</button>`
          )
          .join('')}
      </div>
      <div class="map-canvas-wrap">
        <div id="trip-map"></div>
        <div class="map-controls-float">
          <button class="map-float-btn ${state.userLoc ? 'is-active' : ''}" id="btn-locate-me">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg>
            <span id="locate-label">${state.userLoc ? '現在地ON' : '現在地'}</span>
          </button>
          <button class="map-float-btn ${state.mapLayer === 'photo' ? 'is-active' : ''}" id="btn-toggle-layer">
            ${SVG_ICONS.layers}
            <span id="layer-label">${state.mapLayer === 'photo' ? '航空写真' : '地図切替'}</span>
          </button>
          <button class="map-float-btn" id="btn-fit-all">
            ${SVG_ICONS.maximize}全体表示
          </button>
        </div>
        <div class="map-carousel-overlay" id="map-carousel">${buildMapCarouselHtml(spots)}</div>
      </div>
    </div>
  `;
}

function applyTileLayer() {
  if (!leafletMap || typeof window.L === 'undefined') return;
  if (baseTileLayer) leafletMap.removeLayer(baseTileLayer);
  const url =
    state.mapLayer === 'photo'
      ? 'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg'
      : 'https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png';
  baseTileLayer = window.L.tileLayer(url, {
    attribution: '国土地理院',
    maxZoom: 18
  }).addTo(leafletMap);
  renderRouteLine();
}

function renderRouteLine() {
  if (!leafletMap || !routeLayer) return;
  routeLayer.clearLayers();
  const routeCoords = [
    [34.1465, 130.922306],
    [34.347773, 130.895461],
    [34.419752, 131.062739],
    [34.330829, 131.17349],
    [34.227, 131.304532]
  ];
  window.L.polyline(routeCoords, {
    color: state.mapLayer === 'photo' ? '#38bdf8' : '#0b3c5d',
    weight: 3,
    opacity: 0.8,
    dashArray: '6 6'
  }).addTo(routeLayer);
}

function bindMapCarouselEvents() {
  document.querySelectorAll('#map-carousel [data-stop-prop]').forEach((el) => {
    el.addEventListener('click', (e) => e.stopPropagation());
  });
  document.querySelectorAll('#map-carousel [data-focus-spot]').forEach((card) => {
    card.addEventListener('click', () => {
      const id = card.dataset.focusSpot;
      const alreadySelected = state.selectedSpotId === id;
      focusMapSpot(id, { openDetail: alreadySelected });
    });
  });

}

function updateMapInPlace({ animate = true } = {}) {
  if (!leafletMap || !markerLayer) return;
  markerLayer.clearLayers();

  const spots = getFilteredSpots();
  const bounds = [];

  spots.forEach((s, idx) => {
    const cls = s.must ? 'is-must' : s.category === 'stay' ? 'is-stay' : s.category === 'food' ? 'is-food' : '';
    const icon = window.L.divIcon({
      className: '',
      html: `<div class="ymg-pin ${cls}">${idx + 1}</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    });
    const m = window.L.marker([s.lat, s.lng], { icon }).addTo(markerLayer);
    m.on('click', () => {
      focusMapSpot(s.id, { openDetail: true });
    });
    bounds.push([s.lat, s.lng]);
  });

  if (state.userLoc) {
    renderUserMarker();
    const distFromYmg = haversineKm(state.userLoc.lat, state.userLoc.lng, YAMAGUCHI_CENTER.lat, YAMAGUCHI_CENTER.lng);
    if (distFromYmg <= MAX_FIT_USER_KM) {
      bounds.push([state.userLoc.lat, state.userLoc.lng]);
    }
  }

  // Update bottom carousel in-place without rebuilding map!
  const carousel = document.getElementById('map-carousel');
  if (carousel) {
    carousel.innerHTML = buildMapCarouselHtml(spots);
    bindMapCarouselEvents();
    carousel.scrollTo({ left: 0, behavior: 'smooth' });
  }

  const sel = state.selectedSpotId ? spots.find((s) => s.id === state.selectedSpotId) : null;
  if (sel) {
    centerMapSpotInVisibleArea(sel, { sheetOpen: false, animate });
    setTimeout(() => {
      const card = document.querySelector(`.map-spot-chip[data-focus-spot="${sel.id}"]`);
      card?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }, 100);
  } else if (bounds.length > 1) {
    const opts = { paddingTopLeft: [36, 48], paddingBottomRight: [36, 124], duration: 0.6 };
    if (animate && typeof leafletMap.flyToBounds === 'function') leafletMap.flyToBounds(bounds, opts);
    else leafletMap.fitBounds(bounds, opts);
  } else if (bounds.length === 1) {
    if (animate) leafletMap.flyTo(bounds[0], 13, { duration: 0.55 });
    else leafletMap.setView(bounds[0], 13);
  }
}

function centerMapSpotInVisibleArea(spot, { sheetOpen = false, animate = true } = {}) {
  if (!leafletMap || !spot) return;
  const mapEl = document.getElementById('trip-map');
  if (!mapEl) return;
  const mapRect = mapEl.getBoundingClientRect();
  if (!mapRect.height) return;

  const targetZoom = Math.max(leafletMap.getZoom(), 13);
  const pt = leafletMap.project([spot.lat, spot.lng], targetZoom);

  const mapCenterViewportY = mapRect.top + mapRect.height / 2;
  const visTop = mapRect.top;
  let visBottom = mapRect.bottom;

  if (sheetOpen) {
    const panel = document.querySelector('#sheet-backdrop .sheet-panel');
    // offsetHeight reflects final resting sheet height immediately (unaffected by open translateY transition)
    const panelH = panel && panel.offsetHeight > 0 ? panel.offsetHeight : Math.round(window.innerHeight * 0.58);
    const sheetTopY = window.innerHeight - panelH;
    visBottom = Math.min(mapRect.bottom, sheetTopY);
  } else {
    const carousel = document.getElementById('map-carousel');
    if (carousel) {
      const cRect = carousel.getBoundingClientRect();
      if (cRect.height > 0 && cRect.top < mapRect.bottom) {
        visBottom = Math.min(mapRect.bottom, cRect.top);
      }
    }
  }

  const visCenterViewportY = visBottom > visTop + 28 ? (visTop + visBottom) / 2 : visTop + 44;
  const offsetY = Math.round(mapCenterViewportY - visCenterViewportY);
  const shifted = leafletMap.unproject([pt.x, pt.y + offsetY], targetZoom);

  if (animate) {
    leafletMap.flyTo(shifted, targetZoom, { duration: 0.45 });
  } else {
    leafletMap.setView(shifted, targetZoom, { animate: false });
  }
}

function focusMapSpot(spotId, { openDetail = false } = {}) {
  state.selectedSpotId = spotId;
  const spot = SPOTS.find((s) => s.id === spotId);
  if (spot && leafletMap && !openDetail) {
    centerMapSpotInVisibleArea(spot, { sheetOpen: false, animate: true });
  }
  document.querySelectorAll('.map-spot-chip').forEach((card) => {
    const active = card.dataset.focusSpot === spotId;
    card.classList.toggle('is-selected', active);
    if (active) {
      card.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  });
  if (openDetail) openSpotSheet(spotId, { fromMap: true });
}

function initLeafletMap() {
  const mapEl = document.getElementById('trip-map');
  if (!mapEl || typeof window.L === 'undefined') return;
  if (leafletMap) {
    leafletMap.remove();
    leafletMap = null;
  }

  leafletMap = window.L.map(mapEl, { zoomControl: true }).setView([34.3, 131.25], 9);
  routeLayer = window.L.layerGroup().addTo(leafletMap);
  markerLayer = window.L.layerGroup().addTo(leafletMap);
  applyTileLayer();
  updateMapInPlace({ animate: false });

  setTimeout(() => leafletMap?.invalidateSize(), 120);
}

function renderUserMarker() {
  if (!leafletMap || !state.userLoc) return;
  if (userMarker) leafletMap.removeLayer(userMarker);
  userMarker = window.L.circleMarker([state.userLoc.lat, state.userLoc.lng], {
    radius: 8,
    fillColor: '#2563eb',
    color: '#ffffff',
    weight: 3,
    fillOpacity: 1
  }).addTo(leafletMap);
}

function requestCurrentLocation() {
  if (!navigator.geolocation) {
    showToast('この端末では位置情報が使えません');
    return;
  }
  showToast('現在地を取得中…');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      state.userLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      const distFromYmg = haversineKm(state.userLoc.lat, state.userLoc.lng, YAMAGUCHI_CENTER.lat, YAMAGUCHI_CENTER.lng);
      showToast(distFromYmg > MAX_FIT_USER_KM ? '現在地を取得（全体表示は山口優先）' : '現在地をマップに反映しました');
      document.getElementById('btn-locate-me')?.classList.add('is-active');
      const lbl = document.getElementById('locate-label');
      if (lbl) lbl.textContent = '現在地ON';
      renderUserMarker();
      updateMapInPlace({ animate: false });
      if (leafletMap) leafletMap.flyTo([state.userLoc.lat, state.userLoc.lng], 11, { duration: 0.7 });
    },
    () => showToast('位置情報の許可を確認してください'),
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

/* ---- View 4: Rurubu High-Res Page Viewer & Paired-Row Animated Visual Guide ---- */
function buildDiscoveryDrawerContent(card) {
  if (!card) return '';
  return `
    <div class="disc-drawer-box">
      <div class="disc-drawer-head">
        <div class="disc-drawer-title">${esc(card.stat)} — ${esc(card.label)}</div>
      </div>
      <p class="disc-drawer-text">${esc(card.detail)}</p>
      ${
        card.spotId
          ? `<button class="disc-drawer-link" data-spot-id="${esc(card.spotId)}">スポット詳細・地図を見る →</button>`
          : ''
      }
    </div>
  `;
}

function renderGuide() {
  const ch = RURUBU_CHAPTERS.find((c) => c.id === state.rurubuChapterId) || RURUBU_CHAPTERS[0];

  const rowsHtml = [];
  for (let i = 0; i < DISCOVERY_CARDS.length; i += 2) {
    const pair = DISCOVERY_CARDS.slice(i, i + 2);
    const rowIdx = i / 2;
    const openCard = pair.find((c) => c.id === state.openDiscoveryId) || null;

    rowsHtml.push(`
      <div class="discovery-row-group" data-disc-row="${rowIdx}">
        <div class="discovery-pair">
          ${pair
            .map(
              (d) => `
                <button class="disc-card ${state.openDiscoveryId === d.id ? 'is-active' : ''}" data-disc-id="${d.id}" data-row-idx="${rowIdx}">
                  <div class="disc-media">
                    <img src="${esc(d.photo)}" alt="${esc(d.label)}" loading="lazy" decoding="async">
                    <div class="disc-media-scrim">
                      <div class="disc-stat">${esc(d.stat)}</div>
                      <div class="disc-label">${esc(d.label)}</div>
                    </div>
                  </div>
                </button>
              `
            )
            .join('')}
        </div>
        <div class="disc-drawer ${openCard ? 'is-open' : ''}" data-drawer-row="${rowIdx}">
          <div class="disc-drawer-inner" data-drawer-inner="${rowIdx}">
            ${openCard ? buildDiscoveryDrawerContent(openCard) : ''}
          </div>
        </div>
      </div>
    `);
  }

  return `
    <div class="view-enter">
      <section class="section">
        <div class="section-head">
          <h3 class="section-title">るるぶ山口 2027 ビューア</h3>
          <a class="section-link" href="${esc(TRIP_META.rurubuDriveUrl)}" target="_blank" rel="noopener noreferrer">Driveフォルダ ↗</a>
        </div>
        <div class="rurubu-grid" role="tablist" aria-label="るるぶ掲載スポット一覧">
          ${RURUBU_CHAPTERS.map(
            (c) => `
              <button class="rurubu-grid-btn ${c.id === ch.id ? 'is-active' : ''}" data-rurubu-ch="${c.id}">
                <span class="rurubu-grid-label">${esc(c.label)}</span>
                <span class="rurubu-grid-page">${esc(c.page)}</span>
              </button>
            `
          ).join('')}
        </div>
        <div class="rurubu-viewer-card">
          <div class="rurubu-viewer-head">
            <div id="rurubu-viewer-title" style="font-size:12.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(ch.label)}（${esc(ch.page)}）</div>
            <div class="rurubu-head-tools">
              <button class="rurubu-zoom-btn" id="rurubu-zoom-out" aria-label="縮小">−</button>
              <button class="rurubu-zoom-btn" id="rurubu-zoom-reset" aria-label="倍率リセット">100%</button>
              <button class="rurubu-zoom-btn" id="rurubu-zoom-in" aria-label="拡大">＋</button>
              <a id="rurubu-viewer-open" style="font-size:11px;font-weight:700;color:#93e2f5;margin-left:3px;white-space:nowrap;" href="${esc(ch.viewUrl)}" target="_blank" rel="noopener noreferrer">別タブ ↗</a>
            </div>
          </div>
          <div id="rurubu-preview-wrap" class="rurubu-preview-wrap" title="ピンチ・ダブルタップで拡大">
            <img id="rurubu-preview-img" class="rurubu-preview-img" src="${esc(ch.thumbUrl)}" alt="るるぶ山口2027 ${esc(ch.label)}" draggable="false">
          </div>
        </div>
        <a class="rurubu-drive-bar" href="${esc(RURUBU_FULL_PDF_URL)}" target="_blank" rel="noopener noreferrer">
          <div>
            <div>全136ページPDF（Google Driveで開く）</div>
            <div class="rurubu-drive-sub">軽量化のため全ページ版はDriveアプリ/別タブで表示</div>
          </div>
          <span class="status-badge status-rurubu">PDF ↗</span>
        </a>
      </section>

      <section class="section">
        <div class="section-head">
          <h3 class="section-title">年末年始（12/31・1/1）営業早見表</h3>
          <span class="section-count">行タップで詳細</span>
        </div>
        <div class="table-scroll-wrap"><table class="hours-table">
          <thead>
            <tr><th>スポット・店舗</th><th>12/31 Thu</th><th>01/01 Fri</th></tr>
          </thead>
          <tbody>
            ${HOLIDAY_HOURS_MATRIX.map(
              (r) => `
                <tr class="${r.spotId ? 'hours-row-clickable' : ''}" ${r.spotId ? `data-spot-id="${r.spotId}"` : ''}>
                  <td style="font-weight:700;">${esc(r.name)}${r.spotId ? ' <span style="color:var(--ymg-sea);">›</span>' : ''}</td>
                  <td><span class="status-badge status-${r.s1231}">${esc(r.d1231)}</span></td>
                  <td><span class="status-badge status-${r.s0101}">${esc(r.d0101)}</span></td>
                </tr>
              `
            ).join('')}
          </tbody>
        </table></div>
      </section>

      <section class="section">
        <div class="section-head">
          <h3 class="section-title">数字で知る山口</h3>
          <span class="section-count">TAP TO OPEN</span>
        </div>
        <div class="discovery-rows">${rowsHtml.join('')}</div>
      </section>

      ${renderFooterCredits()}
    </div>
  `;
}

function applyRurubuZoom(scale, x = state.rurubuZoom.x, y = state.rurubuZoom.y, { panning = false } = {}) {
  const wrap = document.getElementById('rurubu-preview-wrap');
  const img = document.getElementById('rurubu-preview-img');
  const resetBtn = document.getElementById('rurubu-zoom-reset');
  if (!wrap || !img) return;
  const s = Math.max(1, Math.min(3.2, Number(scale.toFixed(2))));
  let nx = x, ny = y;
  if (s <= 1.01) {
    nx = 0;
    ny = 0;
  } else {
    const maxX = (wrap.clientWidth * (s - 1)) / 2;
    const maxY = (wrap.clientHeight * (s - 1)) / 2;
    nx = Math.max(-maxX, Math.min(maxX, nx));
    ny = Math.max(-maxY, Math.min(maxY, ny));
  }
  state.rurubuZoom = { scale: s, x: nx, y: ny };
  wrap.classList.toggle('is-zoomed', s > 1.01);
  img.classList.toggle('is-panning', panning);
  img.style.transform = `translate3d(${nx}px, ${ny}px, 0) scale(${s})`;
  if (resetBtn) resetBtn.textContent = `${Math.round(s * 100)}%`;
}

function bindRurubuZoomGestures() {
  const wrap = document.getElementById('rurubu-preview-wrap');
  if (!wrap) return;
  state.rurubuZoom = { scale: 1, x: 0, y: 0 };

  document.getElementById('rurubu-zoom-in')?.addEventListener('click', () => {
    applyRurubuZoom(state.rurubuZoom.scale + 0.55);
  });
  document.getElementById('rurubu-zoom-out')?.addEventListener('click', () => {
    applyRurubuZoom(state.rurubuZoom.scale - 0.55);
  });
  document.getElementById('rurubu-zoom-reset')?.addEventListener('click', () => {
    applyRurubuZoom(1, 0, 0);
  });

  let lastTap = 0;
  let mode = null; // 'pan' | 'pinch'
  let startX = 0, startY = 0, baseX = 0, baseY = 0;
  let startDist = 0, baseScale = 1;

  const getDist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

  wrap.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      mode = 'pinch';
      startDist = getDist(e.touches);
      baseScale = state.rurubuZoom.scale;
    } else if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTap < 280) {
        applyRurubuZoom(state.rurubuZoom.scale > 1.15 ? 1 : 2.15, 0, 0);
        lastTap = 0;
        mode = null;
        return;
      }
      lastTap = now;
      if (state.rurubuZoom.scale > 1.01) {
        mode = 'pan';
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        baseX = state.rurubuZoom.x;
        baseY = state.rurubuZoom.y;
      }
    }
  }, { passive: true });

  wrap.addEventListener('touchmove', (e) => {
    if (mode === 'pinch' && e.touches.length === 2 && startDist > 0) {
      e.preventDefault();
      const nextScale = baseScale * (getDist(e.touches) / startDist);
      applyRurubuZoom(nextScale, state.rurubuZoom.x, state.rurubuZoom.y, { panning: true });
    } else if (mode === 'pan' && e.touches.length === 1 && state.rurubuZoom.scale > 1.01) {
      e.preventDefault();
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      applyRurubuZoom(state.rurubuZoom.scale, baseX + dx, baseY + dy, { panning: true });
    }
  }, { passive: false });

  wrap.addEventListener('touchend', () => {
    mode = null;
    applyRurubuZoom(state.rurubuZoom.scale, state.rurubuZoom.x, state.rurubuZoom.y, { panning: false });
  }, { passive: true });

  wrap.addEventListener('dblclick', () => {
    applyRurubuZoom(state.rurubuZoom.scale > 1.15 ? 1 : 2.15, 0, 0);
  });
}

function switchRurubuChapterInPlace(chId) {
  state.rurubuChapterId = chId;
  const ch = RURUBU_CHAPTERS.find((c) => c.id === chId) || RURUBU_CHAPTERS[0];
  document.querySelectorAll('[data-rurubu-ch]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.rurubuCh === ch.id);
  });
  const title = document.getElementById('rurubu-viewer-title');
  const openLink = document.getElementById('rurubu-viewer-open');
  const img = document.getElementById('rurubu-preview-img');
  if (title) title.textContent = `${ch.label}（${ch.page}）`;
  if (openLink) openLink.href = ch.viewUrl;
  applyRurubuZoom(1, 0, 0);
  if (img) {
    img.style.opacity = '0.35';
    img.onload = () => { img.style.opacity = '1'; };
    img.src = ch.thumbUrl;
    img.alt = `るるぶ山口2027 ${ch.label}`;
  }
}

function toggleDiscoveryCardInPlace(cardId, rowIdx) {
  const nextId = state.openDiscoveryId === cardId ? null : cardId;
  state.openDiscoveryId = nextId;

  document.querySelectorAll('.disc-card').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.discId === nextId);
  });

  document.querySelectorAll('.disc-drawer').forEach((drawer) => {
    const rIdx = Number(drawer.dataset.drawerRow);
    const inner = drawer.querySelector('.disc-drawer-inner');
    if (nextId && rIdx === rowIdx) {
      const card = DISCOVERY_CARDS.find((c) => c.id === nextId);
      if (inner) {
        inner.innerHTML = buildDiscoveryDrawerContent(card);
        inner.querySelectorAll('[data-spot-id]').forEach((el) => {
          el.addEventListener('click', () => openSpotSheet(el.dataset.spotId));
        });
      }
      requestAnimationFrame(() => drawer.classList.add('is-open'));
    } else {
      drawer.classList.remove('is-open');
    }
  });
}

function renderFooterCredits() {
  return `
    <footer class="portal-footer">
      <details class="credits-details">
        <summary>
          <span>写真クレジット・出典情報（Wikimedia Commons / 国土地理院）</span>
          <span>▾</span>
        </summary>
        <ul class="credits-list">
          ${PHOTO_CREDITS.map(
            (c) => `<li>${esc(c.label)}: <a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(c.author)}</a> (${esc(c.license)})</li>`
          ).join('')}
          <li>地図・航空写真: 国土地理院（地理院タイル） / Leaflet</li>
          <li>旅行ガイド参照: るるぶ山口 下関 門司港 萩 岩国 ’27（JTBパブリッシング）</li>
        </ul>
      </details>
    </footer>
  `;
}

/* ---- Master Render & Events ---- */
function openRurubuInApp(chId) {
  state.rurubuChapterId = chId || 'p50';
  state.tab = 'guide';
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function switchTab(tab) {
  if (state.tab === tab && tab !== 'map') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  state.tab = tab;
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function render() {
  const main = document.getElementById('main-view');
  if (!main) return;

  main.classList.toggle('is-map-mode', state.tab === 'map');

  if (state.tab === 'home') main.innerHTML = renderHome();
  else if (state.tab === 'plan') main.innerHTML = renderPlan();
  else if (state.tab === 'map') main.innerHTML = renderMapShell();
  else if (state.tab === 'guide') main.innerHTML = renderGuide();

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.tab === state.tab);
  });

  bindViewEvents();
  if (state.tab === 'map') initLeafletMap();
}

function bindViewEvents() {
  document.querySelectorAll('[data-stop-prop]').forEach((el) => {
    el.addEventListener('click', (e) => e.stopPropagation());
  });

  document.querySelectorAll('[data-go-tab]').forEach((el) => {
    el.addEventListener('click', () => switchTab(el.dataset.goTab));
  });
  document.querySelectorAll('[data-open-rurubu]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      openRurubuInApp(el.dataset.openRurubu);
    });
  });

  document.querySelectorAll('[data-spot-id]').forEach((el) => {
    el.addEventListener('click', () => openSpotSheet(el.dataset.spotId));
  });

  document.querySelectorAll('[data-map-spot]').forEach((el) => {
    el.addEventListener('click', () => {
      state.selectedSpotId = el.dataset.mapSpot;
      switchTab('map');
    });
  });

  // Hero carousel controls & touch swipe
  document.getElementById('hero-prev')?.addEventListener('click', (e) => {
    e.stopPropagation();
    updateHeroSlide(state.heroIndex - 1);
    startHeroAuto();
  });
  document.getElementById('hero-next')?.addEventListener('click', (e) => {
    e.stopPropagation();
    updateHeroSlide(state.heroIndex + 1);
    startHeroAuto();
  });
  document.querySelectorAll('[data-hero-dot]').forEach((dot) => {
    dot.addEventListener('click', (e) => {
      e.stopPropagation();
      updateHeroSlide(Number(dot.dataset.heroDot));
      startHeroAuto();
    });
  });

  const carousel = document.getElementById('hero-carousel');
  if (carousel) {
    let startX = 0;
    carousel.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
    carousel.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 36) {
        updateHeroSlide(state.heroIndex + (dx < 0 ? 1 : -1));
        startHeroAuto();
      }
    }, { passive: true });
  }

  document.getElementById('open-pwa-from-nudge')?.addEventListener('click', openPwaSheet);
  document.getElementById('dismiss-pwa-nudge')?.addEventListener('click', () => {
    state.pwaDismissed = true;
    saveJson(STORAGE_KEYS.pwaDismissed, true);
    document.getElementById('pwa-nudge')?.remove();
  });

  // Plan tab (tap + left/right swipe to switch days)
  document.querySelectorAll('[data-plan-day]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextDay = Number(btn.dataset.planDay);
      if (nextDay === state.planDay) return;
      state.planSlideDir = nextDay > state.planDay ? 'left' : 'right';
      state.planDay = nextDay;
      render();
    });
  });
  const planSwipeArea = document.getElementById('plan-swipe-area');
  if (planSwipeArea) {
    let sx = 0, sy = 0, ignoreSwipe = false;
    planSwipeArea.addEventListener('touchstart', (e) => {
      ignoreSwipe = Boolean(e.target.closest('.course-pills'));
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    }, { passive: true });
    planSwipeArea.addEventListener('touchend', (e) => {
      if (ignoreSwipe) return;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0 && state.planDay === 1) {
          state.planSlideDir = 'left';
          state.planDay = 2;
          render();
        } else if (dx > 0 && state.planDay === 2) {
          state.planSlideDir = 'right';
          state.planDay = 1;
          render();
        }
      }
    }, { passive: true });
  }
  document.querySelectorAll('[data-course]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.day2Course = btn.dataset.course;
      saveJson(STORAGE_KEYS.day2Course, state.day2Course);
      render();
    });
  });
  document.querySelectorAll('[data-check-id]').forEach((cb) => {
    cb.addEventListener('change', () => {
      state.checklist[cb.dataset.checkId] = cb.checked;
      saveJson(STORAGE_KEYS.checklist, state.checklist);
      render();
    });
  });

  // Map tab — ALL filter/layer/fit actions update in-place with ZERO flicker!
  document.querySelectorAll('[data-map-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mapFilter = btn.dataset.mapFilter;
      state.selectedSpotId = null;
      document.querySelectorAll('[data-map-filter]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.mapFilter === state.mapFilter);
      });
      updateMapInPlace({ animate: true });
    });
  });

  bindMapCarouselEvents();

  document.getElementById('btn-locate-me')?.addEventListener('click', requestCurrentLocation);
  document.getElementById('btn-toggle-layer')?.addEventListener('click', () => {
    state.mapLayer = state.mapLayer === 'pale' ? 'photo' : 'pale';
    const btn = document.getElementById('btn-toggle-layer');
    btn?.classList.toggle('is-active', state.mapLayer === 'photo');
    const lbl = document.getElementById('layer-label');
    if (lbl) lbl.textContent = state.mapLayer === 'photo' ? '航空写真' : '地図切替';
    applyTileLayer();
  });
  document.getElementById('btn-fit-all')?.addEventListener('click', () => {
    state.selectedSpotId = null;
    updateMapInPlace({ animate: true });
  });

  // Guide tab — in-place smooth chapter, zoom/pan & discovery updates!
  document.querySelectorAll('[data-rurubu-ch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchRurubuChapterInPlace(btn.dataset.rurubuCh);
    });
  });
  if (state.tab === 'guide') bindRurubuZoomGestures();
  document.querySelectorAll('[data-disc-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      toggleDiscoveryCardInPlace(btn.dataset.discId, Number(btn.dataset.rowIdx));
    });
  });
}

/* ---- iOS-Style Pull-to-Refresh for PWA Standalone ---- */
function initPullToRefresh() {
  if (!isStandalone()) return;
  let el = document.getElementById('ptr-indicator');
  if (!el) {
    el = document.createElement('div');
    el.id = 'ptr-indicator';
    el.className = 'ptr-indicator';
    el.innerHTML = `
      <svg class="ptr-spinner" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
        <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
      </svg>
      <span id="ptr-label">引いて更新</span>
    `;
    document.body.appendChild(el);
  }
  const label = document.getElementById('ptr-label');
  const spinner = el.querySelector('.ptr-spinner');
  const THRESHOLD = 66;
  let pulling = false;
  let startY = 0;
  let startX = 0;
  let pullDist = 0;
  let refreshing = false;

  document.addEventListener('touchstart', (e) => {
    if (refreshing || state.tab === 'map') return;
    if (document.getElementById('sheet-backdrop')?.classList.contains('is-open')) return;
    if (state.rurubuZoom.scale > 1.02) return;
    if (window.scrollY > 2 || e.touches.length !== 1) return;
    pulling = true;
    startY = e.touches[0].clientY;
    startX = e.touches[0].clientX;
    pullDist = 0;
  }, { passive: true });

  document.addEventListener('touchmove', (e) => {
    if (!pulling || refreshing) return;
    const dy = e.touches[0].clientY - startY;
    const dx = Math.abs(e.touches[0].clientX - startX);
    if (dy <= 0 || dx > dy * 0.85 || window.scrollY > 2) {
      if (pullDist > 0) {
        pullDist = 0;
        el.classList.remove('is-pulling');
        el.style.opacity = '';
        el.style.transform = '';
      }
      pulling = false;
      return;
    }
    // Damped resistance matching iOS Safari feel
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
      refreshing = true;
      el.style.opacity = '';
      el.style.transform = '';
      if (spinner) spinner.style.transform = '';
      if (label) label.textContent = '更新中…';
      el.classList.add('is-refreshing');
      setTimeout(() => reloadFresh({ clearAll: false }), 220);
    } else {
      el.style.opacity = '';
      el.style.transform = '';
      if (spinner) spinner.style.transform = '';
    }
    pullDist = 0;
  };

  document.addEventListener('touchend', finishPull, { passive: true });
  document.addEventListener('touchcancel', finishPull, { passive: true });
}

/* ---- Boot ---- */
function boot() {
  cleanCacheBustParam();
  if (isStandalone() && isIOSDevice()) {
    document.documentElement.classList.add('is-ios-pwa');
  }
  initTheme();
  registerServiceWorker();
  initSheetTouchDrag();
  initPullToRefresh();
  renderSplash(false);
  startHeroAuto();

  document.getElementById('brand-home-btn')?.addEventListener('click', () => switchTab('home'));
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  document.getElementById('btn-theme-toggle')?.addEventListener('click', toggleTheme);
  document.getElementById('btn-pwa-open')?.addEventListener('click', openPwaSheet);
  document.getElementById('sheet-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'sheet-backdrop') closeSheet();
  });

  render();
}

boot();

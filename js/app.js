/* ==========================================================================
   YAMAGUCHI 2026–27 — Interactive Mobile-First SPA Controller
   ========================================================================== */

import {
  TRIP_META,
  HERO_SLIDES,
  RURUBU_CHAPTERS,
  SPOTS,
  ITINERARY_DAY1,
  ITINERARY_DAY2_COURSES,
  HOLIDAY_HOURS_MATRIX,
  DISCOVERY_CARDS,
  CHECKLIST_DEFAULT,
  PHOTO_CREDITS
} from './data.js';
import { YAMAGUCHI_SVG_PATHS } from './yamaguchi-svg.js';
import {
  isStandalone,
  detectInstallEnv,
  buildPwaGuideHtml,
  registerServiceWorker,
  clearPwaCache
} from './pwa.js';

const STORAGE_KEYS = {
  theme: 'ymg26_theme',
  checklist: 'ymg26_checklist',
  pwaDismissed: 'ymg26_pwa_dismissed',
  day2Course: 'ymg26_day2_course'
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
  rurubuChapterId: 'all',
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

function googleMapsUrl(spot) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(spot.name + ' ' + spot.address)}`;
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

/* ---- Opening Splash (Luminous Silhouette Trace) ---- */
function renderSplash(forceShow = false) {
  const root = document.getElementById('splash-root');
  if (!root) return;

  const pathsHtml = YAMAGUCHI_SVG_PATHS.map(
    (d) => `<path class="splash-outline" d="${d}" />`
  ).join('');

  root.innerHTML = `
    <div class="opening-splash" id="opening-splash" role="button" tabindex="0" aria-label="山口ポータルを開始">
      <div class="splash-stage">
        <div class="splash-aura" aria-hidden="true"></div>
        <svg class="splash-svg" viewBox="0 0 240 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          ${pathsHtml}
        </svg>
        <div class="splash-copy">
          <div class="splash-kicker">DISCOVER YAMAGUCHI</div>
          <h1 class="splash-title">山口を新発見</h1>
        </div>
      </div>
      <div class="splash-bottom">
        <div class="splash-date-pill">2026.12.31 – 2027.01.01</div>
        <div class="splash-skip">タップでスキップ</div>
      </div>
    </div>
  `;

  const splashEl = document.getElementById('opening-splash');
  const dismiss = () => {
    clearTimeout(splashTimer);
    splashEl?.classList.add('is-hidden');
  };
  splashEl.addEventListener('click', dismiss);
  splashEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') dismiss();
  });

  clearTimeout(splashTimer);
  splashTimer = setTimeout(dismiss, forceShow ? 2300 : 2000);
}

/* ---- Streamlined Spot Detail Sheet ---- */
function openSpotSheet(spotId) {
  const spot = SPOTS.find((s) => s.id === spotId);
  if (!spot) return;
  const distText = state.userLoc
    ? `現在地から約 ${haversineKm(state.userLoc.lat, state.userLoc.lng, spot.lat, spot.lng).toFixed(1)} km`
    : null;

  openSheet(`
    <img class="sheet-photo" src="${esc(spot.photo)}" alt="${esc(spot.name)}">
    <div class="tl-badges" style="margin-bottom:8px;">
      ${spot.must ? '<span class="status-badge status-closed">MUST</span>' : ''}
      <a class="status-badge status-rurubu" href="${esc(spot.rurubuUrl)}" target="_blank" rel="noopener">るるぶ ${esc(spot.rurubuPage)} ↗</a>
      <span class="status-badge status-${spot.status1231}">12/31 ${esc(spot.hours1231)}</span>
      <span class="status-badge status-${spot.status0101}">1/1 ${esc(spot.hours0101)}</span>
    </div>
    <div class="sheet-title-row">
      <a class="sheet-title-link" href="${esc(spot.officialUrl)}" target="_blank" rel="noopener" title="公式情報を開く">${esc(spot.name)} ↗</a>
      <button class="tl-map-icon" id="sheet-go-map" title="地図で見る" aria-label="地図で見る">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/></svg>
      </button>
    </div>
    <p style="font-size:13px;color:var(--t3-text-secondary);margin:8px 0 0;line-height:1.6;">${esc(spot.desc)}</p>
    <div class="sheet-meta-list">
      <div class="sheet-meta-row">
        <span class="sheet-meta-k">住所（Googleマップ）</span>
        <span class="sheet-meta-v"><a class="sheet-link-inline" href="${googleMapsUrl(spot)}" target="_blank" rel="noopener">${esc(spot.address)} ↗</a></span>
      </div>
      ${spot.tel ? `<div class="sheet-meta-row"><span class="sheet-meta-k">電話</span><span class="sheet-meta-v"><a class="sheet-link-inline" href="tel:${esc(spot.tel)}">${esc(spot.tel)}</a></span></div>` : ''}
      ${distText ? `<div class="sheet-meta-row"><span class="sheet-meta-k">直線距離</span><span class="sheet-meta-v">${esc(distText)}</span></div>` : ''}
    </div>
  `);

  document.getElementById('sheet-go-map')?.addEventListener('click', () => {
    closeSheet();
    state.selectedSpotId = spot.id;
    switchTab('map');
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
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
      <h2 style="margin:0;font-size:17px;font-weight:800;">ホーム画面に追加（PWA）</h2>
      <span class="status-badge status-rurubu">${esc(envLabel)}</span>
    </div>
    ${buildPwaGuideHtml(env)}
    <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--t3-border-subtle);display:flex;gap:8px;">
      <button class="t3-btn t3-btn-secondary" id="btn-replay-splash">オープニング再生</button>
      <button class="t3-btn t3-btn-secondary" id="btn-clear-cache">キャッシュ更新</button>
    </div>
  `);

  document.getElementById('btn-replay-splash')?.addEventListener('click', () => {
    closeSheet();
    renderSplash(true);
  });
  document.getElementById('btn-clear-cache')?.addEventListener('click', async () => {
    await clearPwaCache();
    showToast('キャッシュをリセットしました');
    closeSheet();
  });
}

function openSheet(innerHtml) {
  const backdrop = document.getElementById('sheet-backdrop');
  const content = document.getElementById('sheet-content');
  if (!backdrop || !content) return;
  content.innerHTML = innerHtml;
  backdrop.classList.add('is-open');
}

function closeSheet() {
  document.getElementById('sheet-backdrop')?.classList.remove('is-open');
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
    if (state.tab === 'home') updateHeroSlide(state.heroIndex + 1);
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
          <img src="${esc(s.photo)}" alt="${esc(s.name)}" loading="lazy">
          <div class="mosaic-overlay">
            <div class="mosaic-top">
              <span class="mosaic-badge ${s.must ? 'is-must' : ''}">${s.must ? 'MUST' : 'DAY ' + s.day}</span>
              <a class="mosaic-badge is-rurubu-link" href="${esc(s.rurubuUrl)}" target="_blank" rel="noopener" data-stop-prop>るるぶ ${esc(s.rurubuPage)} ↗</a>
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
      <button class="hero-nav-btn prev" id="hero-prev" aria-label="前の写真">‹</button>
      <button class="hero-nav-btn next" id="hero-next" aria-label="次の写真">›</button>
      <div class="hero-body">
        <div class="hero-date">${esc(TRIP_META.dateRangeEn)}</div>
        <h2 class="hero-title">角島・元乃隅・長門湯本</h2>
        <div class="hero-meta">♨️ 山村別館 泊</div>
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
      <a class="quick-btn" href="${esc(TRIP_META.ryokan.url)}" target="_blank" rel="noopener">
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
          <button class="icon-btn" id="dismiss-pwa-nudge" aria-label="閉じる">✕</button>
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
        <a class="status-badge status-rurubu" href="${esc(SPOTS.find((s) => s.id === 'yamamura-bekkan').rurubuUrl)}" target="_blank" rel="noopener">るるぶ P.106 ↗</a>
      </div>
      <div class="stay-card">
        <div class="stay-media" data-spot-id="yamamura-bekkan">
          <img src="./assets/photos/nagato-onsen-town.jpg" alt="長門湯本温泉">
          <span class="stay-media-badge">創業1925年・長門湯本温泉</span>
        </div>
        <div class="stay-body">
          <h4 class="stay-name">${esc(TRIP_META.ryokan.name)}</h4>
          <p style="margin:4px 0 0;font-size:12px;color:var(--t3-text-secondary);">${esc(TRIP_META.ryokan.features)}</p>
          <div class="stay-facts">
            <div class="fact-cell"><div class="fact-label">IN / OUT</div><div class="fact-val">${TRIP_META.ryokan.checkin} / ${TRIP_META.ryokan.checkout}</div></div>
            <div class="fact-cell"><div class="fact-label">泉質</div><div class="fact-val">pH9.7 美肌の湯</div></div>
          </div>
          <div class="btn-row">
            <a class="t3-btn t3-btn-primary" href="${esc(TRIP_META.ryokan.url)}" target="_blank" rel="noopener">公式サイト ↗</a>
            <a class="t3-btn t3-btn-secondary" href="tel:${esc(TRIP_META.ryokan.tel)}">電話する</a>
          </div>
        </div>
      </div>
    </section>

    ${renderFooterCredits()}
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
              ${spot ? `<img class="tl-hero-img" src="${esc(spot.photo)}" alt="${esc(spot.shortName)}" loading="lazy">` : ''}
              <div class="tl-card-body">
                <div class="tl-badges">
                  <span class="status-badge status-${st.badge.type}">${esc(st.badge.text)}</span>
                  ${spot ? `<a class="status-badge status-rurubu" href="${esc(spot.rurubuUrl)}" target="_blank" rel="noopener" data-stop-prop>るるぶ ${esc(spot.rurubuPage)} ↗</a>` : ''}
                </div>
                <div class="tl-title-row">
                  <h4 class="tl-title">${esc(st.title)}</h4>
                  ${
                    spot
                      ? `<button class="tl-map-icon" data-map-spot="${spot.id}" data-stop-prop aria-label="地図で見る">
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/></svg>
                        </button>`
                      : ''
                  }
                </div>
                <p class="tl-desc">${esc(st.desc)}</p>
              </div>
            </div>
            ${st.nextTransit ? `<div class="tl-transit">${esc(st.nextTransit)}</div>` : '<div style="height:10px;"></div>'}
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

  return `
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
  `;
}

/* ---- View 3: Full-Bleed Interactive Map ---- */
function getFilteredSpots() {
  if (state.mapFilter === 'all') return SPOTS;
  if (state.mapFilter === 'must') return SPOTS.filter((s) => s.must);
  return SPOTS.filter((s) => s.category === state.mapFilter);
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
  const chipsHtml = spots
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
              <button class="map-spot-detail-pill" data-spot-id="${s.id}" data-stop-prop>詳細</button>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="map-view-wrap">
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
            ${state.userLoc ? '現在地ON' : '現在地'}
          </button>
          <button class="map-float-btn ${state.mapLayer === 'photo' ? 'is-active' : ''}" id="btn-toggle-layer">
            ${state.mapLayer === 'photo' ? '🛰 航空写真' : '🗺 地図切替'}
          </button>
          <button class="map-float-btn" id="btn-fit-all">全体表示</button>
        </div>
        <div class="map-carousel-overlay" id="map-carousel">${chipsHtml}</div>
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
}

function initLeafletMap() {
  const mapEl = document.getElementById('trip-map');
  if (!mapEl || typeof window.L === 'undefined') return;
  if (leafletMap) {
    leafletMap.remove();
    leafletMap = null;
  }

  leafletMap = window.L.map(mapEl, { zoomControl: true }).setView([34.3, 131.25], 9);
  applyTileLayer();

  markerLayer = window.L.layerGroup().addTo(leafletMap);
  routeLayer = window.L.layerGroup().addTo(leafletMap);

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
    opacity: 0.78,
    dashArray: '6 6'
  }).addTo(routeLayer);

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
      state.selectedSpotId = s.id;
      openSpotSheet(s.id);
    });
    bounds.push([s.lat, s.lng]);
  });

  if (state.userLoc) {
    renderUserMarker();
    bounds.push([state.userLoc.lat, state.userLoc.lng]);
  }

  const sel = state.selectedSpotId ? spots.find((s) => s.id === state.selectedSpotId) : null;
  if (sel) {
    leafletMap.setView([sel.lat, sel.lng], 13);
  } else if (bounds.length > 1) {
    leafletMap.fitBounds(bounds, { paddingTopLeft: [36, 48], paddingBottomRight: [36, 118] });
  } else if (bounds.length === 1) {
    leafletMap.setView(bounds[0], 13);
  }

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
      showToast('現在地をマップに反映しました');
      render();
      if (leafletMap) leafletMap.setView([state.userLoc.lat, state.userLoc.lng], 11);
    },
    () => showToast('位置情報の許可を確認してください'),
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

/* ---- View 4: Rurubu Embedded Viewer & Visual Guide ---- */
function renderGuide() {
  const ch = RURUBU_CHAPTERS.find((c) => c.id === state.rurubuChapterId) || RURUBU_CHAPTERS[0];

  return `
    <section class="section">
      <div class="section-head">
        <h3 class="section-title">るるぶ山口 2027 ビューア</h3>
        <a class="section-link" href="${esc(TRIP_META.rurubuDriveUrl)}" target="_blank" rel="noopener">Driveフォルダ ↗</a>
      </div>
      <div class="course-pills" style="padding:0 0 8px;">
        ${RURUBU_CHAPTERS.map(
          (c) => `<button class="chip-btn ${c.id === ch.id ? 'is-active' : ''}" data-rurubu-ch="${c.id}">${esc(c.label)} <span style="opacity:0.75;font-size:10.5px;">${esc(c.page)}</span></button>`
        ).join('')}
      </div>
      <div class="rurubu-viewer-card">
        <div class="rurubu-viewer-head">
          <div style="font-size:12.5px;font-weight:800;">${esc(ch.label)}（${esc(ch.page)}）</div>
          <a style="font-size:11.5px;font-weight:700;color:#93e2f5;" href="${esc(ch.viewUrl)}" target="_blank" rel="noopener">全画面で開く ↗</a>
        </div>
        <div class="rurubu-iframe-wrap">
          <iframe class="rurubu-iframe" src="${esc(ch.previewUrl)}" title="るるぶ山口2027 ${esc(ch.label)}" loading="lazy" allow="autoplay"></iframe>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <h3 class="section-title">年末年始（12/31・1/1）営業早見表</h3>
        <span class="section-count">行タップで詳細</span>
      </div>
      <table class="hours-table">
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
      </table>
    </section>

    <section class="section">
      <div class="section-head">
        <h3 class="section-title">数字で知る山口</h3>
        <span class="section-count">TAP TO OPEN</span>
      </div>
      <div class="discovery-grid">
        ${DISCOVERY_CARDS.map((d) => {
          const isOpen = state.openDiscoveryId === d.id;
          return `
            <button class="disc-card ${isOpen ? 'is-open' : ''}" data-disc-id="${d.id}">
              <div class="disc-media">
                <img src="${esc(d.photo)}" alt="${esc(d.label)}" loading="lazy">
                <div class="disc-media-scrim">
                  <div class="disc-stat">${esc(d.stat)}</div>
                  <div class="disc-label">${esc(d.label)}</div>
                </div>
              </div>
              ${isOpen ? `<div class="disc-body">${esc(d.detail)}</div>` : ''}
            </button>
          `;
        }).join('')}
      </div>
    </section>

    ${renderFooterCredits()}
  `;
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
            (c) => `<li>${esc(c.label)}: <a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.author)}</a> (${esc(c.license)})</li>`
          ).join('')}
          <li>地図・航空写真: 国土地理院（地理院タイル） / Leaflet</li>
          <li>旅行ガイド参照: るるぶ山口 下関 門司港 萩 岩国 ’27（JTBパブリッシング）</li>
        </ul>
      </details>
    </footer>
  `;
}

/* ---- Master Render & Events ---- */
function switchTab(tab) {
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

  // Plan tab
  document.querySelectorAll('[data-plan-day]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.planDay = Number(btn.dataset.planDay);
      render();
    });
  });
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

  // Map tab
  document.querySelectorAll('[data-map-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mapFilter = btn.dataset.mapFilter;
      state.selectedSpotId = null; // Auto fitBounds for the chosen filter!
      render();
    });
  });

  document.querySelectorAll('[data-focus-spot]').forEach((card) => {
    card.addEventListener('click', () => {
      const id = card.dataset.focusSpot;
      state.selectedSpotId = id;
      const spot = SPOTS.find((s) => s.id === id);
      if (spot && leafletMap) {
        leafletMap.flyTo([spot.lat, spot.lng], 13, { duration: 0.55 });
      }
      document.querySelectorAll('.map-spot-chip').forEach((c) => {
        c.classList.toggle('is-selected', c.dataset.focusSpot === id);
      });
    });
  });

  document.getElementById('btn-locate-me')?.addEventListener('click', requestCurrentLocation);
  document.getElementById('btn-toggle-layer')?.addEventListener('click', () => {
    state.mapLayer = state.mapLayer === 'pale' ? 'photo' : 'pale';
    render();
  });
  document.getElementById('btn-fit-all')?.addEventListener('click', () => {
    state.selectedSpotId = null;
    render();
  });

  // Guide tab
  document.querySelectorAll('[data-rurubu-ch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.rurubuChapterId = btn.dataset.rurubuCh;
      render();
    });
  });
  document.querySelectorAll('[data-disc-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.discId;
      state.openDiscoveryId = state.openDiscoveryId === id ? null : id;
      render();
    });
  });
}

/* ---- Boot ---- */
function boot() {
  initTheme();
  registerServiceWorker();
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

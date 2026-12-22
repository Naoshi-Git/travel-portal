/* ==========================================================================
   Yamaguchi Trip 2026–27 — Interactive Mobile-First SPA Controller
   ========================================================================== */

import {
  TRIP_META,
  SPOTS,
  ITINERARY_DAY1,
  ITINERARY_DAY2_COURSES,
  RURUBU_TRIVIA,
  HOLIDAY_HOURS_MATRIX,
  QUIZ_ITEMS,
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
  planDay: 1,
  day2Course: loadJson(STORAGE_KEYS.day2Course, 'akiyoshido'),
  mapFilter: 'all',
  selectedSpotId: 'tsunoshima-bridge',
  userLoc: null,
  triviaFilter: 'すべて',
  quizIndex: 0,
  quizPicked: null,
  quizScore: 0,
  checklist: loadJson(STORAGE_KEYS.checklist, {}),
  pwaDismissed: loadJson(STORAGE_KEYS.pwaDismissed, false)
};

let leafletMap = null;
let markerLayer = null;
let routeLayer = null;
let userMarker = null;
let splashTimer = null;

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw !== null ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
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
  el._t = setTimeout(() => el.classList.remove('is-show'), 2200);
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
  const target = new Date(TRIP_META.departureIso).getTime();
  const diffMs = target - Date.now();
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (days > 0) return `出発まであと ${days} 日`;
  if (days === 0) return 'いよいよ本日出発！';
  if (days === -1) return '山口旅 2日目（元旦）';
  return '2026.12.31 – 2027.01.01';
}

/* ---- Theme Management (T3 Standard) ---- */
function initTheme() {
  const saved = loadJson(STORAGE_KEYS.theme, 'light');
  document.documentElement.setAttribute('data-theme', saved);
}

function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') || 'light';
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  saveJson(STORAGE_KEYS.theme, next);
  showToast(next === 'dark' ? 'ダークテーマに切替' : 'ライトテーマに切替');
}

/* ---- Opening Splash (Full-Bleed Yamaguchi Vector Discovery) ---- */
function renderSplash(forceShow = false) {
  const root = document.getElementById('splash-root');
  if (!root) return;

  const pathsHtml = YAMAGUCHI_SVG_PATHS.map(
    (d) => `<path class="splash-outline" d="${d}" />`
  ).join('');

  root.innerHTML = `
    <div class="opening-splash" id="opening-splash" role="button" tabindex="0" aria-label="山口旅行ポータルを開始">
      <div class="splash-stage">
        <div class="splash-map-wrap">
          <svg class="splash-svg" viewBox="0 0 240 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            ${pathsHtml}
            <path class="splash-route" d="M34.7,76.6 Q44,65 54.9,67.3 T67.5,79.6 T82.5,94.0" />
            <circle class="splash-pin p1" cx="34.7" cy="76.6" r="4.2" fill="#38BDF8" stroke="#0F2A4A" stroke-width="1.5" />
            <circle class="splash-pin p2" cx="54.9" cy="67.3" r="4.2" fill="#E04F33" stroke="#0F2A4A" stroke-width="1.5" />
            <circle class="splash-pin p3" cx="67.5" cy="79.6" r="4.6" fill="#FBBF24" stroke="#0F2A4A" stroke-width="1.5" />
            <circle class="splash-pin p4" cx="82.5" cy="94.0" r="3.8" fill="#FFFFFF" stroke="#0F2A4A" stroke-width="1.5" />
          </svg>
        </div>
        <div class="splash-copy">
          <div class="splash-kicker">DISCOVER YAMAGUCHI</div>
          <h1 class="splash-title">山口を、新発見。</h1>
          <p class="splash-sub">2026.12.31 – 2027.01.01｜角島・元乃隅・長門湯本</p>
        </div>
      </div>
      <div class="splash-skip">タップでスキップ</div>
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
  splashTimer = setTimeout(dismiss, forceShow ? 2200 : 1900);
}

/* ---- Spot Detail Bottom Sheet ---- */
function openSpotSheet(spotId) {
  const spot = SPOTS.find((s) => s.id === spotId);
  if (!spot) return;
  const distText = state.userLoc
    ? `現在地から約 ${haversineKm(state.userLoc.lat, state.userLoc.lng, spot.lat, spot.lng).toFixed(1)} km`
    : null;

  openSheet(`
    <img class="sheet-photo" src="${esc(spot.photo)}" alt="${esc(spot.name)}">
    <div class="tl-badges" style="margin-bottom:6px;">
      ${spot.must ? '<span class="status-badge status-closed">マストスポット</span>' : ''}
      <span class="status-badge status-rurubu">るるぶ ${esc(spot.rurubuPage)}</span>
      <span class="status-badge status-${spot.status1231}">12/31 ${esc(spot.hours1231)}</span>
      <span class="status-badge status-${spot.status0101}">1/1 ${esc(spot.hours0101)}</span>
    </div>
    <h2 class="sheet-title">${esc(spot.name)}</h2>
    <p style="font-size:13px;color:var(--t3-text-secondary);margin:8px 0 0;line-height:1.6;">${esc(spot.desc)}</p>
    <div class="sheet-meta-list">
      <div class="sheet-meta-row"><span class="sheet-meta-k">住所</span><span class="sheet-meta-v">${esc(spot.address)}</span></div>
      ${spot.tel ? `<div class="sheet-meta-row"><span class="sheet-meta-k">電話</span><span class="sheet-meta-v"><a href="tel:${esc(spot.tel)}" style="color:var(--t3-accent-text);">${esc(spot.tel)}</a></span></div>` : ''}
      ${distText ? `<div class="sheet-meta-row"><span class="sheet-meta-k">直線距離</span><span class="sheet-meta-v">${esc(distText)}</span></div>` : ''}
    </div>
    <div class="btn-row">
      <button class="t3-btn t3-btn-secondary" id="sheet-go-map">地図で見る</button>
      <a class="t3-btn t3-btn-primary" href="${googleMapsUrl(spot)}" target="_blank" rel="noopener">Googleマップ</a>
    </div>
    ${spot.officialUrl ? `<div style="margin-top:8px;"><a class="t3-btn t3-btn-secondary" style="width:100%;" href="${esc(spot.officialUrl)}" target="_blank" rel="noopener">公式情報を開く ↗</a></div>` : ''}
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
      <h2 class="sheet-title">ホーム画面に追加（PWA）</h2>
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
        <button class="mosaic-card ${wide ? 'is-wide' : ''}" data-spot-id="${s.id}">
          <img src="${esc(s.photo)}" alt="${esc(s.name)}" loading="lazy">
          <div class="mosaic-overlay">
            <div class="mosaic-top">
              <span class="mosaic-badge ${s.must ? 'is-must' : ''}">${s.must ? 'MUST' : 'DAY ' + s.day}</span>
              <span class="mosaic-badge">るるぶ ${esc(s.rurubuPage)}</span>
            </div>
            <div>
              <div class="mosaic-name">${esc(s.shortName)}</div>
              <div class="mosaic-sub">${esc(s.hours1231)}</div>
            </div>
          </div>
        </button>
      `;
    })
    .join('');

  const showPwaNudge = !isStandalone() && !state.pwaDismissed;

  return `
    <section class="hero-card" data-spot-id="tsunoshima-bridge" style="cursor:pointer;">
      <img class="hero-img" src="./assets/photos/tsunoshima-bridge.jpg" alt="角島大橋">
      <div class="hero-scrim"></div>
      <div class="hero-top-row">
        <div class="hero-countdown"><span class="dot"></span>${esc(getCountdownLabel())}</div>
        <span class="mosaic-badge">岡山・東新田発</span>
      </div>
      <div class="hero-body">
        <div class="hero-date">${esc(TRIP_META.subtitle)}</div>
        <h2 class="hero-title">角島・元乃隅・長門湯本<br>大晦日＆元旦 家族温泉旅</h2>
        <div class="hero-meta">
          <span>🚗 岡山市南区東新田 発</span>
          <span>♨️ 山村別館 泊</span>
        </div>
      </div>
    </section>

    <div class="quick-strip">
      <button class="quick-btn" data-go-tab="plan">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
        行程表
      </button>
      <button class="quick-btn" data-go-tab="map">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/></svg>
        現在地マップ
      </button>
      <a class="quick-btn" href="${esc(TRIP_META.rurubuDriveUrl)}" target="_blank" rel="noopener">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
        るるぶ2027
      </a>
      <a class="quick-btn" href="${esc(TRIP_META.ryokan.url)}" target="_blank" rel="noopener">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10l9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/></svg>
        山村別館
      </a>
    </div>

    ${showPwaNudge ? `
      <div class="pwa-nudge" id="pwa-nudge">
        <div class="pwa-nudge-left">
          <img class="pwa-nudge-icon" src="./assets/icons/icon-192.png" alt="アプリアイコン">
          <div>
            <div class="pwa-nudge-title">ホーム画面にアプリ追加</div>
            <div class="pwa-nudge-sub">道中でもオフラインですぐ開けます</div>
          </div>
        </div>
        <div class="pwa-nudge-actions">
          <button class="pwa-nudge-cta" id="open-pwa-from-nudge">手順を見る</button>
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
        <h3 class="section-title">山口の絶景＆グルメ <span class="section-count">TAP FOR DETAILS</span></h3>
        <button class="section-link" data-go-tab="map">地図で全部見る →</button>
      </div>
      <div class="photo-mosaic">${mosaicHtml}</div>
    </section>

    <section class="section">
      <div class="section-head">
        <h3 class="section-title">12/31 宿泊のお宿</h3>
        <span class="status-badge status-rurubu">るるぶ P.106</span>
      </div>
      <div class="stay-card">
        <div class="stay-media" data-spot-id="yamamura-bekkan" style="cursor:pointer;">
          <img src="./assets/photos/nagato-onsen-town.jpg" alt="長門湯本温泉">
          <span class="stay-media-badge">創業1925年・長門湯本温泉</span>
        </div>
        <div class="stay-body">
          <h4 class="stay-name">${esc(TRIP_META.ryokan.name)}</h4>
          <p style="margin:4px 0 0;font-size:12px;color:var(--t3-text-secondary);">${esc(TRIP_META.ryokan.features)}</p>
          <div class="stay-facts">
            <div class="fact-cell"><div class="fact-label">チェックイン / アウト</div><div class="fact-val">${TRIP_META.ryokan.checkin} / ${TRIP_META.ryokan.checkout}</div></div>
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
      <div class="course-pills" role="tablist" aria-label="2日目の帰り道プラン">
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
          <div class="tl-card">
            <div class="tl-card-head">
              ${spot ? `<img class="tl-thumb" src="${esc(spot.photo)}" alt="${esc(spot.shortName)}" loading="lazy">` : ''}
              <div class="tl-info">
                <div class="tl-badges">
                  <span class="status-badge status-${st.badge.type}">${esc(st.badge.text)}</span>
                  ${spot ? `<span class="status-badge status-rurubu">るるぶ ${esc(spot.rurubuPage)}</span>` : ''}
                </div>
                <h4 class="tl-title">${esc(st.title)}</h4>
                <p class="tl-desc">${esc(st.desc)}</p>
              </div>
            </div>
            <div class="tl-card-foot">
              <span>${esc(st.driveNote)}</span>
              ${
                spot
                  ? `<div class="tl-foot-actions">
                      <button class="tl-action-link" data-spot-id="${spot.id}">詳細</button>
                      <button class="tl-action-link" data-map-spot="${spot.id}">地図</button>
                    </div>`
                  : ''
              }
            </div>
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
        <button class="seg-btn ${isDay1 ? 'is-active' : ''}" data-plan-day="1">12/31 (木) 大晦日</button>
        <button class="seg-btn ${!isDay1 ? 'is-active' : ''}" data-plan-day="2">1/1 (金) 元旦</button>
      </div>
      ${coursePills}
      <div class="route-summary-bar">
        <span>${isDay1 ? '岡山・東新田 → 長門湯本' : '長門湯本 → 岡山・東新田'}</span>
        <strong>${esc(data.summary)}</strong>
      </div>
      <div class="timeline">${stopsHtml}</div>
    </section>

    <section class="section">
      <div class="section-head">
        <h3 class="section-title">出発前チェックリスト</h3>
        <span class="section-count">${doneCount} / ${CHECKLIST_DEFAULT.length}</span>
      </div>
      <div class="checklist-box">${checklistHtml}</div>
    </section>

    ${renderFooterCredits()}
  `;
}

/* ---- View 3: Interactive Map ---- */
function getFilteredSpots() {
  if (state.mapFilter === 'all') return SPOTS;
  if (state.mapFilter === 'must') return SPOTS.filter((s) => s.must);
  return SPOTS.filter((s) => s.category === state.mapFilter);
}

function renderMapShell() {
  const filters = [
    { id: 'all', label: 'すべて' },
    { id: 'must', label: 'マスト' },
    { id: 'scenic', label: '絶景' },
    { id: 'stay', label: '宿・温泉' },
    { id: 'food', label: '瓦そば・食' },
    { id: 'day2', label: '1/1候補' }
  ];

  const spots = getFilteredSpots();
  const chipsHtml = spots
    .map((s) => {
      const dist = state.userLoc
        ? `現在地から ${haversineKm(state.userLoc.lat, state.userLoc.lng, s.lat, s.lng).toFixed(1)} km`
        : `るるぶ ${s.rurubuPage}｜12/31 ${s.hours1231}`;
      return `
        <button class="map-spot-chip ${s.id === state.selectedSpotId ? 'is-selected' : ''}" data-focus-spot="${s.id}">
          <img src="${esc(s.photo)}" alt="${esc(s.shortName)}">
          <div class="map-spot-chip-body">
            <div class="map-spot-chip-name">${esc(s.shortName)}</div>
            <div class="map-spot-chip-meta">${esc(s.tagline)}</div>
            <div class="map-spot-chip-dist">${esc(dist)}</div>
          </div>
        </button>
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
        <button class="map-locate-btn ${state.userLoc ? 'is-active' : ''}" id="btn-locate-me">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg>
          ${state.userLoc ? '現在地を表示中' : '現在地を表示'}
        </button>
      </div>
      <div class="map-carousel" id="map-carousel">${chipsHtml}</div>
    </div>
  `;
}

function initLeafletMap() {
  const mapEl = document.getElementById('trip-map');
  if (!mapEl || typeof window.L === 'undefined') return;
  if (leafletMap) {
    leafletMap.remove();
    leafletMap = null;
  }

  leafletMap = window.L.map(mapEl, { zoomControl: true }).setView([34.33, 131.12], 10);

  // Japan GSI Pale tiles (crisp Japanese labels, reliable & keyless)
  window.L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png', {
    attribution: '地理院タイル (国土地理院)',
    maxZoom: 18
  }).addTo(leafletMap);

  markerLayer = window.L.layerGroup().addTo(leafletMap);
  routeLayer = window.L.layerGroup().addTo(leafletMap);

  // Draw Day 1 core route line: Takase -> Tsunoshima -> Motonosumi -> Yamamura Bekkan -> Akiyoshido
  const routeCoords = [
    [34.1465, 130.922306],
    [34.347773, 130.895461],
    [34.419752, 131.062739],
    [34.330829, 131.17349],
    [34.227, 131.304532]
  ];
  window.L.polyline(routeCoords, {
    color: '#0F2A4A',
    weight: 3,
    opacity: 0.72,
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
    m.bindPopup(`
      <div style="font-family:var(--t3-font-sans);min-width:170px;">
        <strong style="font-size:13px;">${esc(s.shortName)}</strong><br>
        <span style="font-size:11px;color:#52525b;">12/31: ${esc(s.hours1231)}</span><br>
        <button data-popup-detail="${s.id}" style="margin-top:6px;padding:4px 8px;border-radius:4px;background:#0f2a4a;color:#fff;font-size:11px;font-weight:700;border:none;cursor:pointer;">詳細・ナビを見る</button>
      </div>
    `);
    m.on('popupopen', () => {
      document.querySelector(`[data-popup-detail="${s.id}"]`)?.addEventListener('click', () => openSpotSheet(s.id));
    });
    bounds.push([s.lat, s.lng]);
  });

  if (state.userLoc) {
    renderUserMarker();
    bounds.push([state.userLoc.lat, state.userLoc.lng]);
  }

  const sel = spots.find((s) => s.id === state.selectedSpotId);
  if (sel) {
    leafletMap.setView([sel.lat, sel.lng], 11);
  } else if (bounds.length > 1) {
    leafletMap.fitBounds(bounds, { padding: [36, 36] });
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
  })
    .addTo(leafletMap)
    .bindPopup('<strong>現在地</strong>');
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
      if (leafletMap) {
        leafletMap.setView([state.userLoc.lat, state.userLoc.lng], 11);
      }
    },
    () => {
      showToast('位置情報の許可を確認してください');
    },
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

/* ---- View 4: Rurubu Guide & Trivia ---- */
function renderGuide() {
  const areas = ['すべて', '長門湯本', '瓦そば', '元乃隅', '角島', '安心メモ'];
  const filteredTrivia =
    state.triviaFilter === 'すべて'
      ? RURUBU_TRIVIA
      : RURUBU_TRIVIA.filter((t) => t.area === state.triviaFilter);

  const q = QUIZ_ITEMS[state.quizIndex];

  return `
    <section class="section">
      <div class="rurubu-banner">
        <div>
          <div class="rurubu-banner-title">るるぶ山口 2027（Googleドライブ）</div>
          <div class="rurubu-banner-sub">広告除去PDF・ページ画像フォルダへ直接アクセス</div>
        </div>
        <a class="rurubu-open-btn" href="${esc(TRIP_META.rurubuDriveUrl)}" target="_blank" rel="noopener">開く ↗</a>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <h3 class="section-title">年末年始（12/31・1/1）営業早見表</h3>
        <span class="section-count">2026–27 確認済</span>
      </div>
      <table class="hours-table">
        <thead>
          <tr><th>スポット・店舗</th><th>12/31 (木)</th><th>1/1 (金)</th></tr>
        </thead>
        <tbody>
          ${HOLIDAY_HOURS_MATRIX.map(
            (r) => `
              <tr>
                <td style="font-weight:600;">${esc(r.name)}</td>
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
        <h3 class="section-title">るるぶ厳選・旅の豆知識</h3>
      </div>
      <div class="course-pills" style="padding-top:0;">
        ${areas
          .map(
            (a) => `<button class="chip-btn ${state.triviaFilter === a ? 'is-active' : ''}" data-trivia-filter="${esc(a)}">${esc(a)}</button>`
          )
          .join('')}
      </div>
      <div class="trivia-list">
        ${filteredTrivia
          .map(
            (t) => `
              <article class="trivia-card">
                <div class="trivia-head">
                  <span class="status-badge status-rurubu">${esc(t.area)}</span>
                  <span style="font-family:var(--t3-font-mono);font-size:10.5px;color:var(--t3-text-muted);">${esc(t.page)}</span>
                </div>
                <h4 class="trivia-title">${esc(t.title)}</h4>
                <p class="trivia-body">${esc(t.body)}</p>
              </article>
            `
          )
          .join('')}
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <h3 class="section-title">車内盛り上がり・山口クイズ</h3>
        <span class="section-count">Q${state.quizIndex + 1} / ${QUIZ_ITEMS.length}</span>
      </div>
      <div class="quiz-card">
        <div class="quiz-q">${esc(q.q)}</div>
        <div class="quiz-opts">
          ${q.options
            .map((opt, idx) => {
              let cls = '';
              if (state.quizPicked !== null) {
                if (idx === q.answer) cls = 'is-correct';
                else if (idx === state.quizPicked) cls = 'is-wrong';
              }
              return `<button class="quiz-opt ${cls}" data-quiz-opt="${idx}" ${state.quizPicked !== null ? 'disabled' : ''}>${esc(opt)}</button>`;
            })
            .join('')}
        </div>
        ${
          state.quizPicked !== null
            ? `
              <div class="quiz-exp">${esc(q.exp)}</div>
              <div style="margin-top:10px;display:flex;justify-content:flex-end;">
                <button class="t3-btn t3-btn-primary" style="flex:0;" id="btn-next-quiz">
                  ${state.quizIndex < QUIZ_ITEMS.length - 1 ? '次の問題へ →' : '最初からもう一度'}
                </button>
              </div>
            `
            : ''
        }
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
          <span>写真クレジット・出典情報（Wikimedia Commons / 地理院タイル）</span>
          <span>▾</span>
        </summary>
        <ul class="credits-list">
          ${PHOTO_CREDITS.map(
            (c) => `<li>${esc(c.label)}: <a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.author)}</a> (${esc(c.license)})</li>`
          ).join('')}
          <li>地図タイル: 国土地理院（地理院タイル 淡色地図） / Leaflet</li>
          <li>旅行ガイド参照: るるぶ山口 下関 門司港 萩 岩国 ’27（JTBパブリッシング）</li>
        </ul>
      </details>
      <div style="margin-top:8px;opacity:0.75;">
        ※年末年始の営業時間は2026年12月時点の公式発表に基づきます。天候や混雑により変更される場合があります。
      </div>
    </footer>
  `;
}

/* ---- Master Render & Event Binding ---- */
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

  // Update bottom nav active state
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.tab === state.tab);
  });

  bindViewEvents();

  if (state.tab === 'map') {
    initLeafletMap();
  }
}

function bindViewEvents() {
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

  document.getElementById('open-pwa-from-nudge')?.addEventListener('click', openPwaSheet);
  document.getElementById('dismiss-pwa-nudge')?.addEventListener('click', () => {
    state.pwaDismissed = true;
    saveJson(STORAGE_KEYS.pwaDismissed, true);
    document.getElementById('pwa-nudge')?.remove();
  });

  // Plan tab controls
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

  // Map tab controls
  document.querySelectorAll('[data-map-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mapFilter = btn.dataset.mapFilter;
      render();
    });
  });

  document.querySelectorAll('[data-focus-spot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.focusSpot;
      state.selectedSpotId = id;
      const spot = SPOTS.find((s) => s.id === id);
      if (spot && leafletMap) {
        leafletMap.flyTo([spot.lat, spot.lng], 13, { duration: 0.6 });
      }
      document.querySelectorAll('.map-spot-chip').forEach((c) => {
        c.classList.toggle('is-selected', c.dataset.focusSpot === id);
      });
    });
  });

  document.getElementById('btn-locate-me')?.addEventListener('click', requestCurrentLocation);

  // Guide tab controls
  document.querySelectorAll('[data-trivia-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.triviaFilter = btn.dataset.triviaFilter;
      render();
    });
  });

  document.querySelectorAll('[data-quiz-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const picked = Number(btn.dataset.quizOpt);
      state.quizPicked = picked;
      if (picked === QUIZ_ITEMS[state.quizIndex].answer) state.quizScore += 1;
      render();
    });
  });

  document.getElementById('btn-next-quiz')?.addEventListener('click', () => {
    state.quizPicked = null;
    if (state.quizIndex < QUIZ_ITEMS.length - 1) {
      state.quizIndex += 1;
    } else {
      state.quizIndex = 0;
      state.quizScore = 0;
    }
    render();
  });
}

/* ---- Boot ---- */
function boot() {
  initTheme();
  registerServiceWorker();
  renderSplash(false);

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

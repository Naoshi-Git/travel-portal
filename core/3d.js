/* ==========================================================================
   Travel Portal Core — 3D フライト画面の組み立て
   予定表の順路を flight.js で再生し、描画は Google 3D Maps（主）か
   MapLibre GL（予備）が受け持つ
   ========================================================================== */

import { prefersReducedMotion } from './utils.js';
import { bearing, clamp, distanceM, greatCircle } from './geo.js';
import { buildTour, legKey } from './itinerary.js';
import { canUseGoogleMaps } from './google-maps.js';
import { createFlight } from './flight.js';

const $ = (id) => document.getElementById(id);
const READY_TIMEOUT_MS = 8000;
const CREATE_TIMEOUT_MS = 20000;
const PIN_VAR = { stay: '--tp-pin-stay', food: '--tp-pin-food', work: '--tp-pin-work', transit: '--tp-pin-transit' };

const withTimeout = (promise, ms) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

function stored(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

function showError(message) {
  $('fly-card').hidden = true;
  $('fly-veil').classList.remove('is-hidden');
  $('fly-veil-bar').hidden = true;
  $('fly-veil-text').textContent = message;
  $('fly-veil-text').hidden = false;
  $('fly-veil-link').hidden = false;
}

function applyTheme(tripId) {
  const saved = stored('tp_theme');
  const dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  return new Promise((resolve) => {
    const link = $('trip-theme-css');
    link.onload = link.onerror = resolve;
    link.href = `./trips/${encodeURIComponent(tripId)}/theme.css`;
  });
}

/** 縦長の画面では横幅が狭いぶん、少し引いて同じ範囲を収める */
const portraitScale = () => clamp((window.innerHeight / window.innerWidth) * 0.72, 1, 1.5);

function buildViews(trip, tour, elevations) {
  const custom = trip.terrain3d.views || {};
  const k = portraitScale();
  return tour.map(({ spot }, i) => {
    const v = custom[spot.id] || {};
    const prev = tour[i - 1]?.spot;
    return {
      lng: v.lng ?? spot.lng,
      lat: v.lat ?? spot.lat,
      alt: (elevations[spot.id] ?? 0) + (v.lift ?? 10),
      range: (v.range ?? 750) * k,
      tilt: v.tilt ?? 64,
      heading: v.heading ?? (prev ? bearing([prev.lng, prev.lat], [spot.lng, spot.lat]) : 0)
    };
  });
}

function buildOverview(tour) {
  const lngs = tour.map((t) => t.spot.lng);
  const lats = tour.map((t) => t.spot.lat);
  const [w, e, s, n] = [Math.min(...lngs), Math.max(...lngs), Math.min(...lats), Math.max(...lats)];
  const mid = (s + n) / 2;
  const width = distanceM([w, mid], [e, mid]);
  const height = distanceM([w, s], [w, n]);
  const aspect = window.innerWidth / window.innerHeight;
  const range = Math.max(3000, Math.max((width / aspect) * 2.25, height * 1.8));
  return { lng: (w + e) / 2, lat: mid, alt: 0, range, tilt: range > 900000 ? 12 : 38, heading: 0 };
}

async function boot() {
  const manifest = await fetchJson('./trips/manifest.json');
  const requested = new URLSearchParams(location.search).get('trip');
  const tripId = manifest.trips.some((t) => t.id === requested) ? requested : manifest.defaultTripId;
  const home = `./?trip=${encodeURIComponent(tripId)}`;
  $('fly-back').href = home;
  $('fly-veil-link').href = home;

  const [trip, route] = await Promise.all([
    fetchJson(`./trips/${encodeURIComponent(tripId)}/data.json`),
    fetchJson(`./trips/${encodeURIComponent(tripId)}/route.json`).catch(() => ({ legs: {}, elevations: {} })),
    applyTheme(tripId)
  ]);
  const title = `${trip.meta.shortLabel || trip.meta.brand}の旅`;
  document.title = `${title}｜3Dフライト`;
  $('fly-veil-title').textContent = title;
  if (!trip.terrain3d) { showError('この旅行には3Dフライトがまだありません。'); return; }

  const tour = buildTour(trip, stored(`tp_${tripId}_dayCourse`) || {});
  const views = buildViews(trip, tour, route.elevations || {});
  const overview = buildOverview(tour);
  const legs = tour.map(({ spot }, i) => {
    if (!i) return null;
    const prev = tour[i - 1].spot;
    return route.legs?.[legKey(prev.id, spot.id)]?.path || greatCircle([prev.lng, prev.lat, views[i - 1].alt], [spot.lng, spot.lat, views[i].alt]);
  });

  const css = getComputedStyle(document.documentElement);
  const cssVar = (name) => css.getPropertyValue(name).trim();
  const pins = tour.map(({ spot }, i) => ({
    lng: spot.lng,
    lat: spot.lat,
    label: spot.shortName,
    number: i + 1,
    color: cssVar(spot.must ? '--tp-pin-must' : PIN_VAR[spot.category] || '--tp-pin-default'),
    onClick: () => flight?.goTo(i)
  }));

  /* ---- 画面 ---- */
  $('fly-steps').replaceChildren(...tour.map(() => document.createElement('i')));
  const steps = [...$('fly-steps').children];
  let shown = null;
  let traveledKey = '';

  function render(s) {
    document.body.classList.toggle('is-playing', s.playing);
    $('fly-toggle').setAttribute('aria-label', s.playing ? '一時停止' : '再生');
    $('fly-prev').disabled = s.index === 0 || (s.index < 0 && !s.ended);
    $('fly-next').disabled = s.index < 0 && s.ended;
    steps.forEach((el, i) => el.style.setProperty('--p', s.index < 0 ? (s.playing || s.ended ? 1 : 0) : i < s.index ? 1 : i === s.index ? s.progress : 0));

    const key = `${s.index}:${s.flying && s.along}`;
    if (key !== shown) {
      shown = key;
      const stop = tour[s.index];
      const leg = s.flying && s.along ? stop?.arriveBy?.text : '';
      $('fly-photo').src = stop ? stop.spot.photo : trip.home?.heroSlides?.[0]?.photo || tour[0].spot.photo;
      $('fly-when').textContent = stop ? stop.when : trip.meta.dateRange || '';
      $('fly-name').textContent = stop ? stop.spot.shortName : title;
      $('fly-sub').textContent = stop ? leg || stop.spot.tagline || '' : `${tour.length}か所をめぐる`;
    }
    updateTraveled(s);
  }

  function updateTraveled(s) {
    const upto = s.index < 0 ? (s.playing || s.ended ? tour.length - 1 : 0) : s.index;
    const part = s.index >= 0 && s.flying ? (s.along ? Math.round(s.progress * 60) / 60 : 0) : 1;
    const key = `${upto}:${part}`;
    if (key === traveledKey) return;
    traveledKey = key;
    const points = legs.slice(1, upto).flat();
    const current = legs[upto];
    if (current) points.push(...current.slice(0, Math.max(1, Math.ceil(current.length * part))));
    engine?.setTraveled(points);
  }

  /* ---- 描画エンジン ---- */
  let engine = null;
  let flight = null;

  let run = 0;
  async function start(kind) {
    const mine = ++run;
    const options = {
      camera: overview,
      accent: cssVar('--tp-secondary'),
      terrain: trip.terrain3d,
      onUserInput: () => flight?.pause(),
      onFailure: () => (kind === 'google' ? start('maplibre') : showError('3D表示が中断されました。ページを開き直してください。'))
    };
    flight?.pause();
    flight = null;
    engine?.destroy();
    engine = null;
    $('fly-veil').classList.remove('is-hidden');

    let next;
    try {
      const creating = kind === 'google'
        ? import('./fly-google.js').then((m) => m.createGoogleFlyEngine($('fly-stage'), options))
        : import('./fly-maplibre.js').then((m) => m.createMapLibreFlyEngine($('fly-stage'), options));
      next = await withTimeout(creating, CREATE_TIMEOUT_MS);
      if (kind === 'google' && !canUseGoogleMaps()) throw new Error('Google Maps: failed while loading');
      if (mine !== run) { next.destroy(); return; }
      next.setRoute(legs.filter(Boolean));
      next.setPins(pins);
    } catch (err) {
      console.error(err);
      next?.destroy();
      if (mine !== run) return;
      if (kind === 'google') return start('maplibre');
      showError('3D表示を読み込めませんでした。通信状況を確認するか、通常の地図をご利用ください。');
      return;
    }
    engine = next;
    $('fly-stage').dataset.engine = engine.name;
    $('fly-credit').textContent = [engine.credit, route.attribution && `経路 ${route.attribution}`].filter(Boolean).join(' / ');

    await Promise.race([engine.whenReady(), new Promise((r) => setTimeout(r, READY_TIMEOUT_MS))]);
    if (mine !== run) return;
    traveledKey = '';
    shown = null;
    flight = createFlight({
      engine,
      stops: views.map((view) => ({ view })),
      overview,
      legPath: (i) => legs[i],
      reducedMotion: prefersReducedMotion(),
      onChange: render
    });
    render({ index: -1, playing: false, flying: false, ended: false, progress: 0 });
    $('fly-card').hidden = false;
    $('fly-veil').classList.add('is-hidden');
    if (!prefersReducedMotion()) {
      setTimeout(() => { if (mine === run && !document.hidden && !touched) flight.play(); }, 1400);
    }
  }

  let touched = false;
  window.addEventListener('pointerdown', () => { touched = true; }, { once: true, capture: true });
  $('fly-toggle').addEventListener('click', () => flight?.toggle());
  $('fly-prev').addEventListener('click', () => flight?.prev());
  $('fly-next').addEventListener('click', () => flight?.next());
  document.addEventListener('visibilitychange', () => { if (document.hidden) flight?.pause(); });

  await start(canUseGoogleMaps() ? 'google' : 'maplibre');
}

boot().catch((err) => {
  console.error(err);
  showError('旅行データを読み込めませんでした。通信状況を確認してください。');
});

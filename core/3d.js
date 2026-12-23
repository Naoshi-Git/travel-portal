/* ==========================================================================
   Travel Portal Core — 3D フライト画面の組み立て
   予定表の順路から空撮の軌道（film.js）を作って player.js で再生し、描画は Google 3D Maps（主）か
   MapLibre GL（予備）が受け持つ
   ========================================================================== */

import { clamp, distanceM } from './geo.js';
import { buildTour, legKey } from './itinerary.js';
import { canUseGoogleMaps } from './google-maps.js';
import { composeFilm } from './film.js';
import { createPlayer } from './player.js';

const $ = (id) => document.getElementById(id);
const READY_TIMEOUT_MS = 8000;
const CREATE_TIMEOUT_MS = 20000;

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
  document.body.classList.remove('is-clean');
  document.body.classList.add('is-failed');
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

function buildStops(trip, tour, elevations) {
  const k = portraitScale();
  return tour.map(({ spot }) => {
    const v = trip.terrain3d.views?.[spot.id] || {};
    return {
      lng: v.lng ?? spot.lng,
      lat: v.lat ?? spot.lat,
      alt: (elevations[spot.id] ?? 0) + (v.lift ?? 10),
      range: (v.range ?? 900) * k,
      tilt: v.tilt ?? 64
    };
  });
}

/** 旅した地域の全景（映像の結び） */
function buildRegion(stops) {
  const lngs = stops.map((s) => s.lng);
  const lats = stops.map((s) => s.lat);
  const [w, e, s, n] = [Math.min(...lngs), Math.max(...lngs), Math.min(...lats), Math.max(...lats)];
  const mid = (s + n) / 2;
  const width = distanceM([w, mid], [e, mid]);
  const height = distanceM([w, s], [w, n]);
  const aspect = window.innerWidth / window.innerHeight;
  const range = Math.max(9000, Math.max((width / aspect) * 2.1, height * 1.9));
  return { lng: (w + e) / 2, lat: mid, alt: 0, range, tilt: range > 900000 ? 15 : 48 };
}

/** 日本全体が収まる高さから始める */
const JAPAN = { lng: 137.2, lat: 37.6 };
const buildOpening = () => ({ ...JAPAN, range: 3300000 * clamp((window.innerHeight / window.innerWidth) * 0.95, 1, 2), tilt: 0 });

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
  const stops = buildStops(trip, tour, route.elevations || {});
  const film = composeFilm({
    stops,
    paths: tour.map(({ spot }, i) => (i ? route.legs?.[legKey(tour[i - 1].spot.id, spot.id)]?.path : null)),
    opening: buildOpening(),
    region: buildRegion(stops)
  });

  /* ---- 画面 ---- */
  let player = null;
  let pausedByTab = false;
  const chips = tour.map(({ spot }, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = spot.shortName;
    b.addEventListener('click', () => player?.visit(i));
    return b;
  });
  $('fly-spots').replaceChildren(...chips);

  let hideTimer = 0;
  function showControls() {
    clearTimeout(hideTimer);
    document.body.classList.remove('is-clean');
    if (player?.playing) hideTimer = setTimeout(hideControls, 3200);
  }
  function hideControls() {
    clearTimeout(hideTimer);
    if (player?.playing && !$('fly-ui').contains(document.querySelector(':focus-visible'))) document.body.classList.add('is-clean');
  }

  let shown = '';
  let wasPlaying = false;
  function render(s) {
    const stop = tour[s.index];
    const name = stop ? stop.spot.shortName : title;
    const when = stop ? stop.when : trip.meta.dateRange || '';
    // 字幕は、冒頭と、各地点へ寄りはじめてから半分ほど回るまで
    const caption = !s.moving && (s.kind === 'stop' ? s.within < 0.55 : s.kind === 'opening' && s.sinceStart > 0.8 && s.sinceStart < 6);
    const state = [name, caption, s.playing, s.solo, s.index, s.kind, s.ended].join('|');
    if (state === shown) return;
    shown = state;
    document.body.classList.toggle('is-playing', s.playing);
    $('fly-toggle').setAttribute('aria-label', s.playing ? '一時停止' : '再生');
    $('fly-when').textContent = when;
    $('fly-name').textContent = name;
    if (caption) {
      $('cap-when').textContent = when;
      $('cap-name').textContent = name;
    }
    $('fly-caption').classList.toggle('is-shown', Boolean(caption));
    $('fly-continue').hidden = !s.solo;
    $('fly-prev').disabled = s.kind === 'opening' || s.index === 0;
    $('fly-next').disabled = s.kind === 'closing' || s.index === tour.length - 1;
    chips.forEach((c, i) => {
      const active = i === s.index && s.kind !== 'leg';
      if (active && !c.classList.contains('is-active')) c.parentNode.scrollTo({ left: c.offsetLeft - c.parentNode.clientWidth / 2 + c.clientWidth / 2, behavior: 'smooth' });
      c.classList.toggle('is-active', active);
    });
    if (s.playing !== wasPlaying) {
      wasPlaying = s.playing;
      showControls();
    }
  }

  /* ---- 描画エンジン ---- */
  let engine = null;
  let resume = { playing: true }; // 描画エンジンが替わっても、見ていた場面と再生・停止を引き継ぐ
  let run = 0;
  async function start(kind) {
    const mine = ++run;
    if (player) resume = { ...player.position, playing: player.playing };
    const options = {
      camera: film.at(resume.time ?? 0),
      terrain: trip.terrain3d,
      onFailure: () => {
        if (mine !== run) return;
        if (kind === 'google') { start('maplibre'); return; }
        player?.pause();
        player = null;
        showError('3D表示が中断されました。ページを開き直してください。');
      }
    };
    player?.pause();
    player = null;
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
    $('fly-credit').textContent = engine.credit;

    await Promise.race([engine.whenReady(), new Promise((r) => setTimeout(r, READY_TIMEOUT_MS))]);
    if (mine !== run) return;
    shown = '';
    player = createPlayer({ engine, film, onChange: render, from: resume });
    player.refresh();
    $('fly-veil').classList.add('is-hidden');
    // この画面は空撮を見るために開くので「視差効果を減らす」設定でも再生する。いつでも止められる
    if (!resume.playing) showControls();
    else if (document.hidden) pausedByTab = true;
    else { player.play(); hideControls(); }
  }

  /* ---- 操作：触れると操作部が出る。動かすと止まり、自由に見回せる ---- */
  const stage = $('fly-stage');
  let down = null;
  stage.addEventListener('pointerdown', (e) => {
    if (down) { down = null; player?.pause(); return; } // 2本指の操作
    player?.hold();
    down = { x: e.clientX, y: e.clientY, clean: document.body.classList.contains('is-clean') };
  }, { capture: true, passive: true });
  window.addEventListener('pointermove', (e) => {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) { down = null; player?.pause(); }
    else if (!down && e.pointerType === 'mouse') showControls();
  }, { capture: true, passive: true });
  window.addEventListener('pointerup', () => {
    if (!down) return;
    const { clean } = down;
    down = null;
    player?.release();
    if (clean) showControls(); else hideControls();
  }, { capture: true, passive: true });
  window.addEventListener('pointercancel', () => { down = null; player?.release(); }, { capture: true });
  stage.addEventListener('wheel', () => player?.pause(), { capture: true, passive: true });
  $('fly-ui').addEventListener('pointerdown', showControls);
  $('fly-ui').addEventListener('focusin', showControls);
  // ポインターで押したボタンにフォーカスを残すと、続く Space が同じボタンをもう一度押してしまう
  $('fly-ui').addEventListener('click', (e) => { if (e.detail > 0) document.activeElement?.blur(); });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !e.target.closest?.('button, a')) { e.preventDefault(); toggle(); }
    else showControls();
  });

  const toggle = () => (player?.playing ? player.pause() : player?.play());
  $('fly-toggle').addEventListener('click', toggle);
  $('fly-prev').addEventListener('click', () => player?.step(-1));
  $('fly-next').addEventListener('click', () => player?.step(1));
  $('fly-continue').addEventListener('click', () => player?.resumeFilm());

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { pausedByTab = Boolean(player?.playing); player?.pause(); }
    else if (pausedByTab) { pausedByTab = false; player?.play(); }
  });

  await start(canUseGoogleMaps() ? 'google' : 'maplibre');
}

boot().catch((err) => {
  console.error(err);
  showError('旅行データを読み込めませんでした。通信状況を確認してください。');
});

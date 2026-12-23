/* ==========================================================================
   Travel Portal Core — 3D フライト画面の組み立て
   予定表の順路から空撮の軌道（film.js）を作り、景色を先に読み込んでから player.js で再生する
   ========================================================================== */

import { clamp, distanceM } from './geo.js';
import { buildTour, legKey } from './itinerary.js';
import { canFly } from './google-maps.js';
import { composeFilm } from './film.js';
import { createPlayer } from './player.js';
import { createSound } from './sound.js';
import { createGoogleFlyEngine } from './fly-google.js';

const $ = (id) => document.getElementById(id);
const CREATE_TIMEOUT_MS = 20000;
const FIRST_VIEW_MS = 8000; // 最初の景色を待つ上限
const PRELOAD_MS = 14000;   // 先の景色を読んでおく時間の上限
const PHOTO_MS = 3600;
const SPEEDS = [1, 1.5, 2, 3];
const UNAVAILABLE = '3Dフライトは、いまご利用いただけません。時間をおいて開き直してください。';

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
  $('fly-veil-foot').hidden = true;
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

/** 読み込み中に、これから飛ぶ場所の写真を順に見せる */
function showPhotos(urls) {
  const box = $('fly-photos');
  let i = 0;
  let current = null;
  const next = async () => {
    const img = new Image();
    img.alt = '';
    img.src = urls[i++ % urls.length];
    try { await img.decode(); } catch { return; }
    box.append(img);
    img.getBoundingClientRect(); // 透明な状態を確定させてから表示へ移す
    img.classList.add('is-shown');
    const old = current;
    current = img;
    setTimeout(() => old?.remove(), 1400);
  };
  if (!urls.length) return () => {};
  next();
  const timer = setInterval(next, PHOTO_MS);
  return () => clearInterval(timer);
}

/** 先に読んでおく場面。降りていく冒頭と、各地点へ寄る瞬間がいちばん粗くなりやすい */
function preloadTimes(film) {
  const stops = film.chapters.filter((c) => c.kind === 'stop');
  const first = stops[0];
  return [
    ...[0.3, 0.5, 0.64, 0.76, 0.88, 1].map((u) => first.start * u),
    first.middle,
    ...stops.slice(1).flatMap((c) => [c.start - 1.5, c.middle])
  ];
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
  $('fly-veil-when').textContent = trip.meta.dateRange || '';
  if (!trip.terrain3d) { showError('この旅行には3Dフライトがまだありません。'); return; }
  if (!canFly()) { showError(UNAVAILABLE); return; }

  const tour = buildTour(trip, stored(`tp_${tripId}_dayCourse`) || {});
  const stops = buildStops(trip, tour, route.elevations || {});
  const film = composeFilm({
    stops,
    paths: tour.map(({ spot }, i) => (i ? route.legs?.[legKey(tour[i - 1].spot.id, spot.id)]?.path : null)),
    opening: buildOpening(),
    region: buildRegion(stops)
  });

  /* ---- 画面 ---- */
  const stage = $('fly-stage');
  let player = null;
  let pausedByTab = false;
  const chips = tour.map(({ spot }, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = spot.shortName;
    b.addEventListener('click', () => player?.visit(i));
    return b;
  });
  const again = document.createElement('button');
  again.type = 'button';
  again.textContent = '最初から';
  again.addEventListener('click', restart);
  $('fly-spots').replaceChildren(again, ...chips);

  const placeSound = tour.map(({ spot }) => trip.terrain3d.views?.[spot.id]?.sound || null);
  const sound = createSound({ tracks: trip.terrain3d.music, ambiences: [...new Set(placeSound.filter(Boolean))], onChange: ({ on, needsTap }) => {
    $('fly-music').classList.toggle('is-off', !on || needsTap);
    $('fly-music').setAttribute('aria-pressed', String(on && !needsTap));
    $('fly-veil-hint').textContent = needsTap ? '画面をタップすると音楽が流れます' : '';
  } });

  let speed = 1;
  function setSpeed(value) {
    speed = SPEEDS.includes(value) ? value : 1;
    try { localStorage.setItem('tp_fly_speed', JSON.stringify(speed)); } catch {}
    player?.setSpeed(speed);
    sound?.setSpeed(speed);
    $('fly-speed').textContent = `${speed}×`;
    $('fly-speed').setAttribute('aria-label', `再生速度 ${speed}倍`);
  }
  setSpeed(stored('tp_fly_speed'));
  $('fly-music').hidden = !sound;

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

  /** 引くとき・降りるときに風切り音を、地点が近づいたらその土地の音を鳴らす */
  let flight = '';
  let cued = 0;
  function listen(s) {
    const near = s.travel === null ? s.kind === 'stop' : s.travel > 0.8;
    sound?.setPlace((near && placeSound[s.index]) || null);
    if (!s.playing) return;
    const id = s.travel === null ? s.kind : `${s.index}${s.moving}`;
    if (id !== flight) { flight = id; cued = 0; }
    const u = s.travel ?? (s.kind === 'opening' ? s.sinceStart / 14 : 0);
    if (s.travel !== null && !cued && u > 0.04) { cued = 1; if (u < 0.3) sound?.whoosh('rise'); }
    if (cued < 2 && u > 0.6) { cued = 2; if (u < 0.8 && !(s.moving && s.index < 0)) sound?.whoosh('fall'); }
  }

  function restart() {
    player?.restart();
    sound?.start();
  }

  let shown = '';
  let ended = false;
  let wasPlaying = false;
  function render(s) {
    listen(s);
    const stop = tour[s.index];
    const name = stop ? stop.spot.shortName : title;
    const when = stop ? stop.when : trip.meta.dateRange || '';
    // 字幕は、冒頭と、各地点へ寄りはじめてから半分ほど回るまで
    const caption = !s.moving && (s.kind === 'stop' ? s.within < 0.55 : s.kind === 'opening' && s.sinceStart > 0.8 && s.sinceStart < 6);
    const state = [name, caption, s.playing, s.solo, s.index, s.kind, s.ended].join('|');
    if (state === shown) return;
    shown = state;
    ended = s.ended && !s.playing;
    document.body.classList.toggle('is-playing', s.playing);
    $('fly-toggle').setAttribute('aria-label', s.playing ? '一時停止' : '再生');
    $('fly-when').textContent = when;
    $('fly-name').textContent = name;
    if (caption) $('cap-name').textContent = name;
    sound?.setPlaying(s.playing, s.ended);
    $('fly-caption').classList.toggle('is-shown', Boolean(caption));
    $('fly-continue').hidden = !s.solo;
    $('fly-prev').disabled = s.kind === 'opening' || s.index === 0;
    $('fly-next').disabled = s.kind === 'closing' || s.index === tour.length - 1;
    chips.forEach((c, i) => {
      const active = i === s.index && s.kind !== 'leg';
      if (active && !c.classList.contains('is-active')) c.parentNode.scrollTo({ left: c.offsetLeft - c.parentNode.clientWidth / 2 + c.clientWidth / 2, behavior: 'smooth' });
      c.classList.toggle('is-active', active);
    });
    if (s.ended) $('fly-spots').scrollTo({ left: 0, behavior: 'smooth' }); // 「最初から」を見せる
    if (s.playing !== wasPlaying) {
      wasPlaying = s.playing;
      showControls();
    }
  }

  /* ---- 操作：触れると操作部が出る。動かすと止まり、自由に見回せる ---- */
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

  const toggle = () => { if (player?.playing) player.pause(); else if (ended) restart(); else player?.play(); };
  $('fly-toggle').addEventListener('click', toggle);
  $('fly-prev').addEventListener('click', () => player?.step(-1));
  $('fly-next').addEventListener('click', () => player?.step(1));
  $('fly-continue').addEventListener('click', () => player?.resumeFilm());
  $('fly-music').addEventListener('click', () => sound?.toggle());
  $('fly-speed').addEventListener('click', () => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]));

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { pausedByTab = Boolean(player?.playing); player?.pause(); }
    else if (pausedByTab) { pausedByTab = false; player?.play(); }
  });

  /* ---- 読み込みと出発 ---- */
  const panel = document.querySelector('.fly-panel');
  panel.inert = true; // 読み込み画面の裏にあるあいだは、キー操作でも触れないようにする
  let failed = false;
  window.addEventListener('offline', () => { if (!player) fail(); });
  function fail() {
    if (failed) return;
    failed = true;
    stopPhotos();
    player?.pause();
    player = null;
    sound?.setPlaying(false);
    panel.inert = true;
    showError(UNAVAILABLE);
  }

  const stopPhotos = showPhotos([...new Set([...(trip.home?.heroSlides || []), ...tour.map(({ spot }) => spot)].map((x) => x.photo).filter(Boolean))]);
  let skipped = false;
  $('fly-skip').addEventListener('click', () => { skipped = true; $('fly-skip').hidden = true; });
  const progress = (v) => { $('fly-veil-fill').style.transform = `scaleX(${v})`; };

  let engine;
  try {
    progress(0.06);
    engine = await withTimeout(createGoogleFlyEngine(stage, { camera: film.at(0), onFailure: fail }), CREATE_TIMEOUT_MS);
    if (failed) return;
    await engine.load(film.at(0), FIRST_VIEW_MS);
    progress(0.2);
    $('fly-skip').hidden = false;
    const times = preloadTimes(film);
    const began = performance.now();
    for (const [i, t] of times.entries()) {
      const left = PRELOAD_MS - (performance.now() - began);
      if (skipped || failed || left <= 0) break;
      await engine.load(film.at(t), Math.min(2500, left));
      progress(0.2 + 0.75 * Math.max((i + 1) / times.length, 1 - left / PRELOAD_MS));
    }
    if (failed) return;
    await engine.load(film.at(0), skipped ? 600 : 2500);
  } catch (err) {
    console.error(err);
    fail();
    return;
  }
  if (failed) return;

  progress(1);
  player = createPlayer({ engine, film, onChange: render, speed });
  player.refresh();
  $('fly-veil').classList.add('is-hidden');
  setTimeout(stopPhotos, 1500);
  panel.inert = false;
  sound?.start();
  // この画面は空撮を見るために開くので「視差効果を減らす」設定でも再生する。いつでも止められる
  if (document.hidden) pausedByTab = true;
  else { player.play(); hideControls(); }
}

boot().catch((err) => {
  console.error(err);
  showError('旅行データを読み込めませんでした。通信状況を確認してください。');
});

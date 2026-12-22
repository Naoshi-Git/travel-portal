/* ==========================================================================
   Travel Portal Core — Data-Driven Multi-Trip Terrain Engine (MapLibre GL)
   Supports GSI Japan DEM5A/10B tiles & AWS Terrarium DEM for overseas trips
   with per-scene exaggeration, MultiLineString routes, dynamic attribution,
   long-distance transition guard, and WebGL error fallback
   ========================================================================== */

import { prefersReducedMotion } from './utils.js';

function haversineKmLngLat(a, b) {
  const R = 6371;
  const dLat = ((b[1] - a[1]) * Math.PI) / 180;
  const dLon = ((b[0] - a[0]) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a[1] * Math.PI) / 180) *
      Math.cos((b[1] * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

let flatSeaTilePromise = null;
function getFlatSeaTile() {
  if (!flatSeaTilePromise) {
    flatSeaTilePromise = (async () => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const cx = c.getContext('2d');
      cx.fillStyle = 'rgb(128, 0, 0)';
      cx.fillRect(0, 0, 256, 256);
      const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/png'));
      return await blob.arrayBuffer();
    })();
  }
  return flatSeaTilePromise.then((buf) => buf.slice(0));
}

function registerGsiDemProtocol() {
  if (!window.maplibregl || window.__gsiDemRegistered) return;
  window.__gsiDemRegistered = true;
  window.maplibregl.addProtocol('gsi-dem', async (params) => {
    const m = params.url.match(/gsi-dem:\/\/(\d+)\/(\d+)\/(\d+)\.png/);
    if (!m) return { data: await getFlatSeaTile() };
    const [, zStr, x, y] = m;
    const z = Number(zStr);
    const candidates = z <= 15
      ? [
          `https://cyberjapandata.gsi.go.jp/xyz/dem5a_png/${z}/${x}/${y}.png`,
          ...(z <= 14 ? [`https://cyberjapandata.gsi.go.jp/xyz/dem_png/${z}/${x}/${y}.png`] : [])
        ]
      : [];

    let blob = null;
    for (const u of candidates) {
      try {
        const res = await fetch(u);
        if (res.ok) { blob = await res.blob(); break; }
      } catch {}
    }
    if (!blob) return { data: await getFlatSeaTile() };

    let bmp = null;
    try {
      bmp = await createImageBitmap(blob);
      const canvas = document.createElement('canvas');
      canvas.width = bmp.width;
      canvas.height = bmp.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(bmp, 0, 0);
      const img = ctx.getImageData(0, 0, bmp.width, bmp.height);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const xVal = d[i] * 65536 + d[i + 1] * 256 + d[i + 2];
        const elev = xVal !== 8388608 ? (xVal < 8388608 ? xVal : xVal - 16777216) * 0.01 : 0;
        const val = Math.max(0, elev + 32768);
        d[i] = Math.floor(val / 256);
        d[i + 1] = Math.floor(val) % 256;
        d[i + 2] = Math.floor((val - Math.floor(val)) * 256);
        d[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      const outBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      return { data: await outBlob.arrayBuffer() };
    } catch {
      return { data: await getFlatSeaTile() };
    } finally {
      if (bmp && typeof bmp.close === 'function') bmp.close();
    }
  });
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGL2RenderingContext && c.getContext('webgl2')) ||
      Boolean(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

function showFallback(tripId, message) {
  document.getElementById('preload-veil')?.classList.add('is-hidden');
  if (document.querySelector('.webgl-fallback')) return;
  const el = document.createElement('div');
  el.className = 'webgl-fallback';
  const card = document.createElement('div');
  card.className = 'webgl-fallback-card';
  const h2 = document.createElement('h2');
  h2.textContent = '3D 地形ビューを表示できません';
  const p = document.createElement('p');
  p.textContent = String(message || '');
  const a = document.createElement('a');
  a.className = 'webgl-fallback-link';
  a.href = tripId ? `./?trip=${encodeURIComponent(tripId)}` : './';
  a.textContent = 'ポータルへ戻る';
  card.append(h2, p, a);
  el.appendChild(card);
  document.body.appendChild(el);
}

function getHudSubText(cfg, isAerial) {
  const isAws = cfg.terrainSource === 'aws-terrarium';
  if (isAerial) return cfg.hudSub || (isAws ? 'Terrarium × 衛星画像' : '標高 × 航空写真');
  return isAws ? 'Terrarium × 標準地図' : '地理院 標高 × 標準地図';
}

function getCreditText(cfg, isAerial) {
  const isAws = cfg.terrainSource === 'aws-terrarium';
  if (isAws) {
    return isAerial
      ? (cfg.credit || 'Elevation: AWS Terrain Tiles (Terrarium) · Imagery: Esri · MapLibre GL')
      : 'Elevation: AWS Terrain Tiles (Terrarium) · Map: © OpenStreetMap contributors · MapLibre GL';
  }
  return isAerial
    ? (cfg.credit || '標高・航空写真: 国土地理院（地理院タイル） · MapLibre GL')
    : '標高・標準地図: 国土地理院（地理院タイル DEM / pale） · MapLibre GL';
}

function buildMapStyle(cfg) {
  const isAws = cfg.terrainSource === 'aws-terrarium';
  const exag = cfg.scenes?.[0]?.exaggeration ?? cfg.exaggeration ?? 1.6;
  const sources = isAws
    ? {
        'base-photo': {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          maxzoom: 17
        },
        'base-pale': {
          type: 'raster',
          tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          tileSize: 256,
          maxzoom: 18
        },
        'terrain-dem': {
          type: 'raster-dem',
          tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
          tileSize: 256,
          maxzoom: 15,
          encoding: 'terrarium'
        }
      }
    : {
        'base-photo': {
          type: 'raster',
          tiles: ['https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg'],
          tileSize: 256,
          maxzoom: 18
        },
        'base-pale': {
          type: 'raster',
          tiles: ['https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png'],
          tileSize: 256,
          maxzoom: 18
        },
        'terrain-dem': {
          type: 'raster-dem',
          tiles: ['gsi-dem://{z}/{x}/{y}.png'],
          tileSize: 256,
          maxzoom: 15,
          encoding: 'terrarium'
        }
      };

  return {
    version: 8,
    sources,
    layers: [
      { id: 'bg-sea', type: 'background', paint: { 'background-color': cfg.bgColor || '#27435c' } },
      { id: 'layer-pale', type: 'raster', source: 'base-pale', layout: { visibility: 'none' } },
      { id: 'layer-photo', type: 'raster', source: 'base-photo', layout: { visibility: 'visible' } }
    ],
    terrain: { source: 'terrain-dem', exaggeration: exag },
    sky: {
      'sky-color': cfg.skyColor || '#18446c',
      'horizon-color': cfg.horizonColor || '#7dd3fc',
      'fog-color': cfg.fogColor || '#cbd5e1',
      'sky-horizon-blend': 0.55
    }
  };
}

function buildRouteGeoJson(raw) {
  const isMulti = Array.isArray(raw[0]?.[0]);
  if (isMulti) {
    return { type: 'Feature', geometry: { type: 'MultiLineString', coordinates: raw } };
  }
  return { type: 'Feature', geometry: { type: 'LineString', coordinates: raw } };
}

async function boot3d() {
  let manifest;
  try {
    const res = await fetch('./trips/manifest.json', { cache: 'no-store' });
    if (!res.ok) throw new Error(`manifest HTTP ${res.status}`);
    manifest = await res.json();
  } catch {
    showFallback('', '旅行マニフェストの読み込みに失敗しました。');
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const requested = params.get('trip');
  const validIds = new Set((manifest.trips || []).map((t) => t.id));
  const tripId = requested && validIds.has(requested) ? requested : manifest.defaultTripId;

  const backBtn = document.getElementById('btn-3d-back');
  if (backBtn) backBtn.href = `./?trip=${encodeURIComponent(tripId)}`;

  let trip;
  try {
    const res = await fetch(`./trips/${encodeURIComponent(tripId)}/data.json`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`trip HTTP ${res.status}`);
    trip = await res.json();
  } catch {
    showFallback(tripId, '旅行データの読み込みに失敗しました。');
    return;
  }

  const cfg = trip.terrain3d;
  if (!cfg || !Array.isArray(cfg.scenes) || cfg.scenes.length === 0) {
    showFallback(tripId, 'この旅行には3D地形シーンがまだ登録されていません。');
    return;
  }

  if (cfg.accent) document.documentElement.style.setProperty('--tp-3d-accent', cfg.accent);
  document.title = cfg.pageTitle || `${trip.meta?.brand || tripId} 3D Terrain Lab`;
  document.getElementById('preload-kicker').textContent = cfg.kicker || '3D TERRAIN LAB';
  document.getElementById('preload-title').textContent = cfg.loadingTitle || `${trip.meta?.brand || ''} 3D地形データを生成中`;
  document.getElementById('preload-sub').textContent = cfg.loadingSub || '標高タイル × 航空写真';
  document.getElementById('hud-title').textContent = cfg.hudTitle || `${trip.meta?.brand || tripId} 3D`;
  const hudSubEl = document.getElementById('hud-sub');
  if (hudSubEl) hudSubEl.textContent = getHudSubText(cfg, true);
  const creditEl = document.getElementById('credit-3d');
  if (creditEl) creditEl.textContent = getCreditText(cfg, true);

  const scenes = cfg.scenes;
  let activeId = scenes[0].id;
  document.getElementById('cap-name').textContent = scenes[0].name;
  document.getElementById('cap-desc').textContent = scenes[0].desc || 'ドラッグで角度・回転を操作できます';

  const defaultExag = scenes[0].exaggeration ?? cfg.exaggeration ?? 1.6;
  const exagRange = document.getElementById('exag-range');
  const exagVal = document.getElementById('exag-val');
  let userOverrodeExag = false;
  if (exagRange) {
    exagRange.min = String(cfg.exaggerationMin ?? 0.8);
    exagRange.max = String(cfg.exaggerationMax ?? 2.8);
    exagRange.step = '0.1';
    exagRange.value = String(defaultExag);
  }
  if (exagVal) exagVal.textContent = `${defaultExag.toFixed(1)}x`;

  const pillsRoot = document.getElementById('spot-pills');
  pillsRoot.innerHTML = '';
  scenes.forEach((s) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `spot-pill ${s.id === activeId ? 'is-active' : ''}`;
    btn.dataset.scene = s.id;
    btn.textContent = s.label;
    btn.setAttribute('aria-pressed', s.id === activeId ? 'true' : 'false');
    pillsRoot.appendChild(btn);
  });

  if (!window.maplibregl) {
    showFallback(tripId, 'オフラインまたは外部地図ライブラリの読み込みに失敗したため、3D地形を表示できません。通信環境を確認するか通常の2Dマップをご利用ください。');
    return;
  }
  if (!hasWebGL()) {
    showFallback(tripId, 'この環境では WebGL が利用できないため、3D地形レンダリングを停止しました。通常の2Dマップをご利用ください。');
    return;
  }

  if ((cfg.terrainSource || 'gsi') === 'gsi') registerGsiDemProtocol();

  let map;
  try {
    map = new window.maplibregl.Map({
      container: 'map3d',
      center: scenes[0].center,
      zoom: scenes[0].zoom,
      pitch: scenes[0].pitch,
      bearing: scenes[0].bearing,
      maxPitch: 80,
      antialias: true,
      fadeDuration: 220,
      style: buildMapStyle(cfg)
    });
  } catch {
    showFallback(tripId, 'WebGL マップの初期化に失敗しました。通常の2Dマップをご利用ください。');
    return;
  }

  let isAerial = true;
  let tourRunId = 0;
  let isTourRunning = false;
  let orbitFrame = null;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const setStatus = (t) => { const el = document.getElementById('cap-status'); if (el) el.textContent = t; };
  const waitMoveEnd = (ms = 3600) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; clearTimeout(t); resolve(); } };
    const t = setTimeout(finish, ms);
    map.once('moveend', finish);
  });
  const waitTiles = (ms = 1400) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; clearTimeout(t); resolve(); } };
    const t = setTimeout(finish, ms);
    if (map.areTilesLoaded()) finish();
    else map.once('idle', finish);
  });
  const stopOrbit = () => { if (orbitFrame) cancelAnimationFrame(orbitFrame); orbitFrame = null; };
  const smoothOrbit = (deltaDeg, durationMs, token) => new Promise((resolve) => {
    if (prefersReducedMotion()) { resolve(true); return; }
    stopOrbit();
    const start = map.getBearing();
    const t0 = performance.now();
    const step = (now) => {
      if (token !== undefined && token !== tourRunId) { resolve(false); return; }
      const p = Math.min(1, (now - t0) / durationMs);
      const eased = -(Math.cos(Math.PI * p) - 1) / 2;
      map.setBearing(start + deltaDeg * eased);
      if (p < 1) orbitFrame = requestAnimationFrame(step);
      else { orbitFrame = null; resolve(true); }
    };
    orbitFrame = requestAnimationFrame(step);
  });
  const stopTour = () => {
    tourRunId++;
    isTourRunning = false;
    stopOrbit();
    const btn = document.getElementById('btn-tour');
    if (btn) { btn.classList.remove('is-active'); btn.textContent = '▶ 自動周遊'; }
    setStatus('FREE EXPLORE');
  };
  const applySceneExaggeration = (sc) => {
    if (userOverrodeExag) return;
    const nextExag = sc.exaggeration ?? cfg.exaggeration ?? 1.6;
    if (exagRange) exagRange.value = String(nextExag);
    if (exagVal) exagVal.textContent = `${nextExag.toFixed(1)}x`;
    try { map.setTerrain({ source: 'terrain-dem', exaggeration: nextExag }); } catch {}
  };
  const updateSceneUi = (sc) => {
    activeId = sc.id;
    document.querySelectorAll('.spot-pill').forEach((p) => {
      const active = p.dataset.scene === sc.id;
      p.classList.toggle('is-active', active);
      p.setAttribute('aria-pressed', active ? 'true' : 'false');
      if (active) p.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
    });
    document.getElementById('cap-name').textContent = sc.name;
    document.getElementById('cap-desc').textContent = sc.desc || '';
    applySceneExaggeration(sc);
  };

  function navigateToScene(sc, { isFinale = false } = {}) {
    const cur = map.getCenter();
    const distKm = haversineKmLngLat([cur.lng, cur.lat], sc.center);
    if (prefersReducedMotion()) {
      map.jumpTo({ center: sc.center, zoom: sc.zoom, pitch: sc.pitch, bearing: sc.bearing });
      return 100;
    }
    if (distKm >= 1200) {
      map.jumpTo({ center: sc.center, zoom: sc.zoom, pitch: sc.pitch, bearing: sc.bearing });
      return 150;
    }
    if (distKm >= 250) {
      map.easeTo({ center: sc.center, zoom: sc.zoom, pitch: sc.pitch, bearing: sc.bearing, duration: 1350, essential: true });
      return 1550;
    }
    map.flyTo({
      center: sc.center,
      zoom: sc.zoom,
      pitch: sc.pitch,
      bearing: sc.bearing,
      curve: isFinale ? 1.45 : 1.75,
      duration: isFinale ? 2800 : 2400,
      essential: true
    });
    return isFinale ? 3100 : 2700;
  }

  async function flyToScene(id, { withOrbit = true } = {}) {
    stopTour();
    const myRun = ++tourRunId;
    const sc = scenes.find((s) => s.id === id) || scenes[0];
    updateSceneUi(sc);
    setStatus('MOVING TO SPOT...');
    const waitMs = navigateToScene(sc);
    if (waitMs > 200) await waitMoveEnd(waitMs);
    if (myRun !== tourRunId) return;
    setStatus('RENDERING HIGH-RES...');
    await waitTiles(1100);
    if (myRun !== tourRunId) return;
    if (withOrbit && !prefersReducedMotion()) {
      setStatus('3D ORBIT');
      await smoothOrbit(sc.orbitDelta ?? 30, 4200, myRun);
    }
    if (myRun === tourRunId) setStatus('FREE EXPLORE');
  }

  async function runTour() {
    stopTour();
    isTourRunning = true;
    const myRun = ++tourRunId;
    const btn = document.getElementById('btn-tour');
    btn.classList.add('is-active');
    btn.textContent = '■ 停止';
    for (let i = 0; i < scenes.length; i++) {
      if (myRun !== tourRunId) return;
      const sc = scenes[i];
      const isFinale = scenes.length > 1 && i === scenes.length - 1;
      updateSceneUi(sc);
      setStatus(
        isFinale
          ? 'FINALE PULLBACK'
          : scenes.length === 1
            ? 'PANORAMA VIEW'
            : `TOUR ${i + 1} / ${scenes.length} · FLYING`
      );
      const waitMs = navigateToScene(sc, { isFinale });
      if (waitMs > 200) await waitMoveEnd(waitMs);
      if (myRun !== tourRunId) return;
      setStatus('HIGH-RES TILES...');
      await waitTiles(1300);
      await sleep(250);
      if (myRun !== tourRunId) return;
      if (!prefersReducedMotion()) {
        setStatus(isFinale ? 'PANORAMA ORBIT' : `TOUR ${i + 1} / ${scenes.length} · ORBIT`);
        const ok = await smoothOrbit(sc.orbitDelta ?? 30, isFinale ? 3600 : 3800, myRun);
        if (!ok || myRun !== tourRunId) return;
      } else {
        await sleep(1400);
      }
    }
    if (myRun === tourRunId) stopTour();
  }

  let tileErrNotified = false;
  map.on('error', (ev) => {
    const msg = String(ev?.error?.message || '');
    if (/webgl|context/i.test(msg)) {
      showFallback(tripId, 'WebGL 描画中にエラーが発生したため、3D表示を停止しました。2Dマップをご利用ください。');
    } else if (!tileErrNotified) {
      tileErrNotified = true;
      setStatus('一部タイル読込待機中');
    }
  });

  map.getCanvas().addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    showFallback(tripId, 'WebGL コンテキストが失われました。ページを再読み込みするか、2Dマップをご利用ください。');
  });

  map.on('load', async () => {
    if (Array.isArray(cfg.routeCoords) && cfg.routeCoords.length > 0) {
      const hasValidSeg = Array.isArray(cfg.routeCoords[0]?.[0])
        ? cfg.routeCoords.some((seg) => seg.length > 1)
        : cfg.routeCoords.length > 1;
      if (hasValidSeg) {
        map.addSource('trip-route', {
          type: 'geojson',
          data: buildRouteGeoJson(cfg.routeCoords)
        });
        map.addLayer({
          id: 'trip-route-line',
          type: 'line',
          source: 'trip-route',
          paint: { 'line-color': cfg.accent || '#38bdf8', 'line-width': 4, 'line-opacity': 0.92, 'line-dasharray': [2, 1.4] }
        });
      }
    }

    scenes.filter((s) => Array.isArray(s.pin)).forEach((s) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `pin-3d ${s.must ? 'is-must' : ''}`;
      el.textContent = s.label;
      el.addEventListener('click', () => flyToScene(s.id));
      new window.maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(s.pin).addTo(map);
    });

    await waitTiles(1800);
    document.getElementById('preload-veil')?.classList.add('is-hidden');
    if (!prefersReducedMotion()) {
      const initRun = ++tourRunId;
      setStatus(`3D ORBIT · ${scenes[0].label}`);
      await smoothOrbit(scenes[0].orbitDelta ?? 30, 5200, initRun);
      if (initRun === tourRunId) setStatus('FREE EXPLORE');
    } else {
      setStatus('FREE EXPLORE');
    }
  });

  setTimeout(() => document.getElementById('preload-veil')?.classList.add('is-hidden'), 4200);

  ['mousedown', 'touchstart', 'wheel'].forEach((ev) => {
    map.getCanvas().addEventListener(ev, () => {
      if (isTourRunning || orbitFrame) stopTour();
    }, { passive: true });
  });

  pillsRoot.querySelectorAll('.spot-pill').forEach((btn) => {
    btn.addEventListener('click', () => flyToScene(btn.dataset.scene));
  });
  document.getElementById('btn-tour').addEventListener('click', () => {
    if (isTourRunning) stopTour();
    else runTour();
  });
  document.getElementById('btn-style').addEventListener('click', (e) => {
    isAerial = !isAerial;
    map.setLayoutProperty('layer-photo', 'visibility', isAerial ? 'visible' : 'none');
    map.setLayoutProperty('layer-pale', 'visibility', isAerial ? 'none' : 'visible');
    e.currentTarget.textContent = isAerial ? '航空写真' : '標準地図';
    if (hudSubEl) hudSubEl.textContent = getHudSubText(cfg, isAerial);
    if (creditEl) creditEl.textContent = getCreditText(cfg, isAerial);
  });
  exagRange?.addEventListener('input', (e) => {
    userOverrodeExag = true;
    const v = Number(e.target.value);
    if (exagVal) exagVal.textContent = `${v.toFixed(1)}x`;
    map.setTerrain({ source: 'terrain-dem', exaggeration: v });
  });
}

boot3d();

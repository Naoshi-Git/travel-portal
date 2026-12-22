/* ==========================================================================
   Travel Portal Core — Data-Driven Multi-Trip Terrain Engine (MapLibre GL)
   Supports GSI Japan DEM5A/10B tiles & AWS Terrarium DEM for overseas trips
   ========================================================================== */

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

    try {
      const bmp = await createImageBitmap(blob);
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

function buildMapStyle(cfg) {
  const isAws = cfg.terrainSource === 'aws-terrarium';
  const exag = cfg.exaggeration ?? 1.6;
  const sources = isAws
    ? {
        'base-photo': {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          maxzoom: 18
        },
        'base-pale': {
          type: 'raster',
          tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          tileSize: 256,
          maxzoom: 19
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
  document.getElementById('hud-sub').textContent = cfg.hudSub || '標高 × 航空写真';
  document.getElementById('credit-3d').textContent = cfg.credit || 'MapLibre GL';

  const scenes = cfg.scenes;
  let activeId = scenes[0].id;
  document.getElementById('cap-name').textContent = scenes[0].name;
  document.getElementById('cap-desc').textContent = scenes[0].desc || 'ドラッグで角度・回転を操作できます';

  const exag = cfg.exaggeration ?? 1.6;
  const exagRange = document.getElementById('exag-range');
  const exagVal = document.getElementById('exag-val');
  if (exagRange) exagRange.value = String(exag);
  if (exagVal) exagVal.textContent = `${exag.toFixed(1)}x`;

  const pillsRoot = document.getElementById('spot-pills');
  pillsRoot.innerHTML = '';
  scenes.forEach((s) => {
    const btn = document.createElement('button');
    btn.className = `spot-pill ${s.id === activeId ? 'is-active' : ''}`;
    btn.dataset.scene = s.id;
    btn.textContent = s.label;
    pillsRoot.appendChild(btn);
  });

  if (!window.maplibregl || !hasWebGL()) {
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
  const updateSceneUi = (sc) => {
    activeId = sc.id;
    document.querySelectorAll('.spot-pill').forEach((p) => p.classList.toggle('is-active', p.dataset.scene === sc.id));
    document.getElementById('cap-name').textContent = sc.name;
    document.getElementById('cap-desc').textContent = sc.desc || '';
  };

  async function flyToScene(id, { withOrbit = true } = {}) {
    stopTour();
    const myRun = ++tourRunId;
    const sc = scenes.find((s) => s.id === id) || scenes[0];
    updateSceneUi(sc);
    setStatus('FLYING TO SPOT...');
    map.flyTo({ center: sc.center, zoom: sc.zoom, pitch: sc.pitch, bearing: sc.bearing, curve: 1.75, duration: 2400, essential: true });
    await waitMoveEnd(2700);
    if (myRun !== tourRunId) return;
    setStatus('RENDERING HIGH-RES...');
    await waitTiles(1100);
    if (myRun !== tourRunId) return;
    if (withOrbit) {
      setStatus('3D ORBIT');
      await smoothOrbit(sc.orbitDelta ?? 30, 4200, myRun);
      if (myRun === tourRunId) setStatus('FREE EXPLORE');
    }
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
      const isFinale = i === scenes.length - 1;
      updateSceneUi(sc);
      setStatus(isFinale ? 'FINALE PULLBACK' : `TOUR ${i + 1} / ${Math.max(1, scenes.length - 1)} · FLYING`);
      map.flyTo({ center: sc.center, zoom: sc.zoom, pitch: sc.pitch, bearing: sc.bearing, curve: isFinale ? 1.45 : 1.85, duration: isFinale ? 3000 : 2800, essential: true });
      await waitMoveEnd(3300);
      if (myRun !== tourRunId) return;
      setStatus('HIGH-RES TILES...');
      await waitTiles(1300);
      await sleep(250);
      if (myRun !== tourRunId) return;
      setStatus(isFinale ? 'PANORAMA ORBIT' : `TOUR ${i + 1} / ${Math.max(1, scenes.length - 1)} · ORBIT`);
      const ok = await smoothOrbit(sc.orbitDelta ?? 30, isFinale ? 3600 : 4000, myRun);
      if (!ok || myRun !== tourRunId) return;
    }
    if (myRun === tourRunId) stopTour();
  }

  map.on('load', async () => {
    if (Array.isArray(cfg.routeCoords) && cfg.routeCoords.length > 1) {
      map.addSource('trip-route', {
        type: 'geojson',
        data: { type: 'Feature', geometry: { type: 'LineString', coordinates: cfg.routeCoords } }
      });
      map.addLayer({
        id: 'trip-route-line',
        type: 'line',
        source: 'trip-route',
        paint: { 'line-color': cfg.accent || '#38bdf8', 'line-width': 4, 'line-opacity': 0.92, 'line-dasharray': [2, 1.4] }
      });
    }

    scenes.filter((s) => Array.isArray(s.pin)).forEach((s) => {
      const el = document.createElement('div');
      el.className = `pin-3d ${s.must ? 'is-must' : ''}`;
      el.textContent = s.label;
      el.addEventListener('click', () => flyToScene(s.id));
      new window.maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(s.pin).addTo(map);
    });

    await waitTiles(1800);
    document.getElementById('preload-veil')?.classList.add('is-hidden');
    const initRun = ++tourRunId;
    setStatus(`3D ORBIT · ${scenes[0].label}`);
    await smoothOrbit(scenes[0].orbitDelta ?? 30, 5200, initRun);
    if (initRun === tourRunId) setStatus('FREE EXPLORE');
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
  });
  exagRange?.addEventListener('input', (e) => {
    const v = Number(e.target.value);
    if (exagVal) exagVal.textContent = `${v.toFixed(1)}x`;
    map.setTerrain({ source: 'terrain-dem', exaggeration: v });
  });
}

boot3d();

/* ==========================================================================
   Travel Portal Core — 3D フライト描画エンジン（MapLibre GL・予備）
   Google が使えないとき、公開の標高タイルと航空写真で同じ飛行を再現する
   ========================================================================== */

const LIB = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl';
const CAMERA_HEIGHTS = 1.5; // MapLibre の既定画角では、カメラと注視点の距離が画面高の 1.5 倍になる
const EQUATOR_M = 40075016.7;

function loadLibrary() {
  if (window.maplibregl) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `${LIB}.css` });
    const js = Object.assign(document.createElement('script'), { src: `${LIB}.js`, onload: resolve });
    js.onerror = () => reject(new Error('MapLibre: network'));
    document.head.append(css, js);
  });
}

let flatTile = null;
function seaLevelTile() {
  flatTile ||= (async () => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgb(128, 0, 0)';
    ctx.fillRect(0, 0, 256, 256);
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    return blob.arrayBuffer();
  })();
  return flatTile.then((buf) => buf.slice(0));
}

/** 地理院の標高 PNG を Terrarium 形式へ変換する */
async function loadGsiDem(params) {
  const [, z, x, y] = params.url.match(/gsi-dem:\/\/(\d+)\/(\d+)\/(\d+)/) || [];
  const urls = [`dem5a_png/${z}/${x}/${y}`, ...(Number(z) <= 14 ? [`dem_png/${z}/${x}/${y}`] : [])];
  try {
    let blob = null;
    for (const u of urls) {
      const res = await fetch(`https://cyberjapandata.gsi.go.jp/xyz/${u}.png`).catch(() => null);
      if (res?.ok) { blob = await res.blob(); break; }
    }
    if (!blob) return { data: await seaLevelTile() };
    const bmp = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = d[i] * 65536 + d[i + 1] * 256 + d[i + 2];
      const elev = v === 8388608 ? 0 : (v < 8388608 ? v : v - 16777216) * 0.01;
      const t = Math.max(0, elev + 32768);
      d[i] = Math.floor(t / 256); // Uint8Clamped は四捨五入するので、必ず切り捨てる
      d[i + 1] = Math.floor(t) % 256;
      d[i + 2] = Math.floor((t % 1) * 256);
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const out = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    return { data: await out.arrayBuffer() };
  } catch {
    return { data: await seaLevelTile() };
  }
}

function buildStyle(isGsi, exaggeration) {
  const raster = (tiles, maxzoom) => ({ type: 'raster', tiles: [tiles], tileSize: 256, maxzoom });
  return {
    version: 8,
    sources: {
      photo: isGsi
        ? raster('https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg', 18)
        : raster('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', 17),
      dem: {
        type: 'raster-dem',
        tiles: [isGsi ? 'gsi-dem://{z}/{x}/{y}' : 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
        tileSize: 256,
        maxzoom: isGsi ? 14 : 15,
        encoding: 'terrarium'
      }
    },
    layers: [
      { id: 'sea', type: 'background', paint: { 'background-color': '#27435c' } },
      { id: 'photo', type: 'raster', source: 'photo' }
    ],
    terrain: { source: 'dem', exaggeration },
    sky: { 'sky-color': '#5b9bd0', 'horizon-color': '#dbeaf5', 'fog-color': '#dbeaf5', 'sky-horizon-blend': 0.6 }
  };
}

export async function createMapLibreFlyEngine(el, { camera, accent, terrain, onUserInput, onFailure }) {
  await loadLibrary();
  const gl = window.maplibregl;
  const isGsi = (terrain.terrainSource || 'gsi') === 'gsi';
  if (isGsi) gl.addProtocol('gsi-dem', loadGsiDem);

  const container = document.createElement('div');
  container.className = 'fly-canvas';
  el.replaceChildren(container);

  const scale = (lat) => (EQUATOR_M * Math.cos((lat * Math.PI) / 180) * CAMERA_HEIGHTS * container.clientHeight) / 512;
  const toView = (c) => ({
    center: [c.lng, c.lat],
    zoom: Math.min(17.2, Math.log2(scale(c.lat) / c.range)),
    pitch: Math.min(c.tilt, 78),
    bearing: c.heading
  });

  const map = new gl.Map({
    container,
    ...toView(camera),
    maxPitch: 80,
    style: buildStyle(isGsi, terrain.exaggeration ?? 1.3),
    attributionControl: false
  });
  map.getCanvas().addEventListener('webglcontextlost', () => onFailure());
  for (const type of ['pointerdown', 'wheel', 'keydown']) container.addEventListener(type, onUserInput, { passive: true, capture: true });
  await new Promise((resolve) => map.once('load', resolve));

  const geo = (paths) => ({ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: paths.map((p) => p.map(([lng, lat]) => [lng, lat])) } });
  const addLine = (id, paths, paint) => {
    map.addSource(id, { type: 'geojson', data: geo(paths) });
    map.addLayer({ id, type: 'line', source: id, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint });
  };

  return {
    name: 'maplibre',
    credit: isGsi ? '標高・写真 国土地理院' : '標高 AWS Terrain Tiles / 写真 Esri',
    whenReady: () => new Promise((resolve) => { if (map.areTilesLoaded()) resolve(); else map.once('idle', resolve); }),
    setCamera(c) { map.jumpTo(toView(c)); },
    getCamera() {
      const { lng, lat } = map.getCenter();
      return { lng, lat, alt: 0, range: scale(lat) / 2 ** map.getZoom(), tilt: map.getPitch(), heading: map.getBearing() };
    },
    setRoute(paths) {
      addLine('route', paths, { 'line-color': '#ffffff', 'line-opacity': 0.7, 'line-width': 3 });
      addLine('traveled', [], { 'line-color': accent, 'line-width': 5 });
    },
    setTraveled(points) { map.getSource('traveled')?.setData(geo(points.length > 1 ? [points] : [])); },
    setPins(pins) {
      pins.forEach(({ lng, lat, label, number, color, onClick }) => {
        const node = document.createElement('button');
        node.type = 'button';
        node.className = 'fly-pin';
        node.style.background = color;
        node.textContent = String(number);
        node.setAttribute('aria-label', label);
        node.addEventListener('click', onClick);
        node.addEventListener('pointerdown', (e) => e.stopPropagation());
        const marker = new gl.Marker({ element: node }).setLngLat([lng, lat]).addTo(map);
        map.on('idle', () => marker.setLngLat([lng, lat])); // 標高タイルが後から届いたときに高さを合わせ直す
      });
    },
    destroy() { map.remove(); el.replaceChildren(); }
  };
}

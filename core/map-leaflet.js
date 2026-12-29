/* ==========================================================================
   Travel Portal Core — 2D 地図エンジン（Leaflet・予備）
   Google Maps が使えないときに、国土地理院 / Esri / OSM タイルで表示する
   ========================================================================== */

const GSI = '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener noreferrer">国土地理院</a>';
const ESRI = 'Tiles © <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">Esri</a>';
const OSM = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

const TILE_PRESETS = {
  gsi: {
    base: { url: 'https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png', attribution: GSI, maxZoom: 18, className: 'tp-tile-base' },
    photo: { url: 'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg', attribution: GSI, maxZoom: 18 }
  },
  international: {
    base: {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      fallbackUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      attribution: `${ESRI} — Sources: Esri, HERE, Garmin, OSM`,
      fallbackAttribution: OSM,
      maxZoom: 19,
      maxNativeZoom: 18,
      className: 'tp-tile-base'
    },
    photo: {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attribution: ESRI,
      maxZoom: 19,
      maxNativeZoom: 17
    }
  }
};

const LEAFLET_CSS = './assets/vendor/leaflet/leaflet.min.css';
const LEAFLET_JS = './assets/vendor/leaflet/leaflet.min.js';
let leafletPromise = null;
let leafletCssLoaded = false;

function loadLeaflet() {
  if (window.L && leafletCssLoaded) return Promise.resolve(window.L);
  if (leafletPromise) return leafletPromise;
  const cssPromise = leafletCssLoaded
    ? Promise.resolve()
    : new Promise((resolve, reject) => {
        const existing = document.querySelector('link[data-leaflet-css]');
        if (existing) {
          if (existing.sheet) { leafletCssLoaded = true; resolve(); return; }
          existing.addEventListener('load', () => { leafletCssLoaded = true; resolve(); }, { once: true });
          existing.addEventListener('error', () => { existing.remove(); reject(new Error('Leaflet CSS: load failed')); }, { once: true });
          return;
        }
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = LEAFLET_CSS;
        link.dataset.leafletCss = '1';
        link.onload = () => { leafletCssLoaded = true; resolve(); };
        link.onerror = () => { link.remove(); reject(new Error('Leaflet CSS: load failed')); };
        document.head.append(link);
      });
  const jsPromise = window.L
    ? Promise.resolve()
    : new Promise((resolve, reject) => {
        const existing = document.querySelector('script[data-leaflet-js]');
        if (existing) {
          existing.addEventListener('load', resolve, { once: true });
          existing.addEventListener('error', () => { existing.remove(); reject(new Error('Leaflet JS: load failed')); }, { once: true });
          return;
        }
        const s = document.createElement('script');
        s.src = LEAFLET_JS;
        s.async = true;
        s.dataset.leafletJs = '1';
        s.onload = resolve;
        s.onerror = () => { s.remove(); reject(new Error('Leaflet JS: load failed')); };
        document.head.append(s);
      });
  leafletPromise = Promise.all([cssPromise, jsPromise])
    .then(() => {
      if (!window.L || !leafletCssLoaded) throw new Error('Leaflet: unavailable');
      return window.L;
    })
    .catch((err) => {
      leafletPromise = null;
      throw err;
    });
  return leafletPromise;
}

export async function createLeafletEngine(el, { center, zoom, preset }) {
  const L = await loadLeaflet();
  el.replaceChildren();
  const map = L.map(el, { zoomControl: false }).setView(center, zoom);
  map.attributionControl.setPrefix(false);
  const routeLayer = L.layerGroup().addTo(map);
  const pinLayer = L.layerGroup().addTo(map);
  let markers = [];
  let tiles = null;
  let user = null;

  const nodeIcon = (node) => L.divIcon({ className: '', html: node, iconSize: [28, 28], iconAnchor: [14, 14] });

  return {
    name: 'leaflet',
    setPhoto(photo) {
      tiles?.remove();
      const { url, fallbackUrl, fallbackAttribution, ...opts } = TILE_PRESETS[preset][photo ? 'photo' : 'base'];
      const layer = L.tileLayer(url, opts).addTo(map);
      tiles = layer;
      let errors = 0;
      if (fallbackUrl) {
        layer.on('tileerror', () => {
          if (++errors !== 3 || tiles !== layer) return;
          layer.remove();
          tiles = L.tileLayer(fallbackUrl, { ...opts, attribution: fallbackAttribution }).addTo(map);
        });
      }
    },
    setPins(list) {
      pinLayer.clearLayers();
      markers = list.map(({ id = null, lat, lng, node, z = 1 }) => {
        const marker = L.marker([lat, lng], { icon: nodeIcon(node), keyboard: false, zIndexOffset: z * 100 }).addTo(pinLayer);
        return { id, marker, node, baseZ: z };
      });
    },
    setSelectedPin(id) {
      markers.forEach((m) => {
        const active = id !== null && m.id === id;
        m.node.classList.toggle('is-selected', active);
        m.marker.setZIndexOffset(active ? 10000 : m.baseZ * 100);
      });
    },
    setRoute(segments, { color, casing }) {
      routeLayer.clearLayers();
      segments.forEach(({ points, road }) => {
        if (road) L.polyline(points, { color: casing, weight: 6, opacity: 0.95, interactive: false }).addTo(routeLayer);
        L.polyline(points, { color, weight: 3.5, dashArray: road ? null : '7 7', interactive: false }).addTo(routeLayer);
      });
    },
    setUser(at) {
      user?.remove();
      user = null;
      if (!at) return;
      const node = document.createElement('div');
      node.className = 'tp-user-dot';
      user = L.marker([at.lat, at.lng], { icon: L.divIcon({ className: '', html: node, iconSize: [18, 18] }), interactive: false, zIndexOffset: 500 }).addTo(map);
    },
    fit(points, pad, animate) {
      if (!points.length) return;
      map.stop();
      const opts = { paddingTopLeft: [pad.left, pad.top], paddingBottomRight: [pad.right, pad.bottom], maxZoom: 15 };
      if (animate) map.flyToBounds(points, { ...opts, duration: 0.6 });
      else map.fitBounds(points, { ...opts, animate: false });
    },
    focus(at, targetZoom, offsetY, animate) {
      map.stop();
      const z = Math.max(map.getZoom(), targetZoom);
      const p = map.project([at.lat, at.lng], z);
      const c = map.unproject([p.x, p.y + offsetY], z);
      if (animate) map.flyTo(c, z, { duration: 0.45 });
      else map.setView(c, z, { animate: false });
    },
    resize() { map.invalidateSize(); },
    destroy() { map.remove(); }
  };
}

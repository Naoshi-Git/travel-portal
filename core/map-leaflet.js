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

export function createLeafletEngine(el, { center, zoom, preset }) {
  const L = window.L;
  if (!L) throw new Error('Leaflet: unavailable');
  el.replaceChildren();
  const map = L.map(el, { zoomControl: false }).setView(center, zoom);
  map.attributionControl.setPrefix(false);
  const routeLayer = L.layerGroup().addTo(map);
  const pinLayer = L.layerGroup().addTo(map);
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
      list.forEach(({ lat, lng, node, z = 1 }) => L.marker([lat, lng], { icon: nodeIcon(node), keyboard: false, zIndexOffset: z * 100 }).addTo(pinLayer));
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
      user = L.marker([at.lat, at.lng], { icon: L.divIcon({ className: '', html: node, iconSize: [18, 18] }), interactive: false }).addTo(map);
    },
    fit(points, pad, animate) {
      if (!points.length) return;
      const opts = { paddingTopLeft: [pad.left, pad.top], paddingBottomRight: [pad.right, pad.bottom], maxZoom: 15 };
      if (animate) map.flyToBounds(points, { ...opts, duration: 0.6 });
      else map.fitBounds(points, { ...opts, animate: false });
    },
    focus(at, targetZoom, offsetY, animate) {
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

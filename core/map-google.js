/* ==========================================================================
   Travel Portal Core — 2D 地図エンジン（Google Maps）
   課金は「地図の生成」1回ごとなので、生成した地図は使い回し、
   タブを離れるときは DOM から外すだけにする
   ========================================================================== */

import { importGoogleLibrary, onGoogleFailure } from './google-maps.js';
import { clamp, mix } from './geo.js';

const pool = {}; // { light, dark } 配色は生成後に変えられないので、1枚ずつ持つ
onGoogleFailure(() => { delete pool.light; delete pool.dark; }); // エラー表示になった地図は使い回さない

function acquireMap(GMap, dark, view) {
  const theme = dark ? 'dark' : 'light';
  if (!pool[theme]) {
    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;inset:0';
    pool[theme] = {
      host,
      map: new GMap(host, {
        ...view,
        colorScheme: dark ? 'DARK' : 'LIGHT',
        disableDefaultUI: true,
        clickableIcons: false,
        gestureHandling: 'greedy',
        isFractionalZoomEnabled: true,
        backgroundColor: dark ? '#131820' : '#e8eaed',
        maxZoom: 20
      })
    };
  }
  return pool[theme];
}

/** isCurrent: 読み込みを待つ間に画面が離れていたら、課金対象の地図を作らずにやめる */
export async function createGoogleEngine(el, { center, zoom, dark, isCurrent }) {
  const { Map: GMap, OverlayView } = await importGoogleLibrary('maps');
  if (!isCurrent()) throw new Error('Google Maps: stale');
  const view = { center: { lat: center[0], lng: center[1] }, zoom };
  const { host, map } = acquireMap(GMap, dark, view);
  el.replaceChildren(host);
  map.moveCamera(view);

  let pins = [];
  let lines = [];
  let user = null;
  let frame = 0;

  class HtmlPin extends OverlayView {
    constructor({ id = null, lat, lng, node, z = 1 }) {
      super();
      this.id = id;
      this.baseZ = z;
      this.at = new window.google.maps.LatLng(lat, lng);
      this.node = node;
      node.style.position = 'absolute';
      node.style.translate = '-50% -50%';
      node.style.zIndex = String(z);
      OverlayView.preventMapHitsAndGesturesFrom(node);
      this.setMap(map);
    }
    onAdd() { this.getPanes().overlayMouseTarget.append(this.node); }
    draw() {
      const p = this.getProjection()?.fromLatLngToDivPixel(this.at);
      if (p) { this.node.style.left = `${p.x}px`; this.node.style.top = `${p.y}px`; }
    }
    onRemove() { this.node.remove(); }
  }

  const world = (lat, lng) => {
    const s = clamp(Math.sin((lat * Math.PI) / 180), -0.9999, 0.9999);
    return [(256 * (lng + 180)) / 360, 256 * (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI))];
  };
  const unworld = ([x, y]) => ({ lng: (x * 360) / 256 - 180, lat: (Math.atan(Math.sinh(Math.PI * (1 - y / 128))) * 180) / Math.PI });

  function moveTo(target, targetZoom, animate) {
    cancelAnimationFrame(frame);
    if (!animate) { map.moveCamera({ center: unworld(target), zoom: targetZoom }); return; }
    const c = map.getCenter();
    const from = world(c.lat(), c.lng());
    const z0 = map.getZoom();
    const t0 = performance.now();
    const step = (now) => {
      const t = clamp((now - t0) / 480, 0, 1);
      const e = 1 - (1 - t) ** 3;
      // 拡大しながら寄るとき、目的地が画面上でまっすぐ近づくよう縮尺で重み付けする
      const z = mix(z0, targetZoom, e);
      const k = Math.abs(targetZoom - z0) < 0.01 ? e : (1 - 2 ** (z0 - z)) / (1 - 2 ** (z0 - targetZoom));
      map.moveCamera({ center: unworld([mix(from[0], target[0], k), mix(from[1], target[1], k)]), zoom: z });
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  return {
    name: 'google',
    setPhoto(photo) { map.setMapTypeId(photo ? 'hybrid' : 'roadmap'); },
    setPins(list) {
      pins.forEach((p) => p.setMap(null));
      pins = list.map((p) => new HtmlPin(p));
    },
    setSelectedPin(id) {
      pins.forEach((p) => {
        const active = id !== null && p.id === id;
        p.node.classList.toggle('is-selected', active);
        p.node.style.zIndex = String(active ? 10 : p.baseZ);
      });
    },
    setRoute(segments, { color, casing }) {
      lines.forEach((l) => l.setMap(null));
      lines = segments.flatMap(({ points, road }) => {
        const path = points.map(([lat, lng]) => ({ lat, lng }));
        const { Polyline } = window.google.maps;
        const base = { map, path, clickable: false, geodesic: !road };
        if (road) {
          return [
            new Polyline({ ...base, strokeColor: casing, strokeOpacity: 0.95, strokeWeight: 6, zIndex: 1 }),
            new Polyline({ ...base, strokeColor: color, strokeOpacity: 1, strokeWeight: 3.5, zIndex: 2 })
          ];
        }
        const dash = { icon: { path: 'M 0,-1 0,1', strokeColor: color, strokeOpacity: 1, strokeWeight: 3, scale: 3 }, repeat: '13px' };
        return [new Polyline({ ...base, strokeOpacity: 0, icons: [dash] })];
      });
    },
    setUser(at) {
      user?.setMap(null);
      user = null;
      if (!at) return;
      const node = document.createElement('div');
      node.className = 'tp-user-dot';
      user = new HtmlPin({ ...at, node, z: 5 });
    },
    fit(points, pad, animate) {
      if (!points.length) return;
      const w = points.map(([lat, lng]) => world(lat, lng));
      const xs = w.map((p) => p[0]);
      const ys = w.map((p) => p[1]);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const availW = Math.max(60, el.clientWidth - pad.left - pad.right);
      const availH = Math.max(60, el.clientHeight - pad.top - pad.bottom);
      const z = clamp(Math.log2(Math.min(availW / (x1 - x0 || 1e-6), availH / (y1 - y0 || 1e-6))), 3, 15);
      const px = 2 ** z;
      moveTo([(x0 + x1) / 2 + (pad.right - pad.left) / 2 / px, (y0 + y1) / 2 + (pad.bottom - pad.top) / 2 / px], z, animate);
    },
    focus(at, targetZoom, offsetY, animate) {
      const z = Math.max(map.getZoom(), targetZoom);
      const [x, y] = world(at.lat, at.lng);
      moveTo([x, y + offsetY / 2 ** z], z, animate);
    },
    resize() {},
    destroy() {
      cancelAnimationFrame(frame);
      this.setPins([]);
      this.setRoute([], {});
      this.setUser(null);
      host.remove();
    }
  };
}

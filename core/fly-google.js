/* ==========================================================================
   Travel Portal Core — 3D フライト描画エンジン（Google 3D Maps）
   ========================================================================== */

import { importGoogleLibrary, onGoogleFailure, reportGoogleFailure } from './google-maps.js';

const toLatLng = ([lng, lat]) => ({ lat, lng, altitude: 0 });

export async function createGoogleFlyEngine(el, { camera, accent, onUserInput, onFailure }) {
  const [{ Map3DElement, Polyline3DElement, Marker3DInteractiveElement }, { PinElement }] = await Promise.all([
    importGoogleLibrary('maps3d'),
    importGoogleLibrary('marker')
  ]);

  const toProps = (c) => ({
    center: { lat: c.lat, lng: c.lng, altitude: c.alt },
    range: c.range,
    tilt: c.tilt,
    heading: ((c.heading % 360) + 360) % 360
  });

  const map = new Map3DElement({
    ...toProps(camera),
    mode: 'SATELLITE',
    defaultUIHidden: true,
    gestureHandling: 'GREEDY'
  });
  map.className = 'fly-canvas';

  const fail = () => { reportGoogleFailure(); };
  map.addEventListener('gmp-error', fail);
  const offFailure = onGoogleFailure(() => onFailure());
  const steady = new Promise((resolve) => {
    map.addEventListener('gmp-steadychange', (e) => { if (e.isSteady) resolve(); });
  });
  for (const type of ['pointerdown', 'wheel', 'keydown']) map.addEventListener(type, onUserInput, { passive: true, capture: true });
  el.replaceChildren(map);

  const line = (opts) => {
    const pl = new Polyline3DElement({ altitudeMode: 'CLAMP_TO_GROUND', drawsOccludedSegments: false, geodesic: true, ...opts });
    map.append(pl);
    return pl;
  };
  let traveled = null;

  return {
    name: 'google',
    credit: '',
    whenReady: () => steady,
    setCamera(c) { Object.assign(map, toProps(c)); },
    getCamera() {
      const c = map.center;
      if (!c) return null;
      return { lat: c.lat, lng: c.lng, alt: c.altitude || 0, range: map.range, tilt: map.tilt, heading: map.heading || 0 };
    },
    setRoute(paths) {
      paths.forEach((p) => line({ path: p.map(toLatLng), strokeColor: 'rgba(255,255,255,0.72)', strokeWidth: 5, zIndex: 1 }));
    },
    setTraveled(points) {
      if (points.length < 2) { traveled?.remove(); traveled = null; return; }
      if (traveled) traveled.path = points.map(toLatLng);
      else traveled = line({ path: points.map(toLatLng), strokeColor: accent, outerColor: '#ffffff', outerWidth: 0.35, strokeWidth: 9, zIndex: 2 });
    },
    setPins(pins) {
      pins.forEach(({ lng, lat, label, number, color, onClick }) => {
        const marker = new Marker3DInteractiveElement({
          position: { lat, lng, altitude: 24 },
          altitudeMode: 'RELATIVE_TO_MESH',
          extruded: true,
          label,
          collisionBehavior: 'OPTIONAL_AND_HIDES_LOWER_PRIORITY'
        });
        marker.append(new PinElement({ background: color, borderColor: '#ffffff', glyphColor: '#ffffff', glyphText: String(number) }));
        marker.addEventListener('gmp-click', onClick);
        map.append(marker);
      });
    },
    destroy() {
      offFailure();
      map.remove();
    }
  };
}

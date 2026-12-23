/* ==========================================================================
   Travel Portal Core — 3D フライト描画エンジン（Google 3D Maps）
   ========================================================================== */

import { importGoogleLibrary, onGoogleFailure, reportGoogleFailure } from './google-maps.js';

export async function createGoogleFlyEngine(el, { camera, onFailure }) {
  const { Map3DElement } = await importGoogleLibrary('maps3d');

  const toProps = (c) => ({
    center: { lat: c.lat, lng: c.lng, altitude: c.alt },
    range: c.range,
    tilt: c.tilt,
    heading: ((c.heading % 360) + 360) % 360,
    roll: c.roll || 0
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
  el.replaceChildren(map);

  return {
    name: 'google',
    credit: '',
    whenReady: () => steady,
    setCamera(c) { Object.assign(map, toProps(c)); },
    getCamera() {
      const c = map.center;
      if (!c) return null;
      return { lat: c.lat, lng: c.lng, alt: c.altitude || 0, range: map.range, tilt: map.tilt, heading: map.heading || 0, roll: map.roll || 0 };
    },
    destroy() {
      offFailure();
      map.remove();
    }
  };
}

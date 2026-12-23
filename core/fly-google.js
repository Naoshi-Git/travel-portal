/* ==========================================================================
   Travel Portal Core — 3D フライトの描画（Google 3D Maps）
   ========================================================================== */

import { importGoogleLibrary, onGoogleFailure, reportGoogleFailure, useFlyScope } from './google-maps.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 読み込み中のタイルの数を数える。3D Maps は移動中の読み込み状況を知らせないため、通信を見て判断する */
function countRequests() {
  let pending = 0;
  let total = 0;
  const send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...args) {
    pending++;
    total++;
    this.addEventListener('loadend', () => { pending--; }, { once: true });
    try { return send.apply(this, args); } catch (err) { pending--; throw err; }
  };
  return { get pending() { return pending; }, get total() { return total; } };
}

export async function createGoogleFlyEngine(el, { camera, onFailure }) {
  useFlyScope();
  const requests = countRequests();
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

  let steady = false;
  map.addEventListener('gmp-error', () => reportGoogleFailure());
  map.addEventListener('gmp-steadychange', (e) => { steady = e.isSteady; });
  onGoogleFailure(onFailure);
  el.replaceChildren(map);

  return {
    setCamera(c) { Object.assign(map, toProps(c)); },
    getCamera() {
      const c = map.center;
      if (!c) return null;
      return { lat: c.lat, lng: c.lng, alt: c.altitude || 0, range: map.range, tilt: map.tilt, heading: map.heading || 0, roll: map.roll || 0 };
    },
    /** 視点 c の景色を読み終えるまで待つ */
    async load(c, maxMs) {
      const until = performance.now() + maxMs;
      const before = requests.total;
      steady = false;
      Object.assign(map, toProps(c));
      await sleep(120);
      let quietSince = 0;
      while (!steady && performance.now() < until) {
        if (requests.pending > 0 || requests.total === before) quietSince = 0;
        else if (!quietSince) quietSince = performance.now();
        else if (performance.now() - quietSince > 180) return;
        await sleep(30);
      }
    },
    /** 読み込みの詰まり具合（0〜1）。同時に約20件で頭打ちになる */
    backlog: () => Math.min(1, Math.max(0, (requests.pending - 8) / 10))
  };
}

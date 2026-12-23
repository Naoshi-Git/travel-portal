/* ==========================================================================
   Travel Portal Core — 3D フライトの演出（カメラ計算と再生）
   描画エンジンには依存しない。カメラは
   { lng, lat, alt, range, tilt, heading }（注視点・距離m・傾き・方位）で表す
   ========================================================================== */

import { bearing, clamp, distanceM, mix, smoother, turn } from './geo.js';

const FRAMES = 360;
const HOLD_S = 8;
const ORBIT_DEG_PER_S = 5;
const RESUME_BLEND_S = 1.8;

/** 端点を固定したまま、前後 sigma 個ぶんをならす */
function smooth(values, sigma) {
  const n = values.length;
  const reach = Math.min(n - 1, Math.ceil(sigma * 2.5));
  if (reach < 1) return values.slice();
  const w = Array.from({ length: reach + 1 }, (_, i) => Math.exp(-0.5 * (i / sigma) ** 2));
  const at = (i) => (i < 0 ? 2 * values[0] - values[-i] : i >= n ? 2 * values[n - 1] - values[2 * n - 2 - i] : values[i]);
  return values.map((v, i) => {
    let sum = v * w[0];
    let total = w[0];
    for (let k = 1; k <= reach; k++) { sum += (at(i - k) + at(i + k)) * w[k]; total += 2 * w[k]; }
    return sum / total;
  });
}

function resample(path, n) {
  const acc = [0];
  for (let i = 1; i < path.length; i++) acc.push(acc[i - 1] + distanceM(path[i - 1], path[i]));
  const total = acc[acc.length - 1];
  let j = 0;
  const points = Array.from({ length: n + 1 }, (_, i) => {
    const d = (total * i) / n;
    while (j < path.length - 2 && acc[j + 1] < d) j++;
    const t = acc[j + 1] > acc[j] ? clamp((d - acc[j]) / (acc[j + 1] - acc[j]), 0, 1) : 0;
    return [0, 1, 2].map((k) => mix(path[j][k] || 0, path[j + 1][k] || 0, t));
  });
  return { points, total };
}

/**
 * from の視点から path に沿って飛び、to の視点へ降りる区間を作る。
 * 高度に応じて進む速さを変えるので、画面上を流れる景色の速さがほぼ一定になる。
 */
export function planLeg(from, to, path) {
  const ends = [[from.lng, from.lat, from.alt], ...(path?.length > 2 ? path.slice(1, -1) : []), [to.lng, to.lat, to.alt]];
  const { points, total } = resample(ends, FRAMES);
  const cruise = Math.max(clamp(total * 0.2, 900, 420000), Math.min(from.range, to.range));
  const sigma = clamp(((cruise * 0.55) / Math.max(total, 1)) * FRAMES, 4, FRAMES / 7);
  const track = [0, 1, 2].map((k) => smooth(points.map((p) => p[k]), sigma));
  const trackAt = (x) => {
    const i = Math.min(FRAMES - 1, Math.floor(x));
    return track.map((c) => mix(c[i], c[i + 1], x - i));
  };

  const climb = (u) => smoother(u / 0.34) * smoother((1 - u) / 0.34);
  const rangeAt = (u) => Math.exp(mix(mix(Math.log(from.range), Math.log(to.range), smoother(u)), Math.log(cruise), climb(u)));
  const speed = Array.from({ length: FRAMES + 1 }, (_, i) => {
    const u = i / FRAMES;
    return rangeAt(u) * smoother(u / 0.22) * smoother((1 - u) / 0.22);
  });
  const progress = [0];
  for (let i = 1; i <= FRAMES; i++) progress.push(progress[i - 1] + (speed[i - 1] + speed[i]) / 2);
  const sum = progress[FRAMES] || 1;

  const cruiseTilt = cruise > 120000 ? 38 : cruise > 30000 ? 52 : 63;
  const ahead = Math.max(3, sigma * 0.8);
  const cams = progress.map((d, i) => {
    const u = i / FRAMES;
    const x = (d / sum) * FRAMES;
    const [lng, lat, alt] = trackAt(x);
    const along = total > 60 ? bearing(trackAt(Math.max(0, x - ahead)), trackAt(Math.min(FRAMES, x + ahead))) : to.heading;
    const toEnd = smoother((u - 0.62) / 0.38);
    const start = from.heading + turn(from.heading, along) * smoother(u / 0.38);
    return {
      lng, lat, alt,
      range: rangeAt(u),
      tilt: mix(mix(from.tilt, to.tilt, smoother(u)), cruiseTilt, climb(u)),
      heading: start + turn(start, to.heading) * toEnd,
      done: x / FRAMES
    };
  });
  for (let i = 1; i <= FRAMES; i++) cams[i].heading = cams[i - 1].heading + turn(cams[i - 1].heading, cams[i].heading);
  smooth(cams.map((c) => c.heading), 14).forEach((h, i) => { cams[i].heading = h; });

  return {
    duration: clamp(5.5 + 2.3 * Math.log(1 + total / 1000), 6, 18),
    at(t) {
      const x = clamp(t, 0, 1) * FRAMES;
      const i = Math.min(FRAMES - 1, Math.floor(x));
      return blend(cams[i], cams[i + 1], x - i);
    }
  };
}

function blend(a, b, t) {
  return {
    lng: mix(a.lng, b.lng, t),
    lat: mix(a.lat, b.lat, t),
    alt: mix(a.alt, b.alt, t),
    range: Math.exp(mix(Math.log(a.range), Math.log(b.range), t)),
    tilt: mix(a.tilt, b.tilt, t),
    heading: a.heading + turn(a.heading, b.heading) * t,
    done: mix(a.done ?? b.done ?? 0, b.done ?? a.done ?? 0, t)
  };
}

/**
 * 旅程の再生。stops[i] = { view }、legPath(i) = stops[i-1] から stops[i] への経路。
 * onChange({ index, flying, playing, ended, progress }) は状態が変わったときと飛行中に呼ばれる。
 */
export function createFlight({ engine, stops, overview, legPath, reducedMotion, onChange }) {
  let cam = overview;
  let index = -1; // -1 は全体俯瞰
  let phase = null; // { type: 'fly' | 'hold', plan, start, elapsed, along }
  let playing = false;
  let frame = 0;
  let last = 0;
  let resume = null; // 手動操作した視点から予定の軌道へ戻す補間
  let finale = false;

  const emit = () => onChange({
    index,
    playing,
    flying: phase?.type === 'fly',
    along: phase?.type === 'fly' && phase.along,
    ended: finale && !phase,
    progress: phase?.type === 'fly' ? cam.done || 0 : 1
  });

  function show(next) {
    cam = next;
    engine.setCamera(cam);
  }

  function flyTo(nextIndex, { path = null, target = stops[nextIndex].view } = {}) {
    finale = nextIndex < 0;
    index = nextIndex;
    resume = null;
    if (reducedMotion) {
      show({ ...target, done: 1 });
      phase = nextIndex < 0 ? null : { type: 'hold', elapsed: 0, start: target.heading };
    } else {
      phase = { type: 'fly', plan: planLeg(cam, target, path), elapsed: 0, along: Boolean(path) };
    }
    emit();
  }

  function advance() {
    if (index + 1 < stops.length && !finale) flyTo(index + 1, { path: index >= 0 ? legPath(index + 1) : null });
    else if (!finale) flyTo(-1, { target: overview });
    else { phase = null; playing = false; emit(); }
  }

  function tick(now) {
    frame = 0;
    if (!playing) return;
    const dt = Math.min(0.1, (now - last) / 1000); // 読み込みで止まっても場面を飛ばさない
    last = now;
    if (!phase) advance();
    if (phase) {
      phase.elapsed += dt;
      let next = cam;
      if (phase.type === 'fly') {
        next = phase.plan.at(phase.elapsed / phase.plan.duration);
      } else if (!reducedMotion) {
        const t = phase.elapsed;
        const ramp = t < 2 ? (t * t) / 4 : t - 1;
        next = { ...stops[index].view, heading: phase.start + ramp * ORBIT_DEG_PER_S, done: 1 };
      }
      if (resume) {
        resume.elapsed += dt;
        const k = smoother(resume.elapsed / RESUME_BLEND_S);
        next = blend(resume.from, next, k);
        if (k >= 1) resume = null;
      }
      if (!reducedMotion) show(next);
      if (phase.type === 'fly') {
        emit();
        if (phase.elapsed >= phase.plan.duration) {
          phase = finale ? null : { type: 'hold', elapsed: 0, start: cam.heading };
          if (finale) playing = false;
          emit();
        }
      } else if (phase.elapsed >= HOLD_S) {
        advance();
      }
    }
    if (playing) frame = requestAnimationFrame(tick);
  }

  function play() {
    if (playing) return;
    playing = true;
    if (finale && !phase) { finale = false; index = -1; }
    const now = engine.getCamera();
    if (phase && !reducedMotion && now) resume = { from: { ...now, done: cam.done }, elapsed: 0 };
    else if (now) cam = { ...now, done: 0 };
    last = performance.now();
    emit();
    frame ||= requestAnimationFrame(tick);
  }

  function pause() {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(frame);
    frame = 0;
    emit();
  }

  /** 隣の地点へは道のりをたどり、離れた地点へは直接飛ぶ */
  function goTo(nextIndex) {
    const i = clamp(nextIndex, 0, stops.length - 1);
    const parked = !phase || phase.type === 'hold';
    const path = parked && i === index + 1 && index >= 0 ? legPath(i)
      : parked && i === index - 1 ? legPath(index)?.slice().reverse()
        : null;
    const now = engine.getCamera();
    if (now) cam = { ...now, done: 0 };
    playing = true;
    last = performance.now();
    flyTo(i, { path });
    frame ||= requestAnimationFrame(tick);
  }

  return {
    play, pause, goTo,
    toggle: () => (playing ? pause() : play()),
    next: () => goTo(finale ? 0 : index + 1),
    prev: () => goTo(finale ? stops.length - 1 : index - 1),
    get playing() { return playing; }
  };
}

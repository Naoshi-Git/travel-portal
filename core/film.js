/* ==========================================================================
   Travel Portal Core — 空撮フィルムのカメラ軌道
   全行程を1本の連続した軌道として先に計算する（描画エンジンには依存しない）。
   旋回の回転は、到着前から始まり次の区間に入っても続くので、途中で止まらない。
   カメラは { lng, lat, alt, range, tilt, heading, roll }
   （注視点・距離m・傾き・方位・機体の傾き）で表す。
   ========================================================================== */

import { bearing, clamp, distanceM, mix, smoother, turn } from './geo.js';

const FPS = 30;
const ORBIT_DEG_PER_S = 12.5;
const MIN_SWEEP = 130;      // 1地点で少なくともこれだけ回り込む
const ENTRY_WIDTH = 2.3;    // 旋回に入るときの距離（最接近時の何倍か）
const EXIT_WIDTH = 1.9;
const MAX_BANK = 7;

/* 移動の引き具合。高く引いて出発地と目的地をひと目に収めてから、次へ降りる */
const PULL = 1.15;          // 区間の長さの何倍まで引くか
const PULL_MIN = 1500;      // すぐ隣の地点でも、ここまでは引く
const PULL_MAX = 2600000;
const ZOOM_RATE = 1.35;     // 引く・寄る速さの上限（1秒で e の何乗倍か）
const CLIMB = 0.42;         // 移動時間のうち、引くのに使う割合（寄るのも同じ）

const DEG_M = 111195;
const key = ['lng', 'lat', 'alt', 'range', 'tilt', 'heading', 'roll'];

/** 立ち上がりと収まりが滑らかで、あいだは一定の速さで進む 0→1 */
function cruiseEase(t, e = 0.28) {
  const x = clamp(t, 0, 1);
  const v = 1 / (1 - e);
  return x < e ? (v * x * x) / (2 * e) : x > 1 - e ? 1 - (v * (1 - x) ** 2) / (2 * e) : v * (x - e / 2);
}

/** 距離 length を、近さ a から b へ移るときの引き方 */
function pullBack(length, a, b) {
  const peak = Math.max(clamp(length * PULL, PULL_MIN, PULL_MAX), Math.max(a, b) * 1.5);
  const climb = Math.log(peak / Math.min(a, b));
  return {
    peak,
    tilt: clamp(62 - 9 * Math.log10(peak / 1000), 30, 58), // 高いほど見下ろして、位置関係を見せる
    seconds: (climb * 1.39) / (ZOOM_RATE * CLIMB)
  };
}

/** 時系列をならす（sigma は標本数）。両端は端の値で延長する */
function gaussian(values, sigma) {
  const reach = Math.ceil(sigma * 3);
  const w = Array.from({ length: 2 * reach + 1 }, (_, i) => Math.exp(-0.5 * ((i - reach) / sigma) ** 2));
  const total = w.reduce((a, b) => a + b, 0);
  const last = values.length - 1;
  return values.map((_, i) => {
    let sum = 0;
    for (let k = -reach; k <= reach; k++) sum += values[clamp(i + k, 0, last)] * w[k + reach];
    return sum / total;
  });
}

/** 経路を等間隔の点に直し、大きくならして弓なりの膨らみを足す */
function flightTrack(path, bowSide, n = 240) {
  const acc = [0];
  for (let i = 1; i < path.length; i++) acc.push(acc[i - 1] + distanceM(path[i - 1], path[i]));
  const total = acc.at(-1);
  let j = 0;
  const raw = Array.from({ length: n + 1 }, (_, i) => {
    const d = (total * i) / n;
    while (j < path.length - 2 && acc[j + 1] < d) j++;
    const t = acc[j + 1] > acc[j] ? clamp((d - acc[j]) / (acc[j + 1] - acc[j]), 0, 1) : 0;
    return [0, 1, 2].map((k) => mix(path[j][k] || 0, path[j + 1][k] || 0, t));
  });
  const [a, b] = [raw[0], raw[n]];
  const smooth = [0, 1, 2].map((k) => {
    // 端点を動かさないよう、両端を結ぶ直線からのずれだけをならす
    const residual = raw.map((p, i) => p[k] - mix(a[k], b[k], i / n));
    return gaussian(residual, n / 11).map((v, i) => mix(a[k], b[k], i / n) + v * smoother(Math.min(i, n - i) / (n * 0.12)));
  });
  const direct = distanceM(a, b);
  const angle = ((bearing(a, b) + 90 * bowSide) * Math.PI) / 180;
  const cos = Math.max(0.2, Math.cos((a[1] * Math.PI) / 180));
  return Array.from({ length: n + 1 }, (_, i) => {
    const bow = Math.sin((Math.PI * i) / n) ** 2 * Math.min(direct * 0.09, 60000);
    return [
      smooth[0][i] + (Math.sin(angle) * bow) / (DEG_M * cos),
      smooth[1][i] + (Math.cos(angle) * bow) / DEG_M,
      smooth[2][i]
    ];
  });
}

function sampleTrack(track, s) {
  const x = clamp(s, 0, 1) * (track.length - 1);
  const i = Math.min(track.length - 2, Math.floor(x));
  return [0, 1, 2].map((k) => mix(track[i][k], track[i + 1][k], x - i));
}

const headingAt = (track, s, look = 0.16) => bearing(sampleTrack(track, Math.max(0, s - look)), sampleTrack(track, Math.min(1, s + look)));

/** 高く飛ぶほど速く進める割り付け。rangeAt(u) に比例した速さで 0→1 を進む */
function progressTable(rangeAt, steps, easeIn, easeOut) {
  const speed = (u) => rangeAt(u) * smoother(u / easeIn) * smoother((1 - u) / easeOut);
  const acc = [0];
  for (let i = 1; i <= steps; i++) acc.push(acc[i - 1] + speed((i - 0.5) / steps));
  return acc.map((v) => v / acc[steps]);
}

/**
 * stops: [{ lng, lat, alt, range, tilt }] / paths[i]: stops[i-1]→stops[i] の経路
 * opening: 映像の始まりの視点（日本全国など） / region: 地域全体を見渡す視点
 */
export function composeFilm({ stops, paths, opening, region }) {
  const out = Object.fromEntries(key.map((k) => [k, []]));
  const chapters = [];
  const push = (c) => { for (const k of key) out[k].push(c[k] ?? 0); };
  const now = () => out.lng.length;

  const point = (s) => [s.lng, s.lat, s.alt];
  const tracks = [];
  stops.forEach((s, i) => {
    if (i) tracks[i] = flightTrack(paths[i]?.length > 1 ? [point(stops[i - 1]), ...paths[i].slice(1, -1), point(s)] : [point(stops[i - 1]), point(s)], i % 2 ? 1 : -1);
  });

  // 到着方位から出発方位まで、どちら回りで何度回るかを決める
  const approachFrom = stops.length > 1 && distanceM(point(stops[0]), point(stops[1])) > 1 ? bearing(point(stops[1]), point(stops[0])) + 65 : 30;
  const turns = stops.map((_, i) => {
    const arrive = i ? headingAt(tracks[i], 1) : approachFrom;
    const depart = i + 1 < stops.length ? headingAt(tracks[i + 1], 0) : arrive + 200;
    const cw = (((depart - arrive) % 360) + 360) % 360;
    const sweep = [cw, cw - 360].filter((d) => Math.abs(d) >= MIN_SWEEP).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
    return { arrive, sweep, seconds: Math.abs(sweep) / ORBIT_DEG_PER_S + 3 };
  });
  const LEAD = 3.4; // 区間の終わり・始まりに重ねる旋回の秒数

  /* 向きの変化量。旋回は角速度を滑らかに立ち上げ、区間をまたいで足し合わせる */
  const sweepPart = (i, t) => {
    const { sweep, seconds } = turns[i];
    return sweep * cruiseEase(t / seconds);
  };

  /* ---- 冒頭：広い空から降りて、最初の地点へ低く滑り込む ---- */
  {
    const first = stops[0];
    const from = ((approachFrom + 180) * Math.PI) / 180;
    const glide = 32000;
    const gate = [first.lng + (Math.sin(from) * glide) / (DEG_M * Math.cos((first.lat * Math.PI) / 180)), first.lat + (Math.cos(from) * glide) / DEG_M, first.alt];
    const start = [opening.lng, opening.lat, 0];
    const seconds = 11 + 9;
    const n = Math.round(seconds * FPS);
    const cut = 11 / seconds;
    const gateRange = 21000;
    const end = first.range * ENTRY_WIDTH;
    const rangeAt = (u) => Math.exp(mix(mix(Math.log(opening.range), Math.log(gateRange), smoother(u / (cut * 1.12))), Math.log(end), smoother((u - cut * 0.92) / (1 - cut * 0.92))));
    const highRange = (v) => rangeAt(v * cut);
    const lowRange = (v) => rangeAt(cut + v * (1 - cut));
    const N = 300;
    const high = progressTable(highRange, N, 0.35, 0.001);
    const low = progressTable(lowRange, N, 0.001, 0.4);
    const at = (table, v) => { const x = clamp(v, 0, 1) * N; const i = Math.min(N - 1, Math.floor(x)); return mix(table[i], table[i + 1], x - i); };
    const inner = flightTrack([gate, point(first)], 1);
    const spinFrom = approachFrom + turn(approachFrom, 0); // 真北から始める
    chapters.push({ kind: 'opening', index: -1, start: 0 });
    for (let f = 0; f < n; f++) {
      const u = f / n;
      const p = u < cut ? sampleTrack([start, gate], at(high, u / cut)) : sampleTrack(inner, at(low, (u - cut) / (1 - cut)));
      const lead = Math.max(0, f / FPS - (seconds - LEAD));
      push({
        lng: p[0], lat: p[1], alt: p[2],
        range: rangeAt(u),
        tilt: mix(opening.tilt, 71, smoother((u - 0.12) / 0.62)) + (first.tilt - 71) * smoother((u - 0.78) / 0.22),
        heading: mix(spinFrom, approachFrom, smoother((u - 0.05) / 0.6)) + sweepPart(0, lead)
      });
    }
  }

  /* ---- 各地点：らせん状に寄って旋回し、広がりながら離れる ---- */
  stops.forEach((s, i) => {
    const { seconds } = turns[i];
    const hold = Math.max(5, seconds - 2 * LEAD);
    const base = out.heading.at(-1) - sweepPart(i, LEAD);
    const chapter = { kind: 'stop', index: i, start: now() / FPS };
    chapters.push(chapter);
    const n = Math.round(hold * FPS);
    for (let f = 0; f < n; f++) {
      const u = f / n;
      const width = u < 0.5 ? mix(ENTRY_WIDTH, 1, smoother(u / 0.5)) : mix(1, EXIT_WIDTH, smoother((u - 0.5) / 0.5));
      push({
        ...s,
        range: s.range * width,
        tilt: s.tilt + 5 * Math.sin(Math.PI * u) - 1,
        heading: base + sweepPart(i, LEAD + f / FPS)
      });
    }
    chapter.middle = chapter.start + hold / 2;
    chapter.end = now() / FPS;

    /* 次の地点へ：旋回の出口から高く引き、弧を描いて次の旋回へ降りる */
    const next = stops[i + 1];
    if (!next) return;
    const track = tracks[i + 1];
    const length = distanceM(track[0], track.at(-1));
    const a = s.range * EXIT_WIDTH;
    const b = next.range * ENTRY_WIDTH;
    const pull = pullBack(length, a, b);
    // 高く引いているので、道の曲がりは追わずに出発の向きから到着の向きへ回す
    const bend = turn(headingAt(track, 0), headingAt(track, 1));
    const time = clamp(pull.seconds, 7.5, 20) + Math.max(0, Math.abs(bend) - 60) / 22; // 大きく曲がる区間は、そのぶん時間をかける
    const m = Math.round(time * FPS);
    const rise = (u) => cruiseEase(u / CLIMB) * cruiseEase((1 - u) / CLIMB);
    const rangeAt = (u) => Math.exp(mix(mix(Math.log(a), Math.log(b), smoother(u)), Math.log(pull.peak), rise(u)));
    const table = progressTable(rangeAt, m, 0.3, 0.3);
    const origin = out.heading.at(-1) - sweepPart(i, LEAD + hold); // この旋回を始める前の向き
    chapters.push({ kind: 'leg', index: i + 1, start: chapter.end });
    for (let f = 0; f < m; f++) {
      const u = f / m;
      const p = sampleTrack(track, table[f]);
      push({
        lng: p[0], lat: p[1], alt: p[2],
        range: rangeAt(u),
        tilt: mix(mix(s.tilt - 1, next.tilt - 1, smoother(u)), pull.tilt, rise(u)),
        heading: origin + sweepPart(i, LEAD + hold + f / FPS) + bend * cruiseEase(u) + sweepPart(i + 1, f / FPS - (time - LEAD))
      });
    }
  });

  /* ---- 結び：高く引いて、旅した地域の全景で終える ---- */
  {
    const from = Object.fromEntries(key.map((k) => [k, out[k].at(-1)]));
    const n = 12 * FPS;
    const rate = turns.at(-1).sweep > 0 ? 1 : -1;
    const rangeAt = (u) => Math.exp(mix(Math.log(from.range), Math.log(region.range), smoother(u)));
    const table = progressTable(rangeAt, n, 0.3, 0.3);
    chapters.push({ kind: 'closing', index: -1, start: now() / FPS });
    for (let f = 0; f <= n; f++) {
      const u = f / n;
      const e = smoother(u);
      const pan = table[f];
      push({
        lng: mix(from.lng, region.lng, pan),
        lat: mix(from.lat, region.lat, pan),
        alt: mix(from.alt, region.alt || 0, pan),
        range: rangeAt(u),
        tilt: mix(from.tilt, region.tilt, e),
        heading: from.heading + rate * (ORBIT_DEG_PER_S * 0.75 * (f / FPS)) * (1 - 0.5 * u)
      });
    }
  }

  /* ---- 継ぎ目を丸め、曲がる速さに応じて機体を傾ける ---- */
  const logRange = gaussian(out.range.map(Math.log), FPS * 0.55);
  out.range = logRange.map(Math.exp);
  for (const k of ['lng', 'lat', 'alt', 'tilt', 'heading']) out[k] = gaussian(out[k], FPS * (k === 'heading' ? 0.7 : 0.55));
  const rate = out.heading.map((h, i) => (out.heading[Math.min(i + 1, out.heading.length - 1)] - h) * FPS);
  out.roll = gaussian(rate.map((r, i) => clamp(r * 0.42, -MAX_BANK, MAX_BANK) * smoother((out.tilt[i] - 25) / 30)), FPS * 0.9);

  const count = now();
  const duration = (count - 1) / FPS;
  return {
    duration,
    chapters,
    at(t) {
      const x = clamp(t * FPS, 0, count - 1);
      const i = Math.min(count - 2, Math.floor(x));
      return Object.fromEntries(key.map((k) => [k, mix(out[k][i], out[k][i + 1], x - i)]));
    },
    chapterAt(t) {
      let c = chapters[0];
      for (const x of chapters) if (x.start <= t) c = x;
      return c;
    },
    stop: (i) => chapters.find((c) => c.kind === 'stop' && c.index === i)
  };
}

export function blendCamera(a, b, t, headingT = t) {
  const c = Object.fromEntries(key.map((k) => [k, mix(a[k] ?? 0, b[k] ?? 0, t)]));
  c.range = Math.exp(mix(Math.log(a.range), Math.log(b.range), t));
  c.heading = b.heading + turn(b.heading, a.heading) * (1 - headingT);
  return c;
}

/** 今の視点から離れた場所へ移る軌道。いったん上がって景色を見せてから降りる */
export function hop(from, to) {
  const a = [from.lng, from.lat];
  const b = [to.lng, to.lat];
  const length = distanceM(a, b);
  // 広い景色から降りるだけのときは、余分に引かない
  const peak = Math.max(Math.min(length * PULL, 6000000), Math.min(from.range, to.range));
  const lift = (u) => cruiseEase(u / 0.45) * cruiseEase((1 - u) / 0.5);
  const over = peak > Math.max(from.range, to.range) * 1.2 ? pullBack(length, from.range, to.range).tilt : null;
  const rangeAt = (u) => Math.exp(mix(mix(Math.log(from.range), Math.log(to.range), smoother(u)), Math.log(Math.max(peak, Math.sqrt(from.range * to.range))), lift(u)));
  const N = 240;
  const table = progressTable(rangeAt, N, 0.3, 0.35);
  return {
    seconds: Math.max(
      clamp(1.9 * Math.log(Math.max(peak, from.range, to.range) / Math.min(from.range, to.range)), 4.5, 15),
      Math.abs(turn(from.heading, to.heading)) / 15 // 大きく向きを変えるときはゆっくり
    ),
    at(u) {
      const x = clamp(u, 0, 1) * N;
      const i = Math.min(N - 1, Math.floor(x));
      const s = mix(table[i], table[i + 1], x - i);
      const c = blendCamera(from, to, smoother(u));
      return { ...c, lng: mix(a[0], b[0], s), lat: mix(a[1], b[1], s), alt: mix(from.alt || 0, to.alt, s), range: rangeAt(u), tilt: over === null ? c.tilt : mix(c.tilt, over, lift(u)), roll: mix(from.roll || 0, to.roll, u) };
    }
  };
}

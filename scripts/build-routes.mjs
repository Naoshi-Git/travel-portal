#!/usr/bin/env node
// 予定表の区間ごとに移動経路と標高を求め、trips/<id>/route.json に書き出す。
// 予定や地点の座標を変えたときだけ手元で実行する（閲覧時に経路 API は呼ばない）。
//   node scripts/build-routes.mjs [trip-id ...]
// 道路: OSRM 公開サーバー（© OpenStreetMap contributors, ODbL） / 標高: AWS Terrain Tiles
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { allLegs } from '../core/itinerary.js';
import { distanceM, greatCircle } from '../core/geo.js';

const ROOT = resolve(import.meta.dirname, '..');
const LOCAL_KM = 60; // この距離までは列車・徒歩でも道路形状で近似する
const DEM_ZOOM = 12;
const round = (v, d) => Number(v.toFixed(d));

async function get(url, tries = 6) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
      throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      if (i >= tries) throw new Error(`${new URL(url).host}: ${err.message}`);
      await new Promise((r) => setTimeout(r, 600 * i));
    }
  }
}

function decodePng(buf) {
  let off = 8;
  let width = 0;
  let channels = 3;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    if (type === 'IHDR') { width = buf.readUInt32BE(off + 8); channels = buf[off + 17] === 6 ? 4 : 3; }
    if (type === 'IDAT') idat.push(buf.subarray(off + 8, off + 8 + len));
    off += len + 12;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const out = Buffer.alloc(stride * width);
  for (let y = 0; y < width; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? out[y * stride + x - channels] : 0;
      const b = y ? out[(y - 1) * stride + x] : 0;
      const c = x >= channels && y ? out[(y - 1) * stride + x - channels] : 0;
      const p = a + b - c;
      const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c;
      out[y * stride + x] = raw[y * (stride + 1) + 1 + x] + [0, a, b, (a + b) >> 1, paeth][filter];
    }
  }
  return (px, py) => { const i = py * stride + px * channels; return out[i] * 256 + out[i + 1] + out[i + 2] / 256 - 32768; };
}

const tiles = new Map();
async function elevation([lng, lat]) {
  const n = 2 ** DEM_ZOOM;
  const s = Math.sin((lat * Math.PI) / 180);
  const x = ((lng + 180) / 360) * n;
  const y = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n;
  const key = `${DEM_ZOOM}/${Math.floor(x)}/${Math.floor(y)}`;
  if (!tiles.has(key)) {
    tiles.set(key, get(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${key}.png`)
      .then(async (r) => decodePng(Buffer.from(await r.arrayBuffer()))));
  }
  return Math.max(0, (await tiles.get(key))(Math.floor((x % 1) * 256), Math.floor((y % 1) * 256)));
}

/** Douglas–Peucker。tol はメートル */
function simplify(path, tol) {
  const keep = new Uint8Array(path.length);
  keep[0] = keep[path.length - 1] = 1;
  const stack = [[0, path.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop();
    const k = Math.cos((path[i][1] * Math.PI) / 180) * 111320;
    const [ax, ay, bx, by] = [path[i][0] * k, path[i][1] * 110574, path[j][0] * k, path[j][1] * 110574];
    const len2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
    let best = tol;
    let at = -1;
    for (let m = i + 1; m < j; m++) {
      const [px, py] = [path[m][0] * k, path[m][1] * 110574];
      const t = Math.min(1, Math.max(0, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / len2));
      const d = Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay));
      if (d > best) { best = d; at = m; }
    }
    if (at > 0) { keep[at] = 1; stack.push([i, at], [at, j]); }
  }
  return path.filter((_, i) => keep[i]);
}

async function roadPath(a, b) {
  const url = `https://router.project-osrm.org/route/v1/driving/${a.join(',')};${b.join(',')}?overview=full&geometries=geojson`;
  const json = await (await get(url)).json();
  if (json.code !== 'Ok') throw new Error(`OSRM: ${json.code}`);
  return json.routes[0].geometry.coordinates;
}

async function buildTrip(id) {
  const trip = JSON.parse(await readFile(join(ROOT, 'trips', id, 'data.json'), 'utf8'));
  const legs = {};
  for (const { key, from, to, mode } of allLegs(trip)) {
    const a = [from.lng, from.lat];
    const b = [to.lng, to.lat];
    const direct = distanceM(a, b) / 1000;
    const road = mode === 'car' || mode === 'bus' || (mode !== 'flight' && direct <= LOCAL_KM);
    let path = road ? [a, ...(await roadPath(a, b)), b] : greatCircle(a, b);
    if (road) path = simplify(path, Math.min(150, Math.max(4, direct * 0.3)));
    path = await Promise.all(path.map(async (p) => [round(p[0], 5), round(p[1], 5), Math.round(await elevation(p))]));
    legs[key] = { road, path };
    console.log(`${id}  ${key}  ${road ? '道路' : '直線'}  ${path.length}点`);
  }
  const spots = Object.fromEntries(await Promise.all(trip.spots.map(async (s) => [s.id, Math.round(await elevation([s.lng, s.lat]))])));
  const body = Object.entries(legs).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n');
  await writeFile(
    join(ROOT, 'trips', id, 'route.json'),
    `{\n  "attribution": "© OpenStreetMap contributors",\n  "elevations": ${JSON.stringify(spots)},\n  "legs": {\n${body}\n  }\n}\n`
  );
}

const ids = process.argv.slice(2);
const all = JSON.parse(await readFile(join(ROOT, 'trips/manifest.json'), 'utf8')).trips.map((t) => t.id);
for (const id of ids.length ? ids : all) await buildTrip(id);

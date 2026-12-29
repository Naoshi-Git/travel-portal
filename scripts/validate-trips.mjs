#!/usr/bin/env node
/**
 * Travel Portal Validator
 * - Validates trips/manifest.json, every registered trip, and trips/_template/data.json
 * - Checks spotId / guideChapterId referential integrity, enum values & coordinate bounds
 * - Checks that no local asset references use root-relative ("/") paths (HTML/CSS/JS)
 * - Checks that every referenced local asset & SW CORE_ASSETS file exists
 * - Checks JPEG photos for stray EXIF GPS tags
 * - Scans public repo text files using generic privacy/secret patterns
 *   (Optional custom denylist can be supplied via TP_EXTRA_DENYLIST_FILE env var)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { allLegs } from '../core/itinerary.js';
import { AMBIENCES } from '../core/sound.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const warnings = [];

const fail = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

const readText = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

function walkFiles(dir, ignoreDirs = new Set(['.git', 'node_modules', '.playwright-mcp', '_site'])) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignoreDirs.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, ignoreDirs));
    else out.push(path.relative(ROOT, full));
  }
  return out;
}

function isLocalRef(url) {
  if (!url || typeof url !== 'string') return false;
  if (/^(https?:|mailto:|tel:|comgooglemaps:|data:|#)/i.test(url)) return false;
  return true;
}

function checkLocalPath(val, context) {
  if (!isLocalRef(val)) return null;
  if (val.startsWith('/')) {
    fail(`[ROOT-PATH] ${context}: "${val}" must use ./ relative path`);
    return null;
  }
  const clean = val.split('?')[0].split('#')[0];
  if (!clean || clean === './') return null;
  if (!clean.startsWith('./')) {
    warn(`[REL-PATH] ${context}: "${val}" does not start with ./`);
  }
  const resolved = path.normalize(clean);
  if (!exists(resolved)) {
    fail(`[MISSING] ${context}: "${val}" -> ${resolved} does not exist`);
    return null;
  }
  return resolved.replaceAll(path.sep, '/');
}

function checkLatLng(pair, context, { isGsi = false } = {}) {
  if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[0] !== 'number' || typeof pair[1] !== 'number') {
    fail(`[COORDS] ${context}: expected [lat, lng] pair`);
    return;
  }
  const [lat, lng] = pair;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    fail(`[COORDS] ${context}: out of range [lat, lng] (${lat}, ${lng})`);
  } else if (isGsi && (lat < 24 || lat > 46 || lng < 122 || lng > 146)) {
    fail(`[COORDS] ${context}: Japan GSI coordinate outside Japan bounds (${lat}, ${lng})`);
  }
}

function checkLngLat(pair, context, { isGsi = false } = {}) {
  if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[0] !== 'number' || typeof pair[1] !== 'number') {
    fail(`[COORDS] ${context}: expected [lng, lat] pair`);
    return;
  }
  const [lng, lat] = pair;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    fail(`[COORDS] ${context}: out of range [lng, lat] (${lng}, ${lat})`);
  } else if (isGsi && (lat < 24 || lat > 46 || lng < 122 || lng > 146)) {
    fail(`[COORDS] ${context}: Japan GSI [lng, lat] outside Japan bounds (${lng}, ${lat})`);
  }
}

function hasJpegExifGps(fileRel) {
  const buf = fs.readFileSync(path.join(ROOT, fileRel));
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return false;
  let off = 2;
  while (off + 4 < buf.length && buf[off] === 0xff) {
    const marker = buf[off + 1];
    if (marker === 0xda || marker === 0xd9) break;
    const len = buf.readUInt16BE(off + 2);
    if (marker === 0xe1 && off + 10 < buf.length) {
      const seg = buf.subarray(off + 4, off + 2 + len);
      if (seg.subarray(0, 6).toString('ascii') === 'Exif\0\0') {
        const text = seg.toString('latin1');
        // Check TIFF GPSInfo IFD pointer tag (0x8825) or ASCII GPS tag markers
        const hasGpsBytes = seg.includes(Buffer.from([0x88, 0x25])) || seg.includes(Buffer.from([0x25, 0x88]));
        if (hasGpsBytes || /GPSLatitude|GPSLongitude/.test(text)) return true;
      }
    }
    off += 2 + len;
  }
  return false;
}

function validateTripData(data, relPath, { isTemplate = false, manifestEntry = null } = {}) {
  const ctx = relPath;
  const requiredTop = ['id', 'meta', 'home', 'spots', 'plan', 'map', 'credits'];
  for (const k of requiredTop) {
    if (!(k in data)) fail(`[SCHEMA] ${ctx}: missing top-level key "${k}"`);
  }
  if (!data.meta?.brand || !data.meta?.pageTitle || !data.meta?.dateRange) {
    fail(`[SCHEMA] ${ctx}: meta requires brand, pageTitle, dateRange`);
  }
  if (data.map?.tilePreset && !['gsi', 'international'].includes(data.map.tilePreset)) {
    fail(`[SCHEMA] ${ctx}: invalid map.tilePreset "${data.map.tilePreset}"`);
  }
  if (!Array.isArray(data.spots) || data.spots.length === 0) {
    fail(`[SCHEMA] ${ctx}: spots must be a non-empty array`);
    return;
  }

  const isGsiMap = data.map?.tilePreset === 'gsi';
  const referencedPhotos = new Set();
  const trackPhoto = (val, fieldCtx) => {
    const resolved = checkLocalPath(val, fieldCtx);
    if (resolved) referencedPhotos.add(resolved);
  };

  const spotIds = new Set();
  const chapterIds = new Set((data.guide?.viewer?.chapters || []).map((c) => c.id));

  for (const s of data.spots) {
    if (!s.id || !s.name || !s.shortName) fail(`[SCHEMA] ${ctx}: spot missing id/name/shortName`);
    if (spotIds.has(s.id)) fail(`[DUP-ID] ${ctx}: duplicate spot id "${s.id}"`);
    spotIds.add(s.id);
    checkLatLng([s.lat, s.lng], `${ctx}#spot:${s.id}`, { isGsi: isGsiMap });
    trackPhoto(s.photo, `${ctx}#spot:${s.id}.photo`);
    if (s.guideChapterId && chapterIds.size > 0 && !chapterIds.has(s.guideChapterId)) {
      fail(`[REF] ${ctx}: spot "${s.id}" references unknown guideChapterId "${s.guideChapterId}"`);
    }
  }

  for (const sl of data.home?.heroSlides || []) {
    if (sl.spotId && !spotIds.has(sl.spotId)) fail(`[REF] ${ctx}: heroSlide references unknown spotId "${sl.spotId}"`);
    trackPhoto(sl.photo, `${ctx}#heroSlide.photo`);
  }
  for (const m of data.home?.mosaic || []) {
    if (!spotIds.has(m.spotId)) fail(`[REF] ${ctx}: home.mosaic references unknown spotId "${m.spotId}"`);
  }
  if (data.home?.stay) {
    trackPhoto(data.home.stay.photo, `${ctx}#home.stay.photo`);
    if (data.home.stay.spotId && !spotIds.has(data.home.stay.spotId)) {
      fail(`[REF] ${ctx}: home.stay references unknown spotId "${data.home.stay.spotId}"`);
    }
  }
  for (const st of data.home?.stays || []) {
    trackPhoto(st.photo, `${ctx}#home.stays:${st.city || 'item'}.photo`);
    if (st.spotId && !spotIds.has(st.spotId)) {
      fail(`[REF] ${ctx}: home.stays "${st.city}" references unknown spotId "${st.spotId}"`);
    }
  }

  const TRANSIT_MODES = new Set(['car', 'train', 'bus', 'flight', 'walk', 'ferry', 'highway', 'rest', 'branch', 'clock', 'warn']);
  const dayIds = new Set();
  for (const d of data.plan?.days || []) {
    if (!d.id || !d.label) fail(`[SCHEMA] ${ctx}: plan day missing id/label`);
    if (dayIds.has(d.id)) fail(`[DUP-ID] ${ctx}: duplicate plan day id "${d.id}"`);
    dayIds.add(d.id);
    const stopLists = Array.isArray(d.courses) && d.courses.length
      ? d.courses.flatMap((c) => c.stops || [])
      : (d.stops || []);
    for (const st of stopLists) {
      if (st.spotId && !spotIds.has(st.spotId)) {
        fail(`[REF] ${ctx}: plan day "${d.id}" stop "${st.title}" references unknown spotId "${st.spotId}"`);
      }
      if (st.nextTransit !== null && st.nextTransit !== undefined) {
        if (typeof st.nextTransit === 'string') {
          if (!st.nextTransit.trim()) fail(`[SCHEMA] ${ctx}: plan day "${d.id}" stop "${st.title}" has empty nextTransit`);
        } else if (Array.isArray(st.nextTransit)) {
          st.nextTransit.forEach((step, idx) => {
            if (typeof step === 'string') {
              if (!step.trim()) fail(`[SCHEMA] ${ctx}: plan day "${d.id}" stop "${st.title}" nextTransit[${idx}] is empty`);
            } else if (step && typeof step === 'object') {
              if (typeof step.text !== 'string' || !step.text.trim()) {
                fail(`[SCHEMA] ${ctx}: plan day "${d.id}" stop "${st.title}" nextTransit[${idx}].text must be non-empty string`);
              }
              if (step.mode !== undefined && !TRANSIT_MODES.has(step.mode)) {
                fail(`[SCHEMA] ${ctx}: plan day "${d.id}" stop "${st.title}" nextTransit[${idx}].mode invalid "${step.mode}"`);
              }
              if (step.tone !== undefined && !['warn', 'default'].includes(step.tone)) {
                fail(`[SCHEMA] ${ctx}: plan day "${d.id}" stop "${st.title}" nextTransit[${idx}].tone invalid "${step.tone}"`);
              }
            } else {
              fail(`[SCHEMA] ${ctx}: plan day "${d.id}" stop "${st.title}" nextTransit[${idx}] must be string or object`);
            }
          });
        } else {
          fail(`[SCHEMA] ${ctx}: plan day "${d.id}" stop "${st.title}" nextTransit must be string, array, or null`);
        }
      }
    }
  }

  if (data.map?.center) checkLatLng(data.map.center, `${ctx}#map.center`, { isGsi: isGsiMap });
  if (Array.isArray(data.map?.routeCoords) && data.map.routeCoords.length > 0) {
    const segs = Array.isArray(data.map.routeCoords[0]?.[0]) ? data.map.routeCoords : [data.map.routeCoords];
    segs.forEach((seg, si) => seg.forEach((pt, pi) => checkLatLng(pt, `${ctx}#map.routeCoords[${si}][${pi}]`, { isGsi: isGsiMap })));
  }

  for (const r of data.guide?.matrix?.rows || []) {
    if (r.spotId && !spotIds.has(r.spotId)) {
      fail(`[REF] ${ctx}: guide.matrix row "${r.name}" references unknown spotId "${r.spotId}"`);
    }
  }
  for (const card of data.guide?.discoveries || []) {
    trackPhoto(card.photo, `${ctx}#discovery:${card.id}.photo`);
    if (card.spotId && !spotIds.has(card.spotId)) {
      fail(`[REF] ${ctx}: discovery "${card.id}" references unknown spotId "${card.spotId}"`);
    }
  }
  for (const tip of data.guide?.tips || []) {
    for (const lnk of tip.links || []) {
      if (!lnk.label || !lnk.url || !/^(?:https?:|\.\/)/i.test(lnk.url)) {
        fail(`[SCHEMA] ${ctx}: tip "${tip.title}" has invalid link entry`);
      }
    }
  }

  const has3d = Boolean(data.terrain3d);
  if (manifestEntry && Boolean(manifestEntry.has3d) !== has3d) {
    fail(`[MISMATCH] ${ctx}: manifest.has3d (${manifestEntry.has3d}) !== terrain3d presence (${has3d})`);
  }
  if (has3d) {
    const music = data.terrain3d.music;
    if (Array.isArray(music) && music.length) music.forEach((src) => checkLocalPath(src, `${ctx}#terrain3d.music`));
    else fail(`[SCHEMA] ${ctx}: terrain3d.music must be a non-empty array`);
  }
  for (const [spotId, v] of Object.entries(data.terrain3d?.views || {})) {
    const vctx = `${ctx}#terrain3d.views:${spotId}`;
    if (!spotIds.has(spotId)) fail(`[REF] ${vctx}: unknown spotId`);
    if (v.lng !== undefined || v.lat !== undefined) checkLngLat([v.lng, v.lat], vctx, { isGsi: isGsiMap });
    if (v.range !== undefined && !(v.range >= 100 && v.range <= 100000)) fail(`[SCHEMA] ${vctx}: range must be 100–100000 m`);
    if (v.sound !== undefined && !(AMBIENCES.includes(v.sound) && exists(`assets/sounds/${v.sound}.mp3`))) fail(`[SCHEMA] ${vctx}: sound must be one of ${AMBIENCES.join(' / ')}`);
    if (v.tilt !== undefined && !(v.tilt >= 0 && v.tilt <= 80)) fail(`[SCHEMA] ${vctx}: tilt must be 0–80`);
  }

  if (!isTemplate) {
    const routeRel = path.posix.join(path.posix.dirname(relPath), 'route.json');
    if (!exists(routeRel)) warn(`[ROUTE] ${ctx}: route.json がありません（node scripts/build-routes.mjs ${data.id}）`);
    else {
      const route = JSON.parse(readText(routeRel));
      for (const { key, from, to } of allLegs(data)) {
        const pts = route.legs?.[key]?.path;
        const near = (p, s) => p && Math.abs(p[0] - s.lng) < 1e-4 && Math.abs(p[1] - s.lat) < 1e-4;
        if (!pts || !near(pts[0], from) || !near(pts.at(-1), to)) {
          fail(`[ROUTE] ${routeRel}: 区間 ${key} が予定と一致しません（build-routes.mjs を再実行してください）`);
        }
      }
    }
  }

  if (!isTemplate) {
    const tripDir = path.posix.dirname(relPath);
    const themeRel = path.posix.join(tripDir, 'theme.css');
    if (!exists(themeRel)) fail(`[MISSING] ${ctx}: companion theme file missing (${themeRel})`);

    const photosDir = path.join(ROOT, tripDir, 'assets/photos');
    if (fs.existsSync(photosDir)) {
      for (const fname of fs.readdirSync(photosDir)) {
        const photoRel = path.posix.join(tripDir, 'assets/photos', fname);
        if (!fs.statSync(path.join(ROOT, photoRel)).isFile()) continue;
        if (!referencedPhotos.has(photoRel)) {
          warn(`[UNUSED-ASSET] ${photoRel}: not referenced in ${relPath}`);
        }
        if (/\.jpe?g$/i.test(fname) && hasJpegExifGps(photoRel)) {
          fail(`[EXIF-GPS] ${photoRel}: JPEG contains EXIF GPS metadata`);
        }
      }
    }
  }
}

// 1. Validate trips/manifest.json & each trip
const manifestPath = 'trips/manifest.json';
if (!exists(manifestPath)) {
  fail('[MISSING] trips/manifest.json does not exist');
} else {
  const manifest = JSON.parse(readText(manifestPath));
  if (!Array.isArray(manifest.trips) || manifest.trips.length === 0) {
    fail('[SCHEMA] trips/manifest.json: trips must be a non-empty array');
  } else {
    const ids = new Set();
    for (const item of manifest.trips) {
      if (!item.id || !item.title || !item.cover) fail(`[SCHEMA] manifest trip entry invalid: ${JSON.stringify(item)}`);
      if (ids.has(item.id)) fail(`[DUP-ID] manifest duplicate trip id "${item.id}"`);
      ids.add(item.id);
      checkLocalPath(item.cover, `trips/manifest.json#${item.id}.cover`);
      const dataRel = `trips/${item.id}/data.json`;
      if (!exists(dataRel)) fail(`[MISSING] ${dataRel}`);
      else {
        const tripData = JSON.parse(readText(dataRel));
        if (tripData.id !== item.id) fail(`[MISMATCH] ${dataRel}: id "${tripData.id}" !== manifest "${item.id}"`);
        validateTripData(tripData, dataRel, { manifestEntry: item });
      }
    }
    if (!ids.has(manifest.defaultTripId)) {
      fail(`[REF] trips/manifest.json: defaultTripId "${manifest.defaultTripId}" not found in trips`);
    }
  }
}

// 2. Validate template
const tplPath = 'trips/_template/data.json';
if (exists(tplPath)) {
  validateTripData(JSON.parse(readText(tplPath)), tplPath, { isTemplate: true });
} else {
  warn('[MISSING] trips/_template/data.json not found');
}

// 3. Validate manifest.webmanifest & sw.js CORE_ASSETS
if (exists('manifest.webmanifest')) {
  const wm = JSON.parse(readText('manifest.webmanifest'));
  checkLocalPath(wm.start_url, 'manifest.webmanifest#start_url');
  checkLocalPath(wm.scope, 'manifest.webmanifest#scope');
  for (const ic of wm.icons || []) checkLocalPath(ic.src, 'manifest.webmanifest#icon.src');
}
if (exists('sw.js')) {
  const swText = readText('sw.js');
  const m = swText.match(/CORE_ASSETS\s*=\s*\[([\s\S]*?)\]/);
  if (!m) fail('[SCHEMA] sw.js: CORE_ASSETS array not found');
  else {
    const entries = [...m[1].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1]);
    for (const e of entries) checkLocalPath(e, 'sw.js#CORE_ASSETS');
  }
  if (/['"]\/assets\//.test(swText)) fail('[ROOT-PATH] sw.js contains root-relative /assets/ string');
}

// 4. Generic privacy/secret scan (personal denylist loaded only from external env file)
const TEXT_EXT = new Set(['.html', '.css', '.js', '.mjs', '.json', '.webmanifest', '.md', '.svg', '.txt', '.yml', '.yaml']);
const GENERIC_PATTERNS = [
  { name: 'mobile phone', re: /(?:\+?81[\s-]?[789]0|0[789]0)[\s-]?\d{4}[\s-]?\d{4}/ },
  { name: 'email address', re: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/ },
  { name: 'local Unix home path', re: /\/(?:home|Users)\/[A-Za-z0-9._-]+/ },
  { name: 'local Windows user path', re: /[A-Za-z]:\\Users\\[A-Za-z0-9._-]+/ },
  { name: 'API/OAuth/Cloud token', re: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|pk\.eyJ[A-Za-z0-9._-]+|AKIA[0-9A-Z]{16})\b/ },
  { name: 'flight number (major/LCC)', re: /\b(?:JAL|ANA|NH|JL|MM|MU|FM|VY|W4)\s?\d{2,4}\b/ },
  { name: 'flight number (EU carrier)', re: /\b(?:AF|LH|BA|LX|AZ|IB|KL|AY|EK|QR|TK|FR|U2)\s+\d{2,4}\b/ },
  { name: 'private site/list URL', re: /(?:chatgpt\.site|google\.com\/maps\/placelists|!11m2!2s)/i }
];
const GENERIC_SENSITIVE_TERMS = [
  '予約番号', '予約確認番号', '確認番号', '領収書', 'クレジットカード明細', 'デビット明細', '座席番号',
  'booking reference', 'confirmation code', 'e-ticket'
];
const GENERIC_SENSITIVE_PATTERNS = [
  { name: 'PNR code reference', re: /\bpnr\b\s*[:：#]?/i },
  { name: 'booking/confirmation code value', re: /(?:予約確認コード|予約コード)\s*[:：]\s*[A-Za-z0-9]{4,}/ }
];

const extraDenylistTerms = [];
const extraFile = process.env.TP_EXTRA_DENYLIST_FILE;
if (extraFile) {
  if (!fs.existsSync(extraFile)) {
    fail(`[CONFIG] TP_EXTRA_DENYLIST_FILE not found: ${extraFile}`);
  } else {
    for (const raw of fs.readFileSync(extraFile, 'utf8').split(/\r?\n/)) {
      const line = raw.trim().normalize('NFKC').toLowerCase();
      if (line && !line.startsWith('#')) extraDenylistTerms.push(line);
    }
  }
}

for (const rawRel of walkFiles(ROOT)) {
  const rel = rawRel.replaceAll(path.sep, '/');
  const ext = path.extname(rel).toLowerCase();
  if (!TEXT_EXT.has(ext)) continue;
  const content = readText(rel);
  const norm = content.normalize('NFKC').toLowerCase();
  const isVendor = rel.startsWith('assets/vendor/');

  if (rel !== 'scripts/validate-trips.mjs') {
    if (!isVendor) {
      for (const p of GENERIC_PATTERNS) {
        if (p.re.test(content)) fail(`[PII/LEAK] ${rel}: matched ${p.name} pattern`);
      }
      for (const term of GENERIC_SENSITIVE_TERMS) {
        if (norm.includes(term.normalize('NFKC').toLowerCase())) {
          fail(`[PII/LEAK] ${rel}: contains sensitive term "${term}"`);
        }
      }
      for (const sp of GENERIC_SENSITIVE_PATTERNS) {
        if (sp.re.test(content)) fail(`[PII/LEAK] ${rel}: matched ${sp.name}`);
      }
    }
    for (const term of extraDenylistTerms) {
      if (norm.includes(term)) fail(`[PII/DENYLIST] ${rel}: matched external denylist entry`);
    }
  }

  if (ext === '.html') {
    for (const m of content.matchAll(/\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)) {
      const val = m[1];
      if (/^\/[^/]/.test(val)) {
        fail(`[ROOT-PATH] ${rel}: attribute uses root-relative path "${val}"`);
      } else if (isLocalRef(val)) {
        checkLocalPath(val, `${rel}#attr`);
      }
    }
  }

  if ((ext === '.js' || ext === '.mjs') && !isVendor && rel !== 'scripts/validate-trips.mjs') {
    for (const m of content.matchAll(/\b(?:fetch|import)\s*\(\s*["'](\/(?:core|trips|assets|index|3d|sw)[^"']*)["']/g)) {
      fail(`[ROOT-PATH] ${rel}: root-relative runtime path "${m[1]}"`);
    }
  }

  if (ext === '.css' && !isVendor) {
    if (content.includes('--ymg-')) fail(`[CSS] ${rel}: legacy --ymg- token still present`);
    if (content.includes('.hours-table')) fail(`[CSS] ${rel}: legacy duplicate .hours-table selector present`);
    for (const m of content.matchAll(/url\(\s*["']?(\/[^/"')][^"')]*)["']?\s*\)/gi)) {
      fail(`[ROOT-PATH] ${rel}: url() uses root-relative path "${m[1]}"`);
    }
  }
}

if (warnings.length) {
  console.log('Warnings:');
  for (const w of warnings) console.log('  ⚠', w);
}

if (errors.length) {
  console.error(`Validation FAILED (${errors.length} error(s)):`);
  for (const e of errors) console.error('  ✗', e);
  process.exit(1);
}

console.log(
  `Validation PASSED: schema, references, relative paths, assets, EXIF GPS, CSS hygiene, and privacy checks are clean.` +
    (extraDenylistTerms.length ? ` (extra denylist entries checked: ${extraDenylistTerms.length})` : '')
);

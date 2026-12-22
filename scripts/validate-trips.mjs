#!/usr/bin/env node
/**
 * Travel Portal Validator
 * - Validates trips/manifest.json, every registered trip, and trips/_template/data.json
 * - Checks spotId / guideChapterId referential integrity & coordinate bounds
 * - Checks that no local asset references use root-relative ("/") paths
 * - Checks that every referenced local asset & SW CORE_ASSETS file exists
 * - Scans public repo text files using generic privacy/secret patterns
 *   (Optional custom denylist can be supplied via TP_EXTRA_DENYLIST_FILE env var)
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const errors = [];
const warnings = [];

const fail = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

const readText = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

function walkFiles(dir, ignoreDirs = new Set(['.git', 'node_modules'])) {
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
  if (!isLocalRef(val)) return;
  if (val.startsWith('/')) {
    fail(`[ROOT-PATH] ${context}: "${val}" must use ./ relative path`);
    return;
  }
  const clean = val.split('?')[0].split('#')[0];
  if (!clean || clean === './') return;
  if (!clean.startsWith('./')) {
    warn(`[REL-PATH] ${context}: "${val}" does not start with ./`);
  }
  const resolved = path.normalize(clean);
  if (!exists(resolved)) {
    fail(`[MISSING] ${context}: "${val}" -> ${resolved} does not exist`);
  }
}

function validateTripData(data, relPath, { isTemplate = false } = {}) {
  const ctx = relPath;
  const requiredTop = ['id', 'meta', 'home', 'spots', 'plan', 'map', 'credits'];
  for (const k of requiredTop) {
    if (!(k in data)) fail(`[SCHEMA] ${ctx}: missing top-level key "${k}"`);
  }
  if (!data.meta?.brand || !data.meta?.pageTitle || !data.meta?.dateRange) {
    fail(`[SCHEMA] ${ctx}: meta requires brand, pageTitle, dateRange`);
  }
  if (!Array.isArray(data.spots) || data.spots.length === 0) {
    fail(`[SCHEMA] ${ctx}: spots must be a non-empty array`);
    return;
  }

  const spotIds = new Set();
  const chapterIds = new Set((data.guide?.viewer?.chapters || []).map((c) => c.id));

  for (const s of data.spots) {
    if (!s.id || !s.name || !s.shortName) fail(`[SCHEMA] ${ctx}: spot missing id/name/shortName`);
    if (spotIds.has(s.id)) fail(`[DUP-ID] ${ctx}: duplicate spot id "${s.id}"`);
    spotIds.add(s.id);
    if (typeof s.lat !== 'number' || typeof s.lng !== 'number' || s.lat < -90 || s.lat > 90 || s.lng < -180 || s.lng > 180) {
      fail(`[COORDS] ${ctx}: spot "${s.id}" has invalid lat/lng (${s.lat}, ${s.lng})`);
    } else if (data.map?.tilePreset === 'gsi' && (s.lat < 24 || s.lat > 46 || s.lng < 122 || s.lng > 146)) {
      fail(`[COORDS] ${ctx}: Japan GSI spot "${s.id}" outside Japan bounds (${s.lat}, ${s.lng})`);
    }
    checkLocalPath(s.photo, `${ctx}#spot:${s.id}.photo`);
    if (s.guideChapterId && chapterIds.size > 0 && !chapterIds.has(s.guideChapterId)) {
      fail(`[REF] ${ctx}: spot "${s.id}" references unknown guideChapterId "${s.guideChapterId}"`);
    }
  }

  for (const sl of data.home?.heroSlides || []) {
    if (sl.spotId && !spotIds.has(sl.spotId)) fail(`[REF] ${ctx}: heroSlide references unknown spotId "${sl.spotId}"`);
    checkLocalPath(sl.photo, `${ctx}#heroSlide.photo`);
  }
  for (const m of data.home?.mosaic || []) {
    if (!spotIds.has(m.spotId)) fail(`[REF] ${ctx}: home.mosaic references unknown spotId "${m.spotId}"`);
  }
  if (data.home?.stay) {
    checkLocalPath(data.home.stay.photo, `${ctx}#home.stay.photo`);
    if (data.home.stay.spotId && !spotIds.has(data.home.stay.spotId)) {
      fail(`[REF] ${ctx}: home.stay references unknown spotId "${data.home.stay.spotId}"`);
    }
  }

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
    }
  }

  for (const r of data.guide?.matrix?.rows || []) {
    if (r.spotId && !spotIds.has(r.spotId)) {
      fail(`[REF] ${ctx}: guide.matrix row "${r.name}" references unknown spotId "${r.spotId}"`);
    }
  }
  for (const card of data.guide?.discoveries || []) {
    checkLocalPath(card.photo, `${ctx}#discovery:${card.id}.photo`);
    if (card.spotId && !spotIds.has(card.spotId)) {
      fail(`[REF] ${ctx}: discovery "${card.id}" references unknown spotId "${card.spotId}"`);
    }
  }

  if (data.terrain3d?.scenes) {
    for (const sc of data.terrain3d.scenes) {
      if (!Array.isArray(sc.center) || sc.center.length !== 2) {
        fail(`[SCHEMA] ${ctx}: terrain3d scene "${sc.id}" requires [lng, lat] center`);
      }
    }
  }

  if (!isTemplate) {
    const themeRel = path.posix.join(path.posix.dirname(relPath), 'theme.css');
    if (!exists(themeRel)) fail(`[MISSING] ${ctx}: companion theme file missing (${themeRel})`);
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
        validateTripData(tripData, dataRel);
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
const TEXT_EXT = new Set(['.html', '.css', '.js', '.mjs', '.json', '.webmanifest', '.md']);
const GENERIC_PATTERNS = [
  { name: 'mobile phone', re: /\b0[789]0-\d{4}-\d{4}\b/ },
  { name: 'email address', re: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/ },
  { name: 'local home path', re: /\/(?:home|Users)\/[A-Za-z0-9._-]+/ },
  { name: 'API/OAuth token', re: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,})\b/ },
  { name: 'domestic flight number', re: /\b(?:JAL|ANA|NH|JL)\s?\d{2,4}\b/ }
];
const GENERIC_SENSITIVE_TERMS = ['予約番号', '領収書', 'クレジットカード明細', 'デビット明細'];

const extraDenylistTerms = [];
const extraFile = process.env.TP_EXTRA_DENYLIST_FILE;
if (extraFile) {
  if (!fs.existsSync(extraFile)) {
    fail(`[CONFIG] TP_EXTRA_DENYLIST_FILE not found: ${extraFile}`);
  } else {
    for (const raw of fs.readFileSync(extraFile, 'utf8').split(/\r?\n/)) {
      const line = raw.trim();
      if (line && !line.startsWith('#')) extraDenylistTerms.push(line);
    }
  }
}

for (const rel of walkFiles(ROOT)) {
  const ext = path.extname(rel).toLowerCase();
  if (!TEXT_EXT.has(ext)) continue;
  const content = readText(rel);

  if (rel !== 'scripts/validate-trips.mjs') {
    for (const p of GENERIC_PATTERNS) {
      if (p.re.test(content)) fail(`[PII/LEAK] ${rel}: matched ${p.name} pattern`);
    }
    for (const term of GENERIC_SENSITIVE_TERMS) {
      if (content.includes(term)) fail(`[PII/LEAK] ${rel}: contains sensitive term "${term}"`);
    }
    for (const term of extraDenylistTerms) {
      if (content.includes(term)) fail(`[PII/DENYLIST] ${rel}: matched external denylist entry`);
    }
  }

  if (ext === '.html') {
    for (const m of content.matchAll(/\b(?:href|src)\s*=\s*["'](\/[^/"'][^"']*)["']/gi)) {
      fail(`[ROOT-PATH] ${rel}: attribute uses root-relative path "${m[1]}"`);
    }
  }

  if (ext === '.css') {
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
  `Validation PASSED: schema, references, relative paths, assets, CSS hygiene, and privacy checks are clean.` +
    (extraDenylistTerms.length ? ` (extra denylist entries checked: ${extraDenylistTerms.length})` : '')
);

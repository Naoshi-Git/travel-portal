#!/usr/bin/env node
// ローカル確認用サーバー。core/maps-config.js だけを、リポジトリ外に置いた開発用キーで差し替えて返す。
//   node scripts/dev-server.mjs            → http://localhost:8123/
//   MAPS_KEY_FILE=/dev/null node scripts/… → キーなし（フォールバック）の確認
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const PORT = Number(process.env.PORT || 8123);
const KEY_FILE = process.env.MAPS_KEY_FILE || join(homedir(), '.config/travel-portal/maps-key.dev');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg'
};

function parseByteRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/i.exec(String(header).trim());
  if (!m || (!m[1] && !m[2]) || size === 0) return null;
  let start;
  let end;
  if (!m[1]) {
    const suffix = Number(m[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return null;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || start > end) return null;
  }
  return { start, end };
}

createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = normalize(join(ROOT, path));
    if (file !== ROOT && !file.startsWith(ROOT + sep)) throw new Error('outside root');
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    let body = await readFile(file);
    if (path === '/core/maps-config.js') {
      const key = (await readFile(KEY_FILE, 'utf8').catch(() => '')).trim();
      body = Buffer.from(body.toString().replace("'__GOOGLE_MAPS_API_KEY__'", JSON.stringify(key)));
    }
    const contentType = TYPES[extname(file).toLowerCase()] || 'application/octet-stream';
    const isHead = req.method === 'HEAD';
    const rangeHeader = req.headers.range;
    if (rangeHeader) {
      const range = parseByteRange(rangeHeader, body.length);
      if (!range) {
        res.writeHead(416, {
          'content-range': `bytes */${body.length}`,
          'accept-ranges': 'bytes',
          'cache-control': 'no-store'
        });
        res.end();
        return;
      }
      const chunk = body.subarray(range.start, range.end + 1);
      res.writeHead(206, {
        'content-type': contentType,
        'content-length': chunk.length,
        'content-range': `bytes ${range.start}-${range.end}/${body.length}`,
        'accept-ranges': 'bytes',
        'cache-control': 'no-store'
      });
      res.end(isHead ? undefined : chunk);
      return;
    }
    res.writeHead(200, {
      'content-type': contentType,
      'content-length': body.length,
      'accept-ranges': 'bytes',
      'cache-control': 'no-store'
    });
    res.end(isHead ? undefined : body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}/`));

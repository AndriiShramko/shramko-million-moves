// The files of the page: each is read and packed once, and whoever has it already hears "nothing new" instead of getting it again
'use strict';
const fs = require('fs'),
  path = require('path'),
  zlib = require('zlib'),
  crypto = require('crypto');
const { CLIENT, PUBLIC } = require('../where.js'),
  { HEAD } = require('./answer.js');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
};
// "no-cache" means: keep it, and ask every time whether it is still the same. So nobody plays with files of two versions
const KEEP = Object.assign({}, HEAD, { 'Cache-Control': 'no-cache', Vary: 'Accept-Encoding' });
// The courier (client/courier.js) fetches models from the servers of players for our page. It may talk to every server, so it must be nobody: `sandbox`
// takes its origin away, and it can read nothing of ours, no cookie, no storage, no answer of the game. Only a page of ours may hold it in a frame. nginx
// has a place of its own for this one address and adds no second rule (deploy/nginx.conf)
const COURIER = Object.assign({}, KEEP, {
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy':
    "sandbox allow-scripts; default-src 'none'; script-src 'self'; connect-src https:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'",
});
// the web server in front keeps a file for four seconds and up to one more, and asks only then whether it is still the same (deploy/nginx.conf, moves_page). A
// server that was started with new files waits so long with the first one that nothing of the release before is used any more
const GAP = 6;
const held = new Map(); // path -> the file as it was when it was read; there are only as many as the page has files
function file(P) {
  const f = path.join(CLIENT, path.normalize(P.slice('/world'.length) || '/index.html'));
  if (!f.startsWith(CLIENT + path.sep)) return null;
  const s = fs.statSync(f, { throwIfNoEntry: false });
  if (!s || !s.isFile()) return null;
  let h = held.get(f);
  if (!h || h.at !== s.mtimeMs || h.size !== s.size) {
    const raw = fs.readFileSync(f),
      tag = '"' + crypto.createHash('sha256').update(raw).digest('hex').slice(0, 20) + '"';
    h = { at: s.mtimeMs, size: s.size, raw, zip: zlib.gzipSync(raw, { level: 9 }), tag, type: TYPES[path.extname(f)] };
    h.courier = path.basename(f) === 'courier.html';
    held.set(f, h);
  }
  return h;
}
// answers when P is a file of the page, else says no. up: for how many seconds this server runs
function files(P, req, res, up = process.uptime()) {
  if (PUBLIC.startsWith('https:') && up < GAP && file(P)) {
    setTimeout(() => files(P, req, res, GAP), (GAP - up) * 1000);
    return true;
  }
  const h = file(P);
  if (!h) return false;
  const head = Object.assign({ ETag: h.tag }, h.courier ? COURIER : KEEP);
  if (String(req.headers['if-none-match'] || '').includes(h.tag)) {
    res.writeHead(304, head);
    res.end();
    return true;
  }
  const zip = /\bgzip\b/.test(req.headers['accept-encoding'] || ''),
    out = zip ? h.zip : h.raw;
  if (h.type) head['Content-Type'] = h.type;
  if (zip) head['Content-Encoding'] = 'gzip';
  head['Content-Length'] = out.length;
  res.writeHead(200, head);
  res.end(out);
  return true;
}
module.exports = { files };

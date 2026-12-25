// The files of the page: each is read and packed once, and whoever has it already hears "nothing new" instead of getting it again
'use strict';
const fs = require('fs'),
  path = require('path'),
  zlib = require('zlib'),
  crypto = require('crypto');
const { CLIENT } = require('../where.js'),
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
    held.set(f, h);
  }
  return h;
}
// answers when P is a file of the page, else says no
function files(P, req, res) {
  const h = file(P);
  if (!h) return false;
  const head = Object.assign({ ETag: h.tag }, KEEP);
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

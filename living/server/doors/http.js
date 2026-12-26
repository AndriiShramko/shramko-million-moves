// The door over HTTP. Who asks, how often, for what: the addresses of the page stand in pages.js, the words of an AI in words.js,
// a chat with connectors goes to mcp.js, the rest is what an AI reads first and the files of the page
'use strict';
const { L } = require('../laws.js'),
  { PUBLIC } = require('../where.js'),
  { limit } = require('../limit.js'),
  { lane } = require('../address.js'),
  { asks, talk } = require('../access.js'),
  { WORDS } = require('./tools.js'),
  { query, body, json } = require('./letters.js'),
  { RULES, rules, guide, waits, opened, start, seen } = require('./hello.js'),
  { HEAD, send } = require('./answer.js'),
  { files } = require('./files.js'),
  { mcp } = require('./mcp.js'),
  { sure, told } = require('../save.js'),
  { PAGES } = require('./pages.js');
// the parts of the game that this file works with; server.js hands them in when the world stands
let W, spaces, A, ROWS, entry, way, picks, board;
const meet = (G) => {
  ({ W, spaces, A, ROWS, entry, way, picks, board } = G);
};
// the visitor's address is believed only from the web server in front (a private address), which writes it itself
const BEHIND = /^(10[.]|172[.](1[6-9]|2[0-9]|3[01])[.]|192[.]168[.])/;
// the address of one word of an AI: /w/<key>/<word>, or /w/<key>/<word>/<what>
const DOOR = new RegExp(`^/w/([A-Za-z0-9]{8,40})/(${WORDS.join('|')})(?:/([^/]{1,200}(?:/[^/]{1,60}){0,2}))?$`);
// words of the page that change nothing
const READS = /\/(who|story|plan|ask|options)$/;
// addresses that answer for everything below them
const BELOW = Object.keys(PAGES).filter((a) => a.endsWith('/'));
// one word of an AI that comes as an address, /w/<key>/<name>/<at>: start and rules are for everybody, the others are rows of doors/words.js
async function word(req, res, [key, name, at], { post, par, ip }) {
  const as = asks(req.headers);
  if (at)
    try {
      at = decodeURIComponent(at);
    } catch (e) {
      return send(res, 400, 'Bad address.');
    }
  if (name === 'start') {
    if (!post) return send(res, 405, 'Send start with POST. No body is needed.');
    const b = await body(req, 4000),
      j = json(b),
      t = start(key, j && typeof j === 'object' ? j.name : b.trim().replace(/^name=/, ''), as, 'link');
    return send(res, t.startsWith('NOT') ? 400 : 200, t);
  }
  if (name === 'rules' && !post) {
    const k = Math.max(1, Math.min(RULES.length, Math.floor(Number(at) || 1)));
    return seen(A.who(key, 'chat'), as) || waits(key)
      ? send(res, 200, rules(key, k), 'text/markdown')
      : send(res, 404, 'This key is not known. Read ' + PUBLIC + '/play');
  }
  const w = A.who(key, 'chat'),
    p = seen(w, as),
    by = p && w.a.id;
  if (w && w.dead) return send(res, 410, entry.dead(w.dead));
  if (!p && waits(key)) {
    opened(key, as.label);
    return send(
      res,
      409,
      `Your player is not in the world yet. First: POST ${PUBLIC}/w/${key}/start (no body needed), its answer is your first message to them. Everything else: ${PUBLIC}/play/${key}`,
    );
  }
  if (!p || p.guest) return send(res, 404, 'This key is not known. Read ' + PUBLIC + '/play');
  if (!limit('agent', p.id, 240, 60)) return send(res, 429, 'Too many requests. Wait a minute.');
  const row = ROWS[name],
    c = { p, key, base: `${PUBLIC}/w/${key}`, by, ip, w },
    x = { at, get: par.get, raw: '' };
  res.tells = [p, name];
  if (!par.get('file') && !par.get('json') && !(row.file && at)) res.key = key;
  await spaces.rouse(p, ip);
  if (!W.players.has(p.id)) return send(res, 404, 'This key is not known. Read ' + PUBLIC + '/play');
  spaces.at(p).touch(p);
  way.touch(p);
  if (!row.quiet) picks.works(p);
  let r;
  if (post && row.send) x.raw = await body(req, row.most || L.INNER.code + 4000);
  // what sleeps and is asked for now stands before the word is done, and only the one who asked waits for it
  if (row.wakes)
    await spaces.awaken(p, row.wakes(at || par.get('replace') || x.raw.trim(), c, { draft: par.get('draft') }));
  if (post && row.send) {
    r = await row.send(c, x);
  } else if (row.ask) r = await row.ask(c, x);
  else if (row.does) {
    const o = row.from ? row.from(x) : {};
    r = row.does(c, o) || [404, row.none(c, o)];
  } else r = [405, post ? `Read ${name} with GET.` : `Send ${name} with POST.`];
  // a deed is answered when the disk has it
  if (post && row.news === 'after') r = Array.isArray(r) ? [r[0], await told(r[1]), r[2]] : await told(r);
  if (r.png) {
    res.writeHead(200, Object.assign({ 'Content-Type': 'image/png', 'X-About': r.text.replace(/[^ -~]/g, '?') }, HEAD));
    return res.end(r.png);
  }
  return Array.isArray(r) ? send(res, ...r) : send(res, 200, r, row.type);
}
async function route(req, res) {
  const u = new URL(String(req.url).replace(/^\/{2,}/, '/'), 'http://x'),
    P = u.pathname.replace(/\/+$/, '') || '/',
    peer = String(req.socket.remoteAddress || '').replace('::ffff:', ''),
    ip = lane((BEHIND.test(peer) && req.headers['x-real-ip']) || peer),
    post = req.method === 'POST',
    ua = String(req.headers['user-agent'] || ''),
    par = query(req.url, req);
  if (!post && req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Use GET or POST.');
  // one opening of the page asks for some 160 files at once, and a whole class opens it in the same minute behind one address
  if (!post && P.startsWith('/world/') && limit('files', ip, 60000, 60) && files(P, req, res, par, ip)) return;
  if (P.startsWith('/mcp') ? !limit('mcp', ip, 12000, 60) : !limit('all', ip, 12000, 60))
    return send(res, 429, 'Too many requests. Wait a minute.');
  const row = PAGES[P] || PAGES[BELOW.find((a) => P.startsWith(a))],
    page = typeof row === 'object' ? row[post ? 'post' : 'get'] : row;
  if (P.startsWith('/api/world/')) {
    const p = seen(entry.viewer(req, par.get('k')));
    if (p) await spaces.rouse(p, ip, true);
  }
  if (page) return page({ req, res, P, ip, ua, par, post });
  if (
    await entry.page(P, req, res, {
      post,
      ip,
      // what the page is told is done, is on the disk (save.js, sure)
      send: async (c, o) => {
        const kept = c !== 200 || READS.test(P) || (await sure().catch(() => false));
        send(res, c, kept ? o : { ...o, unsure: 1 });
      },
      read: async () => json(await body(req, 20000)),
    })
  )
    return;
  if (P === '/play' || P.startsWith('/play/')) {
    const key = P.slice(6),
      w = key ? A.who(key, 'chat') : null,
      as = asks(req.headers),
      p = seen(w, as),
      v = waits(key);
    if (w && w.dead) return send(res, 410, entry.dead(w.dead));
    if (v) {
      opened(key, as.label);
      return send(res, 200, guide(key, true), 'text/markdown');
    }
    if (key && (!p || p.guest))
      return send(res, 404, 'This link is not known. Open ' + PUBLIC + '/play for a new player.');
    return send(res, 200, guide(key), 'text/markdown');
  }
  const a = DOOR.exec(P);
  if (a) return word(req, res, a.slice(1), { post, par, ip });
  if (P === '/mcp' || P.startsWith('/mcp/')) {
    const k = P.slice(5),
      w = k ? A.who(k, 'chat') : null,
      v = waits(k);
    if (k && !w && !v) return send(res, 404, { error: 'unknown key' });
    if (!post) return send(res, 405, 'POST only');
    const m = json(await body(req, 1100000));
    if (!m) return send(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'bad JSON' } });
    const r = Array.isArray(m)
      ? (await Promise.all(m.slice(0, 8).map((e) => mcp(k, e || {}, ip, req.headers)))).filter(Boolean)
      : await mcp(k, m, ip, req.headers);
    if (!r) {
      res.writeHead(202, HEAD);
      return res.end();
    }
    const { label } = asks(req.headers, m);
    if (m.method === 'initialize' && label !== 'chat') res.setHeader('Mcp-Session-Id', talk(label));
    return send(res, 200, r);
  }
  if (await board.page(P, req, res, { ip, ours: A.site.ours(req.headers), read: () => body(req, 2500) })) return;
  if (P === '/world' || P.startsWith('/world/')) {
    if (P === '/world' && !u.pathname.endsWith('/')) {
      res.writeHead(301, { Location: '/world/' });
      return res.end();
    }
    if (!post && files(P, req, res, par, ip)) return;
  }
  return send(res, 404, 'Nothing here. Agents: read ' + PUBLIC + '/play');
}
module.exports = { meet, route };

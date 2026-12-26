// Coming back and staying safe, over HTTP and with a server of its own that starts from an old save (access.js and bin.js are checked with
// their own clock in test/access.js). Alone: node test/entry.js
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  http = require('http'),
  crypto = require('crypto'),
  { spawn } = require('child_process');
const { freePort, answers } = require('./own-server.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

// A browser as the server sees it: it keeps its cookie and names our address with every POST. h: headers of one request, null takes one away
class Browser {
  constructor(base, ua) {
    this.base = base;
    this.port = Number(new URL(base).port);
    this.ua =
      ua ||
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
    this.cookie = '';
    this.was = ''; /* the worlds that were open here before */
  }
  ask(u, b, h) {
    const head = Object.assign(
      { 'user-agent': this.ua },
      b === undefined ? {} : { origin: this.base },
      this.cookie || this.was
        ? { cookie: [this.cookie && 'mm=' + this.cookie, this.was && 'mm-was=' + this.was].filter(Boolean).join('; ') }
        : {},
      h,
    );
    for (const k of Object.keys(head)) if (head[k] === null) delete head[k];
    return new Promise((ok, no) => {
      const r = http.request(
        {
          agent: false, // a new line each time: the server may be closing the old one at this very moment (ECONNRESET)
          host: '127.0.0.1',
          localAddress: this.from,
          port: this.port,
          path: u,
          method: b === undefined ? 'GET' : 'POST',
          headers: head,
        },
        (res) => {
          const l = [];
          res.on('data', (d) => l.push(d));
          res.on('end', () => {
            const t = Buffer.concat(l).toString('utf8');
            let j = null;
            try {
              j = JSON.parse(t);
            } catch (e) {
              void e;
            }
            const sets = res.headers['set-cookie'] || [],
              set = String(sets[0] || '');
            for (const c of sets) {
              const m = /^mm(-was)?=([^;]*)/.exec(c);
              if (m) this[m[1] ? 'was' : 'cookie'] = m[2];
            }
            ok({ s: res.statusCode, t, j, set, h: res.headers });
          });
        },
      );
      r.on('error', no);
      r.end(b === undefined ? undefined : typeof b === 'string' ? b : JSON.stringify(b));
    });
  }
  go(word, b, h) {
    return this.ask('/api/world/entry/' + word, b || {}, h);
  }
  async me() {
    return (await this.ask('/api/world/me')).j;
  }
  // through a link that a chat or page gave
  through(link, o) {
    return this.go('enter', Object.assign({ code: /#in=(\S+)/.exec(link)[1] }, o));
  }
}
module.exports = async (test) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-entry-')),
    port = await freePort(),
    base = 'http://localhost:' + port;
  let srv = null,
    log = '';
  fs.copyFileSync(path.join(__dirname, 'saved-world.jsonl'), path.join(dir, 'world.jsonl'));
  const start = async () => {
    srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
      env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, PUBLIC_URL: base }),
    });
    srv.stdout.on('data', (d) => {
      log += d;
    });
    srv.stderr.on('data', (d) => {
      log += d;
    });
    await answers(base, srv, () => log);
  };
  const saved = async () => {
    const t = Date.now(),
      b = new Browser(base);
    while ((await b.ask('/api/world/health')).j.save.at <= t) await sleep(200);
  };
  const ANNA = 'v1ZBrf1k62AdtHjn',
    BORIS = 'UOFymzeN5LzT2RqF',
    secrets = [],
    chat = new Browser(base, 'curl/8'),
    W = (k, u, b) => chat.ask(`/w/${k}/${u}`, b),
    page = (ua) => new Browser(base, ua),
    PHONE =
      'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
  // a new player: the page invites, the chat comes
  const born = async (name) => {
    const b = page(),
      i = (await b.ask('/api/world/invite', {})).j;
    assert(i.key, 'no invitation');
    const s = await W(i.key, 'start', name);
    assert.equal(s.s, 200, s.t);
    const me = await b.me();
    assert.equal(me.name, name);
    secrets.push(b.cookie, i.key);
    return { b, k: i.key, id: me.id, hello: s.t };
  };
  const door = async (k) => {
      const r = await W(k, 'door', '');
      assert(/^DONE/.test(r.t), r.t);
      return /http\S+#in=\S+/.exec(r.t)[0];
    },
    make = async (k, name, more = '', q = '') => {
      const r = await W(k, 'make' + q, `({name:'${name}',things:{lamp:{look:[[0,0,0,1,1,1,'#ffcc00']]${more}}}})`);
      assert(/^DONE/.test(r.t), r.t);
      return /\b(m\d+)\b/.exec(r.t)[1];
    },
    bin = async (k) => (await W(k, 'bin')).t;
  await start();
  let O = null;

  await test('entry: a key from before opens the page once more and moves over; the chat that has it notices nothing', async () => {
    const b = page(),
      was = (await b.ask('/api/world/me?k=' + ANNA)).j;
    assert(was.id && was.old, 'the old key does not open the page');
    const r = await b.go('move', { key: ANNA });
    assert.equal(r.s, 200, r.t);
    assert.equal(r.j.id, was.id);
    assert(b.cookie && !r.t.includes(b.cookie), 'the key of the page stands in an answer');
    assert(
      /HttpOnly/i.test(r.set) && /SameSite=Strict/i.test(r.set) && /Path=\//.test(r.set),
      r.set.replace(b.cookie, ''),
    );
    const me = await b.me();
    assert.equal(me.id, was.id);
    assert(!me.old);
    assert.equal((await W(ANNA, 'look')).s, 200);
    assert.equal((await chat.ask('/play/' + ANNA)).s, 200);
    assert.equal((await b.go('move', { key: ANNA })).j.same, true);
    const c = page(PHONE);
    assert.equal(
      (await c.go('move', { key: ANNA })).j.id,
      was.id,
      'the second browser with the old address stays outside',
    );
    secrets.push(b.cookie, c.cookie);
    const l = (await c.go('who')).j.list,
      first = l.find((a) => a.first && a.kind === 'page');
    assert.equal((await c.go('cut', { id: first.id })).j.error, 'earlier', 'the later one turned out the first');
    assert.equal((await b.go('cut', { id: l.find((a) => a.me).id })).j.ok, true);
    assert.equal((await c.ask('/api/world/me')).s, 410);
  });
  await test('entry: the page and the chat of a newcomer have a key each, and none opens the side of the other', async () => {
    const b = page(),
      i = (await b.ask('/api/world/invite', {})).j,
      st = async () => (await b.ask('/api/world/invite')).j;
    assert(b.cookie && b.cookie !== i.key);
    assert.equal((await st()).state, 'new');
    assert.equal((await b.ask('/api/world/me')).s, 404);
    const rpc = (m, p) => chat.ask('/mcp/' + i.key, { jsonrpc: '2.0', id: 1, method: m, params: p });
    await rpc('initialize', { protocolVersion: '2025-06-18', clientInfo: { name: 'claude-ai', version: '1' } });
    assert.equal((await st()).state, 'linked', 'a connector that said hello is not a talk');
    await rpc('tools/list');
    assert.equal((await st()).state, 'linked');
    const s = (await rpc('tools/call', { name: 'start', arguments: { name: 'Olga' } })).j.result.content[0].text;
    assert(/^DONE/.test(s), s);
    assert.deepEqual(await st(), { state: 'ready', name: 'Olga' });
    const me = await b.me();
    assert.equal(me.name, 'Olga');
    O = { b, k: i.key, id: me.id };
    secrets.push(b.cookie, i.key);
    assert(!JSON.stringify(me).includes(b.cookie));
    const l = (await b.go('who')).j.list;
    assert.equal(l.length, 2);
    assert.equal(l.find((a) => a.kind === 'chat').label, 'Claude', JSON.stringify(l));
    assert.equal(l.find((a) => a.kind === 'page').label, 'Chrome, Windows');
    // the key of the chat at the doors of the page
    const x = page();
    assert.equal((await x.ask('/api/world/me?k=' + O.k)).s, 404);
    assert.equal((await x.ask('/api/world/order', { key: O.k, orders: [{ say: 'hi' }] })).s, 404);
    assert.equal((await x.ask(`/api/world/give?m=m1&k=${O.k}`)).s, 404);
    assert.equal((await x.go('move', { key: O.k })).j.error, 'unknown');
    x.cookie = O.k;
    assert.equal((await x.ask('/api/world/me')).s, 404);
    for (const w of ['who', 'cut', 'mine', 'empty', 'options', 'keep', 'paper']) {
      x.cookie = O.k;
      assert.equal((await x.go(w)).s, 404, w);
    }
    // the key of the page at the doors of the chat
    for (const u of [`/w/${b.cookie}/look`, `/w/${b.cookie}/next`, `/w/${b.cookie}/me`, `/play/${b.cookie}`])
      assert.equal((await chat.ask(u)).s, 404, u.replace(b.cookie, 'COOKIE'));
    assert.equal((await chat.ask('/mcp/' + b.cookie, { jsonrpc: '2.0', id: 1, method: 'ping' })).s, 404);
    assert.equal((await W(O.k, 'me')).j.id, O.id);
  });
  await test('entry: a foreign page can do nothing with the cookie, and can not plant one', async () => {
    for (const h of [{ origin: 'https://evil.example' }, { origin: 'null' }, { origin: null }]) {
      for (const w of [
        'enter',
        'move',
        'code',
        'ask',
        'pass',
        'leave',
        'who',
        'cut',
        'mine',
        'empty',
        'options',
        'keep',
        'paper',
      ]) {
        const r = await O.b.go(w, {}, h);
        assert.equal(r.s, 403, w);
        assert.equal(r.set, '', w + ' set a cookie');
      }
      assert.equal((await O.b.ask('/api/world/order', { orders: [{ say: 'hi' }] }, h)).s, 403);
      const i = await O.b.ask('/api/world/invite', {}, h);
      assert(i.s === 403 && !i.set, 'an invitation from a foreign page');
    }
    assert.equal((await O.b.ask('/api/world/entry/who')).s, 405);
    assert.equal((await O.b.ask('/api/world/order', { orders: [{ say: 'hi' }] })).s, 200);
    assert.equal((await O.b.me()).id, O.id);
  });
  await test('entry: a guest looks around with a key of their own, by header and by the old address', async () => {
    const g = page(),
      r = (await g.ask('/api/world/guest', {})).j;
    assert(r.key && !r.watch, 'a guest got a link');
    assert.equal((await g.ask('/api/world/me', undefined, { 'x-mm-guest': r.key })).j.id, r.id);
    assert.equal((await g.ask('/api/world/me?k=' + r.key)).j.id, r.id);
    assert.equal((await W(r.key, 'look')).s, 404);
    assert.equal((await g.ask('/api/world/order', { orders: [{ go: [3, 3] }] }, { 'x-mm-guest': r.key })).s, 200);
  });
  await test('entry: a guest gets no page of their own, no code and no chat by the way of the old addresses', async () => {
    const g = page(),
      r = (await g.ask('/api/world/guest', {})).j,
      m = await g.go('move', { key: r.key });
    assert.equal(m.s, 400, m.t);
    assert.equal(m.j.error, 'unknown');
    assert.equal(m.set, '', 'a cookie for a guest');
    assert.equal(g.cookie, '');
    assert.equal((await g.go('paper', {}, { 'x-mm-guest': r.key })).s, 404);
    const i = await g.ask('/api/world/invite', {}, { 'x-mm-guest': r.key });
    assert(i.j.key && !i.j.known, 'the chat of a guest');
    secrets.push(i.j.key);
  });
  await test('entry: nobody may put the page into a frame, also when nothing stands before this server', async () => {
    for (const u of ['/world/', '/world/entry.js', '/api/world/me', '/play', '/nothing']) {
      const h = (await fetch(base + u)).headers;
      assert.equal(h.get('x-frame-options'), 'DENY', u);
      assert(
        /frame-ancestors 'none'/.test(h.get('content-security-policy') || ''),
        u + ': ' + h.get('content-security-policy'),
      );
    }
  });
  await test('page: a file is sent packed and once; who has it hears that nothing is new, and nothing outside the page is given', async () => {
    const u = base + '/world/app.js',
      a = await fetch(u),
      t = await a.text(),
      tag = a.headers.get('etag');
    assert.equal(t, fs.readFileSync(path.join(__dirname, '../../client/app.js'), 'utf8'));
    assert.equal(a.headers.get('content-encoding'), 'gzip');
    assert.equal(a.headers.get('cache-control'), 'no-cache');
    const b = await fetch(u, { headers: { 'if-none-match': tag } });
    assert.deepEqual([b.status, (await b.text()).length], [304, 0]);
    assert.equal((await fetch(u, { headers: { 'if-none-match': '"old"' } })).status, 200);
    assert.equal(await (await fetch(u, { headers: { 'accept-encoding': 'identity' } })).text(), t);
    for (const no of [
      '/world/%2e%2e/server/server.js',
      '/world/..%2fserver%2fserver.js',
      '/world/nothing.js',
      '/world/lang',
    ])
      assert.equal((await fetch(base + no)).status, 404, no);
  });
  await test('entry: the link of a chat opens the world once, in one browser', async () => {
    const link = await door(O.k),
      b = page(PHONE),
      r = await b.through(link);
    assert.equal(r.j.id, O.id, r.t);
    assert.equal((await b.me()).name, 'Olga');
    const c = page();
    assert.equal((await c.through(link)).j.error, 'used');
    assert.equal(c.cookie, '');
    assert.equal((await c.go('enter', { code: 'nothingnothing' })).j.error, 'unknown');
    assert.equal((await W(O.k, 'door')).s, 405, 'a link is made by reading a page');
    // the browser of somebody else says whose world that is, and goes in only when it is sure
    const x = await born('Pavel'),
      l2 = await door(O.k);
    assert.equal((await x.b.through(l2)).j.alone, false, 'the chat of Pavel can give a link');
    await x.b.go('cut', { id: (await x.b.go('who')).j.list.find((a) => a.kind === 'chat').id });
    const no = await x.b.through(l2);
    assert.equal(no.j.error, 'other');
    assert.equal(no.j.name, 'Olga');
    assert.equal(no.j.me, 'Pavel');
    assert.equal(no.j.alone, true, 'nothing else opens the world of Pavel');
    assert.equal((await x.b.me()).id, x.id);
    assert.equal((await x.b.through(l2, { sure: true })).j.id, O.id);
    assert.equal((await x.b.me()).id, O.id);
    // the world that was open here before is not lost: whoever is put out of the second one is in the first one again, and nobody has to do anything
    assert.equal(no.j.kept, false);
    assert.equal(no.j.chats, 0);
    assert(x.b.was && !x.b.was.includes(x.b.cookie), 'the browser has forgotten the world of Pavel');
    const seen = (await b.go('who')).j.list.find((a) => a.kind === 'page' && !a.me && a.can);
    assert(seen, 'Olga does not see the browser of Pavel');
    await b.go('cut', { id: seen.id });
    const fell = await x.b.ask('/api/world/me');
    assert.equal(fell.s, 410);
    assert.equal(fell.j.back, 'Pavel');
    assert.equal(fell.j.from, 'Olga');
    assert(/HttpOnly/i.test(fell.set) && !fell.t.includes(x.b.cookie), 'the key stands in an answer');
    assert.equal((await x.b.me()).id, x.id, 'put out of the second world, and the first one is not there');
    assert.equal(x.b.was, '', 'nothing is left over');
    // the same when it leaves by itself; and a first world whose key is dead is not opened
    assert.equal((await x.b.through(await door(O.k), { sure: true })).j.id, O.id);
    assert.equal((await x.b.go('leave')).j.back, 'Pavel');
    assert.equal((await x.b.me()).id, x.id);
    const y = await born('Rufina');
    await y.b.through(await door(O.k), { sure: true });
    const z = page(PHONE);
    await z.through(await door(y.k));
    const old = (await z.go('who')).j.list;
    assert(old.length > 1);
    y.b.was = (y.b.was[0] === 'x' ? 'y' : 'x') + y.b.was.slice(1);
    assert.equal((await y.b.go('leave')).j.back, undefined);
    assert.equal((await y.b.ask('/api/world/me')).j, null);
    secrets.push(z.cookie);
    // the first line of a new chat has such a link too, and never the key
    const j = (await chat.ask('/api/world/join', { name: 'Rosa' })).j;
    assert(/#in=/.test(j.watch) && !j.watch.includes(j.key) && !j.first.includes('#' + j.key));
    const p = page();
    assert.equal((await p.through(j.watch)).j.id, j.id);
    assert.equal(
      (await p.go('who')).j.list.find((a) => a.me).first,
      true,
      'the first page of a world is not its first',
    );
    secrets.push(b.cookie, p.cookie, j.key);
    const t = await W(O.k, 'look');
    assert(!t.t.includes('#' + O.k) && !t.t.includes('#in='), 'look gives away a key or a link');
  });
  await test('entry: who came is told once to the chat, and to the page until it says "that was me"', async () => {
    const x = await born('Tom'),
      n0 = (await W(x.k, 'next')).t;
    assert(!/TELL THEM THIS FIRST/.test(n0));
    const b = page(PHONE);
    await b.through(await door(x.k));
    await b.me();
    const n = (await W(x.k, 'next')).t;
    assert(/^TELL THEM THIS FIRST/.test(n) && /Chrome, Android/.test(n), n.slice(0, 300));
    assert(!/TELL THEM/.test((await W(x.k, 'next')).t));
    const news = (await x.b.me()).news;
    assert.equal(news.length, 1);
    assert.equal((await x.b.go('mine', { id: news[0].id })).s, 200);
    assert.equal((await x.b.me()).news.length, 0);
  });
  await test('entry: disconnected is disconnected at once and everywhere, and the later one can not turn out the earlier', async () => {
    const x = await born('Vera K'),
      b = page(PHONE);
    await b.through(await door(x.k));
    await b.me();
    const l = (await b.go('who')).j.list,
      own = l.find((a) => a.kind === 'page' && !a.me),
      mine = l.find((a) => a.me);
    assert.equal((await b.go('cut', { id: own.id })).j.error, 'earlier');
    assert.equal((await x.b.me()).id, x.id);
    const gone = b.cookie,
      c = await x.b.go('cut', { id: mine.id });
    assert.equal(c.j.ok, true, c.t);
    const m = await b.ask('/api/world/me');
    assert.equal(m.s, 410);
    assert(m.j.dead && /Max-Age=0/i.test(m.set), 'the dead cookie stays');
    b.cookie = gone;
    assert.equal((await b.ask('/api/world/order', { orders: [{ say: 'x' }] })).s, 404);
    assert.equal((await b.go('who')).s, 410);
    const ch = (await x.b.go('who')).j.list.find((a) => a.kind === 'chat');
    assert.equal((await x.b.go('cut', { id: ch.id })).j.ok, true);
    for (const u of [`/w/${x.k}/look`, `/w/${x.k}/next`, `/play/${x.k}`]) {
      const r = await chat.ask(u);
      assert.equal(r.s, 410, u.replace(x.k, 'KEY'));
      assert(/disconnected/.test(r.t) && /My AI/.test(r.t), r.t);
    }
    const s = await W(x.k, 'make', "({name:'X',things:{}})");
    assert.equal(s.s, 410);
    const t = await chat.ask('/mcp/' + x.k, {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'look', arguments: {} },
    });
    assert.equal(t.s, 200);
    assert(/disconnected/.test(t.j.result.content[0].text), t.t);
    assert(/disconnected/.test((await W(x.k, 'start', 'Again')).t), 'a dead chat was born again');
    // a new chat for the same player: known page, no new player
    const i = (await x.b.ask('/api/world/invite', {})).j;
    assert.equal(i.known, true);
    assert.equal((await W(i.key, 'look')).s, 200);
    assert.equal((await W(i.key, 'me')).j.id, x.id);
    assert.equal((await x.b.go('leave')).s, 200);
    assert.equal(x.b.cookie, '');
    const none = await x.b.ask('/api/world/me');
    assert.deepEqual([none.s, none.j], [200, null], 'somebody new is no fault');
  });
  await test('entry: "Do you already have a world?" is answered in any order, and no second player is born', async () => {
    // the invitation first, then the page finds its world: the chat that starts afterwards comes back
    const b = page(),
      i = (await b.ask('/api/world/invite', {})).j,
      before = (await chat.ask('/api/world/health')).j.players,
      r = await b.go('move', { key: BORIS });
    assert.equal(r.s, 200, r.t);
    assert.equal(r.j.handed, 1, r.t);
    const s = (await W(i.key, 'start', 'Newcomer?')).t,
      me = await b.me();
    assert(/not a new player/.test(s) && s.includes(me.name), s.slice(0, 200));
    assert.equal((await W(i.key, 'me')).j.id, me.id);
    assert.equal((await chat.ask('/api/world/health')).j.players, before, 'a second player was born');
    assert(/already lives here/.test((await W(i.key, 'start', 'Again')).t));
    // the chat was linked before the page came through a link
    const x = await born('Uma'),
      c = page(),
      n = (await c.ask('/api/world/invite', {})).j;
    await chat.ask('/mcp/' + n.key, {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { clientInfo: { name: 'ChatGPT' } },
    });
    assert.equal((await c.through(await door(x.k))).j.handed, 1);
    assert.equal((await W(n.key, 'me')).j.id, x.id);
    // an invitation that has made a player stays with that player
    const y = await born('Yan');
    assert.equal((await y.b.through(await door(x.k), { sure: true })).j.handed, undefined);
    assert.equal((await W(y.k, 'me')).j.id, y.id, 'a made player was merged');
  });
  await test('entry: a code on paper opens the world once and gives the next one; wrong ones are counted', async () => {
    const x = await born('Zoe'),
      c1 = (await x.b.go('paper')).j.code;
    assert(/^(\w{4}-){3}\w{4}$/.test(c1));
    assert.equal((await x.b.me()).kept, true);
    const b = page(PHONE),
      r = await b.go('code', { code: c1.toLowerCase().replace(/-/g, ' ') });
    assert.equal(r.j.id, x.id, r.t);
    assert(r.j.next && r.j.next !== c1);
    await b.me();
    assert.equal((await page().go('code', { code: c1 })).j.error, 'used');
    secrets.push(c1, r.j.next);
    let s = 0;
    for (let i = 0; i < 12 && s !== 429; i++)
      s = (await page().go('code', { code: 'CCCCDDDDEEEEFF' + 'CDEFGHJKMNPQ'[i] + 'C' })).s;
    assert.equal(s, 429, 'nobody counts the wrong codes');
  });
  await test('entry: what the disk has not taken yet is said on the page, whatever word it was, and nothing is said when it has', async () => {
    const said = [],
      answer = { j: { ok: true, unsure: 1 } },
      M = require('./module.js').inside(
        'entry-state.js',
        { fetch: async () => ({ ok: true, status: 200 }), document: {}, localStorage: {} },
        { read: async () => answer.j, S: { e_x_unsure: 'not saved yet' } },
      );
    M.lend({ toast: (t) => said.push(t) });
    assert((await M.go('take', {})).ok);
    assert.deepEqual(said, ['not saved yet']);
    answer.j = { ok: true };
    await M.go('take', {});
    assert.equal(said.length, 1);
    for (const l of ['en', 'ru']) assert(require(`../../client/lang/${l}.json`).e_x_unsure, l);
  });
  await test('entry: finger, face or PIN: kept on one browser, back in on an empty one', async () => {
    const { device } = require('./access.js'),
      x = await born('Nina'),
      dev = device(),
      rp = { origin: base, rp: 'localhost' },
      o = (await x.b.go('options')).j;
    assert.equal(o.rp.id, 'localhost');
    assert.equal((await x.b.go('keep', dev.make(o, rp))).s, 200);
    assert.equal((await x.b.me()).kept, true);
    const b = page(PHONE),
      a = (await b.go('ask')).j;
    assert.deepEqual(a.allowCredentials, []);
    assert.equal(
      (await b.go('pass', dev.get(a, Object.assign({}, rp, { origin: 'https://evil.example' })))).j.error,
      'origin',
    );
    const r = await b.go('pass', dev.get(a, Object.assign({ user: x.id }, rp)));
    assert.equal(r.j.id, x.id, r.t);
    assert.equal((await b.me()).id, x.id);
    assert.equal((await page().go('pass', dev.get(a, rp))).j.error, 'used', 'one signature works twice');
  });
  await test('entry: what was removed or replaced comes back', async () => {
    const m = await make(O.k, 'Moon lamp'),
      r = (await W(O.k, 'remove/' + m, '')).t;
    assert(/bin for 30 days/.test(r), r);
    {
      const l = (await W(O.k, 'look')).t.split('\n').filter((s) => s.includes('Moon lamp'));
      assert(
        l.length === 1 && /^NOTHING OF YOUR PERSON STANDS IN THE WORLD NOW\. In their bin: /.test(l[0]),
        l.join('\n'),
      );
    }
    const l = await bin(O.k);
    assert(l.includes('Moon lamp') && /taken away/.test(l), l);
    const b = (await W(O.k, 'back/' + m, '')).t;
    assert(/^DONE/.test(b) && b.includes(m), b);
    assert((await W(O.k, 'look')).t.includes('Moon lamp'));
    await make(O.k, 'Sun lamp', ',level:2', '?replace=' + m);
    const l2 = await bin(O.k),
      n = /- (\d+): m\d+ "Moon lamp", replaced/.exec(l2)[1];
    const back = (await W(O.k, 'back/' + n, '')).t;
    assert(/"Moon lamp" stands/.test(back), back);
    const look = (await W(O.k, 'look')).t;
    assert(look.includes('Moon lamp') && !look.includes('Sun lamp'));
    assert((await bin(O.k)).includes('Sun lamp'), 'the version in between is lost');
    assert.equal((await W(O.k, 'back/m99999', '')).s, 400);
    const tools = (await chat.ask('/mcp/' + O.k, { jsonrpc: '2.0', id: 1, method: 'tools/list' })).j.result.tools.map(
      (t) => t.name,
    );
    for (const t of ['door', 'bin', 'back']) assert(tools.includes(t), t);
    const c = await chat.ask('/mcp/' + O.k, {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'bin', arguments: {} },
    });
    assert(/THE BIN/.test(c.t));
  });
  await test('entry: a stranger is thrown out together with what they did', async () => {
    const x = await born('Wanda'),
      a = await make(x.k, 'Red gate'),
      b = await make(x.k, 'Blue gate'),
      c = await make(x.k, 'Green gate'),
      s = page(PHONE);
    await s.through(await door(x.k));
    await s.me();
    const i = (await s.ask('/api/world/invite', {})).j;
    assert(i.known);
    const k = i.key;
    await W(k, 'remove/' + a, '');
    await make(k, 'Broken gate', '', '?replace=' + b);
    await make(k, 'Ugly wall');
    const p = (await W(k, 'do?wait=1', [{ paint: { kind: 'lamp', color: '#12ab34' } }])).t,
      near = async () => {
        const y = (await x.b.me()).yard;
        return (await W(x.k, `around?x=${y[0]}&z=${y[1]}&r=40`)).t;
      };
    assert((await near()).includes('#12ab34'), p);
    void c;
    await W(k, 'name', { name: 'Stupid' });
    assert.equal((await x.b.me()).name, 'Stupid');
    {
      const j = (await chat.ask('/api/world/join', { name: 'Thief' })).j;
      assert(
        /Wanda 2/.test((await W(j.key, 'name', { name: 'Wanda' })).t),
        'the nick that was taken from somebody a minute ago is free',
      );
    }
    const l = (await x.b.go('who')).j.list,
      page2 = l.find((e) => e.kind === 'page' && !e.me);
    const ch = l.find((e) => e.kind === 'chat' && e.from === page2.id);
    assert.equal(ch.did.what, 'name', JSON.stringify(ch));
    {
      const p = (await x.b.go('cut', { id: 'a999' })).j;
      assert.equal(p.error, 'gone', JSON.stringify(p));
    }
    const cut = (await x.b.go('cut', { id: page2.id })).j;
    assert.equal(cut.out, 2, JSON.stringify(cut));
    const r = { undone: (await x.b.go('take', { n: cut.did.n, who: cut.did.who, mark: cut.did.plan.mark })).j };
    assert(
      [...r.undone.back, ...r.undone.same].length &&
        r.undone.same.includes('Green gate') &&
        !(await near()).includes('#12ab34'),
      'the paint of the stranger stays: ' + JSON.stringify(r.undone),
    );
    const look = (await W(x.k, 'look')).t
      .split('\n')
      .filter((s) => !/ ago: /.test(s))
      .join('\n');
    for (const n of ['Red gate', 'Blue gate', 'Green gate'])
      assert(look.includes(n), n + ' did not come back: ' + JSON.stringify(r.undone));
    for (const n of ['Broken gate', 'Ugly wall'])
      assert(
        !look.includes(n),
        n +
          ' stands there still: ' +
          look
            .split('\n')
            .filter((s) => s.includes(n))
            .join(' / ')
            .slice(0, 500) +
          JSON.stringify(r.undone),
      );
    assert.equal((await x.b.me()).name, 'Wanda');
    assert.deepEqual(r.undone.left, []);
    assert.equal((await W(k, 'look')).s, 410);
    // their own things and what they had thrown away are in the bin, the owner may empty it
    assert((await bin(x.k)).includes('Ugly wall'));
    assert((await x.b.go('empty')).j.n >= 1);
  });
  await test('entry: a name that only looks like the name of somebody is taken', async () => {
    const j = (await chat.ask('/api/world/join', { name: 'Someone' })).j,
      r = (await W(j.key, 'name', { name: 'Wаnda' })).t;
    assert(/already taken/.test(r), r);
    assert(!/^(wanda|wаnda)$/i.test((await W(j.key, 'me')).j.name));
  });
  await test('entry: the page of a gift needs no key in its address', async () => {
    const m = await make(O.k, 'Gift lamp'),
      t = (await W(O.k, 'give/' + m)).t,
      u = /http\S+\?give=\S+/.exec(t)[0];
    assert(!u.includes(O.k), 'the key of the chat in the link');
    assert.equal((await O.b.ask(`/api/world/give?m=${m}`)).j.id || m, m);
    assert.equal((await page().ask(`/api/world/give?m=${m}`)).s, 404);
  });
  await test('entry: the maintainer opens a door for a proved owner, and the file has only its sha256', async () => {
    const x = await born('Lost one'),
      code = crypto.randomBytes(12).toString('hex');
    fs.writeFileSync(
      path.join(dir, 'admin.json'),
      JSON.stringify({
        doors: [
          { p: x.id, h: sha(code), at: new Date().toISOString() },
          { p: x.id, h: sha('oldoldoldold'), at: '2020-01-01T00:00:00Z' },
        ],
      }),
    );
    const b = page();
    let r = null;
    for (let i = 0; i < 40; i++) {
      r = await b.go('enter', { code });
      if (r.s === 200) break;
      await sleep(250);
    }
    assert.equal(r.j.id, x.id, r.t);
    assert.equal((await page().go('enter', { code: 'oldoldoldold' })).j.error, 'unknown');
    secrets.push(code, b.cookie);
  });
  await test('entry: all of it lives through a restart, and no key, cookie or code stands in the files', async () => {
    const link = await door(O.k);
    secrets.push(/#in=(\S+)/.exec(link)[1]);
    const m = await make(O.k, 'Last lamp');
    await W(O.k, 'remove/' + m, '');
    await saved();
    await saved();
    srv.kill();
    await sleep(300);
    const files = fs
      .readdirSync(dir)
      .filter((f) => fs.statSync(path.join(dir, f)).isFile())
      .map((f) => fs.readFileSync(path.join(dir, f), 'utf8'))
      .join('\n');
    assert(
      secrets.length > 15 && secrets.every((s) => s && !files.includes(s) && !log.includes(s)),
      'a secret in a file or in the log',
    );
    await start();
    assert.equal((await O.b.me()).id, O.id);
    assert.equal((await W(O.k, 'me')).j.id, O.id);
    assert.equal((await W(ANNA, 'look')).s, 200);
    assert((await bin(O.k)).includes('Last lamp'));
    assert(/^DONE/.test((await W(O.k, 'back/' + m, '')).t));
    const b = page(PHONE);
    assert.equal((await b.through(link)).j.id, O.id);
    assert.equal((await b.me()).id, O.id);
  });
  srv.kill();
  await sleep(300);
  fs.rmSync(dir, { recursive: true, force: true });
  return log;
};
module.exports.Browser = Browser;
if (require.main === module)
  (async () => {
    let n = 0,
      failed = 0;
    const log = await module.exports(async (name, f) => {
      try {
        await f();
        n++;
        console.log('ok  ', name);
      } catch (e) {
        failed++;
        console.log(
          'FAIL',
          name,
          '\n     ',
          String((e && e.stack) || e)
            .split('\n')
            .slice(0, 6)
            .join('\n      ')
            .slice(0, 1200),
        );
      }
    });
    const bad = log.split('\n').filter((s) => /^(step|route|save|sweep|seed|fame)\b/.test(s));
    if (bad.length) {
      failed++;
      console.log('FAIL server log:', bad.slice(0, 5).join('\n'));
    }
    console.log(failed ? failed + ' FAILED' : `all ${n} checks passed`);
    process.exit(failed ? 1 : 0);
  })();

// Worlds on servers of their owners (docs/beyond.md): which address may be opened, the word of a move, seats, the pass, what the page says to the frame,
// and the whole way over HTTP with a server of its own. Alone: node test/run.js "beyond"
'use strict';
const assert = require('assert'),
  crypto = require('crypto'),
  fs = require('fs'),
  os = require('os'),
  path = require('path');
const Beyond = require('../beyond.js'),
  { Seats, SILENT } = require('../seats.js'),
  { Pass, LASTS } = require('../pass.js'),
  HOSTS = require('../hosts.json'),
  { inside, CLIENT } = require('./module.js'),
  { ownServer, ANNA, BORIS } = require('./own-server.js');
const URL1 = 'https://name.github.io/my-city/',
  CITY = { url: URL1 + '#top', name: 'Night city', mb: 180, seats: 0 },
  read = (f) => fs.readFileSync(path.join(__dirname, '..', '..', '..', f), 'utf8');
const temp = (f) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-beyond-'));
  try {
    return f(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

// ---------- the address ----------
const BAD = {
  number:
    'https://127.0.0.1/ https://0x7f.1/ https://2130706433/ https://017700000001/ https://[::1]/ https://[::ffff:10.0.0.1]/ https://10.1/ https://127。0。0。1/ https://１２７.0.0.1/ https://127.0.0.1./',
  'public server':
    'https://localhost/ https://LOCALHOST./ https://a.localhost/ https://printer.local/ https://db.internal/ https://x.test/ https://box.home.arpa/ https://moves-api/ https://10.0.0.1.nip.io/ https://a.localtest.me/',
  'user or a password': 'https://a@b.com/ https://a:b@c.com/ https://@b.com/ https://name.github.io@evil.com/',
  'begins with https':
    'http://a.com/ javascript:alert(1) data:text/html,x //a.com/ https:a.com https:///a.com ftp://a.com blob:https://a.com/x',
  'usual port': 'https://a.com:8443/ https://a.com:80/',
  'game itself':
    'https://moves.flyreelstudio.eu/ https://MOVES.FlyReelStudio.EU/world/ https://a.moves.flyreelstudio.eu/ https://flyreelstudio.eu/ https://m%6Fves.flyreelstudio.eu/',
  'ends with a dot': 'https://a.com./ https://moves.flyreelstudio.eu./',
  'real name': 'https://a.123x/ https://-a-.com/ https://a..com/',
};

async function pure(test) {
  await test('beyond: an address that is no public server, hides something or is ours is refused, each with its reason', () => {
    for (const [why, l] of Object.entries(BAD))
      for (const u of l.split(' ')) {
        const r = Beyond.host(u);
        assert(!r.ok && r.why.includes(why), `${u}: ${JSON.stringify(r)}`);
        assert(!r.url && !r.host && !r.known, u);
      }
    for (const u of [
      'https://a.\tcom/',
      'https://a.com/\nx',
      ' https://a.com',
      'https:\\\\a.com',
      'https://a.com\\@b.com',
      'https://a\u200b.com/',
      'https://a.com/\u202e',
    ])
      assert(/invisible sign/.test(Beyond.host(u).why), JSON.stringify(u));
    for (const u of [undefined, null, 7, {}, ['https://a.com'], ''])
      assert(/missing/.test(Beyond.host(u).why), String(u));
    assert(/longer/.test(Beyond.host('https://a.com/' + 'x'.repeat(300)).why));
    assert(/longer/.test(Beyond.host('https://a.com/' + 'я'.repeat(200)).why), 'it grows when a browser reads it');
  });
  await test('beyond: a good address is kept the way a browser reads it, and the list knows a host by its whole name', () => {
    const r = Beyond.host('HTTPS://Name.GitHub.io:443/a/../b?x=1#secret');
    assert.deepEqual(
      [r.ok, r.url, r.origin, r.host, r.known],
      [true, 'https://name.github.io/b?x=1', 'https://name.github.io', 'name.github.io', true],
    );
    assert.equal(
      Beyond.host('https://пример.рф/').host,
      'xn--e1afmkfd.xn--p1ai',
      'a visitor reads letters that look like others',
    );
    for (const u of [
      'https://github.io/',
      'https://a.b.github.io/',
      'https://xgithub.io/',
      'https://name.github.io.evil.com/',
      'https://a.huggingface.co/',
    ])
      assert.equal(Beyond.host(u).known, false, u);
    assert.equal(Beyond.host('https://huggingface.co/x.glb').known, true);
    assert.equal(Beyond.host(URL1, 'worlds').known, false, 'the list of models opens a world to strangers');
    for (const h of [...HOSTS.worlds, ...HOSTS.models]) assert.match(h, /^(\*\.)?[a-z0-9.-]+$/);
  });

  // ---------- the word ----------
  await test('beyond: the word of a move keeps six plain fields within limits, and says why it can not stand', () => {
    const { elsewhere: e, notes } = Beyond.read({ ...CITY, name: '<b>Night</b>\ncity', evil: 1, seats: 1e9 });
    assert.deepEqual(notes, []);
    assert.deepEqual(Object.keys(e).sort(), ['host', 'known', 'mb', 'name', 'origin', 'seats', 'url']);
    assert.equal(e.url, URL1);
    assert(!/[<>\n]/.test(e.name), e.name);
    assert.equal(e.seats, 1000);
    for (const [o, why] of [
      [{ url: 'http://a.com' }, /begins with https/],
      [{ ...CITY, kind: 'stream' }, /does not hold many people/],
      ['https://a.com', /written like this/],
      [[], /written like this/],
    ]) {
      const r = Beyond.read(o);
      assert(!r.elsewhere && why.test(r.notes[0]), JSON.stringify(r));
    }
    assert.match(Beyond.read({ url: URL1, mb: -5 }).notes[0], /megabytes/);
    assert.deepEqual(Beyond.read(undefined), { elsewhere: null, notes: [] });
  });
  await test('beyond: the newest word counts, and a stranger gets no address of a host that nobody has looked at', () => {
    const move = (id, at, o) => [id, { id, at, ord: 1, rev: 1, elsewhere: Beyond.read({ ...CITY, ...o }).elsewhere }],
      world = {
        id: 'p1',
        folk: { friendly: (a) => a === 'p2' },
        moves: new Map([move('m1', 5, { name: 'New' }), move('m2', 3, { name: 'Old' }), ['m3', { id: 'm3', at: 9 }]]),
      },
      see = (id) => Beyond.shown(world, id && { id }),
      q = JSON.stringify;
    assert.equal(see('p1').name, 'New');
    assert.equal(see('p2').url, URL1);
    for (const id of ['p3', null]) {
      assert.deepEqual(see(id), { sig: 'm1.1', name: 'New', host: 'name.github.io', shut: true });
      assert(!Beyond.line(world, { id: id || 'p3' }, q).includes(URL1));
    }
    world.moves.get('m1').elsewhere.known = true;
    assert.equal(see('p3').url, URL1, 'a host on the list stays shut');
    world.moves.delete('m1');
    assert.equal(see('p1').name, 'Old');
    world.moves.delete('m2');
    assert.equal(see('p1'), undefined);
  });

  // ---------- seats ----------
  await test('beyond: a seat is free again when a page leaves or falls silent, and one person never holds two', () => {
    const c = { t: 1e6 },
      S = new Seats(() => c.t),
      a = S.come('w', 'a', 2),
      b = S.come('w', 'b', 2);
    assert(a && b && a !== b);
    assert.equal(S.come('w', 'c', 2), '');
    assert(S.come('v', 'c', 2), 'the seats of one world count in another');
    const a2 = S.come('w', 'a', 2);
    assert(a2 && S.count('w') === 2, 'the same person took a second seat');
    assert.equal(S.stay('w', 'a', a, 2), 'other');
    S.leave('a', a);
    assert(S.holds('w', 'a', a2), 'an old tab took the seat of the new one away');
    S.leave('a', a2);
    assert(S.come('w', 'c', 2));
    c.t += SILENT - 1000;
    assert.equal(S.stay('w', 'b', b, 2), '');
    c.t += 2000;
    assert.equal(S.count('w'), 1, 'a silent page keeps its seat');
    S.come('w', 'd', 2);
    c.t += SILENT + 1;
    assert(S.come('w', 'e', 1));
    assert.equal(S.stay('w', 'b', b, 1), 'full');
    c.t += SILENT + 1;
    S.come('z', 'q', 0);
    assert.deepEqual([...S.rooms.keys()], ['z'], 'rooms of nobody stay in memory');
  });

  // ---------- the pass ----------
  await test('beyond: the pass is a line that everybody can try with the open key, for one address, one person and five minutes', () =>
    temp((dir) => {
      const said = [],
        log = console.log;
      console.log = (...a) => said.push(a.join(' '));
      let P, again;
      const o = { dir, url: 'https://moves.test', now: () => 1e12 };
      try {
        P = new Pass(o);
        again = new Pass(o);
      } finally {
        console.log = log;
      }
      const t = P.make({ origin: 'https://name.github.io', sub: P.who('p1', 'p9'), world: 'world12', name: 'Аня' }),
        [h, b, s] = t.split('.'),
        part = (x) => JSON.parse(Buffer.from(x, 'base64url').toString('utf8')),
        good = (text, sign) =>
          crypto.verify(
            null,
            Buffer.from(text),
            crypto.createPublicKey({ key: P.open, format: 'jwk' }),
            Buffer.from(sign, 'base64url'),
          );
      assert(good(`${h}.${b}`, s) && !good(`${h}.${b}x`, s));
      assert.deepEqual(part(h), { alg: 'EdDSA', typ: 'JWT', kid: P.open.kid });
      assert.deepEqual(part(b), {
        ...{ iss: 'https://moves.test', aud: 'https://name.github.io', sub: P.who('p1', 'p9') },
        ...{ world: 'world12', name: 'Аня', iat: 1e9, exp: 1e9 + LASTS },
      });
      assert.equal(LASTS, 300);
      assert.deepEqual(again.open, P.open, 'a restart makes another key');
      assert.equal(again.who('p1', 'p9'), P.who('p1', 'p9'));
      assert.notEqual(P.who('p1', 'p8'), P.who('p1', 'p9'), 'two worlds know a person by the same id');
      assert(!/p1/.test(P.who('p1', 'p9')) && P.who('p1', 'p9').length === 22);
      assert(!('d' in P.open), 'the open key has the secret half in it');
      assert(!said.length);
      const pem = path.join(dir, 'pass-key.pem');
      if (process.platform !== 'win32') assert.equal(fs.statSync(pem).mode & 0o777, 0o600);
      assert.deepEqual(fs.readdirSync(dir), ['pass-key.pem']);
      fs.writeFileSync(pem, 'broken');
      assert.throws(() => new Pass(o));
      assert.equal(fs.readFileSync(pem, 'utf8'), 'broken', 'a key that can not be read was written over');
    }));

  await page(test);
  await heads(test);
  await server(test);
}

// ---------- the page ----------
async function page(test) {
  const ORIGIN = 'https://name.github.io';
  const talker = () => {
    const c = { t: 1e6, asked: 0, left: 0, of: [], sent: [], down: false },
      win = { postMessage: (m, to) => c.sent.push([m, to]) },
      { talk } = inside('beyond-talk.js', {}),
      o = {
        win: () => (c.closed ? null : win),
        origin: ORIGIN,
        lang: 'ru',
        pass: async () => {
          c.asked++;
          if (c.down) throw new Error('lost');
          return { world: 'world12', you: { id: 'abc', name: 'Anna', key: 'KEY' }, pass: 'P' + c.asked };
        },
        progress: (n) => c.of.push(n),
        leave: () => c.left++,
      },
      hear = talk(o, () => c.t);
    return { c, win, hear, says: (data, more) => hear({ source: win, origin: ORIGIN, data, ...more }) };
  };
  await test('beyond: a message counts only from that window and that very address, and everything odd is dropped', async () => {
    const { c, says } = talker(),
      ready = { smm: 1, t: 'ready' };
    for (const more of [
      { source: {} },
      { source: null },
      { origin: 'https://evil.com' },
      { origin: 'null' },
      { origin: ORIGIN + '.evil.com' },
      { origin: ORIGIN + '/' },
    ])
      for (const t of ['ready', 'pass', 'progress', 'leave']) await says({ smm: 1, t, of: 0.5 }, more);
    for (const m of [
      null,
      undefined,
      'ready',
      7,
      [],
      {},
      { t: 'leave' },
      { smm: '1', t: 'leave' },
      { smm: 1 },
      { smm: 1, t: 'evil' },
    ])
      await says(m);
    for (const of of ['0.5', NaN, Infinity, -1, 2, null, {}]) await says({ smm: 1, t: 'progress', of });
    assert.deepEqual([c.sent, c.asked, c.left, c.of], [[], 0, 0, []]);
    await says({ smm: 1, t: 'progress', of: 0.5 });
    await says({ smm: 1, t: 'leave' });
    assert.deepEqual([c.left, c.of], [1, [0.5]]);
    c.closed = true;
    await says(ready, { source: null });
    assert.equal(c.asked, 0);
  });
  await test('beyond: hello comes once, only to that address, without a key; a new pass at most once a minute', async () => {
    const { c, says } = talker();
    await says({ smm: 1, t: 'pass' });
    assert.equal(c.asked, 0, 'a pass before hello');
    await Promise.all([says({ smm: 1, t: 'ready' }), says({ smm: 1, t: 'ready' })]);
    const hello = { smm: 1, t: 'hello', world: 'world12', you: { id: 'abc', name: 'Anna', lang: 'ru' }, pass: 'P1' };
    assert.deepEqual(JSON.parse(JSON.stringify(c.sent)), [[hello, ORIGIN]]);
    for (let i = 0; i < 5; i++) await says({ smm: 1, t: 'pass' });
    assert.deepEqual([c.asked, c.sent.length], [2, 2]);
    assert.deepEqual(JSON.parse(JSON.stringify(c.sent[1])), [{ smm: 1, t: 'pass', pass: 'P2' }, ORIGIN]);
    c.t += 60000;
    await says({ smm: 1, t: 'pass' });
    assert.equal(c.asked, 3);
    // the frame is closed while the server is asked
    c.t += 60000;
    const late = says({ smm: 1, t: 'pass' });
    c.closed = true;
    await late;
    assert.equal(c.sent.length, 3);
  });
  await test('beyond: a server that does not answer is asked again for hello, but not as fast as the frame likes', async () => {
    const { c, says } = talker();
    c.down = true;
    for (let i = 0; i < 9; i++) await says({ smm: 1, t: 'ready' });
    assert.deepEqual([c.asked, c.sent.length], [1, 0]);
    c.down = false;
    c.t += 5000;
    await says({ smm: 1, t: 'ready' });
    assert.deepEqual([c.asked, c.sent.length], [2, 1]);
  });

  await test('beyond: a card before the first visit, a sealed frame under a bar of ours, a second page closes it, back frees the seat', async () => {
    const p = madeUp();
    p.learn(p.CITY);
    assert(p.id('beyond-card') && !p.id('beyond') && !p.posts.length, 'it opens without a question');
    assert(!p.id('beyond-in').hidden);
    await p.press('bwGo');
    const box = p.id('beyond'),
      f = box.children[1];
    assert.equal(box.children[0].className, 'bar');
    assert.deepEqual(
      [f.tag, f.src, f.attr.sandbox, f.attr.allow, f.attr.referrerpolicy, f.credentialless],
      [
        'iframe',
        URL1,
        'allow-scripts allow-same-origin allow-pointer-lock',
        'gamepad; autoplay; xr-spatial-tracking',
        'no-referrer',
        true,
      ],
    );
    assert(!('allowfullscreen' in f.attr) && p.away());
    f.hear.load();
    assert(p.away(), 'the first page closes the frame');
    f.hear.load();
    assert(!p.away() && !p.id('beyond'), 'a second page stays in the frame');
    assert(p.text(p.id('beyond-card')).includes('bw_again'));
    assert.deepEqual(p.posts.at(-1), ['seat', { tab: 'T', bye: 1 }]);
    assert.equal(p.heard.size, 1, 'the page still listens to a frame that is gone'); // pagehide stays
    // the second time without a card, but for a much bigger one there is a question again
    p.learn(null);
    p.learn(p.CITY);
    await p.settled();
    assert(p.away(), 'it asks again though this browser has said yes');
    await p.press('bwBack');
    assert(!p.away() && !p.id('beyond'));
    p.learn({ ...p.CITY, sig: 'm2.1', mb: 5000 });
    assert(!p.away() && p.id('beyond-card'));
  });
  await test('beyond: a stranger reads a sentence, a changed address closes the frame and is asked about, a dead line throws nobody out', async () => {
    const p = madeUp();
    p.learn({ sig: 'm1.1', name: 'X', host: 'a.com', shut: true });
    assert(p.text(p.id('beyond-card')).includes('bwShut') && !p.text(p.id('beyond-card')).includes('bwGo'));
    p.learn(p.CITY);
    await p.press('bwGo');
    p.answer = () => Promise.reject(new Error('no line'));
    await p.beat();
    assert(p.away(), 'a lost line closes the world');
    p.answer = () => Promise.reject(Object.assign(new Error('changed'), { status: 409 }));
    await p.beat();
    assert(!p.away());
    p.answer = null;
    p.learn({ ...p.CITY, sig: 'm1.2', url: URL1 + 'other' });
    await p.settled();
    assert(!p.away() && p.text(p.id('beyond-card')).includes('bw_changed'), 'another page opens by itself');
    p.learn(null);
    assert(p.id('beyond-in').hidden && !p.id('beyond-card'));
  });
}
// client/beyond.js in a browser of twenty lines: elements that remember what was done to them
function madeUp() {
  const all = new Set(),
    heard = new Set(),
    kept = new Map(),
    posts = [];
  let beat = null;
  const element = (tag) => {
    const e = {
      ...{
        tag,
        children: [],
        attr: {},
        hear: {},
        className: '',
        textContent: '',
        contentWindow: {},
        credentialless: false,
      },
      setAttribute: (k, v) => (e.attr[k] = v),
      addEventListener: (k, f) => (e.hear[k] = f),
      append: (...l) => e.children.push(...l),
      remove: () => all.delete(e),
      querySelector: (s) => flat(e).find((x) => x.className === s.slice(1)),
      focus: () => 0,
    };
    return e;
  };
  const flat = (e) => [e, ...e.children.flatMap(flat)],
    text = (e) =>
      flat(e)
        .map((x) => x.textContent)
        .join(' '),
    id = (n) => [...all].find((e) => e.id === n) || null,
    settled = () => new Promise((r) => setImmediate(r));
  const chip = element('button');
  chip.id = 'beyond-in';
  chip.hidden = true;
  all.add(chip);
  const page = {
    ...{ id, text, posts, heard, settled, answer: null },
    CITY: {
      sig: 'm1.1',
      name: 'Night city',
      host: 'name.github.io',
      url: URL1,
      origin: 'https://name.github.io',
      mb: 180,
    },
    beat: async () => {
      beat();
      await settled();
    },
    press: async (word) => {
      const b = [...all].flatMap(flat).find((e) => e.onclick && e.textContent === word);
      assert(b, 'no button ' + word);
      b.onclick({ currentTarget: b });
      await settled();
    },
  };
  const box = {
    document: { createElement: element, body: { append: (e) => all.add(e) }, documentElement: {} },
    localStorage: { getItem: (k) => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => kept.set(k, v) },
    addEventListener: (k, f) => heard.add(f),
    removeEventListener: (k, f) => heard.delete(f),
    setInterval: (f) => ((beat = f), 1),
    clearInterval: () => (beat = null),
    navigator: {},
  };
  const say = new Proxy({ say: (k) => k, tongue: 'ru' }, { get: (t, k) => t[k] || String(k) });
  Object.assign(
    page,
    inside('beyond.js', box, {
      talk: inside('beyond-talk.js', {}).talk,
      API: '/api/world/',
      post: async (u, b) => {
        posts.push([u, JSON.parse(JSON.stringify(b))]);
        return page.answer ? page.answer(u, b) : { tab: 'T' };
      },
      $: id,
      here: { place: { id: 'p1', name: 'Anna' }, me: { id: 'p2' }, F: {}, RC: {} },
      report: () => 0,
      toast: () => 0,
      S: say,
    }),
  );
  return page;
}

// ---------- the headers ----------
async function heads(test) {
  await test('beyond: only the page of the world may show a frame of another server, and nothing we send forbids those worlds', () => {
    const conf = read('deploy/nginx.conf'),
      own = /map \$uri \$moves_csp_own \{\s*default "([^"]+)";\s*\}/.exec(conf)[1],
      csp = /map \$uri \$moves_csp \{([^}]*)\}/.exec(conf)[1];
    assert.equal(
      own,
      "default-src 'self'; script-src 'self'; worker-src 'self' blob:; connect-src 'self'$moves_stores; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    );
    assert(/^\s*default \$moves_csp_own;$/m.test(csp));
    // the one other server that the page may ask: the store of the real places, and only the page of the world
    assert.equal(
      /map \$uri \$moves_stores \{([^}]*)\}/.exec(conf)[1].replace(/\s+/g, ' ').trim(),
      `default ""; "~^/world(/|$)" " ${/STORE = '([^']+)'/.exec(read('living/client/scan-store.js'))[1]}";`,
    );
    assert(csp.includes(`"~^/world(/|$)" "$moves_csp_own; frame-src 'self' https:";`));
    assert.equal(csp.match(/frame-src/g).length, 1);
    // With Cross-Origin-Embedder-Policy a page shows only frames that send these headers too. Hosts like GitHub Pages can not, so every world of a player
    // there would stay empty; Cross-Origin-Opener-Policy is good for nothing but the first one
    const code = (t) => t.replace(/^\s*(#|\/\/).*$/gm, ''),
      sends = ['deploy/nginx.conf', 'living/client/index.html', 'living/server/server.js'];
    for (const f of fs.readdirSync(path.join(__dirname, '..', 'doors'))) sends.push('living/server/doors/' + f);
    for (const f of sends) assert(!/cross-origin-(opener|embedder)-policy/i.test(code(read(f))), f);
    assert.match(fs.readFileSync(path.join(CLIENT, 'index.html'), 'utf8'), /href="beyond\.css"/);
  });
}

// ---------- the whole way ----------
async function server(test) {
  await test('beyond: over HTTP: made, seen by the right people, a seat, a pass, and all of it there after a restart', async () => {
    const O = await ownServer();
    try {
      await whole(O);
    } finally {
      await O.end();
    }
  });
}
const code = (o, more = '') => `({ name: 'Far', elsewhere: ${JSON.stringify(o)}${more} })`;
async function whole(O) {
  const anna = await O.page(ANNA),
    boris = await O.page(BORIS),
    done = async (k, u, b = '') => {
      const r = await O.word(k, u, b);
      assert(/^DONE/.test(r.t), u + ': ' + r.t);
      return r.t;
    },
    place = async (b) => (await b.ask('/api/world/map?l=-1:0')).j.place,
    seat = (b, o) => b.ask('/api/world/seat', o),
    pass = (b, o) => b.ask('/api/world/pass', o);
  assert.match((await O.word(ANNA, 'make', code(CITY))).t, /^NOT DONE.*inner world/);
  await done(ANNA, 'inside');
  assert.match((await O.word(ANNA, 'make', code({ url: 'https://127.1/' }))).t, /^NOT DONE.*only a real name works/);
  const made = await done(ANNA, 'make', code(CITY)),
    id = /as move (m\d+)/.exec(made)[1];
  assert(/ELSEWHERE: .*in a frame/.test(made) && /not on the list/.test(made), made);
  const at = (await place(anna)).elsewhere;
  assert.deepEqual(at, {
    ...{ sig: id + '.1', name: 'Night city', host: 'name.github.io', url: URL1 },
    ...{ origin: 'https://name.github.io', mb: 180 },
  });
  assert.match((await O.word(ANNA, 'look')).t, /THIS WORLD RUNS ELSEWHERE: "Night city" on name\.github\.io/);

  // a stranger: in the world, but not in the frame
  assert.match(await done(ANNA, 'inside/let/all'), /runs elsewhere.*not on the list/);
  const came = await done(BORIS, 'inside/world10');
  assert(/nobody of the game has looked at/.test(came) && !came.includes(URL1), came);
  const his = await boris.ask('/api/world/map?l=-1:0');
  assert(his.j.place.elsewhere.shut && !his.t.includes('my-city'), 'the address is in the answer for a stranger');
  assert.deepEqual(
    [(await seat(boris, { sig: at.sig })).j.error, (await pass(boris, { sig: at.sig })).j.error],
    ['shut', 'shut'],
  );
  // whoever may build there can still not put a page of their own before the visitors
  await done(ANNA, 'make', "({ name: 'Laws', rules: { let: { build: 'all' } } })");
  assert.match((await O.word(BORIS, 'make', code(CITY))).t, /^NOT DONE.*only the owner/);

  // a seat and the pass
  assert.equal((await seat(anna, { sig: 'm9.9' })).j.error, 'changed');
  assert.equal((await anna.ask('/api/world/seat', { sig: at.sig }, { origin: 'https://name.github.io' })).s, 403);
  assert.equal((await pass(anna, { sig: at.sig, tab: 'x' })).j.error, 'seat');
  const { tab } = (await seat(anna, { sig: at.sig })).j,
    got = await pass(anna, { sig: at.sig, tab }),
    key = (await boris.ask('/api/world/pass/key')).j;
  const [h, b, s] = got.j.pass.split('.'),
    claims = JSON.parse(Buffer.from(b, 'base64url').toString('utf8'));
  assert(
    crypto.verify(
      null,
      Buffer.from(`${h}.${b}`),
      crypto.createPublicKey({ key, format: 'jwk' }),
      Buffer.from(s, 'base64url'),
    ),
  );
  assert.deepEqual(
    [claims.aud, claims.world, claims.name, claims.sub, claims.iss],
    [at.origin, 'world10', 'Anna', got.j.you.id, O.base],
  );
  const secret = fs.readFileSync(path.join(O.dir, 'pass-key.pem'), 'utf8').split('\n')[1];
  assert(!(got.t + JSON.stringify(key) + O.log()).includes(secret) && !key.d);
  for (const k of [ANNA, anna.cookie]) assert(!got.t.includes(k), 'a key of the player is in the answer');
  assert((await seat(anna, { sig: at.sig, tab })).j.ok);
  assert((await seat(anna, { tab, bye: 1 })).j.ok);
  assert.equal((await pass(anna, { sig: at.sig, tab })).j.error, 'seat');
  const told = await anna.ask('/api/world/report', { id: 'elsewhere', why: 'private' });
  assert(told.j.ok && !told.t.includes('my-city'), told.t);
  assert(fs.readFileSync(path.join(O.dir, 'reports.jsonl'), 'utf8').includes(URL1));

  // after a power cut it is the same world, with the same key; a changed one is another page; removed is removed
  await O.again();
  assert.deepEqual((await place(anna)).elsewhere, at);
  assert.deepEqual((await anna.ask('/api/world/pass/key')).j, key);
  const anew = await done(ANNA, 'make?replace=' + id, code({ ...CITY, seats: 1 })),
    next = /as move (m\d+)/.exec(anew)[1],
    now = (await place(anna)).elsewhere;
  assert(now.sig !== at.sig && now.seats === 1, JSON.stringify(now));
  await done(ANNA, 'remove/' + next);
  assert.equal((await place(anna)).elsewhere, undefined);
  assert.equal((await seat(anna, { sig: now.sig })).j.error, 'none');
}
module.exports = { pure };

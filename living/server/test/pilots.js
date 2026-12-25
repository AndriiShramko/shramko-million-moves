// The settings of a pilot stay with the player: what the server keeps, and how two browsers of one person agree (client/kept.js)
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  vm = require('vm');
const { Pilots, MAX } = require('../pilots.js'),
  { Store } = require('../store.js');
const KEPT = fs.readFileSync(path.join(__dirname, '..', '..', 'client', 'kept.js'), 'utf8');
const quiet = () => new Promise((go) => setImmediate(() => setImmediate(go)));

// a browser: its own memory and its own clock. who: the player it belongs to, or null
function browser(server, who, disk = {}) {
  const b = { who, disk, other: 0, waits: [] };
  const box = {
    window: {},
    localStorage: disk,
    clearTimeout: () => {
      b.waits = [];
    },
    setTimeout: (f) => b.waits.push(f),
  };
  vm.runInNewContext(KEPT, box);
  b.set = { drone: 'five', by: 'keys', profiles: {}, last: '' };
  const ask = async (post, body) => {
    if (b.offline) throw new Error('no network');
    const [code, r] = await server.answer(b.who && !b.who.guest ? b.who.id : '', post, {
      ours: () => true,
      limit: () => true,
      read: async () => body,
    });
    if (code !== 200) throw new Error('http ' + code);
    return JSON.parse(JSON.stringify(r));
  };
  b.kept = box.window.MMKept({
    set: b.set,
    me: () => b.who,
    get: () => ask(false),
    post: (u, body) => ask(true, JSON.parse(JSON.stringify(body))),
    other: () => {
      b.other++;
    },
  });
  b.change = async (o) => {
    Object.assign(b.set, o);
    b.kept.keep();
    for (const f of b.waits.splice(0)) await f();
    await quiet();
  };
  b.join = async () => {
    await b.kept.join();
    await quiet();
  };
  return b;
}

async function pure(test) {
  await test('pilots: the server keeps plain data only, not too much of it, gives it back after a restart, and forgets it with the player', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-pilots-')),
      file = path.join(dir, 'w.jsonl'),
      db = new Store(file).load(),
      c = { t: 1e12 },
      S = new Pilots({ db, now: () => c.t });
    assert.deepEqual(S.get('p1'), { n: 0 });
    assert.equal(
      S.put('p1', { drone: 'cine', own: { 'physics.twr': 12 }, saved: [{ name: 'Быстрый', line: 'x' }] }).n,
      1,
    );
    assert.equal(S.put('p1', { drone: 'race' }).n, 2);
    assert.equal(S.get('p1').set.drone, 'race');
    assert.deepEqual(S.get('p2'), { n: 0 });
    for (const bad of [
      null,
      'text',
      5,
      [1],
      { a: NaN },
      { a: () => 1 },
      JSON.parse('{"__proto__":{"x":1}}'),
      { a: { constructor: 1 } },
      { a: 'x'.repeat(6001) },
    ])
      assert(S.put('p1', bad).error, JSON.stringify(bad));
    let deep = {};
    for (let i = 0; i < 12; i++) deep = { deep };
    assert(S.put('p1', deep).error);
    const much = {};
    for (let i = 0; i < 40; i++) much['k' + i] = 'x'.repeat(MAX / 30);
    assert.equal(S.put('p1', much).error, 'too big');
    assert.equal(S.get('p1').n, 2);
    await db.flush();
    c.t += 6 * 60000;
    S.put('p3', { drone: 'cine' });
    assert.deepEqual([...S.fresh.keys()], ['p3']);
    assert.equal(S.get('p1').set.drone, 'race');
    db.close();
    const again = new Store(file).load(),
      T = new Pilots({ db: again });
    assert.deepEqual(T.get('p1'), { n: 2, set: { drone: 'race' } });
    assert.equal(T.get('p3').set.drone, 'cine');
    T.forget('p1');
    await again.flush();
    assert.deepEqual(T.get('p1'), { n: 0 });
    again.close();
    fs.rmSync(dir, { recursive: true });
  });

  await test('pilots: another browser and a cleared one fly with the settings of the player, and nothing made by hand is lost', async () => {
    const store = new Map(),
      S = new Pilots({
        db: {
          get: (k) => store.get(k) || null,
          put: (k, n, f) => store.set(k, JSON.parse(f())),
          del: (k) => store.delete(k),
        },
      });
    const ola = { id: 'p7' },
      home = browser(S, null);
    // before the person has a player: everything stays in this browser, and goes to the player as soon as there is one
    await home.change({ drone: 'cine', own: { 'input.expo': 0.4 }, profiles: { radioA: { map: [0, 1] } } });
    assert.equal(store.size, 0);
    home.who = { id: 'g1', guest: true };
    await home.join();
    assert.equal(store.size, 0);
    home.who = ola;
    await home.join();
    assert.equal(S.get('p7').set.drone, 'cine');
    // what belongs to one computer does not travel
    assert(!('by' in S.get('p7').set) && !('last' in S.get('p7').set) && !('of' in S.get('p7').set));
    // a phone that measured another radio before: the settings of the player come, and the radio stays
    const phone = browser(S, null);
    phone.set.by = 'touch';
    await phone.change({
      drone: 'whoop',
      profiles: { radioB: { map: [3, 2] } },
      saved: [{ name: 'Phone', line: 'y' }],
    });
    phone.who = ola;
    await phone.join();
    assert.equal(phone.set.drone, 'cine');
    assert.equal(phone.set.by, 'touch');
    assert.equal(phone.other, 1);
    assert.deepEqual(Object.keys(phone.set.profiles).sort(), ['radioA', 'radioB']);
    assert.deepEqual(Object.keys(S.get('p7').set.profiles).sort(), ['radioA', 'radioB']);
    assert.equal(S.get('p7').set.saved[0].name, 'Phone');
    // later the newest change counts, in both directions
    await home.join();
    assert.equal(home.set.saved.length, 1);
    await home.change({ drone: 'race' });
    await phone.join();
    assert.equal(phone.set.drone, 'race');
    // without a network the change waits here and goes out with the next visit
    phone.offline = true;
    await phone.change({ drone: 'five' });
    await phone.join();
    assert.equal(phone.set.drone, 'five');
    phone.offline = false;
    const later = browser(S, ola, phone.disk);
    assert.equal(later.set.drone, 'five');
    await later.join();
    assert.equal(later.set.drone, 'five');
    assert.equal(S.get('p7').set.drone, 'five');
    // a cleared browser
    const empty = browser(S, ola);
    await empty.join();
    assert.equal(empty.set.drone, 'five');
    assert.equal(empty.set.own['input.expo'], 0.4);
    // a browser where nobody has ever flown writes nothing
    const other = browser(S, { id: 'p8' });
    await other.join();
    assert.deepEqual(S.get('p8'), { n: 0 });
    // the goggles offer the calm drone only where nobody has ever set anything (goggles.js)
    assert.equal(other.kept.any, false);
    assert.equal(later.kept.any, true);
    await other.change({ drone: 'race' });
    assert.equal(other.kept.any, true);
    assert.equal(browser(S, null, other.disk).kept.any, true);
  });
}

async function server(test, req) {
  await test('pilots over the wire: only the page of a player reads and changes the settings; a guest, a stranger and another site get nothing', async () => {
    const born = async (name) => {
      const first = await fetch(req.base + '/api/world/invite', {
        method: 'POST',
        body: '{}',
        headers: { origin: req.base },
      });
      const cookie = first.headers
          .getSetCookie()
          .map((c) => c.split(';')[0])
          .join('; '),
        k = (await first.json()).key;
      await req(`/w/${k}/start`, name);
      await req('/api/world/me', undefined, { cookie });
      return { cookie, k };
    };
    const a = await born('Pilot Ada'),
      b = await born('Pilot Bo'),
      U = '/api/world/pilot',
      as = (p, h) => Object.assign({ cookie: p.cookie }, h);
    assert.deepEqual((await req(U, undefined, as(a))).j, { n: 0 });
    const put = await req(U, { set: { drone: 'race' } }, as(a));
    assert.equal(put.j.n, 1, put.t);
    assert.deepEqual((await req(U, undefined, as(a))).j, { n: 1, set: { drone: 'race' } });
    assert.deepEqual((await req(U, undefined, as(b))).j, { n: 0 });
    assert.deepEqual((await req(U)).j, { n: 0 });
    assert.deepEqual((await req(U + '?k=' + a.k)).j, { n: 0 }, 'a key in the address opens the settings');
    assert.deepEqual((await req(U, { set: { drone: 'cine' } })).j, { n: 0 });
    assert.equal((await req(U, { set: { drone: 'cine' } }, as(a, { origin: 'https://evil.example' }))).s, 403);
    assert.equal((await req(U, { set: 'x' }, as(a))).s, 400);
    assert.equal((await req(U, undefined, as(a))).j.set.drone, 'race');
  });
}
module.exports = { pure, server };

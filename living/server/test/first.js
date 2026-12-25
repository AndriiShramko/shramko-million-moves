// The first minutes of a player: what the page shows and says while somebody new comes in.
'use strict';
const assert = require('assert');
const fs = require('fs'),
  path = require('path'),
  vm = require('vm'),
  { pathToFileURL } = require('url');
const { inside, CLIENT } = require('./module.js'),
  CARDS = require(path.join(CLIENT, 'cards.js')),
  { World } = require('../world.js'),
  { Pick } = require('../pick.js');

// me.js in a page that looks at somebody else's meadow. answers: what the server says to "who am I", one after the other
const page = (answers) => {
  const eye = { x: 81, z: 145 },
    target = {
      set: (x, y, z) => Object.assign(eye, { x, z }),
    },
    here = {
      key: 'cookie',
      me: null,
      following: true,
      focus: null,
      manual: false,
      fitAt: 9,
      Q: { bar() {}, inbox() {} },
      E: { tick: () => seen.push([eye.x, eye.z]) },
    },
    seen = [],
    P = inside(
      'me.js',
      { localStorage: {}, window: {} },
      { get: async () => answers.shift(), own: (e) => e, post() {}, chests() {}, here, target, S: { mine: {} } },
    );
  return { P, here, eye, seen };
};
const guest = { id: 'p7', name: 'Guest', guest: true, at: [100, 102, 0] },
  rita = { id: 'p8', name: 'Newcomer 8', at: [178, 114, 0] };

exports.pure = async (test) => {
  await test('page: a new player sees their own place the moment it is ready, whichever clock of the page hears of it first', async () => {
    const { P, here, eye, seen } = page([guest, rita, rita]);
    await P.mine();
    assert.deepEqual(eye, { x: 81, z: 145 }, 'a guest looks where the page leads them');
    // as eye.js:look leaves it: the picture stands over the meadow of somebody else
    Object.assign(here, { following: false, focus: [81, 145], manual: true });
    await P.mine();
    assert.deepEqual(eye, { x: 178, z: 114 });
    assert.deepEqual([here.following, here.focus, here.manual], [true, null, false]);
    assert.deepEqual(seen.pop(), [178, 114], 'the page says "ready" only after it looks there');
    // the same person once more: whoever looks around is left alone
    Object.assign(here, { following: false, focus: [20, 30] });
    Object.assign(eye, { x: 20, z: 30 });
    await P.mine();
    assert.deepEqual([eye, here.following, here.focus], [{ x: 20, z: 30 }, false, [20, 30]]);
  });

  // more than 24 of them stopped the drawing of all circles and chests from there on
  await test('page: a world with many thank-yous has 24 flowers, and its card says how many there are', () => {
    const box = { exports: {}, module: {} };
    vm.runInNewContext(fs.readFileSync(path.join(CLIENT, 'three.min.js'), 'utf8'), box);
    const T = box.exports,
      M = { plots: [{ p: 'p1', x: 48, z: 48, k: 3 }], circles: [], worlds: [], loot: [] },
      R = inside(
        'rings.js',
        {},
        {
          T,
          M,
          LH: 6,
          scene: new T.Scene(),
          body: () => new T.Group(),
          lit: new T.MeshBasicMaterial(),
          shape: () => ({ still: new T.BoxGeometry() }),
          P: new Map([['p1', { name: 'Vera', thx: 31 }]]),
          here: { Q: { ring: () => true, spots: () => [], own: () => false } },
        },
      );
    R.rings();
    assert.equal(
      R.ringG.children.reduce((n, m) => n + m.count, 0),
      24,
    );
    const say = (k, v) => k + (v ? JSON.stringify(v) : ''),
      card = (thx) => CARDS.cards({ say, npc: {} }).world({ p: 'p1', by: 'Vera', let: {}, thx }, { id: 'p2' }, {}).text;
    assert(card(31).includes('flowers{"n":31}.'), card(31).join(' | '));
    assert(!card(0).join().includes('flowers'));
  });

  // on a Russian page a new player was called "Newcomer 8", in the only words there that nobody could read
  await test('page: who has no name yet is called so in the language of the page, and only they are', async () => {
    const words = async (code) => {
        const { build } = await import(pathToFileURL(path.join(CLIENT, 'words.js')).href),
          file = (c) => JSON.parse(fs.readFileSync(path.join(CLIENT, 'lang', c + '.json'), 'utf8'));
        return build(file('en'), file(code), code);
      },
      told = {
        id: 'p8',
        name: 'Newcomer 8',
        by: 'Newcomer 12',
        say: 'I am "Newcomer 8"',
        what: 'Newcomer 8 and a cat',
      },
      net = (S) =>
        inside(
          'net.js',
          { fetch: async () => ({ ok: true, text: async () => JSON.stringify(told) }) },
          { S, MMNpc: () => (o) => o, here: { key: 'cookie' } },
        );
    const ru = await words('ru');
    for (const ask of ['get', 'post'])
      assert.deepEqual(
        { ...(await net(ru)[ask]('me')) },
        Object.assign({}, told, { name: 'Новичок 8', by: 'Новичок 12' }),
      );
    assert.deepEqual({ ...(await net(await words('en')).get('me')) }, told);
    const back = ['Новичок 8', 'новичок 8', 'Рита', 'Рита 8', 'Новичок 8 и кот', undefined].map(ru.unnamed);
    assert.deepEqual(back, ['Newcomer 8', 'Newcomer 8', '', '', '', '']);
    // the sentence for the AI has the name that the server finds
    assert(ru.say('c_see', { world: 'Новичок 8' }).includes('«Newcomer 8»'), ru.say('c_see', { world: 'Новичок 8' }));
  });

  // they touched their tower, then a cat, said "make it blue" to their AI, and it went for the tower
  await test('page: a touch of something that a chat can not name ends what "this" was before', () => {
    const three = { exports: {}, module: {} },
      on = {},
      said = [];
    vm.runInNewContext(fs.readFileSync(path.join(CLIENT, 'three.min.js'), 'utf8'), three);
    const T = three.exports,
      cat = { v: 'cat', d: 0 };
    let beast = null,
      wide = null,
      race = false;
    inside(
      'input.js',
      { innerWidth: 800, innerHeight: 600, addEventListener() {}, performance, console },
      {
        T,
        cam: new T.PerspectiveCamera(),
        canvas: { addEventListener: (k, f) => (on[k] = f), setPointerCapture() {} },
        scene: new T.Scene(),
        $: () => ({}),
        A: new Map(),
        EDGE: 100,
        LH: 6,
        M: { moves: [], loot: [], circles: [] },
        target: new T.Vector3(),
        vis: () => true,
        level() {},
        press() {},
        order() {},
        alone() {},
        windowKey() {},
        here: {
          ST: [],
          VL: 0,
          dist: 40,
          me: null,
          Q: { touched() {}, tap: () => false, ground: () => said.push('ground'), point: (b) => said.push(b) },
          Y: { at: (x, y, w) => (w ? wide : beast), tap: (v) => said.push(v) },
          RC: { tap: () => race },
        },
      },
    );
    const tap = () => {
      said.length = 0;
      on.pointerdown({ pointerId: 1, clientX: 400, clientY: 300 });
      on.pointerup({ pointerId: 1, clientX: 400, clientY: 300, type: 'pointerup' });
      return JSON.stringify(said);
    };
    beast = cat;
    assert.equal(tap(), '["cat",{}]', 'an animal');
    beast = null;
    wide = cat;
    assert.equal(tap(), '["cat",{}]', 'an animal close beside the finger');
    race = true;
    assert.equal(tap(), '[{}]', 'the board of a race');
  });

  await test('page: ... and then the chat hears of no "this" any more', () => {
    const w = new World({}),
      p = w.join({ name: 'Rita' }),
      P = new Pick({ W: () => w, TASKS: {}, limit: () => true, text: String, now: () => 1e12 });
    P.point(p, { x: 3, z: 5 });
    assert(P.pointed(p));
    assert.deepEqual(P.point(p, {}), { ok: true });
    assert.equal(P.pointed(p), '');
  });
};

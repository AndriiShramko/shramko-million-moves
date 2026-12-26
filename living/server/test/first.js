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

const three = () => {
  const box = { exports: {}, module: {} };
  vm.runInNewContext(fs.readFileSync(path.join(CLIENT, 'three.min.js'), 'utf8'), box);
  return box.exports;
};
// input.js with a finger: gives back a tap in the middle of the screen. What is not given does nothing
const finger = (T, given, parts) => {
  const on = {},
    nothing = () => {};
  inside(
    'input.js',
    { innerWidth: 800, innerHeight: 600, addEventListener: nothing, performance, console },
    {
      T,
      cam: new T.PerspectiveCamera(),
      canvas: { addEventListener: (k, f) => (on[k] = f), setPointerCapture: nothing },
      scene: new T.Scene(),
      $: () => ({}),
      A: new Map(),
      EDGE: 100,
      LH: 6,
      M: { moves: [], loot: [], circles: [] },
      target: new T.Vector3(),
      vis: () => true,
      level: nothing,
      press: nothing,
      order: nothing,
      alone: nothing,
      windowKey: nothing,
      step: nothing,
      under: () => null,
      lift: () => 0,
      ...given,
      here: { ST: [], VL: 0, dist: 40, me: null, ...parts },
    },
  );
  return (clientX = 400, pointerType = 'mouse') => {
    const e = { pointerId: 1, clientX, clientY: 300, pointerType };
    on.pointerdown(e);
    on.pointerup({ ...e, type: 'pointerup' });
  };
};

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

  await test('page: whoever gets out of a boat or a drone looks at it, not at what the page wanted to show on the way', () => {
    const at = [0, 0],
      here = { dist: 40, VL: 0, manual: false, following: true, focus: null, aim: 0, fitAt: 9, Q: { bar() {} } },
      node = { classList: { toggle() {} }, setAttribute() {} },
      E = inside(
        'eye.js',
        {},
        {
          $: () => node,
          A: new Map(),
          CH: new Map(),
          here,
          M: { circles: [] },
          plotOf: () => 0,
          target: { set: (x, y, z) => Object.assign(at, [x, z]) },
        },
      ),
      out = E.hold(10, 20);
    assert.deepEqual([at, here.following, here.dist], [[10, 20], false, 120]);
    E.look(500, 600, 84); // a move of theirs is new, while they sail
    out(30, 40);
    assert.deepEqual([at, here.focus, here.aim, here.dist, here.following], [[30, 40], null, 0, 40, false]);
  });

  // more than 24 of them stopped the drawing of all circles and chests from there on
  await test('page: a world with many thank-yous has 24 flowers, and its card says how many there are', () => {
    const T = three(),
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
    const said = [],
      cat = { v: 'cat', d: 0 };
    let beast = null,
      wide = null,
      race = false;
    const click = finger(
        three(),
        {},
        {
          Q: { touched() {}, tap: () => false, ground: () => said.push('ground'), point: (b) => said.push(b) },
          Y: { at: (x, y, w) => (w ? wide : beast), tap: (v) => said.push(v) },
          RC: { tap: () => race },
        },
      ),
      tap = () => {
        said.length = 0;
        click();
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

  // "make this blue": the finger was on the roof of the house, the page took it for the ground behind and told the chat nothing
  await test('page: a thing is touched wherever it is seen, on its roof and in its corner, but not through a wall and not on a floor', () => {
    const T = three(),
      scene = new T.Scene(),
      cam = new T.PerspectiveCamera(42, 800 / 600, 0.1, 400),
      looks = [
        [[0, 0, 0, 6, 3, 6, '#ffffff']],
        [[0, 0, 0, 30, 0.2, 30, '#ffffff']],
        [
          [0, 0, 0, 6, 3, 6, '#ffffff'],
          [0, 3, 0, 1, 1, 1, '#ff0000', 'spin'],
        ],
      ],
      own = { T, scene, A: new Map(), CH: new Map(), LH: 6, M: { hands: [] }, vis: () => true },
      here = { D: looks.map((look) => ({ look, poses: {}, ext: look[0][3] / 2 })), ST: [], VL: 0, dist: 40, me: null },
      shapes = inside('shapes.js', { console }, { T, formed: null, dressed: (m) => m }),
      { body, formOf, many, parts, tinted } = shapes,
      { stills } = inside(
        'things.js',
        {},
        {
          T,
          scene,
          body,
          formOf,
          many,
          parts,
          tinted,
          A: own.A,
          here,
          LH: 6,
          M: own.M,
          figure: null,
          laid: () => null,
          lift: () => 0,
        },
      ),
      { under } = inside(
        'under.js',
        { innerWidth: 800, innerHeight: 600 },
        { T, cam, A: own.A, CH: own.CH, here, LH: 6, vis: own.vis },
      );
    // one still thing with this look in the middle of a place, as the server tells it
    const place = (id, look) => {
      const ch = { k: 1, ox: 0, oz: 0, g: new T.Group(), used: new Set(), d: { still: [[id, 0, 0, 0, 1, look]] } };
      for (const c of [...scene.children]) scene.remove(c);
      own.A.clear();
      own.CH.set(1, ch);
      scene.add(ch.g);
      stills(ch);
      here.ST = ch.st;
      return ch;
    };
    let said = '',
      board = true;
    const nobody = { at: () => null, tap: () => false },
      click = finger(
        T,
        { cam, under, A: own.A },
        {
          Q: {
            touched() {},
            tap: () => false,
            asks: () => board,
            info: (a) => (said = 'thing ' + a.id),
            ground: () => (said = 'ground'),
          },
          Y: nobody,
          RC: nobody,
        },
      );
    // the eye looks at one spot, from the front and from above
    const tap = (x, y, z) => {
      said = '';
      cam.position.set(x, y + 30, z + 25);
      cam.lookAt(x, y, z);
      cam.updateMatrixWorld(true);
      scene.updateMatrixWorld(true);
      click();
      return said;
    };
    place(7, 0);
    assert.equal(tap(2.8, 3, -2.8), 'thing 7', 'the far corner of the roof');
    assert.equal(tap(-2.8, 0.7, 3), 'thing 7', 'the foot of its wall');
    assert.equal(tap(5, 0, 5), 'ground', 'the grass beside it');
    // the right wall ends somewhere on the row of the middle of the picture: a finger beside it means a board, an arrow does not
    tap(0, 1.5, 0);
    let end = 400;
    while ((click(end), said) !== 'ground') end++;
    assert(end > 420, 'the wall is wider than its middle');
    const by = (dx, how) => (click(end + dx, how), said);
    assert.equal(by(8, 'touch'), 'thing 7', 'a finger at the edge of a board');
    assert.equal(by(8, 'mouse'), 'ground', 'an arrow beside it');
    assert.equal(by(24, 'touch'), 'ground', 'a finger on the grass');
    board = false;
    assert.equal(by(8, 'touch'), 'ground', 'a finger beside a house walks there');
    board = true;
    place(8, 2);
    assert.equal(tap(2.8, 3, -2.8), 'thing 8', 'a thing with a part that turns');
    place(9, 1);
    assert.equal(tap(11, 0.2, 9), 'ground', 'a floor is for walking');
    const wall = new T.Mesh(new T.BoxGeometry(12, 9, 0.5), new T.MeshBasicMaterial());
    wall.position.set(0, 4.5, 5);
    place(7, 0).g.add(wall);
    assert.equal(tap(-2.8, 0.7, 3), 'ground', 'a house behind a wall');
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

// A real place is large and lies on the server of others: nothing of it is asked for before the visitor has said yes, a no is kept, there is one card for all
// such questions, and never more comes than the card said. And what a pilot does not see: the inside of the own head. test/splat.js calls it.
'use strict';
const assert = require('assert');
const { inside } = require('./module.js'),
  { Space } = require('../../client/solid.js'),
  Heights = require('../../client/heights.js'),
  { deep } = require('../../client/scan-ground.js');
const MB = 1048576,
  wait = () => new Promise((r) => setTimeout(r, 5));

// a page with scan.js in it. keep: the memory of its browser, o: { renderer, me, thumb: is it a phone }
function page(keep, o = {}) {
  const node = () => ({
      hidden: false,
      style: {},
      l: [],
      append(...l) {
        this.l.push(...l);
      },
      replaceChildren(...l) {
        this.l = l;
      },
    }),
    cards = [],
    opened = [],
    lines = [],
    S = { say: (k, v) => k + ' ' + JSON.stringify(v) },
    none = () => {},
    gl = {
      capabilities: { isWebGL2: true },
      domElement: { addEventListener: none },
      getContext: () => ({
        getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 1 }),
        getParameter: () => o.renderer || 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060)',
      }),
    },
    phone = () => ({ matches: !!o.thumb }),
    box = {
      console,
      URL,
      performance,
      setTimeout,
      fetch: async () => ({ ok: false }),
      navigator: {},
      matchMedia: phone,
      window: { matchMedia: phone },
      localStorage: { getItem: (k) => keep.get(k) || null, setItem: (k, v) => keep.set(k, String(v)) },
      document: {
        hidden: false,
        createElement: (k) => {
          const n = Object.assign(node(), { kind: k });
          if (k === 'section') cards.push(n);
          if (k === 'div') lines.push(n);
          return n;
        },
        body: { append: none },
      },
    },
    here = { place: null, me: { id: o.me || 'p2' } },
    Ask = inside('ask.js', box);
  class One {
    constructor(a) {
      Object.assign(this, a, { state: 'open', shown: 0, whole: true, splats: { root: {} }, mb: 0, a });
      opened.push(this);
    }
    draw() {
      this.shown = 9;
    }
    stop() {}
  }
  const ScanAsk = inside('scan-ask.js', box, { ...Ask, STORE: 'https://store.example', S }),
    Scan = inside('scan.js', box, {
      ...{ rise: Heights.rise, wrong: Heights.wrong, API: '/', guest: none, post: async () => ({}), todo: new Set() },
      ...ScanAsk,
      ...{ land: () => null, lay: none, lift: () => 0, lifted: () => '' },
      ...{ One, Plain: { plain: none, earth: () => null, blocks: none }, gl, scene: { add: none } },
      ...{ CH: new Map(), here, modelled: none, styled: none, S },
    }),
    texts = (n) => [n.textContent, ...(n.l || []).map((e) => (typeof e === 'string' ? e : texts(e)))].join(' ');
  return {
    Ask,
    Scan,
    here,
    opened,
    card: cards[0],
    said: () => texts(cards[0]),
    line: () => texts(lines[0]),
    look: (n = 3) => {
      for (let i = 0; i < n; i++) Scan.tend({ updateMatrixWorld: none });
    },
    // 0: yes, 1: no
    press: (i) => cards[0].l[cards[0].l.length - 1].l[i].onclick(),
    button: () => lines[0].l.find((e) => e.kind === 'button'),
  };
}
const place = (id, more) => ({
  id: 'p1',
  splat: { m: 5, id, sig: id + '-', at: [0, 0], up: 0, turn: 0, size: 1, name: 'Square' },
  ...more,
});

async function pure(test) {
  await test('splat ask: nothing goes to the store before a yes, not for the owner either; the card says from where and how much', () => {
    for (const me of ['p1', 'p2']) {
      const keep = new Map(),
        P = page(keep, { me });
      P.here.place = place('aaaaaa');
      P.look();
      assert.equal(P.opened.length, 0, 'it is loaded without a question');
      assert(P.Scan.stands(), 'nobody can fly before the question has an answer');
      assert(!P.card.hidden && /"mb":250/.test(P.said()) && /store\.example/.test(P.said()), P.said());
      P.press(0);
      P.look();
      assert.deepEqual([P.opened.length, P.opened[0].a.mb, P.card.hidden], [1, 250, true], 'not what the card said');
      // the next visit and another version of the same scene need no question, another scene does
      const Q = page(keep, { me });
      Q.here.place = place('aaaaaa');
      Q.look();
      assert.deepEqual([Q.opened.length, Q.card.hidden], [1, true], 'the same question comes twice');
      Q.here.place = place('bbbbbb');
      Q.look();
      assert.deepEqual([Q.opened.length, Q.card.hidden], [1, false]);
    }
  });

  await test('splat ask: a no is kept, the world stays playable, and a yes is still possible later', () => {
    const keep = new Map(),
      P = page(keep);
    P.here.place = place('aaaaaa');
    P.look();
    P.press(1);
    P.look();
    const Q = page(keep);
    Q.here.place = place('aaaaaa');
    Q.look();
    for (const X of [P, Q]) {
      assert.deepEqual([X.opened.length, X.card.hidden], [0, true], 'a no is no no');
      assert(X.Scan.stands() && !X.Scan.up(), 'the world waits for a scan that will not come');
      assert.match(X.line(), /scLoad \{"mb":250\}/);
    }
    Q.button().onclick();
    assert(!Q.card.hidden);
    Q.press(0);
    Q.look();
    assert.equal(Q.opened.length, 1);
  });

  await test('splat ask: a phone and a weak graphics card are offered less, and the finer picture is a question of its own', () => {
    for (const o of [{ thumb: true }, { renderer: 'ANGLE (Intel, Intel(R) UHD Graphics 620)' }]) {
      const P = page(new Map(), o);
      P.here.place = place('aaaaaa');
      P.look();
      assert.match(P.said(), /"mb":60/);
      P.press(0);
      P.look();
      assert.deepEqual([P.opened[0].a.mb, P.opened[0].a.most], [60, 250000]);
    }
    const P = page(new Map());
    P.here.place = place('aaaaaa');
    P.look();
    P.press(0);
    P.look();
    P.button().onclick();
    assert(/"mb":800/.test(P.said()) && !P.card.hidden && P.opened.length === 1);
    P.press(1);
    P.look();
    assert.deepEqual([P.opened.length, P.Scan.up()], [1, true], 'a no to the finer picture took the place away');
    P.button().onclick();
    P.press(0);
    P.look();
    assert.deepEqual([P.opened.length, P.opened[1].a.mb], [2, 800]);
  });

  await test('splat ask: what has come already counts when the same place is opened again', () => {
    const P = page(new Map());
    P.here.place = place('aaaaaa');
    P.look();
    P.press(0);
    P.look();
    P.opened[0].mb = 100;
    P.here.place = place('bbbbbb');
    P.look();
    P.here.place = place('aaaaaa');
    P.look();
    assert.equal(P.opened[1].a.mb, 150);
  });

  await test('splat ask: the question about models and the one about a scan come one after the other on one card', () => {
    const P = page(new Map());
    let yes = 0;
    P.Ask.ask('models p1', { title: 'models', words: [], yes: 'y', no: 'n', sure: () => yes++, never() {} });
    P.here.place = place('aaaaaa');
    P.look();
    assert.match(P.said(), /models/);
    assert.equal(P.Ask.ask('models p1', { title: 'other', words: [] }), true);
    P.press(0);
    P.look();
    assert(yes === 1 && /scAsk/.test(P.said()) && !P.card.hidden);
    // whoever leaves the world is not asked about it any more
    P.here.place = null;
    P.look();
    assert(P.card.hidden);
  });

  await test('splat ask: never more bytes come than the card said, whatever the store says about their size', async () => {
    for (const honest of [true, false]) {
      let came = 0,
        begun = 0;
      const S = inside('scan-store.js', {
          URL,
          TextDecoder,
          Uint8Array,
          Response,
          Error,
          AbortController,
          AbortSignal,
          setTimeout,
          clearTimeout,
          fetch: async (url, o) => {
            let n = 0;
            if (o.method === 'GET') begun++;
            return {
              ok: true,
              status: 200,
              headers: { get: () => (honest ? String(MB) : null) },
              body: new ReadableStream(
                {
                  pull(c) {
                    if (n++ === 16) return c.close();
                    came += MB / 16;
                    return c.enqueue(new Uint8Array(MB / 16));
                  },
                },
                { highWaterMark: 0 },
              ),
            };
          },
        }),
        { folder } = await S.find('70b50d42', 5 * MB),
        r = await Promise.all(
          Array.from({ length: 12 }, (_, i) =>
            folder.get(`${i}.webp`).then(
              () => 'ok',
              (e) => e.why,
            ),
          ),
        );
      assert(r.includes('full') && !r.includes('big'), r.join());
      // of a store that hides the sizes a part of each stream may be on the way when it is stopped
      assert(came <= 5 * MB + (honest ? 0 : 12 * (MB / 16)), `${came / MB} MB came`);
      assert(folder.sum <= came && folder.due === 0, 'it counts wrong');
      if (honest) assert.deepEqual([r.filter((e) => e === 'ok').length, begun], [5, 12]);
      assert.equal(await folder.get('later.webp').catch((e) => e.why), 'full');
    }
  });

  await test('splat ask: a file whose line has gone quiet is begun anew, and given up after the second time', async () => {
    let tries = 0,
      good = 2;
    const S = inside('scan-store.js', {
        ...{ URL, TextDecoder, Uint8Array, Response, Error, AbortController, AbortSignal, clearTimeout },
        setTimeout: (f) => setTimeout(f, 20),
        fetch: async (url, o) => ({
          ok: true,
          status: 200,
          headers: { get: () => null },
          body: new ReadableStream({
            start(c) {
              if (o.method === 'GET' && ++tries < good)
                o.signal.addEventListener('abort', () => c.error(new Error('quiet')));
              else {
                c.enqueue(new Uint8Array(5));
                c.close();
              }
            },
          }),
        }),
      }),
      { folder } = await S.find('70b50d42');
    const got = await Promise.race([folder.get('a.webp'), new Promise((r) => setTimeout(r, 2000))]);
    assert(got && got.length === 5, 'it waits for ever');
    assert.equal(tries, 2);
    good = 99;
    assert.equal(await folder.get('b.webp').catch((e) => e.why), 'net');
    assert.equal(tries, 4);
  });

  await test('splat ask: a pilot never looks out of the own head, and still sees the person from farther away', () => {
    const { unseen } = inside('self.js', { Math }),
      me = { x: 10, z: 10, ly: 3 },
      eye = (x, y, z) => ({ x, y, z });
    assert(unseen({ on: true }, false, false, me, eye(10, 4, 10)), 'the hat hangs in the picture');
    assert(!unseen({ on: true }, false, false, me, eye(10, 4, 16)));
    assert(!unseen({ on: true }, false, true, me, eye(10, 4, 10)), 'seen from outside the person stays');
    assert(!unseen({ on: false }, false, false, me, eye(10, 4, 10)));
    assert(unseen({ on: true }, true, false, me, eye(99, 4, 10)) && unseen({ sits: true }, false, true, me, null));
  });

  await test('splat ask: without the scan the land stands there in plain, hard for whoever flies, and goes when the scan comes', async () => {
    const n = 20,
      g = { x: 0, z: 0, step: 2, n, k: n, h: Array(n * n).fill(30), open: '', start: null };
    for (let i = 0; i < n * n; i++) {
      const roof = i % n > 12;
      g.open += roof ? '0' : '1';
      if (roof) g.h[i] = 130;
    }
    const scene = new Set(),
      T = {
        BufferGeometry: class {
          setAttribute(k, v) {
            this[k] = v;
          }
          setIndex(l) {
            this.ix = l;
          }
          computeVertexNormals() {}
          dispose() {}
        },
        Float32BufferAttribute: class {
          constructor(l) {
            this.l = l;
          }
        },
        Mesh: class {
          constructor(a, b) {
            this.geometry = a;
            this.material = b;
          }
        },
        MeshLambertMaterial: class {
          dispose() {}
        },
      },
      P = inside(
        'scan-plain.js',
        { console },
        { ...Heights, deep, scene: { add: (m) => scene.add(m), remove: (m) => scene.delete(m) }, T },
      ),
      s = new Space();
    P.plain(g);
    const [m] = scene,
      ys = m.geometry.position.l.filter((_, i) => i % 3 === 1);
    assert.equal(Math.max(...ys), 13);
    assert(P.hides(20, 20) && !P.hides(60, 20));
    s.ground = P.earth();
    P.blocks(s, 20, 20);
    assert(Math.abs(s.dist(24, 6, 20) - 2) < 1e-6, 'the wall is ' + s.dist(24, 6, 20) + ' away');
    assert(Math.abs(s.dist(10, 4, 20) - 1) < 1e-6, 'the street is ' + s.dist(10, 4, 20) + ' below');
    P.plain(null);
    P.blocks(s, 20, 20);
    s.ground = P.earth();
    assert(scene.size === 0 && s.ground === null && s.dist(24, 6, 20) > 3, 'something of it is still there');
    await wait();
  });
}
module.exports = { pure };

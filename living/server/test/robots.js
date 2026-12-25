// Checks of the virtual drivers, who get better with every lap, and of the board: who is where and how far behind
'use strict';
const assert = require('assert'),
  W = require('../../client/ribbon.js'),
  KART = require('../../client/karting.js'),
  B = require('../../client/robots.js'),
  S = require('../../client/standing.js'),
  { inside } = require('./module.js'),
  { driver, GOOD } = require('./driver.js');
const K = KART.road(),
  R = K.main,
  L = R.len;

// the quickest way round that hands of a person can drive (driver.js)
function human() {
  const r = W.stand(K, 0),
    hand = driver(K, K.V, GOOD),
    laps = [];
  for (let t = 0, last = 0; t < 200 && laps.length < 3; t += W.STEP) {
    const was = r.g.top;
    W.step(K, r, W.keys(W.press(hand(r.c), K.V)), KART.deep);
    if (r.g.top > 0 && Math.floor(r.g.top / L) > Math.floor(Math.max(0, was) / L)) {
      laps.push(t - last);
      last = t;
    }
  }
  return laps;
}
const times = (d, n) => {
  const at = Array.from({ length: n + 1 }, (_, k) => (k ? d.arrives(L * k) : 0));
  return at.slice(1).map((t, i) => t - at[i]);
};

async function pure(test) {
  await test('robots: the limit is what human hands can do with this car, and none of them ever passes it', () => {
    const best = K.pace.lap / Math.min(...human());
    assert(
      Math.abs(best - B.LIMIT) < 0.02,
      'the best lap of human hands is ' + best.toFixed(3) + ' of the pace, LIMIT says ' + B.LIMIT,
    );
    for (const level of [0.4, 0.62, 0.83, 0.9])
      for (let no = 0; no < 8; no++) {
        const l = times(B.driver(K, { seed: 31, level }, no), 40);
        assert(Math.min(...l) >= K.pace.lap / B.LIMIT - 0.01, 'robot ' + no + ' drives ' + Math.min(...l));
        assert(l[39] < (K.pace.lap / B.LIMIT) * 1.14, 'robot ' + no + ' never becomes good: ' + l[39]);
      }
  });
  await test('robots: calm at first, better with every lap, with fewer mistakes', () => {
    // a beginner needs 76 s for a lap, that is level 0.62: every one of them can be overtaken in the first lap
    const start = B.begin(0.62),
      all = [0, 1, 2, 3, 4, 5, 6, 7].map((no) => B.driver(K, { seed: 77, level: start }, no));
    for (const d of all) {
      const l = times(d, 12);
      assert(l[0] > K.pace.lap / 0.62 + 3, 'a beginner can not pass this one: ' + l[0]);
      for (let k = 1; k < 6; k++) assert(l[k] < l[k - 1], 'lap ' + (k + 1) + ' is not better: ' + l);
      assert(l[11] < l[0] * 0.65, 'it has hardly learned: ' + l);
    }
    // the same bends, driven by many of them: how often it goes wrong at the beginning and at the end
    let early = 0,
      late = 0;
    for (let seed = 1; seed < 40; seed++) {
      const d = B.driver(K, { seed, level: 0.45 }, 2),
        end = d.arrives(L * 30);
      for (const [a] of d.errs)
        if (a < d.P[d.P.length - 1])
          a < 3 * K.pace.lap ? early++ : a > 20 * K.pace.lap && a < 23 * K.pace.lap && late++;
      assert(end > 0);
    }
    assert(early > late * 4 && early > 60, `mistakes: ${early} in the first three laps, ${late} later`);
    assert(
      B.begin(0.8) > B.begin(0.7) && B.begin(1) < B.LIMIT && B.begin(0.2) >= 0.4,
      'the first lap does not follow the person',
    );
  });
  await test('robots: whoever asks, in whatever order, gets the same place, and nobody jumps', () => {
    const h = { seed: 5, level: 0.6 },
      a = new B.Driver(K, h.level, h.seed, 2),
      b = new B.Driver(K, h.level, h.seed, 2),
      o = {},
      q = {};
    b.at(900, q);
    let last = null;
    for (let t = 0; t < 300; t += 0.05) {
      a.at(t, o);
      b.at(t, q);
      assert.deepEqual(o, q);
      if (last !== null) assert(o.s >= last - 0.01 && o.s - last < 2.2, 'it jumps at ' + t + ': ' + last + ' ' + o.s);
      last = o.s;
      const e = R.at(o.s, 0, {});
      assert(Math.abs(o.lat) <= e.hw - 1, 'it drives through the wall');
    }
    for (const far of [10, L, 2.5 * L]) assert(Math.abs(a.at(a.arrives(far), {}).s - far) < 0.01);
    const l = [20, 60, 120, 240].map((t) => a.coins(t));
    assert(l[0] <= l[1] && l[1] < l[2] && l[2] < l[3] && l[3] <= K.coins.length * 6, 'coins ' + l);
  });
  await test('board: whoever passes stands higher at once, side by side nobody dances, and the finish counts', () => {
    const key = (l) => l.map((r) => r.key).join(''),
      r = (key, far, more) => ({ key, far, fin: 0, coins: 0, ...more });
    let last = [...'abc'];
    assert.equal(key(S.order([r('a', 30), r('b', 20), r('c', 10)], {}, last)), 'abc');
    assert.equal(key(S.order([r('a', 30), r('b', 30.2), r('c', 10)], {}, last)), 'abc', 'the rows dance');
    assert.equal(key(S.order([r('a', 30), r('b', 31), r('c', 40)], {}, last)), 'cba');
    assert.equal(
      key(S.order([r('a', 990), r('b', 1000, { fin: 70000 }), r('c', 1005, { fin: 69000 })], {}, last)),
      'cba',
    );
    // for coins the most of them count, against the clock who came farthest
    assert.equal(
      key(
        S.order([r('a', 50, { coins: 1 }), r('b', 10, { coins: 4 }), r('c', 60, { coins: 1 })], { by: 'coins' }, last),
      ),
      'bca',
    );
    assert.equal(key(S.order([r('a', 50, { fin: 9 }), r('b', 70, { fin: 9 }), r('c', 60)], { limit: 9 }, last)), 'bca');
    assert.equal(S.order([], {}, []).length, 0);
  });
  await test('board: a best lap stands under its name, and on a phone the first one has his time in the only column', () => {
    const shown = {},
      page = (wide) => {
        const { hear, paint } = inside(
          'laps-rank.js',
          { performance: { now: () => 0 }, innerWidth: wide ? 1200 : 390, innerHeight: 800 },
          {
            $: () => null,
            Board: class {
              constructor(box, o) {
                Object.assign(this, { el: { remove() {} }, cols: o.cols.length });
              }
              title() {}
              show(l) {
                shown.l = l.map((r) => [r.name, ...r.cells]);
              }
            },
            nameOf: (n) => n,
            S: { raYou: 'You', bdGap: 'behind', bdBest: 'best lap', bdNow: 'this lap' },
            seat: { me: { id: 1 }, lap: null },
            time: (ms) => (ms / 1000).toFixed(3),
          },
        );
        hear([
          5,
          [
            [1, 'A', 1, 12000, 12000, 1, -1, 0],
            [2, 'B', 2, 13500, 13500, 1, -1, 0],
          ],
          [['Old', 11000]],
        ]);
        paint(1000);
        return shown.l;
      };
    assert.deepEqual([...page(true).map((r) => r.join('|'))], ['Old||11.000|', 'You|+1.00|12.000|', 'B|+2.50|13.500|']);
    assert.equal(page(false)[0].join('|'), 'Old|11.000|11.000|');
  });
  await test('board: the gap is the time since the first one was at the same point', () => {
    const T = new S.Trail();
    for (let t = 0; t <= 20; t += 0.1) T.put(t * 10, t);
    const first = { far: 200, when: (m) => T.when(m) };
    assert.equal(S.gap(first, first, 20), 0);
    assert(Math.abs(S.gap({ far: 150 }, first, 20) - 5) < 0.02, 'gap ' + S.gap({ far: 150 }, first, 20));
    // it turns round and comes back: the first time counts
    T.put(120, 30);
    T.put(201, 40);
    assert(Math.abs(T.when(150) - 15) < 0.02);
    assert.equal(T.when(-5), null);
    assert.equal(S.gap({ far: 900 }, first, 20), null);
    assert.equal(S.gap({ far: 1, fin: 9000 }, { far: 1, fin: 7000 }, 20), 2);
    assert(T.far.length < 60, 'it keeps ' + T.far.length + ' points of 200 metres');
  });
}
module.exports = { pure };

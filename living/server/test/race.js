// Checks of the race track: the road, the car, the virtual drivers, heats, laps, coins and everything one could cheat with
'use strict';
const assert = require('assert'),
  { Fly, CEILING, VALUE } = require('../fly.js'),
  { Race, LEAD, FIELD, LAPS } = require('../race.js'),
  { World } = require('../world.js'),
  { SIDE, plotXY, plotNo, ci } = require('../cells.js'),
  W = require('../../client/ribbon.js'),
  KART = require('../../client/karting.js'),
  M = require('../../client/solid.js');
const K = KART.road(),
  R = K.main,
  L = R.len,
  DT = 1 / 120;

// a race with a clock of its own
function place(db) {
  const c = { t: 1.8e12 },
    w = new World({ now: () => c.t }),
    fly = new Fly({ world: () => w, now: () => c.t, db }),
    race = (fly.race = new Race({ world: () => w, now: () => c.t, fly, db }));
  fly.load();
  race.load();
  return { c, w, fly, race };
}
// somebody who steers a car along the road. nerve: how fast into the bends (1: as fast as the grip allows), hand: how quick the hands are, plank: takes the short cut
function auto(o = {}) {
  o = { nerve: 0.8, gain: 3, hand: 10, look: 4, ...o };
  let steer = 0;
  const A = {},
    B = {};
  return (c) => {
    const v = W.speed(c),
      on = c.on || R;
    let T = R,
      s = c.s;
    if (on === K.cut) T = K.cut;
    else if (o.plank && s > K.cut.from + 2 && s < K.cut.from + 30) {
      T = K.cut;
      s = K.cut.find(c.x, c.y, c.z, -1, 0, {}).s;
    }
    let f = s + (T === K.cut ? 2.5 + v * 0.33 : o.look + v * 0.42);
    if (T === K.cut && f > K.cut.len) {
      f = K.cut.to + f - K.cut.len;
      T = R;
    }
    T.at(f, 0, A);
    const w = Math.atan2(A.x - c.x, -(A.z - c.z)),
      d = Math.atan2(Math.sin(w - c.yaw), Math.cos(w - c.yaw));
    let k = 0;
    for (const q of [0, 6, 12, 18, 24]) {
      on.at(s + q + v * 0.3, 0, B);
      k = Math.max(k, Math.abs(B.k));
    }
    let max = Math.sqrt((W.CAR.grip * o.nerve) / Math.max(k, 1e-4));
    if (o.plank && on === R && c.s > K.cut.from - 8 && c.s < K.cut.from + 40) max = 15;
    if (on === K.cut) max = 15;
    steer += (clamp1(d * o.gain) - steer) * Math.min(1, DT * o.hand);
    return { gas: v < max ? 1 : 0, brake: v > max + 2 ? 1 : 0, steer, slide: 0 };
  };
}
const clamp1 = (v) => Math.max(-1, Math.min(1, v));
// the page of a driver, as short as it can be: drives, says every 100 ms what was pressed since the last answer
function page(x, me, o = {}) {
  const go = x.race.go(me, o.go || {}, o.ip);
  assert(go.k, JSON.stringify(go));
  const p = { go, r: null, got: [], done: [], fin: 0, falls: 0, fixes: 0, slot: go.slot },
    hand = auto(o);
  let sim = W.stand(K, go.slot),
    log = [],
    base = 0,
    n = 0;
  p.heat = go.heat;
  p.car = () => sim.c;
  p.g = () => sim.g;
  p.sim = () => sim;
  // speed: how much of the real time the clock of this page counts
  p.step = () => {
    x.c.t += (DT * 1000) / (o.speed || 1);
    const h = p.r ? p.r.heat : p.heat;
    if (x.c.t >= h[1]) {
      const q = W.press((o.drive || hand)(sim.c));
      if (W.step(K, sim, W.keys(q), W.CAR, KART.deep)) p.falls++;
      const e = log[log.length - 1];
      if (e && !e.shut && q.every((v, i) => v === e.u[i + 1])) e.u[0]++;
      else log.push({ u: [1, ...q] });
      log[log.length - 1].t = (x.c.t - h[1]) * (o.speed || 1);
    }
    if (++n % 12 === 0 && !o.mute) p.say();
  };
  p.back = () => {
    W.back(K, sim);
    log.push({ u: [0], shut: 1, t: 0 });
  };
  p.say = (more) => {
    const l = log.slice(0, 300),
      e = l[l.length - 1];
    if (e) e.shut = 1;
    const r = x.race.tick({
      k: go.k,
      h: (p.r ? p.r.heat : p.heat)[0],
      i: base,
      u: l.map((q) => q.u),
      t: e ? e.t : 0,
      e: l.length === log.length ? [sim.c.x, sim.c.y, sim.c.z] : undefined,
      ...more,
    });
    assert(!r.error, JSON.stringify(r));
    if (r.ack > base) {
      log.splice(0, r.ack - base);
      base = r.ack;
    }
    if (r.fix) {
      p.fixes++;
      sim = W.unpack(K, r.slot, r.fix);
      assert(!log.length);
    }
    if (more && more.next) {
      sim = W.stand(K, r.slot);
      log = [];
      base = 0;
    }
    p.r = r;
    p.got.push(...r.got);
    if (r.done) p.done.push(r.done);
    if (r.fin) p.fin = r.res;
    return r;
  };
  p.run = (sec, until) => {
    for (let i = 0; i < sec / DT; i++) {
      p.step();
      if (until && until()) return true;
    }
    return false;
  };
  return p;
}

async function pure(test) {
  await test('racing: no animal lives on the track, no car of the world drives through it, and planes climb over its bridges', () => {
    const { Beings } = require('../beings.js'),
      W1 = new World({}),
      B = new Beings(W1),
      seen = { a: 0, c: 0, air: 0 },
      top = Math.max(...KART.road().main.y);
    for (let t = 0; t < 900; t += 0.5)
      for (const [c, s] of B.ways.near(KART.CX, KART.CZ, 110, t)) {
        const air = c.id[0] === 'p' || c.id[0] === 'y',
          on = KART.inside(s.x, s.z);
        if (!on) {
          if (!air) seen[c.id[0]]++;
          continue;
        }
        assert(air || (c.kind && s.air), `${c.id} is on the track at ${t}`);
        if (air) {
          seen.air++;
          assert(s.y > top + 1, `${c.id} flies ${s.y.toFixed(1)} high, a bridge is ${top.toFixed(1)}`);
        }
      }
    assert(seen.a > 500 && seen.c > 100 && seen.air > 20, 'nobody is near at all: ' + JSON.stringify(seen));
  });
  await test('racing: the track has two floors up and two down, no two floors come too near, nothing is too steep', () => {
    const y0 = Math.min(...R.y),
      y1 = Math.max(...R.y);
    assert(y1 > 20 && y0 < -20, y0 + ' ' + y1);
    assert(L > 850 && L < 1200, 'length ' + L);
    let near = 99,
      steep = 0;
    for (let i = 0; i < R.n; i++) if (!(R.fl[i] & W.GAP)) steep = Math.max(steep, Math.abs(R.sl[i]));
    assert(steep < 0.3, 'slope ' + steep);
    for (let i = 0; i < R.n; i += 2)
      for (let j = i + 25; j < R.n; j += 2) {
        if (R.n - j + i < 25) continue;
        if (Math.hypot(R.x[i] - R.x[j], R.z[i] - R.z[j]) < R.hw[i] + R.hw[j] - 0.2)
          near = Math.min(near, Math.abs(R.y[i] - R.y[j]));
      }
    assert(near > 5, 'two floors are ' + near + ' apart');
    for (let i = 0; i < R.n; i++) assert(KART.inside(R.x[i], R.z[i], 1 - R.hw[i]), 'the road leaves its land at ' + i);
    assert(K.pace.lap > 42 && K.pace.lap < 60, 'a very good lap: ' + K.pace.lap);
    assert(R.fl.some((f) => f & W.TUNNEL) && R.fl.some((f) => f & W.GAP));
  });
  await test('racing: nobody is settled on the track, nobody walks or builds there, and whoever stands there may leave', () => {
    const w = new World({ now: () => 1e12 });
    w.low = 6;
    for (let n = 0; n < 130; n++) {
      const k = w.freePlot(false);
      assert(k >= 0);
      const [i, j] = plotXY(k);
      assert(!KART.kept(i, j), 'a newcomer would live on the track: ' + i + ',' + j);
      w.reg1(j * SIDE + i).owner = 'x' + n;
    }
    // a world that grows beside the track grows to the other sides
    {
      const y = new World({ now: () => 1e12 }),
        p = y.join({ name: 'Nina' }),
        at = KART.kept(6, 2) && !KART.kept(5, 2) ? [5, 2] : null;
      assert(at, 'the track lies elsewhere now');
      p.plot = plotNo(...at);
      y.homeOf = () => y.reg1(at[1] * SIDE + at[0]);
      y.reg1(at[1] * SIDE + at[0]).owner = p.id;
      assert.equal(y.beside(p, [1, 0]), -1, 'a field on the track');
      assert(y.beside(p) >= 0 && !KART.kept(...plotXY(y.beside(p))));
    }
    const u = { x: 180, z: 96, lv: 0, id: 'u', p: 'p' };
    for (const lv of [0, 1, -1])
      assert(!w.pass(ci(KART.CX, KART.CZ, lv), u), 'one walks over the track on level ' + lv);
    assert(w.pass(ci(192.5, 96, 0), u), 'the road beside the track is shut');
    assert(w.pass(ci(KART.CX, KART.CZ, 0), { ...u, x: KART.CX + 3, z: KART.CZ }), 'who stands there is locked in');
    assert(!w.free(KART.CX + 5, KART.CZ, 0));
  });
  await test('racing: good, usual and very clumsy hands all come round, nobody gets stuck', () => {
    for (const [name, o, most] of [
      ['good', { nerve: 1, hand: 12 }, 60],
      ['usual', { nerve: 0.6, gain: 2, hand: 5 }, 80],
      ['clumsy', { nerve: 9, gain: 6, hand: 2, look: 1 }, 130],
      ['on the plank', { plank: true }, 70],
    ]) {
      const x = place(),
        p = page(x, null, o);
      assert(
        p.run(LEAD / 1000 + most * 2 + 20, () => p.done.length === 2),
        name + ' did not finish: ' + JSON.stringify([p.g(), p.falls]),
      );
      assert(p.done[1][1] > 0 && p.done[1][1] < most * 1000, name + ' ' + JSON.stringify(p.done));
      if (name !== 'clumsy') assert.equal(p.falls, 0, name + ' fell');
    }
    // a driver who only holds the gas and never steers still comes on: the walls lead
    const x = place(),
      p = page(x, null, { drive: () => ({ gas: 1, brake: 0, steer: 0, slide: 0 }) });
    assert(
      p.run(320, () => p.done.length === 1),
      'without steering one gets stuck at ' + p.g().far,
    );
  });
  await test('racing: whoever falls is never put back where the fall begins', () => {
    const { LEFT, RIGHT, GAP } = W,
      o = {};
    for (const g of K.gates)
      for (let s = g; s < g + 6; s += 1) {
        R.at(s, 0, o);
        assert(!(o.fl & (LEFT | RIGHT | GAP)), 'at ' + g + ' m a wall is open');
      }
    const e = K.cut.at(K.cut.len - 3, 0, {});
    assert(!(e.fl & RIGHT), 'the end of the plank is open to the crater');
  });
  await test('racing: a virtual driver is where the clock says, the same for everybody, and about as good as the person', () => {
    const o = {},
      q = {};
    for (const lv of [0.5, 0.7, 1]) {
      const l = [0, 1, 2, 3, 4, 5, 6, 7]
        .map((s) => W.arrives(R, K.pace, lv, 77, s, K.slots[s].back, L * 2))
        .sort((a, b) => a - b);
      for (const t of l) assert(t * lv > K.pace.lap * 1.75 && t * lv < K.pace.lap * 2.5, lv + ': ' + t);
      assert(l[7] / l[0] > 1.09 && l[7] / l[0] < 1.25, 'the last is ' + l[7] / l[0] + ' of the first');
      for (let i = 1; i < 8; i++) assert(l[i] - l[i - 1] < l[0] * 0.06, 'a hole in the field');
    }
    let last = -99;
    for (let t = 0; t < 130; t += 0.05) {
      W.robot(R, K.pace, 0.7, 5, 2, 9, t, o);
      W.robot(R, K.pace, 0.7, 5, 2, 9, t, q);
      assert.deepEqual(o, q);
      assert(o.s >= last - 0.01 && o.s - last < (last < -90 ? 200 : 2.2), 'it jumps at ' + t + ': ' + last + ' ' + o.s);
      last = o.s;
      const e = R.at(o.s, 0, {});
      assert(Math.abs(o.lat) <= e.hw - 1, 'it drives through the wall');
    }
  });
  await test('racing: two laps bring a time, a place among all, coins, and a line in the table', () => {
    const x = place(),
      A = x.w.join({ name: 'Anna' }),
      p = page(x, A, { nerve: 1, hand: 12 });
    assert.equal(p.go.heat[5].length, FIELD - 1);
    assert(
      p.run(150, () => p.fin),
      'no finish',
    );
    assert.equal(p.done.length, LAPS);
    const [, , best, rank] = p.done[1];
    assert(best > 40000 && best < 60000 && rank === 1, JSON.stringify(p.done));
    assert.deepEqual(x.race.table(x.race.course('karting')), [['Anna', best]]);
    const me = p.fin.find((e) => e[1] === p.go.id);
    assert(
      me && me[0] === p.done[0][1] + p.done[1][1],
      'the laps do not make the time of the race: ' + JSON.stringify([p.done, p.fin]),
    );
    assert(
      Math.abs(x.c.t - p.go.heat[1] - me[0]) < 1500,
      'the clock does not begin with the green light: ' + (x.c.t - p.go.heat[1]) + ', ' + me[0],
    );
    assert.equal(p.fixes, 0, 'the page and the server do not drive the same car');
    assert.equal(p.fin.length, FIELD);
    assert(p.got.length > 40, 'hardly any coins on the way: ' + p.got.length);
    assert.equal(
      p.r.sum[0] * VALUE[0] + p.r.sum[1] * VALUE[1],
      p.got.reduce((a, e) => a + VALUE[e[1]], 0),
    );
    assert.equal(x.fly.purse(A.id), x.race.byId.get(p.go.id).sum, 'another purse than in the air');
    const n = p.go.heat[0];
    p.say({ next: 1 });
    assert(p.r.heat[0] !== n && p.r.heat[1] > x.c.t, 'no new start');
    assert(p.r.heat[3] > 0.8, 'the virtual drivers do not know how good Anna is: ' + p.r.heat[3]);
  });
  await test('racing: who comes in time starts together, who comes late gets a start of their own, at most eight in one', () => {
    const x = place(),
      a = x.race.go(null),
      b = x.race.go(null);
    assert.equal(a.heat[0], b.heat[0]);
    assert(a.slot !== b.slot);
    assert.equal(b.heat[5].length, FIELD - 2);
    assert(!b.heat[5].includes(a.slot) && !b.heat[5].includes(b.slot));
    x.c.t += LEAD - 1500;
    const c = x.race.go(null);
    assert(c.heat[0] !== a.heat[0] && c.heat[1] > x.c.t + 2000);
    x.c.t += 60000;
    const l = Array.from({ length: 9 }, () => x.race.go(null));
    assert.equal(new Set(l.slice(0, 8).map((e) => e.heat[0])).size, 1);
    assert.equal(new Set(l.slice(0, 8).map((e) => e.slot)).size, 8);
    assert(l[8].heat[0] !== l[0].heat[0]);
    assert.equal(x.race.tick({ k: l[0].k }).heat[5].length, 0);
    assert.equal(x.race.tick({ k: a.k }).error, 'gone');
  });
  await test('racing: everybody sees everybody: other cars, drones over the track, and who only looks at the world', () => {
    const x = place(),
      A = x.w.join({ name: 'Anna' }),
      B = x.w.join({ name: 'Boris' }),
      a = page(x, A),
      b = x.race.go(B),
      d = x.fly.go(null);
    x.race.tick({ k: b.k });
    x.fly.tick({ k: d.k, p: [[1000, KART.CX, 30, KART.CZ, 1]] });
    a.say();
    assert.deepEqual(
      a.r.o.map((e) => e[1]),
      ['Boris'],
    );
    assert.equal(a.r.fly.length, 1);
    const s = x.race.shown(200, 96, 40);
    assert.equal(s.d.length, 2);
    assert.equal(s.h.length, 1);
    assert.equal(x.race.shown(4000, 4000, 100), null);
    const r = x.fly.tick({ k: d.k, p: [[1100, KART.CX, 30, KART.CZ]] });
    assert.equal(r.race.d.length, 2, 'a drone does not see the cars');
    x.w.closed = (p, q) => p === A.id && q === B.id;
    a.say();
    assert.equal(a.r.o.length, 0, 'who was shut out is met on the track');
  });
  await test('racing: a car that somebody left standing is shown to nobody after a while, and is there again when it moves', () => {
    const x = place();
    let gas = 0;
    const a = page(x, null, { drive: () => ({ gas, brake: 0, steer: 0, slide: 0 }) }),
      b = x.race.go(null),
      seen = () => [x.race.tick({ k: b.k }).o.length, x.race.shown(200, 96, 40).d.some((e) => e[0] === a.go.id)],
      wait = (sec) => {
        for (let i = 0; i < sec; i++) {
          a.run(1);
          x.race.tick({ k: b.k });
        }
      };
    wait(20);
    assert.deepEqual(seen(), [1, true]);
    wait(10);
    assert.deepEqual(seen(), [0, false]);
    gas = 1;
    wait(2);
    assert.deepEqual(seen(), [1, true]);
  });
  await test('racing: a drone flies a lap of the same track, and finds coins there, down to the bottom of the crater', () => {
    const x = place(),
      A = x.w.join({ name: 'Anna' }),
      g = KART.track().gates,
      p = x.fly.go(A),
      done = [],
      got = [];
    let at = null;
    const say = (q, f) => {
        x.c.t += 100;
        const r = x.fly.tick({ k: p.k, p: [[x.c.t, ...q, f]] });
        if (r.done) done.push(r.done);
        got.push(...r.got);
        at = q;
        return r;
      },
      o = {};
    R.at(L - 20, 0, o);
    say([o.x, o.y + 2.6, o.z], 1);
    for (let i = 0; i < 8; i++) say([o.x, o.y + 2.6, o.z]);
    for (let s = L - 18; s < L * 2 + 8; s += 2) {
      R.at(s, 0, o);
      say([o.x, o.y + 2, o.z]);
    }
    assert.equal(
      done.length,
      1,
      'no lap: ' + JSON.stringify(x.fly.pilots.get(p.k).lap && x.fly.pilots.get(p.k).lap.i) + ' of ' + g.length,
    );
    assert.equal(done[0][0], 'karting');
    assert(got.length > 20, 'coins for a drone: ' + got.length);
    x.c.t += 5000;
    assert.deepEqual(x.fly.list(96, 96, null).tracks[0].best, [['Anna', done[0][1], 'five']]);
    assert.equal(x.race.table(x.race.course('karting')).length, 0, 'drones and cars share a table');
    for (const q of g) assert(KART.earth(q.x, q.y, q.z) > 1.2, 'a gate in the earth: ' + JSON.stringify(q));
    for (let i = 0; i < R.n; i += 3)
      assert(
        KART.earth(R.x[i], R.y[i] + 2, R.z[i]) > 0.7,
        'a drone hits the earth over the road at ' + i + ': ' + KART.earth(R.x[i], R.y[i] + 2, R.z[i]),
      );
    assert(KART.earth(KART.CX, 3, KART.CZ + 70) === 3);
    assert(KART.earth(KART.CX + 60, -3, KART.CZ + 60) < 0, 'under the meadow there is air');
    assert(KART.earth(KART.CX + 2, -20, KART.CZ + 4) > 2, 'the crater is not open');
  });
  await test('racing: a place, a time or a coin that a page only claims is worth nothing, the server drives the car itself', () => {
    const top = (x) => x.race.table(x.race.course('karting')).length,
      S = {};
    // the page says that it is somewhere far ahead: it hears where its car really is
    {
      const x = place(),
        A = x.w.join({ name: 'Anna' }),
        p = page(x, A);
      p.run(LEAD / 1000 + 4);
      const D = x.race.drivers.get(p.go.k),
        far = D.g ? D.g.top : D.r.g.top;
      for (let s = 100; s < L * 2 + 20; s += 20) {
        x.c.t += 100;
        R.at(s, 0, S);
        const r = x.race.tick({
          k: p.go.k,
          h: p.go.heat[0],
          i: D.i,
          u: [[1, 0, 100, 0, 0]],
          t: x.c.t - p.go.heat[1],
          e: [S.x, S.y, S.z],
          p: [[1e5 + s, S.x, S.y, S.z, 1]],
        });
        assert(
          r.fix && !r.done && r.got.every(([i]) => Math.hypot(K.coins[i][0] - D.at[0], K.coins[i][2] - D.at[2]) < 4),
          'a claimed place counts: ' + JSON.stringify([s, r.fix, r.got, r.early, r.ack, D.i, r.heat[0]]),
        );
        const c = W.unpack(K, r.slot, r.fix).c;
        assert(Math.hypot(c.x - D.at[0], c.z - D.at[2]) < 0.02, 'the page is not told where its car is');
      }
      assert(D.r.g.top < far + 25, 'it got ahead: ' + D.r.g.top);
      assert.equal(top(x), 0);
    }
    // a whole race in one second: what comes before its time is not driven
    {
      const x = place(),
        A = x.w.join({ name: 'Anna' }),
        p = page(x, A),
        D = x.race.drivers.get(p.go.k);
      x.c.t = p.go.heat[1] + 1000;
      let far = 0;
      for (let i = 0; i < 200; i++) {
        const r = x.race.tick({ k: p.go.k, h: p.go.heat[0], i: D.i, u: [[60, 100, 0, 0, 0]], t: 0 });
        far = r.far;
        if (r.early) break;
        assert(i < 4, 'ahead of time');
      }
      assert(far < 12, 'driven before it is time: ' + far);
      assert.equal(x.race.tick({ k: p.go.k, h: p.go.heat[0], i: D.i, u: [[1200, 100, 0, 0, 0]], t: 0 }).far, far);
    }
    // before the green light nobody rolls, whatever time the page claims
    for (const t of [0, -1e9, 1e18, 1e300]) {
      const x = place(),
        p = page(x, null),
        D = x.race.drivers.get(p.go.k),
        r = x.race.tick({ k: p.go.k, h: p.go.heat[0], i: 0, u: [[120, 100, 0, 0, 0]], t });
      assert(r.early > 5000 && D.r.g.top < 0 && D.i === 0, 'rolled before the start with ' + t);
    }
    // "put me back" leads to the last gate and never farther, as often as one likes
    {
      const x = place(),
        p = page(x, null);
      p.run(LEAD / 1000 + 12);
      const D = x.race.drivers.get(p.go.k),
        far = D.r.g.top;
      for (let i = 0; i < 30; i++) {
        p.back();
        p.say();
      }
      assert(D.r.g.top === far && D.r.g.far <= far && D.r.g.far > far - 80, 'put back forward');
      assert.equal(p.fixes, 0);
    }
    // much of it at once, or time saved up while standing: only a little is driven, so nobody makes the server work for them
    {
      const x = place(),
        p = page(x, null, { mute: 1 });
      x.c.t = p.go.heat[1] + 100;
      x.race.tick({ k: p.go.k, h: p.go.heat[0], i: 0, u: [[6, 100, 0, 0, 0]], t: 50 });
      const D = x.race.drivers.get(p.go.k);
      for (let i = 0; i < 10; i++) {
        x.c.t += 3000;
        x.race.tick({ k: p.go.k });
      }
      const i0 = D.i;
      x.race.tick({
        k: p.go.k,
        h: p.go.heat[0],
        i: i0,
        u: Array(200)
          .fill([[0], [1, 100, 0, 0, 0]])
          .flat(),
        t: 0,
      });
      assert(D.i - i0 < 20, 'put back ' + (D.i - i0) + ' times in one message');
      const top = D.T;
      x.race.tick({ k: p.go.k, h: p.go.heat[0], i: D.i, u: [[1200, 100, 0, 0, 0]], t: 0 });
      assert(D.T >= top);
      const n = D.i;
      x.race.tick({ k: p.go.k, h: p.go.heat[0], i: D.i, u: [[1200, 100, 0, 0, 0]], t: 0 });
      assert.equal(D.i, n, 'half a minute of saved time is driven at once');
    }
    // a good start is one with gas
    for (const [gas, b] of [
      [0, 0],
      [100, 1],
    ]) {
      const x = place(),
        p = page(x, null);
      x.c.t = p.go.heat[1] + 100;
      x.race.tick({
        k: p.go.k,
        h: p.go.heat[0],
        i: 0,
        u: [
          [0, 1],
          [6, gas, 0, 0, 0],
        ],
        t: 50,
      });
      assert.equal(x.race.drivers.get(p.go.k).r.c.boost > 0 ? 1 : 0, b);
    }
    // two starts with one car, an entry twice, a gap, a foreign heat: nothing of it is driven
    {
      const x = place(),
        p = page(x, null);
      p.run(LEAD / 1000 + 6);
      const D = x.race.drivers.get(p.go.k),
        was = [D.i, D.r.g.top],
        U = [[60, 100, 0, 0, 0]];
      x.c.t += 10000;
      for (const b of [
        { i: 0, u: U, h: p.go.heat[0] },
        { i: D.i + 1, u: U, h: p.go.heat[0] },
        { i: D.i, u: U, h: p.go.heat[0] + 1 },
        { i: D.i, u: [[60, 100, 0, 0]], h: p.go.heat[0] },
        { i: D.i, u: [[60, 101, 0, 0, 0]], h: p.go.heat[0] },
        { i: D.i, u: [[60, 100, 0, 1.5, 0]], h: p.go.heat[0] },
        { i: D.i, u: [[-5, 100, 0, 0, 0]], h: p.go.heat[0] },
        { i: D.i, u: Array(900).fill([1, 100, 0, 0, 0]), h: p.go.heat[0] },
      ]) {
        x.race.tick({ k: p.go.k, t: 0, ...b });
        assert.deepEqual([D.i, D.r.g.top], was, JSON.stringify(b).slice(0, 90));
      }
      // half of it was driven already: only the rest
      const T = D.T;
      x.race.tick({
        k: p.go.k,
        h: p.go.heat[0],
        i: D.i - 1,
        u: [
          [60, 100, 0, 0, 0],
          [6, 100, 0, 0, 0],
        ],
        t: 0,
      });
      assert.equal(Math.round(((D.T - T) * 120) / 1000), 6, 'driven twice');
    }
  });
  await test('racing: a slow clock does not bring a better time, and a lap in slow motion is not in the table', () => {
    const ride = (o) => {
        const x = place(),
          A = x.w.join({ name: 'Anna' }),
          p = page(x, A, { nerve: 1, hand: 12, ...o });
        if (o.mute) {
          let a = x.c.t,
            b = a;
          assert(
            p.run(600, () => {
              if (x.c.t - a > 3000) {
                a = x.c.t;
                x.race.tick({ k: p.go.k });
              }
              if (x.c.t - b > 40000) {
                b = x.c.t;
                for (let i = 0; i < 12; i++) p.say();
              }
              return p.fin;
            }),
            'no finish',
          );
          return (x.race.table(x.race.course('karting'))[0] || [0, Infinity])[1];
        }
        assert(
          p.run(240, () => p.fin),
          'no finish',
        );
        return { p, x, ms: p.fin.find((e) => e[1] === p.go.id)[0], top: x.race.table(x.race.course('karting')).length };
      },
      fair = ride({}),
      slow = ride({ speed: 0.8 });
    assert.equal(fair.top, 1);
    assert(slow.ms > fair.ms - 60, 'a better time with a slow clock: ' + fair.ms + ', ' + slow.ms);
    assert.equal(slow.top, 0, 'slow motion stands in the table');
    const held = ride({ speed: 0.5, mute: 1 });
    assert(
      held > (fair.ms / 2) * 1.7,
      'a lap at half speed stands in the table as a fast one when the page keeps its messages for a while: ' + held,
    );
    // the clock of the page stands still for the last metres: the time counts the steps of the car, not what the page says
    const x = place(),
      A = x.w.join({ name: 'Anna' }),
      p = page(x, A, { nerve: 1, hand: 12 }),
      say = p.say;
    p.say = (m) => say(p.g().top > L - 70 && !m ? { t: 0 } : m);
    assert(p.run(150, () => p.fin));
    assert(Math.abs(p.fin.find((e) => e[1] === p.go.id)[0] - fair.ms) < 120, 'time was saved before the line');
  });
  await test('racing: an answer that got lost, or another browser that counts differently, costs nobody the race', () => {
    const x = place(),
      A = x.w.join({ name: 'Anna' }),
      p = page(x, A, { nerve: 0.8 }),
      D = x.race.drivers.get(p.go.k),
      say = p.say,
      tick = x.race.tick.bind(x.race);
    let n = 0;
    x.race.tick = (b) => {
      const r = tick(b);
      if (++n % 7 === 0) return { ...r, ack: 0, got: [], done: undefined, fin: undefined, fix: undefined };
      return r;
    };
    p.say = (m) => {
      const r = say(m);
      if (n % 50 === 0) p.car().x += 0.4;
      return r;
    };
    assert(
      p.run(200, () => D.fin),
      'no finish',
    );
    p.run(1);
    assert(p.fixes > 5, 'nobody noticed that the cars are not at one place');
    const c = p.car();
    assert(Math.hypot(c.x - D.r.c.x, c.y - D.r.c.y, c.z - D.r.c.z) < 5);
    assert(D.times.every(Boolean) && D.times.length === LAPS, JSON.stringify(D.times));
  });
  await test('racing: a coin is there again only for a car that has driven on, also after a new start', () => {
    const x = place(),
      A = x.w.join({ name: 'Anna' }),
      p = page(x, A),
      D = x.race.drivers.get(p.go.k),
      q = K.coins[0],
      got = [];
    const at = (a, b) => x.race.coins(D, K, a, b, x.c.t, got);
    at([q[0] - 1, q[1], q[2]], [q[0] + 1, q[1], q[2]]);
    assert.equal(got.length, 1);
    x.c.t += 5000;
    D.odo += 900;
    at([q[0] - 1, q[1], q[2]], [q[0] + 1, q[1], q[2]]);
    assert.equal(got.length, 1, 'too early');
    p.say({ next: 1 });
    at([q[0] - 1, q[1], q[2]], [q[0] + 1, q[1], q[2]]);
    assert.equal(got.length, 1, 'a new start brings the coins back');
    x.c.t += 41000;
    at([q[0] - 1, q[1], q[2]], [q[0] + 1, q[1], q[2]]);
    assert.equal(got.length, 2);
    for (let i = 0; i < 10; i++) {
      x.c.t += 41000;
      at([q[0] - 1, q[1], q[2]], [q[0] + 1, q[1], q[2]]);
      at(q, q);
    }
    assert.equal(got.length, 2, 'who stands there takes coins');
    D.odo += 300;
    at(q, q);
    assert.equal(got.length, 2);
    at([q[0] - 1, q[1], q[2]], [q[0] + 1, q[1], q[2]]);
    assert.equal(got.length, 3);
    const e = x.race.go(A),
      E = x.race.drivers.get(e.k);
    x.race.coins(E, K, [q[0] - 1, q[1], q[2]], [q[0] + 1, q[1], q[2]], x.c.t, got);
    assert.equal(got.length, 3, 'a second car of the same person takes the same coin');
    for (let i = 0; i < 20; i++) {
      x.c.t += 41000;
      for (const Q of [D, E]) x.race.coins(Q, K, [q[0] - 1, q[1], q[2]], [q[0] + 1, q[1], q[2]], x.c.t, got);
    }
    assert(got.length <= 3, 'two cars take turns on one coin: ' + got.length);
  });
  await test('racing: nobody spoils a start or the table for others: claimed times, a crowd from one address, who was shut out', () => {
    const x = place(),
      c = x.race.course('karting'),
      a = x.race.go(null, {}, '1.1.1.1'),
      was = x.race.tick({ k: a.k }).heat[3],
      b = x.race.go(null, { b: 1 }, '2.2.2.2');
    assert.equal(b.heat[0], a.heat[0]);
    assert.equal(x.race.tick({ k: a.k }).heat[3], was, 'a claimed time makes the virtual drivers of others faster');
    x.race.bye(b.k);
    assert.equal(x.race.tick({ k: a.k }).heat[3], was);
    x.race.bye(a.k);
    assert(x.race.go(null, { b: 50000 }, '3.3.3.3').heat[3] > 0.85, 'alone the own best time counts');
    const y = place();
    let full = 0;
    for (let i = 0; i < 60; i++) if (y.race.go(null, {}, '9.9.9.9').error) full++;
    assert.equal(full, 20, 'as many cars as one likes from one address');
    assert(y.race.go(null, {}, '8.8.8.8').k, 'the others are kept out');
    for (let i = 0; i < 9; i++) for (let j = 0; j < 40; j++) y.race.go(null, {}, '7.7.7.' + i);
    assert.equal(y.race.go(null, {}, '1.2.3.4').error, 'full');
    for (let i = 0; i < 24; i++) {
      y.c.t += 3000;
      for (const D of [...y.race.drivers.values()]) y.race.tick({ k: D.key });
    }
    assert(y.race.go(null, {}, '1.2.3.4').k, 'empty cars keep people out');
    // ten names from one house: three of them at most, the fast ones, and a slower stranger is there as well
    const T = (ip, name, ms) => {
      const P = x.w.join({ name }),
        D = x.race.drivers.get(x.race.go(P, {}, ip).k);
      x.race.enter(D, c, ms, x.c.t);
      return P;
    };
    for (let i = 0; i < 10; i++) T('5.5.5.5', 'Twin ' + 'abcdefghij'[i], 60000 - i * 100);
    const Z = T('6.6.6.6', 'Zoe', 70000),
      l = x.race.table(c);
    assert.deepEqual(
      l.map((e) => e[1]),
      [59100, 59200, 59300, 70000],
    );
    assert.equal(l[3][0], 'Zoe');
    Z.name = 'Zoe the Quick';
    assert.equal(x.race.table(c)[3][0], 'Zoe the Quick', 'an old name stays for ever');
    x.race.byId.clear();
    x.race.drivers.clear();
    T('5.5.5.5', 'Twin late', 59000);
    assert.deepEqual(
      x.race.table(c).map((e) => e[1]),
      [59000, 59100, 59200, 70000],
      'one house gets more lines',
    );
    T('5.5.5.5', 'Twin slow', 59900);
    assert.deepEqual(
      x.race.table(c).map((e) => e[1]),
      [59000, 59100, 59200, 70000],
      'a slower one of a house takes the line of a faster one',
    );
    assert(!JSON.stringify([...x.race.laps.values()]).includes('5.5.5'), 'an address is kept');
    const z = place(),
      A = z.w.join({ name: 'Anna' }),
      B = z.w.join({ name: 'Boris' });
    z.w.closed = (p, q) => p === A.id && q === B.id;
    const g = z.race.go(A),
      k = z.race.go(B);
    assert(g.heat[0] !== k.heat[0], 'who was shut out starts beside one');
    const D = z.race.drivers.get(g.k);
    D.heat.done.set(k.id, [5, 'Boris', 0, 1, B.id]);
    assert(!JSON.stringify(z.race.results(D.heat, D)).includes('Boris'));
    assert(!JSON.stringify(z.race.shown(200, 96, 40, { pid: A.id })).includes('Boris'));
    assert(JSON.stringify(z.race.shown(200, 96, 40)).includes('Boris'));
  });
  await test('racing: coins of the track and of the air fall into one purse with one ceiling a day, also after a new start of the server', () => {
    const kept = new Map(),
      db = {
        put: (k, a, f) => kept.set(k, JSON.parse(f())),
        get: (k) => kept.get(k),
        keys: (q) => [...kept.keys()].filter((k) => k.startsWith(q)),
      },
      x = place(db),
      A = x.w.join({ name: 'Anna' }),
      d = x.race.go(A),
      D = x.race.drivers.get(d.k),
      p = x.fly.go(A),
      P = x.fly.pilots.get(p.k);
    let n = 0;
    while (x.fly.gain(D, 0) && n < 1e5) n++;
    assert.equal(n, CEILING);
    assert.equal(x.fly.gain(P, 0), false, 'the air has a ceiling of its own');
    assert.equal(D.sum[0], CEILING);
    const y = place(db),
      Q = y.fly.pilots.get(y.fly.go(A).k);
    assert.deepEqual(Q.sum, [CEILING, 0, 0]);
    assert.equal(y.fly.gain(Q, 0), false, 'after a new start the day begins anew');
    y.c.t += 86400000;
    assert.equal(y.fly.gain(Q, 0), true);
    const g = y.race.drivers.get(y.race.go(null).k);
    n = 0;
    while (y.fly.gain(g, 1) && n < 1e5) n++;
    assert.equal(n, CEILING / 3, 'a guest without a ceiling');
  });
  await test('racing: the radio of a drone pilot drives the car, whatever its throttle does when nobody touches it', () => {
    const rest = { roll: 0, pitch: 0, yaw: 0, throttle: -1, centred: false },
      soft = { ...rest, throttle: 0, centred: true },
      no = { gas: 0, brake: 0, steer: 0, slide: 0 };
    for (const h of [rest, soft]) {
      const s = W.sticks(h);
      for (const k in no)
        assert.equal(Math.abs(s[k]), 0, 'a radio on the table presses ' + k + ', centred: ' + h.centred);
    }
    for (const h of [rest, soft]) {
      assert.equal(W.sticks({ ...h, pitch: 1 }).gas, 1);
      assert.equal(W.sticks({ ...h, throttle: 1 }).gas, 1);
      const b = W.sticks({ ...h, pitch: -1 });
      assert.deepEqual([b.gas, b.brake], [0, 1]);
      assert.equal(W.sticks({ ...h, roll: 1 }).steer, 1);
      assert.equal(W.sticks({ ...h, yaw: -1 }).steer, -1);
      assert.equal(W.sticks({ ...h, yaw: 1, roll: 1 }).slide, 1);
      assert(Math.abs(W.sticks({ ...h, roll: 0.05 }).steer) === 0, 'a stick that trembles steers');
    }
    assert.equal(W.sticks({ ...soft, throttle: -1 }).brake, 1);
  });
  await test('racing: whatever a page sends, the server stands', () => {
    const x = place(),
      d = x.race.go(null, { c: '__proto__' });
    assert.equal(d.error, 'nothing');
    const e = x.race.go(null, { b: 'x', c: 5 });
    assert(e.k);
    x.c.t = e.heat[1] + 50;
    for (const bad of [
      {},
      { p: 'x' },
      { p: [[1]] },
      { p: [null, 5, { length: 9 }] },
      { p: [[NaN, 1, 2, 3]] },
      { p: [[1e300, 1e300, -1e300, 5]] },
      { p: [[-1e300, 1, 1, 1, 1]] },
      { h: e.heat[0], i: 0, u: Array(5000).fill([1, 2, 3, 4, 0]) },
      { h: e.heat[0], i: 0, u: [null, 5, 'x', { length: 9 }], t: NaN },
      { h: e.heat[0], i: 0, u: [[1e9, 100, 0, 0, 0]] },
      { h: e.heat[0], i: -1, u: [[1, 100, 0, 0, 0]] },
      { h: e.heat[0], i: 0, u: [[1, 100, 0, 0, 0]], t: 'x', e: [NaN, {}, 1e999] },
      { h: {}, i: [], u: {} },
      { next: 1 },
    ]) {
      const r = x.race.tick({ k: e.k, ...bad });
      assert(Array.isArray(r.o) && JSON.stringify(r).length < 20000, JSON.stringify(r).slice(0, 200));
    }
    assert.equal(x.race.tick({ k: { a: 1 } }).error, 'gone');
    assert.equal(x.race.tick({}).error, 'gone');
  });
  await test('racing: the road for the drones is solid, and the way over it is free', () => {
    const sp = new M.Space();
    for (let j = 1; j <= 4; j++) for (let i = 6; i <= 9; i++) sp.put(j * SIDE + i, KART.boxes(j * SIDE + i, SIDE));
    let n = 0;
    for (let i = 5; i < R.n; i += 7) {
      if (R.y[i] < 1 || R.fl[i] & W.GAP) continue;
      n++;
      assert(sp.dist(R.x[i], R.y[i] - 0.3, R.z[i]) < 0.1, 'one flies through the road at ' + i);
      assert(sp.dist(R.x[i], R.y[i] + 2, R.z[i]) > 1, 'something hangs over the road at ' + i);
    }
    assert(n > 40);
  });
}

async function server(test, req) {
  await test('racing over the wire: a guest sits down in a car, everybody sees it, the page is served', async () => {
    const go = (await req('/api/world/race', { go: 1 })).j;
    assert(go.k && go.heat && go.heat[5].length === FIELD - 1, JSON.stringify(go));
    const S = {},
      s = K.slots[go.slot];
    R.at(-s.back, s.lat, S);
    const r = (
      await req('/api/world/race', {
        k: go.k,
        h: go.heat[0],
        i: 0,
        u: [[12, 100, 0, 0, 0]],
        t: 100,
        e: [S.x, S.y, S.z],
      })
    ).j;
    assert(Array.isArray(r.o) && r.heat[0] === go.heat[0] && r.early > 0 && r.ack === 0, JSON.stringify(r));
    const live = (await req(`/api/world/live?x=${KART.CX}&z=${KART.CZ}&r=60`)).j;
    assert(live.race && live.race.d.some((e) => e[0] === go.id), 'who looks at the world does not see the car');
    assert(!(await req('/api/world/live?x=96&z=96&r=20')).j.race);
    assert(Array.isArray((await req('/api/world/race')).j.top));
    assert.equal((await req('/api/world/race', { k: go.k, bye: 1 })).j.ok, true);
    assert.equal((await req('/api/world/race', { k: go.k, p: [] })).j.error, 'gone');
    for (const f of ['ribbon.js', 'karting.js', 'race.js', 'race.css'])
      assert.equal((await req('/world/' + f)).s, 200, f + ' is not served');
  });
}
module.exports = { pure, server };

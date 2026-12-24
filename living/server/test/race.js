// Checks of the race track: the road, the car, the virtual drivers, heats, laps, coins and everything one could cheat with
'use strict';
const assert = require('assert'), { Fly, CEILING, VALUE } = require('../fly.js'), { Race, LEAD, FIELD, LAPS } = require('../race.js'), { World } = require('../world.js'), { SIDE, plotXY, ci } = require('../cells.js'), W = require('../../client/ribbon.js'), KART = require('../../client/karting.js'), M = require('../../client/solid.js');
const K = KART.road(), R = K.main, L = R.len, DT = 1 / 120;

// a race with a clock of its own
function place(db) { const c = { t: 1.8e12 }, w = new World({ now: () => c.t }), fly = new Fly({ world: () => w, now: () => c.t, db }), race = fly.race = new Race({ world: () => w, now: () => c.t, fly, db }); fly.load(); race.load(); return { c, w, fly, race }; }
// somebody who steers a car along the road. nerve: how fast into the bends (1: as fast as the grip allows), hand: how quick the hands are, plank: takes the short cut
function auto(o = {}) {
  o = { nerve: .8, gain: 3, hand: 10, look: 4, ...o }; let steer = 0; const A = {}, B = {};
  return (c) => { const v = W.speed(c), on = c.on || R; let T = R, s = c.s; if (on === K.cut) T = K.cut; else if (o.plank && s > K.cut.from + 2 && s < K.cut.from + 30) { T = K.cut; s = K.cut.find(c.x, c.y, c.z, -1, 0, {}).s; } let f = s + (T === K.cut ? 2.5 + v * .33 : o.look + v * .42); if (T === K.cut && f > K.cut.len) { f = K.cut.to + f - K.cut.len; T = R; } T.at(f, 0, A);
    const w = Math.atan2(A.x - c.x, -(A.z - c.z)), d = Math.atan2(Math.sin(w - c.yaw), Math.cos(w - c.yaw)); let k = 0; for (const q of [0, 6, 12, 18, 24]) { on.at(s + q + v * .3, 0, B); k = Math.max(k, Math.abs(B.k)); } let max = Math.sqrt(W.CAR.grip * o.nerve / Math.max(k, 1e-4)); if (o.plank && on === R && c.s > K.cut.from - 8 && c.s < K.cut.from + 40) max = 15; if (on === K.cut) max = 15; steer += (clamp1(d * o.gain) - steer) * Math.min(1, DT * o.hand); return { gas: v < max ? 1 : 0, brake: v > max + 2 ? 1 : 0, steer, slide: 0 }; };
}
const clamp1 = (v) => Math.max(-1, Math.min(1, v));
// the page of a driver, as short as it can be: drives, says every 100 ms where it was, goes back to the last gate when it fell
function page(x, me, o = {}) {
  const go = x.race.go(me, o.go || {}); assert(go.k, JSON.stringify(go)); const p = { go, r: null, got: [], done: [], fin: 0, falls: 0, slow: o.slow || 1, late: o.late || 0 }, hand = auto(o), S = {}; let c, g, buf = [], local = 5000, n = 0;
  const grid = (slot) => { const s = K.slots[slot]; R.at(-s.back, s.lat, S); c = W.car({ x: S.x, y: S.y, z: S.z, yaw: S.yaw }); g = { far: -s.back, top: -s.back }; }; grid(go.slot); p.car = () => c; p.g = () => g; p.heat = go.heat;
  p.step = () => { // a hundredth of a second and a bit
    x.c.t += DT * 1000; local += DT * 1000 * p.slow; const h = p.r ? p.r.heat : p.heat; if (x.c.t >= h[1]) { const a = [c.x, c.y, c.z]; W.drive(c, (o.drive || hand)(c), DT, K.ways, W.CAR, KART.deep); W.gone(g, Math.hypot(c.x - a[0], c.y - a[1], c.z - a[2])); if (!c.air && !W.follow(K, g, c.on, c.s)) c.out = true; if (c.out) { p.falls++; const q = W.passed(K, g.top); R.at(q.far % L, 0, S); c = W.car({ x: S.x, y: S.y, z: S.z, yaw: S.yaw }); g.far = q.far; buf.push([local, c.x, c.y, c.z, 1]); } }
    if (++n % 4 === 0) buf.push([local, c.x, c.y, c.z]); if (n % 12 === 0) p.say(); };
  p.say = (more) => { const r = x.race.tick({ k: go.k, p: buf, y: c.yaw, v: [c.vx, c.vy, c.vz], ...more }); buf = []; assert(!r.error, JSON.stringify(r)); p.r = r; p.got.push(...r.got); if (r.done) p.done.push(r.done); if (r.fin) p.fin = r.res; return r; };
  p.run = (sec, until) => { for (let i = 0; i < sec / DT; i++) { p.step(); if (until && until()) return true; } return false; }; return p;
}

async function pure(test) {
  await test('racing: the track has two floors up and two down, no two floors come too near, nothing is too steep', () => {
    const y0 = Math.min(...R.y), y1 = Math.max(...R.y); assert(y1 > 20 && y0 < -20, y0 + ' ' + y1); assert(L > 850 && L < 1200, 'length ' + L); let near = 99, steep = 0; for (let i = 0; i < R.n; i++) if (!(R.fl[i] & W.GAP)) steep = Math.max(steep, Math.abs(R.sl[i])); assert(steep < .3, 'slope ' + steep);
    for (let i = 0; i < R.n; i += 2) for (let j = i + 25; j < R.n; j += 2) { if (R.n - j + i < 25) continue; if (Math.hypot(R.x[i] - R.x[j], R.z[i] - R.z[j]) < R.hw[i] + R.hw[j] - .2) near = Math.min(near, Math.abs(R.y[i] - R.y[j])); } assert(near > 5, 'two floors are ' + near + ' apart');
    for (let i = 0; i < R.n; i++) assert(KART.inside(R.x[i], R.z[i], 1 - R.hw[i]), 'the road leaves its land at ' + i); assert(K.pace.lap > 42 && K.pace.lap < 60, 'a very good lap: ' + K.pace.lap); assert(R.fl.some((f) => f & W.TUNNEL) && R.fl.some((f) => f & W.GAP));
  });
  await test('racing: nobody is settled on the track, nobody walks or builds there, and whoever stands there may leave', () => {
    const w = new World({ now: () => 1e12 }); w.low = 6; for (let n = 0; n < 130; n++) { const k = w.freePlot(false); assert(k >= 0); const [i, j] = plotXY(k); assert(!KART.kept(i, j), 'a newcomer would live on the track: ' + i + ',' + j); w.reg1(j * SIDE + i).owner = 'x' + n; }
    const u = { x: 180, z: 96, lv: 0, id: 'u', p: 'p' }; for (const lv of [0, 1, -1]) assert(!w.pass(ci(KART.CX, KART.CZ, lv), u), 'one walks over the track on level ' + lv); assert(w.pass(ci(192.5, 96, 0), u), 'the road beside the track is shut'); assert(w.pass(ci(KART.CX, KART.CZ, 0), { ...u, x: KART.CX + 3, z: KART.CZ }), 'who stands there is locked in'); assert(!w.free(KART.CX + 5, KART.CZ, 0));
  });
  await test('racing: good, usual and very clumsy hands all come round, nobody gets stuck', () => {
    for (const [name, o, most] of [['good', { nerve: 1, hand: 12 }, 60], ['usual', { nerve: .6, gain: 2, hand: 5 }, 80], ['clumsy', { nerve: 9, gain: 6, hand: 2, look: 1 }, 130], ['on the plank', { plank: true }, 70]]) { const x = place(), p = page(x, null, o); assert(p.run(LEAD / 1000 + most * 2 + 20, () => p.done.length === 2), name + ' did not finish: ' + JSON.stringify([p.g(), p.falls])); assert(p.done[1][1] > 0 && p.done[1][1] < most * 1000, name + ' ' + JSON.stringify(p.done)); if (name !== 'clumsy') assert.equal(p.falls, 0, name + ' fell'); }
    // a driver who only holds the gas and never steers still comes on: the walls lead
    const x = place(), p = page(x, null, { drive: () => ({ gas: 1, brake: 0, steer: 0, slide: 0 }) }); assert(p.run(320, () => p.done.length === 1), 'without steering one gets stuck at ' + p.g().far);
  });
  await test('racing: whoever falls is never put back where the fall begins', () => {
    const { LEFT, RIGHT, GAP } = W, o = {}; for (const g of K.gates) for (let s = g; s < g + 6; s += 1) { R.at(s, 0, o); assert(!(o.fl & (LEFT | RIGHT | GAP)), 'at ' + g + ' m a wall is open'); } const e = K.cut.at(K.cut.len - 3, 0, {}); assert(!(e.fl & RIGHT), 'the end of the plank is open to the crater');
  });
  await test('racing: a virtual driver is where the clock says, the same for everybody, and about as good as the person', () => {
    const o = {}, q = {}; for (const lv of [.5, .7, 1]) { const l = [0, 1, 2, 3, 4, 5, 6, 7].map((s) => W.arrives(R, K.pace, lv, 77, s, K.slots[s].back, L * 2)).sort((a, b) => a - b); for (const t of l) assert(t * lv > K.pace.lap * 1.75 && t * lv < K.pace.lap * 2.5, lv + ': ' + t); assert(l[7] / l[0] > 1.09 && l[7] / l[0] < 1.25, 'the last is ' + l[7] / l[0] + ' of the first'); for (let i = 1; i < 8; i++) assert(l[i] - l[i - 1] < l[0] * .06, 'a hole in the field'); }
    let last = -99; for (let t = 0; t < 130; t += .05) { W.robot(R, K.pace, .7, 5, 2, 9, t, o); W.robot(R, K.pace, .7, 5, 2, 9, t, q); assert.deepEqual(o, q); assert(o.s >= last - .01 && o.s - last < (last < -90 ? 200 : 2.2), 'it jumps at ' + t + ': ' + last + ' ' + o.s); last = o.s; const e = R.at(o.s, 0, {}); assert(Math.abs(o.lat) <= e.hw - 1, 'it drives through the wall'); }
  });
  await test('racing: two laps bring a time, a place among all, coins, and a line in the table', () => {
    const x = place(), A = x.w.join({ name: 'Anna' }), p = page(x, A, { nerve: 1, hand: 12 }); assert.equal(p.go.heat[5].length, FIELD - 1); assert(p.run(150, () => p.fin), 'no finish'); assert.equal(p.done.length, LAPS); const [, , best, rank] = p.done[1]; assert(best > 40000 && best < 60000 && rank === 1, JSON.stringify(p.done)); assert.deepEqual(x.race.table(x.race.course('karting')), [['Anna', best]]);
    const me = p.fin.find((e) => e[1] === p.go.id); assert(me && Math.abs(me[0] - p.done[0][1] - p.done[1][1]) < 2500, JSON.stringify(p.fin)); assert.equal(p.fin.length, FIELD); assert(p.got.length > 40, 'hardly any coins on the way: ' + p.got.length); assert.equal(p.r.sum[0] * VALUE[0] + p.r.sum[1] * VALUE[1], p.got.reduce((a, e) => a + VALUE[e[1]], 0)); assert.equal(x.fly.purse(A.id), x.race.byId.get(p.go.id).sum, 'another purse than in the air');
    const n = p.go.heat[0]; p.say({ next: 1 }); assert(p.r.heat[0] !== n && p.r.heat[1] > x.c.t, 'no new start'); assert(p.r.heat[3] > .8, 'the virtual drivers do not know how good Anna is: ' + p.r.heat[3]);
  });
  await test('racing: who comes in time starts together, who comes late gets a start of their own, at most eight in one', () => {
    const x = place(), a = x.race.go(null), b = x.race.go(null); assert.equal(a.heat[0], b.heat[0]); assert(a.slot !== b.slot); assert.equal(b.heat[5].length, FIELD - 2); assert(!b.heat[5].includes(a.slot) && !b.heat[5].includes(b.slot)); x.c.t += LEAD - 1500; const c = x.race.go(null); assert(c.heat[0] !== a.heat[0] && c.heat[1] > x.c.t + 2000);
    x.c.t += 60000; const l = Array.from({ length: 9 }, () => x.race.go(null)); assert.equal(new Set(l.slice(0, 8).map((e) => e.heat[0])).size, 1); assert.equal(new Set(l.slice(0, 8).map((e) => e.slot)).size, 8); assert(l[8].heat[0] !== l[0].heat[0]); assert.equal(x.race.tick({ k: l[0].k }).heat[5].length, 0); assert.equal(x.race.tick({ k: a.k }).error, 'gone');
  });
  await test('racing: everybody sees everybody: other cars, drones over the track, and who only looks at the world', () => {
    const x = place(), A = x.w.join({ name: 'Anna' }), B = x.w.join({ name: 'Boris' }), a = page(x, A), b = x.race.go(B), d = x.fly.go(null); x.race.tick({ k: b.k }); x.fly.tick({ k: d.k, p: [[1000, KART.CX, 30, KART.CZ, 1]] }); a.say(); assert.deepEqual(a.r.o.map((e) => e[1]), ['Boris']); assert.equal(a.r.fly.length, 1); const s = x.race.shown(200, 96, 40); assert.equal(s.d.length, 2); assert.equal(s.h.length, 1); assert.equal(x.race.shown(4000, 4000, 100), null);
    const r = x.fly.tick({ k: d.k, p: [[1100, KART.CX, 30, KART.CZ]] }); assert.equal(r.race.d.length, 2, 'a drone does not see the cars'); x.w.closed = (p, q) => p === A.id && q === B.id; a.say(); assert.equal(a.r.o.length, 0, 'who was shut out is met on the track');
  });
  await test('racing: a car that somebody left standing is shown to nobody after a while, and is there again when it moves', () => {
    const x = place(), a = x.race.go(null), b = x.race.go(null), at = K.main.at(-K.slots[a.slot].back, K.slots[a.slot].lat, {}); let ms = 1000; const step = (n, d) => { for (let i = 0; i < n; i++) { x.c.t += 500; ms += 500; x.race.tick({ k: a.k, p: [[ms, at.x, at.y, at.z - d * i]] }); x.race.tick({ k: b.k }); } }, seen = () => [x.race.tick({ k: b.k }).o.length, x.race.shown(200, 96, 40).d.some((e) => e[0] === a.id)];
    step(40, 0); assert.deepEqual(seen(), [1, true]); step(20, 0); assert.deepEqual(seen(), [0, false]); step(4, 3); assert.deepEqual(seen(), [1, true]);
  });
  await test('racing: a drone flies a lap of the same track, and finds coins there, down to the bottom of the crater', () => {
    const x = place(), A = x.w.join({ name: 'Anna' }), g = KART.track().gates, p = x.fly.go(A), done = [], got = []; let at = null; const say = (q, f) => { x.c.t += 100; const r = x.fly.tick({ k: p.k, p: [[x.c.t, ...q, f]] }); if (r.done) done.push(r.done); got.push(...r.got); at = q; return r; }, o = {}; R.at(L - 20, 0, o); say([o.x, o.y + 2.6, o.z], 1); for (let i = 0; i < 8; i++) say([o.x, o.y + 2.6, o.z]); for (let s = L - 18; s < L * 2 + 8; s += 2) { R.at(s, 0, o); say([o.x, o.y + 2, o.z]); }
    assert.equal(done.length, 1, 'no lap: ' + JSON.stringify(x.fly.pilots.get(p.k).lap && x.fly.pilots.get(p.k).lap.i) + ' of ' + g.length); assert.equal(done[0][0], 'karting'); assert(got.length > 20, 'coins for a drone: ' + got.length); x.c.t += 5000; assert.deepEqual(x.fly.list(96, 96, null).tracks[0].best, [['Anna', done[0][1]]]); assert.equal(x.race.table(x.race.course('karting')).length, 0, 'drones and cars share a table');
    for (const q of g) assert(KART.earth(q.x, q.y, q.z) > 1.2, 'a gate in the earth: ' + JSON.stringify(q)); for (let i = 0; i < R.n; i += 3) assert(KART.earth(R.x[i], R.y[i] + 2, R.z[i]) > .7, 'a drone hits the earth over the road at ' + i + ': ' + KART.earth(R.x[i], R.y[i] + 2, R.z[i])); assert(KART.earth(KART.CX, 3, KART.CZ + 70) === 3); assert(KART.earth(KART.CX + 60, -3, KART.CZ + 60) < 0, 'under the meadow there is air'); assert(KART.earth(KART.CX + 2, -20, KART.CZ + 4) > 2, 'the crater is not open');
  });
  await test('racing: nothing is won by jumping, by being too fast, by leaving something out or by a slow clock', () => {
    const top = (x) => x.race.table(x.race.course('karting')).length, S = {};
    // straight from the start to the finish, again and again
    { const x = place(), A = x.w.join({ name: 'Anna' }), d = x.race.go(A); x.c.t = d.heat[1] + 500; let ms = 1e5; x.race.tick({ k: d.k, p: [[ms, ...x.race.drivers.get(d.k).at]] }); for (let i = 0; i < 60; i++) { x.c.t += 1000; R.at((i * 97) % L, 0, S); const r = x.race.tick({ k: d.k, p: [[ms += 1000, S.x, S.y, S.z]] }); assert(!r.done || !r.done[1], 'a lap for jumps'); assert(r.got.length === 0, 'coins for jumps'); } assert.equal(top(x), 0); }
    // along the road, but faster than any car can
    const ride = (v, o = {}) => { const x = place(), A = x.w.join({ name: 'Anna' }), d = x.race.go(A), D = x.race.drivers.get(d.k), out = { x, done: [], got: 0, D }; let ms = 1e5, s = -K.slots[d.slot].back; x.c.t = d.heat[1] - 1000; for (let i = 0; i < 1600 && s < L * 2 + 20; i++) { x.c.t += 100; ms += 100 * (o.slow || 1); if (x.c.t > d.heat[1]) s += v(s) * .1; R.at(s, 0, S); const r = x.race.tick({ k: d.k, p: [[ms, S.x, S.y + (o.up || 0), S.z]] }); if (r.done) out.done.push(r.done); out.got += r.got.length; } out.top = top(x); return out; };
    const fast = ride(() => 33); assert(fast.done.every((e) => !e[1]) && fast.top === 0, 'too fast in the bends: ' + JSON.stringify(fast.done)); const fair = ride((s) => 17); assert(fair.top === 1 && fair.done.length === 2 && fair.done[1][1] > 50000, 'an honest lap is refused: ' + JSON.stringify(fair.done)); assert.equal(ride(() => 17, { up: 12 }).done.length, 0, 'a lap high over the road');
    const slow = ride(() => 17, { slow: .8 }), diff = fair.done[1][1] - slow.done[1][1]; assert(diff < 400, 'a slow clock saves ' + diff + ' ms'); assert(ride(() => 80).done.length === 0 || ride(() => 80).top === 0);
    // down from the plank on the road far below: the page puts the car back, and whoever does not do that gets nothing for it
    { const x = place(), d = x.race.go(null), D = x.race.drivers.get(d.k); let ms = 1e5; x.c.t = d.heat[1] + 100; const say = (s, y = 0) => { x.c.t += 100; R.at(s, 0, S); return x.race.tick({ k: d.k, p: [[ms += 100, S.x, S.y + y, S.z]] }); }; for (let s = -9; s < 372; s += 1.7) say(s); const far = D.g.top; assert(far > 360, 'not there: ' + far); for (let s = 610; s < 700; s += 1.7) say(s); assert(D.g.top < far + 60, 'the way down was a short cut: ' + D.g.top); }
    // before the start nobody rolls
    { const x = place(), d = x.race.go(null), D = x.race.drivers.get(d.k); let ms = 1e5; for (let i = 0; i < 40; i++) { x.c.t += 100; R.at(i * 2, 0, S); x.race.tick({ k: d.k, p: [[ms += 100, S.x, S.y, S.z]] }); } assert(D.g.top < 0, 'rolled before the start'); }
    // put back on the road somewhere ahead
    { const x = place(), d = x.race.go(null), D = x.race.drivers.get(d.k); let ms = 1e5; x.c.t = d.heat[1] + 100; for (let s = -9; s < 80; s += 1.7) { x.c.t += 100; R.at(s, 0, S); x.race.tick({ k: d.k, p: [[ms += 100, S.x, S.y, S.z]] }); } const far = D.g.top; x.c.t += 100; R.at(500, 0, S); x.race.tick({ k: d.k, p: [[ms += 100, S.x, S.y, S.z, 1]] }); assert(D.g.top <= far && D.void, 'one may put the car wherever one likes'); }
  });
  await test('racing: coins of the track and of the air fall into one purse with one ceiling a day, also after a new start of the server', () => {
    const kept = new Map(), db = { put: (k, a, f) => kept.set(k, JSON.parse(f())), get: (k) => kept.get(k), keys: (q) => [...kept.keys()].filter((k) => k.startsWith(q)) }, x = place(db), A = x.w.join({ name: 'Anna' }), d = x.race.go(A), D = x.race.drivers.get(d.k), p = x.fly.go(A), P = x.fly.pilots.get(p.k); let n = 0; while (x.fly.gain(D, 0) && n < 1e5) n++; assert.equal(n, CEILING); assert.equal(x.fly.gain(P, 0), false, 'the air has a ceiling of its own'); assert.equal(D.sum[0], CEILING);
    const y = place(db), Q = y.fly.pilots.get(y.fly.go(A).k); assert.deepEqual(Q.sum, [CEILING, 0, 0]); assert.equal(y.fly.gain(Q, 0), false, 'after a new start the day begins anew'); y.c.t += 86400000; assert.equal(y.fly.gain(Q, 0), true); const g = y.race.drivers.get(y.race.go(null).k); n = 0; while (y.fly.gain(g, 1) && n < 1e5) n++; assert.equal(n, CEILING / 3, 'a guest without a ceiling');
  });
  await test('racing: whatever a page sends, the server stands', () => {
    const x = place(), d = x.race.go(null, { c: '__proto__' }); assert.equal(d.error, 'nothing'); const e = x.race.go(null, { b: 'x', c: 5 }); assert(e.k); x.c.t = e.heat[1] + 50; for (const bad of [{}, { p: 'x' }, { p: [[1]] }, { p: [null, 5, { length: 9 }] }, { p: [[NaN, 1, 2, 3]] }, { p: [[1e300, 1e300, -1e300, 5]] }, { p: [[-1e300, 1, 1, 1, 1]] }, { y: 1e308, v: [1e308, 0, 0] }, { v: 'x' }, { next: 1 }, { p: Array(5000).fill([1, 2, 3, 4]) }]) { const r = x.race.tick({ k: e.k, ...bad }); assert(Array.isArray(r.o) && JSON.stringify(r).length < 20000, JSON.stringify(r).slice(0, 200)); } assert.equal(x.race.tick({ k: { a: 1 } }).error, 'gone'); assert.equal(x.race.tick({}).error, 'gone');
  });
  await test('racing: the road for the drones is solid, and the way over it is free', () => {
    const sp = new M.Space(); for (let j = 1; j <= 4; j++) for (let i = 6; i <= 9; i++) sp.put(j * SIDE + i, KART.boxes(j * SIDE + i, SIDE)); let n = 0; for (let i = 5; i < R.n; i += 7) { if (R.y[i] < 1 || R.fl[i] & W.GAP) continue; n++; assert(sp.dist(R.x[i], R.y[i] - .3, R.z[i]) < .1, 'one flies through the road at ' + i); assert(sp.dist(R.x[i], R.y[i] + 2, R.z[i]) > 1, 'something hangs over the road at ' + i); } assert(n > 40);
  });
}

async function server(test, req) {
  await test('racing over the wire: a guest sits down in a car, everybody sees it, the page is served', async () => {
    const go = (await req('/api/world/race', { go: 1 })).j; assert(go.k && go.heat && go.heat[5].length === FIELD - 1, JSON.stringify(go)); const S = {}, s = K.slots[go.slot]; R.at(-s.back, s.lat, S); const r = (await req('/api/world/race', { k: go.k, p: [[1000, S.x, S.y, S.z]], y: 0, v: [0, 0, 0] })).j; assert(Array.isArray(r.o) && r.heat[0] === go.heat[0], JSON.stringify(r)); const live = (await req(`/api/world/live?x=${KART.CX}&z=${KART.CZ}&r=60`)).j; assert(live.race && live.race.d.some((e) => e[0] === go.id), 'who looks at the world does not see the car'); assert(!(await req('/api/world/live?x=96&z=96&r=20')).j.race);
    assert(Array.isArray((await req('/api/world/race')).j.top)); assert.equal((await req('/api/world/race', { k: go.k, bye: 1 })).j.ok, true); assert.equal((await req('/api/world/race', { k: go.k, p: [] })).j.error, 'gone'); for (const f of ['ribbon.js', 'karting.js', 'race.js', 'race.css']) assert.equal((await req('/world/' + f)).s, 200, f + ' is not served');
  });
}
module.exports = { pure, server };

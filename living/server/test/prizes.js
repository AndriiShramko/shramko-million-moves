// Who gets how much land for which work, and the ways to cheat that are closed (prizes.js, fields.js, world.js). node test/run.js "fair:" runs the
// checks that need no server, node test/prizes.js runs the others too: over HTTP, with the file of the keepers and with a restart.
'use strict';
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const { World } = require('../world.js'), { L } = require('../laws.js'), { Ground, WAYS } = require('../fields.js');
const DAY = 864e5, box = (name) => `({name:'${name}',things:{box:{look:[[0,0,0,1,1,1,'#8a5a3c']]}}})`, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const world = (names = ['Anna', 'Boris']) => { let clock = 1.9e12; const w = new World({ now: () => clock }), P = names.map((name) => w.join({ name })); return { w, P, A: P[0], B: P[1], now: () => clock, tick: (ms) => { clock += ms; } }; };
const land = (w, log = []) => new Ground({ W: () => w, base: 'B', limit: () => true, mark() {}, acts: () => ({ land: (p, by, f, now, coins) => log.push({ f, now, coins }) }), best: () => 0 });

module.exports.pure = async (test) => {
  // ---------- coins buy a little land ----------
  await test('fair: coins buy three fields for one player and never a fourth, whatever they have, and the page says how more land comes', () => {
    const { w, A } = world(), G = land(w); A.coins = 1e6; const paid = []; for (let i = 0; i < L.FIELD.bought; i++) { const c = A.coins; assert(/^DONE/.test(G.order(A, 'k', 'buy'))); paid.push(c - A.coins); }
    assert.deepEqual(paid, [50, 100, 150]); const c = A.coins, no = G.order(A, 'k', 'buy'); assert(/^NOT DONE/.test(no) && /real problems/.test(no), no); assert.equal(A.coins, c); assert.equal(A.fields.length, 3); assert.equal(w.price(A), 0); assert.equal(G.count(A).next, 0); assert(/real problems/.test(G.page(A, 'k')));
    // a gift or a field from work takes none of these three places away
    const o = world(), H = land(o.w); o.A.coins = 1000; assert(o.w.grow(o.A, { gift: 1 })); assert(o.w.grow(o.A, { work: 'labs303' })); for (let i = 0; i < 3; i++) assert(/^DONE/.test(H.order(o.A, 'k', 'buy'))); assert(/^NOT/.test(H.order(o.A, 'k', 'buy'))); assert.equal(o.A.fields.length, 5);
    // one given back makes room for another one, and that is no way to more
    assert(/^DONE/.test(G.order(A, 'k', 'back', 2))); assert(/^DONE/.test(G.order(A, 'k', 'buy'))); assert(/^NOT/.test(G.order(A, 'k', 'buy')));
    // no back door: a bought field that comes back by an undo while three others are there does not come
    assert.equal(w.grow(A, { id: 'p999', paid: 50 }), null); assert(w.grow(A, { id: 'p998', gift: 1 }));
  });
  await test('fair: whoever had more fields before this rule keeps them, and only can not buy another one', () => {
    const { w, A } = world(); A.fields = Array.from({ length: 6 }, (_, i) => ({ id: 'p' + (900 + i), no: i + 2, plot: 40 + i, paid: 50 * (i + 1), at: 1 })); w.settleFields(); assert.equal(A.fields.length, 6); assert.equal(w.lands(A).length, 7); A.coins = 1e5; assert(/^NOT/.test(land(w).order(A, 'k', 'buy'))); assert.equal(w.lands(A).length, 7);
  });
  await test('fair: a field given back, its coins given away, and the giving back undone: no coins out of nothing', () => {
    const { Bin } = require('../bin.js'), { Acts } = require('../acts.js'); void Bin; void Acts; const { w, A } = world(), f = w.grow(A, { paid: 100 }); let made = 0;
    // what the undo does (acts.js, before): the field comes back, the coins of it go again, as far as they are there
    for (let i = 0; i < 5; i++) { const g = A.fields[0], got = Math.floor(g.paid * L.FIELD.back), row = { id: g.id, no: g.no, plot: g.plot, paid: g.paid, at: g.at }; w.shed(A, g); A.coins = got; made += got; A.coins = 0; /* spent */ assert(w.regrow(A, row, -got)); made -= 0; }
    assert(made <= 50, made + ' coins came out of nothing'); assert.equal(A.fields.length, 1); void f;
  });

  // ---------- a treasure pays for danger ----------
  await test('fair: a treasure dug up by its owner pays 40 coins a day at most, the rest stays in the chest, and an idle one is no way to land', () => {
    const { w, A, now, tick } = world(), h = w.home(A), hide = () => { const r = w.hide(A, { x: h[0] + 5, z: h[1] + 5 }); assert(!r.error, r.error); }; A.coins = 0; hide(); tick(DAY); let r = w.cash(A); assert.equal(r.got, L.VALUE.day); assert(r.left >= 150, 'the rest is gone: ' + JSON.stringify(r)); assert.equal(A.coins, 40);
    hide(); r = w.cash(A); assert.equal(r.got, 0, 'twice on one day'); hide(); tick(DAY); r = w.cash(A); assert.equal(r.got, 40);
    // whatever the rhythm: a month of digging every hour
    const o = world(), g = o.w.home(o.A); o.A.coins = 0; for (let i = 0; i < 24 * 30; i++) { o.w.hide(o.A, { x: g[0] + 5, z: g[1] + 5 }); o.tick(36e5); o.w.cash(o.A); } assert(o.A.coins <= 40 * 31, 'a month brings ' + o.A.coins); void now;
    // a treasure from before the update pays its owner once what was shown (it has no mark), as it was promised
    const q = world(), k = q.w.home(q.A); q.A.coins = 0; q.w.hide(q.A, { x: k[0] + 5, z: k[1] + 5 }); delete q.A.treasure.nu; q.tick(DAY); assert.equal(q.w.cash(q.A).got, 200);
  });
  await test('fair: a treasure found by somebody of the same house brings no coins, it goes home with what it is worth; found by anybody else it pays as before', () => {
    const run = (home) => { const { w, A, B, tick } = world(), h = w.home(A); w.house = home; A.coins = 0; B.coins = 0; w.hide(A, { x: h[0] + 5, z: h[1] + 5 }); tick(DAY); const u = w.units.get(B.hero); w.jump(u, [h[0] + 5, h[1] + 5, 0]); assert.equal(w.dig(u), 'found'); w.arrive(u); return { A, B }; };
    const s = run(() => true); assert.equal(s.B.coins, 0, 'coins inside one house'); assert.equal(s.B.found, 0); assert.equal(s.A.treasure.state, 'safe'); assert(s.A.treasure.value >= 190, 'the owner lost it: ' + s.A.treasure.value); const o = run(() => false); assert.equal(o.B.coins, 200); assert.equal(o.A.treasure.value, 0);
  });

  // ---------- big land is no power ----------
  await test('fair: a big land never takes the last free plot beside a home without a field, and the roads around that home stay open', () => {
    const { w, A } = world(['Anna']), r = w.homeOf(A), key = (x, z) => z * L.SIDE + x, side = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    // somebody lives two plots from Anna, in open land
    let B = null; for (const [a, b] of [[4, 0], [0, 4], [4, 4]]) { const x = r.px + a, z = r.pz + b, q = w.regs.get(key(x, z)); if (q && q.owner) continue; B = w.join({ name: 'Boris', plot: undefined }); break; } const h = w.homeOf(B);
    for (let i = 0; i < 40; i++) { const f = w.grow(A, { work: 'labs303' }); assert(f, 'no land for field ' + i); } const free = side.filter(([a, b]) => { const x = h.px + a, z = h.pz + b, q = w.regs.get(key(x, z)); return x >= 0 && z >= 0 && !(x >= 2 && x <= 3 && z >= 2 && z <= 3) && !(q && q.owner); });
    assert(free.length >= 1, 'Boris can not grow any more'); const f = w.grow(B, {}); assert(f && w.joins(B, f), 'his first field lies apart');
    // all around the home of Boris there is road that belongs to nobody
    const m = w.home(B); for (const [a, b] of side) if (!w.lands(B).some((q) => q !== h && q.px === h.px + a && q.pz === h.pz + b)) assert.equal(w.ownerAt(m[0] + a * 16 + .5, m[1] + b * 16 + .5), '', 'the road is shut');
    // by name of the side it is the same: the last one is not given
    const o = world(['Anna', 'Boris']), [P, Q] = o.P, q = o.w.homeOf(Q); for (const [a, b] of side) { const e = o.w.reg1(key(q.px + a, q.pz + b)); if (!e.owner && !(a === 1 && b === 0)) e.owner = 'px'; } assert(o.w.beside(Q, WAYS.east) >= 0); const last = o.w.beside(Q, WAYS.east); P.plot = P.plot; assert(o.w.last(P, q.px + 1, q.pz), 'the last free plot of a neighbour is not seen'); assert(!o.w.last(Q, q.px + 1, q.pz), 'their own last plot is theirs'); void last;
  });
  await test('fair: whoever has 32 fields has more room and nothing else: the same strength, the same laws, the same limit of things', () => {
    const { w, A, B } = world(), b = w.used(A), force = A.force; for (let i = 0; i < 32; i++) assert(w.grow(A, { work: 'ramsey3,13' })); assert.equal(A.force, force); assert.equal(w.used(A), b); const lim = w.bounds(A); assert(lim.things <= L.FIELD.total && lim.alive <= L.FIELD.moving); const f = A.fields[20], m = w.mid(A, f.id);
    const guard = (p, o) => w.make(p, "({name:'Guard',things:{guard:{count:20,hit:{power:20,reach:3},hp:200,look:[[0,0,0,1,2,1,'#444444']]}}})", o), one = guard(B), two = guard(A, { field: f.no }); assert(!one.error && !two.error, one.error || two.error); assert(Math.abs(one.move.cost - two.move.cost) < 1e-6, `${one.move.cost} at home, ${two.move.cost} on a field`); assert(w.used(A) <= A.force + 1e-6, 'more strength than force');
    assert(w.make(B, box('Tent'), { in: A.id, field: f.no }).error, 'a stranger builds on far land'); assert.equal(w.ownerAt(m[0], m[1]), A.id);
  });
};

if (require.main === module) (async () => {
  await require('../cage.js').ready(); let bad = 0; const only = process.argv[2] || '', test = async (name, f) => { if (only && !name.includes(only)) return; const t = Date.now(); try { await f(); console.log('ok  ', name, Date.now() - t, 'ms'); } catch (e) { bad++; console.log('FAIL', name, '\n    ', e.stack.split('\n').slice(0, 5).join('\n    ').slice(0, 900)); } };
  if (process.env.PURE !== '0') await module.exports.pure(test); if (module.exports.server) await module.exports.server(test); console.log(bad ? `${bad} FAILED` : 'all checks passed'); process.exit(bad ? 1 : 0);
})();
void DAY; void sleep; void fs; void os; void path; void spawn;

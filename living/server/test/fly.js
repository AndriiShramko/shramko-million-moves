// Checks of flying: tracks, coins, laps, friends in the air, and that the page finds in the simulator every name it uses
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const Track = require('../track.js'), { Fly, BACK } = require('../fly.js'), { World } = require('../world.js'), M = require('../../client/solid.js'), CLIENT = path.join(__dirname, '..', '..', 'client');
const text = (s, n) => String(s || '').slice(0, n), local = (p) => p;
const RING = "({name:'Race',track:{name:'Ring',gates:[[-10,3,8,0],[-10,3,-8,0],[10,3,-8,180],[10,3,8,180]]}})";

// a sky with a clock of its own; a pilot who flies along points at a calm speed and says ten times a second where they are
function sky() { const c = { t: 1e12 }, w = new World({ now: () => c.t }), fly = new Fly({ world: () => w, now: () => c.t }); return { c, w, fly }; }
function pilot(x, me, o) { const p = x.fly.go(me, o); assert(p.k, JSON.stringify(p)); p.at = null; p.got = []; p.done = [];
  const say = (e, more) => { x.c.t += 100; const r = x.fly.tick({ k: p.k, p: [e], q: [1, 0, 0, 0], v: [0, 0, 0], a: 1, ...more }); if (r.got) p.got.push(...r.got); if (r.done) p.done.push(r.done); p.r = r; return r; };
  p.put = (q) => { p.at = q; say([x.c.t, ...q, 1]); for (let i = 0; i < 8; i++) say([x.c.t, ...q]); };
  p.to = (...l) => { for (const q of l) { const a = p.at, far = Math.hypot(...q.map((v, i) => v - a[i])), n = Math.max(1, Math.ceil(far / 1.5)); for (let i = 1; i <= n; i++) say([x.c.t, ...a.map((v, j) => v + (q[j] - v) * i / n)]); p.at = q; } };
  p.say = say; return p; }
const simulator = () => { const w = { console, performance, navigator: {} }; w.window = w.self = w.globalThis = w; vm.createContext(w); vm.runInContext(fs.readFileSync(path.join(CLIENT, 'gsfpv.js'), 'utf8'), w); return w.GSFPV; };

// the tracks that players made; the race track of everybody is always there (race.js)
const listed = (x, ...a) => { const l = x.fly.list(...a); return { ...l, tracks: l.tracks.filter((e) => e.m !== 'karting') }; };
async function pure(test) {
  await test('flying: a track is read from lists and from objects, gates face along the way, frames stop nobody', () => {
    const t = Track.read({ name: 'Ring', gates: [[0, 3, 10], [0, 3, 0], { x: 8, height: 4, z: 0, size: 99 }, ['x', 1, 2], null] }, [112, 144], text, local); assert.equal(t.name, 'Ring'); assert.equal(t.gates.length, 3); assert.deepEqual([t.gates[1].x, t.gates[1].y, t.gates[1].z], [112, 3, 144]); assert.equal(t.gates[2].size, 8);
    const line = Track.read({ line: true, gates: [[0, 3, 10], [0, 3, 0], [0, 3, -10]] }, [0, 0], text, local); assert(line.line && line.gates.every((g) => g.turn === 0), 'the gates of a straight line look along it'); assert.equal(line.way, 20); assert(line.things['gate 3'].look.some((b) => b[8] === 'FINISH') && line.things['gate 1'].look.some((b) => b[8] === 'START'));
    assert(Object.values(t.things).every((g) => g.solid === false)); assert.equal(Track.read({ gates: [[0, 3, 0]] }, [0, 0], text, local), null); assert.equal(Track.read('ring', [0, 0], text, local), null); assert.equal(Track.read({ gates: Array.from({ length: 200 }, (_, i) => [i % 14, 3, i % 9]) }, [0, 0], text, local).gates.length, Track.GATES);
    const low = Track.read([[0, 0, 0, 0, 3], [5, 900, 40, 0, 3]], [0, 0], text, local); assert.equal(low.gates[0].y, 1.5, 'a gate under the ground'); assert(low.gates[1].z <= 14 && low.gates[1].y <= 90, 'a gate outside its world');
  });
  await test('flying: the chat hears what the game did not understand, what was moved, and that other gates begin another table', () => {
    const { w } = sky(), A = w.join({ name: 'Anna' }), say = (code, o) => { const r = w.make(A, code, o); assert(!r.error, r.error); return [r.notes.join('\n'), r.move.id]; };
    const [a, id] = say("({name:'Race',track:{name:'Odd',laps:3,gates:[{x:0,height:3,z:8,width:6},[0,3,-8],[40,3,0],[0,3,0,0,20]]}})"); assert(/does not know "laps", "width" in a track/.test(a) && /\[\[x, height, z, turn, size\]/.test(a), a); assert(/gate 3, 4 was moved or made to fit/.test(a), a);
    assert(/at least two gates\. track: \{ name, gates: \[\[x, height, z, turn, size\]/.test(w.make(A, "({name:'One',track:{gates:[[0,3,0]]}})").error)); assert(/at least two gates/.test(say("({name:'One and a box',things:{box:{look:[[0,0,0,1,1,1,'#888']]}},track:{gates:[[0,3,0]]}})")[0])); const many = say(`({name:'Many',track:{gates:[${Array.from({ length: 34 }, (_, i) => `[${i % 14},3,${i % 9}]`)}]}})`)[0]; assert(/at most 30 gates, the last 4 were left out/.test(many), many);
    const [b, ring] = say(RING); assert(!/does not know|made to fit|begins anew/.test(b), b); const [c, wide] = say(RING.replace('[10,3,8,180]', '[10,3,8,180,5]'), { replace: ring }); assert(/table of the best laps of this track begins anew/.test(c), c); assert(!/begins anew/.test(say(RING.replace('[10,3,8,180]', '[10,3,8,180,5]').replace("'Race'", "'New name'"), { replace: wide })[0]), 'the same gates keep their table'); assert(id);
  });
  await test('flying: a move with a track stands in the world, and the chat hears about it', () => {
    const { w, fly } = sky(), A = w.join({ name: 'Anna' }), r = w.make(A, RING); assert(!r.error, r.error); assert.equal(r.notes.length, 0, r.notes.join()); assert.equal(r.move.track.gates.length, 4);
    const [x, z] = w.home(A), l = listed({ fly }, x, z, null); assert.equal(l.tracks.length, 1); assert.deepEqual([l.tracks[0].name, l.tracks[0].by, l.tracks[0].gates], ['Ring', 'Anna', 4]); assert.equal(l.tracks[0].x, x - 10);
  });
  await test('flying: a lap counts only through all gates, in their order and in the right direction', () => {
    const x = sky(), A = x.w.join({ name: 'Anna' }), B = x.w.join({ name: 'Boris' }); assert(!x.w.make(A, RING).error); const [hx, hz] = x.w.home(A), at = (a, z) => [hx + a, 3, hz + z], round = [at(-10, 8), at(-10, -8), at(-10, -13), at(10, -13), at(10, -8), at(10, 8), at(10, 13), at(-10, 13)];
    const p = pilot(x, B); p.put(at(-10, 13)); p.to(...round); assert.equal(p.done.length, 0, 'done before the start was passed again'); assert.deepEqual(p.r.lap && p.r.lap[1], 4); p.to(at(-10, 6)); assert.equal(p.done.length, 1, 'a whole lap does not count'); const ms = p.done[0][1]; assert(ms > 5000 && ms < 20000, 'the time of the lap: ' + ms); assert.equal(p.done[0][3], 1);
    p.to(at(-10, -8), at(-10, -13), at(10, -13), at(13, -10), at(13, 10), at(10, 13), at(-10, 13), at(-10, 6)); assert.equal(p.done.length, 1, 'gates that were left out count');
    const q = pilot(x, null); q.put(at(-10, 13)); q.to(...round.slice(0, 7)); q.put(at(-10, 40)); q.to(at(-10, 6)); assert.equal(q.done.length, 0, 'a jump far away does not end the lap'); assert.equal(q.r.lap[1], 1);
    const b = pilot(x, null); b.put(at(-10, -13)); b.to(at(-10, 13), at(10, 13), at(10, -13), at(-10, -13), at(-10, 13)); assert.equal(b.done.length, 0, 'a lap flown backwards counts');
    x.c.t += 5000; const l = listed(x, hx, hz, null); assert.deepEqual(l.tracks[0].best, [['Boris', ms]], 'the table of the track: ' + JSON.stringify(l.tracks[0].best));
    const id = l.tracks[0].m; const again = x.w.make(A, RING.replace("'Race'", "'Race two'"), { replace: id }); assert(!again.error, again.error); x.c.t += 5000; const l2 = listed(x, hx, hz, null); assert.equal(l2.tracks.length, 1); assert.deepEqual(l2.tracks[0].best, [['Boris', ms]], 'the same gates in a new move lost their times');
  });
  await test('flying: a drone flies over every world, also a shut one; a track needs the own world or a permission', () => {
    const x = sky(), A = x.w.join({ name: 'Anna' }), B = x.w.join({ name: 'Boris' }); assert(!x.w.make(A, RING).error); const shut = x.w.make(A, "({name:'Shut',rules:{name:'Fort',let:{build:'nobody',hit:'nobody',take:'nobody',fly:'nobody',stairs:'nobody'}}})"); assert(!shut.error, shut.error); A.closed = [B.id]; assert(x.w.closed(A.id, B.id), 'Boris is not shut out');
    const no = x.w.make(B, RING, { in: A.id }); assert(no.error, 'a track stands in a world where nobody may build'); assert.equal(listed(x, 0, 0, null).tracks.length, 1);
    const [hx, hz] = x.w.home(A), at = (a, z) => [hx + a, 3, hz + z], p = pilot(x, B); p.put([hx - 40, 3, hz + 13]); p.to(at(-10, 13), at(-10, -13), at(10, -13), at(10, 13), at(-10, 13), at(-10, 6)); assert.deepEqual(p.r.error, undefined); assert.equal(p.done.length, 1, 'a lap over a shut world does not count'); assert(Math.abs(p.at[0] - hx) < 16);
    const C = x.w.join({ name: 'Clara' }), D = x.w.join({ name: 'David' }); assert(!x.w.make(C, "({name:'Open',rules:{name:'Park',let:{build:'all'}}})").error); const yes = x.w.make(D, RING, { in: C.id }); assert(!yes.error, yes.error); x.c.t += 5000; const [cx] = x.w.home(C), t = listed(x, 0, 0, null).tracks.find((e) => e.by === 'David'); assert(t && t.x === cx - 10, 'the track does not stand in the world of the one who allowed it');
  });
  await test('flying: coins are taken by flying through them, once, and come back later at another place', () => {
    const x = sky(), A = x.w.join({ name: 'Anna' }), k = 300 * 1024 + 300, mid = [300 * 32 + 16, 8, 300 * 32 + 16], p = pilot(x, A); p.put(mid); const list = x.fly.coins(k); assert(list.length >= 2, 'no coins over empty land'); const [s, kind, ...c] = list[0];
    p.put([c[0], c[1] + .2, c[2] - 6]); assert.equal(p.got.length, 0); p.to([c[0], c[1] + .2, c[2] + 6]); assert.deepEqual(p.got.find((g) => g[0] === k && g[1] === s), [k, s, kind]); const n = p.got.length; assert.equal(p.r.sum.reduce((a, b) => a + b), n);
    p.to([c[0], c[1] + .2, c[2] - 6]); assert(!p.got.slice(n).some((g) => g[0] === k && g[1] === s), 'the same coin was taken twice'); assert(!x.fly.coins(k).some((e) => e[0] === s)); x.c.t += BACK + 1000; const back = x.fly.coins(k).find((e) => e[0] === s); assert(back && String(back.slice(2)) !== String(c), 'the coin did not come back elsewhere');
    // who jumps or claims to be faster than any drone gets nothing
    const q = pilot(x, null), d = x.fly.coins(k)[0]; q.put([d[2], d[3], d[4] - 20]); q.say([x.c.t, d[2], d[3], d[4] + 20, 1]); q.say([x.c.t, d[2], d[3], d[4] - 20]); assert.equal(q.got.length, 0, 'a coin for a jump');
    x.c.t += 5000; assert.deepEqual(listed(x, 0, 0, A).sum, p.r.sum); assert.equal(listed(x, 0, 0, null).top[0][0], 'Anna');
  });
  await test('flying: a coin never hangs inside a wall', () => {
    const x = sky(), A = x.w.join({ name: 'Anna' }), r = x.w.make(A, "({things:{hall:{at:[0,0],solid:true,look:[[0,0,0,20,12,20,'#888888'],[0,12,0,8,8,8,'#777777']]},pole:{count:20,look:[[0,0,0,.4,14,.4,'#555555']]}}})"); assert(!r.error, r.error); const [hx, hz] = x.w.home(A), k = (hz >> 5) * 1024 + (hx >> 5), g = x.fly.land(k);
    let n = 0; for (let s = 0; s < 8; s++) for (let t = 0; t < 12; t++) { const c = x.fly.spot(g, s, t); if (!c) continue; n++; assert(g.sp.dist(...c) >= .7, 'a coin in a wall: ' + c); assert(!(Math.abs(c[0] - hx) < 10 && Math.abs(c[2] - hz) < 10 && c[1] < 12), 'a coin inside the hall: ' + c); } assert(n > 40, 'hardly any coins: ' + n);
  });
  await test('flying: friends find each other by the code of a link or by asking, strangers who were shut out do not', () => {
    const x = sky(), A = x.w.join({ name: 'Anna' }), B = x.w.join({ name: 'Boris' }), a = pilot(x, A), b = pilot(x, B, { g: a.g }), c = pilot(x, null), far = [9000, 5, 9000]; a.put([112, 5, 144]); b.put(far); c.put([120, 5, 144]); a.say([x.c.t, 112, 5, 144]);
    const seen = (p) => p.r.o.map((e) => e[0]).sort(); assert.equal(b.g, a.g); assert.deepEqual(seen(a), [b.id, c.id].sort(), 'a friend far away is not seen'); const mate = (p, q) => p.r.o.find((e) => e[0] === q.id); assert.equal(mate(a, b)[15], 1, JSON.stringify(mate(a, b))); assert.equal(mate(a, c)[15], 0);
    a.say([x.c.t, 112, 5, 144], { ask: c.id }); c.say([x.c.t, 120, 5, 144]); assert.deepEqual(c.r.ask, [[a.id, 'Anna', 0, a.g]]); c.say([x.c.t, 120, 5, 144], { g: a.g }); assert(!c.r.ask); a.say([x.c.t, 112, 5, 144]); assert.equal(mate(a, c)[15], 1, 'who said yes flies in the group');
    x.w.closed = (p, q) => p === A.id && q === B.id; a.say([x.c.t, 112, 5, 144]); b.say([x.c.t, ...far]); assert(!mate(a, b) && !mate(b, a), 'who was shut out is met in the air');
    x.c.t += 8000; c.say([x.c.t, 120, 5, 144]); assert.equal(x.fly.tick({ k: a.k }).error === 'gone' || x.fly.pilots.size <= 2, true); x.fly.sweep(); assert.deepEqual([...x.fly.pilots.values()].map((p) => p.id), [c.id], 'who is gone still flies'); assert.equal(x.fly.tick({ k: 'nobody' }).error, 'gone');
    for (const bad of [{ p: 'x' }, { p: [[1]] }, { p: [[NaN, 1, 2, 3]] }, { p: [[x.c.t, 1e9, -1e9, 5]] }, { q: [1], v: 'fast', d: 'rocket', g: '../..', ask: 1.5 }]) assert(Array.isArray(x.fly.tick({ k: c.k, ...bad }).o));
  });
  await test('flying: who stands still for some seconds keeps the lap, a hole in the way of a moving drone ends it', () => {
    const x = sky(), A = x.w.join({ name: 'Anna' }), B = x.w.join({ name: 'Boris' }); assert(!x.w.make(A, RING).error); const [hx, hz] = x.w.home(A), at = (a, z) => [hx + a, 3, hz + z], p = pilot(x, B); p.put(at(-10, 13)); p.to(at(-10, 8), at(-10, -8)); assert(p.r.lap, 'no lap'); const t0 = p.r.lap[0];
    x.c.t += 3200; p.say([x.c.t, ...at(-10, -8)]); assert(p.r.lap && p.r.lap[0] === t0, 'a slow computer in a pause lost the lap: ' + JSON.stringify(p.r.lap)); x.c.t += 3200; p.say([x.c.t, ...at(-10, -20)]); assert(!p.r.lap, 'a hole of three seconds in a flight');
  });
  await test('flying: the list before a flight says whether the friend of a link is in the air, and says nothing more when they have landed', () => {
    const x = sky(), a = pilot(x, null), b = pilot(x, null); a.put([112, 5, 144]); b.put([120, 5, 144]);
    const l = listed(x, 96, 96, null, a.g).air; assert.deepEqual(l.map((e) => [e.id, e.mate]), [[a.id, 1], [b.id, undefined]], JSON.stringify(l)); x.fly.bye(a.k); assert(!listed(x, 96, 96, null, a.g).air.some((e) => e.mate)); assert.equal(listed(x, 96, 96, null).air[0].mate, undefined);
  });
  await test('flying: every name that the page takes from the simulator is there, and each drone takes off and hovers', () => {
    const G = simulator(); for (const f of ['radio.js', 'fly.js']) { const miss = [...new Set([...fs.readFileSync(path.join(CLIENT, f), 'utf8').matchAll(/(?<![\w.])G\.([A-Za-z_]\w*)/g)].map((m) => m[1]))].filter((n) => !(n in G)); assert.deepEqual(miss, [], f + ' uses names the simulator does not have'); }
    for (const [name, D] of Object.entries(G.drones)) {
      const p = G.compileParams(D), sp = new M.Space(); sp.put('a', M.plot(0, 0, { cells: [], floor: [[1, '#fff', [0, 1024]]], still: [] }, () => null, [])); const sim = new G.Sim(p, sp), g = new G.GameAssist({ speed: 'normal' }), arm = new G.AutoArm(), gr = new G.GroundCache(), ch = new Float32Array(8); sim.respawn(16, .5, 16, 0, { soc: 1, platform: false }); g.reset(); let t = 0, was = false;
      const run = (sec, lift) => { for (let i = 0; i < sec * 60; i++) { t += 1000 / 60; if (lift > 0) arm.request(); const a = arm.step({ simArmed: sim.armed, crashed: sim.crashed, paused: false, now: t }), on = !a.holdLow && !sim.crashed; if (on && !was) g.liftoff(1); was = on; const o = g.update({ forward: 0, strafe: 0, turn: 0, lift }, { p, s: sim.s, groundM: gr.ask(t, () => G.groundClearance(sp, sim.s, p)) }, 1 / 60, on); ch.set([o.roll, o.pitch, (on ? o.throttle : 0) * 2 - 1, o.yaw, a.arm, 1]); sim.setChannels(ch); for (let k = 0; k < 16; k++) sim.step(); sim.events.length = 0; } };
      run(2, 1); const up = sim.s[1]; assert(up > 1.5, name + ' does not take off: ' + up); run(1, 0); const y = sim.s[1]; run(1.5, 0); assert(!sim.crashed && Math.abs(sim.s[1] - y) < .6, name + ' does not hover: ' + y + ' ' + sim.s[1]);
    }
  });
}

async function server(test, req) {
  await test('flying over the wire: a track made by a chat is in the list, a guest flies, the page is served', async () => {
    const k = (await req('/api/world/invite', {})).j.key; await req(`/w/${k}/start`, ''); const d = (await req(`/w/${k}/make`, RING)).t; assert(/^DONE/.test(d) && /\nTRACK: "Ring" stands, 4 gates/.test(d) && !/FITTED/.test(d), d); const seen = (await req(`/w/${k}/look`)).t; assert(/TRACK "Ring": 4 gates, best laps: nobody has flown a whole lap yet/.test(seen), seen.slice(0, 1500)); assert(!/force/i.test(d.split('\n')[0]), d);
    const go = (await req('/api/world/fly', { go: 1, d: 'whoop' })).j; assert(go.k && go.id && /^[a-z0-9]{8}$/.test(go.g), JSON.stringify(go)); const l = (await req('/api/world/fly?x=96&z=96')).j, t = l.tracks.find((e) => e.name === 'Ring'); assert(t && t.gates === 4, JSON.stringify(l).slice(0, 400));
    const r = (await req('/api/world/fly', { k: go.k, p: [[1000, t.x, t.y, t.z + 4, 1]], q: [1, 0, 0, 0], v: [0, 0, 0], d: 'whoop', a: 1 })).j; assert(Array.isArray(r.o) && Array.isArray(r.c) && r.c.length > 0, JSON.stringify(r).slice(0, 300)); const live = (await req(`/api/world/live?x=${t.x}&z=${t.z}&r=40`)).j; assert(live.fly && live.fly.some((e) => e[0] === go.id), 'who looks at the world does not see the drone');
    assert.equal((await req('/api/world/fly', { k: go.k, bye: 1 })).j.ok, true); assert.equal((await req('/api/world/fly', { k: go.k, p: [] })).j.error, 'gone'); assert(!JSON.stringify(l).includes(k), 'the key of a player in a list');
    for (const f of ['fly.js', 'radio.js', 'solid.js', 'gsfpv.js', 'fly.css']) assert.equal((await req('/world/' + f)).s, 200, f + ' is not served');
  });
}
module.exports = { pure, server };

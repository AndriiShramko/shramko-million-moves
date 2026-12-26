// Checks of flying: tracks, coins, laps, friends in the air, and that the page finds in the simulator every name it uses
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  path = require('path'),
  vm = require('vm');
const Track = require('../track.js'),
  { Fly, BACK } = require('../fly.js'),
  { World } = require('../world.js'),
  M = require('../../client/solid.js'),
  Brake = require('../../client/brake.js'),
  KART = require('../../client/karting.js'),
  { MMPilot } = require('../../client/pilot.js'),
  CLIENT = path.join(__dirname, '..', '..', 'client');
const text = (s, n) => String(s || '').slice(0, n),
  local = (p) => p;
const RING = "({name:'Race',track:{name:'Ring',gates:[[-10,3,8,0],[-10,3,-8,0],[10,3,-8,180],[10,3,8,180]]}})";

// a sky with a clock of its own; a pilot who flies along points at a calm speed and says ten times a second where they are
function sky() {
  const c = { t: 1e12 },
    w = new World({ now: () => c.t }),
    fly = new Fly({ world: () => w, now: () => c.t });
  return { c, w, fly };
}
function pilot(x, me, o) {
  const p = x.fly.go(me, o);
  assert(p.k, JSON.stringify(p));
  p.at = null;
  p.shift = 0; // how far the clock of this page is off
  p.got = [];
  p.done = [];
  p.boards = [];
  const say = (e, more) => tell([[e[0] + p.shift, ...e.slice(1)]], more);
  const tell = (l, more) => {
    x.c.t += 100;
    const r = x.fly.tick({ k: p.k, p: l, q: [1, 0, 0, 0], v: [0, 0, 0], a: 1, ...more });
    if (r.got) p.got.push(...r.got);
    if (r.done) p.done.push(r.done);
    if (r.board) p.boards.push(r.board);
    p.r = r;
    return r;
  };
  p.put = (q) => {
    p.at = q;
    say([x.c.t, ...q, 1]);
    for (let i = 0; i < 8; i++) say([x.c.t, ...q]);
  };
  p.to = (...l) => {
    for (const q of l) {
      const a = p.at,
        far = Math.hypot(...q.map((v, i) => v - a[i])),
        n = Math.max(1, Math.ceil(far / 1.5));
      for (let i = 1; i <= n; i++) say([x.c.t, ...a.map((v, j) => v + ((q[j] - v) * i) / n)]);
      p.at = q;
    }
  };
  p.say = say;
  p.tell = tell;
  return p;
}
const simulator = () => {
  const w = { console, performance, navigator: {} };
  w.window = w.self = w.globalThis = w;
  vm.createContext(w);
  vm.runInContext(fs.readFileSync(path.join(CLIENT, 'gsfpv.js'), 'utf8'), w);
  return w.GSFPV;
};
// the settings of one pilot over the simulator, as the page has them
const pilotOf = (G, set = {}) => {
  Object.assign(set, Object.assign({ drone: 'five', speed: 'normal', mode: 'angle', sticks: 2 }, set));
  return MMPilot({ G, S: { fkSpace: 'Space' }, set, keep() {} });
};
// a drone in the air over flat ground, steered with the keys: how high it gets, whether it holds the height
const hover = (G, p, name, far = 0.6) => {
  const sp = new M.Space();
  sp.put(
    'a',
    M.plot(0, 0, { cells: [], floor: [], still: [] }, () => null, []),
  );
  const sim = new G.Sim(p, sp),
    g = new G.GameAssist({ speed: 'normal' }),
    arm = new G.AutoArm(),
    gr = new G.GroundCache(),
    ch = new Float32Array(8);
  sim.respawn(16, 0.5, 16, 0, { soc: 1, platform: false });
  g.reset();
  let t = 0,
    was = false;
  const run = (sec, lift) => {
    for (let i = 0; i < sec * 60; i++) {
      t += 1000 / 60;
      if (lift > 0) arm.request();
      const a = arm.step({ simArmed: sim.armed, crashed: sim.crashed, paused: false, now: t }),
        on = !a.holdLow && !sim.crashed;
      if (on && !was) g.liftoff(1);
      was = on;
      const o = g.update(
        { forward: 0, strafe: 0, turn: 0, lift },
        { p, s: sim.s, groundM: gr.ask(t, () => G.groundClearance(sp, sim.s, p)) },
        1 / 60,
        on,
      );
      ch.set([o.roll, o.pitch, (on ? o.throttle : 0) * 2 - 1, o.yaw, a.arm, 1]);
      sim.setChannels(ch);
      for (let k = 0; k < 16; k++) sim.step();
      sim.events.length = 0;
    }
  };
  run(2, 1);
  const up = sim.s[1];
  assert(up > 1.5, name + ' does not take off: ' + up);
  run(1, 0);
  const y = sim.s[1];
  run(1.5, 0);
  assert(!sim.crashed && Math.abs(sim.s[1] - y) < far, name + ' does not hover: ' + y + ' ' + sim.s[1]);
  return sim;
};

// the tracks that players made; the race track of everybody is always there (race.js)
const listed = (x, ...a) => {
  const l = x.fly.list(...a);
  return { ...l, tracks: l.tracks.filter((e) => e.m !== 'karting') };
};
async function pure(test) {
  await test('flying: a track is read from lists and from objects, gates face along the way, frames stop nobody', () => {
    const t = Track.read(
      { name: 'Ring', gates: [[0, 3, 10], [0, 3, 0], { x: 8, height: 4, z: 0, size: 99 }, ['x', 1, 2], null] },
      [112, 144],
      text,
      local,
    );
    assert.equal(t.name, 'Ring');
    assert.equal(t.gates.length, 3);
    assert.deepEqual([t.gates[1].x, t.gates[1].y, t.gates[1].z], [112, 3, 144]);
    assert.equal(t.gates[2].size, 8);
    const line = Track.read(
      {
        line: true,
        gates: [
          [0, 3, 10],
          [0, 3, 0],
          [0, 3, -10],
        ],
      },
      [0, 0],
      text,
      local,
    );
    assert(line.line && line.gates.every((g) => g.turn === 0), 'the gates of a straight line look along it');
    assert.equal(line.way, 20);
    assert(
      line.things['gate 3'].look.some((b) => b[8] === 'FINISH') &&
        line.things['gate 1'].look.some((b) => b[8] === 'START'),
    );
    assert(Object.values(t.things).every((g) => g.solid === false));
    assert.equal(Track.read({ gates: [[0, 3, 0]] }, [0, 0], text, local), null);
    assert.equal(Track.read('ring', [0, 0], text, local), null);
    assert.equal(
      Track.read({ gates: Array.from({ length: 200 }, (_, i) => [i % 14, 3, i % 9]) }, [0, 0], text, local).gates
        .length,
      Track.GATES,
    );
    const low = Track.read(
      [
        [0, 0, 0, 0, 3],
        [5, 900, 40, 0, 3],
      ],
      [0, 0],
      text,
      local,
    );
    assert.equal(low.gates[0].y, 1.5, 'a gate under the ground');
    assert(low.gates[1].z <= 14 && low.gates[1].y <= 90, 'a gate outside its world');
  });
  await test('flying: the chat hears what the game did not understand, what was moved, and that other gates begin another table', () => {
    const { w } = sky(),
      A = w.join({ name: 'Anna' }),
      say = (code, o) => {
        const r = w.make(A, code, o);
        assert(!r.error, r.error);
        return [r.notes.join('\n'), r.move.id];
      };
    const [a, id] = say(
      "({name:'Race',track:{name:'Odd',laps:3,gates:[{x:0,height:3,z:8,width:6},[0,3,-8],[40,3,0],[0,3,0,0,20]]}})",
    );
    assert(/does not know "laps", "width" in a track/.test(a) && /\[\[x, height, z, turn, size\]/.test(a), a);
    assert(/gate 3, 4 was moved or made to fit/.test(a), a);
    assert(
      /at least two gates\. track: \{ name, gates: \[\[x, height, z, turn, size\]/.test(
        w.make(A, "({name:'One',track:{gates:[[0,3,0]]}})").error,
      ),
    );
    assert(
      /at least two gates/.test(
        say("({name:'One and a box',things:{box:{look:[[0,0,0,1,1,1,'#888']]}},track:{gates:[[0,3,0]]}})")[0],
      ),
    );
    const many = say(
      `({name:'Many',track:{gates:[${Array.from({ length: 34 }, (_, i) => `[${i % 14},3,${i % 9}]`)}]}})`,
    )[0];
    assert(/at most 30 gates, the last 4 were left out/.test(many), many);
    const [b, ring] = say(RING);
    assert(!/does not know|made to fit|begins anew/.test(b), b);
    const [c, wide] = say(RING.replace('[10,3,8,180]', '[10,3,8,180,5]'), { replace: ring });
    assert(/table of the best laps of this track begins anew/.test(c), c);
    assert(
      !/begins anew/.test(
        say(RING.replace('[10,3,8,180]', '[10,3,8,180,5]').replace("'Race'", "'New name'"), { replace: wide })[0],
      ),
      'the same gates keep their table',
    );
    assert(id);
  });
  await test('flying: a move with a track stands in the world, and the chat hears about it', () => {
    const { w, fly } = sky(),
      A = w.join({ name: 'Anna' }),
      r = w.make(A, RING);
    assert(!r.error, r.error);
    assert.equal(r.notes.length, 0, r.notes.join());
    assert.equal(r.move.track.gates.length, 4);
    const [x, z] = w.home(A),
      l = listed({ fly }, x, z, null);
    assert.equal(l.tracks.length, 1);
    assert.deepEqual([l.tracks[0].name, l.tracks[0].by, l.tracks[0].gates], ['Ring', 'Anna', 4]);
    assert.equal(l.tracks[0].x, x - 10);
  });
  await test('flying: the brake sees the earth where it is not flat, in the crater of the race track and on hills', () => {
    const G = simulator(),
      // who flies with the keys from there: what is pressed for how many seconds; gives back how fast the drone broke, or null
      fly = (sp, drone, at, aim, plan) => {
        const p = G.compileParams(G.drones[drone], {}),
          sim = new G.Sim(p, sp),
          hold = new G.GameAssist({ speed: 'normal' }),
          arm = new G.AutoArm(),
          gr = new G.GroundCache(),
          ch = new Float32Array(8),
          s = sim.s;
        sim.respawn(...at, aim, { soc: 1, platform: false });
        hold.reset();
        let t = 0,
          was = false;
        for (const [sec, keys] of plan)
          for (let i = 0; i < sec * 60; i++) {
            t += 1000 / 60;
            let k = { forward: 0, strafe: 0, turn: 0, lift: 0, ...keys };
            arm.request();
            const a = arm.step({ simArmed: sim.armed, crashed: sim.crashed, paused: false, now: t }),
              go = !a.holdLow && !sim.crashed;
            if (go && !was) hold.liftoff(1);
            was = go;
            const v = [s[3], s[4], s[5]],
              to = hold.aimYawDeg === null ? G.attitude(s).yaw : hold.aimYawDeg;
            if (go) k = Brake.careful(sp, [s[0], s[1], s[2]], v, k, to, 15, p.boundRadius);
            const o = hold.update(k, { p, s, groundM: gr.ask(t, () => G.groundClearance(sp, s, p)) }, 1 / 60, go);
            ch.set([o.roll, o.pitch, (go ? o.throttle : 0) * 2 - 1, o.yaw, a.arm, 1]);
            sim.setChannels(ch);
            for (let q = 0; q < 16; q++) sim.step();
            sim.events.length = 0;
            assert(Number.isFinite(s[1]));
            if (sim.crashed) return Math.hypot(...v);
          }
        return null;
      },
      up = [1, { lift: 1 }],
      on = [5, { forward: 1 }],
      B = KART.BED,
      ring = new M.Space(),
      starts = [[KART.CX + B.x, KART.LAKE + 0.6, KART.CZ + B.z]];
    for (let j = KART.SPOT.j0; j <= KART.SPOT.j1; j++)
      for (let i = KART.SPOT.i0; i <= KART.SPOT.i1; i++) ring.put(j * 1024 + i, KART.boxes(j * 1024 + i, 1024));
    for (let a = B.a0 + 45; a < B.a1; a += 105) {
      const r = KART.bedR(a),
        q = (a * Math.PI) / 180;
      starts.push([KART.CX + B.x + r * Math.cos(q), KART.bedY(a) + 0.6, KART.CZ + B.z + r * Math.sin(q)]);
    }
    // every start looks eight ways, the two drones take turns. All 224 flights (both drones from everywhere, 1 and 0.4 seconds up) were flown
    // on 25.12.2026: none broke, and 18 without the question for the earth
    let n = 0;
    const bad = [];
    for (const at of starts)
      for (let aim = 0; aim < 360; aim += 45, n++) {
        const drone = (n + Math.floor(n / 8)) % 2 ? 'five' : 'whoop',
          v = fly(ring, drone, at, aim, [up, on]);
        if (v !== null) bad.push(`${drone} from ${at.map((e) => e.toFixed(0))} to ${aim}: ${v.toFixed(1)} m/s`);
      }
    assert.equal(bad.length, 0, `of ${n} flights in the crater broke ${bad.length}: ${bad.slice(0, 6).join('; ')}`);
    // the same numbers of the map in an inner world are flat land: the race track lies on the common land only
    const flat = new M.Space(false),
      deep = starts[0];
    assert(ring.floor(deep[0], deep[1], deep[2], 1, {}).y < -1, 'the crater is gone');
    assert.equal(flat.floor(deep[0], 1, deep[2], 1, {}).y, 0);
    assert.equal(flat.hill(deep[0], 1, deep[2]), null);
    assert.equal(flat.earth(deep[0], 1, deep[2]), 1);
    // hills as a place has them: ground(x, z) of its space, a slope up to 45 degrees that begins 12 m before the drone
    const way = (z) => Math.max(0, 488 - z),
      hills = {
        '45 degrees': (x, z) => Math.min(40, way(z)),
        '30 degrees': (x, z) => Math.min(40, way(z) * 0.577),
        waves: (x, z) => 8 - Math.abs((way(z) % 16) - 8),
        across: (x, z) => Math.max(0, Math.min(40, way(z) * 0.7 + (way(z) ? (x - 500) * 0.7 : 0))),
      };
    for (const [name, ground] of Object.entries(hills))
      for (const drone of ['whoop', 'five']) {
        const sp = new M.Space();
        sp.ground = ground;
        assert.equal(fly(sp, drone, [500, 0.5, 500], 0, [up, on]), null, `${drone} breaks at the hill ${name}`);
      }
  });
  await test('flying: with keys or fingers nobody breaks a drone on a wall, and the wish of a free way stays as it is', () => {
    const G = simulator(),
      box = M.box,
      places = {
        wall: [box(0, 3, -14, 30, 6, 1)],
        corner: [box(0, 3, -14, 30, 6, 1), box(8, 3, 0, 1, 6, 30)],
        roof: [box(0, 6, 0, 30, 0.3, 30)],
        tree: M.plot(0, 0, null, () => null, [[0, 0, -10, 1.2, 0]]),
        low: [],
        porch: [box(0, 1, 0, 30, 0.4, 30)],
      };
    const run = (drone, name, brake) => {
      const sp = new M.Space();
      sp.put('a', places[name]);
      const p = G.compileParams(G.drones[drone], {}),
        sim = new G.Sim(p, sp),
        g = new G.GameAssist(),
        arm = new G.AutoArm(),
        gr = new G.GroundCache(),
        ch = new Float32Array(8),
        s = sim.s;
      g.speed = 'normal';
      const down = name === 'low' || name === 'porch';
      let floor = 0;
      sim.respawn(0, name === 'porch' ? 2.6 : 1.3, 0, 0, { soc: 1, platform: true, platformR: 0.8, keepArmed: true });
      let t = 0,
        was = false;
      for (let i = 0; i < (down ? 420 : 300); i++) {
        t += 1000 / 60;
        let k = {
          forward: name === 'roof' || (down && i > 60) ? 0 : 1,
          strafe: name === 'corner' ? 1 : 0,
          turn: 0,
          lift: down ? (i < 60 ? 0 : i < 240 ? -1 : 1) : name === 'roof' && i > 90 ? 1 : 0,
        };
        if (down && i === 239) floor = s[1];
        arm.request();
        const a = arm.step({ simArmed: sim.armed, crashed: sim.crashed, paused: false, now: t }),
          go = !a.holdLow && !sim.crashed,
          sense = { p, s, groundM: gr.ask(t, () => G.groundClearance(sp, s, p)) };
        if (go && !was) g.liftoff(sense);
        was = go;
        if (brake) k = Brake.careful(sp, [s[0], s[1], s[2]], [s[3], s[4], s[5]], k, g.aimYawDeg || 0, 8, p.boundRadius);
        const o = g.update(k, sense, 1 / 60, go);
        ch.set([o.roll, o.pitch, (go ? o.throttle : 0) * 2 - 1, o.yaw, a.arm, 1]);
        sim.setChannels(ch);
        for (let q = 0; q < 17; q++) sim.step();
        if (sim.crashed) return true;
      }
      if (down)
        assert(
          floor < (name === 'low' ? 1 : 2.2) && s[1] > floor + 3,
          `${drone} went down to ${floor.toFixed(2)} m and comes up only to ${s[1].toFixed(2)} (${name})`,
        );
      return false;
    };
    for (const drone of ['whoop', 'five', 'taurusx8'])
      for (const name of Object.keys(places)) assert(!run(drone, name, true), drone + ' breaks at the ' + name);
    assert(run('five', 'tree', false), 'without the brake the same flight ends at the tree, or this checks nothing');
    const wish = { forward: 1, strafe: 0, turn: 0, lift: 0 },
      sp = new M.Space();
    sp.put('a', places.wall);
    assert.equal(
      Brake.careful(sp, [0, 1.3, 0], [0, 0, 6], { ...wish, forward: -1 }, 0, 8, 0.19).forward,
      -1,
      'away from the wall',
    );
    assert.equal(Brake.careful(sp, [0, 9, 0], [0, 0, -8], wish, 0, 8, 0.19), wish, 'above the wall');
    assert(Brake.careful(sp, [0, 1.3, -13], [0, 0, 0], wish, 0, 8, 0.19).forward <= 0.05, 'into the wall');
    const roof = new M.Space(),
      up = { ...wish, forward: 0, lift: 1 };
    roof.put('r', [box(0, 5.2, 0, 6, 0.4, 6)]);
    const under = Brake.careful(roof, [0, 4.4, 0], [0, 0, 0], up, 0, 8, 0.19);
    assert(under.lift < 0.1 && under.roof, 'held under a roof, and the page can say so');
    assert.equal(Brake.careful(roof, [6, 4.4, 0], [0, 0, 0], up, 0, 8, 0.19), up, 'beside the roof it goes up');
    assert(
      Brake.above(roof, [0, 1.3, 0], 0.19) < 14 && Brake.above(roof, [6, 1.3, 0], 0.19) >= 14,
      'the way over the wall is closed or free',
    );
    // what is below or beside the drone is no roof: from the ground, from a roof and close along a wall it goes up
    for (const size of [0.05, 0.1, 0.19, 0.3])
      for (let y = 0.05; y < 1.2; y += 0.05) {
        const g = new M.Space();
        g.put('h', [box(6, 2, 0, 6, 4, 6), box(20, 3, 0, 1, 6, 30)]);
        for (const at of [
          [0, y, 0],
          [6, 4 + y, 0],
          [20.5 + size + 0.02, 1 + y, 0],
          [20.5 + size + 0.02, y, 0],
        ])
          assert.equal(
            Brake.careful(g, at, [0, 0, 0], up, 0, 8, size),
            up,
            `size ${size} cannot rise from ${at.map((v) => +v.toFixed(2))}`,
          );
      }
    for (const size of [1.5, 3, 8]) {
      const g = new M.Space();
      g.put(
        'g',
        M.plot(
          0,
          0,
          { still: [[0, 0, 0, 0, 0, 0, 0]] },
          () => ({ look: Track.frame(size / 2 + 1, size, 1, false) }),
          [],
        ),
      );
      for (let z = 14; z > -4; z -= 0.5)
        assert.equal(
          Brake.careful(g, [0, size / 2 + 1, z], [0, 0, -8], wish, 0, 8, 0.19),
          wish,
          'through the middle of a gate nothing slows down',
        );
    }
  });
  await test('flying: a lap counts only through all gates, in their order and in the right direction', () => {
    const x = sky(),
      A = x.w.join({ name: 'Anna' }),
      B = x.w.join({ name: 'Boris' });
    assert(!x.w.make(A, RING).error);
    const [hx, hz] = x.w.home(A),
      at = (a, z) => [hx + a, 3, hz + z],
      round = [at(-10, 8), at(-10, -8), at(-10, -13), at(10, -13), at(10, -8), at(10, 8), at(10, 13), at(-10, 13)];
    const p = pilot(x, B);
    p.put(at(-10, 13));
    p.to(...round);
    assert.equal(p.done.length, 0, 'done before the start was passed again');
    assert.deepEqual(p.r.lap && p.r.lap[1], 4);
    p.to(at(-10, 6));
    assert.equal(p.done.length, 1, 'a whole lap does not count');
    const ms = p.done[0][1];
    assert(ms > 5000 && ms < 20000, 'the time of the lap: ' + ms);
    assert.equal(p.done[0][3], 1);
    p.to(at(-10, -8), at(-10, -13), at(10, -13), at(13, -10), at(13, 10), at(10, 13), at(-10, 13), at(-10, 6));
    assert.equal(p.done.length, 1, 'gates that were left out count');
    const q = pilot(x, null);
    q.put(at(-10, 13));
    q.to(...round.slice(0, 7));
    q.put(at(-10, 40));
    q.to(at(-10, 6));
    assert.equal(q.done.length, 0, 'a jump far away does not end the lap');
    assert.equal(q.r.lap[1], 1);
    const b = pilot(x, null);
    b.put(at(-10, -13));
    b.to(at(-10, 13), at(10, 13), at(10, -13), at(-10, -13), at(-10, 13));
    assert.equal(b.done.length, 0, 'a lap flown backwards counts');
    x.c.t += 5000;
    const l = listed(x, hx, hz, null);
    assert.deepEqual(
      l.tracks[0].best,
      [['Boris', ms, 'five']],
      'the table of the track: ' + JSON.stringify(l.tracks[0].best),
    );
    const id = l.tracks[0].m;
    const again = x.w.make(A, RING.replace("'Race'", "'Race two'"), { replace: id });
    assert(!again.error, again.error);
    x.c.t += 5000;
    const l2 = listed(x, hx, hz, null);
    assert.equal(l2.tracks.length, 1);
    assert.deepEqual(l2.tracks[0].best, [['Boris', ms, 'five']], 'the same gates in a new move lost their times');
  });
  await test('flying: whoever flies a track sees who else flies it now, and the best times to beat', () => {
    const x = sky(),
      A = x.w.join({ name: 'Anna' }),
      B = x.w.join({ name: 'Boris' });
    assert(!x.w.make(A, RING).error);
    const [hx, hz] = x.w.home(A),
      at = (a, z) => [hx + a, 3, hz + z],
      lap = [at(-10, 8), at(-10, -13), at(10, -13), at(10, 13), at(-10, 13), at(-10, 6)],
      p = pilot(x, B),
      last = (e) => e.boards[e.boards.length - 1];
    p.put(at(-10, 13));
    assert.equal(p.boards.length, 0, 'a board without a lap');
    p.to(...lap);
    const ms = p.done[0][1],
      [m, here, table] = last(p);
    assert.equal(m, p.done[0][0]);
    assert.equal(here.length, 1);
    assert.deepEqual([here[0][1], here[0][3], here[0][4], here[0][5]], ['Boris', ms, ms, 1]);
    assert(here[0][6] >= 0 && here[0][7] === 1, 'the next lap does not run');
    assert.deepEqual(table, [], 'who is here stands in the table a second time');
    // a guest comes: sees Boris, first as somebody who is here, later as a time in the table
    const q = pilot(x, null);
    q.put(at(-10, 13));
    p.to(at(-10, 5));
    q.to(...lap.slice(0, 2));
    assert.deepEqual(
      last(q)[1].map((e) => [e[1], e[3]]),
      [
        ['Boris', ms],
        ['', 0],
      ],
    );
    x.c.t += 60000;
    const w = pilot(x, null);
    w.put(at(-10, 13));
    w.to(...lap);
    assert.deepEqual(last(w)[2], [['Boris', ms]], 'the times to beat are missing');
    assert.equal(last(w)[1].length, 1, 'who has left the track still stands there');
    const n = w.boards.length;
    assert(n > 5 && n < (w.done[0][1] / 1000) * 1.4 + 6, n + ' boards for one lap');
  });
  await test('flying: a drone flies over every world, also a shut one; a track needs the own world or a permission', () => {
    const x = sky(),
      A = x.w.join({ name: 'Anna' }),
      B = x.w.join({ name: 'Boris' });
    assert(!x.w.make(A, RING).error);
    const shut = x.w.make(
      A,
      "({name:'Shut',rules:{name:'Fort',let:{build:'nobody',hit:'nobody',take:'nobody',fly:'nobody',stairs:'nobody'}}})",
    );
    assert(!shut.error, shut.error);
    A.closed = [B.id];
    assert(x.w.closed(A.id, B.id), 'Boris is not shut out');
    const no = x.w.make(B, RING, { in: A.id });
    assert(no.error, 'a track stands in a world where nobody may build');
    assert.equal(listed(x, 0, 0, null).tracks.length, 1);
    const [hx, hz] = x.w.home(A),
      at = (a, z) => [hx + a, 3, hz + z],
      p = pilot(x, B);
    p.put([hx - 40, 3, hz + 13]);
    p.to(at(-10, 13), at(-10, -13), at(10, -13), at(10, 13), at(-10, 13), at(-10, 6));
    assert.deepEqual(p.r.error, undefined);
    assert.equal(p.done.length, 1, 'a lap over a shut world does not count');
    assert(Math.abs(p.at[0] - hx) < 16);
    const C = x.w.join({ name: 'Clara' }),
      D = x.w.join({ name: 'David' });
    assert(!x.w.make(C, "({name:'Open',rules:{name:'Park',let:{build:'all'}}})").error);
    const yes = x.w.make(D, RING, { in: C.id });
    assert(!yes.error, yes.error);
    x.c.t += 5000;
    const [cx] = x.w.home(C),
      t = listed(x, 0, 0, null).tracks.find((e) => e.by === 'David');
    assert(t && t.x === cx - 10, 'the track does not stand in the world of the one who allowed it');
  });
  await test('flying: coins are taken by flying through them, once, and come back later at another place', () => {
    const x = sky(),
      A = x.w.join({ name: 'Anna' }),
      k = 300 * 1024 + 300,
      mid = [300 * 32 + 16, 8, 300 * 32 + 16],
      p = pilot(x, A);
    p.put(mid);
    const list = x.fly.coins(k);
    assert(list.length >= 2, 'no coins over empty land');
    const [s, kind, ...c] = list[0];
    p.put([c[0], c[1] + 0.2, c[2] - 6]);
    assert.equal(p.got.length, 0);
    p.to([c[0], c[1] + 0.2, c[2] + 6]);
    assert.deepEqual(
      p.got.find((g) => g[0] === k && g[1] === s),
      [k, s, kind],
    );
    const n = p.got.length;
    assert.equal(
      p.r.sum.reduce((a, b) => a + b),
      n,
    );
    p.to([c[0], c[1] + 0.2, c[2] - 6]);
    assert(!p.got.slice(n).some((g) => g[0] === k && g[1] === s), 'the same coin was taken twice');
    assert(!x.fly.coins(k).some((e) => e[0] === s));
    x.c.t += BACK + 1000;
    const back = x.fly.coins(k).find((e) => e[0] === s);
    assert(back && String(back.slice(2)) !== String(c), 'the coin did not come back elsewhere');
    // who jumps or claims to be faster than any drone gets nothing
    const q = pilot(x, null),
      d = x.fly.coins(k)[0];
    q.put([d[2], d[3], d[4] - 20]);
    q.say([x.c.t, d[2], d[3], d[4] + 20, 1]);
    q.say([x.c.t, d[2], d[3], d[4] - 20]);
    assert.equal(q.got.length, 0, 'a coin for a jump');
    x.c.t += 5000;
    assert.deepEqual(listed(x, 0, 0, A).sum, p.r.sum);
    assert.equal(listed(x, 0, 0, null).top[0][0], 'Anna');
  });
  await test('flying: no lap for who jumps between the gates, takes steps in no time or turns the clock back; who is put back at the last gate goes on', () => {
    for (const d of ['whoop', 'car']) {
      const x = sky(),
        A = x.w.join({ name: 'Anna' });
      assert(!x.w.make(A, RING).error);
      const [hx, hz] = x.w.home(A),
        y = d === 'car' ? 0.1 : 3,
        at = (a, z) => [hx + a, y, hz + z],
        way = [at(-10, 13), at(-10, -13), at(10, -13), at(10, 13), at(-10, 13), at(-10, 6)],
        fresh = () => {
          const p = pilot(x, x.w.join({ name: 'P' + x.fly.pilots.size }), { d });
          p.put(way[0]);
          return p;
        };
      // a hop to the doorstep of the next gate, then through it as an honest one would
      const hop = fresh();
      hop.to(at(-10, 7));
      hop.say([x.c.t, ...at(-10, -7), 1]);
      hop.to(at(-10, -9));
      hop.say([x.c.t, ...at(10, -9), 1]);
      hop.to(at(10, -7));
      hop.say([x.c.t, ...at(10, 7), 1]);
      hop.to(at(10, 9), at(-10, 13), at(-10, 6));
      assert.equal(hop.done.length, 0, d + ': a lap for jumps');
      // a metre and more in every thousandth of a second
      const quick = fresh(),
        t0 = x.c.t,
        line = [];
      let ms = t0;
      for (let i = 1; i < way.length; i++) {
        const [a, b] = [way[i - 1], way[i]],
          n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.4);
        for (let j = 1; j <= n; j++) line.push([(ms += 1), ...a.map((v, q) => v + ((b[q] - v) * j) / n)]);
      }
      for (let i = 0; i < line.length; i += 40) quick.tell(line.slice(i, i + 40));
      assert.equal(quick.done.length, 0, d + ': a lap in no time');
      // an honest way, and on it the clock goes back by four seconds
      const back = fresh();
      back.to(at(-10, -13), at(10, -13));
      back.shift = -4000;
      back.to(at(10, 13), at(-10, 13), at(-10, 6));
      assert.equal(back.done.length, 0, d + ': a lap with the clock turned back');
      // a crash behind the second gate, back to that gate, and on
      const fair = fresh();
      fair.to(at(-10, -12), at(-6, -12));
      fair.say([x.c.t, ...at(-10, -8), 1]);
      fair.at = at(-10, -8);
      fair.to(at(-10, -13), at(10, -13), at(10, 13), at(-10, 13), at(-10, 6));
      assert.equal(fair.done.length, 1, d + ': who was put back has lost the lap');
    }
  });
  await test('flying: what drives or swims goes under the gates and has a table of its own for each kind, and wins no coins', () => {
    const x = sky(),
      A = x.w.join({ name: 'Anna' }),
      B = x.w.join({ name: 'Boris' });
    assert(!x.w.make(A, RING).error);
    const [hx, hz] = x.w.home(A),
      sig = [...x.w.moves.values()].find((m) => m.track).track.sig,
      round = (y) =>
        [
          [-10, 13],
          [-10, -13],
          [10, -13],
          [10, 13],
          [-10, 13],
          [-10, 6],
        ].map(([a, z]) => [hx + a, y, hz + z]),
      drive = (d, y) => {
        const p = pilot(x, B, { d });
        p.put(round(y)[0]);
        p.to(...round(y));
        return p;
      },
      gone = () => x.fly.bye([...x.fly.pilots.values()].find((e) => e.who === B.id).key);
    // on the ground under a gate of three steps in the middle of the air; whatever goes up and down too has to go through it
    for (const [d, y, laps] of [
      ['car', 0.1, 1],
      ['offroad', 0.4, 1],
      ['boat', 0.3, 1],
      ['ship', 3, 1],
      ['ship', 0.2, 1], // the gates of this track stand on the ground
      ['ship', 6, 0],
      ['submarine', 3, 1],
      ['submarine', 6, 0],
      ['five', 6, 0],
    ]) {
      const p = drive(d, y);
      assert.equal(p.done.length, laps, d + ' at the height ' + y);
      if (d === 'five') continue;
      if (laps) assert.deepEqual([p.done[0][3], p.done[0][4]], [1, 0], d + ' is not the first of its own kind');
      assert.deepEqual(p.r.c, []);
      const seen = pilot(x, null);
      seen.put([hx, 3, hz]);
      assert.equal(seen.r.o.find((o) => o[1] === 'Boris')[4], d);
      const k = 300 * 1024 + 300,
        [, , ...c] = x.fly.coins(k)[0];
      p.put([c[0], c[1] + 0.2, c[2] - 6]);
      p.to([c[0], c[1] + 0.2, c[2] + 6]);
      assert.equal(p.got.length, 0, 'a coin for a ' + d);
      gone();
    }
    for (const d of ['car', 'offroad', 'boat', 'ship', 'submarine'])
      assert.deepEqual(
        x.fly.best(sig, d).map((e) => [e[1], e[4]]),
        [['Boris', d]],
      );
    assert.equal(x.fly.best(sig).length, 0, 'a car stands among the drones');
    assert.deepEqual(Object.keys(listed(x, hx, hz).tracks[0].rode), ['car', 'offroad', 'boat', 'ship', 'submarine']);
    // who changes on the way has no lap of either
    const p = pilot(x, B, { d: 'five' });
    p.put(round(3)[0]);
    p.to(...round(3).slice(1, 3));
    assert(p.r.lap);
    p.say([x.c.t, ...p.at], { d: 'ship' });
    assert.equal(p.r.lap, undefined);
    p.say([x.c.t, ...p.at], { d: 'five' });
    p.to(...round(3).slice(3));
    assert.equal(p.done.length, 0);
    p.to(...round(3).slice(1));
    assert.equal(p.done.length, 1);
    // a name that nobody knows is a drone
    for (const d of ['constructor', 'rocket', { a: 1 }, 7])
      assert.equal(x.fly.pilots.get(pilot(x, null, { d }).k).drone, 'five');
  });
  await test('flying: a page can not say that a car was faster than its engine, and the maker says who may come to the gates', () => {
    const x = sky(),
      A = x.w.join({ name: 'Anna' }),
      B = x.w.join({ name: 'Boris' }),
      open = (also) => {
        const r = x.w.make(A, RING.replace("name:'Ring'", "name:'Ring',also:" + JSON.stringify(also)));
        assert(!r.error, r.error);
        return r;
      },
      [hx, hz] = x.w.home(A),
      ways = [
        [-10, 13],
        [-10, -13],
        [10, -13],
        [10, 13],
        [-10, 13],
        [-10, 6],
      ].map(([a, z]) => [hx + a, 0.2, hz + z]),
      // step: metres in a tenth of a second
      lap = (d, step) => {
        const p = pilot(x, B, { d });
        p.put(ways[0]);
        for (const q of ways.slice(1)) {
          const a = p.at,
            n = Math.ceil(Math.hypot(q[0] - a[0], q[2] - a[2]) / step);
          for (let i = 1; i <= n; i++) p.say([x.c.t, ...a.map((v, j) => v + ((q[j] - v) * i) / n)]);
          p.at = q;
        }
        x.fly.bye(p.k);
        return p.done.length;
      };
    const m = open(true).move;
    assert.deepEqual([lap('boat', 2), lap('boat', 5)], [1, 0], 'a boat with 180 kilometres an hour');
    assert.deepEqual([lap('car', 4), lap('car', 6.5)], [1, 0], 'a kart with 230 kilometres an hour');
    x.w.remove(m.id);
    for (const [also, car, boat] of [
      [['boat'], 0, 1],
      [false, 0, 0],
      ['kart', 1, 0],
    ]) {
      const r = open(also);
      assert.deepEqual([lap('car', 2), lap('boat', 2)], [car, boat], JSON.stringify(also));
      x.w.remove(r.move.id);
    }
    const r = open(['boat', 'horse']);
    assert(/which other vehicles may come: of car/.test(r.notes.join()), r.notes.join());
    // a track with a road has its race: there the server drives, so nobody claims a lap in free driving
    const near = x.fly.tracks(KART.CX, KART.CZ)[0],
      g = near.track.gates[0];
    for (const [d, i] of [
      ['car', undefined],
      ['five', 1],
    ]) {
      const p = pilot(x, B, { d }),
        t = (g.turn * Math.PI) / 180,
        at = (k) => [g.x + Math.sin(t) * k, g.y, g.z - Math.cos(t) * k];
      p.put(at(-4));
      p.to(at(4));
      assert.equal(p.r.lap && p.r.lap[1], i, d);
      x.fly.bye(p.k);
    }
  });
  await test('flying: a coin never hangs inside a wall', () => {
    const x = sky(),
      A = x.w.join({ name: 'Anna' }),
      r = x.w.make(
        A,
        "({things:{hall:{at:[0,0],solid:true,look:[[0,0,0,20,12,20,'#888888'],[0,12,0,8,8,8,'#777777']]},pole:{count:20,look:[[0,0,0,.4,14,.4,'#555555']]}}})",
      );
    assert(!r.error, r.error);
    const [hx, hz] = x.w.home(A),
      k = (hz >> 5) * 1024 + (hx >> 5),
      g = x.fly.land(k);
    let n = 0;
    for (let s = 0; s < 8; s++)
      for (let t = 0; t < 12; t++) {
        const c = x.fly.spot(g, s, t);
        if (!c) continue;
        n++;
        assert(g.sp.dist(...c) >= 0.7, 'a coin in a wall: ' + c);
        assert(!(Math.abs(c[0] - hx) < 10 && Math.abs(c[2] - hz) < 10 && c[1] < 12), 'a coin inside the hall: ' + c);
      }
    assert(n > 40, 'hardly any coins: ' + n);
  });
  await test('flying: whoever passes a coin nearly has it, and the server never takes back what the page gave', () => {
    const page = +fs.readFileSync(path.join(CLIENT, 'coins.js'), 'utf8').match(/REACH = ([\d.]+)/)[1],
      // flies by a coin, that many metres beside it
      by = (side) => {
        const x = sky(),
          p = pilot(x, x.w.join({ name: 'Anna' })),
          k = 300 * 1024 + 300,
          [s, , ...c] = x.fly.coins(k)[0];
        p.put([c[0] + side, c[1], c[2] - 6]);
        p.to([c[0] + side, c[1], c[2] + 6]);
        return p.got.some((g) => g[0] === k && g[1] === s);
      };
    assert(page >= 2, 'the page is as narrow as before: ' + page);
    assert(by(page + 0.1), 'the page gives a coin that the server does not');
    assert(!by(page + 0.5), 'a coin comes from too far away');
  });
  await test('flying: friends find each other by the code of a link or by asking, strangers who were shut out do not', () => {
    const x = sky(),
      A = x.w.join({ name: 'Anna' }),
      B = x.w.join({ name: 'Boris' }),
      a = pilot(x, A),
      b = pilot(x, B, { g: a.g }),
      c = pilot(x, null),
      far = [9000, 5, 9000];
    a.put([112, 5, 144]);
    b.put(far);
    c.put([120, 5, 144]);
    a.say([x.c.t, 112, 5, 144]);
    const seen = (p) => p.r.o.map((e) => e[0]).sort();
    assert.equal(b.g, a.g);
    assert.deepEqual(seen(a), [b.id, c.id].sort(), 'a friend far away is not seen');
    const mate = (p, q) => p.r.o.find((e) => e[0] === q.id);
    assert.equal(mate(a, b)[15], 1, JSON.stringify(mate(a, b)));
    assert.equal(mate(a, c)[15], 0);
    a.say([x.c.t, 112, 5, 144], { ask: c.id });
    c.say([x.c.t, 120, 5, 144]);
    assert.deepEqual(c.r.ask, [[a.id, 'Anna', 0, a.g]]);
    c.say([x.c.t, 120, 5, 144], { g: a.g });
    assert(!c.r.ask);
    a.say([x.c.t, 112, 5, 144]);
    assert.equal(mate(a, c)[15], 1, 'who said yes flies in the group');
    x.w.closed = (p, q) => p === A.id && q === B.id;
    a.say([x.c.t, 112, 5, 144]);
    b.say([x.c.t, ...far]);
    assert(!mate(a, b) && !mate(b, a), 'who was shut out is met in the air');
    x.c.t += 8000;
    c.say([x.c.t, 120, 5, 144]);
    assert.equal(x.fly.tick({ k: a.k }).error === 'gone' || x.fly.pilots.size <= 2, true);
    x.fly.sweep();
    assert.deepEqual(
      [...x.fly.pilots.values()].map((p) => p.id),
      [c.id],
      'who is gone still flies',
    );
    assert.equal(x.fly.tick({ k: 'nobody' }).error, 'gone');
    for (const bad of [
      { p: 'x' },
      { p: [[1]] },
      { p: [[NaN, 1, 2, 3]] },
      { p: [[x.c.t, 1e9, -1e9, 5]] },
      { q: [1], v: 'fast', d: 'rocket', g: '../..', ask: 1.5 },
    ])
      assert(Array.isArray(x.fly.tick({ k: c.k, ...bad }).o));
  });
  await test('flying: who stands still for some seconds keeps the lap, a hole in the way of a moving drone ends it', () => {
    const x = sky(),
      A = x.w.join({ name: 'Anna' }),
      B = x.w.join({ name: 'Boris' });
    assert(!x.w.make(A, RING).error);
    const [hx, hz] = x.w.home(A),
      at = (a, z) => [hx + a, 3, hz + z],
      p = pilot(x, B);
    p.put(at(-10, 13));
    p.to(at(-10, 8), at(-10, -8));
    assert(p.r.lap, 'no lap');
    const t0 = p.r.lap[0];
    x.c.t += 3200;
    p.say([x.c.t, ...at(-10, -8)]);
    assert(p.r.lap && p.r.lap[0] === t0, 'a slow computer in a pause lost the lap: ' + JSON.stringify(p.r.lap));
    x.c.t += 3200;
    p.say([x.c.t, ...at(-10, -20)]);
    assert(!p.r.lap, 'a hole of three seconds in a flight');
  });
  await test('flying: the list before a flight says whether the friend of a link is in the air, and says nothing more when they have landed', () => {
    const x = sky(),
      a = pilot(x, null),
      b = pilot(x, null);
    a.put([112, 5, 144]);
    b.put([120, 5, 144]);
    const l = listed(x, 96, 96, null, a.g).air;
    assert.deepEqual(
      l.map((e) => [e.id, e.mate]),
      [
        [a.id, 1],
        [b.id, undefined],
      ],
      JSON.stringify(l),
    );
    x.fly.bye(a.k);
    assert(!listed(x, 96, 96, null, a.g).air.some((e) => e.mate));
    assert.equal(listed(x, 96, 96, null).air[0].mate, undefined);
  });
  await test('flying: every name that the page takes from the simulator is there, and each drone takes off and hovers', () => {
    const G = simulator();
    // whoever takes G from engine.js, and the two that are given it
    const files = fs
      .readdirSync(CLIENT)
      .filter((f) => /\.js$/.test(f))
      .map((f) => [f, fs.readFileSync(path.join(CLIENT, f), 'utf8')])
      .filter(
        ([f, s]) =>
          /^(?:pilot(?:-\w+)?|radio-dji)\.js$/.test(f) || /^import \{[^}]*\bG\b[^}]*\} from '\.\/engine/m.test(s),
      );
    assert(files.length > 7, 'the check reads nothing: ' + files.length);
    for (const [f, s] of files) {
      const miss = [...new Set([...s.matchAll(/(?<![\w.])G\.([A-Za-z_]\w*)/g)].map((m) => m[1]))].filter(
        (n) => !(n in G),
      );
      assert.deepEqual(miss, [], f + ' uses names the simulator does not have');
    }
    assert.equal(Object.keys(G.drones).length, 11);
    for (const [name, D] of Object.entries(G.drones)) hover(G, G.compileParams(D), name);
    const DR = /const DRONES = (\[[^\]]*\])/.exec(fs.readFileSync(path.join(__dirname, '..', 'fly.js'), 'utf8'))[1];
    assert.deepEqual(eval(DR).sort(), Object.keys(G.drones).sort(), 'the server knows other drones than the page');
  });
  await test('flying: whatever a pilot sets stays inside the limits of the simulator, and every edge of it still takes off and hovers with the keys', () => {
    const G = simulator(),
      P = pilotOf(G);
    P.put('physics.twr', 99);
    assert.equal(P.get('physics.twr'), P.D['physics.twr'].max);
    P.put('physics.twr', 'fast');
    P.put('physics.twr', NaN);
    assert.equal(P.get('physics.twr'), P.D['physics.twr'].max, 'a word became a number');
    assert.equal(P.put('no.such', 1), false);
    P.reset('physics.twr');
    assert.equal(P.changed('physics.twr'), false);
    assert.equal(P.own(), false);
    // every number at both ends, alone, on the drone of the first flight and on the smallest one
    let n = 0;
    for (const drone of ['five', 'whoop'])
      for (const id of Object.keys(P.D).filter((i) => /^(physics|level)\./.test(i) && P.D[i].max !== undefined))
        for (const v of [P.D[id].min, P.D[id].max]) {
          const Q = pilotOf(G, { drone });
          assert(Q.put(id, v), id);
          n++;
          const p = G.compileParams(G.drones[drone], Q.overrides());
          hover(
            G,
            p,
            `${drone} with ${id} ${v}`,
            id === 'physics.gravity' && !v ? 9 : 0.6,
          ); /* without any weight only the air stops it on its way up */
        }
    assert(n >= 40, 'only ' + n + ' edges were flown');
    // the class of a lap: what makes the drone another one counts, what only the pilot's hand is does not
    for (const [id, v, own] of [
      ['physics.twr', 9, true],
      ['physics.gravity', 1.62, true],
      ['physics.dragScale', 0.5, true],
      ['level.angleLimitDeg', 40, false],
      ['camera.fovDeg', 100, false],
      ['screen.noise', 50, false],
      ['input.deadband', 9, false],
      ['battery.drain', true, false],
    ]) {
      const Q = pilotOf(G);
      assert(Q.put(id, v), id);
      assert.equal(Q.own(), own, id);
    }
  });
  await test('flying: what the page says about heavier propellers is what the model does: the turn starts harder, throttle and roll stay', () => {
    const G = simulator(),
      sp = new M.Space();
    sp.ground = () => 0;
    const fly = (propInertia) => {
        const s = new G.Sim(G.compileParams(G.drones.five, { propInertia, wake: 0 }), sp),
          c = new Float32Array([0, 0, -1, 0, -1, -1, 0, 0]),
          go = (ms, i, v) => {
            c[i] = v;
            s.setChannels(c);
            for (let k = 0; k < ms; k++) s.step();
          };
        s.respawn(0, 300, 0, 0, { soc: 1, platform: true, keepArmed: true });
        go(50, 4, -1);
        go(50, 4, 1);
        go(800, 2, 0);
        return { s: s.s, go };
      },
      of = (heavy) => {
        const up = fly(heavy),
          roll = fly(heavy),
          yaw = fly(heavy);
        up.go(300, 2, 1);
        roll.go(20, 0, 1);
        yaw.go(4, 3, 1);
        return [up.s[4], roll.s[12], Math.abs(yaw.s[11])];
      },
      [as, much] = [of(1), of(3)];
    assert(as[0] > 5 && Math.abs(as[1]) > 1, 'it flies: ' + as);
    assert(Math.abs(as[0] - much[0]) < 0.01, 'throttle: ' + as[0] + ' ' + much[0]);
    assert(Math.abs(as[1] - much[1]) < 0.01 * Math.abs(as[1]), 'roll: ' + as[1] + ' ' + much[1]);
    assert(much[2] > 1.5 * as[2], 'turn: ' + as[2] + ' ' + much[2]);
    for (const [lang, soft] of [
      ['en', /soft/],
      ['ru', /мягче/],
    ])
      assert(
        !soft.test(JSON.parse(fs.readFileSync(path.join(CLIENT, 'lang', lang + '.json'), 'utf8')).fs_physics_propInertiaH),
        lang + ' promises something softer',
      );
  });
  await test('flying: a profile goes to a friend as one line of text, comes back the same, and is only data', () => {
    const G = simulator(),
      P = pilotOf(G);
    P.put('physics.twr', 12);
    P.put('camera.uptiltDeg', 35);
    P.put('flight.mode', 'acro');
    P.put('screen.units', 'imperial');
    P.put('input.mouseSensitivity', 2);
    P.setKey('up', 'KeyT');
    const line = P.line('Fast & low');
    assert(/^moves-pilot\/1 /.test(line) && !/\n/.test(line), line);
    assert(!/mouse|KeyT/.test(line), 'the hands of a pilot went to a friend: ' + line);
    const set = {},
      Q = pilotOf(G, set),
      o = Q.read(line);
    assert.equal(o.left, 0);
    assert.equal(o.fit, 0);
    Q.apply(o);
    assert.equal(Q.get('physics.twr'), 12);
    assert.equal(Q.get('camera.uptiltDeg'), 35);
    assert.equal(set.mode, 'acro');
    assert.equal(Q.line('Fast & low'), line);
    assert(Q.undo());
    assert.equal(Q.changed('physics.twr'), false, 'no way back from a pasted profile');
    const bad = Q.read(
      'moves-pilot/1 drone=rocket physics.twr=900 physics.gravity=<b> __proto__=1 constructor=2 screen.units=alert(1) tune.pid=1,2 evil=1 camera.fovDeg=100',
    );
    assert(bad && !bad.drone, JSON.stringify(bad));
    Q.apply(bad);
    assert.equal(Q.get('physics.twr'), Q.D['physics.twr'].max);
    assert.equal(Q.get('camera.fovDeg'), 100);
    assert.equal(Q.get('screen.units'), 'metric');
    assert.equal({}.x, undefined);
    assert(bad.left >= 5 && bad.fit >= 1, JSON.stringify(bad));
    // the sticks, the mouse and the ears of a pilot are not in a line, whoever wrote it. A name in any language comes back as it was
    const hands = Q.KEYS && Object.keys(Q.D).filter((id) => Q.HIS(id)),
      h0 = hands.map((id) => JSON.stringify(Q.get(id))),
      foreign = Q.read('moves-pilot/1 input.stickMode=3 input.mouseSensitivity=0.1 sound.volume=0');
    assert(hands.length >= 4);
    assert.equal(foreign.left, 3, JSON.stringify(foreign));
    Q.apply(foreign);
    assert.deepEqual(
      hands.map((id) => JSON.stringify(Q.get(id))),
      h0,
      'a line of a friend changed the hands or the ears of a pilot',
    );
    const named = P.line('Мой резкий 100%');
    assert(/name=Мой%20резкий/.test(named), named);
    assert.equal(Q.read(named).name, 'Мой резкий 100%');
    assert.equal(Q.read('hello'), null);
    assert.equal(Q.read(''), null);
    assert.doesNotThrow(() => Q.read('moves-pilot/1 ' + 'x=1 '.repeat(1e5)));
    // keys: a busy one changes places, and a key that belongs to the browser is refused
    assert(Q.setKey('up', 'KeyW'));
    assert.equal(Q.key('fwd'), 'Space');
    for (const k of ['ControlLeft', 'AltLeft', 'MetaLeft', 'F5', 'F1', 'Escape', 'Tab', 'KeyF', 'ArrowUp', '<b>'])
      assert.equal(Q.setKey('up', k), false, k + ' was taken');
  });
  await test('flying: a pilot of the simulator brings his settings file, and every drone of his is the one he flies there', () => {
    // the file as the simulator writes it, and what its own page builds out of it
    const { file, model } = JSON.parse(fs.readFileSync(path.join(__dirname, 'gsfpv-export.json'), 'utf8')),
      G = simulator(),
      set = { by: 'radio', profiles: { mine: { deviceKey: 'mine', axes: {} } }, keys: { up: 'KeyT' } },
      P = pilotOf(G, set),
      flat = (o) => JSON.parse(JSON.stringify(o, (k, v) => (ArrayBuffer.isView(v) ? [...v] : v))),
      // the page keeps the width of the camera beside the model, and so does the game (dress in instruments.js)
      body = (o) => ({ ...flat(o), cameraFovDeg: 0 });
    P.put('physics.twr', 6);
    P.put('screen.big', true);
    const old = JSON.parse(JSON.stringify(set)),
      r = P.bring(JSON.stringify(file));
    assert.deepEqual([r.drone, r.drones, r.bent], ['cine', 2, []], JSON.stringify(r));
    assert.equal(set.drone, 'cine', 'he flies his own drone');
    assert.deepEqual([set.mode, set.sticks, P.get('respawn.delayS'), P.get('battery.refill')], ['acro', 1, 4, 'respawn']);
    assert.deepEqual([P.get('respawn.rewindS'), P.get('crosshair.shape')], [5, 'dot'], 'what he never changed there, too');
    assert.deepEqual([P.get('camera.uptiltDeg'), P.get('camera.fovDeg')], [35, 120]);
    assert.equal(P.get('camera.levelDeg'), 35, 'one angle for every mode, as there');
    assert.equal(P.get('wind.mode'), 'off');
    assert.equal(P.get('screen.big'), true, 'what only the game has stays');
    assert.equal(set.keys.up, 'KeyT');
    let n = 0;
    for (const k of Object.keys(G.drones)) {
      const there = model[G.drones[k].id];
      if (!there) continue;
      set.drone = k;
      assert.deepEqual(body(G.compileParams(G.drones[k], P.overrides())), body(there), k);
      n++;
    }
    assert.equal(n, 3);
    set.drone = 'cine';
    // his remote needs no set-up
    assert.deepEqual(r.remotes, ['RadioMaster TX16S']);
    const tx = set.profiles['1209:4f54'],
      out = new Float32Array(8);
    G.mapFrame(tx, { t: 0, axes: Float32Array.from([1, 1, 0, 0, 0, 0, 0, 0]), buttons: 0 }, out);
    assert(out[0] > 0.98 && out[1] < -0.98, 'its sticks answer: ' + out);
    assert.equal(set.last, '1209:4f54');
    // and one press brings back what was
    assert(P.unbring());
    delete set.last;
    assert.deepEqual(JSON.parse(JSON.stringify(set)), old);
    assert.equal(P.unbring(), false);
  });
  await test('flying: a settings file from anywhere is only data: names are looked for, values are limited, nothing of it stays that is not known', () => {
    const G = simulator(),
      set = { by: 'radio' },
      P = pilotOf(G, set),
      was = JSON.stringify(set);
    for (const bad of ['', 'hello', '[]', 'null', '7', '{}', '{"format":"gsfpv-prefs"}', '{"format":"other","settings":{}}', undefined])
      assert.equal(P.bring(bad), null, String(bad));
    assert.equal(P.bring(' '.repeat(2e6) + '{}'), null);
    assert.equal(JSON.stringify(set), was, 'and nothing was changed');
    const stick = { index: 0, invert: false, center: 0, min: -1, max: 1 },
      sticks = { roll: stick, pitch: stick, throttle: stick, yaw: stick },
      tx = (o) => ({ version: 1, deviceKey: 'a', deviceName: 'A', axes: sticks, arm: { kind: 'key' }, ...o }),
      r = P.bring(`{"format":"gsfpv-prefs","version":99,"settings":{
        "global":{"drone.current":"rocket","__proto__":{"evil":1},"physics.gravity":1e9,"flight.mode":"<b>","input.stickMode":"9","constructor":1,"evil":"alert(1)","respawn.delayS":"5"},
        "drone":{"__proto__":{"evil":1},"toString":{"physics.twr":3},"pavo20pro-3s":{"physics.twr":900,"tune.rates":{"type":"ACTUAL","roll":"x"},"camera.fovDeg":null,"evil":1}}},
        "collections":{"radioProfiles":{"items":${JSON.stringify({
          a: tx({ deviceName: '<img src=x>\u202e' + 'n'.repeat(300), evil: 1, deadband: 9, switches: { v: 1, ranges: [{ fn: 'evil' }] } }),
          b: tx({ deviceKey: '__proto__' }),
          c: tx({ deviceKey: 'c', axes: { ...sticks, yaw: { ...stick, index: 1e9 } } }),
          d: tx({ deviceKey: 'd', arm: { kind: 'axis', index: 'x' } }),
        })},"last":{"key":"constructor"}}}}`);
    assert(r, 'the parts that are good are taken');
    assert.deepEqual([r.drone, set.drone], ['five', 'five'], 'a drone that nobody knows: his own stays');
    set.drone = 'cine';
    assert.equal(P.get('physics.gravity'), P.D['physics.gravity'].max);
    assert.equal(P.get('physics.twr'), P.D['physics.twr'].max);
    assert.deepEqual([set.mode, set.sticks, P.get('respawn.delayS')], ['angle', 2, 2]);
    assert(r.bent.length >= 5, r.bent.join());
    assert.deepEqual(Object.keys(set.profiles), ['a']);
    assert.deepEqual([set.profiles.a.deadband, set.profiles.a.evil, set.profiles.a.deviceName.length], [0, undefined, 40]);
    assert(!set.last, 'a remote that nobody knows');
    assert(!/evil|toString|rocket/.test(JSON.stringify(set)), JSON.stringify(set));
    assert.equal({}.evil, undefined);
    hover(G, G.compileParams(G.drones.cine, P.overrides()), 'whatever came in', 99);
  });
  await test('flying: the few wanted settings fit the way of steering, one press brings the first day back, and "as it was" still works', () => {
    const G = simulator(),
      set = { by: 'touch' },
      P = pilotOf(G, set);
    for (const by of ['touch', 'keys', 'radio']) {
      set.by = by;
      assert(P.often().length >= 4 && P.often().every((id) => P.D[id] && P.works(id)), by);
    }
    set.by = 'touch';
    assert(
      P.works('input.thumbs') &&
        P.works('crash.enabled') &&
        !P.works('tune.rates') &&
        !P.works('input.mouseSensitivity'),
    );
    assert.equal(P.count(), 0);
    P.put('camera.fovDeg', 150);
    P.put('input.thumbs', true);
    P.put('screen.units', 'imperial');
    P.setKey('home', 'KeyB');
    P.save('Mine');
    assert.equal(P.count(), 4);
    assert(!/screen.units|thumbs/.test(P.line('x')), 'the habits of a person travel with a line');
    P.fresh();
    assert.equal(P.count(), 0);
    assert.equal(set.saved.length, 1);
    assert.equal(set.drone, 'five');
    assert(P.undo());
    assert.equal(P.get('camera.fovDeg'), 150);
    const o = P.read('moves-pilot/1 drone=whoop hello=1 camera.fovDeg=900');
    assert.deepEqual([...o.odd], ['hello=1']);
    assert.deepEqual([...o.bent], ['camera.fovDeg']);
  });
  await test('flying: how many came through the button of Goggles Link is a number and nothing else, and it outlives a restart', () => {
    const kept = new Map(),
      db = {
        get: (k) => kept.get(k) || null,
        keys: () => [],
        put: (k, n, f) => kept.set(k, JSON.parse(f())),
        del: () => {},
      },
      w = new World({ now: () => 1e12 });
    const start = () => {
        const f = new Fly({ world: () => w, db, now: () => 1e12 });
        f.load();
        return f;
      },
      a = start();
    a.go(null, { from: 'goggles' });
    a.go(null, { from: 'goggles' });
    a.go(null, { from: 'somewhere' });
    a.go(null, { from: { x: 1 } });
    a.go(null, {});
    assert.deepEqual([...kept], [['w:goggles', 2]]);
    assert.equal(start().froms.goggles, 2);
  });
  await test('flying: laps of changed drones stand in a table of their own, and the table says which drone it was', () => {
    const x = sky(),
      A = x.w.join({ name: 'Anna' }),
      B = x.w.join({ name: 'Boris' });
    assert(!x.w.make(A, RING).error);
    const [hx, hz] = x.w.home(A),
      at = (a, z) => [hx + a, 3, hz + z],
      lap = [
        at(-10, 8),
        at(-10, -8),
        at(-10, -13),
        at(10, -13),
        at(10, -8),
        at(10, 8),
        at(10, 13),
        at(-10, 13),
        at(-10, 6),
      ],
      sig = [...x.w.moves.values()].find((m) => m.track).track.sig;
    const fly = (who, o, during) => {
      const p = pilot(x, who, o);
      p.put(at(-10, 13));
      p.to(...lap.slice(0, 4));
      if (during) p.say([x.c.t, ...p.at], during);
      p.to(...lap.slice(4));
      return p.done;
    };
    const a = fly(A, { d: 'race' });
    assert.equal(a[0][4], 0);
    const b = fly(B, { d: 'air65', u: 1 });
    assert.equal(b[0][4], 1);
    x.c.t += 5000;
    const t = listed(x, hx, hz, null).tracks[0];
    assert.deepEqual(
      t.best.map((e) => [e[0], e[2]]),
      [['Anna', 'race']],
    );
    assert.deepEqual(
      t.own.map((e) => [e[0], e[2]]),
      [['Boris', 'air65']],
    );
    assert.equal(b[0][3], 1, 'the first place among own builds');
    const c = fly(B, { d: 'five' }, { d: 'whoop' });
    assert.equal(c[0][4], 1, 'a drone that became another one on the way counts among the plain ones');
    assert.equal(x.fly.best(sig).length, 1);
    // tables that were saved before say no drone, and still load
    const y = sky();
    y.fly.laps.set('old', { top: [['p1', 'Olga', 9000, 1]] });
    assert.equal(y.fly.laps.get('old').top[0][4], undefined);
  });
}

async function server(test, req) {
  await test('flying over the wire: a track made by a chat is in the list, a guest flies, the page is served', async () => {
    const k = (await req('/api/world/invite', {})).j.key;
    await req(`/w/${k}/start`, '');
    const d = (await req(`/w/${k}/make`, RING)).t;
    assert(/^DONE/.test(d) && /\nTRACK: "Ring" stands, 4 gates/.test(d) && !/FITTED/.test(d), d);
    assert(/car, offroad, boat, ship, submarine; what drives or swims passes under the gates/.test(d), d);
    const to = /\/world\/\?track=(m\d+)&at=(\d+)-(\d+) /.exec(d);
    assert(to, 'the pilot gets no link to the first gate: ' + d);
    assert(/The same link with &sit=car at its end/.test(d), 'nobody hears how a car gets there: ' + d);
    assert(
      (await req(`/w/${k}/next`)).t.includes(to[0].trim()),
      'next does not offer to fly the track that was built just now',
    );
    const seen = (await req(`/w/${k}/look`)).t;
    assert(/TRACK "Ring": 4 gates, best laps: nobody has flown a whole lap yet/.test(seen), seen.slice(0, 1500));
    assert(!/force/i.test(d.split('\n')[0]), d);
    const go = (await req('/api/world/fly', { go: 1, d: 'whoop' })).j;
    assert(go.k && go.id && /^[a-z0-9]{8}$/.test(go.g), JSON.stringify(go));
    const t0 = (await req(`/api/world/fly?x=${to[2]}&z=${to[3]}`)).j.tracks[0];
    assert(t0.m === to[1] && Math.hypot(t0.x - to[2], t0.z - to[3]) < 1.5, 'the link does not lead to the track');
    const l = (await req('/api/world/fly?x=96&z=96')).j,
      t = l.tracks.find((e) => e.name === 'Ring');
    assert(t && t.gates === 4, JSON.stringify(l).slice(0, 400));
    const r = (
      await req('/api/world/fly', {
        k: go.k,
        p: [[1000, t.x, t.y, t.z + 4, 1]],
        q: [1, 0, 0, 0],
        v: [0, 0, 0],
        d: 'whoop',
        a: 1,
      })
    ).j;
    assert(Array.isArray(r.o) && Array.isArray(r.c) && r.c.length > 0, JSON.stringify(r).slice(0, 300));
    const live = (await req(`/api/world/live?x=${t.x}&z=${t.z}&r=40`)).j;
    assert(live.fly && live.fly.some((e) => e[0] === go.id), 'who looks at the world does not see the drone');
    assert.equal((await req('/api/world/fly', { k: go.k, bye: 1 })).j.ok, true);
    assert.equal((await req('/api/world/fly', { k: go.k, p: [] })).j.error, 'gone');
    assert(!JSON.stringify(l).includes(k), 'the key of a player in a list');
    for (const f of [
      'fly.js',
      'radio.js',
      'radio-dji.js',
      'sticks.js',
      'kept.js',
      'horizon.js',
      'brake.js',
      'goggles.js',
      'goggles.css',
      'sticks-menu.js',
      'pilot.js',
      'settings.js',
      'solid.js',
      'gsfpv.js',
      'fly.css',
    ])
      assert.equal((await req('/world/' + f)).s, 200, f + ' is not served');
  });
}
module.exports = { pure, server };

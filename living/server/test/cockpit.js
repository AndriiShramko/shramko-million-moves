// Checks of the cockpit (docs/cockpit.md): it knows no place and no vehicle. A place of ten lines and a sledge of ten lines, both made up here, have
// to be enough for it; the drone of the game flies in the same place by the nature of that place.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  path = require('path'),
  vm = require('vm');
const M = require('../../client/solid.js'),
  Brake = require('../../client/brake.js'),
  { MMPilot } = require('../../client/pilot.js'),
  { inside, CLIENT } = require('./module.js');

const RAD = Math.PI / 180,
  FORWARD = { forward: 1, strafe: 0, turn: 0, lift: 0 },
  UP = { forward: 0, strafe: 0, turn: 0, lift: 1 },
  REST = { forward: 0, strafe: 0, turn: 0, lift: 0 };

// a plateau forty metres up that rises to the north, with one wall and a pond in the south. Everything a place has to answer stands here
function plateau(more) {
  const solid = new M.Space(),
    said = [];
  solid.ground = (x, z) => 40 + Math.max(0, -z) * 0.2;
  solid.put('wall', [M.box(0, 55, -60, 40, 30, 1)]);
  return Object.assign(
    {
      id: 'p7',
      name: 'Plateau',
      size: { x0: -100, z0: -100, x1: 100, z1: 100, low: 0, high: 140 },
      start: () => ({ x: 0, y: 40, z: 0, turn: 0 }),
      solid,
      ground: solid.ground,
      water: (x, z) => (z > 60 ? 42 : null),
      nature: null,
      light: 'day',
      may: () => true,
      stamp: 0,
      here: false,
      ready: () => more.here !== false,
      near: (x, z, now, wait) => said.push(['near', x, z, wait]),
      play: () => ({ tracks: [], coins: () => null }),
      leave: (at) => said.push(['leave', at]),
      said,
    },
    more,
  );
}

// runs over the ground, breaks when it is told to
function sledge(place) {
  const at = { x: 0, y: 0, z: 0, q: [1, 0, 0, 0], v: [0, 0, 0], yaw: 0 },
    ride = { kind: 'ground', most: 20, at, state: 'ok', sound: 90, acts: ['bell'], look: { ride: 'sledge' } };
  ride.eye = { fov: 70, back: 5, up: 2, look: 0.5 };
  ride.put = (x, y, z, turn) => {
    ride.state = 'ok';
    return Object.assign(at, { x, y: place.ground(x, z), z, yaw: turn * RAD });
  };
  ride.step = (hands, dt) => {
    if (ride.state === 'broken') return at;
    at.x += Math.sin(at.yaw) * hands.forward * 10 * dt;
    at.z -= Math.cos(at.yaw) * hands.forward * 10 * dt;
    at.y = place.ground(at.x, at.z);
    return at;
  };
  return ride;
}

let three = null;
const node = () => ({ hidden: false, classList: { add() {}, remove() {}, toggle() {} }, scrollIntoView() {} });

// the real cockpit.js with a clock, hands and words of its own around it; vehicle(place): what one sits in
function sit(place, vehicle) {
  const box = vm.createContext({ console, URLSearchParams, navigator: {}, location: { search: '' } });
  box.window = box.self = box;
  Object.assign(box, { innerWidth: 800, innerHeight: 600, addEventListener() {}, document: { body: node() } });
  three = three || new vm.Script(fs.readFileSync(path.join(CLIENT, 'three.min.js'), 'utf8'));
  three.runInContext(box);
  const T = box.THREE,
    x = { t: 1000, wish: REST, big: [], told: [], posts: [], made: 0, toasts: [], T };
  box.performance = { now: () => x.t };
  const seat = {
      place,
      press: [0, 0],
      ride: null,
      me: null,
      group: '',
      behind: false,
      lap: null,
      sum: [0, 0, 0],
      mateLink: false,
    },
    pos = [0, 0, 0],
    nothing = () => {},
    page = { fly: node() };
  x.seat = seat;
  x.pos = pos;
  x.eye = new T.PerspectiveCamera(75, 1, 0.05, 520);
  x.cfg = { auto: true, wait: 1500, back: 2, start: false, unstuck: true, fov: 0 };
  const spot = inside('spot.js', box),
    Garage = {
      make: (p) => {
        x.made++;
        return Object.assign(vehicle(p), { mark: Garage.mark(p) });
      },
      mark: (p) => p.id + p.stamp + (seat.like ? seat.like.thing : ''),
      sit: (thing, d) => (seat.like = { ...d.ride, thing, name: d.name }),
      out: () => (seat.like = null),
      flat: () => seat.ride.kind === 'ground',
    };
  Object.assign(
    x,
    inside('cockpit.js', box, {
      net: nothing,
      pts: [],
      noCoins: nothing,
      paint: nothing,
      take1: () => x.count.coins++,
      G: {},
      P: { own: () => false },
      R: null,
      load: async () => {},
      loading: true,
      Garage,
      hands: () => x.wish,
      lock: nothing,
      unlock: nothing,
      how: nothing,
      lead: nothing,
      mateAt: null,
      open: nothing,
      status: (s) => x.told.push(s),
      MMHorizon: () => ({ step: nothing }),
      hull: () => new T.Group(),
      led: new Map(),
      spin: nothing,
      big: (s) => x.big.push(s),
      cfg: x.cfg,
      counts: nothing,
      dress: nothing,
      fit: nothing,
      hud: nothing,
      stickL: { free: nothing },
      stickR: { free: nothing },
      gates: () => x.count.gates++,
      toGate: () => x.gate,
      around: () => x.near || [],
      LOOKS: [[1, 1, 1, 100, 0.01]],
      dear: nothing,
      looks: 0,
      quality: nothing,
      quick: nothing,
      hum: nothing,
      nose: nothing,
      shown: nothing,
      post: async (where, o) => {
        x.posts.push(o);
        if (x.answer && o.go) return x.answer(o);
        return { k: 'k', g: 'group1', sum: [0, 0, 0], air: [] };
      },
      fleet: nothing,
      others: new Map(),
      gl: { getPixelRatio: () => 1 },
      scene: new T.Scene(),
      RAD,
      app: { tune: nothing, API: '' },
      clamp: (v, a, b) => Math.min(b, Math.max(a, v)),
      down: new Set(),
      eye: x.eye,
      pos,
      prev: [0, 0, 0],
      seat,
      set: { by: 'keys', drone: 'five', speed: 'normal' },
      trail: (x.trail = []),
      ui: node(),
      burst: nothing,
      ...spot,
      $: (id) => page[id] || (page[id] = node()),
      T,
      toast: (s) => x.toasts.push(s),
      S: {
        say: (k, o) => k + ' ' + o.name,
        flWait: 'wait',
        flCrash: 'crash',
        flEnd: 'end',
        flMayfriends: 'only friends',
        flMaynobody: 'nobody',
        lost: 'lost',
        flSeatTaken: 'taken',
        flSeatGone: 'gone',
      },
    }),
  );
  // live bindings of the browser: what a module changes later is read through a frame of this check
  x.count = { coins: 0, gates: 0 };
  x.run = (seconds, wish = REST) => {
    x.wish = wish;
    for (let i = 0; i < seconds * 60; i++) {
      x.t += 1000 / 60;
      x.frame(x.t, 1 / 60);
    }
  };
  return x;
}
const whole = (l) => l.every(Number.isFinite);

// the real vehicles with the real simulator. drive: some seconds with the same wish, sixty pictures a second
function garage() {
  const w = vm.createContext({ console, performance, navigator: {} });
  w.window = w.self = w;
  vm.runInContext(fs.readFileSync(path.join(CLIENT, 'gsfpv.js'), 'utf8'), w);
  const G = w.GSFPV,
    box = vm.createContext({ console }),
    set = { drone: 'five', speed: 'normal', mode: 'angle', sticks: 2, by: 'keys' },
    P = MMPilot({ G, S: { fkSpace: 'Space' }, set, keep() {} }),
    Nature = inside('nature.js', box),
    seat = { like: null },
    cfg = {
      brake: true,
      lag: { video: 0, control: 0 },
      drain: false,
      mouse: 1,
      flip: false,
      tilt: { 'camera.uptiltDeg': 30, 'camera.levelDeg': 12, 'camera.handsDeg': 0 },
    };
  let now = 5000;
  box.performance = { now: () => now };
  const Drone = inside('drone.js', box, { MMBrake: Brake, G, P, R: null, cfg, Nature, RAD, set, SOFT: 4 }),
    drive = (ride, s, wish, see) => {
      for (let i = 0; i < s * 60; i++) {
        now += 1000 / 60;
        ride.step({ ...wish }, 1 / 60, now);
        if (see) see(ride.at);
      }
    };
  return {
    seat,
    P,
    drive,
    ...inside('garage.js', box, {
      Drone,
      Roam: require('../../client/roam.js'),
      RIDES: require('../../client/rides.js').RIDES,
      seat,
      set,
    }),
  };
}

async function pure(test) {
  await test('cockpit: a thing of a player: one starts where it stands, once it is no part of the ground; who may not hears why, and sits where they sat', async () => {
    const still = new Set([7]),
      L = Object.assign(plateau({ here: true }), { ready: () => true, stands: (id) => still.has(id) }),
      x = sit(L, sledge),
      yacht = { name: 'Yacht', ride: { like: 'boat', who: 'everybody', size: [2, 3, 5] } },
      at = { x: 12, y: 0, z: -9, turn: 90 };
    x.answer = () => ({ error: 'seat', why: 'taken' });
    await x.getIn(7, yacht);
    assert(!x.seat.me && !x.seat.like, 'sits in it after a no');
    assert.deepEqual(x.toasts, ['taken']);
    x.answer = () => ({ error: 'seat', why: 'nobody has heard of this' });
    await x.getIn(7, yacht);
    assert.equal(x.toasts[1], 'gone', 'a reason without a sentence');
    x.answer = () => ({ k: 'k', g: 'g', sum: [0, 0, 0], air: [], at });
    await x.getIn(7, yacht);
    assert.equal(x.posts[x.posts.length - 1].n, 7);
    x.run(2);
    assert(!x.big.includes('Yacht'), 'starts inside a thing that still stands there as a wall');
    still.clear();
    x.run(0.2);
    assert.deepEqual(
      [x.pos[0], x.pos[2], +(x.seat.ride.at.yaw / RAD).toFixed(3)],
      [12, -9, 90],
      'exactly where it stands',
    );
    assert(x.seat.behind && x.big.includes('Yacht'));
    // one press between two words to the server is kept
    x.run(0.05, { ...REST, a: 1 });
    x.run(0.3);
    assert.deepEqual(x.seat.press, [1, 0]);
    // its owner makes it anew while one sits in it: one stays where one is, in the new one
    x.run(1, FORWARD);
    const here = [...x.pos],
      made = x.made;
    x.renewed({ n: 9, name: 'Swan', ride: yacht.ride });
    x.run(0.1);
    assert(Math.hypot(here[0] - 12, here[2] + 9) > 2, 'it has driven');
    assert.deepEqual([x.pos[0], x.pos[2]], [here[0], here[2]]);
    assert(x.made > made && x.seat.like.thing === 9 && x.seat.me);
    x.thrown('gone');
    assert(!x.seat.me && !x.seat.like);
    // left far from its place it says that it waits, and why he is out is said last
    assert.deepEqual(x.toasts.slice(2), ['flLeft Swan', 'gone']);
    // at the rim of the place too: a drone starts four metres inside, a thing is where it is
    x.answer = () => ({ k: 'k', g: 'g', sum: [0, 0, 0], air: [], at: { ...at, x: 98.5 } });
    await x.getIn(7, yacht);
    x.run(1);
    assert.equal(x.pos[0], 98.5, 'a thing at the rim starts beside its place');
  });
  await test('cockpit: a thing of a player drives with the numbers of its kind, keeps its own picture, pays nothing, and gives back what one sat in before', () => {
    const { MAKERS, choose, sit: into, out, make, seat, mark } = garage(),
      L = plateau({}),
      d = (ride) => ({ name: 'It', ride: { who: 'everybody', size: [2, 3, 6], ...ride } });
    for (const like of Object.keys(MAKERS)) {
      choose('car');
      into(9, d({ like, acts: ['bell'] }));
      const X = make(L);
      assert(X && X.pays === false && X.look.thing === 9 && X.look.size[2] === 6, like);
      assert.equal(X.look.ride, like);
      assert.deepEqual([...X.acts], ['bell']);
      X.put(0, 41, 0, 0);
      const e = X.eye;
      assert(e.back > 9 && e.up > 3 && Number.isFinite(e.fov), `${like} is seen from inside itself: ${e.back}`);
      into(10, d({ like: 'boat' }));
      out();
      assert.equal(seat.like.like, 'car', 'from one thing into the next and out: what was chosen before both');
    }
    choose('drone');
    into(9, d({ like: 'boat', top: 1.4 }));
    const fast = make(L).V.top,
      m = mark(L);
    into(9, d({ like: 'boat' }));
    assert(fast > make(L).V.top * 1.3 && mark(L) !== m, 'its own numbers hold');
    out();
    assert.equal(seat.like, null);
  });
  await test('cockpit: the thing beside one: only what drives, only what one may, the nearest side of it, on the same level', () => {
    const A = new Map(),
      here = { ST: [], me: { id: 'p1' } },
      seat = { like: null, ride: { at: { v: [0, 0, 0] } } },
      pos = [0, 0, 0],
      B = inside('boarding.js', { Math }, { getIn: () => {}, pos, seat, A, here }),
      add = (id, x, o, ride) => {
        const a = {
          id,
          x,
          z: 0,
          ly: 0,
          st: 0,
          p: 'p2',
          d: { ride: { who: 'everybody', size: [2, 2, 2], ...ride } },
          ...o,
        };
        A.set(id, a);
        return a;
      };
    A.set(1, { id: 1, x: 0.5, z: 0, ly: 0, p: 'p1', d: {} });
    assert.equal(B.beside(), null, 'a bench');
    add(2, 4, {});
    assert.equal(B.beside().id, 2);
    here.ST.push(add(3, 9, {}, { size: [2, 2, 14] }));
    A.delete(3);
    assert.equal(B.beside().id, 3, 'the side of a long ship is nearer, and what stands still counts');
    here.ST.length = 0;
    add(4, 1, {}, { who: 'nobody' });
    assert.equal(B.beside().id, 2, 'who may not');
    A.get(4).p = 'p1';
    assert.equal(B.beside().id, 4, 'the owner may');
    seat.like = { thing: 4 };
    assert.equal(B.beside().id, 2, 'the one that one sits in');
    A.get(2).ly = 12;
    assert.equal(B.beside(), null, 'one level higher');
    A.get(2).ly = 0;
    seat.ride.at.v = [9, 0, 0];
    assert.equal(B.beside(), null, 'in full speed');
  });

  await test('cockpit: a place of ten lines and a sledge of ten lines are enough: one gets in, drives, breaks, comes back and gets out', async () => {
    const L = plateau({ here: false }),
      x = sit(L, sledge);
    await x.take();
    assert.equal(x.posts[0].w, 'p7', 'the server hears in which place one is');
    x.run(2);
    assert.equal(x.trail.length, 0, 'nobody starts before the walls around have come');
    L.here = true;
    L.ready = () => true;
    x.run(0.5);
    assert(x.trail.length, 'one starts');
    assert(x.big.includes('Plateau'), 'the name of the place is said at the start');
    assert.deepEqual([x.pos[0], x.pos[1], x.pos[2]], [0, 40, 0]);
    x.seat.ride.at.yaw = 0;
    x.run(3, FORWARD);
    assert(Math.abs(x.pos[2] + 30) < 0.2 && Math.abs(x.pos[1] - 46) < 0.1, 'it runs up the slope: ' + x.pos);
    assert(
      L.said.some((e) => e[0] === 'near' && Math.abs(e[2] + 29) < 1),
      'the place hears where one is',
    );
    // from behind, above the ground, nearer when a wall is in the way
    const e = x.eye.position;
    assert(whole(e.toArray()) && e.y > L.ground(e.x, e.z) + 0.3, 'the eye is over the ground');
    assert(Math.abs(Math.hypot(e.x - x.pos[0], e.z - x.pos[2]) - 5) < 0.3, 'as far behind as the sledge says');
    // broken: it lies there, then stands some seconds back on its way, not at the start
    x.seat.ride.state = 'broken';
    x.run(1);
    assert(x.big.includes('crash') && Math.abs(x.pos[2] + 30) < 0.2);
    x.run(1);
    assert.equal(x.seat.ride.state, 'ok');
    assert(x.pos[2] > -29 && x.pos[2] < -5, 'some seconds back: ' + x.pos);
    // the owner changes something: it holds from the next start on, with a vehicle made anew
    assert.equal(x.made, 1);
    L.stamp = 1;
    x.run(0.2);
    assert.equal(x.made, 1);
    x.back();
    assert.equal(x.made, 2);
    // the owner lets only friends drive now
    L.may = () => 'friends';
    x.run(0.1);
    assert.deepEqual(x.toasts, ['only friends']);
    const out = L.said.filter((s) => s[0] === 'leave');
    assert.equal(out.length, 1);
    assert(Math.abs(out[0][1].z - x.pos[2]) < 0.01, 'on foot where one stood');
    assert(
      x.posts.some((p) => p.bye),
      'the server hears it',
    );
    await x.take();
    assert.equal(x.told.pop(), 'only friends');
    // another place: whoever drives gets out of the first one first
    L.may = () => true;
    await x.take();
    x.run(0.5);
    const other = plateau({ id: 'p8', name: '' });
    x.enter(other);
    assert.equal(L.said.filter((s) => s[0] === 'leave').length, 2);
    await x.take({ x: 5000, z: -5000 });
    x.run(0.5);
    assert(x.pos[0] <= 100 && x.pos[2] >= -100, 'a link never leads out of a place: ' + x.pos);
  });
  await test('cockpit: what needs a way over the ground starts where there is one, a stone in the grass counts too', () => {
    const { free } = inside('spot.js', { Math }),
      R = require('../../client/roam.js'),
      go = (body, more = {}) => {
        const solid = new M.Space(),
          // a ring of stones, higher than a step and lower than the eye of a drone, with one gap in the south-east
          ring = [];
        for (let a = 0; a < 360; a += 15)
          if (a !== 135) ring.push(M.box(Math.sin(a * RAD) * 5, 0.4, -Math.cos(a * RAD) * 5, 1.4, 0.8, 1.4));
        solid.put('stones', ring);
        return free({ solid, water: () => null, ...more }, 0, 0, 0, body);
      };
    const air = go();
    assert.deepEqual([air.x, air.z, air.turn], [0, 0, 0], 'a drone looks over them');
    for (const like of ['car', 'offroad', 'boat', 'submarine']) {
      const B = R.make(like, { solid: new M.Space() }).body,
        p = go(B),
        V = R.make(like, { solid: new M.Space() });
      const out = Math.hypot(p.x, p.z);
      assert(out > 5.5, `${like} starts between the stones: ${JSON.stringify(p)}`);
      assert(V.body.r === B.r);
    }
    // the ground breaks off after four metres everywhere: then the best there is
    const mesa = go({ r: 0.75, step: 0.5 }, { ground: (x, z) => (Math.hypot(x, z) < 4 ? 0 : -9) });
    assert(Math.hypot(mesa.x, mesa.z) < 19 && Number.isFinite(mesa.turn));
  });
  await test('cockpit: the nose of the first flight goes to the nearest gate that begins a track, unless the way there is shut', async () => {
    let sits = 'drone',
      t = 1000;
    const box = vm.createContext({ console, performance: { now: () => t } }),
      gate = (x, z) => ({ m: x, sig: 'a', also: x ? ['car'] : ['ship'], gates: [{ x, y: 3, z, turn: 0, size: 3 }] }),
      seat = { ride: {}, place: { play: () => ({ tracks: [gate(60, 0), gate(0, 30), gate(-40, 0)] }) } },
      given = Object.fromEntries('st list big app eye pos time M S flat who'.split(' ').map((k) => [k, null])),
      { toGate } = inside('laps.js', box, { ...given, seat, kind: () => sits });
    assert.deepEqual([toGate(0, 0), toGate(30, 0), toGate(0, 200)], [180, 90, undefined]);
    sits = 'car';
    t += 1000;
    assert.equal(toGate(0, 0), -90, 'a car looks to a track on which it may drive');
    // the wall of the plateau stands sixty metres to the north of its middle
    const x = sit(plateau({ start: () => ({ x: 0, z: -30 }) }), (p) => Object.assign(sledge(p), { kind: 'air' }));
    x.gate = -95;
    await x.take();
    x.run(1);
    assert.equal(x.trail[0].turn, 270, 'to the gate');
    x.land();
    x.gate = 5;
    await x.take();
    x.run(1);
    assert.notEqual(x.trail[0].turn, 0, 'not into the wall before it');
  });
  await test('cockpit: free driving wins no coins, its gates count all the same, and a car next to somebody in the air starts on the ground', async () => {
    const L = plateau({}),
      x = sit(L, sledge);
    await x.take();
    x.run(2, FORWARD);
    assert(x.count.coins > 20 && x.count.gates > 20, 'what does not say it, wins');
    const y = sit(L, (p) => Object.assign(sledge(p), { pays: false }));
    y.seat.lap = { t: { gates: [] } };
    await y.take({ x: 10, y: 90, z: 10 });
    y.run(2, FORWARD);
    assert.equal(y.count.coins, 0);
    assert(y.count.gates > 20, 'each kind has a table of its own on a track of gates');
    assert.equal(y.seat.lap, null, 'a lap of a drone ends when one gets into a car');
    assert(y.trail[0].y < 42, 'it stands on the ground: ' + y.trail[0].y);
  });
  await test('cockpit: up and down a hill one sees the vehicle from behind, never from inside', async () => {
    const R = require('../../client/roam.js');
    // a racing car with two driven wheels does not climb what one with four does
    for (const [like, l] of [
      ['car', [0.2, 0.4]],
      ['offroad', [0.2, 0.5]],
    ])
      for (const steep of l) {
        const L = plateau({ ground: (x, z) => 40 + Math.max(0, -z) * steep });
        L.solid = new M.Space();
        L.solid.ground = L.ground;
        for (const [name, z, yaw] of [
          ['up', 0, 0],
          ['down', -70, 180],
        ]) {
          const x = sit(L, (p) => R.make(like, p));
          await x.take({ x: 0, y: L.ground(0, z), z });
          x.run(1);
          x.seat.ride.put(0, L.ground(0, z), z, yaw);
          let least = 99,
            under = 0;
          for (let i = 0; i < 25; i++) {
            x.run(0.1, FORWARD);
            const [X, Y, Z] = x.pos,
              e = x.eye.position;
            least = Math.min(least, Math.hypot(e.x - X, e.y - Y, e.z - Z));
            under = Math.max(under, L.ground(X, Z) - Y);
          }
          const what = `${like} ${name} a slope of ${steep}`;
          assert(Math.abs(x.pos[2] - z) > 5, what + ' drives: ' + x.pos);
          assert(least > x.seat.ride.eye.back * 0.8, `${what}: the eye comes as near as ${least.toFixed(2)} m`);
          assert(under < 0.03, `${what}: it is drawn ${under.toFixed(2)} m under the ground`);
        }
      }
  });
  await test('cockpit: every vehicle of the garage has a picture of its own, which moves without a word from outside', () => {
    const { MAKERS, choose, kind, way, make, seat } = garage(),
      box = vm.createContext({ console, performance: { now: () => 0 } }),
      Craft = [];
    box.window = box.self = box;
    three = three || new vm.Script(fs.readFileSync(path.join(CLIENT, 'three.min.js'), 'utf8'));
    three.runInContext(box);
    box.document = {
      createElement: () => ({
        getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
      }),
    };
    const T = box.THREE,
      Hulls = inside('hulls.js', box, {
        craft: (d, color) => {
          const g = new T.Group();
          g.userData.ride = d.ride;
          Craft.push([d.ride, color]);
          return g;
        },
        stir: (g, ...a) => Craft.push(a),
        seat: { place: { water: (x) => (x > 50 ? 3 : null) } },
        body: () => new T.Mesh(),
        T,
      });
    for (const like of Object.keys(MAKERS)) {
      choose(like);
      assert.equal(kind(), like);
      const X = make(plateau({}));
      assert.equal(way(), X.kind, 'the window knows before it is made how ' + like + ' moves');
      assert.equal(Hulls.kind(like), like, 'no picture of ' + like);
      Craft.length = 0;
      const g = Hulls.hull(X.look);
      if (like === 'drone') continue;
      assert.equal(Craft[0][0], like);
      // north, then turned to the east within a tenth of a second: it steers to the right and rolls on
      Hulls.spin(g, true, [0, 0, -8], 0.1);
      assert(Math.abs(Craft[1][0] - 8) < 1e-9 && Craft[1][1] === 0);
      g.quaternion.setFromAxisAngle(new T.Vector3(0, 1, 0), -0.4);
      Hulls.spin(g, true, [8, 0, 0], 0.1);
      assert(Craft[2][1] > 0.3 && Craft[2][1] <= 1, 'to the right: ' + Craft[2][1]);
      Hulls.spin(g, true, [8, 0, 0], 0);
      assert.equal(Craft.length, 3, 'in a pause everything stands still');
      const { w } = g.userData;
      assert.equal(!!w, like === 'boat' || like === 'submarine', like);
      if (!w) continue;
      assert(w.visible, 'it brings its water along');
      g.position.set(60, 3, 0);
      Hulls.spin(g, true, [0, 0, 0], 0.1);
      assert(!w.visible, 'in water nobody needs it');
    }
    assert.equal(Hulls.kind('five'), 'drone');
    choose('drone');
    assert.equal(seat.like, null, 'a drone is always the one of the settings');
    choose('rocket');
    assert.equal(kind(), 'drone', 'what nobody can make is a drone');
  });
  await test('cockpit: what one sits in keeps every promise of docs/cockpit.md, and the drone flies by the nature of the place', () => {
    const { seat, P, make, mark, MAKERS, drive } = garage();
    for (const like of Object.keys(MAKERS)) {
      const L = plateau({}),
        o = like === 'drone' ? null : { like };
      seat.like = o;
      const X = make(L),
        was = JSON.stringify(P.overrides());
      assert(['air', 'ground', 'water', 'space'].includes(X.kind), like);
      assert(X.most > 0 && X.most <= 75 && X.sound > 0 && X.look.ride && X.acts.length <= 2, like);
      assert(X.eye.back > 0 && X.eye.up > 0 && X.eye.fov > 30, like);
      const a = X.put(0, 41.3, 0, 90);
      assert(a === X.at && whole([a.x, a.y, a.z, a.yaw, ...a.q, ...a.v]) && Math.abs(a.x) + Math.abs(a.z) < 3, like);
      let top = 0;
      drive(X, 1, X.kind === 'air' ? UP : REST);
      drive(X, 6, FORWARD, (p) => (top = Math.max(top, Math.hypot(...p.v))));
      assert(['ok', 'off', 'stuck', 'broken'].includes(X.state) && whole([a.x, a.y, a.z, ...a.q, ...a.v]), like);
      assert(a.x > 5 && Math.abs(a.z) < a.x, `${like}: forward is where it was turned to: ${a.x} ${a.z}`);
      assert(top <= X.most + 1 && a.y > L.ground(a.x, a.z) - 0.5, like);
      const m = mark(L);
      assert.equal(m, mark(L));
      L.stamp = 'other';
      assert.notEqual(m, mark(L), 'a changed place makes it anew');
      assert.equal(was, JSON.stringify(P.overrides()), 'nothing is ever written into the settings of the pilot');
    }
    seat.like = null;
    // like on the Moon: it takes off, hangs there, and the settings of the pilot stay his own
    const moon = plateau({ nature: { gravity: 1.62, air: 0 } }),
      home = make(plateau({})),
      X = make(moon);
    assert.equal(home.par.gravity, 9.81);
    assert.equal(X.par.gravity, 1.62);
    assert(X.par.rho < 0.01 && home.par.rho > 1.2);
    // a radio: put into the air it waits there with its motors on, until the throttle lifts it
    const sticks = (t) => ({ raw: [0, 0, t, 0, 1, 0, 0, 0] });
    X.put(0, 48, 0, 0);
    drive(X, 0.5, sticks(-1));
    X.put(0, 48, 0, 0);
    drive(X, 2, sticks(-1));
    assert(X.waits && X.on && Math.abs(X.at.y - 48) < 0.1, 'it waits: ' + X.at.y);
    drive(X, 1, sticks(0));
    assert(!X.waits && X.at.y > 48.2, 'and rises: ' + X.at.y);
    assert.notEqual(mark(moon), mark(plateau({})));
    X.put(0, 41.3, 0, 0);
    drive(X, 3, UP);
    const up = X.at.y;
    assert(up > 43 && X.state === 'ok', 'it climbs: ' + up);
    // motors only push up: with so little weight a drone rises on for a while and swings back before it hangs still
    drive(X, 16, REST);
    assert(Math.abs(X.at.v[1]) < 0.1 && X.on && X.at.y > 43, 'it hangs there');
    // numbers that nobody would believe never reach the model
    const mad = make(plateau({ nature: { gravity: 1e9, air: -5, wind: NaN } }));
    assert(mad.par.gravity === 25 && mad.par.rho > 0);
    // the lid and the edge of the place lead back, the pond breaks it
    X.put(0, 138, 0, 0);
    drive(X, 8, UP);
    assert(X.at.y < 150, 'the lid is soft and holds: ' + X.at.y);
    X.put(90, 60, 0, 90);
    drive(X, 10, FORWARD);
    assert(X.at.x < 105, 'the edge leads back: ' + X.at.x);
    X.put(0, 43, 70, 180);
    X.sim.s[1] = 41;
    drive(X, 0.1, REST);
    assert.equal(X.state, 'broken', 'who falls into water is broken');
  });
  await test('cockpit: whoever stands before a wall reads at once how one gets over it, also when the key is up again', () => {
    const { make, drive } = garage(),
      X = make(plateau({}));
    // from here the wall is some fourteen metres away
    const start = () => {
      X.put(0, 58, -45, 0);
      drive(X, 1, REST);
    };
    let first = 0;
    start();
    for (let i = 0; i < 360 && !X.wallAt; i++) {
      drive(X, 1 / 60, FORWARD);
      if (X.wallAt) first = X.at.z;
    }
    assert(first < -57 && first > -60, 'the words come right before the wall and not at the take-off: ' + first);
    let told = 0;
    for (const s of [1.6, 1.9, 2.2, 2.6, 3]) {
      start();
      let words = false;
      drive(X, s, FORWARD, () => (words = words || !!X.wallAt));
      drive(X, 3, REST, () => (words = words || !!X.wallAt));
      const far = X.at.z + 60;
      if (words) told++;
      if (far < 2) assert(words, `it stands ${far.toFixed(1)} m before the wall and nobody says why`);
      if (far > 4) assert(!words, `the wall is ${far.toFixed(1)} m away`);
    }
    assert(told >= 2);
    // no wall, no words: a stop in the open, and a flight up along the wall
    X.put(0, 43, 40, 180);
    drive(X, 1.5, { ...FORWARD, forward: 0.4 }, () => assert(!X.wallAt));
    drive(X, 3, REST, () => assert(!X.wallAt));
    // and whoever flies away from the wall reads nothing more about it
    start();
    drive(X, 6, FORWARD);
    assert(X.wallAt);
    drive(X, 0.2, { ...REST, forward: -1 });
    assert(!X.wallAt, 'it goes back and still reads that something is in the way');
    // a wall is no hill, and a hill is no wall: the picture shows no wall there
    start();
    drive(X, 6, FORWARD);
    assert(X.wallAt && !X.hill);
    const steep = plateau({});
    steep.solid = new M.Space();
    steep.solid.ground = steep.ground = (x, z) => 40 + Math.max(0, -z) * 0.7;
    const Y = make(steep);
    Y.put(0, 42, 20, 0);
    let slope = false;
    drive(Y, 8, FORWARD, () => (slope = slope || (!!Y.wallAt && Y.hill)));
    assert(slope && Y.state === 'ok', 'it stops before a steep hill and says that it is one');
  });
  await test('cockpit: the pilot hears that it gets dark, how much lower a coin hangs, and where the next track is', async () => {
    const box = vm.createContext({ console, performance: { now: () => 0 } }),
      nothing = () => {},
      S = { say: (k) => k, flKeysHelp: '', flEvening: 'evening', flMorning: 'morning' },
      place = { id: '', light: 'day' },
      seat = { place, ride: { kind: 'ground', eye: {} }, saidAt: -1e9, risen: 1, sum: [0, 0, 0] },
      pos = [0, 0, 0],
      set = { by: 'keys' };
    let high = 1,
      wheelless = false,
      radio = '';
    const { tip } = inside('tips.js', box, {
      G: null,
      MMBrake: Brake,
      crashAt: 0,
      hitAt: -1e9,
      paused: false,
      st: 'fly',
      startAt: 0,
      height: () => high,
      P: { keyName: (k) => k, key: (k) => k },
      R: { dev: {}, fits: (way) => way !== 'ground' || !wheelless, profile: nothing },
      locked: true,
      refused: false,
      missed: () => '',
      offered: () => radio,
      cfg: { tips: true },
      fresh: nothing,
      hinted: new Map(),
      nearest: () => null,
      pos,
      seat,
      set,
      S,
    });
    assert.equal(tip(20000), '');
    seat.ride = { kind: 'air', eye: {}, sim: {}, wallAt: 0, at: { v: [0, 0, 0] } };
    seat.risen = 0;
    assert.equal(tip(21000), 'flRise', 'a drone on the ground has to go up first');
    high = 5;
    assert.equal(tip(21100), '', 'who is up there already does not read it any more');
    high = 1;
    // with a radio it stands in the air after a start and after a crash until the throttle lifts it
    set.by = 'radio';
    Object.assign(S, { flWaits: 'waits', flWaitsWeak: 'weak', flWaitsStrong: 'strong' });
    Object.assign(seat.ride, { waits: true, par: { gravity: 9.81 } });
    assert.equal(tip(21200), '');
    assert.equal(tip(22000), 'waits');
    seat.ride.par.gravity = 1.62;
    assert.equal(tip(22100), 'weak');
    seat.ride.par.gravity = 20;
    assert.equal(tip(22200), 'strong');
    seat.ride.waits = false;
    assert.equal(tip(22300), '', 'and as soon as it moves it is said no more');
    set.by = 'keys';
    place.light = 'night';
    assert.equal(tip(22400), 'evening', 'but what happens now is said now');
    place.light = 'day';
    assert.equal(tip(23000), 'morning');
    seat.ride = { kind: 'ground', eye: {} };
    seat.risen = 1;
    assert.equal(tip(32000), '');
    place.light = 'night';
    assert.equal(tip(40000), 'evening');
    assert.equal(tip(47000), 'evening');
    assert.equal(tip(49000), '', 'said once');
    place.light = 'day';
    assert.equal(tip(90000), 'morning');
    place.light = 'night';
    place.id = 'p7';
    assert.equal(tip(120000), '', 'another place has a light of its own');
    // a radio on the cable of somebody who steers with keys, and an anchor against which he gives gas
    radio = 'Radio';
    assert.equal(tip(121000), 'flPadHere');
    radio = '';
    Object.assign(S, { flHold: 'anchor' });
    seat.hold = true;
    seat.hand = { forward: 0 };
    assert.equal(tip(122000), '', 'who wants nothing hears nothing');
    seat.hand = { forward: -1 };
    assert.equal(tip(122100), 'anchor');
    seat.hold = false;
    assert.equal(tip(122200), '');
    Object.assign(S, { whNoFit: 'whNoFit' });
    set.by = 'radio';
    wheelless = true;
    assert.equal(tip(122300), 'whNoFit', 'a remote that can not do this says so');
    set.by = 'keys';

    const list = {
        tracks: [
          { name: 'far', x: 500, y: 2, z: 0 },
          { name: 'near', x: 0, y: 2, z: -120 },
        ],
      },
      { away } = inside('laps.js', box, {
        st: 'fly',
        list,
        big: nothing,
        app: {},
        eye: {},
        pos,
        seat,
        time: nothing,
        M,
        S,
        flat: () => level,
        kind: () => (level ? 'car' : 'drone'),
        who: () => 'x',
      });
    let level = false;
    assert.equal(away().name, 'near');
    seat.risen = 0;
    assert.equal(away(), null, 'a drone on the ground does not need it');
    level = true;
    assert.equal(away().name, 'near', 'a car never rises, and hears it');
    list.tracks[1].also = [];
    assert.equal(away().name, 'far', 'not to one that its maker keeps for drones');
    list.tracks[0].race = 'car';
    assert.equal(away(), null, 'nor to a road, one drives there in the race');

    three = three || new vm.Script(fs.readFileSync(path.join(CLIENT, 'three.min.js'), 'utf8'));
    box.window = box.self = box;
    three.runInContext(box);
    const T = box.THREE,
      made = [],
      el = (tag, cls, text) => {
        const e = { cls, text, kids: [], gone: false, style: {} };
        Object.defineProperty(e, 'firstChild', { get: () => e.kids[0] });
        return Object.assign(e, { append: (k) => e.kids.push(k), remove: () => (e.gone = true) }, made.push(e) && {});
      },
      eye = { position: { x: 0, y: 5.5, z: 6 } },
      C = inside('coins.js', box, {
        Q1: new T.Quaternion(),
        counts: nothing,
        next: () => null,
        scene: new T.Scene(),
        dist: (m) => m.toFixed(0) + ' m',
        mark: nothing,
        wrong: () => false,
        S: { say: (k, o) => k + ' ' + o.d },
        RAD,
        VALUE: [1, 3, 10],
        app: { tune: nothing },
        el,
        eye,
        pos,
        prev: [0, 0, 0],
        seat: Object.assign(seat, { place: { play: () => ({ coins: null }) } }),
        txt: (e, s) => (e.text = s),
        ui: { append: nothing },
        burst: nothing,
        M,
        T,
      }),
      over = made.find((e) => !e.cls && e.kids.length),
      coin = { x: 0, y: 5, z: -2, kind: 2, off: 0 };
    C.coins.set(1, [{ ...coin, y: 25 }, coin]);
    pos[1] = 9;
    C.paint(1000);
    assert(!over.hidden && over.firstChild.text === 'flCoinDown 4 m', 'one flies over it: ' + over.firstChild.text);
    pos[1] = 5.5;
    C.paint(1100);
    assert(over.hidden, 'nothing is said about a coin at the height of the drone');
    pos[2] = -2;
    C.take1(1200);
    const plus = made.find((e) => e.cls === 'fl-plus k2');
    assert.equal(plus.kids[0].text, '+10');
    C.paint(1300);
    assert(!plus.gone);
    C.paint(2600);
    assert(plus.gone);
    // whoever sits in the drone has the coin behind him a moment later
    C.coins.set(1, [{ ...coin, off: 0 }]);
    eye.position.z = -2;
    C.take1(3000);
    C.paint(3300);
    const mine = made.filter((e) => e.cls === 'fl-plus k2')[1];
    assert.match(mine.style.transform, /^translate\(50vw, 3\d/, 'what one got stands before the eyes');
    // two metres beside the way are near enough, two and a half are not
    const plenty = () => made.filter((e) => e.cls === 'fl-plus k2').length,
      had = plenty();
    C.coins.set(1, [{ ...coin, x: 2.5, off: 0 }]);
    C.take1(7000);
    assert.equal(plenty(), had, 'a coin from too far away');
    C.coins.set(1, [{ ...coin, x: 2, off: 0 }]);
    C.take1(7100);
    assert.equal(plenty(), had + 1, 'a coin that one nearly touches');
    // the server reaches a little further, so it may be the first: then it says how much too, once, although that coin is no more in its new list
    seat.me = { k: 'k' };
    seat.ride = { at: { q: [1, 0, 0, 0], v: [0, 0, 0] } };
    const answers = [
        { c: [[1, []]], got: [[1, 5]], sum: [0, 0, 1] },
        { c: [[1, [[6, 2, 0, 5, -2]]]], got: [[1, 6]], sum: [0, 0, 2] },
        { c: [], sum: [0, 0, 2], anew: { n: 9 }, hold: 1 },
        { c: [], sum: [0, 0, 2] },
      ],
      anew = [],
      { net } = inside('air.js', Object.assign(box, { performance: { now: () => 8000 } }), {
        on: true,
        paused: false,
        st: 'fly',
        thrown: nothing,
        eye: null,
        T: { Vector3: Object },
        renewed: (d) => anew.push(d.n),
        coins: C.coins,
        pick: C.pick,
        lead: nothing,
        big: nothing,
        cfg: {},
        counts: nothing,
        post: async () => answers.shift(),
        crowd: nothing,
        app: {},
        nameOf: nothing,
        pos,
        seat,
        time: nothing,
        toast: nothing,
        LAPS: { paint: nothing, hear: nothing },
        S,
      }),
      said = async (now) => {
        net(now);
        await new Promise(setImmediate);
      };
    C.coins.set(1, [{ ...coin, s: 5, x: 2.3, off: 0 }]);
    await said(8000);
    assert.equal(plenty(), had + 2, 'the server gave a coin and nobody says how much');
    C.coins.set(1, [{ ...coin, s: 6, off: 0 }]);
    C.take1(8100);
    await said(8200);
    assert.equal(plenty(), had + 3, 'said twice');
    await said(8400);
    assert.deepEqual([anew, seat.hold], [[9], true], 'the thing one sits in was made anew, and it lies at its anchor');
    await said(8600);
    assert.deepEqual([anew, seat.hold], [[9], false]);
    C.clear();
    assert.equal(C.coins.size, 0);
  });
  await test('cockpit: who drives a thing from behind aims from the thing, not from the eye over it, and its program hears the same', async () => {
    const nothing = () => {},
      box = vm.createContext({ console, performance: { now: () => 8000 } }),
      // flat ground, and a wall right across 30 metres ahead
      ray = (x, y, z, vx, vy, vz, r, far) =>
        Math.min(far, vy < 0 ? -y / vy : Infinity, vz < 0 ? (z + 30) / -vz : Infinity),
      place = { solid: { ray } },
      pos = [0, 0, 0],
      dir = [0, -0.16, -Math.sqrt(1 - 0.16 ** 2)],
      eye = { position: { x: 0, y: 5, z: 11 }, getWorldDirection: () => ({ x: dir[0], y: dir[1], z: dir[2] }) },
      seat = {
        me: { k: 'k' },
        place,
        press: [0, 0],
        like: { thing: 7 },
        behind: false,
        ride: { at: { q: [1, 0, 0, 0], v: [0, 0, 0] }, eye: { back: 11, up: 5, look: 2 } },
      },
      heard = [],
      { net } = inside('air.js', box, {
        ...{ on: true, paused: false, st: 'fly', thrown: nothing, renewed: nothing, coins: new Map(), pick: nothing },
        ...{ lead: nothing, big: nothing, cfg: {}, counts: nothing, crowd: nothing, app: {}, nameOf: nothing },
        ...{ eye, pos, seat, time: nothing, toast: nothing, S: {}, T: { Vector3: Object } },
        LAPS: { paint: nothing, hear: nothing },
        post: async (_, b) => {
          heard.push(JSON.parse(JSON.stringify(b)));
          return { c: [], sum: [0, 0, 0] };
        },
      }),
      aim = async (now) => {
        net(now);
        await new Promise(setImmediate);
        return heard.pop().e;
      };
    // the cross lies on the road 20 metres ahead: from the thing that is far less steep than from the eye
    const [x, y, z, far] = await aim(8000),
      road = (5 / 0.16) * -dir[2] - 11;
    assert(Math.abs(y / z - 2 / road) < 0.002 && x === 0, [x, y, z] + '');
    assert(Math.abs(far - Math.hypot(road, 2)) < 0.05, 'as far as the road: ' + far);
    // level ahead: up to the wall, reckoned from the thing
    dir.splice(0, 3, 0, 0, -1);
    assert(Math.abs((await aim(9000))[3] - Math.hypot(30, 3)) < 0.05);
    // who looks out of it is where it is
    seat.ride.eye = { turn: [0, 0, 0], high: 0.05 };
    assert.deepEqual(await aim(10000), [0, 0, -1, 41]);
  });
  await test('cockpit: whoever flies past a gate hears where it was, and that it counts only from one side', () => {
    const box = vm.createContext({ console, performance: { now: () => clock } }),
      nothing = () => {},
      S = new Proxy({ say: (k) => k }, { get: (o, k) => o[k] || k }),
      gate = { x: 0, y: 3, z: 0, turn: 0, size: 2 }, // one flies through it to the north; it hangs, so the way under it does not count
      place = { play: () => ({ tracks: [{ m: 1, sig: 'a', gates: [gate, { ...gate, z: -20 }] }] }) },
      pos = [0, 3, 5],
      north = { x: 0, y: 0, z: 0, w: 1 },
      south = { x: 0, y: 1, z: 0, w: 0 },
      eye = { quaternion: south },
      seat = { place, chosen: 1, lap: null, ride: {} };
    let clock = 1000,
      level = false;
    const { gates, missed, wrong } = inside('laps.js', box, {
        st: 'fly',
        list: null,
        big: nothing,
        app: { tune: nothing },
        eye,
        pos,
        seat,
        time: nothing,
        M,
        S,
        flat: () => level,
        kind: () => (level ? 'boat' : 'drone'),
        who: () => (level ? 'boat' : 'drone'),
      }),
      fly = (a, b) => {
        clock += 5000;
        gates(a, b, clock, 16);
        return missed(clock + 100);
      };
    assert.equal(fly([0, 3, 9], [0, 3, 8]), '', 'on the way to it');
    assert.equal(fly([-3, 3, 1], [-3, 3, -1]), 'flMissRight');
    assert.equal(fly([3, 3, 1], [3, 3, -1]), 'flMissLeft');
    assert.equal(fly([0, 6, 1], [0, 6, -1]), 'flMissDown');
    assert.equal(fly([0, 1, 1], [0, 1, -1]), 'flMissUp');
    assert.equal(fly([0, 3, -1], [0, 3, 1]), 'flMissBack');
    eye.quaternion = north;
    assert.equal(fly([0, 3, -1], [0, 3, 1]), '', 'he backs away for another try and does it right');
    assert.equal(fly([30, 3, 1], [30, 3, -1]), '', 'far away nobody tried it');
    assert(!seat.lap);
    assert(!wrong(gate));
    pos[2] = -5;
    assert(wrong(gate));
    assert.equal(fly([0, 3, 1], [0, 3, -1]), '', 'through it');
    assert.equal(seat.lap.i, 1, 'and the lap begins');
    assert.equal(missed(clock + 9000), '');
    // a boat in the lap of a drone: the lap is over. It passes under a gate that hangs high, and nobody tells it to rise
    level = true;
    seat.lap = null;
    gate.y = 12;
    assert.equal(fly([-3, 0, 1], [-3, 0, -1]), 'flMissRight');
    assert(!seat.lap);
    assert.equal(fly([0, 0, 1], [0, 0, -1]), '', 'under it');
    assert.equal(seat.lap && seat.lap.i, 1, 'the lap of the boat begins');
    level = false;
    fly([0, 3, -10], [0, 3, -11]);
    assert.equal(seat.lap, null, 'whoever changes the vehicle begins anew');
  });
  await test('cockpit: hands are the same numbers from keys and from a radio, and only a drone gets the raw channels', () => {
    const set = { by: 'keys' },
      seat = {},
      down = new Set(),
      sticks = { live: true, centred: false, roll: 0, pitch: 0, yaw: 0, throttle: -1 },
      raw = [1, 2, 3],
      box = vm.createContext({ console, addEventListener() {}, document: { addEventListener() {} } }),
      nothing = () => {};
    const lever = {};
    const { hands, acts, taps } = inside('hands.js', box, {
      back: nothing,
      on: true,
      pause: nothing,
      paused: false,
      restart: nothing,
      resume: nothing,
      st: 'fly',
      P: { key: (a) => ({ fwd: 'KeyW', up: 'Space', down: 'ShiftLeft' })[a] || a },
      R: { step: nothing, sticks: () => sticks, forDrone: () => raw, held: (name) => lever[name] },
      nod: nothing,
      turn: nothing,
      offered: nothing,
      steer: nothing,
      keep: nothing,
      cfg: {},
      dress: nothing,
      drive: nothing,
      stickL: {},
      stickR: {},
      wheel: require('../../client/ribbon.js').sticks,
      accept: nothing,
      callNear: nothing,
      down,
      el: nothing,
      seat,
      set,
      ui: { addEventListener() {} },
      $: nothing,
      big: nothing,
      S: {},
    });
    const car = { kind: 'ground' },
      ship = { kind: 'space' },
      drone = { kind: 'air', sim: {} };
    down.add('KeyW').add('Space').add('Digit1');
    assert.deepEqual(
      { ...hands(0, car) },
      {
        forward: 1,
        strafe: 0,
        turn: 0,
        lift: 1,
        hold: 0,
        slide: 1,
        a: 1,
        b: 0,
      },
    );
    assert.equal(hands(0, ship).slide, 0, 'up is up for a ship');
    acts.add(1);
    assert.equal(hands(0, car).b, 1);
    acts.clear();
    assert.equal(hands(0, car).b, 0);
    // a click that was over before the next picture is a press all the same, and one press only
    taps.add(1);
    assert.deepEqual([hands(0, car).b, hands(0, car).b], [1, 0]);
    lever['act.b'] = true;
    assert.equal(hands(0, car).b, 0, 'the radio lies on the table');
    seat.hold = true;
    assert.equal(hands(0, car).hold, 1, 'the anchor of the thing');
    seat.hold = false;
    set.by = 'radio';
    assert.deepEqual([hands(0, car).b, hands(0, car).a], [1, 1], 'a switch of the radio, and a key beside it');
    assert.equal(hands(0, drone).raw, raw);
    assert(!('raw' in hands(0, car)));
    assert.equal(hands(0, car).forward, 0, 'a throttle at the bottom gives no gas');
    sticks.throttle = 1;
    assert.equal(hands(0, car).forward, 1);
    sticks.pitch = -1;
    assert.equal(hands(0, car).forward, -1, 'the brake is stronger than the gas');
    // a car answers in the open as on the race track: all sticks, all places of them
    const { sticks: wheel } = require('../../client/ribbon.js');
    for (const centred of [false, true])
      for (let i = 0; i < 625; i++) {
        const at = (n) => (Math.floor(i / 5 ** n) % 5) / 2 - 1;
        Object.assign(sticks, { centred, roll: at(0), pitch: at(1), yaw: at(2), throttle: at(3) });
        const h = hands(0, car),
          w = wheel(sticks);
        assert.deepEqual([h.forward, h.turn, h.slide], [w.gas - w.brake, w.steer, w.slide], JSON.stringify(sticks));
      }
    Object.assign(sticks, { centred: false, roll: 0, yaw: 0 });
    sticks.pitch = 0;
    sticks.throttle = 0.1;
    assert.equal(hands(0, ship).lift, 0, 'around the middle a ship holds its height');
    sticks.live = false;
    sticks.throttle = 1;
    assert.equal(hands(0, ship).lift, 0, 'a radio that is gone wants nothing');
  });
  await test('cockpit: a switch of the radio presses a button of a thing, and one that is on when one gets in waits until it was off', () => {
    const nothing = () => {},
      w = vm.createContext({ console, performance, navigator: {} });
    w.window = w.self = w;
    vm.runInContext(fs.readFileSync(path.join(CLIENT, 'gsfpv.js'), 'utf8'), w);
    const G = w.GSFPV,
      box = vm.createContext({ console, setInterval: nothing, clearInterval: nothing, addEventListener: nothing }),
      set = { drone: 'five', speed: 'normal', mode: 'angle', sticks: 2, by: 'radio' };
    Object.assign(box, { performance: { now: () => 5000 }, document: { visibilityState: 'visible' } });
    const Sticks = inside('sticks.js', box, {
        switches: (p) => p.switches,
        flying: true,
        paused: false,
        st: 'fly',
        G,
        P: MMPilot({ G, S: { fkSpace: 'Space' }, set, keep() {} }),
        keep: nothing,
        X: null,
        how: nothing,
        big: nothing,
        mode: () => 'angle',
        switched: nothing,
        cfg: { lag: { video: 0, control: 0 } },
        seat: { ride: null },
        set,
        $: () => ({ hidden: true }),
        S: {},
        ...inside('radio-wheel.js', box, { el: nothing, S: {} }),
      }),
      frame = (v) => ({ t: 5000, axes: [0, 0, 0, 0, v, 0, 0, 0], buttons: 0 }),
      own = G.assignRange({ v: 1, ranges: [] }, 'act.a', { kind: 'axis', index: 4 }, 1700, 2100),
      hear = (v) => {
        Sticks.heard(frame(v));
        return [Sticks.pressed('act.a'), Sticks.pressed('act.b')];
      };
    const stick = (index) => ({ index, center: 0, min: -1, max: 1, invert: false });
    Sticks.rc.dev = {
      kind: 'gamepad',
      key: 'k',
      prof: {
        deviceKey: 'k',
        mode: 2,
        deadband: 0,
        axes: { roll: stick(0), pitch: stick(1), throttle: stick(2), yaw: stick(3) },
        arm: { kind: 'key' },
        switches: own,
      },
    };
    Sticks.reset();
    assert.deepEqual(hear(1), [false, false], 'it was on already');
    assert.deepEqual(hear(-1), [false, false]);
    assert.deepEqual(hear(1), [true, false]);
    assert.deepEqual(hear(1), [true, false], 'held as long as it is on');
    assert.deepEqual(hear(-1), [false, false]);
  });
  await test('cockpit: who comes back after a crash has the battery that is left, at the start it is full, unless the pilot wants it another way', async () => {
    const L = plateau({ here: true }),
      got = [];
    let charge = 1;
    const x = sit(Object.assign(L, { ready: () => true }), (place) => {
      const ride = sledge(place),
        put = ride.put;
      Object.defineProperty(ride, 'charge', { get: () => charge });
      ride.put = (px, y, z, turn, left) => {
        got.push(left);
        return put(px, y, z, turn);
      };
      return ride;
    });
    x.cfg.refill = 'start';
    await x.take({ x: 0, z: 0 });
    x.run(1);
    assert.deepEqual(got.splice(0), [1], 'a flight begins with a full one');
    charge = 0.4;
    x.back();
    assert.deepEqual(got.splice(0), [0.4], 'the way back is no charger');
    x.restart();
    assert.deepEqual(got.splice(0), [1], 'the start is');
    x.cfg.refill = 'never';
    x.restart();
    assert.deepEqual(got.splice(0), [0.4]);
    x.cfg.refill = 'respawn';
    x.back();
    assert.deepEqual(got.splice(0), [1]);
  });
  await test('cockpit: no word about the common land, the race track or one vehicle stands in it', () => {
    const land = /\b(EDGE|KART|CH|LAND|landOf|target|app\.(hold|near|settled))\b|'\.\/(place|karting|drone)\.js'/,
      bad = [];
    for (const f of 'cockpit spot hulls motor nature tips instruments hands hangar laps coins pilots air seat horizon looks sticks'.split(
      ' ',
    ))
      fs.readFileSync(path.join(CLIENT, f + '.js'), 'utf8')
        .split('\n')
        .forEach((l, i) => {
          if (land.test(l) && !/target\.(closest|tagName)|respawn\.target/.test(l))
            bad.push(`${f}.js:${i + 1} ${l.trim()}`);
        });
    assert.deepEqual(bad, []);
  });
  await require('./land-end.js').pure(test, { plateau, sledge, sit });
  await require('./first-flight.js').pure(test, { plateau, sledge, sit });
}
module.exports = { pure };

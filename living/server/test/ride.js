// Checks of the things of players that somebody drives: what `ride` may say, who may sit down, that driving is no weapon, and that everything is back in its place
'use strict';
const assert = require('assert'),
  { World } = require('../world.js'),
  { ci } = require('../cells.js'),
  Rides = require('../../client/rides.js'),
  Roam = require('../../client/roam.js'),
  M = require('../../client/solid.js'),
  { read, most, body } = require('../vehicle.js'),
  { Ride, turned, HOME, TURN, LOST } = require('../ride.js'),
  { Library } = require('../library.js'),
  { Fly } = require('../fly.js');
const code = (o) => '(' + JSON.stringify(o) + ')',
  hull = [
    [0, 0.2, 0, 1.4, 0.8, 3.2, '#c0392b'],
    [0, 1, -0.6, 1, 0.9, 1.2, '#ffffff'],
  ];
// a world with a seat for whoever drives, and a player with one thing. more: what the thing says besides, ride: its word for driving
function place(limit) {
  const c = { t: 1.8e12 },
    w = new World({ now: () => c.t }),
    r = new Ride({ world: () => w, limit });
  const add = (name, ride, more = {}) => {
    const p = w.join({ name }),
      m = w.make(p, code({ name: 'Harbour', things: { yacht: { look: hull, at: [5, 5], ...more } } }));
    assert(!m.error, m.error);
    const u = [...m.move.us][0];
    u.T.ride = read(ride, u.T).ride;
    return { p, u, m: m.move, P: { id: 1000 + w.players.size, pid: p.id, name } };
  };
  const pass = (sec) => {
    for (let i = 0; i < sec / 0.2; i++) {
      w.step();
      if (i % 5 === 0) r.step();
    }
  };
  return { c, w, r, add, pass, guest: (id) => ({ id, pid: '', name: '' }) };
}

exports.pure = async (test) => {
  await test('ride: one word makes a thing drive, what is too much is brought to the limit and said, nothing is refused', () => {
    const t = { name: 'Yacht', look: hull };
    assert.deepStrictEqual(read('boat', t), {
      ride: { like: 'boat', who: 'everybody', size: [1.4, 1.9, 3.2] },
      notes: [],
    });
    assert.equal(read('yacht', t).ride.like, 'boat', 'people have other words for the same');
    const a = read({ like: 'boat', top: 1.4, grip: 0.6, who: 'friends', acts: ['anchor', 'horn'] }, t);
    assert.deepStrictEqual(a.notes, []);
    assert.deepStrictEqual(a.ride, {
      like: 'boat',
      top: 1.4,
      grip: 0.6,
      who: 'friends',
      acts: ['anchor', 'horn'],
      size: [1.4, 1.9, 3.2],
    });
    // the page drives with the same numbers that the server has read
    const V = Roam.make(a.ride).V,
      U = Roam.make('boat').V;
    assert(Math.abs(V.top / U.top - 1.4) < 0.01 && Math.abs(V.keel / U.keel - 0.6) < 0.01, 'the shares');
    // what the wheels of a car can have, a hull has not: said, and nothing of it is kept
    const W = read({ like: 'car', mass: 2, power: 1.5, springs: 0.8, height: 1.4, drive: 'front', help: false }, t);
    assert.deepStrictEqual(W.notes, []);
    assert(W.ride.mass === 2 && W.ride.drive === 'front' && W.ride.help === false, JSON.stringify(W.ride));
    assert(Roam.make(W.ride).V.drive === 1 && Roam.make(W.ride).V.help === false, 'the page has the same ones');
    const H = read({ like: 'boat', springs: 0.7, drive: 'front', hull: 1.5 }, t);
    assert(H.ride.hull === 1.5 && !('springs' in H.ride) && /"springs"/.test(H.notes[0]), H.notes[0]);
    assert.deepStrictEqual(Roam.make(a.ride).acts, ['anchor', 'horn']);
    assert.equal(Roam.make(a.ride).body.h, Roam.make({ like: 'boat', size: [1.4, 1.9, 3.2] }).body.h);
    const b = read({ like: 'boat', top: 90, wings: 4, who: 'cats', acts: ['a', 'b', 'c'] }, t);
    assert.equal(b.ride.top, 1.5);
    assert.equal(b.ride.who, 'everybody');
    assert.equal(b.ride.acts.length, 2);
    const s = b.notes.join('\n');
    assert(/"Yacht".*top \(0\.5 to 1\.5\)/.test(s) && /"wings"/.test(s) && /everybody, friends or nobody/.test(s), s);
    assert(/two buttons, "c"/.test(s), s);
    const d = read({ like: 'dragon' }, { ...t, flies: true });
    assert(d.ride.like === 'ship' && /does not know "dragon"/.test(d.notes[0]), d.notes[0]);
    assert.equal(read({ like: 'dragon' }, t).ride.like, 'car', 'what does not fly rolls');
    const f = read({ like: 'drone', top: 3 }, t);
    assert(f.ride.like === 'drone' && !f.ride.top && /settings of its pilot/.test(f.notes[0]));
    for (const o of [undefined, null, 0, 7, [], '', false]) assert.equal(read(o, t), null, 'no ride: ' + o);
    for (const o of [true, {}, { like: {} }, { like: 'boat', top: 'much' }, { like: 'boat', acts: 5 }, { who: [] }])
      assert(read(o, t).ride.like, 'something always drives: ' + JSON.stringify(o));
    // letters that could break a page do not come through
    assert(!/[<>]/.test(JSON.stringify(read({ like: '<b>', acts: ['<img>'], '<i>': 1 }, t))));
    assert.deepStrictEqual(body([[0, 0, 0, 26, 30, 26, '#fff']]), [4, 5, 8], 'a castle goes through a street');
    assert(
      body([]).every((n) => n > 0),
      'a thing without boxes has a body too',
    );
  });

  await test('ride: the rules say the least and the most of every number, as they really are', () => {
    const line = require('fs')
      .readFileSync(require('path').join(__dirname, '../rules.md'), 'utf8')
      .split('\n')
      .find((l) => l.startsWith('In `ride`, all of it may be left out'));
    const part = {
      wheels: line.slice(line.indexOf('with wheels'), line.indexOf('; a boat mass')),
      hull: line.slice(line.indexOf('; a boat mass'), line.indexOf('; what flies')),
      glide: line.slice(line.indexOf('; what flies'), line.indexOf('; a drone none')),
    };
    for (const [law, dials] of Object.entries(Rides.DIALS))
      for (const [n, [, lo, hi]] of Object.entries(dials))
        if (n !== 'speed')
          assert(
            part[law].includes(`${n} ${lo} to ${hi}`),
            `${law}: ${n} goes from ${lo} to ${hi}, and the rules say something else`,
          );
  });
  await test('ride: the server believes as much speed as a thing can really have, and no more than it should', () => {
    const solid = new M.Space();
    for (const like of Object.keys(Rides.RIDES))
      for (const top of [0.5, 1, 1.5]) {
        const ride = read({ like, top, acc: 1.8 }, { look: hull }).ride,
          V = Roam.make(ride, { solid });
        V.put(0, 0, 0, 40);
        let v = 0;
        for (let i = 0; i < 1500; i++) {
          V.step({ forward: 1 }, 1 / 60);
          v = Math.max(v, Math.hypot(...V.at.v));
        }
        assert(v <= most(ride) && v > Roam.make(like).V.top * top * 0.7, `${like} ${top}: ${v} of ${most(ride)}`);
        assert(most(ride) < 75, 'faster than any drone');
      }
    assert.equal(most({ like: 'drone' }), null);
  });

  await test('ride: the owner says who may drive, everybody has one vehicle, and nobody sits down on somebody', () => {
    const x = place(),
      a = x.add('Ola', 'boat'),
      b = x.add('Bo', 'car'),
      c = x.add('Cy', { like: 'boat', who: 'friends' }),
      d = x.add('Di', { like: 'boat', who: 'nobody' });
    assert.equal(x.r.seat(x.guest(1), a.u.id).ok, true, 'a guest without an account');
    assert.equal(x.r.seat(b.P, a.u.id).why, 'taken');
    assert.equal(x.r.seat(a.P, a.u.id).why, 'turn', 'the owner throws nobody out of the seat who has just sat down');
    assert.equal(x.r.seat(x.guest(1), a.u.id).ok, true, 'whoever sits there may ask again');
    // one person, one vehicle: getting into the next one is getting out of the first
    assert.equal(x.r.seat(x.guest(1), b.u.id).ok, true);
    assert.equal(x.r.seat(b.P, a.u.id).ok, true, 'the first one is free again');
    assert.equal([...x.r.seats.values()].filter((S) => S.by === 1).length, 1);
    assert.equal(x.r.seat(x.guest(2), c.u.id).why, 'friends');
    assert.equal(x.r.seat(a.P, c.u.id).why, 'friends');
    c.p.friends.push(a.p.id);
    assert.equal(x.r.seat(a.P, c.u.id).ok, true);
    assert.equal(x.r.seat(a.P, d.u.id).why, 'nobody');
    assert.equal(x.r.seat(d.P, d.u.id).ok, true, 'one own things one always may');
    assert.equal(x.r.seat(x.guest(3), 999999).why, 'gone');
    const plain = x.w.make(a.p, code({ name: 'Bench', things: { bench: { look: hull, at: [-5, -5] } } })).move;
    assert.equal(
      x.r.seat(a.P, [...plain.us][0].id).why,
      'gone',
      'a thing that says nothing about driving stands still',
    );
  });

  await test('ride: who was shut out does not drive there, what works or is broken stays, and seats are not a drum', () => {
    let n = 0;
    const x = place((what, who, most) => what !== 'seat' || ++n <= most),
      a = x.add('Ola', 'boat'),
      b = x.add('Bo', 'car');
    x.w.closed = (host, pid) => host === a.p.id && pid === b.p.id;
    assert.equal(x.r.seat(b.P, a.u.id).why, 'shut');
    delete x.w.closed;
    a.u.hides = new Set([a.p.id]);
    assert.equal(x.r.seat(b.P, a.u.id).why, 'busy', 'nobody drives away with a treasure');
    a.u.hides = null;
    a.u.carry = -1;
    assert.equal(x.r.seat(b.P, a.u.id).why, 'busy');
    a.u.carry = 0;
    a.u.out = 5;
    assert.equal(x.r.seat(b.P, a.u.id).why, 'broken');
    a.u.out = 0;
    n = 0;
    let why = '';
    for (let i = 0; i < 40 && !why; i++) {
      why = x.r.seat(b.P, a.u.id).why || '';
      x.r.left(a.u.id);
    }
    assert.equal(why, 'often');
  });

  await test('ride: the thing is where its driver is, on every level, and looks where he looks', () => {
    const x = place(),
      a = x.add('Ola', 'boat', { up: 0.5 }),
      g = x.guest(1);
    x.r.seat(g, a.u.id);
    const at = { x: a.u.x + 70, y: 26.5, z: a.u.z - 3, q: [1, 0, 0, 0] };
    assert.equal(x.r.moved(a.u.id, at), true);
    assert(a.u.x === at.x && a.u.z === at.z && a.u.lv === 2, 'two floors up');
    assert(Math.abs(a.u.lv * 12 + 0.5 + a.u.hi - 26.5) < 0.06, 'as high as the page says');
    assert(
      x.w.near(at.x + 3, at.z, 6, 2).includes(a.u) || [...x.w.near(at.x + 3, at.z, 6, 2)].includes(a.u),
      'others meet it there',
    );
    // the front of a thing looks to the south at 0, the page counts from the north
    for (const yaw of [0, 0.4, 1.6, 3, -2.2]) {
      const V = Roam.make('ship', { solid: new M.Space() });
      V.put(0, 5, 0, (yaw * 180) / Math.PI);
      const t = turned(V.at.q);
      assert(Math.abs(Math.sin(t.a) - Math.sin(yaw)) < 1e-6 && Math.abs(Math.cos(t.a) + Math.cos(yaw)) < 1e-6, yaw);
      assert(t.lean === 0 && t.roll === 0);
    }
    for (const bad of [{}, { x: NaN, y: 0, z: 0 }, { x: 'a', y: 0, z: 0 }, { ...at, x: Infinity }, { ...at, q: [1] }]) {
      x.r.moved(a.u.id, bad);
      assert(a.u.x === at.x && a.u.z === at.z && [a.u.a, a.u.hi].every(Number.isFinite), JSON.stringify(bad));
    }
    x.r.left(a.u.id);
    assert.equal(x.r.moved(a.u.id, { ...at, x: 30 }), false, 'whoever got out moves nothing');
    assert.equal(a.u.x, at.x, 'it stays where one got out');
  });

  await test('ride: driving is no weapon, a tower with a gun, a wall of thorns and a digger rest until they are home', () => {
    const x = place(),
      a = x.add(
        'Ola',
        { like: 'offroad' },
        {
          shot: { power: 20, range: 20 },
          field: { hurt: 5, r: 6 },
          hit: { power: 20 },
          digs: true,
          carries: true,
          blocks: true,
        },
      ),
      T = a.u.T,
      cell = ci(Math.floor(a.u.x), Math.floor(a.u.z), 0),
      reg = a.u.reg;
    assert(T.shot && T.field && T.solid && reg.src.has(a.u) && x.w.solidAt(cell) === a.u.id, 'it has all that at home');
    x.r.seat(x.guest(1), a.u.id);
    for (const k of [
      'shot',
      'field',
      'hit',
      'digs',
      'carries',
      'keeps',
      'blocks',
      'solid',
      'makes',
      'nose',
      'work',
      'gate',
    ])
      assert(!a.u.T[k], k + ' rests');
    assert.equal(x.w.solidAt(cell), 0, 'its place is free while it is away');
    for (let i = 0; i < 40; i++) {
      x.r.moved(a.u.id, { x: a.u.x + 1, y: 0, z: a.u.z, q: [1, 0, 0, 0] });
      x.pass(0.2);
    }
    x.r.left(a.u.id);
    x.pass(10);
    const far = ci(Math.floor(a.u.x), Math.floor(a.u.z), 0);
    assert(!a.u.T.shot && !a.u.T.field, 'parked in front of somebody it is no weapon either');
    assert(!x.w.solidAt(far), 'and shuts nobody in');
    x.pass(HOME + 2);
    assert.equal(a.u.T, T, 'at home it is what it was');
    assert(a.u.reg === reg && reg.src.has(a.u) && x.w.solidAt(cell) === a.u.id && a.u.fieldy);
    x.pass(3);
  });

  await test('ride: nobody can take a thing away, it goes home by itself and is again as it was', () => {
    const x = place(),
      a = x.add('Ola', 'boat', { solid: false }),
      row = JSON.stringify(x.w.row(a.u)),
      alive = x.w.book(a.p.id).alive,
      g = x.guest(1);
    for (let i = 0; i < 6; i++) {
      assert.equal(x.r.seat(g, a.u.id).ok, true);
      assert.equal(x.w.book(a.p.id).alive, alive + 1, 'a page sees it move');
      x.r.moved(a.u.id, { x: a.u.x + 40, y: 3, z: a.u.z + 9, q: [0.8, 0.1, 0.59, 0] });
      x.r.left(a.u.id);
      assert(a.u.roll === 0 && a.u.lean === 0, 'it stands level');
      const q = a.u.x;
      x.pass(HOME - 5);
      assert.equal(a.u.x, q, 'it waits a while where one got out');
      x.pass(8);
      assert.equal(JSON.stringify(x.w.row(a.u)), row);
      assert.equal(x.w.book(a.p.id).alive, alive, 'round ' + i);
      assert(!x.r.seats.size && !a.u.drv && !a.u.live);
    }
    // whoever gets out at the place where it stood has nothing to wait for
    x.r.seat(g, a.u.id);
    x.r.left(a.u.id);
    assert(!x.r.seats.size && !a.u.live);
  });

  await test('ride: what somebody drives keeps its size over the world of somebody else up to eight steps, and a castle does not cover it', () => {
    const x = place(),
      b = x.add('Bo', 'car');
    for (const [n, fit] of [
      [7.5, 0],
      [16, 0.5],
    ]) {
      const a = x.add('Ola', 'boat', { look: [[0, 0, 0, 2, 1, n, '#ffffff']] });
      assert(!a.u.fit, 'at home it is as big as it likes');
      assert.equal(x.r.seat(x.guest(7), a.u.id).ok, true);
      x.r.moved(a.u.id, { x: b.u.x, y: 0, z: b.u.z });
      x.w.fits([a.u]);
      assert.equal(a.u.fit || 0, fit, n + ' steps');
      x.r.left(a.u.id);
    }
  });
  await test('ride: with somebody who shut out the driver or the owner of the thing it is not left standing', () => {
    const x = place(),
      a = x.add('Ola', 'boat'),
      b = x.add('Bo', 'car'),
      c = x.add('Cy', 'car'),
      home = a.u.x,
      leaveAt = (P, u) => {
        assert.equal(x.r.seat(P, a.u.id).ok, true);
        x.r.moved(a.u.id, { x: u.x + 3, y: 0, z: u.z, q: [1, 0, 0, 0] });
        x.r.left(a.u.id);
        return a.u.x === home;
      },
      out = (host, who) => (x.w.closed = (h, pid) => h === host.p.id && pid === who.p.id);
    assert.equal(leaveAt(b.P, c.u), false, 'it stands with whoever says nothing');
    out(c, b);
    assert.equal(leaveAt(b.P, c.u), true, 'the driver is shut out');
    assert.equal(leaveAt(x.guest(1), c.u), false, 'a guest is not');
    out(c, a);
    assert.equal(leaveAt(x.guest(1), c.u), true, 'the owner of the thing is shut out');
    assert(!x.r.seats.size);
  });

  await test('ride: the person of the owner may come along, and gets off at any time', () => {
    const x = place(),
      a = x.add('Ola', 'ship', { up: 0 }),
      h = x.w.body(a.p);
    h.queue.push({ k: 'ride', at: null, id: a.u.id });
    x.pass(12);
    assert.equal(h.ride, a.u.id, 'sits on it: ' + h.last);
    x.r.seat(x.guest(1), a.u.id);
    for (let i = 0; i < 20; i++) {
      x.r.moved(a.u.id, { x: a.u.x + 2, y: 30, z: a.u.z, q: [1, 0, 0, 0] });
      x.pass(0.2);
    }
    assert(h.ride === a.u.id && h.x === a.u.x && h.lv === a.u.lv, 'comes along');
    x.w.alight(h);
    assert(Number.isFinite(h.x + h.z + h.lv) && !h.out, 'and is well');
    x.pass(30);
    assert(!h.out && x.w.realAt(ci(Math.floor(h.x), Math.floor(h.z), h.lv)), 'stands on a floor');
  });

  await test('ride: a page that is closed or silent sits there no more, and a thing that is taken away or made anew leaves nothing behind', () => {
    const x = place(),
      a = x.add('Ola', 'boat'),
      b = x.add('Bo', 'car');
    x.r.seat(x.guest(1), a.u.id);
    x.pass(LOST - 2);
    assert.equal(x.r.seat(b.P, a.u.id).why, 'taken');
    x.r.moved(a.u.id, { x: a.u.x + 9, y: 0, z: a.u.z, q: [1, 0, 0, 0] });
    x.pass(LOST - 2);
    assert.equal(x.r.seat(b.P, a.u.id).why, 'taken', 'whoever still drives stays');
    x.pass(5);
    assert.equal(x.r.seat(b.P, a.u.id).ok, true, 'free again');
    x.w.remove(a.m.id);
    assert.equal(x.r.moved(a.u.id, { x: 5, y: 0, z: 5, q: [1, 0, 0, 0] }), false);
    x.r.left(a.u.id);
    x.pass(2);
    assert.equal(x.r.seats.size, 0);
    // broken while somebody drives: he gets out
    x.r.seat(x.guest(1), b.u.id);
    b.u.out = 1e9;
    assert.equal(x.r.moved(b.u.id, { x: 5, y: 0, z: 5, q: [1, 0, 0, 0] }), false);
    x.pass(1);
    assert(![...x.r.seats.values()].some((S) => S.by));
  });

  await test('ride: the program of a thing hears the hands of its driver, and no press of a button is lost', () => {
    const x = place(),
      a = x.add('Ola', { like: 'boat', acts: ['anchor', 'horn'] });
    assert.equal(x.r.news(a.u), undefined, 'nobody sits in it');
    x.r.seat({ id: 7, pid: '', name: 'Kim' }, a.u.id);
    x.r.hands(a.u.id, { forward: 0.333333, turn: -7, lift: NaN, slide: 'x', a: 1, evil: 'rm', b: 0 });
    x.r.hands(a.u.id, { forward: 1, a: 0 });
    x.r.hands(a.u.id, { forward: 1, a: 1 });
    x.r.hands(a.u.id, { forward: 1, a: 0 });
    assert.deepStrictEqual(x.r.news(a.u), {
      by: 'Kim',
      forward: 1,
      strafe: 0,
      turn: 0,
      lift: 0,
      slide: 0,
      a: 2,
      b: 0,
      acts: ['anchor'],
      held: [0, 0],
      y: 0,
      eye: undefined,
      clear: 0,
    });
    assert.equal(x.r.news(a.u).a, 0, 'each press is heard once');
    x.r.hands(a.u.id, { turn: -7, lift: NaN, slide: 'x', forward: Infinity });
    const n = x.r.news(a.u);
    assert(n.turn === -1 && n.lift === 0 && n.slide === 0 && n.forward === 0, JSON.stringify(n));
    // held down is one press
    for (let i = 0; i < 9; i++) x.r.hands(a.u.id, { b: 1 });
    assert.equal(x.r.news(a.u).b, 1);
    for (const o of [null, 5, 'a', []]) x.r.hands(a.u.id, o);
    x.r.left(a.u.id);
    x.r.hands(a.u.id, { a: 1 });
    assert.equal(x.r.news(a.u), undefined, 'the hands of whoever got out are not heard');
  });

  // ---------- from the page of the driver to the thing ----------
  const sky = () => {
    const x = place(),
      fly = new Fly({ world: () => x.w, now: () => x.c.t, rides: x.r });
    // a page that says ten times a second where it is. from: the start, to: where it wants to be; n: how many words
    x.fly = fly;
    x.sit = (me, id, more) => {
      const g = fly.go(me, { d: 'boat', n: id, ...more });
      const p = { ...g, id, at: g.at && [g.at.x, g.at.y, g.at.z] };
      p.say = (l, o) => {
        x.c.t += 100;
        p.r = fly.tick({ k: g.k, d: 'boat', n: id, p: l, q: [1, 0, 0, 0], v: [0, 0, 0], a: 1, ...o });
        return p.r;
      };
      p.to = (q, speed) => {
        const a = p.at,
          n = Math.ceil(Math.hypot(...q.map((v, i) => v - a[i])) / (speed / 10));
        for (let i = 1; i <= n; i++) p.say([[x.c.t, ...a.map((v, j) => v + ((q[j] - v) * i) / n)]]);
        p.at = q;
      };
      return p;
    };
    return x;
  };

  await test('ride: a thing of a player drives laps too, in the table of builds of its kind, and says no place where it is not', () => {
    const x = sky(),
      a = x.add('Ola', { like: 'boat', who: 'everybody' }),
      T = x.w.join({ name: 'Tom' }),
      made = x.w.make(T, "({track:{name:'Pond',gates:[[-10,3,8,0],[-10,3,-8,0],[10,3,-8,180],[10,3,8,180]]}})"),
      [hx, hz] = x.w.home(T),
      sig = made.move.track.sig,
      p = x.sit(a.p, a.u.id),
      y = p.at[1],
      at = (dx, dz) => [hx + dx, y, hz + dz],
      round = [at(-10, -13), at(10, -13), at(10, 13), at(-10, 13), at(-10, 6)],
      done = [],
      say = p.say,
      go = p.to;
    p.say = (...l) => {
      const r = say(...l);
      if (r.done) done.push(r.done);
      return r;
    };
    go(at(-10, 13), 15);
    for (let i = 0; i < 40; i++) p.say([[x.c.t, ...p.at]]);
    // said faster than it is, the thing lags behind and cuts through no gate
    for (const q of round) go(q, 400);
    assert.equal(done.length, 0, 'a lap in a second');
    go(at(-10, 13), 15);
    for (let i = 0; i < 100; i++) p.say([[x.c.t, ...p.at]]);
    for (const q of round) go(q, 15);
    assert.equal(done.length, 1);
    assert.deepEqual([done[0][3], done[0][4]], [1, 1]);
    assert.deepEqual(
      x.fly.best(sig, 'own boat').map((e) => [e[1], e[4]]),
      [['Ola', 'boat']],
    );
    assert.deepEqual(
      [x.fly.best(sig).length, x.fly.best(sig, 'own').length, x.fly.best(sig, 'boat').length],
      [0, 0, 0],
    );
    // whoever gets out on the way has no lap
    go(at(-10, -13), 15);
    assert(p.r.lap);
    p.say([], { n: 0, d: 'five' });
    assert.equal(p.r.lap, undefined);
  });
  await test('ride: whom the owner of the thing shuts out on the way gets out, hears why, and the thing is home', () => {
    const x = sky(),
      a = x.add('Ola', { like: 'boat', who: 'friends' }),
      b = x.add('Bo', 'car'),
      home = [a.u.x, a.u.z];
    let friends = true;
    x.w.folk.friendly = () => friends;
    const d = x.sit(b.p, a.u.id);
    assert(d.k, 'a friend may');
    d.say([[x.c.t, ...d.at, 1]]);
    d.to([home[0] + 30, 0, home[1]], 10);
    x.r.step();
    assert(a.u.x > home[0] + 20 && a.u.drv && a.u.drv.by, 'a friend stays in it');
    friends = false;
    x.r.step();
    d.say([]);
    assert.equal(d.r.why, 'friends');
    assert.deepEqual([a.u.x, a.u.z], home);
    assert(!a.u.drv && !x.r.seats.size);
  });

  await test('ride: after four minutes of other drivers the owner gets the seat, and whoever sat there moves nothing any more', () => {
    const x = sky(),
      a = x.add('Ola', 'boat'),
      b = x.add('Bo', 'car'),
      d = x.sit(null, a.u.id),
      go = (seconds, e) => {
        for (let i = 0; i < seconds; i++) {
          x.w.t += 1;
          x.r.moved(a.u.id, { x: a.u.x + 1, y: 0, z: a.u.z });
          x.r.step();
        }
        return e;
      };
    d.say([[x.c.t, ...d.at, 1]]);
    go(TURN - 20);
    assert.equal(x.r.why(a.P, a.u), 'turn');
    // the others hand it to one another: that begins no new four minutes
    x.r.left(a.u.id);
    assert.equal(x.r.seat(b.P, a.u.id).ok, true);
    go(30);
    assert.equal(x.r.seat(x.guest(5), a.u.id).why, 'taken', 'a third one waits');
    const o = x.sit(a.p, a.u.id);
    assert(o.k, 'the owner has it back');
    assert.equal(x.r.reason(b.P), 'owner');
    // a page that comes back late does not steer what somebody else drives now, and does not throw them out
    const at = [a.u.x, a.u.z];
    d.say([[x.c.t, at[0] + 1, 0, at[1]]], { h: [1, 1, 1, 0, 0, 1, 1] });
    assert.equal(d.r.why, 'gone');
    assert.deepEqual([a.u.x, a.u.z, x.r.news(a.u).a], [...at, 0]);
    assert(a.u.drv.by, 'the owner sits there still');
    go(TURN + 20);
    assert.equal(x.r.seat(b.P, a.u.id).why, 'taken', 'the owner drives as long as they like');
  });

  await test('ride: over the land of somebody who shut one out one may pass, and not stay', () => {
    const x = place(),
      a = x.add('Ola', 'boat'),
      b = x.add('Bo', 'car'),
      c = x.add('Cy', 'car'),
      home = a.u.x;
    x.w.closed = (h, pid) => h === c.p.id && pid === b.p.id;
    const over = (seconds) => {
      for (let i = 0; i < seconds; i++) {
        x.w.t += 1;
        x.r.moved(a.u.id, { x: c.u.x + 3, y: 30, z: c.u.z });
        x.r.step();
      }
    };
    assert.equal(x.r.seat(b.P, a.u.id).ok, true);
    over(3);
    x.r.moved(a.u.id, { x: home + 5, y: 0, z: a.u.z });
    x.r.step();
    over(3);
    assert(x.r.drives(b.P, a.u.id), 'passing twice is passing');
    over(4);
    assert(!x.r.drives(b.P, a.u.id) && a.u.x === home, 'it went home');
    assert.equal(x.r.reason(b.P), 'land');
    assert.equal(x.r.reason(b.P), 'gone', 'said once');
    assert.equal(x.r.seat(x.guest(1), a.u.id).ok, true);
    over(30);
    assert(x.r.drives(x.guest(1), a.u.id), 'whoever is not shut out stays as long as they like');
  });

  await test('ride: a move says ride, the page gets the seat, the thing goes where its driver goes, and stays there when he gets out', () => {
    const x = sky(),
      p = x.w.join({ name: 'Ola' }),
      m = x.w.make(
        p,
        code({
          name: 'Harbour',
          things: { yacht: { look: hull, at: [5, 5], ride: { like: 'boat', top: 1.2, acts: ['anchor'] } } },
        }),
      ).move,
      u = [...m.us][0];
    assert(u.T.ride && u.T.ride.top === 1.2, 'the word came through the laws');
    assert.equal(x.w.defs[u.T.def].ride.like, 'boat', 'the page hears that one may get in');
    const d = x.sit(null, u.id),
      from = [u.x, u.z];
    assert(d.k && Math.abs(d.at[0] - u.x) < 0.01 && d.at[1] === 0 && Number.isFinite(d.r === undefined ? 0 : 1));
    const way = u.a;
    d.say([], { q: undefined, v: undefined });
    assert.equal(u.a, way, 'it turned round before its driver has done anything');
    d.say([[x.c.t, ...d.at, 1]]);
    assert.equal(d.r.why, undefined);
    d.to([from[0] + 30, 2, from[1]], 20);
    assert(Math.abs(u.x - from[0] - 30) < 0.1 && u.hi === 2, 'the thing came along: ' + (u.x - from[0]));
    assert(!d.r.c.length && !d.r.lap, 'free driving pays nothing');
    // the others hear in which thing he sits, those who fly and those who only look
    const w = x.fly.go(null, { d: 'five' });
    const r = x.fly.tick({ k: w.k, d: 'five', p: [[x.c.t, u.x + 9, 5, u.z, 1]], q: [1, 0, 0, 0], v: [0, 0, 0], a: 1 });
    assert.equal(r.o[0][19], u.id);
    assert.equal(x.fly.shown({ x: u.x, z: u.z, r: 50 })[0][15], u.id);
    assert.equal(x.fly.go(null, { d: 'boat', n: u.id }).why, 'taken');
    assert.equal(x.fly.pilots.size, 2, 'who got no seat is no pilot');
    x.fly.bye(d.k);
    assert(u.drv && !u.drv.by && u.x > from[0] + 29, 'it stays where he got out');
    assert(x.fly.go(null, { d: 'boat', n: u.id }).k, 'and the next one gets in there');
  });

  await test('ride: nobody makes a thing faster than it is, however the page counts, and nobody puts it somewhere else', () => {
    const x = sky(),
      a = x.add('Ola', 'boat'),
      top = most(a.u.T.ride),
      far = (q) => Math.hypot(a.u.x - q[0], a.u.z - q[2]);
    const d = x.sit(null, a.u.id),
      home = d.at;
    d.say([[x.c.t, ...home, 1]]);
    // far away at once, with a word that it was put there
    for (const jump of [undefined, 1, true]) d.say([[x.c.t, home[0] + 900, 0, home[2], jump]]);
    assert(far(home) < 40, 'jumped ' + far(home));
    // a great many short steps in no time
    d.say([[x.c.t, ...home, 1]]);
    const was = far(home),
      t0 = x.c.t;
    for (let i = 0; i < 30; i++)
      d.say(Array.from({ length: 40 }, (_, k) => [x.c.t + k * 0.01, home[0] + i * 60 + k * 1.4, 0, home[2]]));
    assert(far(home) - was < (top * (x.c.t - t0)) / 1000 + top / 2 + 3, `${far(home)} in ${(x.c.t - t0) / 1000} s`);
    // a clock that runs ahead
    const x1 = a.u.x;
    for (let i = 1; i < 11; i++) d.say([[x.c.t + i * 60000, home[0] + 9000, 0, home[2]]]);
    assert(a.u.x - x1 < top * 6, 'the clock of the page is not ours: ' + (a.u.x - x1));
    // back to its own place it may always
    d.say([[x.c.t, ...home, 1]]);
    assert(far(home) < 0.1);
    // nonsense moves nothing
    for (const bad of [[], [[1]], [[NaN, 1, 1, 1]], [['a', 'b', 'c', 'd']], [null], 'x', [[x.c.t, 5, null, 5]]])
      d.say(bad, { q: 'x', h: { a: 1 }, v: 7 });
    assert(far(home) < 0.1 && !d.r.why);
  });

  await test('ride: whose thing is gone, or who was silent too long, hears it and sits there no more; a seat is not taken over by a number', () => {
    const x = sky(),
      a = x.add('Ola', { like: 'boat', who: 'friends', acts: ['anchor'] }),
      b = x.add('Bo', 'car'),
      c = x.add('Cy', 'car');
    assert.equal(x.sit(null, a.u.id).why, 'friends');
    const d = x.sit(null, b.u.id);
    // from one thing into the next by the number alone: the same door
    d.say([], { n: a.u.id });
    assert(d.r.why === 'friends' && !b.u.drv?.by, 'out of the first, not into the second');
    d.say([], { n: b.u.id, h: [2, 0, -9, 0, 0, 1, 0] });
    assert.deepStrictEqual([b.u.drv.hand.forward, b.u.drv.hand.turn, b.u.drv.press[0]], [1, -1, 1]);
    d.say([], { n: undefined });
    assert(!b.u.drv?.by && x.fly.pilots.get(d.k).thing === 0, 'got into something of his own');
    d.say([], { n: b.u.id });
    x.w.remove(b.m.id);
    assert.equal(d.say([], { n: b.u.id }).why, 'gone');
    assert.equal(d.say([], { n: b.u.id }).why, 'gone');
    for (const n of [-1, 1.5, '7', null, {}, [c.u.id], 1e15]) d.say([], { n });
    assert.equal(x.fly.pilots.get(d.k).thing, 0);
    // a page that says nothing any more is swept away and the thing is free
    const e = x.sit(null, c.u.id);
    assert(e.k && c.u.drv.by);
    x.c.t += 9000;
    x.fly.sweep();
    assert(!c.u.drv?.by, 'free again');
  });

  await test('ride: its program hears the driver in think and may answer him, and what it says about height and lean waits', () => {
    const x = sky(),
      p = x.w.join({ name: 'Ola' }),
      r = x.w.make(
        p,
        "({name:'Harbour',things:{yacht:{look:[[0,0,0,1,1,2,'#fff']],at:[5,5],solid:false,ride:{like:'boat',acts:['anchor']},think(me,w){const d=w.driver;return d?{label:d.by+' '+d.forward+' '+d.a+' '+d.acts.join(),up:9,roll:90,mem:d.a}:{label:'free',up:3}}}}})",
      );
    assert(!r.error, r.error);
    const u = [...r.move.us][0];
    x.w.rides = x.r;
    x.pass(8);
    assert(u.label === 'free' && u.hi === 3, 'alone it does as it likes: ' + u.label);
    const d = x.sit(p, u.id);
    for (let i = 0; i < 40 && !/anchor/.test(u.label); i++) {
      d.say([[x.c.t, ...d.at]], { h: [0.5, 0, 0, 0, 0, i % 2, 0] });
      x.w.step();
    }
    assert(/^Ola 0\.5 \d+ anchor$/.test(u.label), 'it says: ' + u.label);
    assert(u.hi === 3 && !u.roll, 'the driver steers it, not the program: ' + u.hi);
    x.fly.bye(d.k);
  });

  const HARBOUR = (more = '', ride = "{like:'boat',acts:['anchor']}") =>
    `({name:'Harbour',things:{yacht:{look:[[0,0,0,1,1,2,'#fff']],at:[5,5],ride:${ride},think(me,w,mem){if(w.driver&&w.driver.a)mem.down=!mem.down;return{hold:mem.down}}${more}}}})`;

  await test('ride: an anchor holds: the page of the driver hears it from the program of the thing, and hears when it lets go', () => {
    const x = sky(),
      p = x.w.join({ name: 'Ola' }),
      { move: m, error } = x.w.make(p, HARBOUR());
    assert(!error && !m.err, error || m.err);
    x.w.rides = x.r;
    const d = x.sit(p, [...m.us][0].id),
      wait = (press) => {
        for (let i = 0; i < 30; i++) {
          d.say([[x.c.t, ...d.at]], { h: [0, 0, 0, 0, 0, press && !i ? 1 : 0, 0] });
          x.w.step();
        }
        return d.r.hold;
      };
    assert.equal(wait(0), undefined);
    assert.equal(wait(1), 1, 'the anchor is down');
    assert.equal(wait(0), 1, 'and stays down');
    assert.equal(wait(1), undefined, 'the same button lets go');
    x.fly.bye(d.k);
  });

  await test('ride: whoever sits in a thing stays in it, where it is, when its owner makes the move anew', () => {
    const x = sky(),
      p = x.w.join({ name: 'Ola' }),
      guest = x.w.join({ name: 'Bo' }),
      { move: m } = x.w.make(p, HARBOUR()),
      old = [...m.us][0];
    x.w.rides = x.r;
    const d = x.sit(guest, old.id),
      home = [old.x, old.z];
    d.say([[x.c.t, ...d.at, 1]]);
    d.to([home[0] + 30, 0, home[1]], 15);
    const again = (body, id) => {
        const r = x.w.make(p, body, { replace: id });
        assert(!r.error, r.error);
        return [...r.move.us][0];
      },
      u = again(HARBOUR(",name:'Swan'", "{like:'boat',top:1.4}"), m.id);
    assert(u.id !== old.id && Math.abs(u.x - home[0] - 30) < 0.2, 'it stands where he drove it: ' + (u.x - home[0]));
    assert(u.drv && u.drv.name === 'Bo' && !x.r.seats.has(old.id), 'he sits in it');
    // his page still knows the old number: it hears the new one with everything that it needs, and is not thrown out
    d.say([[x.c.t, u.x + 1, 0, u.z]]);
    assert.equal(d.r.why, undefined);
    assert.deepEqual([d.r.anew.n, d.r.anew.name, d.r.anew.ride.top], [u.id, 'Swan', 1.4]);
    assert(Math.abs(u.x - home[0] - 31) < 0.2, 'and drives on: ' + (u.x - home[0]));
    d.say([[x.c.t, u.x + 1, 0, u.z]], { n: u.id });
    assert(!d.r.anew && !d.r.why, 'said once');
    // home is the place of the new move, not the way he came
    x.fly.bye(d.k);
    x.pass(HOME + 3);
    assert(!u.drv && Math.abs(u.x - home[0]) < 0.1 && Math.abs(u.z - home[1]) < 0.1);
    // what drives no more, or not for him any more, lets him go
    for (const ride of ['0', "{like:'boat',who:'nobody'}"]) {
      const v = [...x.w.units.values()].find((e) => e.p === p.id && e.T.kind === 'yacht'),
        e = x.sit(guest, v.id);
      assert(e.k, JSON.stringify(e.why));
      const n = again(HARBOUR('', ride), v.m);
      e.say([[x.c.t, ...e.at]], { n: v.id });
      assert(e.r.why && !n.drv, ride + ': ' + e.r.why);
      x.fly.bye(e.k);
      again(HARBOUR(), n.m);
    }
  });

  await test("ride: the ready vehicles stand in anybody's world as they are, cost nothing, and their two buttons do something", () => {
    const l = new Library('', '').own;
    for (const [id, like, kind] of [
      ['yacht', 'boat', 'yacht'],
      ['dragon', 'ship', 'dragon'],
      ['moon-drone', 'drone', 'drone'],
    ]) {
      const x = place(),
        p = x.w.join({ name: 'Ola' }),
        { move: m, error } = x.w.make(p, l.get(id).body),
        u = m && [...m.us].find((e) => e.T.kind === kind);
      assert(!error && u, id + ': ' + error);
      assert.equal(m.cost, 0, id + ' costs force');
      assert(u.T.ride.like === like && !(u.T.rideNotes || []).length && u.T.ride.acts.length === 2, id);
      x.w.rides = x.r;
      const P = { id: 5, pid: p.id, name: 'Ola' };
      assert.deepEqual(x.r.seat(P, u.id).ok, true, id);
      const says = () => JSON.stringify([u.act.pose, u.act.say, u.act.sound, u.act.fx]);
      x.pass(4);
      const heard = ['a', 'b'].map((k) => {
        const quiet = says();
        x.r.hands(u.id, { [k]: 1 });
        for (let i = 0; i < 30; i++) {
          x.pass(0.2);
          if (says() !== quiet) return true;
        }
        return false;
      });
      assert.deepEqual(heard, [true, true], id + ': a button without an answer');
      assert(!m.err, id + ': ' + m.err);
    }
  });
  await test('ride: the answer to a move says how to get in, what was changed, and offers the word to what looks like a vehicle', () => {
    const { told } = require('../vehicle.js'),
      T = (o) => {
        const x = place(),
          m = x.w.make(
            x.w.join({ name: 'Ola' }),
            code({ name: 'H', things: { it: { look: hull, at: [5, 5], ...o } } }),
          );
        return told(Object.values(m.move.types));
      };
    assert(/DRIVE: "Swan" drives like a boat, everybody may.*Get in/.test(T({ name: 'Swan', ride: 'boat' })));
    const one = T({ ride: { like: 'boat', acts: ['anchor'] } });
    assert(/"anchor".*key 1.*w\.driver\.a/.test(one) && !/driver\.b|key 2/.test(one), one);
    assert(/"horn".*key 2.*w\.driver\.b/.test(T({ ride: { like: 'boat', acts: ['anchor', 'horn'] } })));
    assert(!/<script/.test(T({ name: '<script>Boat', ride: 'boat' })));
    const long = (n) => T({ look: [[0, 0, 0, 2, 1, n, '#fff']], ride: 'boat' });
    assert(/9 steps long.*drawn smaller/.test(long(9)) && !/drawn smaller/.test(long(8)));
    assert(/NOTE: .*top \(0\.5 to 1\.5\)/.test(T({ ride: { like: 'boat', top: 9 } })));
    assert(/OFFER.*"White yacht".*ride: 'boat'/.test(T({ name: 'White yacht' })));
    assert.equal(T({ name: 'Bench' }), '', 'a bench does not drive');
    assert.equal(T({ name: 'Yacht', item: true }), '', 'what lies on the ground to be taken neither');
  });

  await test('ride: driving about writes nothing on the disk, so after a restart everything stands in its own place', () => {
    const x = sky(),
      a = x.add('Ola', 'boat'),
      d = x.sit(null, a.u.id),
      kept = [];
    x.w.folk.marked.clear();
    x.w.keep = x.w.lose = (m) => kept.push(m.id);
    d.say([[x.c.t, ...d.at, 1]]);
    d.to([d.at[0] + 60, 0, d.at[2]], 15);
    x.pass(3);
    x.fly.bye(d.k);
    x.pass(HOME + 3);
    assert(!kept.length && !x.w.folk.marked.size && !a.u.drv, JSON.stringify([kept, [...x.w.folk.marked]]));
  });
};

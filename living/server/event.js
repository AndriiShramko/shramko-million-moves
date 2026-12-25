// An event of a player: a race on the land of that player. A move says it as data: where the road goes, what one rides, the rules, when it starts and who may come.
// Nobody's code drives anything: the numbers are fitted into limits here, and the page and the judge build the same course out of them (../client/course.js).
// What does not work stays in the move as a draft with its reason, so that the chat of its maker can mend it; nothing is thrown away.
'use strict';
const crypto = require('crypto'),
  Rides = require('../client/rides.js'),
  Course = require('../client/course.js'),
  Grounds = require('../client/grounds.js'),
  W = require('../client/ribbon.js'),
  Starts = require('../client/starts.js');
const { GAP, LEFT, RIGHT } = W,
  MOST = 60,
  FLOOR = 12,
  LONG = 2600,
  SHORT = 7,
  COINS = 40,
  EDGE = 15.4,
  WAVES = 0.5;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  num = (v, d) => {
    v = typeof v === 'string' && v.trim() ? Number(v) : v;
    return typeof v === 'number' && Number.isFinite(v) ? v : d;
  },
  obj = (o) => o && typeof o === 'object' && !Array.isArray(o),
  r2 = (v) => +v.toFixed(2);
const KNOWN = [
  'name',
  'ride',
  'also',
  'road',
  'laps',
  'line',
  'walls',
  'jumps',
  'coins',
  'win',
  'time',
  'at',
  'every',
  'zone',
  'who',
  'robots',
  'size',
  'level',
  'ground',
  'waves',
];
const HOW =
  'race: { name, ride: "car" | "offroad" | "boat" | "ship" | "submarine" | "drone", road: [[x, height, z, width], ...], laps }, 3 to 60 points in the order in which one drives';

// One point of the road: [x, height, z, width] or { x, height, z, width, jump, open }
function point(p, wide) {
  const a = Array.isArray(p)
    ? p.length === 2
      ? [p[0], undefined, p[1]]
      : p
    : obj(p)
      ? [p.x, p.y !== undefined ? p.y : p.height, p.z, p.width, p.jump ? 'jump' : p.open ? 'open' : '']
      : null;
  if (!a) return null;
  const x = num(a[0], NaN),
    z = num(a[2], NaN);
  return Number.isFinite(x) && Number.isFinite(z)
    ? { x, y: num(a[1], 0.3), z, w: num(a[3], wide), word: String(a[4] || '') }
    : null;
}

// the points of the road in steps, made to fit: inside the land, not too narrow, none twice
function trail(r, raw, { V, size, home, soil, local, line }, note) {
  const wide = V.way === 'space' ? 3.4 : 2.6,
    jumps = Array.isArray(r.jumps) ? r.jumps.map((n) => num(n, 0)) : [],
    moved = [],
    l = [];
  for (const [i, e] of raw.slice(0, MOST).entries()) {
    const p = point(e, wide);
    if (!p) continue;
    const [x, z] = local([p.x, p.z], home),
      w = clamp(p.w, Math.max(1.5, size * 3), 8),
      low = V.way === 'space' ? w / 2 + 0.1 : 0.25,
      y = clamp(p.y, low, 96);
    let X = x,
      Z = z;
    const h = Math.min(w / 2, 3);
    if (!soil) {
      X = clamp(x, -15 + h, 15 - h);
      Z = clamp(z, -15 + h, 15 - h);
    }
    if (Math.abs(X - x) > 0.8 || Math.abs(Z - z) > 0.8 || w !== p.w || Math.abs(y - p.y) > 0.5) moved.push(i + 1);
    const a = l[l.length - 1];
    if (a && Math.hypot(a[0] - X, a[2] - Z) < size * 2) continue;
    l.push([
      X,
      y,
      Z,
      w,
      (p.word === 'jump' || jumps.includes(i + 1) ? GAP : 0) |
        (r.walls === false || p.word === 'open' ? LEFT | RIGHT : 0),
    ]);
  }
  // who draws a round road often writes the first point once more at the end
  if (!line && l.length > 3 && Math.hypot(l[0][0] - l[l.length - 1][0], l[0][2] - l[l.length - 1][2]) < size * 3)
    l.pop();
  if (raw.length > MOST) note(`a road has at most ${MOST} points, the last ${raw.length - MOST} were left out`);
  if (moved.length)
    note(
      `point ${moved.slice(0, 8).join(', ')} of the road was moved or made to fit: the road stays inside your world (a point at most ${soil ? 'at the edge of your fields' : '14 steps from the middle'}), it is ${r2(Math.max(1.5, size * 3))} to 8 steps wide and up to 96 high`,
    );
  return l;
}
// nobody climbs a wall: where two points are too steep, the higher one comes down
function ease(l, way, line, note) {
  const steep = way === 'space' ? 1 : way === 'water' ? 0.35 : 0.5;
  let soft = 0;
  for (let q = 0; q < l.length * 2; q++) {
    let any = false;
    for (let i = 0; i < l.length; i++) {
      if (line && i === l.length - 1) continue;
      const a = l[i],
        b = l[(i + 1) % l.length],
        d = Math.hypot(a[0] - b[0], a[2] - b[2]) * steep,
        h = b[1] - a[1];
      if (Math.abs(h) > d + 0.01) {
        if (h > 0) b[1] = a[1] + d;
        else a[1] = b[1] + d;
        any = true;
        soft++;
      }
    }
    if (!any) break;
  }
  if (soft)
    note(
      `the road was too steep for this vehicle, so its high points came down: it may climb ${steep === 1 ? 'one step' : steep === 0.5 ? 'half a step' : 'a third of a step'} for every step it goes. More height needs a longer way, for example a spiral`,
    );
}
// the course of the race when it can be driven, or in one sentence why not. Counted by hand first: a road of a hundred floors is not built only to be told that it is too long
function lay(race, home, soil) {
  const { line, size } = race,
    l = race.road;
  let way = 0;
  for (let i = line ? 1 : 0; i < l.length; i++) {
    const a = l[i ? i - 1 : l.length - 1];
    way += Math.hypot(a[0] - l[i][0], a[1] - l[i][1], a[2] - l[i][2]);
  }
  if (way > LONG * size)
    return `the road is about ${Math.round(way)} steps long, for vehicles of this size it may be ${Math.round(LONG * size)}. Make it shorter, or the vehicles bigger (size: up to 1)`;
  let K = Course.build(race);
  if (!soil)
    for (let q = 0; q < 6; q++) {
      const m = wide1(K, race, home);
      if (m <= EDGE) break;
      for (const p of l) {
        p[0] = r2(home[0] + ((p[0] - home[0]) * EDGE) / m);
        p[2] = r2(home[1] + ((p[2] - home[1]) * EDGE) / m);
      }
      K = Course.build(race);
    } // a bend swings out over its points: the whole road is drawn a little smaller then
  if (K.goal < 30 || !K.pace)
    return `the road is only ${Math.round(K.main.len * size)} steps long, that is too short to race on. Make it longer, or the vehicles smaller (size: ${size > 0.3 ? 0.3 : 'is already the smallest'})`;
  if (K.lap < SHORT)
    return `one round takes only ${K.lap.toFixed(1)} seconds. Make the road longer, or the vehicles smaller or slower`;
  const off = away(K, race, home, soil);
  if (off)
    return `between point ${off} and the next one the road leaves your land. Lead it around; a bend swings out a little over its points, so leave two steps to the edge`;
  return K;
}
// what its maker should know about a road that can be driven
function advise(K, V, size, note) {
  if (K.shut.length)
    note(
      V.way === 'ground'
        ? `there is no room for a jump at point ${K.shut.join(', ')}: it needs about ${Math.ceil(24 * size)} steps of straight road, away from the start`
        : 'only cars jump: the jumps were left out',
    );
  if (K.tight) note(`the bend at point ${K.tight} is very tight: a wider bow drives better`);
  else if (K.swing)
    note(
      `the bend at point ${K.swing[0]} is narrower than this vehicle steers at speed: whoever comes there has to brake and swing round. A bow of ${r2(K.swing[1] * size + 0.5)} steps or more is a pleasure for it`,
    );
  for (const [a, b] of K.cross)
    if (Math.abs(a - b) < 2)
      note(`the bend at point ${a} is so tight that the road runs into itself: a wider bow there, or a narrower road`);
    else
      note(
        `near the points ${a} and ${b} the road passes itself with too little room between: one part has to lie ${r2(Course.HIGH * size)} steps or more over the other one, or both on the same height, then it is a crossing`,
      );
}
// which other vehicles may come on this road. Without a word everything that can move on it; false: only that of its maker
function others(like, also, note) {
  const all = Rides.guests(like);
  if (also === undefined || also === true) return undefined;
  const l = also === false ? [] : (Array.isArray(also) ? also : [also]).map((k) => Rides.kind(k || '-')),
    ok = all.filter((k) => l.includes(k));
  if (l.some((k) => k !== like && !all.includes(k)))
    note(`also says which other vehicles may ride on this road: of ${all.join(', ')}, or false for none`);
  return ok.length === all.length ? undefined : ok;
}
// the numbers of a race and who may come
function rules(race, r, { looks, who, things }, note) {
  if (obj(r.ride) && r.ride.look !== undefined) {
    const k = typeof r.ride.look === 'string' ? things[r.ride.look.slice(0, 24)] : null;
    race.look = k ? k.look.slice(0, 60) : looks(r.ride.look, 60);
    if (!race.look.length)
      note(
        'the look of the vehicle was not understood: it is a list of boxes [x, y, z, width, height, depth, color], its nose to the north, or the name of a kind of this move. It looks like the usual one now',
      );
  }
  race.also = others(race.ride, r.also, note);
  race.win = r.win === 'coins' && race.coins ? 'coins' : 'time';
  race.time =
    r.time === undefined || r.time === null || r.time === false ? 0 : clamp(Math.round(num(r.time, 60)), 20, 600);
  if (race.time && !race.line) race.laps = 99;
  race.robots =
    r.robots === false
      ? 0
      : r.robots === true || r.robots === undefined
        ? 5
        : clamp(Math.round(num(r.robots, 5)), 0, 7);
  race.who = who(r.who, 'all');
  Object.assign(race, Starts.read(r, note));
}
// r: what the move says under race. home: the middle of the world where it stands, soil: its ground when it is more than one plot. looks: cuts the boxes of a vehicle to size, things: the kinds
// of the same move, one of which may be the look of the vehicle. nature: { gravity, air } of the world where it stands, when that is not as usual.
// Gives { race } and what the chat has to be told (notes), for drones { track } instead
function read(r, home, soil, { text, local, looks, color, who, things, nature }) {
  if (!obj(r)) return null;
  const notes = [],
    odd = Object.keys(r)
      .filter((k) => !KNOWN.includes(k))
      .map((k) => k.replace(/[^\w-]/g, '').slice(0, 20) || '?')
      .slice(0, 8),
    name = text(r.name, 40) || 'Race',
    note = (s) => notes.push(s),
    draft = (why) => ({
      race: { name, draft: why },
      notes: [
        ...notes,
        `the race ${JSON.stringify(name)} is not open yet, it waits as a draft in this move: ${why}. Mend it with make?replace=... ${HOW}`,
      ],
    });
  if (odd.length)
    note(`the game does not know ${odd.map((k) => '"' + k + '"').join(', ')} in a race, nothing came of it. ${HOW}`);
  const own = obj(r.ride) ? r.ride : null,
    said = own ? own.like || own.kind || '' : r.ride,
    like = Rides.kind(typeof said === 'string' || said === undefined ? said : ''),
    raw = Array.isArray(r.road) ? r.road : [];
  if (like === 'drone')
    return {
      track: {
        name,
        line: !!r.line,
        gates: raw
          .map((p) => point(p, 3))
          .filter(Boolean)
          .map((p) => [p.x, p.y, p.z, undefined, p.w]),
      },
      notes: ['a race for drones is a line of gates in the air: that is a track, and it was made as one'],
    };
  const T = like && Rides.tune(own || like);
  if (!T)
    return draft(
      `the game has no vehicle ${JSON.stringify(text(typeof said === 'string' ? said : '', 24))}. There are car, offroad, boat, ship (in space), submarine and drone; a vehicle of your own is one of them with other numbers and another look: ride: { like: "boat", speed: 1.2, look: [boxes] }`,
    );
  if (T.odd.length)
    note(
      `the vehicle does not know ${T.odd.map((k) => '"' + k + '"').join(', ')}: it can be changed with ${Rides.words(T.ride)} (1 is the usual one)${T.V.law === 'wheels' ? ', drive: front, rear or all' : ''}, look, color`,
    );
  if (T.cut.length) note(`the vehicle was made to fit: ${T.cut.join(', ')}`);
  const size = clamp(num(r.size, 0.4), 0.3, 1),
    line = !!r.line,
    V = T.V,
    up = clamp(Math.round(num(r.level, 0)), -8, 8) * FLOOR,
    l = trail(r, raw, { V, size, home, soil, local, line }, note);
  if (l.length < (line ? 2 : 3)) return draft(`a road needs at least ${line ? 2 : 3} points that lie apart`);
  ease(l, V.way, line, note);
  const race = {
      name,
      ride: T.ride,
      V,
      look: [],
      color: color(own ? own.color : '', ''),
      size: r2(size),
      road: l.map((p) => [r2(home[0] + p[0]), r2(up + p[1]), r2(home[1] + p[2]), r2(p[3]), p[4]]),
      line,
      laps: line ? 1 : clamp(Math.round(num(r.laps, 3)), 1, 10),
      coins: clamp(Math.round(num(r.coins, 12)), 0, COINS),
      ...around(r, V, nature, note),
    },
    K = lay(race, home, soil);
  if (typeof K === 'string') return draft(K);
  advise(K, V, size, note);
  rules(race, r, { looks, who, things }, note);
  race.len = Math.round(K.goal * size);
  race.lap = +K.lap.toFixed(1);
  race.sig = crypto
    .createHash('sha256')
    .update(JSON.stringify([race.road, race.V, race.size, race.line, race.ground, race.waves, race.pull, race.air]))
    .digest('hex')
    .slice(0, 20);
  return { race, air: Rides.riders(race).includes('drone') ? air(K, race) : null, notes };
}
// what the road is made of, how high the waves of a channel go, and what pulls the vehicles down there. Only what is not as usual is written down
function around(r, V, nature, note) {
  const o = {},
    g = Grounds.word(r.ground),
    { gravity, air } = nature || {};
  if (r.ground !== undefined) {
    if (V.way !== 'ground') note('ground is for vehicles with wheels, it was left out');
    else if (!g)
      note(`ground in a race is one of ${Object.keys(Grounds.GROUNDS).join(', ')}. The road is of asphalt now`);
    else if (g !== 'asphalt') o.ground = g;
  }
  if (r.waves !== undefined) {
    const v = clamp(num(r.waves, 0), 0, WAVES);
    if (V.way !== 'water') note('waves are for boats, they were left out');
    else {
      o.waves = r2(v);
      if (v !== r.waves) note(`waves go from 0 to ${WAVES} (metres for a boat of the usual size), they are ${v} now`);
    }
  }
  if (gravity !== undefined && gravity !== 9.81) o.pull = gravity;
  if (air !== undefined && air !== 1) o.air = air;
  return o;
}
// how far from the middle the road reaches with its walls
function wide1(K, d, home) {
  const R = K.main,
    s = d.size,
    f = K.frame;
  let m = 0;
  for (let i = 0; i < R.n; i++)
    m = Math.max(
      m,
      Math.abs(f.x + R.x[i] * s - home[0]) + R.hw[i] * s * Math.abs(R.tz[i]),
      Math.abs(f.z + R.z[i] * s - home[1]) + R.hw[i] * s * Math.abs(R.tx[i]),
    );
  return m;
}
// the number of the point after which the road leaves the land, 0: it never does
function away(K, d, home, soil) {
  const R = K.main,
    s = d.size,
    o = {},
    ok = (x, z) => (soil ? soil.has(x, z) : Math.abs(x) <= 15.6 && Math.abs(z) <= 15.6);
  for (let i = 0; i < R.n; i += 2)
    for (const q of [-1, 0, 1]) {
      R.at(i * R.step, R.hw[i] * q * 0.9, o);
      const x = K.frame.x + o.x * s - home[0],
        z = K.frame.z + o.z * s - home[1];
      if (ok(x, z)) continue;
      let b = 0,
        bd = 1e18;
      d.road.forEach((p, k) => {
        const e = (p[0] - home[0] - x) ** 2 + (p[2] - home[1] - z) ** 2;
        if (e < bd) {
          bd = e;
          b = k;
        }
      });
      return b + 1;
    }
  return 0;
}
// The same way for drones: gates in the air over it, which only those who fly see. A move that has a track of its own keeps that one
function air(K, d) {
  // race: this track was not asked for, it comes with the race
  const R = K.main,
    s = d.size,
    o = {},
    l = K.gates.map((g) => g + K.s0);
  if (d.line) l.push(K.s0 + K.goal);
  const gates = l.map((g) => {
    R.at(g, 0, o);
    const x = o.x,
      y = o.y,
      z = o.z,
      yaw = o.yaw,
      f = K.frame;
    let room = 99;
    if (!K.V.rise)
      for (let i = 0; i < R.n; i++) {
        const h = (R.y[i] - y) * s;
        if (h > 0.6 && Math.hypot(R.x[i] - x, R.z[i] - z) < R.hw[i] + 3) room = Math.min(room, h);
      }
    const size = K.V.rise
      ? clamp(o.hw * 2 * s, 1.5, 8)
      : clamp(Math.min(room - 0.4, Math.max(2.4, o.hw * 2 * s)), 1.5, 5);
    return {
      x: r2(f.x + x * s),
      y: r2(K.V.rise ? y * s : y * s + size / 2 + 0.1),
      z: r2(f.z + z * s),
      size: r2(size),
      turn: ((Math.round((yaw * 180) / Math.PI) % 360) + 360) % 360,
    };
  });
  return {
    name: d.name,
    race: 1,
    line: d.line,
    way: d.len,
    gates,
    things: {},
    odd: [],
    edge: [],
    over: 0,
    sig: gates.map((g) => [g.x, g.y, g.z, g.size, g.turn].join()).join(';') + (d.line ? '|' : ''),
  };
}
// what of it the page gets: everything that the course is built from, and the rules
// ver: the page and the judge talk about the same course. sig is only the road and the vehicle, for the best times; coins and rules may change under them
const ver = (d) =>
    crypto
      .createHash('sha256')
      .update(JSON.stringify([d.sig, d.laps, d.coins, d.win, d.time, d.robots, d.also]))
      .digest('hex')
      .slice(0, 12),
  show = (d) =>
    d.draft
      ? undefined
      : {
          id: d.id,
          name: d.name,
          ride: d.ride,
          also: d.also,
          V: d.V,
          look: d.look.length ? d.look : undefined,
          color: d.color || undefined,
          size: d.size,
          road: d.road,
          line: d.line ? 1 : undefined,
          laps: d.laps,
          coins: d.coins,
          ground: d.ground,
          waves: d.waves,
          pull: d.pull,
          air: d.air,
          win: d.win,
          time: d.time || undefined,
          at: d.at || undefined,
          every: d.every || undefined,
          zone: d.zone || undefined,
          robots: d.robots,
          sig: d.sig,
          ver: ver(d),
        };
// for the chat of its maker: what stands there, in one paragraph. link: the address that leads to its start
const KINDS = { car: 'cars', offroad: 'off-road cars', boat: 'boats', ship: 'space ships', submarine: 'submarines' };
function told(d, link, t = Date.now()) {
  if (d.draft) return '';
  const who =
    d.who === 'all'
      ? 'Everybody may ride'
      : d.who === 'nobody'
        ? 'Only its maker may ride'
        : d.who === 'friends'
          ? 'Its maker and their friends may ride'
          : `Only ${d.who.map((n) => JSON.stringify(n)).join(', ')} and its maker may ride`;
  return `${JSON.stringify(d.name)} stands: ${d.look.length ? 'their own vehicle, it drives like the ' + d.ride : KINDS[d.ride]}, ${d.ground ? `on ${d.ground}, ` : ''}${d.line ? `${d.len} steps from the start to the finish` : `${d.len} steps for a lap, a good driver needs about ${Math.round(d.lap)} s`}${d.time ? `, ${d.time} s to ${d.win === 'coins' ? 'collect the most coins' : 'come as far as one can'}` : d.line ? '' : `, ${d.laps} ${d.laps === 1 ? 'lap' : 'laps'}${d.win === 'coins' ? ', the most coins win' : ''}`}${d.robots ? `, ${d.robots} robots fill the free places` : ''}${d.every || d.at ? ', ' + Starts.told(d, t) : ''}. ${who}: the yellow button over the start, or this link${d.who === 'all' ? ', no account needed' : ''}: ${link}${d.who === 'all' ? '' : d.who === 'nobody' ? '. The link opens the race for its maker alone until who is changed' : ` . For everybody else the link stays closed. Whoever is invited connects an AI of their own once (the page offers it) and says their name to your player; then ${d.who === 'friends' ? 'you do {"friend":"that name"}' : 'the name goes into who'}. Say this when they ask for the link, or offer who: "all"`}`;
}
// the standing things on the road of a race: a vehicle drives through them, and that looks wrong. An arch over the road is none of them. list: the things of the world around
function blocks(d, list) {
  if (!d || d.draft) return [];
  const K = Course.build(d),
    R = K.main,
    s = d.size,
    f = K.frame,
    p = {},
    way = [],
    out = [];
  for (let q = 0; q < R.len; q += 0.5 / s) {
    R.at(q, 0, p);
    if (!(p.fl & GAP)) way.push([f.x + p.x * s, p.y * s, f.z + p.z * s, p.hw * s]);
  }
  for (const u of list) {
    if (u.out || u.by || u.hero || u.T.speed > 0) continue;
    const e = Math.min(u.T.ext || 1, 15) + 8;
    if (!way.some((w) => Math.abs(w[0] - u.x) < e && Math.abs(w[2] - u.z) < e)) continue;
    const k = (u.size || 1) * (u.fit || 1),
      y0 = u.lv * FLOOR + (u.T.up || 0),
      hit = (b) => {
        const x = u.x + b[0] * k,
          z = u.z + b[2] * k,
          y = y0 + b[1] * k,
          hx = (b[3] * k) / 2,
          hz = (b[5] * k) / 2;
        return way.some(
          (w) =>
            y < w[1] + 1.2 * s * 2 &&
            y + b[4] * k > w[1] + 0.15 &&
            Math.hypot(Math.max(0, Math.abs(w[0] - x) - hx), Math.max(0, Math.abs(w[2] - z) - hz)) < w[3] - 0.15,
        );
      };
    if (u.T.look.some(hit)) {
      out.push(u);
      if (out.length >= 8) break;
    }
  }
  return out;
}
// Points of the ground that a road takes up, so that a field under it is not empty and cannot be given away with somebody's race on it. Gates of drones are things and hold their field by themselves
function under(d) {
  const out = [];
  if (!d || d.draft) return out;
  const K = Course.build(d),
    R = K.main,
    s = d.size,
    f = K.frame,
    o = {};
  for (let q = 0; q < R.len; q += 1 / s)
    for (const e of [-1, 1]) {
      R.at(q, 0, o);
      R.at(q, o.hw * e, o);
      out.push([f.x + o.x * s, f.z + o.z * s]);
    }
  return out;
}
module.exports = { blocks, under, read, told, next: Starts.next, show, ver, HOW, MOST };

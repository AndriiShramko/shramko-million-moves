// The common laws, the same for everything anybody invents. Making is free: shape, size, number, height and depth cost nothing.
// Only strength over others has a price, the force: to hit, to shoot, to dig for treasures, to carry, to guard, to shut the way.
'use strict';
const Track = require('./track.js'),
  Vehicle = require('./vehicle.js'),
  Event = require('./event.js');
const L = {
  W: 32768,
  H: 32768,
  SIDE: 1024,
  PLOT: 32,
  YARD: 14, // 1024 by 1024 plots of 32 by 32 cells; only what is built is kept (cells.js)
  // the first 36 plots are the old map in the corner, the well stands in its middle
  DT: 0.2,
  FORCE: 100,
  FORCE_MAX: 600,
  DAY: 600,
  NIGHT_FROM: 0.62,
  HERO: { hp: 60, speed: 4.2, sight: 18 },
  WELL: [96, 96],
  PEACE: 11,
  TRACE: { start: 26, end: 3, minutes: 240 },
  VALUE: { start: 5, perMin: 0.2, max: 200, day: 40 },
  LOOSE: 75,
  MEND: 60,
  HEAL_WALL: 180,
  HIT: 0.3, // force for each point of harm in a second, by hand or by a shot
  STEPS: [
    [0.9, 5],
    [0.97, 10],
    [0.995, 15],
    [0.9999, 25],
  ], // an answer that a program judges: share of the best in the world -> coins, once for each size and player
  DIG: { time: 1.2, every: 3, found: 1.7, hot: 4, warm: 8, cool: 15 },
  LEVELS: 8,
  RISE: 0.8, // level 0 is the ground, above it the sky, below it the underground; a level on the stairs takes RISE seconds
  // not rules of the game, only what one server carries: all things (a guard of the memory, far off), the things of one player, the moving ones among them
  FIELD: { price: 50, bought: 3, things: 300, alive: 50, total: 6000, moving: 400, back: 0.5, step: 0.9 }, // a world that grows (fields.js): the first field that is bought costs 50 coins, every next one 50 more; total and moving: what one server carries of one player, however many fields
  // land from work (prizes.js): three easy fields, the first step above and one each for near-best answers to so many different problems and for help that held for so many people;
  // a whole land for an answer that nobody had, by how hard it was to find; one of its fields at once; and the land for all who solved a problem of a player together: half for the one whose result solved it, the rest by different steps, so many for one house
  // a part of long work that somebody of another house got too (works/part.js): coins for it, how many of them one house has for a task, and how often a day one says "the same"
  PART: { coins: 3, each: 3, day: 10 },
  PRIZE: {
    near: 0.9999,
    known: 4,
    helped: 3,
    early: 1,
    better: 8,
    years: 16,
    science: 32,
    small: 2,
    middle: 8,
    big: 16,
    steps: 3,
    // a problem that somebody found (found-prize.js): coins when two say yes and in all when it is taken in, coins for a look that was right and how many of them a day,
    // how many finds bring a field because somebody answered, and the fields when it is solved: a small or middle one, and a big or new one. Never more than the one who solved it has (small, half of middle or big)
    find: { ready: 3, coins: 10, look: 3, looks: 5, trust: 5, alive: 3, field: 2, big: 4 },
    plain: 7,
  }, // so many fields at most without anything new: bought ones, gifts, easy ones and small problems together
  MAX_THINGS: 300000, // in all places that are awake: 6,000 things are 5.5 MB, and the program has 512 MB (docs/limits.md)
  // the ground of inner worlds, in cells of floors, walls and water: what one of them carries and what all that are awake carry together (as much as AWAKE.bytes). Memory goes by pieces of
  // land and not by cells (8 KB at most for 32 by 32 steps of one level), so a piece that is begun counts as `piece` cells at least (docs/inner-worlds.md)
  GROUND: { world: 270000, all: 3800000, piece: 128 },
  // the inner worlds that are awake together (turns.js): so many, and so many bytes of memory, counted for each world, thing and cell. The machine has 900 MB
  AWAKE: { worlds: 100, bytes: 2.4e8, base: 4e5, thing: 2500, cell: 63 },
  // an inner world has no neighbours, so it is held only by what the machine carries, measured in docs/limits.md. things, moving, thinking: of one player
  // in one place; code: signs of one move; json: signs of what its code gives; reach: how wide a marked place may be,
  // drawn: the boxes of all things of a player there, each as often as it stands, because the page of every visitor draws them
  INNER: {
    things: 6000,
    moving: 400,
    thinking: 150,
    boxes: 1200,
    drawn: 1800000,
    count: 1000,
    builds: 1000,
    code: 120000,
    json: 600000,
    zones: 100,
    reach: 60,
    spread: 300,
  },
  JSON: 200000,
  // the text of all moves, their code and their plan, in bytes: it lies on the disk (stock.js). free: so much of the disk stays
  // empty. Once `all` is half full, the players of one house have at most `house` together. moves: so many of all players, the sleeping ones too, because of
  // each about 300 bytes stay in memory; houseMoves: the same as house.
  // More than this and a release does not come up again in its time and memory (docs/limits.md, the start with a full save)
  TEXT: { player: 4e6, all: 1e8, free: 1e9, house: 8e6, moves: 5e4, houseMoves: 2500 },
  // the same moves in the heap of the program, which has 512 MB: a box of a look, written in 14 signs, takes ten times as much there, and a move itself takes
  // `move`. land: all that stands on the common land; awake: all in the inner worlds that are awake. What sleeps takes nothing (docs/limits.md)
  HELD: { player: 2e7, land: 1.2e8, awake: 1.6e8, box: 130, thing: 900, move: 5500 },
  // once a common room is half full, whoever came less than `days` ago gets one part of `parts` of what a player may have: new keys cost nothing, and with a
  // handful of them one person could otherwise take all that is left from everybody
  YOUNG: { days: 3, parts: 20 },
  MAX_PER_PLAYER: 2000,
  MAX_ALIVE: 150,
  KINDS: 200,
  COUNT: 200,
  BUILDS: 120,
  RACES: 40,
  BOXES: 300,
  CODE: 60000,
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  d2 = (a, b, c, d) => Math.hypot(a - c, b - d), // how far two places are from each other
  f1 = (v) => +v.toFixed(1),
  num = (v, d) => {
    v = typeof v === 'string' ? Number(v) : v;
    return typeof v === 'number' && Number.isFinite(v) ? v : d;
  };
const lev = (v, d) => {
  v = num(v, NaN);
  return Number.isFinite(v) ? clamp(Math.round(v), -L.LEVELS, L.LEVELS) : d;
};
const HEX = /^#[0-9a-f]{6}$/i,
  color = (c, d) => (typeof c === 'string' && HEX.test(c) ? c.toLowerCase() : d);
// text of one player is seen by other players and read by their agents: short, one line, no links, no markup
// signs that nobody sees, and that an AI reads all the same: control signs (0x85 is a line break too), soft hyphens, fillers, signs that turn the direction, and the
// tag letters and selectors in which a whole hidden sentence fits (0xe0000 and on), and half a sign: two halves from two places become a hidden one.
// 0xfe0f stays: emoji need it
const ODD = [
  [0, 31],
  [127, 159],
  [0xad, 0xad],
  [0x34f, 0x34f],
  [0x61c, 0x61c],
  [0x115f, 0x1160],
  [0x17b4, 0x17b5],
  [0x180b, 0x180f],
  [0x200b, 0x200f],
  [0x2028, 0x202e],
  [0x2060, 0x206f],
  [0x3164, 0x3164],
  [0xd800, 0xdfff],
  [0xfe00, 0xfe0e],
  [0xfeff, 0xfeff],
  [0xffa0, 0xffa0],
  [0xfff0, 0xfffb],
  [0xe0000, 0xe0fff],
];
const SOFT = String.fromCharCode(0xad),
  odd = (c) => ODD.some((r) => c >= r[0] && c <= r[1]);
// does a text that has to stay as it is, code or a page, hold such a sign? Tab and line breaks are fine there. A lone \r is not: a program begins a new
// line there, a person sees none, and what stands behind it looks like the end of a comment
const unseen = (s) =>
  [...String(s)].some((c, i, l) =>
    c === '\r' ? l[i + 1] !== '\n' : c !== '\n' && c !== '\t' && odd(c.codePointAt(0)),
  );
// one line of somebody else for the screen of a keeper: a sign that nobody sees, or that a terminal would obey, stands there as its number
const visible = (s) =>
  [...String(s)]
    .map((c) =>
      c !== '\t' && odd(c.codePointAt(0)) ? `<U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}>` : c,
    )
    .join('');
const BAD = new Set('<>`$' + String.fromCharCode(92) + '{}[]|');
// keep: signs that may stay in this one text (a note for the makers may hold a line of code)
const text = (s, n, keep) =>
  [...String(s === undefined || s === null ? '' : s).slice(0, 4000)]
    .map((c) =>
      odd(c.codePointAt(0))
        ? c === SOFT
          ? ''
          : ' '
        : BAD.has(c) && !(typeof keep === 'string' && keep.includes(c))
          ? ''
          : c,
    )
    .join('')
    .replace(/(?:https?:|www[.])[^ ]*/gi, '(link)')
    .replace(/ +/g, ' ')
    .trim()
    .slice(0, n);
const MOTION = { spin: 1, roll: 1, bob: 1, glow: 1, blink: 1, step: 1, flap: 1, words: 1 };
// the tenth value of a box: what it is besides a box, and what it is made of ('tube metal'); the eleventh: how it is tilted, in degrees around x, y and z
const FORM = [
    'tube',
    'ball',
    'dome',
    'cone',
    'wedge',
    'soft',
    'cut',
    'delta',
    'ring',
    'arch',
    'woman',
    'man',
    'child',
    'granny',
    'pilot',
  ],
  STUFF = ['metal', 'paint', 'glass', 'rubber', 'stone', 'gold', 'camo', 'wood'],
  formed = (s) => {
    const l = typeof s === 'string' ? s.toLowerCase().split(' ') : [];
    return [FORM.find((k) => l.includes(k)), STUFF.find((k) => l.includes(k))].filter(Boolean).join(' ');
  },
  tilted = (a) => {
    const t = Array.isArray(a) ? [0, 1, 2].map((i) => Math.round(clamp(num(a[i], 0), -360, 360))) : [];
    return t.some(Boolean) ? t : null;
  };
// a box may carry words (the ninth value): the page writes them on it with a real font; with the motion 'words' only the letters are seen
// a melody is plain data: notes a to g with # or b and an octave 1 to 7, - is a pause, :2 makes a note two beats long
const tune = (s, n) =>
  (typeof s === 'string' ? s : Array.isArray(s) ? s.join(' ') : '')
    .toLowerCase()
    .slice(0, 2000)
    .split(/[ ,|]+/)
    .filter((t) => /^(-|[a-g][#b]?[1-7]?)(:[1-8])?$/.test(t))
    .slice(0, n)
    .join(' ');
function looks(a, n) {
  let cut = 0;
  const out = (Array.isArray(a) ? a : [])
    .slice(0, n || L.BOXES)
    .filter((b) => Array.isArray(b) && b.length >= 6)
    .map((b) => {
      const v = b.slice(0, 6).map((q, i) => +num(q, i > 2 ? 0.3 : 0).toFixed(2));
      const o = [
        clamp(v[0], -13, 13),
        clamp(v[1], -40, 120),
        clamp(v[2], -13, 13),
        clamp(v[3], 0.01, 29),
        clamp(v[4], 0.01, 120),
        clamp(v[5], 0.01, 29),
        color(b[6], '#888888'),
      ];
      if (o[0] !== v[0] || o[1] !== v[1] || o[2] !== v[2] || o[3] < v[3] || o[4] < v[4] || o[5] < v[5]) cut++;
      const m = MOTION[b[7]] ? b[7] : '',
        w = typeof b[8] === 'string' || typeof b[8] === 'number' ? text(b[8], 40) : '';
      const f = formed(b[9]),
        t = tilted(b[10]);
      if (w) o.push(m, w);
      else if (m && m !== 'words') o.push(m);
      if (f || t) {
        while (o.length < 9) o.push('');
        o.push(f);
        if (t) o.push(t);
      }
      return o;
    });
  if (cut) out.cut = cut;
  return out;
}

const YES = { nose: 7, work: 2, hide: 0.4 },
  YES_F = { slow: 0.5, hurt: 3, heal: 3, push: 2, hide: 0.5, muddle: 1 }; // what plain "true" means
// strength over others: what a thing has of it is paid with force; a thing with none of it is soft, free and safe
const FIELD = ['slow', 'hurt', 'heal', 'push', 'fear', 'calm', 'hide', 'show', 'muddle', 'fake', 'lift'];
const teeth = (t) =>
  !!(
    t.hit ||
    t.shot ||
    (t.field && FIELD.some((k) => t.field[k])) ||
    t.digs ||
    t.nose ||
    t.work ||
    t.carries ||
    t.keeps ||
    t.gate ||
    t.hide ||
    t.blocks
  );
const weigh = (t) => {
  t.soft = !t.item && !teeth(t);
  t.each = price(t);
  return t;
};
// how far a thing reaches from its middle, to the sides (ex), to front and back (ez), and the larger of the two (ext)
function spans(t) {
  let ex = 0.4,
    ez = 0.4;
  for (const b of t.look) {
    ex = Math.max(ex, Math.abs(b[0]) + b[3] / 2);
    ez = Math.max(ez, Math.abs(b[2]) + b[5] / 2);
  }
  t.ext = +Math.min(Math.max(ex, ez), 13).toFixed(2);
  t.ex = +Math.min(ex, 13).toFixed(2);
  t.ez = +Math.min(ez, 13).toFixed(2);
}
// a thing as the laws see it: whatever was asked, it gets finite strength and a price
// most: how much one kind may hold where it stands (Open, open.js), else the numbers of the common land
function norm(kind, o, most) {
  const { boxes, count, spread } = most || { boxes: L.BOXES, count: L.COUNT, spread: L.YARD };
  o = o && typeof o === 'object' ? Object.assign({}, o) : {};
  for (const k of ['hit', 'shot']) if (o[k] === true) o[k] = {};
  for (const k of Object.keys(YES)) if (o[k] === true) o[k] = YES[k];
  if (o.field && typeof o.field === 'object') {
    o.field = Object.assign({}, o.field);
    for (const k of Object.keys(YES_F)) if (o.field[k] === true) o.field[k] = YES_F[k];
  }
  const speed = clamp(num(o.speed, 0), 0, 9);
  const hit =
    o.hit && typeof o.hit === 'object'
      ? {
          power: clamp(num(o.hit.power, 8), 0, 150),
          reach: clamp(num(o.hit.reach, 1.5), 0.5, 6),
          every: clamp(num(o.hit.every, 1), 0.4, 20),
        }
      : null;
  const shot =
    o.shot && typeof o.shot === 'object'
      ? {
          power: clamp(num(o.shot.power, 8), 0, 150),
          range: clamp(num(o.shot.range, 14), 2, 40),
          every: clamp(num(o.shot.every, 1.5), 0.4, 30),
          splash: clamp(num(o.shot.splash, 0), 0, 8),
          over: !!(o.shot.over || o.shot.arc),
          color: color(o.shot.color, '#ffd27a'),
        }
      : null;
  const f = o.field && typeof o.field === 'object' ? o.field : null,
    z = (k, a, b) => clamp(num(f[k], 0), a, b);
  const field = f
    ? {
        r: clamp(num(f.r, 5), 1, 20),
        slow: z('slow', 0, 0.9),
        hurt: z('hurt', 0, 20),
        heal: z('heal', 0, 20),
        push: z('push', -5, 5),
        fear: f.fear ? 1 : 0,
        calm: f.calm ? 1 : 0,
        hide: z('hide', 0, 0.9),
        show: f.show ? 1 : 0,
        muddle: z('muddle', 0, 1),
        fake: f.fake ? 1 : 0,
        lift: f.lift ? 1 : 0,
        friends: !!f.friends,
        color: color(f.color, ''),
      }
    : null;
  let look = looks(o.look, boxes);
  if (!look.length) look = [[0, 0, 0, 1, 1.2, 1, '#b98a5a']];
  const poses = Object.create(null);
  if (o.poses && typeof o.poses === 'object') {
    let n = 0;
    for (const k of Object.keys(o.poses).slice(0, 12)) {
      const q = looks(o.poses[k], Math.max(1, Math.min(L.BOXES, 900 - n)));
      n += q.length;
      if (q.length) poses[text(k, 16)] = q;
    }
  }
  const m = o.makes && typeof o.makes === 'object' ? o.makes : null,
    many = Math.round(num(o.count, Array.isArray(o.at) && Array.isArray(o.at[0]) ? o.at.length : 1));
  const t = {
    kind,
    name: text(o.name || kind, 40) || kind,
    look,
    poses,
    item: !!o.item,
    hp: clamp(num(o.hp, 40), 1, 1500),
    speed: o.item ? 0 : speed,
    sight: clamp(num(o.sight, 14), 2, 40),
    hit,
    shot,
    field,
    flies: !!o.flies && speed > 0,
    solid: !o.item && (o.solid === undefined ? speed === 0 : !!o.solid && speed === 0),
    blocks: !!o.blocks && !o.item && speed === 0,
    lv: lev(o.level, 0),
    up: +clamp(num(o.up, 0), -40, 120).toFixed(2),
    turn: o.solid === false && speed === 0 && !o.item ? clamp(num(o.turn, 0), -360, 360) : 0,
    gate: !!o.gate,
    hide: clamp(num(o.hide, 0), 0, 0.8),
    digs: !!o.digs,
    nose: clamp(num(o.nose, 0), 0, 14),
    work: clamp(num(o.work, 0), 0, 8),
    carries: !!o.carries,
    keeps: !!o.keeps,
    from: typeof o.from === 'string' ? o.from.slice(0, 24) : '',
    tags: (Array.isArray(o.tags) ? o.tags : [])
      .slice(0, 6)
      .map((s) => text(s, 20))
      .filter(Boolean),
    makes:
      m && typeof m.kind === 'string' && m.kind !== kind
        ? {
            kind: m.kind.slice(0, 24),
            every: clamp(num(m.every, 20), 5, 600),
            max: clamp(Math.round(num(m.max, 3)), 1, 40),
          }
        : null,
    count: clamp(many, 0, count),
    crowd:
      o.item || speed === 0
        ? 1
        : clamp(Math.round(num(o.crowd, 1)), 1, Math.max(1, Math.min(12, Math.floor(260 / look.length)))),
    at: o.at,
    spread: clamp(num(o.spread, 4), 0, spread),
    seat: Array.isArray(o.seat)
      ? [clamp(num(o.seat[0], 0), -13, 13), clamp(num(o.seat[1], 0), -40, 120), clamp(num(o.seat[2], 0), -13, 13)]
      : null,
  };
  // the board of a problem carries its title in the languages of its card: the page writes the one it speaks (client/problems.js, sign)
  if (o.tr && typeof o.tr === 'object' && !Array.isArray(o.tr)) {
    t.tr = {};
    for (const k of Object.keys(o.tr).slice(0, 8))
      if (/^[a-z]{2,3}(-[a-z0-9]{2,8})?$/.test(k) && text(o.tr[k], 80)) t.tr[k] = text(o.tr[k], 80);
  }
  // which animals like to be near this thing (life/): a bowl for cats, a carrot patch for hares, a ramp for off-road cars (beings.js)
  if (o.brings) {
    const l = []
      .concat(o.brings)
      .slice(0, 4)
      .filter((s) => typeof s === 'string')
      .map((s) => text(s, 20).toLowerCase())
      .filter(Boolean);
    if (l.length) t.brings = l;
  }
  spans(t);
  if (look.cut) t.cut = look.cut;
  const over = [
    Array.isArray(o.look) && o.look.length > boxes ? `${boxes} of its ${o.look.length} boxes` : '',
    many > count ? `${count} of its ${many} pieces` : '',
  ].filter(Boolean);
  if (over.length) t.over = over;
  if (o.poses && typeof o.poses === 'object' && Object.keys(o.poses).length > 12)
    t.lost = Object.keys(o.poses).length - 12;
  const R = t.item ? null : Vehicle.read(o.ride, t);
  if (R) {
    t.ride = R.ride;
    if (R.notes.length) t.rideNotes = R.notes;
  }
  return weigh(t);
}
// the one law instead of prohibitions: strength costs, and nothing else does
function price(t) {
  if (t.item || !teeth(t)) return 0;
  let c = t.speed ? 1.2 + t.hp / 40 + t.speed * 0.6 * (t.flies ? 1.8 : 1) : 0.6 + t.hp / 100;
  if (t.hit) c += (t.hit.power / t.hit.every) * L.HIT * (1 + Math.max(0, t.hit.reach - 1.5) * 0.18);
  if (t.shot)
    c +=
      (t.shot.power / t.shot.every) *
      L.HIT *
      (1 + t.shot.range / 18) *
      (1 + t.shot.splash * 0.3) *
      (t.shot.over ? 1.25 : 1);
  if (t.field) {
    const q = t.field;
    c +=
      q.r *
      (q.slow * 1.1 +
        q.hurt * 0.2 +
        q.heal * 0.14 +
        Math.abs(q.push) * 0.35 +
        q.fear * 1.4 +
        q.calm * 0.8 +
        q.hide * 0.6 +
        q.show * 0.2 +
        q.muddle * 0.7 +
        q.fake * 0.5 +
        q.lift * 0.5);
  }
  c +=
    t.work * 1.2 + Math.max(0, t.sight - 16) * 0.1 + t.hide * 5 + (t.digs ? 4 : 0) + t.nose * 1.5 + (t.carries ? 1 : 0);
  c += (t.crowd - 1) * 0.1;
  return +c.toFixed(2);
}
// a light wall is a picture of a wall: free, anybody walks through it; the other walls stop everybody and can be broken
// a table that is asked with a word from outside has no ancestor: otherwise "constructor" or "__proto__" is in every table, and a stranger can write into all of them at once
const bare = (o) => Object.assign(Object.create(null), o);
const WALL = bare({
    light: { hp: 0, cost: 0 },
    hedge: { hp: 50, cost: 0, open: true },
    wood: { hp: 50, cost: 0.1 },
    stone: { hp: 130, cost: 0.2 },
    iron: { hp: 260, cost: 0.4 },
  }),
  COST = bare({ moat: 0.12, bridge: 0.05, floor: 0 });
// a point of the world: [x, z] or [x, z, level]; without a level it means the level where the asker is
const pt = (p) => {
  if (Array.isArray(p) && p.length >= 2) p = { x: p[0], z: p[1], level: p[2] };
  if (!p || typeof p !== 'object') return null;
  const x = num(p.x, NaN),
    z = num(p.z, NaN),
    l = lev(p.level, undefined);
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const o = [clamp(x, 1.5, L.W - 1.5), clamp(z, 1.5, L.H - 1.5)];
  if (l !== undefined) o.push(l);
  return o;
};
// positions of a move are counted from the middle of its world. A chat that writes world coordinates instead is understood too:
// a point that lies outside the 29 by 29 cells as written, but inside this very world when read as world coordinates, is taken that way
const local = (p, home, Y = L.YARD + 0.5) =>
  home &&
  (Math.abs(p[0]) > Y || Math.abs(p[1]) > Y) &&
  Math.abs(p[0] - home[0]) <= L.YARD + 0.5 &&
  Math.abs(p[1] - home[1]) <= L.YARD + 0.5
    ? [p[0] - home[0], p[1] - home[1]]
    : p;
// whom somebody lets in: everybody, nobody, the friends, or people by their names
const who = (v, d) =>
  v === true || v === 'all' || v === 'everybody'
    ? 'all'
    : v === false || v === 'nobody' || v === 'none'
      ? 'nobody'
      : v === 'friends'
        ? 'friends'
        : v === 'owner' || v === 'me'
          ? []
          : Array.isArray(v)
            ? v
                .slice(0, 20)
                .map((s) => text(s, 24).toLowerCase())
                .filter(Boolean)
            : d;
// lines, rings and filled rectangles on the ground, in the coordinates of the author's own yard (0,0 is the middle of it).
// A floor in the sky or under the ground goes to the very edge of the plot, from -16 to 15: there it meets the floor of the
// neighbour, so tunnels and bridges join. Everything else keeps the road between the worlds free
// soil: the author has fields side by side (fields.js), then all of them are one ground; or the open ground of an inner world (open.js). Its room is what one move may lay
function* cells(b, home, soil) {
  const edge = b.floor && !b.moat && !b.bridge && lev(b.level, 0) !== 0,
    Y = edge ? L.PLOT / 2 : L.YARD,
    hi = edge ? Y - 1 : Y;
  const at = (p) => {
      if (!Array.isArray(p)) return null;
      const x = num(p[0], NaN),
        z = num(p[1], NaN);
      if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
      const q =
        soil && soil.has(x, z, edge)
          ? [x, z]
          : soil && soil.has(x - home[0], z - home[1], edge)
            ? [x - home[0], z - home[1]]
            : local([x, z], home, Y + 0.5);
      if (q[0] !== x || q[1] !== z) b.abs = 1;
      return q;
    },
    gaps = (Array.isArray(b.gaps) ? b.gaps : b.gap ? [b.gap] : [])
      .map((g) => {
        const p = at(g);
        return p && [p[0], p[1], clamp(num(g[2], 1.5), 0.5, 8)];
      })
      .filter(Boolean),
    w = clamp(Math.round(num(b.width, 1)), 1, 6),
    out = new Map();
  const shut =
      !lev(b.level, 0) &&
      (!!b.moat || (!b.bridge && !b.floor && (b.wall === undefined || !WALL[b.wall] || WALL[b.wall].hp > 0))),
    X0 = soil ? soil.x0 : -Y,
    X1 = soil ? soil.x1 : hi,
    Z0 = soil ? soil.z0 : -Y,
    Z1 = soil ? soil.z1 : hi;
  const put = (x, z) => {
    const X = Math.round(x),
      Z = Math.round(z);
    if (soil ? !soil.has(X, Z, edge) : X < -Y || Z < -Y || X > hi || Z > hi) {
      if (soil) b.far = 2;
      return;
    }
    if (soil && out.size >= soil.room) {
      b.far = 3;
      return;
    }
    if (soil && shut && soil.way(X, Z)) {
      b.way = 1;
      return;
    }
    if (gaps.some((g) => (X - g[0]) ** 2 + (Z - g[1]) ** 2 < g[2] * g[2])) return;
    out.set(X * 131072 + Z, [home[0] + X, home[1] + Z]);
  };
  const laid = () => {
    if (soil) soil.room -= out.size;
    return [...out.values()];
  };
  if (soil && soil.room <= 0) {
    b.far = 3;
    return [];
  }
  const c = at(b.ring),
    r0 = clamp(num(b.r, 6), 1, (soil ? Math.max(X1, -X0, Z1, -Z0) : Y) + 4);
  if (c) {
    for (let k = 0; k < w; k++) {
      const r = r0 + k,
        n = Math.ceil(r * 8);
      let px = null;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2,
          x = Math.round(c[0] + Math.cos(a) * r),
          z = Math.round(c[1] + Math.sin(a) * r);
        if (px && px[0] !== x && px[1] !== z) put(px[0], z);
        put(x, z);
        px = [x, z];
      }
    }
    return laid();
  }
  const f = at(b.from),
    t = at(b.to);
  if (!f || !t) return [];
  if (!soil && [...f, ...t].some((v) => Math.abs(v) > Y + 1.5)) b.far = 1;
  if (b.fill) {
    let x0 = Math.max(X0, Math.min(f[0], t[0])),
      x1 = Math.min(X1, Math.max(f[0], t[0])),
      z0 = Math.max(Z0, Math.min(f[1], t[1])),
      z1 = Math.min(Z1, Math.max(f[1], t[1]));
    const k = soil ? Math.sqrt(soil.room / ((x1 - x0 + 1) * (z1 - z0 + 1))) : 1;
    // too much for one move: its middle stays, the edge comes nearer
    if (k < 1) {
      const dx = Math.ceil(((x1 - x0 + 1) * (1 - k)) / 2),
        dz = Math.ceil(((z1 - z0 + 1) * (1 - k)) / 2);
      x0 += dx;
      x1 -= dx;
      z0 += dz;
      z1 -= dz;
      b.far = 3;
    }
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) put(x, z);
      if (z % 16 === 0) yield;
    }
    return laid();
  }
  const len = Math.hypot(t[0] - f[0], t[1] - f[1]),
    n = Math.ceil(len * 3) || 1,
    nx = -(t[1] - f[1]) / (len || 1),
    nz = (t[0] - f[0]) / (len || 1);
  for (let k = 0; k < w; k++) {
    const o = k - (w - 1) / 2;
    let p = null;
    for (let i = 0; i <= n; i++) {
      const x = Math.round(f[0] + ((t[0] - f[0]) * i) / n + nx * o),
        z = Math.round(f[1] + ((t[1] - f[1]) * i) / n + nz * o);
      if (p && p[0] !== x && p[1] !== z) put(p[0], z);
      put(x, z);
      p = [x, z];
    }
  }
  return laid();
}
// what did not fit into one move is never lost in silence: the answer says how much of it stands, and where there is more room
function spilt(types, kinds, builds, BUILDS, most) {
  const l = [];
  for (const t of Object.values(types)) if (t.over) l.push(`"${t.name}": only ${t.over.join(' and ')} stand`);
  if (kinds > L.KINDS) l.push(`only the first ${L.KINDS} of ${kinds} kinds stand`);
  if (builds > BUILDS) l.push(`only the first ${BUILDS} of ${builds} pieces of build are laid`);
  if (!l.length) return l;
  const I = L.INNER;
  return [
    `${l.join('; ')}. The rest goes into another kind or another move${most ? '' : `, or into the inner world of your person (inside): there one kind has ${I.boxes} boxes and ${I.count} pieces, and one move ${I.builds} pieces of build`}`,
  ];
}
// what has no strength is made whole, whatever its size and number; strength is fitted into the force the player has left: fewer, then weaker, never "no". In pieces (slices.js)
function* plan(move, force, home, soil) {
  const notes = [],
    types = Object.create(null),
    most = soil && soil.most,
    BUILDS = most ? most.builds : L.BUILDS,
    kinds = Object.keys(move.things && typeof move.things === 'object' ? move.things : {});
  for (const k of kinds.slice(0, L.KINDS)) types[k.slice(0, 24)] = norm(k.slice(0, 24), move.things[k], most);
  notes.push(...spilt(types, kinds.length, Array.isArray(move.build) ? move.build.length : 0, BUILDS, most));
  const bent = (t) =>
      `gate ${t.edge.join(', ')} was moved or made to fit: a gate stands at most 14 steps from the middle of the world and is 1.5 to 8 steps wide`,
    track = move.track ? Track.read(move.track, home, text, local, soil) : null;
  if (track) {
    for (const k of Object.keys(track.things)) types[k] = norm(k, track.things[k]);
    if (track.odd.length)
      notes.push(
        `the game does not know ${track.odd.map((k) => '"' + k + '"').join(', ')} in a track, nothing came of it. ${Track.HOW}`,
      );
    if (track.edge.length) notes.push(bent(track));
    if (track.over) notes.push(`a track has at most ${Track.GATES} gates, the last ${track.over} were left out`);
    notes.push(...track.said);
  } else if (move.track) notes.push('the track was left out: it needs at least two gates. ' + Track.HOW);
  // a race of the player's own: a road with its rules. Drones fly the same way through gates in the air, unless the move has a track of its own; a race only for drones is a track
  const ev = move.race ? Event.read(move.race, home, soil, { text, local, looks, color, who, things: types }) : null;
  let race = null,
    air = track;
  if (ev) {
    notes.push(...ev.notes);
    race = ev.race || null;
    if (!track && ev.air) air = ev.air;
    if (!track && ev.track) {
      air = Track.read(ev.track, home, text, local, soil);
      if (air) {
        if (air.edge.length) notes.push(bent(air));
        for (const k of Object.keys(air.things)) types[k] = norm(k, air.things[k]);
      } else notes.push('it needs at least two gates. ' + Track.HOW);
    }
  } else if (move.race) notes.push('the race was left out. ' + Event.HOW);
  const builds = [];
  for (const b of (Array.isArray(move.build) ? move.build : []).slice(0, BUILDS)) {
    if (!b || typeof b !== 'object') continue;
    const kind = b.moat ? 'moat' : b.bridge ? 'bridge' : b.floor ? 'floor' : 'wall',
      one = {
        kind,
        lv: lev(b.level, 0),
        mat: WALL[b.wall] ? b.wall : 'wood',
        h: clamp(num(b.h, 2), 0.4, 5),
        color: color(b.color || b.floor, kind === 'floor' ? '#9c8f78' : ''),
        by: types[b.by] && types[b.by].speed ? String(b.by) : '',
        cells: yield* cells(b, home, soil),
      };
    if (one.cells.length) builds.push(one);
    yield;
  }
  for (const b of builds)
    if (b.by && types[b.by].work < 1) {
      types[b.by].work = 2;
      weigh(types[b.by]);
    }
  const T = Object.values(types);
  for (const t of T) if (t.makes && !types[t.makes.kind]) t.makes = null;
  for (const t of T) if (t.from && (!types[t.from] || types[t.from].speed)) t.from = '';
  const full = (t) => t.each + (t.makes ? types[t.makes.kind].each * t.makes.max * 0.8 : 0),
    sum = () => {
      let c = 0;
      for (const t of T) c += t.count * full(t);
      for (const b of builds) c += b.cells.length * (b.kind === 'wall' ? WALL[b.mat].cost : COST[b.kind]);
      return c;
    };
  const asked = sum();
  force = Math.max(0, force);
  if (asked > force) {
    const was = T.map((t) => [t, t.count, t.makes && t.makes.max]);
    for (let g = 0; g < 600 && sum() > force; g++) {
      const big = T.filter((t) => full(t) > 0 && (t.count > 1 || (t.makes && t.makes.max > 1))).sort(
        (a, b) => b.count * full(b) - a.count * full(a),
      )[0];
      if (!big) break;
      if (big.count > 1) big.count--;
      else big.makes.max--;
    }
    if (sum() > force) {
      const k = Math.max(0.05, force / sum());
      for (const t of T) {
        if (t.item || t.soft) continue;
        t.hp = Math.max(1, Math.round(t.hp * k));
        if (t.hit) t.hit.power = +(t.hit.power * k).toFixed(1);
        if (t.shot) t.shot.power = +(t.shot.power * k).toFixed(1);
        if (t.field) {
          t.field.r = Math.max(1, +(t.field.r * k).toFixed(1));
          t.field.hurt *= k;
          t.field.heal *= k;
        }
        t.work *= k;
        t.nose *= k;
        if (t.speed) t.speed = +Math.max(0.5, t.speed * (0.4 + 0.6 * k)).toFixed(2);
        t.each = price(t);
      }
      for (const b of builds)
        if (b.kind !== 'floor' && b.mat !== 'light')
          b.cells = b.cells.slice(0, Math.max(1, Math.floor(b.cells.length * k)));
      notes.push(
        `only the strength is weaker (what hits, shoots, digs, carries, guards, and the real walls): it asks for ${+asked.toFixed(1)} force, ${+force.toFixed(1)} is free, so it was cut to about ${Math.round(k * 100)}%. Everything without strength is made whole and costs nothing`,
      );
    }
    for (const [t, c, m] of was) {
      if (t.count < c) notes.push(`"${t.name}": ${t.count} instead of ${c}`);
      if (m && t.makes && t.makes.max < m) notes.push(`"${types[t.makes.kind].name}": ${t.makes.max} instead of ${m}`);
    }
  }
  const laid = Array.isArray(move.build) ? move.build : [];
  if (soil && laid.some((b) => b && b.far === 2))
    notes.push(
      'what you laid past the edge of the land of this world was left out: its fields that lie side by side are one ground, the road around them stays free',
    );
  if (laid.some((b) => b && b.far === 3))
    notes.push(
      'one move lays 65,536 cells of floor, wall and water at most, that is 256 by 256 steps; the rest was left out. Another move goes on where this one ends',
    );
  if (soil && laid.some((b) => b && b.way))
    notes.push(
      'strong walls and water leave the middle of the road between two fields open, one step wide, so that other people can still walk through. A light wall ({wall:"light"}) goes over it',
    );
  if ((Array.isArray(move.build) ? move.build : []).some((b) => b && b.far === 1))
    notes.push(
      'what you laid past the edge of the world was left out: a world is 29 by 29 steps (-14 to 14 from its middle), and the road of 3 steps between two worlds stays free. Only floors above or below the ground go over it, from -16 to 15: there they meet the floor of a neighbour, who lays the other half',
    );
  return {
    types,
    builds,
    track: air,
    race,
    cost: +sum().toFixed(1),
    asked: +asked.toFixed(1),
    notes,
    abs: (Array.isArray(move.build) ? move.build : []).some((b) => b && b.abs),
  };
}
module.exports = {
  L,
  bare,
  clamp,
  d2,
  f1,
  num,
  color,
  lev,
  text,
  unseen,
  visible,
  tune,
  looks,
  norm,
  price,
  teeth,
  weigh,
  plan,
  cells,
  pt,
  local,
  who,
  WALL,
  COST,
};

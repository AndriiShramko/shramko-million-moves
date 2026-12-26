// A move of a player becomes a part of the world: its text is read in the cage (read), checked, fitted and paid for (make), or only tried (rehearse). These are methods of World (world.js).
'use strict';
const { L, f1, plan, text } = require('../laws.js'),
  { HOW } = require('../track.js'),
  { under } = require('../event.js'),
  { official, notOurs, A_PLAYER } = require('../bin.js'),
  { Cage, plain } = require('../cage.js'),
  { held } = require('../stock.js'),
  { drain } = require('../slices.js'),
  { open } = require('../sleep.js'),
  { rules } = require('../lands.js'),
  Sky = require('../sky.js'),
  Town = require('../town.js'),
  Heirs = require('../heirs.js'),
  Splat = require('../splat.js'),
  Beyond = require('../beyond.js'),
  Models = require('../models.js'),
  { W, base, blockOf, xOf, zOf, FAR } = require('../cells.js');
// A cage that has died is filled anew with all moves of its player, and the world waits for it: so many milliseconds for all of them together. A move alone may
// take 300, and somebody has hundreds of them
const WAKE = 800;
// The stages of make(). J is the job: the player p, the text, what was asked (o) and what the stages before have found out. What a stage returns
// is why the move can not be made, in words for the player; nothing in the world has changed then.
// where: which move goes (old), in whose world (host, into) and on which field it stands (fd, home, r), and how much force is left for it
function where(world, J) {
  const { p, o } = J;
  const old = o.replace ? world.moves.get(String(o.replace)) : null;
  if (o.replace && (!old || old.p !== p.id))
    return 'You have no move ' + text(o.replace, 12) + '. Your moves are listed by look.';
  // an inner world has one owner, and whatever is built in it is built in the world of that owner
  const at = world.id
      ? world.players.get(world.id)
      : o.in !== undefined && o.in !== ''
        ? world.players.get(o.in) || world.who(o.in)
        : old && old.in
          ? world.players.get(old.in)
          : p,
    host = world.homeOf(at) ? at : null,
    into = host && host !== p ? host.id : '';
  if (!host) return 'There is no world of ' + text(o.in, 24) + '. The names are listed by look.';
  if (into && !o.built && !o.dry && !world.may(p.id, 'build', into))
    return `The rules of the world of ${JSON.stringify(host.name)} do not let you build there. Ask the owner with do {"tell":{"to":${JSON.stringify(host.name)},"text":"..."}}, or build at home.`;
  const fl = world.id
    ? null
    : o.fd !== undefined
      ? world.acres.get(o.fd) || null
      : o.field !== undefined && o.field !== ''
        ? world.field(host, o.field)
        : old && old.fd && (old.in || old.p) === host.id
          ? world.acres.get(old.fd) || null
          : null;
  if (fl === undefined)
    return `There is no field ${text(o.field, 12)} in ${into ? 'the world of ' + host.name : 'your world'}. It has ${['the home (1)', ...(host.fields || []).map((f) => 'field ' + f.no)].join(', ')}.${into ? '' : ' How they get one more, and what it costs: GET field.'}`;
  const fd = fl ? fl.id : '',
    home = world.mid(host, fd),
    r = fd ? world.regAt(home[0], home[1]) : world.homeOf(host),
    left = o.given || p.force - world.used(p) + (old ? old.cost : 0);
  Object.assign(J, { old, host, into, fd, home, r, left });
  return '';
}
// a world on another server belongs to the whole inner world, so only its owner says it: whoever may build there could otherwise put a page of their own
// before every visitor
function beyond(world, p, o) {
  if (o === undefined || o === null) return { elsewhere: null, notes: [] };
  if (!world.id)
    return {
      elsewhere: null,
      notes: [
        'elsewhere works only in the inner world of a player, so it was left out here. The way in: the tool inside',
      ],
    };
  return p.id === world.id
    ? Beyond.read(o)
    : {
        elsewhere: null,
        notes: ['only the owner of an inner world says that it runs elsewhere, so it was left out here'],
      };
}
// weighed: the plan of the move (made), its kinds (T), the ground it may use (soil) and the laws it brings (R)
function* weighed(world, J) {
  const { p, o, data, old, host, into, home, r, left } = J;
  const noRace = world.id && data.race;
  if (noRace) delete data.race;
  const soil = world.soil(host, r, o.id ? o.on || [] : undefined),
    made = yield* plan(data, o.dry ? Math.max(left, p.force) : left, home, soil),
    T = Object.values(made.types),
    kids = new Set(T.filter((t) => t.makes).map((t) => t.makes.kind));
  if (noRace)
    made.notes.push(
      'a race of cars stands only on the common land, so it was left out here. A track for drones stands here too',
    );
  for (const t of T) if (kids.has(t.kind) && !(data.things[t.kind] || {}).count) t.count = 0;
  const thinks = new Set(Array.isArray(data.__thinks) ? data.__thinks : []);
  for (const t of T) {
    t.thinks = thinks.has(t.kind);
    t.dyn = t.speed > 0 || t.item || t.thinks;
  }
  if (made.asked > 0 && left < 2 && !o.dry)
    return `All your force is in use (${p.force}), and this move asks for strength. Everything without strength is free and has no limit of force: take hit, shot, digs, carries, keeps, work, gate, blocks, hide, the fields and the strong walls out of the move, or replace or remove one of your moves.`;
  const R = into ? null : rules(data.rules, data.__on, home, world.id ? soil : null);
  const sky = ((data.rules || {}).feel || {}).sky;
  if (sky)
    made.notes.push(
      ...(world.id
        ? Sky.read(sky).notes
        : ['a sky of its own has only an inner world (inside), here feel.light tints it']),
    );
  if (data.town && !world.id)
    made.notes.push(
      'a town stands only in the inner world of a player, so it was left out here. The way in: the tool inside',
    );
  const laid = world.id ? Town.read(data.town, home) : { town: null, notes: [] };
  made.notes.push(...laid.notes);
  if (laid.town && !Town.room(world, laid.town, old))
    return 'The towns of this inner world are too big together. It is the size of the machine, not a rule of the game: remove one, or draw this one with fewer corners.';
  if (data.splat && !world.id)
    made.notes.push(
      'a real place (splat) stands only in the inner world of a player, so it was left out here. The way in: the tool inside',
    );
  const scan = world.id ? Splat.read(data.splat, home) : { splat: null, notes: [] };
  const skins = dressed(world, J, made);
  if (typeof skins === 'string') return skins;
  const far = beyond(world, p, data.elsewhere);
  made.notes.push(...scan.notes, ...far.notes);
  const some = T.length || made.builds.length || R || made.race || made.track;
  if (!some && !laid.town && !scan.splat && !far.elsewhere)
    return data.track
      ? 'The track needs at least two gates. ' + HOW
      : far.notes[0] ||
          scan.notes[0] ||
          laid.notes[0] ||
          'The move has nothing in it. Add things: { kind: { name, look, ... } }, build: [ ... ], track: { ... }, race: { ... } or rules: { ... }.';
  const sign =
    R && !p.npc && !(world.folk.owner && world.folk.owner(p)) && official(R.name || data.name)
      ? text(R.name || data.name, 40)
      : '';
  if (sign) {
    if (!o.built) return `The name of the world: ${notOurs(sign)}`;
    R.name = sign + A_PLAYER;
  }
  Object.assign(J, { soil, made, T, R, town: laid.town, splat: scan.splat, elsewhere: far.elsewhere, models: skins });
  return '';
}
// the real models of a move (models.js): a Map, null when it has none, or a sentence that says why the move can not be made
function dressed(world, { data, old }, made) {
  if (!world.id) {
    if (data.models)
      made.notes.push(
        'models stand only in the inner world of a player, so things are their boxes here. The way in: the tool inside',
      );
    return null;
  }
  const { models, notes } = Models.read(data.models);
  made.notes.push(...notes, ...Models.wear(data.things, made.types, models));
  return (models && Models.room(world, models, old)) || models;
}
// what the ground of a move weighs in an inner world, laid or still to be laid by its workers
function* weight(builds) {
  const l = new Map();
  let n = 0;
  for (const b of builds)
    for (let i = 0; i < b.cells.length; i++) {
      const [x, z] = b.cells[i],
        k = blockOf(base(b.lv) + z * W + x);
      l.set(k, (l.get(k) || 0) + 1);
      if (i % 8000 === 7999) yield;
    }
  for (const c of l.values()) n += Math.max(L.GROUND.piece, c);
  return n;
}
// is there room for that ground. What stood here a moment ago, or before the server was started, stays (o.stood)
function grounded(world, { p, o, old, ground }) {
  const gone = (old && old.ground) || 0;
  // before anything is added up over all moves: at the start of the server this is asked for each of them
  if (!ground || o.stood || ground <= gone) return '';
  const { world: ONE, all: ALL, piece } = L.GROUND,
    here = world.laid() - gone,
    { turns } = world.spaces,
    laid = turns.laid(p, 'laid', ALL),
    most = world.folk.stock.share(p.id, ONE, laid, ALL),
    size = `This move needs ${ground} cells of floors, walls and water (of every piece of land of 32 by 32 steps that it touches at least ${piece} count)`,
    why = 'It is the size of the machine, not a rule of the game.';
  if (here + ground > most)
    return `${size}, and this inner world has room for ${Math.max(0, most - here)} more: it carries ${most}${most < ONE ? ` in the first ${L.YOUNG.days} days of its owner, because more than half of the room for everybody is taken` : ''}, and ${here} are laid. ${why} Lay it smaller or in one piece, or first remove ground that is not needed any more.`;
  const rest = ALL - laid + gone;
  if (ground <= rest && !o.dry) turns.dig(p, world.id, ground - gone, 'laid', ALL);
  if (ground > rest)
    return `${size}, and all inner worlds together have room for ${Math.max(0, rest)} more now. ${why} All that stands stays. Lay it smaller, or build without big floors for now and try again another day; a wish (wish) tells the makers of the game that more is needed.`;
  return '';
}
const thinkers = (bk, old) => [...bk.units].filter((u) => u.T.thinks && u.m !== (old && old.id)).length;
const drawn = (l) => l.reduce((n, [t, many]) => n + t.look.length * (t.crowd || 1) * many, 0);
// carried: is there room for it in the memory of the server
function* carried(world, J) {
  const { p, o, made, old, T } = J;
  const count = T.reduce((n, t) => n + t.count, 0),
    alive = T.reduce((n, t) => n + (t.dyn ? t.count : 0), 0);
  const bk = world.book(p.id);
  let mine = bk.units.size,
    live = bk.alive;
  if (old)
    for (const u of old.us) {
      mine--;
      if (u.live) live--;
    }
  const all = world.crowd(),
    boxes = world.id ? L.INNER.boxes : L.BOXES;
  if (all + count > L.MAX_THINGS && !o.stood)
    return `The memory of the server is full: it holds ${all} things of all players that are awake now. It is the size of the machine, not a rule of the game. Try again later, or draw many small parts as boxes of one thing (a thing holds ${boxes} boxes).`;
  const room = world.bounds(p);
  if (mine + count > room.things)
    return `The server carries ${room.things} things of one player (you have ${mine}, this move adds ${count}). It is the size of the machine, not a rule of the game; ${room.things < L.FIELD.total ? `every new field brings room for ${L.FIELD.things} more, up to ${L.FIELD.total}, and in the inner world of your person (inside) ${L.INNER.things} have room at once` : 'more than that it does not carry for one person in one place'}. Draw many small parts as boxes of one thing (a thing holds ${boxes} boxes), or remove an old move. ${world.id ? 'Houses, roads and trees of a town cost no things at all: the word town.' : ''}`.trim();
  if (world.id && !o.stood) {
    const n =
      drawn(T.map((t) => [t, t.count])) +
      drawn([...bk.units].map((u) => [u.T, u.m && u.m !== (old && old.id) ? 1 : 0]));
    if (n > L.INNER.drawn)
      return `The page of a visitor draws every box of every thing, and in an inner world the things of one player may have ${L.INNER.drawn} boxes together. With this move it would be ${n}. It is for the sake of weak graphics cards. Fewer boxes in the kinds that stand there many times, or fewer of them; houses and trees of a town cost no boxes.`;
  }
  if (alive && live + alive > room.alive)
    return `The server moves ${room.alive} things of one player at once: those that walk, fly, think or can be carried (you have ${live}, this move adds ${alive}). Things that stand still and do not think can be ${room.things}. For a big herd write crowd: 12 in a kind: one thing is drawn as twelve.${world.id ? '' : ` In the inner world of your person (inside) ${L.INNER.moving} move.`}`;
  const minds = room.thinking && thinkers(bk, old) + T.reduce((n, t) => n + (t.thinks ? t.count : 0), 0);
  if (minds > room.thinking && T.some((t) => t.thinks))
    return `In an inner world ${room.thinking} things of one player think, and with this move it would be ${minds}. It is the time of the machine, not a rule of the game. One of them can lead the others: lead in the answer of its think changes how up to 40 look, and crowd: 12 draws one as twelve. People who only walk about in a town are free: walks in the word town.`;
  if (made.race && !(old && old.race) && [...bk.moves].filter((q) => q.race).length >= L.RACES)
    return `The server carries ${L.RACES} races of one player, and that many stand already. Change one of them with make?replace=…, or remove one that nobody rides any more.`;
  J.size = o.stood
    ? o.size || 0
    : Buffer.byteLength(J.code) + Buffer.byteLength(o.data ? JSON.stringify(o.data) : world.read1);
  J.held = held(J.code, made.types, count);
  const { turns } = world.spaces || {},
    awake = L.HELD.awake;
  if (!o.stood) {
    const heavy = world.folk.stock.refuse(
      p.id,
      J.size,
      old,
      J.held,
      world.id ? turns.laid(p, 'held', awake) : undefined,
    );
    if (heavy) return heavy;
  }
  J.count = count;
  J.ground = world.id ? yield* weight(made.builds) : 0;
  const no = grounded(world, J);
  if (!no && world.id && !o.stood && !o.dry) turns.dig(p, world.id, J.held - ((old && old.held) || 0), 'held', awake);
  return no;
}
// the player hears when a table of best times begins anew
function newTimes({ old, made }) {
  // the times belong to the gates: a wider gate makes another lap, and a chat has to know that before it promises anything about records
  if (old && old.track && made.track && old.track.sig !== made.track.sig)
    made.notes.push(
      'the gates are not the same as before, so the table of the best laps of this track begins anew. With exactly the old gates the old times are back',
    );
  if (old && old.race && made.race && old.race.sig && made.race.sig && old.race.sig !== made.race.sig)
    made.notes.push(
      'the road or the vehicle is not the same as before, so the table of the best times of this race begins anew. With exactly the old ones the old times are back',
    );
}
function* layCells(J) {
  const { o, old, made, soil, r } = J;
  // the cells of a build are kept as places inside the plot, two bytes each
  const ox = r.px * L.PLOT,
    oz = r.pz * L.PLOT,
    had = new Set();
  if (old && old.reg === r && !!old.soil === !!soil)
    for (const b of old.builds)
      b.cells.forEach((e, i) => {
        if (!b.by || b.done.has(i)) had.add(b.kind + e);
      });
  let todo = 0;
  for (const [n, b] of made.builds.entries()) {
    const from = b.cells,
      l = (b.cells = new (soil ? Int32Array : Uint16Array)(from.length));
    for (let i = 0; i < l.length; i++) {
      const x = from[i][0] - ox,
        z = from[i][1] - oz;
      l[i] = soil ? ((z + FAR) << 14) | (x + FAR) : (z << 5) | x;
      if (i % 8000 === 7999) yield;
    }
    yield;
    if (!b.by) continue;
    b.done = new Set();
    b.taken = new Map();
    const left = open(o.todo, b, n); // what the workers had not laid when the place fell asleep
    b.cells.forEach((e, i) => {
      if ((o.built && !left.has(i)) || had.has(b.kind + e)) b.done.add(i);
      else todo++;
    });
  }
  Object.assign(J, { ox, oz, todo });
}
// the old move goes: what lies in its things, who rides them and what they remember is kept for the new ones
function oldGoes(world, J) {
  const { p, old } = J;
  // treasures kept inside the things of the old move wait and go into the new things of the same kind
  const kept = [];
  if (old)
    for (const u of old.us)
      if (u.hides)
        for (const pid of [...u.hides]) {
          const q = world.players.get(pid),
            K = q.treasure;
          kept.push([q, u.T.kind]);
          K.x = u.x;
          K.z = u.z;
          K.in = 0;
          world.post(q);
        }
  let mems = null;
  if (old) {
    const c = world.cages.get(p.id),
      ids = [...old.us].filter((u) => u.T.thinks && !u.born && u.kn !== undefined);
    if (c && !c.dead && ids.length)
      try {
        const r = JSON.parse(c.call('__mems', JSON.stringify(ids.map((u) => u.id)), 30));
        mems = {};
        for (const u of ids) if (r[u.id]) mems[u.T.kind + '#' + u.kn] = r[u.id];
      } catch (e) {
        mems = null;
      }
  }
  const sat = [];
  if (old)
    for (const h of world.riding) {
      const r = h.ride ? world.units.get(h.ride) : null;
      if (r && r.m === old.id && r.kn !== undefined) sat.push([h, r.T.kind, r.kn]);
    }
  const drove = old && world.rides ? world.rides.taken(old.us) : [];
  if (old) {
    world.hold = (world.hold || 0) + 1;
    try {
      world.remove(old.id, true);
    } finally {
      world.hold--;
    }
  } // the floor of the new move is laid first, then treasures are checked
  Object.assign(J, { kept, mems, sat, drove });
}
function moveOf(world, J) {
  const { p, code, o, id, data, old, into, fd, home, r, left, soil, made, T, R, count, ox, oz, todo } = J;
  return {
    id,
    ord: old ? old.ord : o.ord || ++world.folk.ord,
    was: (old && old.id !== id ? Heirs.after(old, id) : (old && old.was) || o.was) || undefined,
    reg: r,
    ox,
    oz,
    us: new Set(),
    soil,
    on: soil ? soil.on : undefined,
    over: null,
    json: o.data ? '' : world.read1,
    p: p.id,
    w: world.id || undefined,
    in: into,
    fd,
    rules: R,
    problem: /^r\d{1,9}$/.test(data.problem || '') ? data.problem : undefined,
    name: text(data.name, 60) || 'A move',
    say: text(data.say, 140),
    words: text(o.words || data.words, 300),
    code,
    cost: made.cost,
    given: left,
    at: o.at || world.now(),
    abs: made.abs ? 1 : 0,
    track: made.track,
    race: made.race || undefined,
    town: J.town || undefined,
    splat: J.splat || undefined,
    // the heights that were measured stay with a scene that lies as before (settle, splat.js)
    earth: J.splat ? o.earth || (old && old.earth) || undefined : undefined,
    elsewhere: J.elsewhere || undefined,
    models: J.models || undefined,
    types: made.types,
    builds: made.builds,
    todo,
    notes: made.notes,
    units: count,
    ground: J.ground,
    bed: o.bed, // how its things stood before the place fell asleep (sleep.js), until they stand
    size: J.size, // of its text, for the stock
    held: J.held, // and in the memory
    err: '',
    rev: old ? (old.rev || 1) + 1 : 1,
    cut: Array.isArray(o.cut) && o.cut.length ? o.cut.slice(0, 200) : undefined,
    tints: Array.isArray(o.tints) && o.tints.length ? o.tints.slice(0, 200) : undefined,
  };
}
// floors and walls first, then the things
function* stand(world, J, m) {
  const { p, id, old, r, soil, made, T } = J;
  // a move sent anew keeps its place in the order: the floors of the later ones stay on top
  world.moves.set(id, m);
  Heirs.enter(world, m);
  if (world.id) Splat.settle(world);
  world.folk.stands.set(id, world.id);
  world.folk.stock.add(m, world.id);
  if (m.race) {
    m.race.id = 'g' + m.ord;
    world.races.set(m.race.id, m);
  }
  if (old && old.id !== id && world.folk.newer) world.folk.newer(p.id, old.id, id);
  world.enlist(r, m);
  if (soil) {
    const l = new Set();
    for (const b of m.builds)
      b.cells.forEach((e) => {
        const c = world.cellAt(m, e, 0);
        l.add((zOf(c) >> 5) * L.SIDE + (xOf(c) >> 5));
      });
    for (const [x, z] of under(m.race)) l.add((z >> 5) * L.SIDE + (x >> 5));
    world.reaches(
      m,
      [...l].map((k) => world.reg1(k)).filter((q) => soil.k.has(q.k)),
    );
  }
  {
    const c = world.cages.get(p.id);
    if (c) c.rest = 0;
  }
  yield* world.building(m);
  if (old) for (const o of world.tied([r, ...(m.over || [])])) if (o.ord > m.ord) world.build(o);
  if (world.id) for (const q of world.here.keys()) world.ashore(world.body(world.players.get(q)));
  {
    const gaps = made.builds.reduce((n, b) => n + (b.left || 0), 0);
    if (gaps)
      made.notes.push(
        `${gaps} cell${gaps > 1 ? 's' : ''} of the hedge ${gaps > 1 ? 'were' : 'was'} left open: a free wall never cuts a place off from the stairs in the middle of the world, so there is a way in. For a place that is closed all around use wood, stone or iron walls (they cost force)`,
      );
  }
  for (const t of T) {
    t.move = id;
    world.def(t);
  }
  for (const t of T.filter((q) => !q.from)) yield* world.placing(m, t, p);
  for (const t of T.filter((q) => q.from)) yield* world.placing(m, t, p);
  if (soil)
    world.reaches(
      m,
      [...m.us]
        .map((u) => u.home0)
        .concat([...m.us].filter((u) => u.reg).map((u) => u.reg.k))
        .map((k) => world.regs.get(k))
        .filter((q) => q && soil.k.has(q.k)),
    );
}
// riders, drivers and treasures come back to the new things of the same kind and number
function seatedAgain(world, J, m) {
  const { sat, kept, drove } = J;
  for (const [h, kind, kn] of sat) {
    const r = [...m.us].find((e) => e.T.kind === kind && e.kn === kn);
    if (r && !h.out) h.ride = r.id;
  }
  if (drove.length) world.rides.handOver(drove, [...m.us]);
  for (const [q, kind] of kept) {
    const l = [...m.us].filter((u) => !u.T.item),
      u = l.find((e) => e.T.kind === kind) || l.find((e) => e.T.keeps);
    if (u) {
      q.treasure.in = u.id;
      world.post(q);
    } else world.surface(q, 'the thing that kept it was changed');
  }
}
// and so does what the things remembered, after the trial of the new move
function remember(world, J, m) {
  const { p, mems } = J;
  if (mems) {
    const back = {};
    for (const u of m.us)
      if (u.kn !== undefined && !u.born && mems[u.T.kind + '#' + u.kn]) back[u.id] = mems[u.T.kind + '#' + u.kn];
    const c = world.cages.get(p.id);
    if (c && !c.dead && Object.keys(back).length)
      try {
        c.call('__setmems', JSON.stringify(back), 30);
      } catch (e) {
        void e;
      }
  }
}
// everybody who has to know it: the laws, the owner of the place, the pages that look at it, the news
function tellAll(world, J, m) {
  const { p, o, id, old, host, into, home, r, R } = J;
  if (R || (old && old.rules)) world.relaw(p.id);
  if (into && !o.quiet) {
    world.event(into, 'build', world.body(p), { what: m.name });
    world.write(host, 'guest_move', { who: p.name, what: m.name, m: id });
  }
  world.vet(r);
  world.stir(r, true);
  if (!o.data) world.dirty(m);
  if (!o.quiet) world.wake(r);
  if (!o.quiet)
    world.news(old ? 'change' : 'make', {
      p: p.id,
      who: p.name,
      what: m.name,
      say: m.say,
      m: id,
      x: home[0],
      z: home[1],
      to: into ? host.name : '',
      prob: m.problem || undefined,
    });
}
const Make = {
  // ---------- moves: somebody's words turned into things ----------
  cage(pid) {
    const c = this.cages.get(pid);
    if (c && !c.dead) {
      c.use = this.tick;
      return c;
    }
    return drain(this.caging(pid));
  },
  // a new cage reads all moves of the player, one after the other
  *caging(pid) {
    const c = new Cage();
    c.use = this.tick;
    this.cages.set(pid, c);
    const b = this.book(pid),
      s = b.nap;
    b.nap = null;
    let left = WAKE;
    for (const m of this.mine(pid)) {
      if (!m.code) continue;
      const from = performance.now();
      try {
        if (left <= 0)
          throw new Error(
            'its think sleeps: to read all moves of this player takes too long. Make their code do less, or remove some',
          );
        c.run(wrap(m.id, m.code), Math.min(400, Math.ceil(left)));
      } catch (e) {
        m.err = text(e.message, 160);
      }
      left -= performance.now() - from;
      yield;
    }
    // the player was away and the cage was put away too: what the things remember comes back
    if (s) {
      c.rest = s.rest;
      c.hits = s.hits;
      if (s.mems)
        try {
          c.call('__setmems', s.mems, 200);
        } catch (e) {
          void e;
        }
    }
    return c;
  },
  forget(pid, id) {
    const c = this.cages.get(pid);
    if (c && !c.dead)
      try {
        c.call('__drop', id, 20);
      } catch (e) {
        void e;
      }
  },
  // reads a move inside the cage: plain data comes out as JSON text, the manners (think) stay in the cage
  read(pid, id, code, slow) {
    const c = this.cage(pid);
    c.run(wrap(id, code), slow || 300);
    const j = c.call('__json', id, 100);
    const most = this.id ? L.INNER.json : L.JSON;
    if (typeof j !== 'string' || j.length > most)
      throw new Error(
        `what this code gives is too big: ${String(j).length} signs of plain data, and one move carries ${most}. Make two moves of it${this.id ? '' : ', or build in the inner world of your person (inside), where one carries ' + L.INNER.json}`,
      );
    this.read1 = j;
    return plain(j);
  },
  make(p, code, o) {
    return drain(this.making(p, code, o));
  },
  // the same in pieces (slices.js), for a place that nobody sees yet
  *making(p, code, o = {}) {
    code = String(code || '').trim();
    const longest = this.id ? L.INNER.code : L.CODE;
    if (code.length > longest)
      return {
        error: `The move is longer than ${longest} characters. Split it into two moves, or draw with small helper functions.${this.id ? '' : ` In the inner world of your person (inside) one move has ${L.INNER.code}.`}`,
      };
    const id = o.id || 'm' + this.folk.nid++;
    let data;
    if (p.froze > 5) return { error: 'Your moves froze the world too many times. No new moves from this player.' };
    // a saved move comes with its data and needs no cage until its things think
    if (!o.quiet) this.touch(p);
    try {
      data = o.data || this.read(p.id, id, code, o.built || o.quiet ? 3000 : 0);
    } catch (e) {
      if (e.froze) p.froze = (p.froze || 0) + 1;
      this.forget(p.id, id);
      return {
        error:
          'The move did not run: ' +
          text(e.message, 200) +
          '. ' +
          (/is not defined|not a function/.test(e.message)
            ? 'Only plain JavaScript and the helpers of the rules exist here: no Function, eval, require, timers or network.'
            : /too big/.test(e.message)
              ? ''
              : 'The whole body must be ONE JavaScript object in round brackets: ({ name, say, things: {...}, build: [...] })'),
      };
    }
    yield;
    const J = { p, code, o, id, data },
      no = where(this, J) || (yield* weighed(this, J)) || (yield* carried(this, J));
    if (no) {
      this.forget(p.id, id);
      return { error: no };
    }
    newTimes(J);
    const { made, T, R } = J;
    if (o.dry) {
      this.forget(p.id, id);
      return {
        dry: true,
        made,
        left: Math.max(0, Math.round(J.left)),
        shut: J.into && !this.may(p.id, 'build', J.into) ? J.host.name : '',
      };
    }
    yield;
    yield* layCells(J);
    yield;
    oldGoes(this, J);
    const m = moveOf(this, J);
    yield* stand(this, J, m);
    delete m.bed;
    seatedAgain(this, J, m);
    tellAll(this, J, m);
    const bad = o.data ? [] : this.trial(p, m);
    if (!o.data && code && (T.some((t) => t.thinks) || (R && R.on))) this.afresh(p.id, m);
    remember(this, J, m);
    return { move: m, notes: made.notes, left: Math.round(p.force - this.used(p)), bad };
  },
  // the ground that is laid here, in cells as they are counted for the ceiling (L.GROUND)
  laid() {
    let n = 0;
    for (const m of this.moves.values()) n += m.ground;
    return n;
  },
  // the memory that its moves take, as it is counted for the ceiling (L.HELD)
  held() {
    let n = 0;
    for (const m of this.moves.values()) n += m.held || 0;
    return n;
  },
  trial(p, m) {
    // every kind thinks once right away, so that its author hears about mistakes at once
    const bad = [],
      seen = new Set();
    for (const u of m.us) {
      if (seen.has(u.T.kind) || u.T.item || !u.T.thinks) continue;
      seen.add(u.T.kind);
      const r = this.ask(p.id, [u], true);
      if (r && r[0] && r[0].error) bad.push(u.T.kind + ': ' + text(r[0].error, 160));
      const c = this.cages.get(p.id);
      if (c && !c.dead)
        try {
          c.call('__gone', u.id, 5);
        } catch (e) {
          void e;
        }
    }
    return bad.concat(this.rehearse(p, m));
  },
  // the trial wrote into the variables of the move (a made-up visitor was counted, a score began at nothing): the code is read once more, so that the first real step finds them new
  afresh(pid, m) {
    const c = this.cages.get(pid);
    if (c && !c.dead)
      try {
        c.run(wrap(m.id, m.code), 400);
      } catch (e) {
        m.err = text(e.message, 160);
      }
  },
  // where the laws of a world send people: a door that leads nowhere is said at once, and not only when somebody stands before it
  leads(p, m, all, bad) {
    for (const to of new Set(all.map((a) => a && a.put).filter((to) => typeof to === 'string'))) {
      if (to === 'inside' && this.id)
        bad.add("rules.on: put: 'inside' is a door on the home land, and this move stands inside already");
      else if (to === 'inside')
        m.notes.push(
          `put: 'inside' is the door into the inner world of your person. ${p.lets === 'all' ? 'Every player goes through' : p.lets === 'friends' ? 'Friends go through' : 'Now only your person goes through; inside with act "let" opens it for others, only when your person says so'}`,
        );
      else if (!this.who(to))
        bad.add(
          `rules.on: put: ${JSON.stringify(text(to, 24))} leads nowhere: there is no player with this name. A name of a player, 'inside' or [x, z, level]`,
        );
    }
  },
  rehearse(p, m) {
    // the rules hear one made-up visit right away, for the same reason
    if (!m.rules || !m.rules.on) return [];
    const c = this.cage(p.id),
      bad = new Set(),
      e = {
        who: 'Visitor',
        id: 0,
        thing: 'Visitor',
        person: true,
        friend: false,
        own: false,
        carrying: false,
        x: 0,
        z: 13,
      },
      l = [{ type: 'enter' }, { type: 'say', text: 'hello' }, { type: 'leave' }].concat(
        m.rules.zones.slice(0, 4).map((z) => ({ type: 'zone', zone: z.name })),
      );
    try {
      const r = plain(
        c.call(
          '__think',
          JSON.stringify({
            world: { t: f1(this.t), night: this.night, coins: p.coins, here: [] },
            things: [],
            calls: l.map((q) => ({ m: m.id, k: '@on', i: '@try', r: 7, w: {}, s: [], me: Object.assign({}, e, q) })),
          }),
          150,
        ),
      );
      for (const a of r) if (a && a.error) bad.add('rules.on: ' + text(a.error, 160));
      this.leads(p, m, r.flat(), bad);
      c.call('__gone', '@try', 20);
    } catch (x) {
      bad.add('rules.on: ' + text(x.message, 160));
      this.stumble(c, p, x);
    }
    return [...bad];
  },
};
// the author's text goes into the cage as one value; data comes out as JSON, functions stay inside under the id of the move
// a move may be read many times (after its trial, when its world wakes, after a new version of the server): what it draws by chance outside think must be the same each time,
// so the chance begins from the number of the move while the code is read, and from a new number after it
function wrap(id, code) {
  const k = JSON.stringify(String(id));
  let n = 2166136261;
  for (const c of String(id)) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0;
  return `(()=>{'use strict';__seed(${n});const __v=(${String(code)
    .trim()
    .replace(
      /;+\s*$/,
      '',
    )}\n);if(!__v||typeof __v!=='object')throw new Error('the move must be an object');const f=Object.create(null);for(const k of Object.keys(__v.things||{}))if(typeof (__v.things[k]||{}).think==='function')f[k]=__v.things[k].think;const th=Object.keys(f),on=!!__v.rules&&typeof __v.rules.on==='function';if(on)f['@on']=__v.rules.on;__def(${k},f,JSON.stringify(Object.assign({},__v,{__on:on,__thinks:th})));__seed(${Math.floor(Math.random() * 4294967295)});return 1})()`;
}
module.exports = { Make, wrap };

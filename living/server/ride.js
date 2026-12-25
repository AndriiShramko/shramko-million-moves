// A thing of a player that somebody drives: a yacht, a dragon, a broom, a walking castle. The word `ride` of a thing (vehicle.js) says how it moves; how it
// looks are its own boxes. The page of the driver moves it (client/roam.js), this file says who may sit down, where the thing is, and when it goes home.
//  1. One seat, one driver, and only whoever asked for it sits in it. The owner may always, and says for the others: everybody, friends or nobody.
//     Whom the owner shuts out on the way gets out there, and the thing is home at once. After four minutes of somebody else the owner may take the seat.
//  2. Driving is a pleasure and no weapon. While it is driven, and until it is home again, a thing hits nobody, holds nobody up, digs and carries nothing.
//  3. It stays where one got out. When nobody used it for some minutes it is back in its place by itself, so nobody can take it away from anybody. Left on
//     the land of somebody who shut out its driver or its owner, it goes back at once, and nobody hangs about there in it: one may only pass.
//  4. Its program goes on while it is driven, and hears the hands of the driver: numbers from -1 to 1 and two buttons, nothing else.
//  5. A thing stays in the place of the game it was made in (spaces.js), and only a pilot who is there can sit down in it.
'use strict';
const { most } = require('./vehicle.js'),
  { rise, storey } = require('./splat.js');
const HOME = 240, // seconds without a driver, and it goes home
  TURN = 240, // seconds with other drivers, and the owner may have the seat
  PASS = 4, // seconds over the land of somebody who shut one out
  LOST = 8, // seconds without a word of the page: nobody sits there any more
  LH = 12,
  AXES = ['forward', 'strafe', 'turn', 'lift', 'slide'];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  fin = Number.isFinite;

// a thing without its strength, for the time that somebody drives it
const calm = (T) =>
  Object.assign({}, T, {
    speed: 0,
    hit: null,
    shot: null,
    field: null,
    solid: false,
    blocks: false,
    gate: false,
    hide: 0,
    digs: false,
    nose: 0,
    work: 0,
    carries: false,
    keeps: false,
    makes: null,
  });
// a turn [w, x, y, z] as things have it: the angle of the front, 0 is the south, and how far it leans to the side and forward, in degrees
function turned([w, x, y, z]) {
  const fx = -2 * (x * z + w * y),
    fy = -2 * (y * z - w * x),
    fz = 2 * (x * x + y * y) - 1,
    deg = 180 / Math.PI;
  return {
    a: Math.atan2(fx, fz),
    lean: Math.round(Math.asin(clamp(-fy, -1, 1)) * deg),
    roll: Math.round(Math.atan2(2 * (x * y + w * z), 1 - 2 * (x * x + z * z)) * deg),
  };
}

class Ride {
  // world: the World of a place by its name, '' is the common land. limit(what, who, n, seconds): true while somebody asks no more often than that
  constructor({ world, limit }) {
    this.world = world;
    this.limit = limit || (() => true);
    this.seats = new Map(); // the number of a thing -> what is kept of it while it is not at home
    this.heirs = new Map(); // the old number of a thing that was made anew under its driver -> [the new one, the pilot, when]
    this.sent = new Map(); // the number of a pilot who was put out -> [why, when], until their page asks
  }
  // why somebody may not sit down there, or ''. P: a pilot as fly.js has them, id for the seat and pid for the player, '' for a guest
  why(P, u) {
    const W = this.world(P.w || ''),
      S = u && this.seats.get(u.id);
    if (!u || !u.T.ride || u.T.item) return 'gone';
    if (S && S.by === P.id) return '';
    if (S && S.by) return P.pid && P.pid === u.p ? (W.t - S.since > TURN ? '' : 'turn') : 'taken';
    if (u.out) return 'broken';
    const no = this.barred(P.pid, u);
    if (no) return no;
    // what keeps a treasure or carries something has work to do
    if (u.carry || u.by || (u.hides && u.hides.size)) return 'busy';
    if (!u.live && !W.room(u.p)) return 'many';
    return this.limit('seat', P.id, 20, 60) ? '' : 'often';
  }
  // may this player drive it, as its owner wants it now? '' or the word why not. It is asked of whoever sits there already too (step)
  barred(pid, u) {
    const W = this.world(''),
      who = u.T.ride.who;
    if (pid && pid === u.p) return '';
    if (who === 'nobody') return who;
    if (who === 'friends' && !(pid && W.folk.friendly(pid, u.p))) return who;
    return pid && W.closed(u.p, pid) ? 'shut' : '';
  }
  // does this pilot sit in it
  drives(P, id) {
    const S = this.seats.get(Number(id));
    return !!S && S.by === P.id;
  }
  // somebody is put out, and their page will ask why
  out(S, why) {
    this.sent.set(S.by, [why, this.world('').t]);
    this.left(S.u.id);
  }
  // why a pilot does not sit there any more; it is said once
  reason(P) {
    const l = this.sent.get(P.id);
    this.sent.delete(P.id);
    return l ? l[0] : 'gone';
  }
  // somebody sits down. { ok, most } or { why }: gone, taken, turn, broken, nobody, friends, shut, busy, many, often
  seat(P, id) {
    const W = this.world(P.w || ''),
      u = W.units.get(Number(id)),
      why = this.why(P, u);
    if (why) return { why };
    for (const S of [...this.seats.values()]) if (S.by === P.id && S.u !== u) this.left(S.u.id);
    let S = this.seats.get(u.id);
    if (S && S.by && S.by !== P.id) this.out(S, 'owner');
    S = this.seats.get(u.id) || this.lift(u, W);
    // the time of the others counts together, whoever of them drives, until the owner drives or it is home
    if (P.pid && P.pid === u.p) S.since = null;
    else if (S.since === null) S.since = W.t;
    S.by = P.id;
    S.pid = P.pid;
    S.name = P.name || '';
    S.at = W.t;
    S.hand = {};
    S.press = [0, 0];
    return { ok: true, most: S.most };
  }
  // how a thing that is not at home moves
  like(id) {
    const S = this.seats.get(Number(id));
    return S ? S.u.T.ride.like : 'drone';
  }
  // out of its place: it moves now, and it has no strength until it is back
  lift(u, W) {
    const S = {
      W,
      u,
      T: u.T,
      by: 0,
      since: null,
      name: '',
      at: 0,
      thought: 0,
      hand: {},
      press: [0, 0],
      hold: false, // its program holds it where it is
      most: most(u.T.ride),
      live: u.live,
      home: { x: u.x, z: u.z, lv: u.lv, a: u.a, hi: u.hi, roll: u.roll, lean: u.lean, face: u.face },
    };
    if (u.T.solid) W.block(u, false);
    W.enliven(u);
    if (u.fieldy) {
      u.fieldy = false;
      if (u.reg) u.reg.src.delete(u);
    }
    u.T = calm(u.T);
    if (u.face !== undefined) u.a = u.face;
    Object.assign(u, { path: null, blocked: null, busy: 0, rise: 0, sp: 0, face: undefined, drv: S });
    this.seats.set(u.id, S);
    return S;
  }
  // where it stands now, how it is turned (degrees, 0 looks north, as the page counts) and where its own place is. null: nobody sits in it
  at(id) {
    const S = this.seats.get(Number(id)),
      u = S && S.u;
    if (!u || !S.by || S.W.units.get(u.id) !== u || u.out) return null;
    const y = (e) =>
        +(e.lv * LH + rise(S.W, e.x, e.z, e.lv) + (e.hi || 0) + (u.T.up || 0) + (u.T.flies ? 2.6 : 0)).toFixed(2),
      a = u.face === undefined ? u.a : u.face;
    return {
      x: +u.x.toFixed(2),
      y: y(u),
      z: +u.z.toFixed(2),
      turn: Math.round(180 - ((a || 0) * 180) / Math.PI),
      home: [S.home.x, y(S.home), S.home.z],
    };
  }
  // where the page of the driver says that it is: at = { x, y, z, q }. fly.js has looked already whether anybody can be there that fast. False: one sits there no more
  moved(id, at) {
    const S = this.seats.get(Number(id)),
      u = S && S.u;
    if (!u || !S.by || S.W.units.get(u.id) !== u || u.out) return false;
    S.at = S.W.t;
    if (![at.x, at.y, at.z].every(fin)) return true;
    u.x = at.x;
    u.z = at.z;
    const [lv, over] = storey(S.W, at.x, at.y, at.z);
    u.lv = lv;
    u.hi = +(over - (u.T.up || 0) - (u.T.flies ? 2.6 : 0)).toFixed(1);
    if (Array.isArray(at.q) && at.q.length === 4 && at.q.every(fin)) Object.assign(u, turned(at.q));
    S.W.settle(u);
    return true;
  }
  // does the program of the thing hold it where it is
  holds(id) {
    const S = this.seats.get(Number(id));
    return !!S && S.hold;
  }
  // The move of a thing was made anew (make.js): whoever drives it stays in it, where it is, if the new one drives and lets them. were: the seats that
  // the old things had, us: the new things. Their pages hear the new number with the next answer (heir, below)
  handOver(were, us) {
    for (const [S, kind, kn] of were) {
      const u = us.find((e) => e.T.kind === kind && e.kn === kn);
      if (!u || !u.T.ride || u.T.item || u.out || this.barred(S.pid, u)) continue;
      const o = S.u,
        N = this.lift(u, S.W);
      for (const k of ['by', 'pid', 'name', 'since', 'at', 'hand', 'press', 'hold', 'over']) N[k] = S[k];
      Object.assign(u, { x: o.x, z: o.z, lv: o.lv, hi: o.hi, a: o.a, roll: o.roll, lean: o.lean });
      S.W.settle(u);
      this.seats.delete(o.id);
      this.heirs.set(o.id, [u.id, S.by, this.world('').t]);
    }
  }
  // the seats of these things in which somebody sits, for handOver
  taken(us) {
    return [...us]
      .map((u) => [this.seats.get(u.id), u.T.kind, u.kn])
      .filter(([S, , kn]) => S && S.by && kn !== undefined);
  }
  // the number that thing n has now, in which this pilot sits; 0: it is still the same, or no longer theirs
  heir(P, n) {
    let id = n;
    for (let i = 0; i < 9; i++) {
      const h = this.heirs.get(id);
      if (!h || h[1] !== P.id) break;
      id = h[0];
    }
    return id !== n && this.drives(P, id) ? id : 0;
  }
  // what the page of the driver has to know of it, and how fast it can be at most
  face(id) {
    const { u, T, most } = this.seats.get(Number(id));
    return { most, page: { n: u.id, name: T.name, ride: T.ride } };
  }
  // what the hands of the driver do. A press of a button is kept until the program has heard it, however short it was
  hands(id, n) {
    const S = this.seats.get(Number(id));
    if (!S || !S.by || !n || typeof n !== 'object') return;
    const one = (v) => (fin(v) ? +clamp(v, -1, 1).toFixed(2) : 0),
      was = S.hand;
    S.hand = Object.fromEntries(AXES.map((k) => [k, one(n[k])]));
    ['a', 'b'].forEach((k, i) => {
      S.hand[k] = n[k] > 0.5 ? 1 : 0;
      if (S.hand[k] && !was[k]) S.press[i]++;
    });
    // its program thinks a little more often now than that of a thing which stands around
    // where the driver looks, a direction of the length 1, and how many metres are free before the next wall there
    const e = n.eye;
    S.eye = Array.isArray(e) && e.length === 4 && e.every(fin) ? e.slice(0, 3).map(one) : null;
    S.clear = S.eye ? Math.round(clamp(e[3], 0, 400)) : 0;
    if (S.T.thinks) S.u.due = Math.min(S.u.due, S.thought + 2);
  }
  // what the program of the thing hears each time it thinks: who drives, the hands, and how often a button was pressed since the last time. undefined: nobody sits in it
  news(u) {
    const S = u.drv;
    if (!S || !S.by) return undefined;
    const [a, b] = S.press,
      acts = (S.T.ride.acts || []).filter((n, i) => S.press[i]);
    S.press = [0, 0];
    S.thought = S.W.tick;
    // y: how high it is; held: is a button down now
    const y = +(u.lv * LH + rise(S.W, u.x, u.z, u.lv) + (u.hi || 0) + (S.T.up || 0) + (S.T.flies ? 2.6 : 0)).toFixed(1);
    return {
      by: S.name,
      ...S.hand,
      a,
      b,
      acts,
      held: [S.hand.a || 0, S.hand.b || 0],
      y,
      eye: S.eye || undefined,
      clear: S.clear || 0,
    };
  }
  // the driver got out, or is gone: it stands there, level, and waits. by: only when this pilot sits in it
  left(id, by) {
    const S = this.seats.get(Number(id));
    if (!S || !S.by || (by && S.by !== by)) return;
    S.by = 0;
    S.hand = {};
    S.press = [0, 0];
    S.at = S.W.t;
    S.u.roll = S.u.lean = 0;
    // at home already, taken back by its owner, or left with somebody who shut the driver or the owner out: nothing to wait for
    const near = Math.hypot(S.u.x - S.home.x, S.u.z - S.home.z) < 1 && S.u.lv === S.home.lv;
    if (near || this.barred(S.pid, S.u) || this.unwelcome(S)) this.back(S);
  }
  // it is over the land of somebody who shut out the driver or the owner of the thing
  unwelcome(S) {
    const W = S.W,
      r = W.regAt(S.u.x, S.u.z),
      host = r && r.owner;
    return !!host && host !== S.u.p && (W.closed(host, S.u.p) || (!!S.pid && W.closed(host, S.pid)));
  }
  // to its own place, with all that it was before
  back(S) {
    const { W, u } = S;
    this.seats.delete(u.id);
    u.T = S.T;
    delete u.drv;
    if (W.units.get(u.id) !== u) return;
    Object.assign(u, S.home, { path: null, blocked: null, sp: 0 });
    W.settle(u);
    u.fieldy = W.fieldy(u.T);
    if (u.fieldy && u.reg) u.reg.src.add(u);
    if (u.T.solid) W.block(u, true);
    if (!S.live && u.live) {
      u.live = false;
      W.book(u.p).alive--;
      u.on = !!u.T.makes || u.T.speed > 0;
      if (!u.on && u.reg) u.reg.act.delete(u);
    }
    W.stir(u.reg, true);
  }
  // may the driver stay in it?
  watch(S) {
    const t = S.W.t,
      no = this.barred(S.pid, S.u);
    if (S.u.out) return this.out(S, 'broken');
    if (t - S.at > LOST) return this.left(S.u.id);
    if (no) return this.out(S, no);
    if (!this.unwelcome(S)) S.over = 0;
    else if (!S.over) S.over = t;
    else if (t - S.over > PASS) this.out(S, 'land');
  }
  // now and then: who is gone gets out, what nobody uses goes home, what is no more is forgotten, and so is a place that fell asleep
  step() {
    const t = this.world('').t;
    for (const [id, l] of this.sent) if (t - l[1] > 60) this.sent.delete(id);
    for (const [id, l] of this.heirs) if (t - l[2] > 60) this.heirs.delete(id);
    for (const S of [...this.seats.values()]) {
      if (this.world(S.W.id) !== S.W || S.W.units.get(S.u.id) !== S.u) this.seats.delete(S.u.id);
      else if (S.by) this.watch(S);
      else if (!S.u.out && S.W.t - S.at > HOME) this.back(S);
    }
  }
}
module.exports = { Ride, turned, HOME, TURN, LOST };

// The flight and the server: this page says where the drone is, the server answers who else flies, which coins hang there and how fast a lap
// was (server/fly.js). When it says otherwise than the page, it is right.
import { on, paused, renewed, st, thrown } from './cockpit.js';
import { coins, pick } from './coins.js';
import { lead } from './hangar.js';
import { big, cfg, counts } from './instruments.js';
import { off } from './laps.js';
import * as LAPS from './laps-rank.js';
import { post } from './net.js';
import { crowd } from './pilots.js';
import { app, eye, nameOf, pos, seat, time } from './seat.js';
import { THREE as T } from './three.js';
import { toast } from './windows.js';
import { WORDS as S } from './words.js';

const pts = [],
  EYE = new T.Vector3();

let ptAt = 0,
  sending = false,
  sentAt = 0,
  every = 100, // how long to wait between two messages: the server says it, for it knows how many are out (server/fly.js)
  fails = 0;

function net(now) {
  if (!seat.me) return;
  LAPS.paint(now);
  /* in a pause the drone stands still; in the middle of a lap it goes on saying so, else the server takes the silence for the end of the lap */ if (
    st === 'fly' &&
    (!paused || (seat.lap && now - ptAt >= 400)) &&
    (seat.jump || now - ptAt >= 33)
  ) {
    ptAt = now;
    const p = [Math.round(now), +pos[0].toFixed(2), +pos[1].toFixed(2), +pos[2].toFixed(2)];
    if (seat.jump) {
      p.push(1);
      seat.jump = false;
    }
    pts.push(p);
    if (pts.length > 80) pts.splice(0, pts.length - 80);
  }
  if (!sending && now - sentAt >= (st !== 'fly' || (paused && !seat.lap) ? 1500 : paused ? 800 : every)) send(now);
}

// a thing of a player hears the hands of its driver too: its own program may answer them (server/ride.js)
const thing = () => (seat.like && seat.like.thing) || undefined;
function hand() {
  const h = (!paused && seat.hand) || {},
    l = ['forward', 'strafe', 'turn', 'lift', 'slide'].map((k) => +(h[k] || 0).toFixed(2));
  l.push(...seat.press);
  seat.press = [0, 0];
  return l;
}

// where its driver aims, and how far it is free there: its program can not know the houses of a town. The program reckons from the thing. Whoever looks out
// of it stands there too; seen from behind the eye is metres above it, so there it is the way from the thing to what lies under the cross
function sight() {
  const { x, y, z } = eye.getWorldDirection(EYE),
    p = eye.position,
    solid = seat.place.solid,
    e = seat.ride.eye || {},
    ray = (o, v) => solid.ray(...o, ...v, 0.05, 400),
    far = ray([p.x, p.y, p.z], [x, y, z]);
  let l = [x, y, z, far];
  if (seat.behind || !(e.q || e.turn)) {
    const from = [pos[0], pos[1] + (e.look || 0), pos[2]],
      way = [p.x + x * far - from[0], p.y + y * far - from[1], p.z + z * far - from[2]],
      n = Math.hypot(...way) || 1,
      v = way.map((c) => c / n);
    l = [...v, ray(from, v)];
  }
  return l.map((n) => +n.toFixed(3));
}
async function send(now) {
  sending = true;
  sentAt = now;
  const ride = seat.ride,
    b = {
      k: seat.me.k,
      w: seat.place.id || undefined,
      d: ride.like,
      u: cfg.own ? 1 : 0,
      g: seat.group,
      a: ride.on === false ? 0 : 1,
      p: pts.splice(0, 40),
      n: thing(),
      h: thing() && hand(),
    },
    mine0 = seat.me;
  if (st === 'fly') {
    b.q = ride.at.q.map((n) => +n.toFixed(3));
    b.v = ride.at.v.map((n) => +n.toFixed(2));
    if (thing()) b.e = sight();
  }
  if (seat.ask) {
    b.ask = seat.ask;
    seat.ask = null;
  }
  try {
    const r = await post('fly', b);
    fails = 0;
    if (seat.me !== mine0) return;
    if (r.error === 'gone') {
      seat.me = null;
      const n = await post('fly', {
        go: 1,
        d: ride.like,
        u: cfg.own ? 1 : 0,
        g: seat.group,
        w: seat.place.id || undefined,
        n: thing(),
      });
      if (on && n.why) thrown(n.why);
      if (on && n.k) {
        seat.me = n;
        seat.group = n.g;
        seat.sum = n.sum.slice();
        seat.jump = true;
        coins.clear();
        counts();
      }
    } else if (r.why && b.n && b.n === thing()) thrown(r.why);
    else hear(r);
  } catch (e) {
    if (++fails === 12) toast(S.lost, 3000);
    if (!seat.me) seat.me = mine0;
  } finally {
    sending = false;
  }
}

function hear(r) {
  const now = performance.now();
  if (r.every) every = r.every;
  if (r.anew) renewed(r.anew);
  seat.hold = !!r.hold;
  if (r.board) LAPS.hear(r.board);
  if (app.race) app.race.live(r.race);
  if (r.o)
    crowd(
      r.o.map((o) => ({
        id: o[0],
        name: o[1],
        no: o[2],
        color: o[3],
        drone: o[4],
        p: o.slice(5, 8),
        q: o.slice(8, 12),
        v: o.slice(12, 15),
        mate: o[15],
        ago: o[16],
        armed: o[17],
        pts: o[18],
        thing: o[19],
      })),
      now,
    );
  // the server reaches a little further than the page, so it may be the first to give a coin. Before the new list, where that coin hangs no more
  for (const [k, s] of r.got || []) {
    const c = (coins.get(k) || []).find((e) => e.s === s);
    if (c) {
      if (!c.off) pick(c, now);
      c.off = Infinity;
    }
  }
  for (const [k, l] of r.c || []) {
    const old = coins.get(k) || [];
    coins.set(
      k,
      l.map((c) => {
        const o = old.find((e) => e.s === c[0] && e.x === c[2] && e.z === c[4]);
        return o || { s: c[0], kind: c[1], x: c[2], y: c[3], z: c[4], off: 0 };
      }),
    );
  }
  if (r.sum) {
    seat.sum = r.sum.slice();
    counts();
  }
  if (r.ask) {
    const [id, name, no, g] = r.ask[r.ask.length - 1];
    seat.called = { id, g, who: nameOf(name, no), till: now + 20000 };
    app.tune('g5 c6', 300, 'triangle', 0.08);
  }
  if (r.done) {
    const [, ms, best, rank, own] = r.done;
    seat.last = { ms, best, rank };
    big(
      S.say(best === ms ? 'flBest' : 'flDone', { time: time(ms) }) +
        (rank ? ' ' + S.say(own ? 'flRankOwn' : 'flRank', { n: rank }) : ''),
      4000,
    );
  }
  // the server lost the lap (a jump, a long silence): so does the page
  if (seat.lap && !r.lap && now - seat.lap.t0 > 1500) {
    if (++seat.silentLap > 5) {
      off(paused ? '' : S.flLapOff);
      seat.silentLap = 0;
      lead();
      if (paused) seat.lapOff = true;
    }
  } else seat.silentLap = 0;
}

export { net, pts };

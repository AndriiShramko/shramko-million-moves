// Everybody else: virtual drivers, who follow from the clock alone, and the others, as the server tells it. Their names stand over their cars.
import * as BOTS from './robots.js';
import { clock } from './race-net.js';
import { as, under } from './race-guest.js';
import { arena, craft, crater, pl, places, pose, spotOf, world } from './race-places.js';
import { told } from './race-seat.js';
import { app, clamp, el, eye, hyp, mix, names, race, target, turnOf, txt } from './race-state.js';
import * as W from './ribbon.js';
import * as stage from './stage.js';
import { THREE as T } from './three.js';
import { WORDS as S } from './words.js';

const cars = new Map(),
  O = {},
  P = {};
let shown = 0;

function car1(z, id, color, no, who) {
  const e = { id, z, no, who, g: craft(z, color, no), tag: el('div', 'fl-tag'), at: null, far: null, keep: 0 };
  e.g.userData.air = 1;
  e.tag.append(el('b', '', who), el('span'));
  if (no !== undefined) e.tag.classList.add('rc-bot');
  z.root.add(e.g);
  names.append(e.tag);
  cars.set(id, e);
  return e;
}

function gone(e) {
  e.z.root.remove(e.g);
  e.tag.remove();
  cars.delete(e.id);
}
const nameOf = (name, no) => name || S.say('raGuest', { n: no });

function crowd(l, now, ago) {
  for (const r of l || []) {
    const id = 'p' + r[0];
    if (race.me && r[0] === race.me.id) continue;
    let e = cars.get(id);
    const h = race.heats.find((q) => q.id === r[11]),
      z = race.on ? as(pl, h ? h.ride : pl.d.ride) : h && spotOf(h);
    if (e && e.z !== z) {
      gone(e);
      e = null;
    }
    if (!z || !z.root) continue;
    if (!e) e = car1(z, id, r[3], undefined, nameOf(r[1], r[2]));
    Object.assign(e, {
      p: r.slice(4, 7),
      yaw: r[7],
      v: r.slice(8, 11),
      heat: r[11],
      seen: now - (r[12] === undefined ? ago : r[12]),
      keep: now + 2500,
      mate: !!(race.heat && race.on && r[11] === race.heat.id),
      score: r.length > 13 ? r.slice(13) : null,
    });
  }
}
// where nobody races some virtual drivers go round, so that one sees from afar what this place is for
const calm = (z, t) => {
  const h = {
    id: 0,
    start: Math.floor(t / 36e5) * 36e5 - 6e4,
    seed: 7,
    level: 0.8,
    laps: 1e6,
    robots: [0, 2, 5, 6],
  };
  return z === crater
    ? h
    : z.K.line || z.limit || !z.robots
      ? null
      : Object.assign(h, { id: z.id + z.ver, robots: [0, 1, 2].slice(0, z.robots) });
};

function others(now, dt) {
  const t = race.off === null ? Date.now() : clock(),
    eyeAt = race.on ? eye.position : app.cam.position,
    at0 = app.fly.on ? eyeAt : target,
    seen = new Set();
  let calmest = null,
    cd = 60;
  shown = 0;
  if (!race.on)
    for (const z of stage.list.values())
      if (z.near) {
        const d = hyp(at0.x - z.mid[0], at0.z - z.mid[2]) - z.r;
        if (d < cd) {
          cd = d;
          calmest = z;
        }
      }
  for (const z of places()) {
    if (race.on ? z !== pl.base : !z.near) continue;
    under(z, now);
    let l = race.on ? (race.heat ? [race.heat] : []) : race.heats.filter((h) => h.c === z.id && h.ver === z.ver);
    if (!race.on && !l.some((h) => t < h.start + 150000)) {
      const h = z === crater || z === calmest ? calm(z, t) : null;
      l = h && !(z === crater && race.off === null) ? [h] : [];
    }
    z.busy = l.length ? now + 500 : 0;
    for (const h of l) {
      // each kind of vehicle goes its own way round
      const w = as(z, h.ride),
        Q = w.K,
        Rz = Q.main,
        s0 = Q.s0 || 0,
        Lz = W.round(Q);
      for (const no of h.robots) {
        const sl = Q.slots[no],
          T0 = (t - h.start) / 1000,
          T1 = z.limit ? Math.min(T0, z.limit / 1000) : T0;
        const D = BOTS.driver(Q, h, no);
        D.at(T1, O);
        if (O.s > Lz * h.laps + 60) continue;
        const id = 'r' + h.id + ':' + no,
          k = clamp(T1 / 3, 0, 1);
        let e = cars.get(id);
        if (!e) e = car1(w, id, '', no, S.say('raBot', { n: no + 1 }));
        Rz.at(O.s + s0, mix(sl.lat, O.lat, k * k * (3 - 2 * k)), P);
        const o = e.at,
          v = T1 > 0 && T1 === T0 ? O.v : 0;
        let yaw = P.yaw;
        if (o && v > 2 && dt > 0) {
          const dx = P.x - o[0],
            dz = P.z - o[2];
          if (hyp(dx, dz) > 0.02 && hyp(dx, dz) < 6) yaw = Math.atan2(dx, -dz);
        }
        e.yaw = e.yaw === undefined ? yaw : e.yaw + turnOf(yaw, e.yaw) * Math.min(1, dt * 12);
        e.at = [P.x, P.y, P.z];
        Object.assign(e, { far: O.s, mate: race.on, robot: true });
        e.keep = now + 400;
        e.v = [Math.sin(yaw) * v, 0, -Math.cos(yaw) * v];
        pose(
          w,
          e.g,
          P.x,
          P.y,
          P.z,
          e.yaw,
          P.sl,
          v,
          clamp(P.k * 11, -1, 1),
          Math.abs(O.err) > 0.35 ? Math.sign(O.err) : 0,
          dt,
        );
        seen.add(e);
      }
    }
  }
  for (const e of [...cars.values()]) {
    const z = e.z.base;
    if (now > e.keep || (!z.near && !race.on) || (!seen.has(e) && !e.p)) {
      gone(e);
      continue;
    }
    if (!seen.has(e)) {
      const q = Math.min(0.7, (now - e.seen) / 1000),
        x = e.p[0] + e.v[0] * q,
        y = e.p[1] + e.v[1] * q,
        w = e.p[2] + e.v[2] * q;
      if (!e.at || hyp(x - e.at[0], y - e.at[1], w - e.at[2]) > 14) {
        e.at = [x, y, w];
        e.turn = e.yaw;
      } else {
        const k = 1 - Math.exp(-dt * 9),
          s = [e.v[0] * dt, e.v[1] * dt, e.v[2] * dt];
        e.at[0] += s[0] + (x - e.at[0] - s[0]) * k;
        e.at[1] += s[1] + (y - e.at[1] - s[1]) * k;
        e.at[2] += s[2] + (w - e.at[2] - s[2]) * k;
      }
      e.turn += turnOf(e.yaw, e.turn) * (1 - Math.exp(-dt * 10));
      const Rz = z.K.main,
        n = Rz.len,
        s0 = z.K.s0 || 0;
      Rz.find(e.at[0], e.at[1], e.at[2], -1, 0, O);
      const v = hyp(e.v[0], e.v[2]);
      if (e.far === null) {
        e.far = z.K.line ? O.s - s0 : O.s > n / 2 ? O.s - n : O.s;
        e.s = O.s;
      } else {
        let d = O.s - e.s;
        if (!z.K.line) {
          d %= n;
          if (d > n / 2) d -= n;
          if (d < -n / 2) d += n;
        }
        if (Math.abs(d) < 60) e.far += d;
        e.s = O.s;
      }
      pose(e.z, e.g, e.at[0], e.at[1], e.at[2], e.turn, Math.abs(O.y - e.at[1]) < 0.5 ? O.sl : 0, v, 0, 0, dt);
    }
    const s = z.frame.s,
      w = world([e.at[0], e.at[1] + 1.9, e.at[2]], z),
      far = hyp(w[0] - eyeAt.x, w[1] - eyeAt.y, w[2] - eyeAt.z) / s,
      there = race.on || app.fly.on || (z === crater ? app.level() >= 0 : app.vis(z.level));
    e.g.visible = there && !(race.on && far < 2.6);
    /* cars go through each other, so nobody can stand in the way of somebody else; the other one is see-through then */ arena.thin(
      e.g,
      race.on &&
        far < 12 &&
        (far < 4.6 || (hyp(e.at[0] - race.c.x, e.at[2] - race.c.z) < 2.5 && Math.abs(e.at[1] - race.c.y) < 2)),
    );
    e.g.scale.setScalar(race.on ? 1.12 : app.fly.on ? 1.2 : 1.5);
    shown++;
    const d = e.tag.lastChild,
      note = race.on && e.mate && far < 60 && race.st === 'race' ? S.say('flM', { n: Math.round(far) }) : '';
    txt(d, note);
    mark(
      e.tag,
      w[0],
      w[1],
      w[2],
      race.on ? far < 45 && far > 3 && Math.abs(e.at[1] - race.c.y) < 5 : there && far * s < (z === crater ? 130 : 45),
    );
  }
}
const V = new T.Vector3();

function mark(e, x, y, z, ok) {
  const cm = race.on ? eye : app.cam;
  V.set(x, y, z).applyMatrix4(cm.matrixWorldInverse);
  if (!ok || V.z > -1) {
    e.hidden = true;
    return;
  }
  V.applyMatrix4(cm.projectionMatrix);
  if (Math.abs(V.x) > 0.96 || Math.abs(V.y) > 0.94) {
    e.hidden = true;
    return;
  }
  e.hidden = false;
  e.style.transform = `translate(${(((V.x + 1) / 2) * innerWidth).toFixed(1)}px,${(((1 - V.y) / 2) * innerHeight).toFixed(1)}px)`;
}

// from the poll of the page, while this page does not race itself
function live(r) {
  if (race.on) return;
  if (!r) {
    race.heats = [];
    return;
  }
  const now = performance.now();
  if (race.off === null || now - race.offAt > 20000) {
    race.off = r.t + 60 - now;
    race.quick = 1e8;
    race.offAt = now;
  }
  race.heats = r.h.map(told);
  crowd(r.d, now, 250);
}

export { cars, crowd, live, mark, nameOf, O, others, shown, V };

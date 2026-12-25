// The others in the air, also for those who only look at the world; the mark on the screen over a place; calling somebody to fly together.
import { Q1, on } from './cockpit.js';
import { hull, kind, led, spin } from './hulls.js';
import { cfg } from './instruments.js';
import { scene } from './scene.js';
import { app, clamp, el, eye, nameOf, names, pos, seat, set } from './seat.js';
import { floor } from './spot.js';
import { A } from './state.js';
import { THREE as T } from './three.js';
import { toast } from './windows.js';
import { WORDS as S } from './words.js';

const others = new Map();

// the picture of what somebody sits in now: whoever gets into something else is seen in it at once
function sitsIn(e, ride, thing, color) {
  away(e);
  const a = thing && A.get(thing);
  e.ride = ride;
  e.in = thing;
  e.g = hull({
    ride,
    thing,
    size: a && a.d.ride ? a.d.ride.size : undefined,
    color: /^#[0-9a-f]{6}$/i.test(color) ? color : '#ffd23f',
  });
  e.g.userData.air = 1;
  scene.add(e.g);
}

function away(e) {
  if (!e.g) return;
  scene.remove(e.g);
  if (e.in && led.get(e.in) === e.g) led.delete(e.in);
}

function crowd(l, now) {
  const here = new Set();
  for (const o of l) {
    here.add(o.id);
    let e = others.get(o.id);
    if (!e) {
      e = { g: null, tag: el('div', 'fl-tag'), at: null };
      e.tag.append(el('b'), el('span'));
      names.append(e.tag);
      others.set(o.id, e);
    }
    if (e.ride !== kind(o.drone) || e.in !== (o.thing || 0)) sitsIn(e, kind(o.drone), o.thing || 0, o.color);
    Object.assign(e, o, { who: nameOf(o.name, o.no), seen: now - (o.ago || 0), keep: now + 3500 });
  }
  for (const [id, e] of others) if (!here.has(id)) e.keep = Math.min(e.keep, now + 700);
}

const eyes = new T.Vector3(),
  dist = (m) => S.say(cfg.feet ? 'flFeet' : 'flM', { n: Math.round(m * (cfg.feet ? 3.28084 : 1)) });

// a mark on the screen over a place in the world; outside the picture it stays at the edge and becomes an arrow. Says whether the place is behind the eye
// an arrow at the edge stays clear of the lap above and of the speed below, also on a low window
function mark(e, x, y, z, edge) {
  const c = on ? eye : app.cam,
    w = innerWidth,
    h = innerHeight,
    lim = clamp(1 - 176 / h, 0.4, 0.8),
    low = clamp(1 - (set.by === 'touch' ? 590 : 300) / h, 0.25, 0.8); // below stand the tip and the thumbs
  eyes.set(x, y, z).applyMatrix4(c.matrixWorldInverse);
  const behind1 = eyes.z > 0;
  eyes.applyMatrix4(c.projectionMatrix);
  let X = eyes.x,
    Y = eyes.y;
  if (behind1) {
    X = -X;
    Y = -Math.abs(Y) - 1;
  }
  const out = behind1 || Math.abs(X) > 0.94 || Y > (edge ? lim + 0.05 : 0.88) || Y < -(edge ? low + 0.05 : 0.88);
  if (out && !edge) {
    e.hidden = true;
    return behind1;
  }
  if (out) {
    const k = Math.max(Math.abs(X) / 0.9, Math.abs(Y) / (Y < 0 ? low : lim), 1e-3);
    X /= k;
    Y /= k;
  }
  e.hidden = false;
  e.classList.toggle('out', out);
  e.style.transform = `translate(${(((X + 1) / 2) * w).toFixed(1)}px,${(((1 - Y) / 2) * h).toFixed(1)}px)`;
  if (!out) return false;
  e.style.setProperty('--turn', Math.atan2(X * w, Y * h).toFixed(2) + 'rad');
  e.style.setProperty('--side', X.toFixed(2)); // at the left edge the words stand to the right of the arrow, so none is cut off
  return behind1;
}

function fleet(now, dt) {
  for (const [id, e] of others) {
    if (now > e.keep) {
      away(e);
      e.tag.remove();
      others.delete(id);
      continue;
    }
    const t = Math.min(0.8, (now - e.seen) / 1000),
      x = e.p[0] + e.v[0] * t,
      z = e.p[2] + e.v[2] * t,
      y = Math.max(floor(seat.place, x, z) + 0.05, e.p[1] + e.v[1] * t);
    if (!e.at || Math.hypot(x - e.at[0], y - e.at[1], z - e.at[2]) > 14) e.at = [x, y, z];
    else {
      const k = 1 - Math.exp(-dt * 9),
        s = [e.v[0] * dt, e.v[1] * dt, e.v[2] * dt];
      e.at[0] += s[0] + (x - e.at[0] - s[0]) * k;
      e.at[1] += s[1] + (y - e.at[1] - s[1]) * k;
      e.at[2] += s[2] + (z - e.at[2] - s[2]) * k;
    }
    const [X, Y, Z] = e.at,
      c = on ? eye.position : app.cam.position,
      far = Math.hypot(X - c.x, Y - c.y, Z - c.z);
    e.g.visible = on ? far > 0.7 : app.level() >= 0;
    const { seen, tall } = e.g.userData;
    e.g.scale.setScalar(seen[on || (app.race && app.race.on) ? 0 : 1]);
    e.g.position.set(X, Y, Z);
    Q1.set(e.q[1], e.q[2], e.q[3], e.q[0]).normalize();
    e.g.quaternion.slerp(Q1, 1 - Math.exp(-dt * 10));
    spin(e.g, e.armed !== 0, e.v, dt);
    if (e.in && !(on && seat.like && seat.like.thing === e.in)) led.set(e.in, e.g);
    const b = e.tag.firstChild,
      d = e.tag.lastChild;
    if (b.textContent !== e.who) b.textContent = e.who;
    const note = on ? dist(far) : '';
    if (d.textContent !== note) d.textContent = note;
    e.tag.classList.toggle('mate', !!e.mate);
    mark(e.tag, X, Y + tall * (on ? 1 : 2.4), Z, on && !!e.mate);
    if (!on && app.level() < 0) e.tag.hidden = true;
  }
}

// from the poll of the page, when this page does not fly itself
function live(l) {
  if (on) return;
  crowd(
    (l || []).map((o) => ({
      id: o[0],
      name: o[1],
      no: o[2],
      color: o[3],
      drone: o[4],
      p: o.slice(5, 8),
      q: o.slice(8, 12),
      v: o.slice(12, 15),
      thing: o[15],
      mate: 0,
      ago: 200,
    })),
    performance.now(),
  );
}

let asked = new Map();

const nearest = () => {
  let b = null,
    d = 30;
  for (const e of others.values())
    if (!e.mate && e.at) {
      const f = Math.hypot(e.at[0] - pos[0], e.at[1] - pos[1], e.at[2] - pos[2]);
      if (f < d) {
        d = f;
        b = e;
      }
    }
  return b;
};

function call(id) {
  seat.ask = id;
  asked.set(id, performance.now());
  toast(S.flCalled, 1800);
}

const fresh = (id) => performance.now() - (asked.get(id) || -1e9) > 20000;

const hinted = new Map();

function callNear() {
  const e = nearest();
  if (e && fresh(e.id)) call(e.id);
}

function accept() {
  if (!seat.called || performance.now() > seat.called.till) return false;
  seat.group = seat.called.g;
  if (seat.me) seat.me.g = seat.group;
  seat.called = null;
  toast(S.flJoined, 2500);
  return true;
}

export { accept, call, callNear, crowd, dist, fleet, fresh, hinted, live, mark, nearest, others };

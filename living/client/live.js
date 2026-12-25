// The world as it goes on: what the server says again and again, and the plots, looks and things that this page asks for because of it.
import { away } from './beyond.js';
import { paint } from './ground.js';
import { learn, settle } from './inner.js';
import { get, own } from './net.js';
import { drop, fit, merge, numbers, reach, todo } from './plots.js';
import * as PROBLEMS from './problems.js';
import { happen } from './show.js';
import { $, A, CH, here, M, P, target } from './state.js';
import { actor, apply, gone } from './things.js';
import { toast } from './windows.js';
import { WORDS as S } from './words.js';

let snaps = 0;
let asking = false,
  mapAt = 0;
// walls, floors and still things come only when they changed: the page tells which version of a plot it has
async function refresh(x, z, r) {
  const now = Date.now(),
    l = [...CH.values()]
      .filter((c) => c.want !== c.mv && c.want !== -1)
      .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  if (asking || !((l.length && (l.some((c) => !c.d) || now - mapAt > 1500)) || now - here.ringAt > 20000)) return;
  asking = true;
  mapAt = here.ringAt = now;
  try {
    const ask = l.slice(0, 40),
      m = await get(
        'map?x=' +
          x +
          '&z=' +
          z +
          '&r=' +
          r +
          '&l=' +
          (ask.map((c) => c.k + ':' + (c.d ? c.d.cv : -1)).join(',') || '-1:0'),
      );
    if (m.run !== here.run) return;
    for (const p of m.players) P.set(p.id, own(p));
    m.circles.forEach(own);
    M.circles = m.circles;
    M.hands = m.hands;
    learn(m.place);
    for (const c of ask) c.want = c.mv;
    const got = [];
    for (const q of m.plots) {
      const ch = CH.get(q.k);
      if (!ch) continue;
      if (!q.cells) {
        if (!ch.d || ch.d.cv !== q.cv) continue;
        q.cells = ch.d.cells;
        q.floor = ch.d.floor;
        q.still = ch.d.still;
      }
      q.moves.forEach(own);
      q.loot.forEach(own);
      if (q.world) own(q.world);
      got.push([ch, q]);
    }
    await defs(got.flatMap(([, q]) => q.still.map((u) => u[5])));
    for (const [ch, q] of got) {
      if (CH.get(ch.k) !== ch) continue;
      const heavy = !ch.d || ch.d.cv !== q.cv,
        free = !q.p && !q.moves.length;
      if (ch.trees !== free) {
        ch.trees = free;
        here.bare = true;
      }
      ch.d = q;
      ch.mv = ch.want = q.mv;
      if (heavy) todo.add(ch);
      else paint(ch);
    }
    merge();
  } finally {
    asking = false;
  }
}
// the server was started anew: the numbers of things are other ones now
function anew() {
  for (const a of [...A.values()]) gone(a);
  for (const ch of [...CH.values()]) drop(ch);
  here.D = [];
  here.seq = 0;
  here.lag = null;
  M.circles = [];
  M.hands = [];
  merge();
  fit();
}
// looks are asked for by their numbers, each only once
async function defs(l) {
  const need = [...new Set(l)].filter((n) => n >= 0 && here.D[n] === undefined);
  for (let i = 0; i < need.length; i += 300) {
    const ask = need.slice(i, i + 300),
      r = await get('defs?l=' + ask.join(','));
    for (const n of ask) here.D[n] = null;
    for (const d of r.defs) here.D[d.n] = PROBLEMS.sign(own(d), S);
  }
}
const RINGS = new Set(['hide', 'found', 'open', 'cash', 'home', 'won', 'saved', 'fell', 'grab']);
let bad = 0;
async function poll() {
  try {
    fit();
    const X = Math.round(target.x),
      Z = Math.round(target.z),
      R = reach(),
      r = await get('live?since=' + here.seq + '&x=' + X + '&z=' + Z + '&r=' + R);
    bad = 0;
    if (r.run !== here.run) {
      const moved = (r.w || '') !== (here.place ? here.place.id : '');
      if (moved && !(await settle(r.w || ''))) return void setTimeout(poll, 100);
      if (here.run || moved) anew();
      here.run = r.run;
      here.seq = 0;
      if (moved) return void setTimeout(poll, 0); /* this answer is about the place where the eye was before */
    }
    await defs(r.u.flatMap((u) => [u[5], u[7]]));
    if (!here.RC.on) {
      here.F.live(r.fly);
      if (!here.F.on) here.RC.live(r.race);
    }
    numbers(r.v, X, Z, R);
    refresh(X, Z, R).catch(() => {});
    $('pop').textContent = S.pop(r.people[0], r.people[1]);
    const now = performance.now() / 1000,
      l = now - r.t;
    here.lag = here.lag === null || Math.abs(l - here.lag) > 2 ? l : here.lag * 0.9 + l * 0.1;
    here.day = r.day;
    here.Y.live(r.life, r.run);
    const alive = new Set();
    for (const u of r.u) {
      alive.add(u[0]);
      let a = A.get(u[0]);
      if (a && a.n !== u[5]) {
        gone(a);
        a = null;
      }
      if (!a) a = actor(u);
      if (!a) continue;
      a.still = 0;
      a.q = a.q || [];
      if (!a.q.length || r.t > a.q[a.q.length - 1].t) a.q.push({ t: r.t, x: u[1] / 20, z: u[2] / 20, a: u[3] / 20 });
      if (a.q.length > 6) a.q.shift();
      apply(a, u);
    }
    for (const a of [...A.values()]) if (!alive.has(a.id) && !a.still) gone(a);
    const first = here.seq === 0;
    for (const e of r.ev)
      if (e.n > here.seq) {
        here.seq = e.n;
        if (RINGS.has(e.type)) here.ringAt = 0;
        if (!first && !away()) happen(own(e));
      }
    here.seq = Math.max(here.seq, r.seq);
    snaps++;
  } catch (e) {
    if (++bad === 4) toast(S.lost, 3000);
    if (e.status === 404 && here.key) {
      here.key = '';
    }
  }
  setTimeout(poll, document.hidden || away() ? 4000 : bad ? 2000 : 380);
}

export { asking, poll, snaps };

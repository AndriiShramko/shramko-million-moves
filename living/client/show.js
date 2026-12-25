// What happens is shown: small bits that fly, shots, weather.
import { blast, blaze, fumes } from './fumes.js';
import { scene } from './scene.js';
import { C } from './shapes.js';
import { AC, notes, sndOn } from './sound.js';
import { A, CH, here, LH, target, TAU, vis } from './state.js';
import { styled } from './style.js';
import { THREE as T } from './three.js';
import { toast } from './windows.js';
import { WORDS as S } from './words.js';

const bits = [],
  tracers = [];
const bitM = new T.InstancedMesh(new T.BoxGeometry(0.16, 0.16, 0.16), new T.MeshBasicMaterial(), 420);
bitM.frustumCulled = false;
bitM.setColorAt(0, C.set('#ffffff'));
bitM.count = 0;
scene.add(bitM);
// f is the height of the floor the bits fall on: the level where it happened
const burst = (x, y, z, c, n, v, up, g, f) => {
  if (styled()) return fumes(x, y, z, c, n, v);
  for (let i = 0; i < n && bits.length < 420; i++) {
    const a = Math.random() * TAU,
      s = v * (0.4 + Math.random());
    bits.push({
      x,
      y,
      z,
      f: f || 0,
      vx: Math.cos(a) * s,
      vz: Math.sin(a) * s,
      vy: up * (0.5 + Math.random()),
      g: g === undefined ? 12 : g,
      t: 0,
      l: 0.6 + Math.random() * 0.7,
      c: Array.isArray(c) ? c[i % c.length] : c,
    });
  }
};
function happen(e) {
  const a = A.get(e.id),
    my = here.me && a && a.id === here.me.hero,
    f = a ? a.lv * LH : (e.l || 0) * LH;
  if (e.news) {
    here.Q.news(e);
    here.Q.built(e);
  }
  if (e.type === 'say' && a) here.Q.talk(a, e.text);
  else if (e.type === 'voice') {
    if (a) here.Q.voice(a, e.text, my, e.p);
  } else if (e.type === 'jump') {
    burst(e.x, f + 0.8, e.z, ['#ffffff', '#bfe3ff'], 18, 2.4, 5, 12, f);
    burst(e.X, f + 0.8, e.Z, ['#ffffff', '#ffd23f'], 18, 2.4, 5, 12, f);
    if (a) {
      a.q = [];
      a.x = e.X;
      a.z = e.Z;
      a.ly = f;
    }
  } else if (e.type === 'dig') {
    burst(e.x, f + 0.2, e.z, '#7a5a38', 14, 2, 4, 12, f);
    here.Q.dug(e, a ? a.lv : 0, my);
  } else if (e.type === 'found' && here.me && e.p === here.me.id && e.hero) {
    toast(here.me.guest ? S.foundGuest : S.found, 4000);
    here.Q.hint(here.me.guest ? S.foundGuest : S.found, 20000);
  } else if (e.type === 'won') {
    const h = here.me && e.p === here.me.id;
    burst(
      h && a ? a.x : e.x || 96,
      1.5,
      h && a ? a.z : e.z || 98,
      ['#ffd23f', '#e4572e', '#3f88c5', '#2a9d6f'],
      60,
      4,
      8,
    );
    if (h) toast(S.mine.won(e), 4000);
  } else if (e.type === 'hit') {
    const b = A.get(e.to),
      x = b ? b.x : e.x,
      z = b ? b.z : e.z;
    if (x !== undefined) burst(x, f + (b ? Math.min(b.tall * 0.6, 2) : 1), z, '#fff3c0', 6, 2.4, 3, 12, f);
    if (b) b.flash = 1;
    if (a) a.lunge = 1;
  } else if (e.type === 'shot' && a)
    tracers.push({
      x: a.x,
      y: f + Math.min(a.tall * 0.7, 3) + a.fly,
      z: a.z,
      X: e.x,
      Z: e.z,
      f,
      t: 0,
      l: Math.max(0.08, Math.hypot(e.x - a.x, e.z - a.z) / 22),
      c: e.c,
      over: e.over,
      s: e.s,
    });
  else if (e.type === 'boom') {
    burst(e.x, f + 0.5, e.z, ['#ffb13d', '#ff6b35', '#5b5b63'], 30, e.r * 1.6, 6, 12, f);
  } else if (e.type === 'crash') burst(e.x, f + 1, e.z, ['#9ba0a6', '#7b8087', '#a9743f'], 22, 2.6, 5, 12, f);
  else if (e.type === 'lay')
    burst(
      e.x,
      f + 0.4,
      e.z,
      e.k === 'moat' ? ['#7a5a38', '#5f4a30', '#3f8fc4'] : ['#b9bdc3', '#a9743f'],
      12,
      2,
      4,
      12,
      f,
    );
  else if (e.type === 'out') burst(e.x, f + 1, e.z, ['#ffffff', '#ffd23f'], 14, 2, 4, 12, f);
  else if (e.type === 'sound') {
    if (sndOn && AC && Math.hypot(e.x - target.x, e.z - target.z) < 46 && vis(e.lv || 0))
      notes(e.s, 220, 'square', AC.currentTime + 0.02, AC.destination, 0.045);
  } else if (e.type === 'fx' && a) {
    const k = e.k,
      y = f + (a.tall + a.fly) * a.size + (a.d.up || 0);
    if (styled() && (k === 'boom' || k === 'fire')) {
      const p = a.g.position;
      if (k === 'boom') blast(p.x, p.y + 0.6, p.z, e.r / 4);
      else blaze(p.x, p.y + 1, p.z, e.r / 3);
    } else if (k === 'rain' || k === 'snow')
      for (let i = 0; i < 26; i++)
        bits.push({
          x: a.x + (Math.random() - 0.5) * 2 * e.r,
          y: y + Math.random(),
          z: a.z + (Math.random() - 0.5) * 2 * e.r,
          f,
          vx: 0,
          vz: 0,
          vy: k === 'rain' ? -9 : -2,
          g: 0,
          t: 0,
          l: k === 'rain' ? 0.5 : 1.6,
          c: e.c,
        });
    else
      burst(
        a.x,
        f + (y - f) * 0.8,
        a.z,
        k === 'confetti'
          ? ['#ffd23f', '#e4572e', '#3f88c5', '#2a9d6f', e.c]
          : k === 'boom' || k === 'fire'
            ? ['#ffb13d', '#ff6b35', '#5b5b63']
            : e.c,
        k === 'smoke' ? 16 : 22,
        e.r,
        k === 'smoke' || k === 'hearts' ? 2 : 5,
        k === 'smoke' || k === 'hearts' || k === 'light' ? -1.5 : 12,
        f,
      );
  }
}
const bolts = new Map();
function weather() {
  for (const q0 of CH.values()) {
    const w = q0.d && q0.d.world;
    if (!w) continue;
    const storm = w.feel.weather === 'storm',
      k = storm ? 'rain' : w.feel.weather,
      q = k && q0;
    if (storm && q && Math.hypot(q.x - target.x, q.z - target.z) < 30 && performance.now() > (bolts.get(w.p) || 0)) {
      bolts.set(w.p, performance.now() + 3500 + Math.random() * 6000);
      here.bolt = 1;
      if (sndOn && AC) notes('c1:2 - c1', 150, 'sawtooth', AC.currentTime + 0.25, AC.destination, 0.12);
    }
    if (!q || Math.hypot(q.x - target.x, q.z - target.z) > 46 || bits.length > 300) continue;
    for (let i = 0; i < (k === 'rain' ? 4 : 1); i++) {
      if (k !== 'rain' && Math.random() > 0.5) continue;
      const c =
          k === 'rain'
            ? '#9fd0ff'
            : k === 'snow'
              ? '#ffffff'
              : k === 'hearts'
                ? '#ff7a9a'
                : k === 'light'
                  ? '#fff2a8'
                  : ['#ffd23f', '#e4572e', '#3f88c5', '#2a9d6f'][Math.floor(Math.random() * 4)],
        up = k === 'hearts' || k === 'light';
      bits.push({
        x: q.x + (Math.random() - 0.5) * 29,
        y: up ? 0.3 : 9,
        z: q.z + (Math.random() - 0.5) * 29,
        f: 0,
        vx: 0,
        vz: 0,
        vy: up ? 1.4 : k === 'rain' ? -13 : -2.6,
        g: 0,
        t: 0,
        l: up ? 3 : k === 'rain' ? 0.7 : 3.2,
        c,
      });
    }
  }
}

export { bitM, bits, burst, happen, tracers, weather };

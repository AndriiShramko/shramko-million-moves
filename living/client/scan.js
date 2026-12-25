// The real place of an inner world (the word `splat` of a move, server/splat.js): which one stands here says the server (inner.js), this file opens it, puts it into
// the picture, makes its walls hard for whoever flies, and writes under it whose it is. The page of the owner also measures its ground and tells the
// server, one time; from then on everybody gets these heights from there (scan-lift.js).
import { rise, wrong } from './heights.js';
import { API, guest, post } from './net.js';
import { todo } from './plots.js';
import { left, may, question, size, spend, unasked, weak } from './scan-ask.js';
import { heights as land, lay, lift, lifted } from './scan-lift.js';
import { One } from './scan-one.js';
import * as Plain from './scan-plain.js';
import { gl, scene } from './scene.js';
import { CH, here } from './state.js';
import { modelled, styled } from './style.js';
import { WORDS as S } from './words.js';

const WISH = 'mm-scan-look';
let one = null, // the place that stands (scan-one.js)
  p = null, // what the server says about it
  key = '',
  shut = '',
  slow, // is this a weak computer; found out with the first place
  asked = '', // the heights that were asked for
  told = '', // the scene for which this page has sent heights
  begun = ''; // the scene in which this page has flown already

const wish = () => {
  try {
    return localStorage.getItem(WISH) === 'many' ? 'many' : 'few';
  } catch (e) {
    return 'few';
  }
};
// is a real place drawn: then our own meadow and the ground far away are not
const up = () => !!one && one.state === 'open' && one.whole && one.shown > 0;
const need = () => size(slow === undefined ? (slow = weak(gl)) : slow, wish() === 'many');

// ---------- the line under the picture ----------
const line = document.createElement('div');
line.id = 'scan-from';
line.hidden = true;
document.body.append(line);
// the finer picture is larger, so it has a question of its own
function swap() {
  const to = wish() === 'many' ? 'few' : 'many',
    { mb } = size(slow, to === 'many'),
    go = (yes) => {
      if (!yes) return;
      try {
        localStorage.setItem(WISH, to);
      } catch (e) {
        return;
      }
      key = '';
    };
  if (may(p.id, mb) === 'yes') go(true);
  else question(p.id, mb, go, true);
}
const button = (text, f) =>
  Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick: f });
function named() {
  line.hidden = !p;
  if (!p) return;
  const link = document.createElement('a');
  link.href = 'https://superspl.at/scene/' + p.id;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'SuperSplat';
  const words = [p.name, p.by && S.say('scBy', { who: p.by }), p.licence].filter(Boolean).join(' · ');
  if (shut && shut !== 'full') line.replaceChildren(S['sc_' + shut] || S.sc_broken, ' ', link);
  else
    line.replaceChildren(
      words + (words ? ' · ' : ''),
      link,
      ' ',
      ...(up()
        ? [button(wish() === 'many' ? S.scFew : S.scMany, swap)]
        : one && !shut
          ? ['· ' + S.scWait]
          : [button(S.say('scLoad', { mb: need().mb }), () => question(p.id, need().mb, again))]),
    );
}

// ---------- the heights ----------
// everything that stands on the ground is drawn anew at its new height
function relay(g, tag) {
  if (tag === lifted()) return;
  lay(g, tag);
  for (const ch of CH.values()) if (ch.d) todo.add(ch);
}
async function heights(tag) {
  asked = tag;
  if (!tag) return relay(null, '');
  try {
    const r = await fetch(`${API}splat?v=${tag}`, { headers: guest() }),
      g = r.ok ? await r.json() : null;
    if (asked !== tag) return undefined;
    if (!g || wrong(g, 0, 0, 1e6, 1e6)) throw new Error('heights');
    relay(g, tag);
    tell();
  } catch (e) {
    setTimeout(() => {
      if (asked === tag) asked = '';
    }, 8000);
  }
  return undefined;
}
// the scene was published anew since it was measured: many squares are higher or lower than they were
const other = (a, b) => a.h.reduce((n, v, i) => n + (Math.abs(v - b.h[i]) > 5 ? 1 : 0), 0) > a.h.length * 0.05;
async function tell() {
  const g = one && one.grid;
  if (!g || told === p.sig || !here.me || here.me.id !== here.place.id) return;
  if (p.earth && (lifted() !== p.earth || !other(g, { h: grid() }))) return;
  told = p.sig;
  try {
    const was = p,
      r = await post('splat', { m: p.m, sig: p.sig, ...g });
    if (p === was) p.earth = r.earth;
  } catch (e) {
    // the next opening of this world tries again
  }
}
// the heights that everybody uses, at the middles of the squares of our own grid
const grid = () => {
  const { x, z, step, n, h } = one.grid;
  return h.map((_, i) => Math.round(lift(x + ((i % n) + 0.5) * step, z + (Math.floor(i / n) + 0.5) * step) * 10));
};

// ---------- opening and closing ----------
const again = () => (key = '');
function close() {
  if (one) spend(one.id, one.mb);
  if (one && one.state !== 'shut') one.stop();
  one = null;
  shut = '';
}
function open() {
  if (!gl.capabilities.isWebGL2) {
    shut = 'card';
    return;
  }
  const { most } = need(),
    me = new One({
      gl,
      id: p.id,
      at: { x: p.at[0], y: p.up, z: p.at[1], turn: (p.turn * Math.PI) / 180, scale: p.size },
      most,
      mb: left(p.id),
      told: (what, why, more) => {
        if (one !== me) return;
        if (what === 'shut') {
          shut = why;
          console.warn('scan', p.id, why, more || '');
        }
        if (what === 'walls') tell();
        named();
      },
    });
  one = me;
}
// once a picture: does what stands here fit what the server says. eye: the camera
function tend(eye) {
  const q = (here.place && here.place.splat) || null,
    ok = q ? may(q.id, need().mb) : '',
    now = q ? [q.sig, q.m, wish(), ok].join() : '';
  if (now !== key) {
    key = now;
    close();
    p = q;
    unasked();
    if (ok === 'yes') open();
    named();
  }
  // again and again, because the card may be taken by the question about models
  if (q && !ok) question(q.id, need().mb, again);
  if (q && q !== p) {
    p = q; // told anew with another object: a name or the heights may be new
    named();
  }
  const tag = (q && q.earth) || '';
  if (tag !== asked) heights(tag);
  const seen = up();
  Plain.plain(seen ? null : land());
  if (!one || one.state !== 'open') return;
  eye.updateMatrixWorld();
  if (seen && !one.splats.root.parent) scene.add(one.splats.root);
  one.draw(eye, performance.now(), !styled() ? 0 : modelled() ? 2 : 1, document.hidden);
  if (up() !== seen) named();
}
// a graphics card that was away has forgotten everything
gl.domElement.addEventListener('webglcontextrestored', () => {
  key = '';
});

// ---------- for whoever flies (place.js) ----------
// the walls and the earth of this place go into the space of a pilot, and out of it again
function harden(space, x, z) {
  space.rock = up() ? one.walls : null;
  space.ground = up() ? one.low : Plain.earth();
  Plain.blocks(space, x, z);
}
// how high one stands: on the street, or on a roof
const floor = (x, z) => (up() && one.grid ? rise(one.grid, x, z) : lift(x, z));
// are the walls there, or will none come
const stands = () => !one || !!shut || !!one.walls;
// where the first flight begins: where the scene itself does
function begin() {
  if (!up() || !one.grid || begun === p.sig) return null;
  begun = p.sig;
  const [x, z, turn] = one.grid.start;
  return { x, z, turn };
}
// for whoever looks for a fault: numbers of now
const facts = () => one && { state: one.state, shut, shown: one.shown, budget: one.budget, mb: one.mb, lost: one.lost };

export { begin, facts, floor, harden, stands, tend, up };

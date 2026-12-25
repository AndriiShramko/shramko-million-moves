// The texts over the world: what could be said at all, what hides behind a house, and where it stands in every picture (texts.js finds the places).
import { herePlot, place } from './quiet-bar.js';
import { blocks, under } from './quiet-room.js';
import { $, A, C, LH, P, app, cam, lordAt, nameOf, quiet, target } from './quiet-state.js';
import { asked, faceOf, life, taskOf } from './quiet-tasks.js';
import * as X from './texts.js';
import { THREE as T } from './three.js';
import { WORDS as S } from './words.js';

// ---------- texts over the world ----------
const sizes = new Map(),
  els = new Map(),
  mem = X.memory();
// one text laid out where nobody sees it, to know its size
let rule;
const V = new T.Vector3();
function size(cls, text) {
  const k = cls + '|' + text;
  let s = sizes.get(k);
  if (!s) {
    rule.className = 'tag ' + cls;
    rule.textContent = text;
    s = [rule.offsetWidth, rule.offsetHeight];
    rule.className = '';
    rule.textContent = '';
    if (sizes.size > 1500) sizes.clear();
    sizes.set(k, s);
  }
  return s;
}
const ink = (c) => {
  const v = parseInt(String(c || '#888888').slice(1), 16);
  return (v >> 16) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11 > 165 ? '#23262e' : '#ffffff';
};
let pool = [],
  walls = [],
  band = 0,
  shown = [],
  late = [];
const put = (id, kind, cls, text, o) => {
  const s = size(cls, text),
    c = Object.assign({ id, kind, cls, text, w: s[0], h: s[1], x: -1, y: -1 }, o);
  pool.push(c);
  return c;
};
// the parts of a thing that are big enough to hide a person
const solid = (d) =>
  d.hides ||
  (d.hides = d.solid
    ? d.look
        .filter((b) => !b[7] && b[3] > 1.4 && b[4] > 1.2 && b[5] > 0.8)
        .sort((a, b) => b[3] * b[4] * b[5] - a[3] * a[4] * a[5])
        .slice(0, 6)
    : []);
// five times a second: what could be said at all, what lies under a button, what hides behind a house
function gather(t) {
  band = X.band(app.dist, band);
  pool = [];
  const me = app.me,
    r = app.dist * 1.5 + 14,
    close = (x, z) => Math.abs(x - target.x) < r && Math.abs(z - target.z) < r,
    list = [...A.values(), ...app.ST.filter((a) => a.text)],
    plates = new Set();
  place(t);
  if (app.seen(0))
    for (const q of app.M.plots) {
      const p = P.get(q.p);
      if (!p || !close(q.x, q.z) || (q.p === herePlot && band < 2)) continue;
      plates.add(q.p);
      const g = !q.no && asked(q.p).length ? C.sign(taskOf(q.p), life()) : null;
      put(
        'w' + q.p + (q.no ? '/' + q.no : ''),
        'world',
        'yard' + (g && g.cls === 'help' ? ' asks' : ''),
        q.no ? S.say('w_field', { world: nameOf(q.p), n: q.no }) : nameOf(q.p),
        { plot: q, tint: p.color, world: q.p },
      );
    }
  for (const a of list) {
    const my = me && a.id === me.hero;
    if (!close(a.x, a.z) || !(my ? app.vis(a.lv) : app.seen(a.lv)) || (a.g && !a.g.visible)) continue;
    const p = P.get(a.p),
      group = 'a' + a.id;
    if (a.say && t > a.say.till) a.say = null;
    if (a.say)
      put('s' + a.say.n, a.say.kind, 'say' + (a.say.voice ? ' voice' : ''), a.say.text, {
        a,
        group,
        voice: a.say.from,
      });
    if (quiet.tapped === a.id && quiet.card && quiet.card.kind === 'thing')
      put('t' + a.id, 'tap', 'lab', a.d.name, { a, group });
    if (a.d.kind === 'person') {
      if (my) put('me', 'me', 'who mine', S.you, { a, group });
      else if (p && p.guest) {
        if (!band) put('n' + a.id, 'who', 'who', p.name, { a, group });
      } else if (p && !(plates.has(a.p) && lordAt(a.x, a.z) === a.p))
        put('n' + a.id, 'player', 'who', p.name, { a, group });
    } else if (band < 2 && faceOf(a, p)) {
      const k = taskOf(a.p),
        g = C.sign(k, life());
      if (g) put('h' + a.id, 'help', g.cls, g.text, { a, group: 'h' + a.id, task: k });
      else if (!band) put('n' + a.id, 'who', 'who', a.d.name, { a, group });
    }
    if (a.text && !band) put('l' + a.id, 'label', 'lab', a.text, { a, group });
  }
  if (!band)
    for (const w of app.M.worlds)
      for (const [i, z] of w.zones.entries())
        if (close(z.x, z.z) && app.seen(z.level || 0))
          put('z' + w.p + i, 'zone', 'zone', z.name, { at: [z.x, (z.level || 0) * LH + 0.3, z.z], world: w.p });
  quiet.marks = quiet.marks.filter((m) => t < m.till);
  for (const m of quiet.marks) if (app.seen(m.lv)) put('d' + m.n, 'answer', 'say', m.text, { at: m.at });
  walls = [];
  for (const a of [...list, ...app.ST]) {
    if (!a.d.solid || !close(a.x, a.z) || !app.vis(a.lv)) continue;
    const y = a.g ? a.g.position.y : a.ly,
      s = a.size || 1;
    for (const b of solid(a.d))
      walls.push([
        a.x + (b[0] - b[3] / 2) * s,
        y + b[1] * s,
        a.z + (b[2] - b[5] / 2) * s,
        a.x + (b[0] + b[3] / 2) * s,
        y + (b[1] + b[4]) * s,
        a.z + (b[2] + b[5] / 2) * s,
        a.id,
      ]);
  }
  const eye = [cam.position.x, cam.position.y, cam.position.z];
  for (const c of pool)
    if (c.kind !== 'world' && !(c.kind === 'answer')) {
      const q = c.a
        ? [c.a.x, (c.a.g ? c.a.g.position.y : c.a.ly) + (c.a.tall || 1) * (c.a.size || 1) * 0.75, c.a.z]
        : c.at;
      c.hidden = c.kind !== 'me' && c.kind !== 'tap' && X.behind(eye, q, walls, c.a && c.a.id);
    }
  under();
}
// where on the screen a point of the world lies, and how near it is: 1 for the middle of the picture
const project = (c, x, y, z) => {
  const d = cam.position.distanceTo(V.set(x, y, z));
  V.project(cam);
  c.x = V.z > 1 ? -9 : ((V.x + 1) / 2) * innerWidth;
  c.y = ((1 - V.y) / 2) * innerHeight;
  c.k = (app.dist * 1.012) / d;
};
function frame(t) {
  if (quiet.snap) {
    quiet.snap = false;
    $('c').toBlob((b) => {
      if (!b) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = 'million-moves.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 9000);
    }, 'image/png');
  }
  if (t > quiet.slowAt) {
    quiet.slowAt = t + 200;
    gather(t);
  }
  const w = innerWidth,
    h = innerHeight;
  for (const c of pool) {
    if (c.a) {
      const a = c.a;
      if (a.g) project(c, a.g.position.x, a.g.position.y + a.tall * a.size + (a.hand ? 0.9 : 0.35), a.g.position.z);
      else project(c, a.x, a.ly + a.tall + 0.45, a.z);
    } else if (c.at) project(c, c.at[0], c.at[1], c.at[2]);
    else {
      // the name of a world stands over its middle; when the middle is outside the picture, over the nearest part of its land that is inside
      const q = c.plot;
      project(c, q.x + 0.5, 1.2, q.z + 0.5);
      if (c.x < 40 || c.x > w - 40 || c.y < 60 || c.y > h - 40)
        project(
          c,
          Math.min(q.x + 10, Math.max(q.x - 9, target.x)),
          1.2,
          Math.min(q.z + 10, Math.max(q.z - 9, target.z)),
        );
    }
  }
  shown = X.layout(pool, { w, h, phone: w < 720, band, blocks }, mem, t);
  late = late.filter((r) => t < r.till);
  const on = new Map(shown.map((r) => [r.id, r]));
  for (const c of pool) {
    const r = on.get(c.id);
    if (!r) continue;
    r.c = c;
    let q = els.get(c.id);
    if (!q || q.text !== c.text || q.cls !== c.cls) {
      if (q) q.e.remove();
      const e = document.createElement('div');
      e.className = 'tag ' + c.cls;
      e.textContent = c.text;
      e.style.opacity = 0;
      if (c.tint) {
        e.style.background = c.tint;
        e.style.color = ink(c.tint);
      }
      $('labels').append(e);
      q = { e, text: c.text, cls: c.cls, born: t };
      els.set(c.id, q);
    }
    q.gone = 0;
    q.r = r;
    q.e.style.transform = `translate(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px) scale(${r.s})`;
    if (t > q.born) q.e.style.opacity = r.a;
    q.e.style.zIndex = Math.round(r.k * 100);
  }
  for (const [id, q] of els)
    if (!on.has(id)) {
      if (!q.gone) {
        if (['say', 'tome', 'talk', 'help'].includes(q.r.kind)) late.push(Object.assign({}, q.r, { till: t + 1500 }));
        q.gone = t + 170;
        q.e.style.opacity = 0;
      } else if (t > q.gone) {
        q.e.remove();
        els.delete(id);
      }
    }
}

// where on the screen a thing with this name is, or the nearest one to the middle: for the checks in a browser
function at(name) {
  let best = 1e9,
    q = null;
  for (const a of [...A.values(), ...app.ST]) {
    if (a.d.kind === 'person' || !app.vis(a.lv) || (name && a.d.name !== name)) continue;
    const c = {};
    project(c, a.x, (a.g ? a.g.position.y : a.ly) + (a.tall || 1) * (a.size || 1) * 0.5, a.z);
    const d = Math.hypot(c.x - innerWidth / 2, c.y - innerHeight / 2);
    if (d < best) {
      best = d;
      q = [c.x, c.y];
    }
  }
  return q;
}

const readyOver = () => {
  rule = document.createElement('div');
  rule.style.visibility = 'hidden';
  $('labels').append(rule);
};

export { at, band, frame, late, pool, project, readyOver, shown };

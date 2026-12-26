// The screen "Set up everything" inside the window of the flight: every setting of pilot.js in folded groups, a search over all of them, the
// curves of the sticks, the switches of a radio, the keys, and the pilot's own profiles. The first window of the flight stays short: which
// drone, how strong it is and how it is steered. Words of the settings come from the simulator (G.texts) in the languages it has.
import { panel, take } from './bring.js';
import { on, renew } from './cockpit.js';
import { G, P } from './engine.js';
import { draw as back } from './hangar.js';
import { dress as live } from './instruments.js';
import { btn, el, seat, set } from './seat.js';
import { betaflight, pid, rates, throttle } from './settings-feel.js';
import { hands, keys, lights, radio } from './settings-hands.js';
import { copy } from './windows.js';
import { WORDS as S } from './words.js';

// What is drawn now
export const page = {
  flipping: '',
  timer: 0,
  note: '',
};

const QUIET = ['crosshair.shape', 'crosshair.color', 'crosshair.opacity'],
  UNIT = { deg: '°', pct: '%', x: '×', per_s: 'fsPerS', ms: 'fsMs', s: 'fsS', mps: 'fsMps', mps2: 'fsMps2' };

const lang = (document.documentElement.lang || 'en').split('-')[0],
  T = Object.assign({}, G.texts.en, G.texts[lang]),
  W = Object.assign({}, G.words.en, G.words[lang]),
  fill = (t, o) => String(t || '').replace(/\{(\w+)\}/g, (m, n) => (o && o[n] !== undefined ? o[n] : m)),
  t = (k, o) => fill(T[k], o),
  mine = (id) => 'fs_' + id.replace(/\W/g, '_');

const label = (id) => S[mine(id)] || T['set.' + id] || id,
  help = (id) =>
    S[mine(id) + 'H'] !== undefined ? S[mine(id) + 'H'] : QUIET.includes(id) ? '' : T['set.' + id + '.help'] || '',
  option = (id, o) => S[mine(id) + '_' + o] || T['set.' + id + '.opt.' + o] || o,
  unit = (u) => (u ? S[UNIT[u]] || UNIT[u] || '' : '');

let box = null,
  wide = new Set(),
  rows = [],
  heads = [];

const refresh = () => {
    for (const r of rows) r();
    for (const h of heads) h();
  },
  touch = (id) => {
    live(id);
    refresh();
  };

// what the nature of the place decides while one is in it (nature.js): the line says so and waits. The own value stays and holds again at home
function decided(id) {
  const n = (on && seat.place.nature) || {};
  if (id === 'physics.gravity' && n.gravity !== undefined) return S.say('flGrav', { n: n.gravity });
  if (id.startsWith('wind.') && n.wind !== undefined) return S.say('flWindIs', { n: n.wind });
  return '';
}

// one line of the screen: its name, what sets it, the way back to the first value, and what it does
function row(id, control, again, extra) {
  const d = el('div', 'fs-row'),
    top = el('div', 'fs-top'),
    name = el('span', 'n', label(id)),
    r = btn(
      '↺',
      () => {
        P.reset(id);
        again();
        touch(id);
      },
      'fs-re',
    ),
    h = help(id);
  d.dataset.id = id;
  r.title = S.fsFirst;
  r.setAttribute('aria-label', S.fsFirst + ': ' + label(id));
  top.append(name, control, r);
  d.append(top);
  if (extra) d.append(extra);
  if (h) d.append(el('p', 'dim', h));
  const here = decided(id);
  if (here) {
    d.append(el('p', 'fact', S.say('fsHere', { what: here })));
    for (const e of top.querySelectorAll('input, select, button')) e.disabled = true;
  }
  const idle = P.with(id) ? el('span', 'fs-idle', S['fsOnly_' + P.with(id)]) : null;
  if (idle) name.append(' ', idle);
  rows.push(() => {
    if (idle) idle.hidden = P.works(id);
    r.style.visibility = P.changed(id) ? '' : 'hidden';
    d.classList.toggle('set', P.changed(id));
    d.classList.toggle('off', !P.shown(id));
    again();
  });
  return d;
}

function plain(id) {
  const d = P.D[id];
  if (d.type === 'bool') {
    const c = el('input');
    c.type = 'checkbox';
    c.setAttribute('role', 'switch');
    c.setAttribute('aria-label', label(id));
    c.onchange = () => {
      P.put(id, c.checked);
      touch(id);
    };
    return row(id, c, () => {
      c.checked = P.get(id);
    });
  }
  if (d.type === 'enum') {
    const c = el('select');
    c.setAttribute('aria-label', label(id));
    for (const o of d.options) {
      const e = el('option', '', option(id, o));
      e.value = o;
      c.append(e);
    }
    c.onchange = () => {
      P.put(id, c.value);
      touch(id);
    };
    return row(id, c, () => {
      c.value = P.get(id);
    });
  }
  const pair = el('span', 'fs-num'),
    a = el('input'),
    b = el('input');
  for (const e of [a, b]) {
    e.min = d.min;
    e.max = d.max;
    e.step = d.step;
    e.setAttribute('aria-label', label(id));
  }
  a.type = 'range';
  b.type = 'number';
  b.inputMode = 'decimal';
  const u = el('span', 'u', unit(d.unit));
  a.oninput = () => {
    b.value = a.value;
  };
  a.onchange = () => {
    P.put(id, +a.value);
    touch(id);
  };
  b.onchange = () => {
    if (b.value !== '') P.put(id, +b.value);
    touch(id);
  };
  pair.append(a, b, u);
  return row(id, pair, () => {
    const v = P.get(id);
    if (document.activeElement !== b) b.value = v;
    a.value = v;
  });
}

const cell = (name, v, f) => {
  const i = el('input');
  i.type = 'number';
  i.inputMode = 'decimal';
  i.setAttribute('aria-label', name);
  i.value = v;
  i.onchange = () => f(i.value, i);
  return i;
};

// the few settings that most people look for; each of them stands in its own group too
function often() {
  const d = el('div', 'fs-often');
  d.append(el('h3', '', S.fsOften), ...P.often().map(plain));
  return d;
}

// everything as on the first day
function anew() {
  const d = el('div', 'fs-anew'),
    out = el('p', 'fact'),
    b = btn(S.fsAnew, () => {
      P.fresh();
      renew();
      touch('*');
      out.textContent = S.fsAnewDone;
    });
  d.dataset.find = S.fsAnew + ' ' + S.fsAnewFind;
  out.setAttribute('role', 'status');
  d.append(b, out);
  heads.push(() => {
    const n = P.count();
    b.hidden = !n;
    if (n) out.textContent = '';
  });
  return d;
}

const model = (id) => (S['fl_' + id] ? S['fl_' + id] + ' · ' : '') + G.drones[id].name.replace(/ class,/, ',');

function drones() {
  const d = el('div', 'fs-row'),
    top = el('div', 'fs-top'),
    s = el('select');
  s.setAttribute('aria-label', S.flDrone);
  d.dataset.find = S.flDrone + ' ' + Object.keys(G.drones).map(model).join(' ');
  for (const id of Object.keys(G.drones)) {
    const o = el('option', '', model(id));
    o.value = id;
    s.append(o);
  }
  s.onchange = () => {
    set.drone = s.value;
    P.reset();
    renew();
    refresh();
  };
  rows.push(() => {
    s.value = set.drone;
  });
  top.append(el('span', 'n', S.flDrone), s);
  d.append(top, el('p', 'dim', S.fsDroneH));
  return d;
}

function profiles() {
  const d = el('div', 'fl-dev fs-prof'),
    out = el('p', 'fact'),
    list = el('div', 'fl-chips'),
    name = el('input'),
    text = el('input');
  out.setAttribute('role', 'status');
  name.maxLength = 40;
  name.placeholder = S.fsName;
  name.setAttribute('aria-label', S.fsName);
  text.placeholder = S.fsPaste;
  text.setAttribute('aria-label', S.fsPaste);
  text.spellcheck = false;
  const use = (o, called) => {
    const was = set.drone;
    P.apply(o);
    if (set.drone !== was) renew();
    touch('*');
    out.textContent =
      S.say('fsUsed', { name: called || o.name || S.fsNoName, drone: model(set.drone).split(' · ')[0] }) +
      ' ' +
      S.say('fsSet', { n: P.count() }) +
      (o.left ? ' ' + S.say('fsLeft', { n: o.left, list: o.odd.slice(0, 4).join(', ') }) : '') +
      (o.fit ? ' ' + S.say('fsFit', { n: o.fit, list: o.bent.slice(0, 4).map(label).join(', ') }) : '');
    draw();
  };
  const undo = btn(S.fsUndo, () => {
      const was = set.drone;
      if (P.undo()) {
        if (set.drone !== was) renew();
        touch('*');
        out.textContent = S.fsUndone;
      }
    }),
    draw = () => {
      list.textContent = '';
      for (const e of set.saved) {
        const g = el('span', 'fs-saved'),
          x = btn('×', () => {
            P.forget(e.name);
            draw();
          });
        x.setAttribute('aria-label', S.say('fsForget', { name: e.name }));
        x.title = x.getAttribute('aria-label');
        g.append(
          btn(e.name, () => use(P.read(e.line), e.name)),
          x,
        );
        list.append(g);
      }
      undo.hidden = !set.before;
    };
  const r1 = el('div', 'fs-two'),
    r2 = el('div', 'fs-two'),
    cb = btn(S.fsCopy, () => copy(P.line(name.value), cb, S.fsCopy));
  r1.append(
    name,
    btn(S.fsSave, () => {
      if (P.save(name.value)) {
        out.textContent = S.say('fsSaved', { name: P.tidy(name.value) });
        name.value = '';
        draw();
      } else name.focus();
    }),
    cb,
  );
  r2.append(
    text,
    btn(S.fsUse, () => {
      if (/^\s*\{/.test(text.value)) return void take(text.value, () => show(box)); // the settings of the simulator as text
      const o = P.read(text.value);
      if (!o || (!o.n && !o.drone)) {
        out.textContent = S.fsBad;
        return;
      }
      text.value = '';
      use(o);
    }),
  );
  d.append(
    el('h3', '', S.fsMine),
    el('p', 'dim', S.fsMineH),
    list,
    r1,
    r2,
    undo,
    out,
    panel(() => show(box)),
  );
  d.dataset.find = S.fsMine + ' ' + S.fsPaste + ' ' + S.fbHow;
  draw();
  return d;
}

const special = { 'tune.rates': rates, 'tune.throttle': throttle, 'tune.pid': pid };

function show(into) {
  box = into;
  box.textContent = '';
  rows = [];
  heads = [];
  page.flipping = '';
  page.note = '';
  const head = el('div', 'row fs-head'),
    find = el('input'),
    none = el('p', 'dim', S.fsNone),
    build = el('p', 'fact', S.fsBuild),
    groups = [];
  find.type = 'search';
  find.placeholder = S.fsFind;
  find.setAttribute('aria-label', S.fsFind);
  none.hidden = true;
  const prof = profiles(),
    first = often(),
    zero = anew();
  let every = set.by !== 'touch';
  head.append(
    btn('← ' + S.fsBack, () => {
      const R = radio();
      if (R) R.flip(null);
      back();
    }),
    find,
  );
  box.append(el('h2', '', S.fsAll), head, first, build, zero, prof, none);
  heads.push(() => {
    build.hidden = !P.own();
  });
  const suits = on && seat.ride.fits; // a boat has no rates: what means nothing to the vehicle is not shown, and not changed either
  for (const [g, ids] of P.GROUPS) {
    if (suits && !suits.includes(g)) continue;
    const d = el('details', 'fs-group'),
      sum = el('summary'),
      n = el('span', 'fs-n'),
      inner = [],
      again = btn(S.fsAgain, () => {
        P.reset(...ids);
        if (g === 'sticks') set.keys = {};
        P.reset();
        touch('*');
      });
    d.dataset.g = g;
    d.open = wide.has(g);
    d.ontoggle = () => {
      if (!find.value) {
        if (d.open) wide.add(g);
        else wide.delete(g);
      }
    };
    sum.append(el('b', '', S['fg_' + g]), n, el('span', 'dim', S['fg_' + g + 'H']));
    if (g === 'drone') inner.push(drones());
    for (const id of ids) inner.push(special[id] ? special[id]() : plain(id));
    if (g === 'rates') inner.push(betaflight());
    if (g === 'sticks') inner.push(hands(), keys());
    d.append(sum, ...inner, again);
    box.append(d);
    groups.push([d, inner]);
    heads.push(() => {
      const k = ids.filter((id) => P.shown(id) && P.changed(id)).length + (g === 'sticks' && P.keysChanged() ? 1 : 0);
      n.textContent = k ? S.say('fsN', { n: k }) : '';
      again.hidden = !k;
    });
  }
  // fingers on a glass: what only a radio, a gamepad or a keyboard needs waits behind one button, and the search finds it anyway
  const more = btn(
    S.fsEvery,
    () => {
      every = true;
      find.oninput();
    },
    'fs-every',
  );
  box.append(more);
  const fits = (r) => every || (r.dataset.id ? P.works(r.dataset.id) : r.dataset.with !== 'other');
  find.oninput = () => {
    const q = find.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let any = false;
    for (const [d, inner] of groups) {
      let hit = false;
      const whole = q.length && q.every((w) => d.querySelector('b').textContent.toLowerCase().includes(w));
      for (const r of inner) {
        const id = r.dataset.id,
          text = (
            (r.dataset.find || '') +
            ' ' +
            (id ? [id, label(id), help(id), ...(P.D[id].options || []).map((o) => option(id, o))].join(' ') : '')
          ).toLowerCase(),
          ok = q.length ? whole || q.every((w) => text.includes(w)) : fits(r);
        r.hidden = !ok;
        hit = hit || ok;
      }
      d.hidden = !hit;
      d.open = q.length ? hit : wide.has(d.dataset.g);
      any = any || hit;
    }
    none.hidden = any;
    const about = (e) => !q.length || q.every((w) => e.dataset.find.toLowerCase().includes(w));
    prof.hidden = !about(prof);
    zero.hidden = !about(zero);
    first.hidden = !!q.length;
    more.hidden = every || !!q.length;
    none.hidden = any || !prof.hidden || !zero.hidden;
  };
  find.oninput();
  refresh();
  clearInterval(page.timer);
  page.timer = setInterval(lights, 120);
}

export { box, cell, fill, label, refresh, row, rows, show, t, touch, W };

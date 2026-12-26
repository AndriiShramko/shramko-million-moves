// The settings that make how a drone answers the sticks: rates, throttle, PID, each with its curve, and the text of a real drone
// (Betaflight).
import { G, P } from './engine.js';
import { switches } from './radio-pad.js';
import { btn, el } from './seat.js';
import { radio } from './settings-hands.js';
import { W, cell, label, refresh, row, t, touch } from './settings.js';
import { copy } from './windows.js';
import { WORDS as S } from './words.js';

const NS = 'http://www.w3.org/2000/svg',
  LINES = [
    ['roll', '#e4572e'],
    ['pitch', '#2f7dd1'],
    ['yaw', '#4f9a3c'],
  ];

// a long word at the head of a narrow column may break between its syllables
const soft = (x) =>
  x.replace(/([аеёиоуыэюяaeiouy])(?=[бвгджзклмнпрстфхцчшщbcdfghjklmnpqrstvwxz][аеёиоуыэюяaeiouy]..)/gi, '$1\u00ad');

function chart(all, title) {
  const s = document.createElementNS(NS, 'svg'),
    top = Math.max(1, ...all.flatMap((e) => e[1]));
  s.setAttribute('viewBox', '0 0 220 110');
  s.setAttribute('class', 'fs-chart');
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', title);
  for (const [color, l] of all) {
    const p = document.createElementNS(NS, 'polyline');
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', color);
    p.setAttribute('stroke-width', '2.4');
    p.setAttribute(
      'points',
      l.map((v, i) => (4 + (i / (l.length - 1)) * 212).toFixed(1) + ',' + (106 - (v / top) * 100).toFixed(1)).join(' '),
    );
    s.append(p);
  }
  return s;
}

function rates() {
  const id = 'tune.rates',
    body = el('div', 'fs-tab'),
    pick = el('select');
  let seen = '';
  pick.setAttribute('aria-label', t('rates.type'));
  for (const k of Object.keys(G.RATE_FIELDS)) {
    const o = el('option', '', t('rates.typeName.' + k));
    o.value = k;
    pick.append(o);
  }
  pick.onchange = () => {
    const from = P.get(id);
    if (from.type === pick.value) return;
    P.put(id, G.fitRates(from, pick.value).config);
    touch(id);
  };
  const put = (c) => {
    P.put(id, c);
    touch(id);
  };
  const again = () => {
    const c = P.get(id),
      sig = JSON.stringify(c);
    if (sig === seen) return;
    seen = sig;
    pick.value = c.type;
    const F = G.RATE_FIELDS[c.type],
      g = el('div', 'fs-grid'),
      full = G.fullStickRates(c),
      deg = (v) => Math.round(v) + ' ' + S.fsDps;
    g.append(
      el('span'),
      ...F.map((f) => el('span', 'h', soft(t('rates.field.' + f.name)))),
      el('span', 'h', soft(t('rates.max'))),
    );
    for (const [a, color] of LINES) {
      const n = el('span', 'n', W['axis.' + a]);
      n.style.color = color;
      g.append(
        n,
        ...F.map((f) => {
          const i = cell(W['axis.' + a] + ', ' + t('rates.field.' + f.name), G.shownText(f, c[a][f.key]), (v) => {
            const r = G.readField(f, v);
            if (r.ok) put(G.withField(P.get(id), a, f.key, r.stored));
            else {
              seen = '';
              refresh();
            }
          });
          i.step = f.scale;
          i.min = +(f.min * f.scale).toFixed(3);
          i.max = +(f.max * f.scale).toFixed(3);
          return i;
        }),
        el('b', '', deg(full[a])),
      );
    }
    const more = el('div', 'fs-more'),
      lim = cell(t('rates.limit'), c.rateLimit, (v) => {
        const r = G.readRateLimit(v);
        if (r.ok) put(Object.assign(G.copyRates(P.get(id)), { rateLimit: r.stored }));
        else {
          seen = '';
          refresh();
        }
      }),
      l = el('label', '', t('rates.limit') + ' ');
    lim.min = G.RATE_LIMIT_MIN;
    lim.max = G.RATE_LIMIT_MAX;
    l.append(lim, el('span', 'u', S.fsDps));
    more.append(l);
    if (c.type === 'QUICK') {
      const q = el('input'),
        ql = el('label', 'c');
      q.type = 'checkbox';
      q.checked = !!c.quickRcExpo;
      q.onchange = () => put(Object.assign(G.copyRates(P.get(id)), { quickRcExpo: q.checked }));
      ql.append(q, ' ' + t('rates.quickRcExpo'));
      more.append(ql);
    }
    const cb = btn(t('rates.copy'), () => copy(G.ratesCli(P.get(id)), cb, t('rates.copy')));
    body.replaceChildren(
      g,
      chart(
        LINES.map(([a, color]) => [color, G.curveSamples(c, a, 41)]),
        t('rates.chart', { roll: Math.round(full.roll), pitch: Math.round(full.pitch), yaw: Math.round(full.yaw) }),
      ),
      more,
      cb,
    );
  };
  return row(id, pick, again, body);
}

function throttle() {
  const id = 'tune.throttle',
    body = el('div', 'fs-tab'),
    more = el('div', 'fs-more'),
    draw = el('div'),
    put = (k, v) => {
      if (v !== '') P.put(id, Object.assign({}, P.get(id), { [k]: +v }));
      touch(id);
    },
    a = cell('Mid', 0, (v) => put('mid', v)),
    b = cell('Expo', 0, (v) => put('expo', v));
  for (const i of [a, b]) {
    i.min = 0;
    i.max = 100;
  }
  const la = el('label', '', 'Mid '),
    lb = el('label', '', 'Expo ');
  la.append(a);
  lb.append(b);
  more.append(la, lb);
  body.append(more, draw);
  return row(
    id,
    el('span'),
    () => {
      const c = P.get(id);
      if (document.activeElement !== a) a.value = c.mid;
      if (document.activeElement !== b) b.value = c.expo;
      draw.replaceChildren(
        chart([['#6b4fb3', Array.from({ length: 41 }, (_, i) => G.throttleCurve(i / 40, c))]], label(id)),
      );
    },
    body,
  );
}

function pid() {
  const id = 'tune.pid',
    g = el('div', 'fs-grid five'),
    all = [];
  g.append(el('span'), ...['P', 'I', 'D', 'F'].map((n) => el('span', 'h', n)));
  for (const [a, color] of LINES) {
    const n = el('span', 'n', W['axis.' + a]);
    n.style.color = color;
    g.append(n);
    for (let k = 0; k < 4; k++) {
      const i = cell(W['axis.' + a] + ', ' + 'PIDF'[k], 0, (v) => {
        const c = JSON.parse(JSON.stringify(P.get(id)));
        if (v !== '') c[a][k] = +v;
        P.put(id, c);
        touch(id);
      });
      i.min = 0;
      i.max = 250;
      all.push([i, a, k]);
      g.append(i);
    }
  }
  return row(
    id,
    el('span'),
    () => {
      const c = P.get(id);
      for (const [i, a, k] of all) if (document.activeElement !== i) i.value = c[a][k];
    },
    g,
  );
}

// what a pilot has on the real drone: the text of the command line, never run, only read
function betaflight() {
  const d = el('div', 'fs-row'),
    a = el('textarea'),
    out = el('p', 'fact');
  d.dataset.find = 'betaflight diff cli inav';
  d.dataset.with = 'other';
  a.rows = 3;
  a.placeholder = 'diff all';
  a.setAttribute('aria-label', S.fsBf);
  a.spellcheck = false;
  const go = btn(S.fsBfGo, () => {
    const r = P.betaflight(a.value),
      names = {
        rates: label('tune.rates'),
        throttle: label('tune.throttle'),
        pid: label('tune.pid'),
        idle: label('physics.idlePct'),
      };
    if (!r || (!r.got.length && !r.aux.length)) {
      out.textContent = S.fsBfNo;
      return;
    }
    const got = r.got.map((k) => names[k]),
      R = radio(),
      p = R && R.profile();
    if (p && r.aux.length) {
      const w = G.switchesFromBetaflight(r.aux, p.channels);
      if (w.switches.ranges.length) {
        R.setProfile(
          Object.assign({}, p, {
            switches: G.importOver(switches(p), w.switches).switches,
          }),
        );
        got.push(t('switches.title'));
      }
    }
    out.textContent = got.length ? S.say('fsBfGot', { list: got.join(', ') }) : S.fsBfNo;
    a.value = '';
    touch('tune.rates');
  });
  d.append(el('div', 'fs-top', ''), el('p', 'dim', S.fsBfH), a, go, out);
  d.firstChild.append(el('span', 'n', S.fsBf));
  return d;
}

export { betaflight, pid, rates, throttle };

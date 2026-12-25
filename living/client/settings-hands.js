// The settings of the hands: the channels and the switches of a radio, and the keys.
import { G, P, R } from './engine.js';
import { btn, el, set } from './seat.js';
import { W, box, fill, page, refresh, rows, t, touch } from './settings.js';
import { WORDS as S } from './words.js';

const SWITCHES = [
  'arm',
  'mode.next',
  'tilt.up',
  'tilt.down',
  'act.a',
  'act.b',
  'slide',
  'respawn.rewind',
  'respawn.start',
  'pause.toggle',
  'hud.toggle',
];

// these four belong to a drone, and a wheel with a trigger flies none
const AIR = ['arm', 'mode.next', 'tilt.up', 'tilt.down'];

const source = (i, p) => {
  const n = G.inputName(i, radio().dev.kind, p.channels);
  return n.kind === 'ch'
    ? 'CH' + n.n
    : n.kind === 'chs'
      ? `CH${n.a}/${n.b}`
      : n.kind === 'button'
        ? fill(W['armSource.button'], { n: n.n })
        : n.kind === 'buttons'
          ? fill(W['armSource.button'], { n: n.a + '/' + n.b })
          : S.say('fsAxis', { n: n.n });
};

// the arm switch that the setup found, when no range was given to it here
const armOf = (a) =>
  !a
    ? '–'
    : a.kind === 'button'
      ? fill(W['armSource.button'], { n: a.bit + 1 })
      : a.kind === 'axis'
        ? 'CH' + (a.index + 1)
        : S.fkSpace;

// the order of the channels: a channel that another stick had changes places with it
function order(p, channels, save) {
  const out = [el('h4', '', S.fsChannels), el('p', 'dim', S.fsChannelsH)],
    name = (fn) => W['axis.' + fn];
  for (const fn of ['roll', 'pitch', 'throttle', 'yaw']) {
    const r = el('div', 'fs-line'),
      s = el('select'),
      n = Math.max(channels, ...Object.values(p.axes).map((a) => a.index + 1));
    s.setAttribute('aria-label', name(fn));
    for (let i = 0; i < Math.min(n, 16); i++) {
      const o = el('option', '', 'CH' + (i + 1));
      o.value = i;
      s.append(o);
    }
    s.value = p.axes[fn].index;
    s.onchange = () => {
      const x = JSON.parse(JSON.stringify(p.axes)),
        other = Object.keys(x).find((k) => k !== fn && x[k].index === +s.value),
        own = x[fn];
      if (other) {
        x[fn] = x[other];
        x[other] = own;
      } else x[fn] = Object.assign({}, own, { index: +s.value });
      save(Object.assign({}, p, { axes: x }));
    };
    const v = btn(W['btn.reverse'], () => {
      const x = JSON.parse(JSON.stringify(p.axes));
      x[fn].invert = !x[fn].invert;
      save(Object.assign({}, p, { axes: x }));
    });
    v.setAttribute('aria-pressed', String(!!p.axes[fn].invert));
    r.append(el('span', 'n', name(fn)), s, v);
    out.push(r);
  }
  return out;
}

// the switch of the flight mode, and which mode each of its places is
function modes(p, sw, into, ask) {
  const out = [];
  const mi = G.modeInput(sw),
    m = el('div', 'fs-line');
  m.append(el('span', 'n', t('switches.mode')), el('span', 'v', mi ? source(mi, p) : '–'), ask('mode'));
  if (mi)
    m.append(
      btn(t('switches.remove'), () =>
        into({ v: 1, ranges: sw.ranges.filter((r) => r.fn !== 'angle' && r.fn !== 'horizon') }),
      ),
    );
  out.push(m);
  if (mi) {
    const at = G.modePositions(sw, mi),
      l = el('div', 'fs-line sub');
    ['low', 'mid', 'high'].forEach((k, i) => {
      const s = el('select'),
        b = el('label', '', t('switches.pos.' + k) + ' ');
      for (const o of ['acro', 'horizon', 'angle']) {
        const e = el('option', '', o[0].toUpperCase() + o.slice(1));
        e.value = o;
        s.append(e);
      }
      s.value = at[i];
      s.onchange = () => {
        const q = [...at];
        q[i] = s.value;
        into(G.setModePositions(sw, mi, q));
      };
      b.append(s);
      l.append(b);
    });
    out.push(l);
  }
  return out;
}

function hands() {
  const d = el('div');
  let seen = null;
  const again = () => {
    const R = radio(),
      p = R && R.profile(),
      sig = JSON.stringify([p, page.flipping, page.note]);
    if (sig === seen) return;
    seen = sig;
    d.textContent = '';
    if (!p) {
      d.append(el('p', 'dim', S.fsNoRadio));
      return;
    }
    const H = (x) => el('h4', '', x),
      save = (q) => {
        R.setProfile(q);
        seen = null;
        refresh();
      };
    if (p.axes) d.append(...order(p, R.channels(), save));
    const sw = p.switches || G.switchesFromProfile(p),
      into = (q) => {
        page.flipping = '';
        save(Object.assign({}, p, { switches: q }));
      },
      flip = (what) => {
        page.flipping = what;
        page.note = '';
        R.flip((input, lo, hi) => {
          page.note = t(what === 'mode' ? 'switches.assignedMode' : 'switches.assigned', {
            fn: S['fs_sw_' + what.replace('.', '_')] || t('switches.fn.' + what),
            src: source(input, p),
            lo,
            hi,
          });
          into(
            what === 'mode'
              ? G.setModePositions(sw, input, G.defaultSwitchModes())
              : G.assignRange(sw, what, input, lo, hi),
          );
        });
        again();
      },
      ask = (what) =>
        page.flipping === what
          ? btn(
              S.fsFlip,
              () => {
                page.flipping = '';
                R.flip(null);
                again();
              },
              'hot',
            )
          : btn(S.fsAssign, () => flip(what));
    d.append(H(t('switches.title')), el('p', 'dim', S.fsSwitchesH));
    if (p.axes) d.append(...modes(p, sw, into, ask));
    for (const fn of SWITCHES.filter((n) => p.axes || !AIR.includes(n))) {
      const l = el('div', 'fs-line'),
        r = sw.ranges.find((e) => e.fn === fn),
        light = el('i', 'fs-light');
      light.dataset.fn = fn;
      l.append(
        light,
        el('span', 'n', S['fs_sw_' + fn.replace('.', '_')] || t('switches.fn.' + fn)),
        el('span', 'v', r ? source(r.input, p) : fn === 'arm' ? armOf(p.arm) : '–'),
        ask(fn),
      );
      if (r) l.append(btn(t('switches.remove'), () => into({ v: 1, ranges: sw.ranges.filter((e) => e.fn !== fn) })));
      d.append(l);
    }
    if (page.note) d.append(el('p', 'fact', page.note));
    if (p.switches)
      d.append(
        btn(S.fsSwBack, () => {
          const q = Object.assign({}, p);
          delete q.switches;
          page.note = '';
          save(q);
        }),
      );
  };
  rows.push(again);
  d.dataset.find = [S.fsChannels, t('switches.title'), t('switches.mode'), 'CH AETR TAER arm switch'].join(' ');
  d.className = 'fs-row';
  d.dataset.with = 'other';
  return d;
}

// which switch is on right now
function lights() {
  if (!box || !box.isConnected) {
    clearInterval(page.timer);
    page.timer = 0;
    return;
  }
  const R = radio(),
    p = R && R.profile(),
    f = R && R.raw;
  if (!p || !f) return;
  const sw = p.switches || G.switchesFromProfile(p);
  for (const i of box.querySelectorAll('.fs-light')) i.classList.toggle('on', G.fnOn(sw, i.dataset.fn, f));
}

function keys() {
  const d = el('div', 'fs-row'),
    l = el('div', 'fs-keys'),
    out = el('p', 'fact');
  d.dataset.find = [S.fsKeys, 'keyboard WASD', ...Object.keys(P.KEYS).map((a) => S['fk_' + a])].join(' ');
  d.dataset.with = 'other';
  d.append(el('h4', '', S.fsKeys), el('p', 'dim', S.fsKeysH), l, out);
  const again = () => {
    l.textContent = '';
    for (const a of Object.keys(P.KEYS)) {
      const b = btn(P.keyName(P.key(a)), () => {
        b.textContent = S.fsPress;
        b.classList.add('hot');
        const off = () => {
            removeEventListener('keydown', on, true);
            b.onblur = null;
            again();
          },
          on = (e) => {
            e.preventDefault();
            e.stopImmediatePropagation();
            out.textContent = '';
            if (e.code !== 'Escape' && !P.setKey(a, e.code)) out.textContent = S.fsKeyNo;
            off();
            touch('keys');
          };
        addEventListener('keydown', on, true);
        b.onblur = off;
      });
      b.setAttribute('aria-label', S['fk_' + a] + ': ' + P.keyName(P.key(a)));
      const r = el('div', 'fs-line');
      r.append(el('span', 'n', S['fk_' + a]), b);
      l.append(r);
    }
    if (P.keysChanged())
      l.append(
        btn(S.fsFirst, () => {
          set.keys = {};
          P.reset();
          again();
          touch('keys');
        }),
      );
  };
  again();
  return d;
}

// the shared input of radio.js, when a radio is set up
const radio = () => (R.dev && R.dev.prof ? R : null);

export { hands, keys, lights, radio };

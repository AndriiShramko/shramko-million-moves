// The wizard that learns a remote. It asks for what the chosen vehicle needs and no more: for a drone which stick is which, how far each goes and
// what starts the motors, with the steps and the words of the simulator (G.CalibrationWizard, G.words); for a car or a boat what steers, what gives
// gas and what brakes (radio-wheel.js).
import { G, keep } from './engine.js';
import * as Garage from './garage.js';
import { pick } from './hangar.js';
import { dji, drop, known, title, use } from './radio-find.js';
import * as Wheel from './radio-wheel.js';
import { el, set } from './seat.js';
import { covers, env, rc, reset, rolls } from './sticks.js';
import { WORDS as S } from './words.js';

const lang = (document.documentElement.lang || 'en').split('-')[0],
  W = Object.assign({}, G.words.en, G.words[lang]),
  w = (k, o) => String(W[k] || '').replace(/\{(\w+)\}/g, (m, n) => (o && o[n] !== undefined ? o[n] : m));

const CALM_MS = 9000,
  STILL_MS = 2500; // nobody turns one stick for so long and forgets the other

let stepId = '',
  stepAt = 0, // nobody is told off for sticks that had no time to move yet
  few = { n: 0, at: 0 }; // how many channels have moved, and when that changed

let foundIn = 2,
  timer = 0,
  match = null;

function setup(kind, src, name, m, fresh) {
  use(kind, src, name, null);
  match = m;
  const own = fresh ? null : known(src),
    drives = rolls(Garage.way()) && !(own && own.axes && !own.wheel);
  rc.wiz = null;
  rc.learn = drives ? new Wheel.Learn(own && own.wheel) : null;
  if (!drives) four(src, name, m, own && own.axes ? own : null, fresh);
  rc.shown = stepId = '';
  few = { n: 0, at: performance.now() };
  clearInterval(timer);
  // some remotes say something only when they move, and the wizards count the time in which they rest
  timer = setInterval(() => {
    const now = performance.now();
    if (rc.wiz) rc.wiz.tick(now);
    if (rc.learn && rc.raw) rc.learn.feed(Wheel.seen(rc.dev, rc.raw), now);
  }, 100);
  draw();
  env.changed();
}

// the four sticks. own: how they were set up here before
function four(src, name, m, own, fresh) {
  const sure = m ? G.knownProfile(m, src.key, name) : null,
    p = own ? G.profileInMode(own, set.sticks) : fresh ? null : sure;
  foundIn = set.sticks;
  rc.wiz = p
    ? G.CalibrationWizard.resume(p)
    : new G.CalibrationWizard(
        src.key,
        name,
        sure && sure.channels ? { channels: sure.channels, known: sure.known } : m ? { known: m.device.id } : {},
      );
  rc.wiz.auto = true;
  if (!p) rc.wiz.start(performance.now());
}

function redo(fresh) {
  if (!rc.dev) return;
  const { kind, src, name } = rc.dev;
  setup(kind, src, name, G.recogniseSource(kind, src), fresh);
}
const check = () => redo(false),
  anew = () => redo(true);

// another vehicle was chosen in the middle of the set-up: what was learned to its end stays, also when nobody has pressed Save yet; it goes on with
// what the new one needs, or it ends when everything is known already
function change() {
  if (!rc.dev || !(rc.wiz || rc.learn)) return;
  const q = learned();
  if (q) store(q);
  if (covers(known(rc.dev.src), Garage.way())) finish(false);
  else if (!!rc.learn !== rolls(Garage.way())) check();
}

// what was learned now, as a part of the set-up of this device. The other part, for the other kind of vehicle, stays as it is
function learned() {
  const { key, src, name } = rc.dev,
    had = known(src);
  if (rc.learn)
    return rc.learn.step === 'check'
      ? { version: 1, deviceKey: key, deviceName: name, ...had, wheel: rc.learn.wheel }
      : null;
  const p = rc.wiz && rc.wiz.state.profile;
  if (!p) return null;
  const q = G.profileToSave(p, foundIn, set.sticks);
  return had && had.wheel ? { ...q, wheel: had.wheel } : q;
}

function store(q) {
  set.profiles = Object.assign({}, set.profiles, { [rc.dev.key]: q });
  set.last = rc.dev.key;
  keep();
}

function finish(save) {
  dji.leave();
  const q = save && rc.dev ? learned() : null;
  rc.wiz = rc.learn = null;
  clearInterval(timer);
  if (q) {
    store(q);
    rc.dev.prof = q;
    reset();
  } else if (rc.dev) {
    rc.dev.prof = known(rc.dev.src);
    if (!rc.dev.prof) drop();
  }
  env.changed();
  if (rc.done) rc.done(!!(save && rc.dev && rc.dev.prof));
}

const FN = ['throttle', 'yaw', 'pitch', 'roll'],
  pct = (v) => Math.max(0, Math.min(100, (v + 1) * 50));

function sub(s) {
  const md = foundIn;
  if (s.id === 'connect') return w('hint.noData');
  if (s.id === 'stir' || s.id === 'centre' || s.id === 'check') return w('sub.' + s.id);
  if (s.id === 'arm')
    return s.stage === 'ready'
      ? w('sub.arm.ready')
      : s.stage === 'active'
        ? w(s.armFlip && s.armFlip.phase === 'off' ? 'sub.arm.back' : 'sub.arm.on')
        : w(s.armSource && s.armSource.kind === 'key' ? 'sub.arm.key' : 'sub.arm.off');
  const side = G.sideOf(s.id, md),
    go = w(`sub.${side}.${s.id === 'throttle' || s.id === 'pitch' ? 'up' : 'right'}`);
  return s.stage === 'active'
    ? go
    : s.stage === 'done'
      ? w(`sub.${side}.${s.id === 'throttle' ? 'down' : 'let'}`)
      : s.target && s.target.dir === 'down'
        ? w(`sub.${side}.down`)
        : w('sub.afterStart', { move: go });
}

// two sticks: the white dot is where the stick is, the ring is where it should go
function sticks() {
  const o = el('div', 'fl-art');
  for (const k of ['L', 'R']) {
    const b = el('div', 'fl-gim');
    b.append(el('i', 'ring'), el('i', 'dot'));
    b.dataset.side = k;
    o.append(b);
  }
  return o;
}

const button = (t, f, hot, off) => {
  const b = el('button', hot ? 'big hot' : '', t);
  b.type = 'button';
  b.disabled = !!off;
  b.onclick = () => {
    f();
    draw();
  };
  return b;
};

// How many channels of this remote move when they are too few for a drone, else 0. It is clear when it has no more of them, or when nothing new has
// moved for a while
function short(channels, now) {
  const n = channels.filter((c) => c.hi - c.lo > 0.6).length;
  if (n !== few.n) few = { n, at: now };
  return n < 4 && (channels.length < 4 || now - few.at > STILL_MS) ? n : 0;
}

// that is said as soon as it is seen, with what this remote can do. Is it said now?
function tooFew(s, now) {
  const e = rc.box.querySelector('.fl-few');
  if (!e) return false;
  const n = short(s.channels, now);
  e.hidden = !(n && rc.box.closest('#hangar'));
  if (!e.hidden && e.dataset.n !== String(n)) {
    e.dataset.n = n;
    e.replaceChildren(el('p', '', S.say('whFew', { n })), ...rides());
  }
  return !e.hidden;
}

// what one can drive with a wheel and a trigger
const rides = () => ['car', 'boat'].map((like) => button(S['fl_' + like], () => pick(like), like === 'car'));

// the page of one step: buttons, bars, the choice of the mode
function build(s) {
  if (s.id !== stepId) {
    stepId = s.id;
    stepAt = performance.now();
    rc.box.dataset.step = s.id;
  }
  const act = button,
    row = el('div', 'row'),
    t = () => performance.now();
  if (s.id === 'check') row.append(act(S.flSave, () => finish(true), true, !s.can.fly));
  else if (s.can.begin) row.append(act(w('btn.start'), () => rc.wiz.begin(t()), true));
  if (s.can.next && s.id !== 'check') row.append(act(w('btn.next'), () => rc.wiz.next(t()), true));
  if (s.can.reverse && s.id !== 'check') row.append(act(w('btn.reverse'), () => rc.wiz.reverse(s.id)));
  if (s.can.skipArm) row.append(act(w('btn.skipArm'), () => rc.wiz.skipArm(t())));
  if (s.can.measureAnyway) row.append(act(w('btn.measureAnyway'), () => rc.wiz.begin(t())));
  if (s.id !== 'check' && s.can.back) row.append(act(w('btn.back'), () => rc.wiz.back()));
  if (s.id === 'check') row.append(act(w('btn.redo'), anew));
  row.append(act(w('btn.close'), () => finish(false)));
  const bars = el('div', 'fl-bars'),
    line = (name, fn) => {
      const r = el('div', 'fl-bar');
      r.dataset.fn = fn;
      const g = el('span', 'g');
      g.append(el('i'));
      r.append(el('span', 'n', name), g);
      if (s.id === 'check' && s.can.reverse) r.append(act(w('btn.reverse'), () => rc.wiz.reverse(fn)));
      bars.append(r);
    };
  if (s.id === 'check') {
    for (const f of FN) line(w('axis.' + f), f);
    line(w('axis.arm'), 'arm');
  } else
    s.channels.forEach((c, i) => {
      const r = el('div', 'fl-bar');
      r.dataset.ch = i;
      const g = el('span', 'g');
      g.append(el('i'));
      r.append(el('span', 'n', 'CH' + (i + 1)), g);
      if (s.can.pick && s.id === 'arm') r.append(act(w('btn.pick'), () => rc.wiz.pick(i, t())));
      bars.append(r);
    });
  const four = el('select');
  four.setAttribute('aria-label', w('mode.change'));
  for (const n of [1, 2, 3, 4]) {
    const o = el('option', '', w('mode.' + n));
    o.value = n;
    o.selected = set.sticks === n;
    four.append(o);
  }
  four.onchange = () => {
    set.sticks = +four.value;
    keep();
    if (s.id !== 'check') foundIn = set.sticks;
    rc.shown = '';
    draw();
  };
  const less = el('div', 'fl-few');
  less.hidden = true;
  rc.box.replaceChildren(
    el('h3', '', title()),
    four,
    el('p', 'fl-say', w(s.message.replace(/^wizard\./, '')) || w('say.' + s.id)),
    el('p', 'fl-sub', sub(s)),
    sticks(),
    el('p', 'fl-hint'),
    ...(s.id === 'stir' ? [less] : []),
    bars,
    row,
  );
}

function draw() {
  if (dji.busy && !rc.wiz) {
    dji.draw();
    return;
  }
  if (rc.learn && rc.box)
    Wheel.show(rc.box, rc.learn, title(), button, {
      again: () => (rc.learn = new Wheel.Learn()),
      close: () => finish(false),
      save: () => finish(true),
    });
  if (!rc.wiz || !rc.box) return;
  const s = rc.wiz.state,
    sig = [
      s.id,
      s.stage,
      s.result && s.result.kind,
      JSON.stringify(s.can),
      s.armSource && JSON.stringify(s.armSource),
      s.armFlip && s.armFlip.phase,
      set.sticks,
      s.channels.length,
    ].join();
  if (sig !== rc.shown) {
    rc.shown = sig;
    build(s);
  }
  const enough = !tooFew(s, performance.now()),
    h = rc.box.querySelector('.fl-hint');
  if (h) {
    const t =
      s.hint && enough && !(s.id === 'stir' && performance.now() - stepAt < CALM_MS)
        ? w(
            s.hint.key.replace(/^wizard\./, ''),
            Object.assign(
              {},
              s.hint.params,
              s.hint.params && s.hint.params.fn ? { fn: w('axis.' + s.hint.params.fn) } : {},
            ),
          )
        : '';
    if (h.textContent !== t) h.textContent = t;
  }
  const v = s.mapped,
    k = G.knobsFrom(
      { roll: v.roll, pitch: v.pitch, throttle: v.throttle, yaw: v.yaw },
      foundIn === set.sticks || s.id !== 'check' ? foundIn : set.sticks,
    ),
    T = s.target,
    lay = G.STICK_LAYOUT[foundIn],
    beat = 0.5 + 0.5 * Math.sin(performance.now() / 260);
  for (const g of rc.box.querySelectorAll('.fl-gim')) {
    const side = g.dataset.side,
      [x, y] = k[side],
      dot = g.lastChild,
      ring = g.firstChild;
    dot.style.left = pct(Number.isFinite(x) ? x : 0) + '%';
    dot.style.top = pct(Number.isFinite(y) ? -y : 0) + '%';
    let X = null,
      Y = 0;
    if (T && T.dir === 'stir') {
      X = Math.cos(performance.now() / 300) * 0.9;
      Y = Math.sin(performance.now() / 300) * 0.9;
    } else if (T && T.dir === 'centre') {
      X = 0;
      Y = lay[side].y === 'throttle' ? 1 : 0;
    } else if (T && (T.what === lay[side].x || T.what === lay[side].y) && s.stage !== 'done') {
      X = T.dir === 'right' ? beat * 0.95 : 0;
      Y = T.dir === 'up' ? -beat * 0.95 : T.dir === 'down' ? 0.95 : 0;
    }
    ring.hidden = X === null;
    if (X !== null) {
      ring.style.left = pct(X) + '%';
      ring.style.top = pct(Y) + '%';
    }
    g.classList.toggle('on', X !== null);
  }
  for (const r of rc.box.querySelectorAll('.fl-bar')) {
    const i = r.querySelector('.g i');
    if (r.dataset.ch !== undefined) {
      const c = s.channels[+r.dataset.ch];
      if (c) {
        i.style.width = pct(c.v) + '%';
        r.classList.toggle('ok', !!c.fn || (s.id === 'stir' && c.cover >= 0.8));
      }
    } else {
      const f = r.dataset.fn;
      i.style.width = (f === 'arm' ? (v.arm ? 100 : 0) : pct(v[f])) + '%';
      r.classList.toggle('ok', f === 'arm' && !!v.arm);
    }
  }
  if ((s.gauge && s.gauge.held > 0) || s.armFlip) {
    const q = s.gauge ? s.gauge.held : s.armFlip.held;
    rc.box.style.setProperty('--held', Math.round(Math.min(1, q) * 100) + '%');
  } else rc.box.style.setProperty('--held', '0%');
}

const loop = () => {
  if ((rc.wiz || rc.learn) && rc.box && rc.box.isConnected) draw();
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);

export { anew, change, check, draw, finish, match, setup, short, w };

// A remote for what drives: the wheel and the trigger of a model car, a steering wheel with pedals, one stick, two buttons, whatever moves on it.
// A car and a boat want four movements and no more: right, left, gas, brake. Each is asked for once, and from it is learned which input makes it
// and how far it goes. So nobody has to know a channel, and nothing has to be the right way round.
import { el } from './seat.js';
import { WORDS as S } from './words.js';

const MOVES = ['right', 'left', 'gas', 'brake'],
  BUTTONS = 24; // so many has a frame of the simulator

const clamp = (v) => (v > 1 ? 1 : v > 0 ? v : 0); // what is no number is no movement

const STILL = 500, // ms: so long nothing moves, and that is where everything rests
  QUIET = 0.05, // of an axis from -1 to 1: it trembles so much by itself
  MOVED = 0.4, // that much is meant
  HOME = 0.3, // back so near to where it rests, a part of its way: that is let go
  BACK = 100, // ms it has to stay there
  LONG = 1800; // ms after which somebody who does not let go is asked to

// what a remote shows now: its axes, and how far each button is pressed. The triggers of a gamepad say that in steps, all others yes or no
function seen(dev, f) {
  const l = dev.kind === 'gamepad' && navigator.getGamepads ? navigator.getGamepads() : [],
    g = l[dev.src.index];
  return { axes: f.axes, press: (i) => (g && g.buttons[i] ? g.buttons[i].value : (f.buttons >> i) & 1) };
}

// one movement is { axis, rest, end } or { button }: how far is it made, from 0 to 1
const made = (m, s) =>
  !m ? 0 : m.button === undefined ? clamp((s.axes[m.axis] - m.rest) / (m.end - m.rest)) : clamp(s.press(m.button));

// the words of all sticks here: the wheel is roll, and the trigger is pitch, away from the body is gas
const asSticks = (w, s) => ({
  roll: s ? made(w.right, s) - made(w.left, s) : 0,
  pitch: s ? made(w.gas, s) - made(w.brake, s) : 0,
  yaw: 0,
  throttle: 0,
});

// which axes and which buttons it uses
const inputs = (w) => {
  const l = Object.values(w || {});
  return {
    axes: l.filter((m) => m.button === undefined).map((m) => m.axis),
    buttons: l.filter((m) => m.button !== undefined).map((m) => m.button),
  };
};

// Learns the four movements. feed(s, now): what the remote shows; step: 'rest', one of MOVES or 'check'; wheel: what was learned
class Learn {
  constructor(wheel) {
    this.wheel = wheel ? JSON.parse(JSON.stringify(wheel)) : {};
    this.i = wheel ? MOVES.length : 0;
    this.rest = wheel ? { axes: [], press: [] } : null;
    this.calm = null; // what it showed when it moved last, and since when it rests
    this.now = null; // the movement that is made now
    this.hint = '';
  }
  get step() {
    return this.rest ? MOVES[this.i] || 'check' : 'rest';
  }
  get held() {
    return this.rest || !this.calm ? 0 : Math.min(1, this.calm.for / STILL);
  }
  feed(s, now) {
    this.s = s;
    if (!this.rest) this.settle(s, now);
    else if (this.i < MOVES.length) this.learn(s, now);
    // whoever turns further than before shows where the end really is
    else
      for (const m of Object.values(this.wheel))
        if (m.button === undefined && (s.axes[m.axis] - m.end) * (m.end - m.rest) > 0) m.end = s.axes[m.axis];
  }
  settle(s, now) {
    const c = this.calm,
      press = Array.from({ length: BUTTONS }, (_, i) => s.press(i));
    if (
      !c ||
      c.axes.some((v, i) => Math.abs(s.axes[i] - v) > QUIET) ||
      c.press.some((v, i) => Math.abs(press[i] - v) > 0.2)
    )
      this.calm = { axes: [...s.axes], press, at: now, for: 0 };
    else if ((c.for = now - c.at) >= STILL) this.rest = c;
  }
  // what is moved most of all now, an axis before a button: some triggers are both. A switch that was on from the beginning is no movement
  most(s) {
    let best = null,
      way = MOVED;
    this.rest.axes.forEach((r, axis) => {
      const d = Math.abs(s.axes[axis] - r);
      if (d > way) {
        way = d;
        best = { axis, rest: r, end: s.axes[axis] };
      }
    });
    this.rest.press.forEach((r, button) => {
      const v = s.press(button);
      if (v < 0.2) this.rest.press[button] = 0;
      else if (!best && v > 0.5 && r < 0.5) best = { button };
    });
    return best;
  }
  // it has other work already: the same button, or the same axis the same way
  taken(m) {
    return Object.values(this.wheel).some((o) =>
      m.button === undefined ? o.axis === m.axis && (o.end - o.rest) * (m.end - m.rest) > 0 : o.button === m.button,
    );
  }
  learn(s, now) {
    if (!this.now) {
      const n = this.most(s);
      if (!n) return;
      const v = n.button === undefined ? n.end : 0;
      this.now = Object.assign(n, { far: now, home: 0, low: v, high: v, last: v, since: now, old: this.taken(n) });
      this.hint = this.now.old ? 'same' : '';
      return;
    }
    const m = this.now;
    if (m.button === undefined) this.follow(m, s.axes[m.axis], now);
    // a pedal goes past zero on its way (follow), a wheel may go from one side to the other without a stop
    const pedal = m.rest === 0 && MOVES[this.i] !== 'right' && MOVES[this.i] !== 'left' && m.button === undefined;
    if ((pedal ? Math.abs(s.axes[m.axis]) : made(m, s)) > HOME) {
      m.home = 0;
      if (!m.old && now - m.far > LONG) this.hint = 'back';
      return;
    }
    m.home = m.home || now;
    if (now - m.home < BACK) return;
    this.now = null;
    if (m.old) return;
    this.hint = '';
    this.wheel[MOVES[this.i++]] =
      m.button === undefined ? { axis: m.axis, rest: m.rest, end: m.end } : { button: m.button };
  }
  // how far it goes. A browser says 0 for a pedal that has not moved yet, and in truth it rests at one of its ends: there it stands still again
  // after it was at the other one
  follow(m, v, now) {
    if ((v - m.end) * (m.end - m.rest) > 0) {
      m.end = v;
      m.far = now;
    }
    m.low = Math.min(m.low, v);
    m.high = Math.max(m.high, v);
    if (Math.abs(v - m.last) > QUIET) {
      m.last = v;
      m.since = now;
    }
    const other = v > 0 ? m.low : m.high;
    if (m.rest === 0 && Math.abs(v - other) > 1.5 && now - m.since > STILL) {
      m.rest = this.rest.axes[m.axis] = v;
      m.end = other;
      m.old = this.taken(m);
    }
  }
  // a remote without a brake drives too: it rolls out
  skip() {
    if (this.step === 'brake') this.i++;
    this.now = null;
    this.hint = '';
  }
}

const SAY = { rest: 'whRest', right: 'whRight', left: 'whLeft', gas: 'whGas', brake: 'whBrake', check: 'whCheck' },
  HINT = { same: 'whSame', back: 'whBack' },
  RIM =
    '<svg viewBox="-60 -60 120 120" aria-hidden="true"><path class="to" d="M-30 -44 A53 53 0 0 1 30 -44 M30 -44 l-15 0 M30 -44 l0 -15"/>' +
    '<g class="rim"><circle r="34"/><path d="M-34 0 H34 M0 0 V34"/><circle class="mid" r="7"/></g></svg>';

// The window of it, drawn into box. button(text, f, hot) makes a button; acts: { again, close, save }
function show(box, learn, name, button, acts) {
  const step = learn.step,
    sig = step + learn.hint;
  if (box.dataset.sig !== sig || !box.querySelector('.fl-drive')) {
    box.dataset.step = step;
    box.dataset.sig = sig;
    const row = el('div', 'row'),
      art = el('div', 'fl-art fl-drive'),
      gauge = el('div', 'fl-gauge');
    art.innerHTML = RIM;
    gauge.append(el('i', 'up'), el('i', 'dn'));
    art.append(gauge);
    art.dataset.to = step;
    if (step === 'brake') row.append(button(S.whNoBrake, () => learn.skip()));
    if (step === 'check') row.append(button(S.whGo, acts.save, true));
    if (step !== 'rest') row.append(button(S.flAgain, acts.again));
    row.append(button(S.whClose, acts.close));
    box.replaceChildren(
      el('h3', '', name),
      el('p', 'fl-say', S[SAY[step]]),
      art,
      el('p', 'fl-hint', S[HINT[learn.hint]] || ''),
      row,
    );
  }
  box.style.setProperty('--held', Math.round(learn.held * 100) + '%');
  // the picture does what the hands do, also while they show it for the first time: then an axis goes to its end
  const w = Object.assign({}, learn.wheel),
    m = learn.now;
  if (m && !m.old)
    w[step] = m.button === undefined ? { axis: m.axis, rest: m.rest, end: Math.sign(m.end - m.rest) || 1 } : m;
  const { roll, pitch } = asSticks(w, learn.s);
  box.querySelector('.rim').setAttribute('transform', `rotate(${Math.round(roll * 110)})`);
  box.querySelector('.fl-gauge .up').style.height = Math.max(0, pitch) * 50 + '%';
  box.querySelector('.fl-gauge .dn').style.height = Math.max(0, -pitch) * 50 + '%';
}

export { asSticks, inputs, Learn, MOVES, seen, show };

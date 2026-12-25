// What stands over the picture of a flight: buttons, speed, coins, lap, tips, the mark in the middle, the noise of an analogue picture; and
// what of it the pilot wants to see.
import * as MMBrake from './brake.js';
import { back, home, on, pause, paused, st, startAt } from './cockpit.js';
import { crashAt, hitAt, pace, par, roofAt, sim, wallAt } from './drone.js';
import { G, P, R } from './engine.js';
import { locked, thumb } from './hands.js';
import { next } from './laps.js';
import { accept, dist, fresh, hinted, mark, nearest } from './pilots.js';
import { space } from './place.js';
import { app, btn, el, names, points, pos, seat, set, time, txt, ui } from './seat.js';
import { $ } from './state.js';
import { WORDS as S } from './words.js';

let said = '',
  top = 8;

// what the settings of the pilot say, made ready for every picture; dress() reads them anew after a change
let cfg = {
  brake: true,
  lag: { video: 0, control: 0 },
  fov: 0,
  tilt: null,
  noise: 0,
  drain: false,
  own: false,
  feet: false,
  tips: true,
  mouse: 1,
  flip: false,
  auto: true,
  wait: 1500,
  back: 2,
  start: false,
  unstuck: true,
  hum: 1,
};

ui.insertAdjacentHTML(
  'afterbegin',
  '<div id="fl-noise" aria-hidden="true"><i></i><i></i></div><svg id="fl-dot" viewBox="-60 -60 120 120" aria-hidden="true"></svg><div id="fl-coins"><b class="k2">0</b><b class="k1">0</b><b class="k0">0</b><span></span></div><div id="fl-lap"><b></b><span></span></div><div id="fl-goal" hidden><i></i><span></span></div><div id="fl-big" role="status"></div><p id="fl-tip" role="status"></p><div id="fl-air"></div>',
);

const pauseB = btn('II', () => pause()),
  viewB = btn('◉', () => {
    seat.behind = !seat.behind;
  }),
  backB = btn('↺', () => {
    if (st === 'fly') back();
  }),
  yesB = btn('', () => accept(), 'hot');
pauseB.id = 'fl-pause';
pauseB.title = S.flMenu;
pauseB.setAttribute('aria-label', S.flMenu);
viewB.title = S.flBehind;
viewB.setAttribute('aria-label', S.flBehind);
backB.title = S.flBack;
backB.setAttribute('aria-label', S.flBack);
yesB.id = 'fl-yes';
yesB.hidden = true;

const carB = btn(S.raCar, () => drive());
carB.hidden = true;
carB.title = S.raSit;
carB.setAttribute('aria-label', S.raSit);

function drive() {
  const id = app.race && app.race.near(pos[0], pos[2]);
  if (id) app.race.take(id);
}

const tools = el('div');
tools.id = 'fl-tools';
tools.append(pauseB, viewB, backB, carB);
ui.append(tools, yesB);

const stickL = thumb('fl-l'),
  stickR = thumb('fl-r');

let bigT = 0;

function big(t, ms) {
  txt($('fl-big'), t || '');
  clearTimeout(bigT);
  if (t && ms) bigT = setTimeout(() => txt($('fl-big'), ''), ms);
}

function counts() {
  for (const i of [0, 1, 2]) txt(ui.querySelector('#fl-coins .k' + i), String(seat.sum[i]));
  txt(ui.querySelector('#fl-coins span'), S.say('flPts', { n: points(seat.sum) }));
}

// what of the instruments is seen, the mark in the middle, and everything else the pilot set. A switch of the radio hides them all at once
const AIM = {
    dot: '<circle r="28" class="f"/>',
    cross: '<path d="M-48 0H48M0-48V48"/>',
    circle: '<circle r="44"/>',
    ringDot: '<circle r="44"/><circle r="12" class="f"/>',
  },
  INK = {
    green: '#4be37a',
    white: '#fff',
    yellow: '#ffe14d',
    red: '#ff5a4d',
    cyan: '#45e0ea',
    magenta: '#ff5ce0',
    black: '#14171d',
  };

function dress() {
  if (!P) return;
  const g = P.get,
    shape = g('crosshair.shape'),
    dot = $('fl-dot'),
    c = P.changed;
  if (sim) top = pace();
  cfg = {
    brake: g('crash.brake'),
    lag: P.delay(),
    fov: c('camera.fovDeg') ? g('camera.fovDeg') : 0,
    tilt: c('camera.uptiltDeg') ? g('camera.uptiltDeg') : null,
    noise: g('screen.noise') / 100,
    drain: g('battery.drain'),
    own: cfg.own,
    feet: g('screen.units') === 'imperial',
    tips: g('screen.tips'),
    swap: g('input.thumbs'),
    mouse: g('input.mouseSensitivity'),
    flip: g('input.mouseInvertY'),
    auto: g('respawn.auto'),
    wait: g('respawn.delayS') * 1000,
    back: g('respawn.rewindS'),
    start: g('respawn.target') === 'start',
    unstuck: g('respawn.unstuck'),
    hum: g('sound.motors') ? g('sound.volume') / 50 : 0,
  };
  ui.classList.toggle('large', g('screen.big'));
  for (const k of ['speed', 'coins', 'lap', 'goal']) ui.classList.toggle('no-' + k, seat.bare || !g('screen.' + k));
  names.classList.toggle('off', seat.bare || !g('screen.names'));
  const px = Math.max(5, (g('crosshair.size') / 100) * Math.min(innerWidth, innerHeight));
  dot.innerHTML = seat.bare || !AIM[shape] ? '' : AIM[shape];
  dot.style.width = dot.style.height = px * 1.2 + 'px';
  dot.style.margin = `${-px * 0.6}px`;
  dot.style.color = INK[g('crosshair.color')] || '#fff';
  dot.style.opacity = c('crosshair.opacity') ? g('crosshair.opacity') : 0.92;
  $('fl-noise').hidden = !cfg.noise;
  if (R) R.tuned();
}

// the snow of an analogue picture: a little at the start, more the farther one flies from the place of the take-off
let grain = '',
  snowAt = 0;

function snow(now) {
  if (!cfg.noise || now < snowAt) return;
  snowAt = now + 45;
  const [a, b] = $('fl-noise').children,
    far = home ? Math.hypot(pos[0] - home.x, pos[1] - home.y, pos[2] - home.z) : 0,
    k = cfg.noise * (0.12 + 0.5 * Math.min(1, far / 260));
  if (!grain) {
    const c = document.createElement('canvas'),
      n = (c.width = c.height = 160),
      x = c.getContext('2d'),
      d = x.createImageData(n, n);
    for (let i = 0; i < n * n; i++) {
      const v = Math.random() < 0.5 ? 0 : 255;
      d.data.set([v, v, v, Math.random() * 235], i * 4);
    }
    x.putImageData(d, 0, 0);
    grain = `url(${c.toDataURL()})`;
    a.style.backgroundImage = grain;
  }
  a.style.backgroundPosition = `${(Math.random() * 320) | 0}px ${(Math.random() * 320) | 0}px`;
  a.style.opacity = k.toFixed(2);
  b.style.opacity = (k > 0.2 ? k * 0.7 : 0).toFixed(2);
  b.style.transform = `translateY(${(((now / 14) % 130) - 20).toFixed(1)}vh)`;
}

const kn = (a) => (P ? P.keyName(P.key(a)) : ''),
  keysHelp = () =>
    P && P.keysChanged()
      ? ['fwd', 'back', 'left', 'right', 'up', 'down', 'tl', 'tr', 'home', 'view', 'pause']
          .map((a) => `${kn(a)}: ${S['fk_' + a]}`)
          .join('. ') + '.'
      : S.flKeysHelp;

function tip(now) {
  if (paused || st !== 'fly') return '';
  if (seat.called && now < seat.called.till)
    return S.say(set.by === 'touch' ? 'flAskT' : 'flAsk', { name: seat.called.who });
  if (crashAt && !cfg.auto && now - crashAt > 1200)
    return set.by === 'touch' ? S.flDownT : S.say('flDown', { key: kn('home') });
  if (cfg.drain && sim.s[G.S.soc] < 0.12) return S.say('flLow', { key: set.by === 'touch' ? '↺' : kn('home') });
  if (set.by === 'radio') {
    if (!R.dev) return S.flNone;
    if (R.silent) return R.isDji() ? S.rcLost : S.flStale;
    if (!sim.armed && !crashAt) {
      if (R.centred()) return S.flPush;
      const b = R.block;
      return b === 'center'
        ? S.flCen
        : b === 'throttle'
          ? S.flThr
          : b === 'switch' && R.ch[4] > 0
            ? S.flSw
            : R.ch[2] > -0.9
              ? S.flThr
              : R.armKey()
                ? S.flArmKey
                : S.flArm;
    }
  } else if (!sim.armed && !crashAt && now - startAt > 1500)
    return set.by === 'touch'
      ? cfg.swap
        ? S.flUpTR
        : S.flUpT
      : P.keysChanged()
        ? S.say('flUpK', { key: kn('up') })
        : S.flUp;
  if (!cfg.tips) return '';
  if (set.by !== 'radio') {
    const by = set.by === 'touch' ? (cfg.swap ? 'TR' : 'T') : '';
    const held = wallAt && now - wallAt > 500;
    let word = '';
    if ((roofAt && now - roofAt > 500) || (held && MMBrake.above(space, pos, par.boundRadius) < 14))
      word = S.say('flRoof' + by, { key: kn('back') });
    else if (held) word = S.say('flWall' + by, { key: kn('up') });
    if (word) {
      said = word;
      seat.saidAt = now;
    }
    if (now - seat.saidAt < 4000) return said;
    /* it stays a little: one lets go of the key to read it */ if (crashAt || now - hitAt < 7000)
      return S.say('flHit' + by, { key: kn('up') });
    if (!seat.risen && now - startAt < 25000) return S.say('flRise' + by, { key: kn('up') });
  }
  if (set.by === 'keys' && !locked && now - (seat.risen || startAt) < 15000) return S.flMouse;
  const n = nearest();
  if (n && fresh(n.id) && set.by !== 'touch') {
    let t = hinted.get(n.id);
    if (!t || now - t > 90000) hinted.set(n.id, (t = now));
    if (now - t < 7000) return S.say('flCallNear', { name: n.who });
  }
  if (now - (seat.risen || startAt) < 14000)
    return set.by === 'touch' ? (cfg.swap ? S.flTouchTipR : S.flTouchTip) : set.by === 'keys' ? keysHelp() : '';
  return '';
}

let hudAt = 0;

function hud(now) {
  const g = next(),
    goal = $('fl-goal');
  if (g && !paused) {
    mark(goal, g.x, g.y + (Math.hypot(g.x - pos[0], g.z - pos[2]) > 14 ? g.size * 0.5 + 1 : 0), g.z, true);
    if (!goal.classList.contains('out') && Math.hypot(g.x - pos[0], g.y - pos[1], g.z - pos[2]) < 14)
      goal.hidden = true;
  } else goal.hidden = true;
  snow(now);
  if (now < hudAt) return;
  hudAt = now + 60;
  if (g) txt(goal.lastChild, dist(Math.hypot(g.x - pos[0], g.y - pos[1], g.z - pos[2])));
  const L = $('fl-lap');
  L.hidden = !seat.lap && !seat.last && !g;
  txt(L.firstChild, seat.lap ? time(now - seat.lap.t0) : seat.last ? time(seat.last.ms) : '');
  txt(L.lastChild, seat.lap ? S.say('flGate', { i: seat.lap.i, n: seat.lap.t.gates.length }) : g ? S.flToStart : '');
  if (st === 'fly') {
    const s = sim.s;
    txt(
      $('fl-air'),
      S.say(cfg.feet ? 'flAirFeet' : 'flAirNow', {
        v: Math.round(Math.hypot(s[3], s[4], s[5]) * (cfg.feet ? 2.23694 : 3.6)),
        h: Math.max(0, Math.round(pos[1] * (cfg.feet ? 3.28084 : 1))),
      }) + (cfg.drain ? ' · ' + S.say('flBat', { n: Math.ceil(s[G.S.soc] * 100) }) : ''),
    );
  }
  txt($('fl-tip'), tip(now));
  carB.hidden = !(app.race && app.race.near(pos[0], pos[2]));
  yesB.hidden = !(seat.called && now < seat.called.till && set.by === 'touch');
  if (!yesB.hidden) txt(yesB, S.flYes);
}

addEventListener('resize', () => {
  if (on) dress();
});

export { big, cfg, counts, dress, drive, hud, keysHelp, stickL, stickR, top };

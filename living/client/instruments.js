// What stands over the picture of a flight: buttons, speed, coins, lap, tips, the mark in the middle, the noise of an analogue picture; and
// what of it the pilot wants to see.
import { beside, board } from './boarding.js';
import { back, height, home, on, pause, paused, st } from './cockpit.js';
import { P, R } from './engine.js';
import { acts, taps, thumb } from './hands.js';
import { ahead, called } from './lap-gates.js';
import { away, goal as aim, next, wrong } from './laps.js';
import { draw as marks } from './mark.js';
import { offered, steer } from './padoffer.js';
import { accept, dist, mark } from './pilots.js';
import { app, btn, el, names, points, pos, seat, set, time, txt, ui } from './seat.js';
import { $, A } from './state.js';
import { tip } from './tips.js';
import { WORDS as S } from './words.js';

// what the settings of the pilot say, made ready for every picture; dress() reads them anew after a change
let cfg = {
  brake: true,
  lag: { video: 0, control: 0 },
  fov: 0,
  tilt: {},
  noise: 0,
  drain: false,
  refill: 'respawn',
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
  const a = beside();
  if (a) return board(a);
  const id = app.race && app.race.near(pos[0], pos[2]);
  if (id) app.race.take(id);
}

// a radio is on the cable, and one steers with something else
const padB = btn('🎮', () => steer());
padB.hidden = true;
padB.title = S.flRadio;
padB.setAttribute('aria-label', S.flRadio);

const tools = el('div');
tools.id = 'fl-tools';
tools.append(pauseB, viewB, backB, padB, carB);
ui.append(tools, yesB);

const stickL = thumb('fl-l'),
  stickR = thumb('fl-r');

// a new vehicle: is there a seat in it to look out from, and its two free actions, each a button with the name that it brings, and the keys 1 and 2
const free = el('div');
free.id = 'fl-acts';
ui.append(free);

function fit(ride) {
  const e = ride.eye;
  viewB.hidden = !(e.q || e.turn);
  $('fl-coins').hidden = ride.pays === false;
  $('fl-dot').style.visibility = e.high === undefined ? 'hidden' : ''; // seen only from outside there is nothing to aim at
  acts.clear();
  taps.clear();
  free.replaceChildren(
    ...ride.acts.map((name, i) => {
      const b = btn(name),
        off = () => acts.delete(i);
      b.onpointerdown = (e) => {
        b.setPointerCapture(e.pointerId);
        acts.add(i);
        taps.add(i);
      };
      b.onpointerup = b.onpointercancel = off;
      const key = el('kbd', '', String(i + 1)); // its key, for whoever has keys
      key.setAttribute('aria-hidden', 'true');
      b.append(' ', key);
      b.title = `${i + 1}: ${name}`;
      return b;
    }),
  );
}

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
  cfg = {
    brake: g('crash.brake'),
    lag: P.delay(),
    fov: c('camera.fovDeg') ? g('camera.fovDeg') : 0,
    tilt: Object.fromEntries(['uptiltDeg', 'levelDeg', 'handsDeg'].map((k) => ['camera.' + k, g('camera.' + k)])),
    noise: g('screen.noise') / 100,
    drain: g('battery.drain'),
    refill: g('battery.refill'),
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
  for (const k of ['speed', 'mode', 'coins', 'lap', 'goal'])
    ui.classList.toggle('no-' + k, seat.bare || !g('screen.' + k));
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

// how fast, for what leaves the ground how high over it, how full the battery, and what is heavier or lighter here than at home
// how long the motors have run on this trip: with it a pilot knows when to come home
let ran = { trip: null, ms: 0, at: 0 };
function clock(ride, now) {
  if (ran.trip !== seat.me) ran = { trip: seat.me, ms: 0, at: now };
  if (ride.on) ran.ms += Math.min(500, now - ran.at);
  ran.at = now;
  const s = Math.floor(ran.ms / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function numbers(ride, now) {
  const n = seat.place.nature,
    up = ride.kind === 'air' || ride.kind === 'space',
    l = [
      S.say((up ? 'flAir' : 'flGo') + (cfg.feet ? 'Feet' : 'Now'), {
        v: Math.round(Math.hypot(...ride.at.v) * (cfg.feet ? 2.23694 : 3.6)),
        h: Math.max(0, Math.round(height() * (cfg.feet ? 3.28084 : 1))),
      }),
    ];
  if (ride.sim && set.by === 'radio')
    l.push(S.say('flGas', { n: Math.round((R.forDrone(ride)[2] + 1) * 50) }), clock(ride, now));
  if (ride.charge !== undefined) l.push(S.say('flBat', { n: Math.ceil(ride.charge * 100) }));
  if (n && n.gravity !== undefined) l.push(S.say('flGrav', { n: n.gravity }));
  return l.join(' · ');
}

// what the thing of a player says while one sits in it: its bubble is not seen from inside the flight
let heard = null;
function speaks() {
  const a = seat.like && seat.like.thing && A.get(seat.like.thing),
    say = (a && a.say) || null;
  if (say && (!heard || say.n !== heard.n)) big(say.text, 3000);
  heard = say || heard;
}

let hudAt = 0;

function hud(now) {
  const g = next(),
    far = g ? null : away(),
    goal = $('fl-goal');
  let back = false,
    not = false;
  goal.classList.toggle('far', !g);
  if (paused || seat.ride.on === false)
    goal.hidden = true; // who stands on the ground is not on the way anywhere
  else if (g) {
    not = wrong(g);
    back = mark(goal, g.x, g.y + (Math.hypot(g.x - pos[0], g.z - pos[2]) > 14 ? g.size * 0.5 + 2 : 0), g.z, true);
    if (!not && !goal.classList.contains('out') && Math.hypot(g.x - pos[0], g.y - pos[1], g.z - pos[2]) < 14)
      goal.hidden = true;
  } else if (far) back = mark(goal, far.x, far.y + 3, far.z, true);
  else goal.hidden = true;
  goal.classList.toggle('not', not && !back);
  snow(now);
  marks(now);
  if (now < hudAt) return;
  hudAt = now + 60;
  if (g || far) {
    const e = g || far,
      d = dist(Math.hypot(e.x - pos[0], e.y - pos[1], e.z - pos[2]));
    if (far) txt(goal.lastChild, S.say(back ? 'flFarBehind' : 'flFar', { name: far.name, d }));
    else
      txt(
        goal.lastChild,
        S.say(back ? 'gtBehind' : not ? 'gtOther' : 'gtMark', { gate: called(aim().t, aim().i, S), d }),
      );
  }
  const L = $('fl-lap'),
    was = !seat.lap && seat.last && !seat.last.old; // the time of the lap that has just ended, and it says that it is one
  L.hidden = !seat.lap && !was && !g;
  txt(L.firstChild, seat.lap ? time(now - seat.lap.t0) : was ? time(seat.last.ms) : '');
  txt(L.lastChild, seat.lap ? ahead(seat.lap.t, seat.lap.i, S) : was ? S.gtWas : g ? S.flToStart : '');
  if (st === 'fly') txt($('fl-air'), numbers(seat.ride, now));
  speaks();
  const thing = (seat.beside = beside());
  txt($('fl-tip'), tip(now));
  carB.hidden = !thing && !(app.race && app.race.near(pos[0], pos[2]));
  if (!carB.hidden) {
    txt(carB, thing ? '⇲' : S.raCar);
    carB.title = thing ? S.flGetIn + ': ' + thing.d.name : S.raSit;
  }
  padB.hidden = !offered(now);
  yesB.hidden = !(seat.called && now < seat.called.till && set.by === 'touch');
  if (!yesB.hidden) txt(yesB, S.flYes);
}

addEventListener('resize', () => {
  if (on) dress();
});

export { big, cfg, counts, dress, drive, fit, hud, stickL, stickR };

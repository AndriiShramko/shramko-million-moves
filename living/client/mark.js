// The mark of a pilot: how much the drone helps (ACRO, HORIZON, LEVEL) and how far its camera looks up. It stands on the picture through the whole
// flight and says what the model is told and what the camera does, not what was wished. A click, a tap, a key or a switch of the radio changes both.
import { paused, st } from './cockpit.js';
import { P, R } from './engine.js';
import { big } from './instruments.js';
import { next } from './mode.js';
import { btn, down, el, seat, set, txt, ui } from './seat.js';
import { half } from './tips.js';
import { WORDS as S } from './words.js';

const NAME = { acro: 'ACRO', horizon: 'HORIZON', angle: 'LEVEL' }, // as pilots say it, in every language
  WAY = { 'tilt.up': 1, 'tilt.down': -1 },
  FIRST = 400, // ms a key is held before the angle runs on, and then so long for every degree
  EVERY = 50,
  LARGE = 1100; // ms: what has just changed is seen without a search

// what one presses for another mode
const press = () => (set.by === 'radio' && R.signs ? R.signs.left : P.keyName(P.key('mode')));

const drone = () => (seat.ride && seat.ride.sim ? seat.ride : null);

// another mode. Keys and fingers can not fly acro: they say where they want to go, and the drone holds itself level for it
function turn() {
  if (!drone()) return;
  if (set.by === 'radio') next();
  else big(S.flAcroNeeds, 5000);
}

// the camera one degree up or down
let said = false;
function nod(name) {
  if (!drone()) return;
  drone().nod(WAY[name]);
  said = true;
}

const bar = el('div'),
  held = new Set(), // the buttons that a finger holds down
  modeB = btn('', turn),
  tiltB = btn('', () => bar.classList.toggle('open')),
  step = (name, sign, word) => {
    const b = btn(sign, () => {}, 'fl-nod'),
      off = () => held.delete(name);
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      held.add(name);
      nod(name);
    };
    b.onpointerup = b.onpointercancel = off;
    b.onclick = (e) => {
      if (!e.detail) nod(name); // from the keyboard: no finger came down
    };
    b.title = word;
    b.setAttribute('aria-label', word);
    return b;
  };
bar.id = 'fl-mark';
bar.onmousedown = (e) => e.preventDefault(); // a click leaves the keys with the flight
modeB.id = 'fl-mode';
tiltB.id = 'fl-tilt';
const modeT = el('b'),
  modeK = el('kbd'),
  tiltT = el('b');
modeK.setAttribute('aria-hidden', 'true');
modeB.append(modeT, modeK);
tiltB.append(tiltT);
bar.append(modeB, step('tilt.down', '−', S.fk_camDown), tiltB, step('tilt.up', '+', S.fk_camUp));
ui.append(bar);

// is one asked to look further up, or down, all the time? By a key, a finger or a switch
const asked = (name, key, arrow) =>
  held.has(name) || down.has(P.key(key)) || (set.by === 'radio' && (down.has(arrow) || R.held(name)));

let way = '',
  runAt = 0;

function run(now) {
  const up = asked('tilt.up', 'camUp', 'ArrowUp'),
    w = up === asked('tilt.down', 'camDown', 'ArrowDown') ? '' : up ? 'tilt.up' : 'tilt.down';
  if (w !== way) {
    way = w;
    runAt = now + FIRST;
  }
  for (; way && now >= runAt; runAt += EVERY) nod(way);
}

// what has changed grows for a moment
function loud(b, now, yes) {
  if (yes) b.till = now + LARGE;
  b.classList.toggle('now', now < (b.till || 0));
}

let mode = '',
  tilt = '',
  raw = false; // does the pilot hold the height with half the power in the middle of the stick

function draw(now) {
  const d = !paused && st === 'fly' && drone();
  bar.hidden = !d;
  if (!d) {
    held.clear();
    mode = tilt = '';
    return;
  }
  run(now);
  const m = NAME[d.mode],
    t = Math.round(d.tilt) + '°',
    pilot = set.by === 'radio'; // the mouse moves the camera all the time: there only the keys of the angle are news
  loud(modeB, now, mode && m !== mode);
  const counts = pilot && d.on && half();
  if (counts && !raw) big(S.flAcroHalf, 5000);
  raw = counts;
  loud(tiltB, now, tilt && t !== tilt && (pilot || said));
  said = false;
  if (m !== mode || t !== tilt) {
    modeB.title = S.say('flMarkMode', { mode: m, key: press() });
    modeB.setAttribute('aria-label', modeB.title);
    tiltB.title = S.say('flMarkTilt', { n: Math.round(d.tilt) });
    tiltB.setAttribute('aria-label', tiltB.title);
  }
  txt(modeT, (mode = m));
  txt(modeK, press());
  txt(tiltT, (tilt = t));
}

export { draw, nod, turn };

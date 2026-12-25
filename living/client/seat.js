// What the parts of the cockpit share: who sits in it, where he is, and the small tools of its windows. It knows none of the parts, so
// every part may read it while the page is still loaded.
import { $ } from './state.js';
import { THREE as T } from './three.js';
import { WORDS as S } from './words.js';

const RAD = Math.PI / 180,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  },
  btn = (text, f, cls) => {
    const b = el('button', cls || '', text);
    b.type = 'button';
    b.onclick = f;
    return b;
  };

const DRONES = ['whoop', 'cine', 'five', 'race'],
  VALUE = [1, 3, 10],
  touchy = window.matchMedia && matchMedia('(pointer: coarse)').matches,
  set = {
    drone: 'five',
    by: touchy ? 'touch' : 'keys',
    speed: 'normal',
    mode: 'angle',
    sticks: 2,
    profiles: {},
    last: '',
  };

const time = (ms) => {
    const c = Math.round(ms / 10);
    return (
      Math.floor(c / 6000) +
      ':' +
      String(Math.floor(c / 100) % 60).padStart(2, '0') +
      '.' +
      String(c % 100).padStart(2, '0')
    );
  },
  nameOf = (name, no) => name || S.say('flGuest', { n: no }),
  points = (s) => s[0] * VALUE[0] + s[1] * VALUE[1] + s[2] * VALUE[2];

const eye = new T.PerspectiveCamera(75, 1, 0.05, 520),
  pos = [0, 0, 0],
  prev = [0, 0, 0],
  trail = [];

const down = new Set(),
  ui = $('fly-ui');

const names = $('fly-names');

const txt = (e, t) => {
  if (e.textContent !== t) e.textContent = t;
};

// What more than one part of the cockpit writes
export const seat = {
  place: null, // where one flies or drives, and in what: the two answers of docs/cockpit.md
  ride: null,
  like: null, // what one has chosen besides the drone of the settings (garage.js)
  risen: 0,
  me: null,
  group: '',
  jump: true,
  hand: null, // what the hands did last, and which of the two free buttons was pressed since the last word to the server
  press: [0, 0],
  hold: false, // the program of the thing one sits in holds it where it is
  beside: null, // the thing of a player next to it, that one could get over into
  behind: false,
  lapOff: false, // the lap ended while the window of the pause lay over the sky: it is said afterwards
  best: 0,
  usual: 1,
  ask: null,
  silentLap: 0,
  sum: [0, 0, 0],
  lap: null,
  last: null,
  chosen: '',
  called: null,
  bare: false,
  saidAt: -1e9,
  mateLink: false,
  front: null, // where the link of a track puts the first flight: before its first gate
};

// what the page lends to the flight (app.js); fly.js puts it here
export const app = {};

export {
  btn,
  clamp,
  down,
  DRONES,
  el,
  eye,
  nameOf,
  names,
  points,
  pos,
  prev,
  RAD,
  set,
  time,
  touchy,
  trail,
  txt,
  ui,
  VALUE,
};

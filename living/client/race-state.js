// What the parts of the race share: where the race of this page stands, what the page lends, and a few small tools.
import { THREE as T } from './three.js';

// what the page lends the race: its picture, its place on the ground, its words with the server
let app, $, scene, gl, target, toast, post;
// where the race draws its buttons and its names. touchy: driven with two thumbs
let ui, names, touchy;
function lend(o) {
  app = o;
  ({ $, scene, gl, target, toast, post } = o);
  ui = $('race-ui');
  names = $('race-names');
  touchy = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  race.by = touchy ? 'touch' : 'keys';
}

// where the race of this page stands. A name that more than one file writes lives here; everything else belongs to one file
const race = {
  on: false,
  st: '',
  paused: false,
  me: null,
  heat: null,
  slot: 0,
  laps: 3,
  c: null,
  g: null,
  prev: [0, 0, 0],
  acc: 0,
  by: null,
  undo: null,
  home: null,
  going: false,
  sum: [0, 0, 0],
  full: false,
  times: [],
  res: null,
  lapNo: 0,
  lapAt: 0,
  finAt: 0,
  gasAt: 0,
  wrongT: 0,
  stuck: 0,
  idle: 0,
  had: 0,
  grabbed: 0,
  gate: -1,
  usual: 1,
  said: 0,
  tips: 0,
  // the clock of the server: how far it is from ours (race-net.js)
  off: null,
  quick: 1e9,
  offAt: 0,
  held: 0,
  // sim: the car and how far it is; log: what was pressed and the server has not driven yet, base: the number of its first entry; every entry knows when and where it ended
  sim: null,
  log: [],
  base: 0,
  ackAt: 0,
  // the way of the lap that is being driven
  run: null,
  ranked: 0,
  heats: [],
  away: false,
  settled: 0,
  bad: 0,
  calmAt: 0,
  camYaw: 0,
  camY: null,
  swoop: 0,
  shake: 0,
  // the own car, and the best lap as a car one can see through
  mine: null,
  ghost: null,
  // the track from above, drawn once for each place (race-hud.js)
  plan: null,
};

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const mix = (a, b, k) => a + (b - a) * k;
const hyp = Math.hypot;
const turnOf = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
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
  },
  txt = (e, t) => {
    if (e.textContent !== t) e.textContent = t;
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
  kept = (k, v) => {
    try {
      if (v !== undefined) localStorage.setItem(k, v);
      return localStorage.getItem(k) || '';
    } catch (e) {
      return '';
    }
  };
// whose eye the page looks with while somebody races
const eye = new T.PerspectiveCamera(66, 1, 0.15, 420);

export {
  $,
  app,
  btn,
  clamp,
  el,
  eye,
  gl,
  hyp,
  kept,
  lend,
  mix,
  names,
  post,
  race,
  scene,
  target,
  TAU,
  time,
  toast,
  touchy,
  turnOf,
  txt,
  ui,
};

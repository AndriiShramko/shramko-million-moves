// What the parts of the page share: the world as the server told it, and where this page stands in it. A file that is named here only reads
// and writes these; everything else belongs to one file.
import { THREE as T } from './three.js';

export const here = {
  // who this page is. key: of a guest, only in the memory of this tab, or the word cookie: then the browser itself shows who it is
  key: '',
  me: null,
  // what the server said: the worlds by their owner, looks by their number, still things, its clock, the hour of the day
  WD: new Map(),
  D: [],
  ST: [],
  run: '',
  // the inner world this page is in, as the server tells about it (inner.js): { id, name, start, far, soil, empty, world }; nothing on the common land
  place: null,
  seq: 0,
  lag: null,
  day: 0.2,
  // where the eye is. focus: the place it goes to, following: the own person, dist and aim: how far it stands and will stand
  focus: null,
  following: true,
  dist: innerWidth < innerHeight ? 54 : 40,
  aim: 0,
  // the level the player looks at. On the ground the whole sky above is seen; from a level of the sky, that level and all below it; under the ground only that level
  VL: 0,
  manual: false,
  skyOn: true,
  roof: false,
  ty: 0,
  // what has to be done with the next picture: look for new plots, ask for the rings again, plant the trees anew; bolt: a lightning, from 1 to 0
  fitAt: 0,
  ringAt: 0,
  bare: true,
  bolt: 0,
  // the big parts, made in app.js: quiet.js, entry.js, fly.js, race.js, life.js
  Q: null,
  E: null,
  F: { on: false, frame() {}, live() {} },
  RC: { on: false, frame() {}, live() {}, tap() {}, near() {} },
  Y: { at() {}, frame() {}, live() {} },
};

const $ = (id) => document.getElementById(id);
const TAU = Math.PI * 2;
const esc = (s) =>
  String(s === undefined ? '' : s).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
  );
// the world has levels: 0 is the ground, above it the sky, below it the underground. A level is LH high on the screen
const LH = 12;
const SIDE = 1024,
  EDGE = SIDE * 32,
  CH = new Map(),
  numOf = (i, j) => (i < 0 || j < 0 || i >= SIDE || j >= SIDE ? 'w' + i + ',' + j : j * SIDE + i),
  plotOf = (x, z) => numOf(Math.floor(x / 32), Math.floor(z / 32));
const M = { worlds: [], plots: [], still: [], players: [], circles: [], loot: [], hands: [], moves: [], task: null };
const P = new Map();
const A = new Map();
const vis = (lv) =>
    (here.F.on || here.RC.on) && here.VL >= 0
      ? lv >= 0
      : here.VL < 0
        ? lv === here.VL
        : lv >= 0 && (lv <= here.VL || (!here.VL && here.skyOn && !here.roof)),
  seen = (lv) => vis(lv) && (here.VL <= 0 || lv === here.VL);
const target = new T.Vector3(96, 0, 100);
const landOf = (x, z) => {
  if (here.place) return here.place.world; // an inner world is one land
  const q = CH.get(plotOf(x, z));
  return q && q.d && q.d.world && (q.d.by || (Math.abs(x - q.x - 0.5) < 14.6 && Math.abs(z - q.z - 0.5) < 14.6))
    ? q.d.world
    : null;
};

export { $, A, CH, EDGE, esc, landOf, LH, M, numOf, P, plotOf, seen, target, TAU, vis };

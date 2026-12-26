// The window into the living world: draws what the server says, sends where the player clicked. Decides nothing by itself. Here its parts
// are put together and started.
import { MMEntry } from './entry.js';
import { hold, level, look, press } from './eye.js';
import { MMFly } from './fly.js';
import { frame } from './frame.js';
import { givePage } from './give.js';
import { far } from './ground.js';
import { go } from './inner.js';
import { MMLife } from './life.js';
import { asking, poll, snaps } from './live.js';
import { hud, mine } from './me.js';
import { API, get, guest, order, own, post } from './net.js';
import { fit, todo } from './plots.js';
import { QUIET } from './quiet.js';
import { MMRace } from './race.js';
import { chests, rings } from './rings.js';
import { cam, gl, scene } from './scene.js';
import { burst } from './show.js';
import * as SOLVED from './solved.js';
import { AC, notes, sndOn } from './sound.js';
import { $, A, CH, EDGE, esc, here, LH, M, numOf, P, plotOf, seen, target, vis } from './state.js';
import { THREE as T } from './three.js';
import { alone, copy, toast } from './windows.js';
import { WORDS as S } from './words.js';
import { helpers, visit, worlds } from './worlds.js';

for (const [id, k] of [
  ['dig', 'dig'],
  ['ai', 'ai'],
  ['follow', 'home'],
  ['wb', 'worlds'],
  ['w-h', 'worlds'],
])
  $(id).textContent = S[k];
for (const [id, k] of [
  ['lv-up', 'up'],
  ['lv-dn', 'down'],
  ['lv-sky', 'sky'],
  ['snd', 'snd'],
  ['share', 'shHere'],
]) {
  $(id).title = S[k];
  $(id).setAttribute('aria-label', S[k]);
}
// what was solved here (solved.js) moves the eye and opens the list of worlds through these two
here.look_ = look;
here.worlds_ = worlds;
SOLVED.ready();
// how near the view was before a flight
let low = 0;
// the texts over the world, the cards, the news and the bar: quiet.js
here.Q = QUIET({
  S,
  T,
  A,
  P,
  CH,
  cam,
  $,
  esc,
  LH,
  vis,
  seen,
  target,
  plotOf: (x, z) => plotOf(x, z),
  own,
  get,
  guest: () => guest(),
  post: (...a) => post(...a),
  get inner() {
    return here.place;
  },
  get me() {
    return here.me;
  },
  get M() {
    return M;
  },
  get WD() {
    return here.WD;
  },
  get ST() {
    return here.ST;
  },
  get VL() {
    return here.VL;
  },
  get dist() {
    return here.dist;
  },
  get following() {
    return here.following;
  },
  look,
  ready: (e) => !!here.RC.on && here.RC.ready(e),
  order: (o) => order(o),
  visit: (c) => visit(c),
  worlds: () => worlds(''),
  helpers: (time) => helpers(time),
  inside: (where) => go(where),
  connect: (want) => here.E.open(want),
  came: (want) => here.E.came(want),
  long: (o) => here.E.long(o),
  when: (t) => here.E.when(t),
  changed: () => here.E.changed(),
  alone: (id) => alone(id),
  copy: (...a) => copy(...a),
  rings: () => rings(),
  get race() {
    return here.RC;
  },
  get fly() {
    return here.F;
  },
  chests: () => chests(),
  mine: () => mine(),
  follow: () => {
    here.following = true;
    here.manual = false;
    here.focus = null;
    press();
  },
});
// who this page is, and every way in and back: entry.js
here.E = MMEntry({
  S,
  get,
  post,
  copy,
  toast,
  mine,
  alone,
  me: () => here.me,
  be: async (k) => {
    here.key = k || 'cookie';
    here.me = null;
    const dead = await mine(true);
    if (here.me && !here.me.guest) here.Q.touched();
    return here.me || { dead };
  },
  hint: (t, stay) => here.Q.hint(t, stay ? 0 : 20000),
});
$('ai').onclick = () => here.E.open();
addEventListener('hashchange', () => {
  const k = location.hash.slice(1);
  if (k && k !== here.key) location.reload();
});
// flying a drone over the world: fly.js. It borrows the picture for a while and gives it back
const pages = {
  S,
  T,
  $,
  esc,
  scene,
  gl,
  get cam() {
    return here.RC.on ? here.RC.eye : cam;
  },
  CH,
  EDGE,
  far,
  get race() {
    return here.RC;
  },
  get fly() {
    return here.F;
  },
  API,
  target,
  burst,
  toast,
  get,
  post,
  copy,
  alone,
  def: (n) => here.D[n],
  level: () => here.VL,
  vis,
  look,
  get inner() {
    return here.place;
  },
  get me() {
    return here.me;
  },
  get AC() {
    return sndOn ? AC : null;
  },
  tune: (s, tempo, wave, vol) => {
    if (sndOn && AC) notes(s, tempo, wave, AC.currentTime, AC.destination, vol);
  },
  place: () => ({ x: target.x, z: target.z }),
  near: () => {
    here.fitAt = 0;
  },
  worlds,
  settled: () => !asking && !todo.size,
  hold,
  covered: () => ['card', 'panel', 'worlds', 'news', 'give', 'langs', 'hangar'].some((id) => !$(id).hidden),
  problem: (id) => here.Q.problem(id),
  show: (e) => here.Q.show(e),
  mine: () => mine(),
};
here.F = MMFly(pages);
// racing a car on the track of everybody: race.js. It borrows the picture in the same way
here.RC = MMRace(pages);
// the animals, the cars and the things in the sky: life.js
here.Y = MMLife({
  S,
  T,
  scene,
  A,
  CH,
  target,
  cam,
  LH,
  burst,
  vis,
  plotOf,
  numOf,
  get,
  post,
  order: (o) => order(o),
  show: here.Q.open,
  problem: here.Q.problem,
  close: here.Q.close,
  card: () => here.Q.card,
  get F() {
    return here.RC.on ? here.RC : here.F;
  } /* whose eye it is seen with */,
  get inner() {
    return here.place;
  },
  get me() {
    return here.me;
  },
  get dist() {
    return here.dist;
  },
  get following() {
    return here.following;
  },
  high: () => here.F.on || here.RC.on || here.skyOn,
  toast,
  along: (up) => {
    here.following = true;
    here.manual = false;
    here.focus = null;
    level(0);
    if (up) {
      low = low || here.dist;
      here.aim = Math.max(here.dist, 84);
    } else if (low) {
      here.aim = low;
      low = 0;
    }
    press();
  },
});
const help = location.hash === '#help';
/* the main page: see who needs help */
press();
fit();
here.E.enter()
  .then(async () => {
    // a link to a pilot, a track, a race, a world, a thing or a place leads to the common land: whoever stands in an inner world comes out for it
    if (here.me && here.me.w && /[?&](at|race|m|w|see)=/.test(location.search)) await go({ out: 1 });
    hud();
    here.Q.start();
    givePage();
    here.F.invited();
    here.RC.invited();
    if (help) $('wb').click();
  })
  .catch(() => {})
  .then(poll);
setInterval(() => mine(), 3000);
requestAnimationFrame(frame);
window.__mm = {
  A,
  get me() {
    return here.me;
  },
  get M() {
    return M;
  },
  get ST() {
    return here.ST;
  },
  get snaps() {
    return snaps;
  },
  get F() {
    return here.F;
  },
  get RC() {
    return here.RC;
  },
  get level() {
    return here.VL;
  },
  CH,
  set level(v) {
    level(v);
  },
  target,
  set dist(v) {
    here.dist = v;
  },
  look(x, z, d, lv) {
    here.following = false;
    here.focus = [x, z];
    target.set(x, 0, z);
    if (d) here.dist = d;
    if (lv !== undefined) {
      level(lv);
      here.ty = here.VL * LH;
    }
    press();
  },
  order,
  Q: here.Q,
  get Y() {
    return here.Y;
  },
};

// What the parts of the quiet page share: what app.js lends them, which card is open, and a few small tools.
import * as CARDS from './cards.js';
import { WORDS as S } from './words.js';

// what the page lends: the world it draws, the camera, its words with the server
let app, A, P, CH, cam, target, $, esc, LH;
const lend = (o) => {
  app = o;
  ({ A, P, CH, cam, target, $, esc, LH } = o);
};
const C = CARDS.cards(S),
  FACE = CARDS.FACE,
  say = S.say,
  M3 = 3 * 60000;
const store = (k, v) => {
    try {
      if (v !== undefined) localStorage.setItem(k, v);
      return localStorage.getItem(k) || '';
    } catch (e) {
      return '';
    }
  },
  now = () => performance.now(),
  mine = () => app.me && !app.me.guest,
  hero = () => app.me && A.get(app.me.hero);
const near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) < r,
  plotAt = (x, z) => (CH.get(app.plotOf(x, z)) || {}).d,
  lordAt = (x, z) => {
    if (app.inner) return app.inner.id;
    const d = plotAt(x, z);
    return d && d.p ? d.p : '';
  };
const nameOf = (id) => {
  const w = app.WD.get(id),
    p = P.get(id);
  return (w && w.name) || (p && p.name) || '';
};
// where this page stands. A name that more than one file writes lives here; everything else belongs to one file
const quiet = {
  // the open card, as cards.js made it, and the thing it is about
  card: null,
  tapped: null,
  // when the person moved the camera
  movedAt: -1e9,
  // whose treasure is looked for, and until when
  hunted: '',
  huntTill: 0,
  // the next picture is saved
  snap: false,
  // when the texts are gathered anew, and the answers of the ground that stand among them
  slowAt: 0,
  marks: [],
};

export {
  $,
  A,
  app,
  C,
  cam,
  esc,
  FACE,
  hero,
  lend,
  LH,
  lordAt,
  M3,
  mine,
  nameOf,
  near,
  now,
  P,
  quiet,
  say,
  store,
  target,
};

// Where the camera goes by itself: the first look, home, and what my chat has just built.
import { asked, line } from './jobs-time.js';
import { bar, hint } from './quiet-bar.js';
import { close } from './quiet-card.js';
import { JB, PB, worldCard } from './quiet-cards.js';
import { $, A, app, hero, lordAt, mine, now, quiet, say } from './quiet-state.js';
import { load } from './quiet-tasks.js';
import * as SHARE from './share.js';
import * as SOLVED from './solved.js';
import { WORDS as S } from './words.js';

// where this visit began
let startAt = null;
// ---------- what my chat has just built is shown to me, unless I am moving the camera myself ----------
// a picture that is higher than wide shows little to the left and right: from nearer than this a board or a house stands half outside
const back_ = (d) => (innerWidth < innerHeight ? Math.max(32, d) : d);
function built(e) {
  if (!app.me || e.p !== app.me.id || (e.type !== 'make' && e.type !== 'change')) return;
  app.me.busy = 0;
  bar();
  if (e.x === undefined || (app.ready && app.ready(e)) || now() - quiet.movedAt < 8000) return;
  setTimeout(() => show(e), 1500);
}
function show(e) {
  const a = [...A.values(), ...app.ST]
    .filter((q) => q.p === e.p && q.d.kind !== 'person')
    .sort((p, q) => q.id - p.id)[0];
  app.look(a ? a.x : e.x, a ? a.z : e.z, back_(Math.min(app.dist, 40)), a ? a.lv : 0);
  if (e.type === 'make' && e.what) hint(say('builtDone', { what: e.what }), 8000);
}

// ---------- the first look ----------
// the first "!" a visitor meets is one that the machine does alone: in a world whose character asks for that
const PRETTY = ['The Meadow of Small Things', 'The Map Room', 'The Tower of Music'];
async function start() {
  const loaded = load();
  const from = await PB.came();
  if (from) {
    if (!mine()) {
      if (from.place) startAt = [from.place.x + 0.5, from.place.z + 3];
      else startAt = [96, 98];
      if (['new', 'open', 'sleeping'].includes(from.state))
        app.came({ say: say('c_p_came', { what: PB.C.local(from).title, id: from.id }), task: from.id });
    }
    return;
  }
  if (await SOLVED.came(location.search)) {
    if (!mine()) startAt = [96, 98];
    return;
  } // a link to what was solved here
  const j = await JB.came();
  if (j) {
    if (!mine()) {
      startAt = [96, 98];
      if (j.state === 'open') app.came({ say: say('c_j_came', { what: JB.C.local(j).title, id: j.ref }), task: j.ref });
    }
    return;
  }
  const time = asked(location.search);
  if (time) {
    if (!mine()) {
      startAt = [96, 98];
      if (time !== 'all') app.came({ say: line(S, time) });
    }
    await loaded;
    app.helpers(time);
    return;
  } // a link to the tasks of one size: a post for people whose AI has time left
  const led = await app.race.led;
  if (led) {
    startAt = [led.at[0], led.at[2]];
    if (!mine()) hint(S.start, 0);
    return;
  } // a link to a race: race.js leads there
  const to = await SHARE.came(location.search);
  if (to && !to.gone) {
    startAt = [to.x + 0.5, to.z + 1];
    app.look(startAt[0], startAt[1], to.d || back_(40), to.lv || 0);
    if (!mine()) hint(S.start, 0);
    if (to.kind === 'inner' || to.kind === 'world') soon(to.p, to.kind === 'inner');
    return;
  } // a link to a world, a thing or a place (share.js)
  const see = /[?&]see=(\d{1,12})/.exec(location.search);
  let w = null,
    unasked = false; // the server gave no answer, so nobody can say what is there
  const find = async (q) => {
    try {
      return (await app.get('list?find=' + encodeURIComponent(q))).found || [];
    } catch (e) {
      unasked = true;
      return [];
    }
  };
  if (see) w = (await find('world' + see[1])).find((c) => c.n === +see[1]);
  // said aloud: another place comes into sight
  const gone = to ? S.linkGone : see && !w && !unasked ? say('seeGone', { n: see[1] }) : '';
  if (!w && !mine())
    for (const q of PRETTY)
      if ((w = (await find(q)).find((c) => c.name === q && String(c.p).startsWith('npc-')))) break;
  if (w) {
    startAt = [w.x + 0.5, w.z + 1];
    app.look(startAt[0], startAt[1], innerWidth < innerHeight ? 58 : 46);
  } else if (!mine()) startAt = [96, 98];
  if (gone) hint(gone, 15000);
  else if (!mine()) hint(S.start, 0);
}
// the card of a world whose land is still on its way
function soon(p, door, n = 0) {
  if (app.WD.get(p)) worldCard(p, door);
  else if (n < 40) setTimeout(() => soon(p, door, n + 1), 250);
}
function home() {
  close();
  hint('', 0);
  if (mine()) {
    const h = hero();
    if (!app.inner && (!h || lordAt(h.x, h.z) !== app.me.id)) app.order({ home: true });
    app.follow();
  } else if (startAt) app.look(startAt[0], startAt[1], innerWidth < innerHeight ? 58 : 46);
}
const touched = () => {
  if ($('hint').textContent === S.start) hint('', 0);
};

export { back_, built, home, show, start, startAt, touched };

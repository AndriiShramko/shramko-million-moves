// The bar: where I am, what my chat does, what I took.
import * as KART from './karting.js';
import { close } from './quiet-card.js';
import { JB, PB, choose, taskCard } from './quiet-cards.js';
import { hunting } from './quiet-hunt.js';
import { startAt } from './quiet-start.js';
import { $, C, app, esc, hero, lordAt, mine, nameOf, now, quiet, say, store, target } from './quiet-state.js';
import { life, load, tasks } from './quiet-tasks.js';
import { WORDS as S } from './words.js';

let here = null,
  herePlot = '',
  hereNew = '',
  hereSince = 0,
  wasPick = '';
// ---------- the bar: where I am, what my chat does, what I took ----------
let hintT = 0;
function hint(t, ms) {
  $('hint').textContent = t;
  clearTimeout(hintT);
  if (ms)
    hintT = setTimeout(() => {
      if ($('hint').textContent === t) $('hint').textContent = '';
    }, ms);
}
// the own world without a name of its own is "your world"; the name of the person is not compared, after a new name one copy of it is late
const plain = (id) => {
  const w = app.WD.get(id);
  return !w || !w.name || w.name === w.by || w.name === app.me.name;
};
let gone = 0;
function place(t) {
  const id = lordAt(target.x, target.z),
    k =
      id ||
      (Math.hypot(target.x - 96, target.z - 96) < 14
        ? '*'
        : KART.kept(Math.floor(target.x / 32), Math.floor(target.z / 32))
          ? '~'
          : '-');
  if (k !== hereNew) {
    hereNew = k;
    hereSince = t;
  }
  if (k !== here && (here === null || t - hereSince > 300)) {
    here = k;
    herePlot = id;
  }
  const what =
      here === '*'
        ? S.square
        : here === '-'
          ? S.freeLand
          : here === '~'
            ? S.raPlace
            : mine() && herePlot === app.me.id && plain(herePlot)
              ? S.myWorld
              : nameOf(herePlot),
    h = hero(),
    me = !mine() || (app.following && h) || (h && lordAt(h.x, h.z) === herePlot && herePlot),
    s = what ? say(me ? 'here' : 'looking', { what }) : '';
  if ($('here').textContent !== s) $('here').textContent = s;
  /* at home is who stands in the own world and looks at it, also after moving the view a little */ const away = mine()
    ? !h || lordAt(h.x, h.z) !== app.me.id || !(app.following || (herePlot === app.me.id && app.VL === h.lv))
    : startAt && Math.hypot(target.x - startAt[0], target.z - startAt[1]) > 14;
  if (!away) gone = 0;
  else gone = gone || performance.now();
  $('follow').hidden =
    !away || performance.now() - gone < 1500; /* not for the moment in which the page finds its place */
}
let busyT = 0;
function bar() {
  const me = app.me,
    m = mine(),
    hunt = hunting();
  $('dig').hidden = !hunt;
  const wants = store('mm-hunt') === '1' || (me && me.found),
    coins = m && (wants || me.coins !== 10),
    force = m && me.used > 0,
    T1 = m && me.treasure;
  $('me').hidden = !m;
  if (m)
    $('me').innerHTML =
      `<b>${esc(me.name)}</b>${coins ? ` &nbsp;${S.coins}: ${me.coins}` : ''}${force ? ` &nbsp;${S.force}: ${me.used}/${me.force}` : ''}${T1 && (T1.state === 'hand' || T1.state === 'ground') ? '<br>' + (T1.state === 'hand' ? S.hand(esc(T1.name)) : S.ground(esc(T1.name))) : ''}`;
  // busy: for how many more milliseconds the chat counts as at work; a build that has landed ends it
  const left = m && me.busy ? (me.busyTill = me.busyTill || now() + me.busy) - now() : 0;
  clearTimeout(busyT);
  $('busy').hidden = left <= 0;
  $('busy').textContent = S.busy;
  if (left > 0) busyT = setTimeout(bar, left + 30);
  if (m && (tasks.length || me.jobs || (me.pick || {}).problem || (wasPick || {}).job))
    turn(me.pick || null, JSON.stringify(me.did || {}));
}
// the line at the top follows what the server says about my task, wherever it was taken, answered or put aside: here or in the chat
function turn(pick, did) {
  const t = pick && tasks.find((e) => e.id === pick.task),
    box = $('took'),
    who = (app.me || {}).id,
    old = wasPick && wasPick.who === who ? wasPick : null /* another player is here now: nobody put anything aside */,
    k = JSON.stringify([pick, did]),
    job = !pick && ((app.me || {}).jobs || [])[0];
  if (job) {
    const at = 'job ' + job.ref;
    if (!old || old.k !== at) JB.turn(job, box);
    box.hidden = false;
    wasPick = { who, k: at, job: 1, did };
    return;
  }
  box.hidden = !t && !(pick && pick.problem);
  if (old && old.k === k) return;
  if (pick && pick.problem) {
    wasPick = { who, k, prob: pick.task, did };
    PB.turn(pick, box);
    quiet.slowAt = 0;
    return;
  }
  wasPick = { who, k, task: t ? t.id : '', done: !!t && pick.done, did };
  if (t) {
    const c = C.chip(t, pick, life().did[t.id]),
      text = document.createElement('button');
    text.type = 'button';
    text.className = 'what';
    text.textContent = c.text;
    text.onclick = () => taskCard(t);
    box.className = pick.done ? 'done' : '';
    box.replaceChildren(
      text,
      ...c.buttons.map((b) => {
        const e = document.createElement('button');
        e.type = 'button';
        e.className = 'small';
        e.textContent = b.t;
        e.onclick = () => choose(b.id, t, e);
        return e;
      }),
    );
  }
  if (!old) return;
  if (old.prob) {
    if (!t) PB.ended(old.prob);
    return;
  }
  if (old.did !== did) load();
  const about = quiet.card && ['task', 'taken'].includes(quiet.card.kind) && quiet.card.ctx.task;
  if (old.task && !old.done && !t) {
    if (about && about.id === old.task) close();
    hint(S.tAside, 6000);
  } else if (about && (quiet.card.kind === 'task' || !t || t.id !== about.id || pick.done)) taskCard(about);
  quiet.slowAt = 0;
}

export { bar, herePlot, hint, place };

// Which card comes for what: a thing, a person, a world, free land, a treasure, a task, a problem, a letter.
import { drives } from './boarding.js';
import * as JOBS from './jobs.js';
import * as PROBLEMS from './problems.js';
import { bar, hint } from './quiet-bar.js';
import { close, open, point } from './quiet-card.js';
import { again } from './quiet-hunt.js';
import { C, M3, P, app, lordAt, mine, now, quiet } from './quiet-state.js';
import { faceOf, life, otherOf, taskOf, tasks } from './quiet-tasks.js';
import { more as shared } from './share.js';
import { ours, thing as house } from './solved.js';
import * as TELL from './tell.js';
import { WORDS as S } from './words.js';

const worldOf = (id, more) => {
  const w = app.WD.get(id),
    p = P.get(id);
  return id && p
    ? Object.assign(
        {
          p: id,
          n: p.n,
          name: w && w.name !== p.name ? w.name : '',
          by: p.name,
          thx: p.thx,
          about: w && w.about,
          let: w ? w.let : { build: 'friends', take: 'all' },
          own: !!app.me && id === app.me.id,
          npc: !!p.npc,
        },
        more,
      )
    : null;
};
// a visitor without a chat asks for something: the one sentence that connects the chat carries the wish or the task with it (entry.js)
function wish(t, task) {
  close();
  app.connect({ say: t, task });
}
// the board of a problem and the little person beside it, whoever's they are: they lead to its card, for the one who brought it too
const asks = (a) => (app.M.moves.find((m) => m.pu && m.pu.includes(a.id)) || {}).problem || '';
// the thing one tapped: the card comes at once, what the server allows comes with its answer
async function info(a) {
  const pr = asks(a);
  if (pr) {
    quiet.tapped = a.id;
    PB.open(pr, a);
    point({ id: a.id });
    return;
  }
  if (a.p === 'npc-workshop' && JB.board(a.d.kind)) {
    quiet.tapped = a.id;
    point({ id: a.id });
    return;
  }
  // a house in the town of the solved ones, or a work camp
  if (ours(a) && (await house(a, JB.open))) {
    quiet.tapped = a.id;
    return;
  }
  const o = P.get(a.p),
    w0 = worldOf(lordAt(a.x, a.z));
  quiet.tapped = a.id;
  if (o && o.npc && (faceOf(a, o) || (a.p === 'npc-cooper' && /^(cellar|barrels)/.test(a.d.kind)))) {
    const t = taskOf(a.p);
    if (t) {
      taskCard(t);
      quiet.tapped = a.id;
      point({ id: a.id });
      return;
    }
  }
  if (a.d.kind === 'person' && o) {
    open(C.person(o, worldOf(o.id), app.me), { a });
    point(o.id === (app.me || {}).id ? {} : { id: a.id });
    return;
  }
  const l = app.M.moves.filter((m) => m.p === a.p),
    q = l.find((m) => m.find && m.find.u.includes(a.id)) || (l.length === 1 && !l[0].find ? l[0] : null),
    t = {
      id: a.id,
      name: a.d.name,
      own: !!app.me && a.p === app.me.id,
      item: a.d.item,
      soft: a.d.soft,
      kind: a.d.kind,
      walks: a.d.walks,
      seat: a.d.seat,
      keeps: a.d.keeps,
      down: a.st === 1,
      words: q && q.words,
      says: q && app.own(q.say),
    },
    f = q && q.find;
  if (f)
    t.find = Object.assign({}, f, {
      row: tasks.find((e) => e.id === f.task),
      day: f.until
        ? new Date(f.until).toLocaleDateString(document.documentElement.lang || 'en', {
            day: 'numeric',
            month: 'long',
          })
        : '',
    });
  if (q && q.problem) {
    PB.open(q.problem, a);
    point({ id: a.id });
    return;
  }
  const show = (r) => {
    const c = C.thing(t, o, w0 && Object.assign({}, w0, r ? { may: r.may } : null), app.me, r);
    if (drives(a)) c.buttons.unshift({ id: 'drive', t: S.flGetIn });
    open(shared(c), { a, task: t.find && t.find.row, find: t.find });
  };
  show();
  const at = quiet.card,
    r = await point({ id: a.id });
  if (r && quiet.card === at) show(r);
}
// door: a link to the inner world has led here, and what this place is stands first on the card
async function worldCard(id, door) {
  const w = worldOf(id);
  if (!w) return;
  const own = app.me && app.me.treasure,
    task = w.npc ? taskOf(id) : null,
    more = {
      treasure: !!own && own.state === 'hidden',
      land: app.me && app.me.land,
      lets: app.me && (app.me.inner || {}).lets,
      task,
      s: life(),
    },
    show = (r) => {
      const d = shared(C.world(r ? Object.assign({}, w, { may: r.may }) : w, app.me, more));
      if (door) d.text.unshift(S.shInner);
      open(d, { world: id, task });
    };
  quiet.tapped = null;
  show();
  const at = quiet.card,
    r = await point({ world: id });
  if (r && quiet.card === at) show(r);
}
function landCard(x, z) {
  quiet.tapped = null;
  open(C.land(app.me), {});
  point({ x, z, level: app.VL });
}
function chestCard(s, i) {
  const c = s.l[i % s.l.length];
  quiet.hunted = c.p;
  quiet.huntTill = now() + M3;
  again(M3);
  app.rings();
  bar();
  quiet.tapped = null;
  open(C.treasure(c, worldOf(lordAt(c.x, c.z)), s.l.length - 1), { s, i, c });
  point({});
}
// problems that people have brought (problems.js): the same card, the same line at the top
let PB;
// what waits for a helper in the game itself (jobs.js), with the same card and the same line at the top
let JB;
const readyCards = () => {
  PB = PROBLEMS.page({
    S,
    app,
    open: (d, ctx) => {
      quiet.tapped = ctx.a ? ctx.a.id : null;
      open(d, ctx);
    },
    close,
    wish,
    hint: (t, ms) => hint(t, ms),
    here: () => mine(),
    card: () => quiet.card,
    tasks: () => tasks,
    task: (t) => taskCard(t),
    facts: (t) => C.task(t, Object.assign(life(), { other: null })),
    report: TELL.report,
  });
  JB = JOBS.page({
    S,
    app,
    open: (d, ctx) => {
      quiet.tapped = null;
      open(d, ctx);
    },
    close,
    wish,
    here: () => mine(),
    times: (t) => app.helpers(t),
    tasks: () => tasks,
    task: (t) => taskCard(t),
    facts: (t) => C.task(t, Object.assign(life(), { other: null })),
  });
};
const taskCard = (t) => {
  const other = otherOf(t);
  quiet.tapped = null;
  open(C.task(t, Object.assign(life(), { other })), { task: t, other });
};
// take it, once more, put it aside, or "Good": the same from a card and from the line at the top. What is put aside gets its word in bar()
async function choose(id, t, e) {
  if (e) e.disabled = true;
  try {
    await app.post('pick', id === 'take' || id === 'again' ? { task: t.id } : { leave: 1 });
  } catch (err) {
    if (e && err.status < 500) e.textContent = err.message;
    else if (e) e.disabled = false;
    return;
  }
  if (id === 'take' || id === 'again') {
    await app.mine();
    open(C.taken(t, app.me && app.me.pick), { task: t });
  } else {
    close();
    app.mine();
  }
}
const letterCard = (e) => {
  quiet.tapped = null;
  open(C.letter(e), {});
};

export { asks, chestCard, choose, info, JB, landCard, letterCard, PB, readyCards, taskCard, wish, worldCard };

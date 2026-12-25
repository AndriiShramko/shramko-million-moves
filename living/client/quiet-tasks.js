// Who asks for what, what of it is mine, and which of the things in the world is the one who asks.
import { bar } from './quiet-bar.js';
import { taskCard } from './quiet-cards.js';
import { C, FACE, app, mine, quiet } from './quiet-state.js';

// all that is asked for in the world
let tasks = [];
// what I have to do with the problems: is my chat there, what I took, what I answered
const gift = () => !app.me || !app.me.land || !!app.me.land.gift,
  life = () => ({
    chat: mine(),
    gift: gift(),
    pick: (app.me && app.me.pick) || null,
    did: (app.me && app.me.did) || {},
    name: app.me && app.me.name,
  }),
  asked = (id) => (app.WD.get(id) ? tasks.filter((t) => !t.quiet && t.home === id) : []),
  taskOf = (id) => C.choose(asked(id), life());
// another request of the same character, when this one is over
const otherOf = (t) => {
  const s = life();
  return C.answered(t, s)
    ? C.choose(
        asked(t.home).filter((e) => e !== t && !C.answered(e, s)),
        s,
      )
    : null;
};
const faceOf = (a, p) => {
  if (!p) return false;
  if (a.face === undefined || a.faceN !== a.n) {
    a.faceN = a.n;
    a.face = !!p && !!p.npc && !!a.d.walks && (a.d.name === p.name || a.d.name === app.own(FACE[p.id] || '-'));
  }
  return a.face;
};

// who asks for what, and who is best: again whenever an answer was counted near me
function load() {
  return app
    .get('tasks')
    .then((l) => {
      for (const t of l) t.face = t.face && app.own({ name: t.face }).name;
      tasks = l;
      const t = quiet.card && quiet.card.kind === 'task' && l.find((e) => e.id === quiet.card.ctx.task.id);
      if (t) taskCard(t);
      bar();
    })
    .catch(() => {});
}

export { asked, faceOf, life, load, otherOf, taskOf, tasks };

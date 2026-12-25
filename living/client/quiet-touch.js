// What a tap does: on a button of a card, on a text, on the mark of a treasure, on the bare ground.
import { bar, hint } from './quiet-bar.js';
import { close, point } from './quiet-card.js';
import { JB, PB, chestCard, choose, info, landCard, taskCard, wish, worldCard } from './quiet-cards.js';
import { again, spots } from './quiet-hunt.js';
import { late, project, shown } from './quiet-over.js';
import { $, C, LH, M3, P, app, lordAt, mine, now, quiet, say, store } from './quiet-state.js';
import { taskOf } from './quiet-tasks.js';
import * as TELL from './tell.js';
import { WORDS as S } from './words.js';

// until when the ring of the own treasure is shown
let ownTill = 0;

async function act(id, e) {
  const x = (quiet.card && quiet.card.ctx) || {},
    o = location.origin;
  if (x.prob) return PB.act(id, e, x);
  if (x.job) return JB.act(id, e, x);
  if (x.life) return x.life(id, e);
  if (id === 'visit') {
    const p = P.get(x.world);
    close();
    if (p) app.visit({ p: x.world, x: p.x, z: p.z });
  } else if (id === 'inside') {
    close();
    app.inside({ in: x.world });
  } else if (id === 'lets') {
    const let_ = app.me.inner.lets === 'nobody' ? 'friends' : 'nobody';
    if (!(await app.inside({ let: let_ }))) return;
    close();
    hint(S['iwSaid_' + let_], 6000);
    app.mine();
  } else if (id === 'task') taskCard(x.task);
  else if (id === 'other') taskCard(x.other);
  else if (id === 'picture') quiet.snap = true;
  else if (id === 'drive') {
    close();
    app.fly.board(x.a);
  } else if (id === 'board') PB.open((x.find || {}).problem);
  else if (id === 'connect') {
    close();
    app.connect();
  } else if (id === 'link') app.copy(`${o}/world/?see=${(P.get(x.world) || {}).n}`, e, S.friendLink);
  else if (id === 'report') TELL.report(e, x.a.id);
  else if (id === 'hunt') {
    store('mm-hunt', '1');
    quiet.huntTill = now() + 10 * 60000;
    again(10 * 60000);
    $('card').hidden = true;
    quiet.card = null;
    app.look(x.c.x, x.c.z, Math.max(app.dist, Math.min(60, x.c.r * 2.4)));
    hint(S.trTip, 20000);
    bar();
    app.rings();
  } else if (id === 'another') chestCard(x.s, x.i + 1);
  else if (id === 'treasure') {
    ownTill = now() + M3;
    again(M3);
    close();
    app.rings();
    app.chests();
    const at = app.me.treasure.at;
    if (at) app.look(at[0], at[1], 40, at[2]);
  } else if (['take', 'again', 'good', 'leave'].includes(id)) choose(id, x.task, e);
  else if (id === 'takeConnect') wish(say('c_took', { what: C.title(x.task) }), x.task.id);
}
// a tap on a text or on the mark of a treasure; false: the tap was meant for the world below. Whoever reads a bubble needs a moment to tap it,
// so one that has just gone still counts; and the small sign over a head is as big as a finger
// the name of the person themselves gives way to an animal that stands at their feet: `beast` is what life.js found under the finger
function tap(x, y, beast) {
  const inside = (q) => {
      const m = q.kind === 'help' ? 10 : 6;
      return x > q.x - m && x < q.x + q.w + m && y > q.y - m && y < q.y + q.h + m;
    },
    r = shown.find(inside) || late.find((q) => now() < q.till && inside(q)),
    c = r && r.c;
  if (beast && c && c.a && c.a.id === (app.me || {}).hero) return false;
  if (c) {
    if (c.voice && c.voice !== (app.me || {}).id) {
      const t = P.get(c.voice) && (P.get(c.voice).npc ? taskOf(c.voice) : null);
      if (t) {
        taskCard(t);
        point({ world: c.voice });
      } else worldCard(c.voice);
    } else if (c.task) {
      taskCard(c.task);
      quiet.tapped = c.a.id;
      point({ id: c.a.id });
    } else if (c.a) info(c.a);
    else if (c.world) worldCard(c.world);
    else return false;
    return true;
  }
  let best = 26,
    hit = null;
  const at = {};
  for (const s of spots()) {
    if (!app.vis(s.lv)) continue;
    project(at, s.x, s.lv * LH + 0.1, s.z);
    const d = Math.hypot(at.x - x, at.y - y);
    if (d < best && !(quiet.hunted && s.l.some((e) => e.p === quiet.hunted))) {
      best = d;
      hit = s;
    }
  }
  if (hit) {
    chestCard(hit, 0);
    return true;
  }
  return false;
}
// the bare ground: who lives here, or that nobody does. A player walks there with the same tap, so the card comes only to a guest
function ground(x, z) {
  if (mine()) {
    close();
    return;
  }
  const id = lordAt(x, z);
  if (id) worldCard(id);
  else landCard(x, z);
}

export { act, ground, ownTill, tap };

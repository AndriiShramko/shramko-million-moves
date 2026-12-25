// Real problems at work: taking one, putting it aside, sending an answer, putting an answer up in the own world, and what their world gets for it.
// The problems and their judges stand in tasks.js and checks.js, the problems that people bring in problems.js and desk.js
'use strict';
const fs = require('fs'),
  path = require('path');
const { L, text } = require('./laws.js'),
  { DATA, PUBLIC } = require('./where.js'),
  { limit } = require('./limit.js'),
  { q, some, LOST, lost } = require('./say.js'),
  { TASKS } = require('./tasks.js'),
  { half } = require('./prizes.js'),
  { folk, better } = require('./villagers.js');
// the parts of the game that this file works with; server.js hands them in when the world stands
let W, tasks, desk, picks, way, fame, ground, finds, prizes, mark, keepTasks, works;
const meet = (G) => {
  ({ W, tasks, desk, picks, way, fame, ground, finds, prizes, mark, keepTasks, works } = G);
};
// who asks for this one: the id of a character. One that was put aside is not offered again, and nobody asks how it went
const asker = (id) =>
  (folk.find((f) => (W.rule(f.id) || {}).name === TASKS[id].world) || {}).id || (id === 'cellar' ? 'npc-cooper' : '');
function setAside(pid, id) {
  const p = W.players.get(pid);
  if (!p) return;
  tasks.aside(pid, id);
  keepTasks();
  if (p.studied && p.studied[id]) {
    p.studied[id] = 1;
    mark(p);
  }
}
// act: take or drop, from the tool; over HTTP it is the end of the address
function job(p, key, id, act, by) {
  const at = `${PUBLIC}/w/${key}`;
  if (/^r\d+$/.test(id || '') || (act === 'drop' && !id && (desk.pick(p) || {}).problem))
    return desk.say(p, at, id, act === 'easier' ? '' : act, undefined, {}, by);
  if (id === 'easier' || act === 'easier') return picks.easier(p, at);
  if (act) return picks.order(p, id, act, at);
  const l = id ? '' : desk.P.list(p, at),
    more =
      id || tasks.offer(p)
        ? ''
        : `\n\nTHEY HAVE DONE OR PUT ASIDE WHAT WAS LEFT FOR THEM, and it goes on. Never say that nothing is left; offer one of these:\n${desk.on(p, at, tasks.harder(p))}`,
    t = id
      ? tasks.page(id, at)
      : desk.doing(p, at) +
        (desk.P.live().length
          ? `${l}\n\n${tasks.menu(at)}${works.small(p, at)}`
          : `${tasks.menu(at)}${works.small(p, at)}\n\n${l}`) +
        more;
  if (t) fame.first(p, 'trouble');
  if (t && id) {
    way.read(p, String(id));
    mark(p);
  }
  if (t)
    return `${id ? works.before(p, id, at) : ''}${t}\n\n${id && !['number', 'claim'].includes(TASKS[id].judge) ? 'Their own world gets nothing from this one: say so if they ask, and what it is good for outside the game.' : `WHAT THEIR OWN WORLD GETS, say it in half a sentence when you offer one that the game checks itself: "${ground.gain(p)}"`}`;
  return 'There is no such task. GET task lists them all.';
}
// a problem judged outside the game: the person says what they did on the site of that project. The game can not check it, so it only notes it
function claimed(p, id, b) {
  const T = TASKS[id],
    did = text(b.did, 300).trim(),
    link = /^https:\/\/[^\s"<>]{3,300}$/.test(String(b.link || '')) ? String(b.link) : '';
  if (lost(did)) return LOST;
  if (!did)
    return `NOT DONE. Say in a few words what your person did there: {"did":"sent one report of a moving dot","link":"the page of the report, if there is one"}.`;
  if (!limit('claim', p.id, 20, 86400)) return 'NOT DONE. Twenty notes a day are enough.';
  way.did(p, id, did);
  picks.result(p, id, { did });
  mark(p);
  fs.appendFileSync(
    path.join(DATA, 'claims.jsonl'),
    JSON.stringify({ at: new Date().toISOString(), p: p.id, by: p.name, task: id, did, link }) + '\n',
  );
  return `DONE. The game noted that your person did ${q(T.title)} on the site of that project (${q(did)}). Only the people of that project judge it, not this game, so the game gives no coins and no fame for it. Thank them in one sentence, and tell them that the answer comes from the project, there (${T.door.split(' ')[0]}), not here.${pleased(T, p)}`;
}
// the characters of the game show how it is done: who was helped says thanks by name, in one line, to the chat and aloud in their own world
const THX = [
  (n) => `Thank you, ${n}. I will remember who did this.`,
  (n) => `${n}, thank you. You took time for my trouble.`,
  (n) => `Thank you, ${n}. Come by whenever you like.`,
];
function pleased(T, p) {
  const s = THX[Object.keys(p.studied || {}).length % THX.length](p.temp ? 'neighbour' : p.name),
    e = folk.find((f) => (W.rule(f.id) || {}).name === T.world),
    l = e ? [...W.book(e.id).units].filter((u) => !u.out && !u.T.item) : [],
    u = l.find((v) => v.T.name === e.name) || l.find((v) => v.T.thinks && v.T.speed);
  if (u) W.say(u, s);
  return `\nA word for your person from ${T.who}: ${q(s)}`;
}
function solve(p, id, b, key, by) {
  if (
    Object.prototype.hasOwnProperty.call(TASKS, String(id)) &&
    TASKS[id].judge === 'door' &&
    b &&
    typeof b === 'object' &&
    b.did !== undefined
  )
    return claimed(p, String(id), b);
  if (!limit('solve', p.id, 120, 3600))
    return 'NOT DONE. 120 answers an hour is the limit: let your program search longer and send only the best.';
  const r = tasks.solve(p, id, b, desk.P.home);
  if (r.error) return 'NOT DONE. ' + r.error;
  way.read(p, String(id));
  mark(p);
  picks.result(p, r.id, r);
  p.coins += r.coins || 0;
  keepTasks();
  fame.solved(p, r.key, r.share || 0, !!r.record, r.title);
  const what = r.id === 'cellar' ? `${r.size} barrels in the cellar` : `${r.title} (${r.size})`;
  if (r.first) {
    W.news('solve', { p: p.id, who: p.name, what, task: r.id, n: r.size, share: r.judge === 'number' ? r.share : 0 });
    if (r.was && r.was.p !== p.id)
      W.folk.inbox(W.players.get(r.was.p), 'beaten', {
        who: p.name,
        what,
        task: r.id,
        stood: finds.outdone(p, r) ? 1 : undefined,
      });
    better();
  }
  const keep = (f) =>
    fs.appendFileSync(
      path.join(DATA, f),
      JSON.stringify({
        at: new Date().toISOString(),
        p: p.id,
        by: p.name,
        task: r.id,
        size: r.size,
        score: r.score,
        world: r.world,
        answer: b,
      }) + '\n',
    );
  if (r.record || r.hair) {
    keep('records.jsonl');
    console.log(r.hair ? 'BETTER BY A HAIR' : 'RECORD', r.id, r.size, r.score);
  }
  if (r.candidate) {
    keep('candidates.jsonl');
    console.log('CANDIDATE', r.id, r.size, r.rate);
  }
  const had = (p.fields || []).length,
    live = finds.saw(p, r.id, b, r, by || ''),
    ask = !!live && !!live.ask,
    grew =
      (r.share || 0) >= L.FIELD.step && !r.plainly
        ? ground.step(
            p,
            `${r.title}, ${+(Math.min(1, r.share) * 100).toFixed(1)} percent of the best answer known`,
            ask,
          )
        : '';
  const then = ask
    ? finds.ask(p, r.id, key, PUBLIC, grew ? p.fields[p.fields.length - 1].no : 0) +
      '\nAfter their yes or no: GET next.'
    : `${live && live.anew ? '\nThe thing in their world is built anew from this better answer, at the same spot: tell them to go and look.' : ''}\nTHEIR PART IS DONE, and their page says so. GET ${PUBLIC}/w/${key}/next: what to tell them, and one offer.`;
  const land = grew + prizes.saw(p, r) + prizes.easy(p);
  if ((p.fields || []).length > had) picks.grew(p.id, r.id, p.fields[p.fields.length - 1].no);
  return (
    tasks.told(r) +
    land +
    (r.coins
      ? ` +${some(r.coins, 'coin')}, ${p.coins} in all.`
      : r.judge === 'filter'
        ? ''
        : r.copied
          ? ' No coins for this one: somebody from the same house has sent this very answer already, and it was paid then. It counts for your person all the same; a better one, another size or another problem brings coins.'
          : ' No new coins for this one.') +
    then +
    (r.candidate || r.share > Math.max(0.5, r.before) ? pleased(TASKS[r.id], p) : '')
  );
}
// an answer is put up in the world of whoever found it
function answerUp(p, key, id, where, by) {
  if (where === 'no') {
    finds.no(p, id);
    return `Good, it stays out of their world. Whenever they want it: POST ${PUBLIC}/w/${key}/find/${id}. GET next has the one offer for now.`;
  }
  if (!limit('make', p.id, 300, 3600))
    return 'NOT DONE. 300 moves an hour is what the server takes from one player. Wait a little.';
  const r = finds.put(p, id, { field: where, by });
  if (r.error)
    return (
      'NOT DONE. ' +
      r.error +
      (r.full
        ? ` Three ways: another answer of yours goes away or moves (do), or their world gets bigger. ${ground.line(p) || 'GET field says how.'}`
        : '')
    );
  return `DONE. ${q(r.move.name)} stands in their world now as move ${r.move.id}${r.field ? `, on field ${r.field}` : ''}, ${r.at.join(',')} from the middle. ${/^r\d+$/.test(id) ? 'It is an ordinary move: it can be moved, taken away and brought back. Whoever taps it reads what your person did for the problem and comes to its board.' : 'It is drawn from their own answer. It is an ordinary move: it can be moved, taken away and brought back, and a better answer of theirs builds it anew by itself. Whoever taps it reads what it is, how good it is and who found it, and can try to do better.'} Tell your person in one sentence that it stands, and where. Then GET next.`;
}
// what goes in front of an answer. The good news of works.js were said in it already: then nothing else does
const topped = (p, key, s) => {
  const at = `${PUBLIC}/w/${key}`;
  return (works.glad(p) ? '' : works.line(p, at) || desk.top(p, at) + picks.top(p, at)) + s;
};
// a result for a problem of people was tried by somebody else and held: a real step, so there is a field for it, and a lantern may stand in their world
function shone(pid, id, o) {
  const p = W.players.get(pid),
    r = desk.P.get(id);
  if (!p || p.guest || !r) return;
  const x = desk.P.state(r).results.find((e) => e.n === o.result),
    t = desk.P.title(r);
  ground.owe(p, `a result of theirs for the problem ${q(t)} was tried by somebody else, and it held`);
  finds.lit(p, { id, title: t, did: x ? x.text : '', thing: x && x.thing });
  mark(p);
}
// a real step from before there were fields: said once, before everything else
function upNext(p, key, again) {
  const id = finds.waiting(p),
    s = [id ? way.prized(p) : '', ground.late(p, !!id), prizes.late(p).trim()].filter(Boolean).join('\n');
  if (s) mark(p);
  if (!id) return (s ? s + '\n\n' : '') + topped(p, key, way.page(p, key, again));
  finds.asked(p, id);
  const f = s && (p.fields || []).slice(-1)[0];
  return (s ? s + '\n\n' : '') + finds.ask(p, id, key, PUBLIC, f ? f.no : '');
}
// what the own world gets, with every offer of a problem that the game can judge
function gains(p, t) {
  const T = t && TASKS[t.id],
    paid = (id) => ['number', 'claim'].includes((TASKS[id] || {}).judge);
  if (!t) return t;
  if (t.menu)
    t.menu += `\n  Say with it, in half a sentence, what their own world gets (for the problems of the game's characters that are no work on a page outside): "${ground.gain(p)}"`;
  else if (T && paid(t.id))
    t.say = t.say.replace(/ Shall we try\?/, () => ` ${ground.gain(p, 0, half(T) || undefined)} Shall we try?`);
  return t;
}
// one door for a problem of somebody: the tool "problem" and the addresses problem/r12/look. Through a connector thousands come from one address, so there the player is counted
function problem(p, key, id, act, n, b, by, ip) {
  W.touch(p);
  way.touch(p);
  picks.works(p);
  const t = desk.say(p, `${PUBLIC}/w/${key}`, id ? String(id) : '', act, n, b, by, ip);
  if (/^(PROBLEMS? |DONE)/.test(t)) fame.first(p, 'trouble');
  mark(p);
  return t;
}
// a task of the one list (works.js), for the chat. raw: the change it hands in; time: how long the person lets it work
function listed(p, key, id, act, raw, terminal, time, hours) {
  W.touch(p);
  way.touch(p);
  picks.works(p);
  const t = works.say(p, key, `${PUBLIC}/w/${key}`, id, act, raw, terminal, time, hours);
  if (!t.startsWith('NOT')) fame.first(p, 'trouble');
  mark(p);
  return t;
}
module.exports = { meet, asker, setAside, job, listed, solve, answerUp, problem, topped, shone, upNext, gains };

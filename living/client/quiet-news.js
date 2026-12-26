// The news: the lines at the side, the letters, and the bell.
import * as PROBLEMS from './problems.js';
import { JB, PB, letterCard } from './quiet-cards.js';
import { speak } from './quiet-say.js';
import { back_ } from './quiet-start.js';
import { $, C, P, app, esc, hero, lordAt, now, quiet, target } from './quiet-state.js';
import { load, tasks } from './quiet-tasks.js';
import { WORDS as S } from './words.js';

let unseen = 0;
// ---------- news: at the side only what is about me, my world or real people near me; the rest waits behind the bell ----------
// the name of a problem in the language of the page; older news know only the English one
const named = (e) => {
  const s = String(e.what || ''),
    t =
      e.type === 'solve' || e.type === 'beaten' || /^prize/.test(e.type)
        ? tasks.find((q) =>
            e.task
              ? q.id === e.task
              : s.startsWith(q.title + ' (') || (q.id === 'cellar' && / barrels in the cellar$/.test(s)),
          )
        : null;
  return t ? Object.assign({}, e, { what: C.title(t) }) : e;
};
// what went away is told only to the one whose world it was in
const words = (o) => {
  let e = named(o);
  if (e.prob && e.type === 'make')
    e = Object.assign({}, e, {
      type: 'prob',
      what: (PROBLEMS.near(e.w, S.tongue) || {}).title || String(e.what || '').replace(/^Problem: /, ''),
    });
  const f = S.f[e.type];
  if (!f || (e.type === 'remove' && !mineIs(e))) return '';
  const q = {};
  for (const k of Object.keys(e)) q[k] = typeof e[k] === 'string' ? esc(e[k]) : e[k];
  if (e.back) q.when = app.when(e.back);
  return f(q);
};
function aside(html, on) {
  const li = document.createElement('li');
  li.innerHTML = html;
  if (on) li.onclick = on;
  $('feed').prepend(li);
  while ($('feed').children.length > 2) $('feed').lastChild.remove();
  setTimeout(() => li.remove(), 14000);
  quiet.slowAt = 0;
}
const there = (e) =>
  e.x === undefined
    ? null
    : () => {
        quiet.movedAt = now();
        app.look(e.x, e.z, back_(app.dist));
      };
function mineIs(e) {
  const me = app.me;
  return (
    !!me &&
    (e.owner === me.name ||
      e.to === me.name ||
      (e.p === me.id && !['make', 'change', 'hide', 'join'].includes(e.type)) ||
      (!me.guest && e.x !== undefined && e.p !== me.id && lordAt(e.x, e.z) === me.id))
  );
}
function news(e) {
  if (e.type === 'solve' && !(app.me && e.p === app.me.id)) load();
  const p = P.get(e.p),
    real = !!p && !p.npc && !p.guest && e.hero !== false,
    b = real && e.x !== undefined && Math.hypot(e.x - target.x, e.z - target.z) < 30,
    h = words(e);
  if (!h) return;
  if ((mineIs(e) && e.type !== 'remove' && e.type !== 'turned') || (b && (!app.me || e.p !== app.me.id)))
    aside(h, there(e));
  else if ($('news').hidden) {
    unseen++;
    $('bell').classList.add('new');
  }
}
// letters, thanks and coins come to me; the words of a person stand over my own little person too
function inbox(e, text) {
  const l = ['letter', 'thanks', 'sorry'].includes(e.type),
    h = hero();
  if (e.type === 'beaten') text = e.stood ? S.say('fStood', named(e)) : S.mine.beaten(named(e));
  if (/^prize/.test(e.type)) text = S.mine[e.type](named(Object.assign({ why: '' }, e)));
  aside(
    esc(text),
    l
      ? () => letterCard(e)
      : e.type === 'problem'
        ? () => PB.open(e.id)
        : /^(?:job_|part$)/.test(e.type) && e.id
          ? () => JB.open(e.id)
          : null,
  );
  if (l && h) speak(h, text, 'tome');
}
const readyNews = () => {
  $('bell').title = S.bell;
  $('bell').setAttribute('aria-label', S.bell);
  $('n-h').textContent = S.bell;
  $('bell').onclick = async () => {
    const box = $('news'),
      ul = $('n-in');
    if (!box.hidden) {
      box.hidden = true;
      return;
    }
    unseen = 0;
    $('bell').classList.remove('new');
    app.alone('news');
    let l = [];
    try {
      l = await app.get('log');
    } catch (e) {
      l = [];
    }
    ul.textContent = '';
    const first = app.changed();
    if (first) ul.append(first); // of every problem only the newest, in one short line: a tap opens its card, there stands the rest
    const seen = new Set(),
      last = (e) => {
        const k = e.type === 'problem' ? e.id : e.prob;
        return !k || (!seen.has(k) && !!seen.add(k));
      },
      mail = ((app.me && app.me.inbox) || [])
        .filter((e) => S.mine[e.type])
        .sort((a, b) => b.at - a.at)
        .filter(last)
        .map((e) => ({ at: e.at, text: S.mine[e.type](named(app.own(Object.assign({}, e))), true), e }));
    const all = [
      ...l
        .filter((e) => !String(e.p).startsWith('npc-') || mineIs(e))
        .sort((a, b) => b.at - a.at)
        .filter(last)
        .map((e) => ({ at: e.at, html: words(app.own(e)), go: e.prob ? () => PB.open(e.prob) : there(e) }))
        .filter((e) => e.html),
      ...mail,
    ]
      .sort((a, b) => b.at - a.at)
      .slice(0, 20);
    for (const q of all) {
      const li = document.createElement('li');
      if (q.html) li.innerHTML = q.html;
      else li.textContent = q.text;
      li.prepend(Object.assign(document.createElement('time'), { textContent: app.when(q.at) }), ' ');
      if (q.e && ['letter', 'thanks', 'sorry'].includes(q.e.type)) li.onclick = () => letterCard(q.e);
      else if (q.e && q.e.type === 'problem') li.onclick = () => PB.open(q.e.id);
      else if (q.e && /^(?:job_|part$)/.test(q.e.type) && q.e.id) li.onclick = () => JB.open(q.e.id);
      else if (q.go)
        li.onclick = () => {
          box.hidden = true;
          q.go();
        };
      ul.append(li);
    }
    if (!all.length) ul.append(Object.assign(document.createElement('li'), { textContent: S.bellNone }));
    box.hidden = false;
    quiet.slowAt = 0;
  };
};

export { inbox, news, readyNews };

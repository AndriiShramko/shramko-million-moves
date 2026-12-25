// The worlds of others, the races and the people who need help.
import { look, press } from './eye.js';
import { out } from './inner.js';
import { get, order, own } from './net.js';
import { into, pick } from './race-guest.js';
import { $, esc, here, target } from './state.js';
import { alone } from './windows.js';
import { WORDS as S } from './words.js';

const theirs = (q) =>
  S.unnamed(q)
    ? [S.unnamed(q)]
    : Object.keys(S.npc || {})
        .filter((k) => q.length > 2 && k.length < 40 && S.npc[k].toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => S.npc[a].length - S.npc[b].length)
        .slice(0, 3); // the server knows only the first names of the characters
const maybe = (v) => (Array.isArray(v) ? v.join(', ') : S.let[v]);
// into the world of somebody else: a player walks in, a guest only looks
async function visit(c) {
  $('worlds').hidden = true;
  if (here.key && here.me && !here.me.guest) {
    if (!(await out())) return;
    order({ visit: c.p, in: 1 });
    here.following = true;
    here.manual = false;
    here.focus = null;
  } else look(c.x, c.z + 1, Math.min(here.dist, 50));
  press();
}
let asked = 0;
const lists = async (find) => {
  const n0 = ++asked,
    all = $('w-in'),
    box = document.createElement('div'),
    who = document.createElement('div'),
    row = (h, p, dim, b, f) => {
      const d = document.createElement('div');
      d.className = 'w';
      d.innerHTML =
        '<div><h3>' +
        esc(h) +
        '</h3>' +
        (p ? '<p>' + esc(p) + '</p>' : '') +
        (dim ? '<p class="dim">' + esc(dim) + '</p>' : '') +
        '</div>';
      if (b) {
        const q = document.createElement('button');
        q.type = 'button';
        q.textContent = b;
        q.onclick = f;
        d.append(q);
      }
      box.append(d);
    },
    head = (t) => {
      const h = document.createElement('h3');
      h.className = 'w-head';
      h.textContent = t;
      box.append(h);
    };
  const go = (c) => () => visit(c),
    line = (c) => {
      own(c);
      if (here.me && c.p === here.me.id) return;
      row(
        (c.name || c.by) + ' · world' + c.n,
        c.about,
        S.owner +
          ' ' +
          c.by +
          '. ' +
          S.build +
          ' ' +
          maybe(c.build) +
          '.' +
          (c.inside ? ' ' + S.inside(c.inside) : '') +
          (c.visits ? ' ' + S.wvisits(c.visits) : ''),
        S.visit,
        go(c),
      );
    };
  const races = get('race?l=1').then(
      (r) => r.list,
      () => [],
    ),
    day = (s) => {
      try {
        return new Date(Date.now() + s * 1000).toLocaleString(S.tongue || 'en', {
          weekday: 'long',
          hour: '2-digit',
          minute: '2-digit',
        });
      } catch (e) {
        return '';
      }
    };
  let r;
  try {
    r = await get(
      'list?x=' +
        Math.round(target.x) +
        '&z=' +
        Math.round(target.z) +
        (find ? '&find=' + encodeURIComponent(find) : ''),
    );
  } catch (e) {
    return;
  }
  if (find && !r.found.length)
    for (const q of theirs(find))
      try {
        r.found.push(
          ...(await get('list?find=' + encodeURIComponent(q))).found.filter((w) => !r.found.some((e) => e.p === w.p)),
        );
      } catch (e) {
        break;
      }
  if (n0 !== asked) return;
  all.replaceChildren(who, box);
  here.Q.help(who, find || '');
  const ring = () =>
      row(S.raList, S.raListP, '', S.raSit, () => {
        $('worlds').hidden = true;
        here.RC.take();
      }),
    few = (await races)
      .filter((e) => !find || (e.name + ' ' + e.by + ' ' + S.raBtn).toLowerCase().includes(find.toLowerCase()))
      .slice(0, find ? 12 : 4),
    all1 = !!find && S.raBtn.toLowerCase() === find.toLowerCase();
  if (n0 !== asked) return;
  // the races that other players have built: who is driving now, or when the next common start is
  const runs = (l = few) =>
    l.forEach((e) =>
      row(
        e.name,
        (e.mine ? S.raMine : S.say('raBy', { name: e.by })) +
          (e.now
            ? ' ' + S.say('raNow', { n: e.now })
            : e.in && e.in < 3600
              ? ' ' + S.say('raNextIn', { time: Math.floor(e.in / 60) + ':' + String(e.in % 60).padStart(2, '0') })
              : e.in
                ? ' ' + S.say('raNextAt', { time: day(e.in) })
                : ''),
        '',
        into(pick(e)),
        () => {
          $('worlds').hidden = true;
          here.RC.go(e);
        },
      ),
    );
  if (all1) {
    runs(few.filter((e) => e.mine));
    ring();
    runs(few.filter((e) => !e.mine));
    row(S.raOwnH, S.raOwn);
    return;
  }
  if (r.found) {
    if ((S.raList + ' ' + S.raBtn).toLowerCase().includes(find.toLowerCase())) ring();
    runs();
    if (r.found.length) head(S.wfound(r.found.length, r.all));
    r.found.forEach(line);
    if (!box.children.length) row(S.wnothing, '');
    return;
  }
  const near = new Set(r.near.map((c) => c.p)),
    top = r.top.filter((c) => !near.has(c.p));
  ring();
  runs();
  if (r.near.length) head(S.wnear);
  r.near.forEach(line);
  if (top.length) head(S.wtop);
  top.forEach(line);
  if (!r.near.length && !top.length) row(S.none, S.noneP);
  else head(S.wall(r.all));
};
let typed = 0;
$('w-find').placeholder = S.wfind;
$('w-find').setAttribute('aria-label', S.wfind);
$('w-find').oninput = () => {
  clearTimeout(typed);
  typed = setTimeout(() => lists($('w-find').value.trim()), 250);
};
// only: the window shows one list, not the worlds, and has the name of that list
const show = (title, only) => {
  alone('worlds');
  $('worlds').hidden = false;
  $('w-h').textContent = title;
  $('pop').hidden = $('w-find').hidden = only;
  $('w-in').textContent = '';
  $('worlds').scrollTop = 0;
};
const worlds = (find) => {
  show(S.worlds, false);
  $('w-find').value = find;
  lists(find);
};
// the tasks by the time that an AI has left (jobs-time.js)
const helpers = (time) => {
  asked++;
  show(S.jTimeHead, true);
  here.Q.jobs($('w-in'), time);
};
$('wb').onclick = () => worlds('');

export { helpers, visit, worlds };

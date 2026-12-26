// How much time the AI of somebody has left: ten minutes, an hour, an evening, a weekend. The list of the tasks of one size, for whoever comes
// with something left of what they pay for their AI. /world/?jobs=hour opens it for anybody, also without an AI (a post leads there), a row of
// buttons in the whole list does the same, and so does the card of a task. The words are those of the server (living/server/works/time.js).

import { address } from './address.js';

const TIMES = ['10min', 'hour', 'evening', 'weekend'],
  SHOW = { world: 6, game: 2 };
const make = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
const button = (cls, text, f) => {
  const b = make('button', cls, text);
  b.type = 'button';
  b.onclick = () => f(b);
  return b;
};
// a row of buttons of which one can be pressed: one tap leaves only what fits, the same tap again brings back the others. all: [[word, text], ...]
function pick(label, all, one, then) {
  const d = make('div', 'w-areas');
  d.setAttribute('role', 'group');
  d.setAttribute('aria-label', label);
  for (const [k, text] of all) {
    const b = button('', text, () => then(k === one ? '' : k));
    b.setAttribute('aria-pressed', String(k === one));
    d.append(b);
  }
  return d;
}
const sizes = (S, one, then) =>
  pick(
    S.jTimeAsk,
    TIMES.map((t) => [t, S['c_j_for_' + t]]),
    one,
    then,
  );
// the fields, the same way: many at once are no choice
const likes = (S, areas, one, then) =>
  pick(
    S.jLike,
    areas.map((k) => [k, S['a_' + k]]),
    one,
    then,
  );
// what belongs to time on the card of a task: what it costs, as far as somebody has measured it, and, while it is free, its neighbours of the
// same size. The two numbers are those of works/time.js (COST)
function clock(S, card, j) {
  if (card.over || !TIMES.includes(j.time)) return card;
  if (!j.mine && !j.sent) card.text.push({ go: 'others', t: S.jOthers });
  card.note = /^(?:10min|hour)$/.test(j.time) ? S.jCost : S.jCostBig;
  card.more.unshift(S.jCostMore);
  return card;
}
// the time that stands in a link: one of the four words, 'all' for the whole list, '' when the link is about something else
function asked(search) {
  const m = /[?&]jobs(?:=([^&]{0,20}))?(?:&|$)/.exec(search);
  if (!m) return '';
  return TIMES.includes(m[1]) ? m[1] : 'all';
}
// what somebody says to their AI who wants it to choose
const line = (S, time) => S.say('c_j_time', { time: S['c_j_for_' + time], id: time });

// o: { S, app, C the cards of jobs.js, put(box, row, press) draws one row, open(ref), wish(text), here() is an AI connected,
//      tasks() what the characters of the game ask, task(t) the card of one, facts(t) what stands on it }
function timed(o) {
  const { S, app, C } = o;
  let list = [],
    time = '',
    field = '',
    whole = false,
    drawn = 0;
  // a task of a character has its words in the language of the page and a card of its own
  const own = (j) => o.tasks().find((t) => 'task/' + t.id === j.ref);
  function row(box, j) {
    const t = own(j),
      f = t && o.facts(t);
    if (f)
      o.put(box, { title: f.title, who: S.say('jTime', { time: C.time(j.minutes) }), b: S.pOpen }, () => o.task(t));
    else o.put(box, C.row(j), () => o.open(j.ref));
  }
  function foot(box) {
    if (time) {
      const d = make('div', 'line'),
        t = line(S, time);
      d.append(
        make('span', '', t),
        button('', o.here() ? S.copy : S.ask, (b) => (o.here() ? app.copy(t, b) : o.wish(t))),
      );
      box.append(make('p', 'know', S.jLet), d);
    }
    const to = address('jobs=' + (time || 'all'), 'jobs');
    box.append(
      button('link', S.jShareList, (b) => app.copy(to, b, S.jShareList)),
      button('link', S.jWhole, () => app.worlds()),
    );
  }
  function draw(box) {
    const again = () => draw(box);
    box.replaceChildren(
      make('p', '', S.jTimeText),
      sizes(S, time, (t) => {
        time = t;
        whole = false;
        again();
      }),
    );
    const l = list.filter((j) => (!time || j.time === time) && !((own(j) && o.facts(own(j))) || {}).over),
      wide = l.filter((j) => j.kind !== 'game'),
      areas = C.fields(wide),
      one = areas.includes(field) ? field : '';
    let rest = 0;
    for (const [head, part, n] of [
      ['jWorldHead', one ? wide.filter((j) => j.field === one) : wide, SHOW.world],
      ['jHead', one ? [] : l.filter((j) => j.kind === 'game'), SHOW.game],
    ]) {
      const few = whole || one ? part : part.slice(0, n);
      rest += part.length - few.length;
      if (few.length) box.append(make('h3', 'w-head', S[head]));
      for (const j of few) row(box, j);
    }
    // under the first of them, so that a phone shows a task at once and not a wall of buttons
    if (areas.length)
      box.append(
        make('p', 'know', S.jLike),
        likes(S, areas, one, (a) => {
          field = a;
          again();
          box.parentNode.scrollTop = 0;
        }),
      );
    if (rest)
      box.append(
        button('link', S.say('pAll', { n: rest }), () => {
          whole = true;
          again();
        }),
      );
    foot(box);
  }
  // box: the place in the window; t: one of the four words, anything else shows them all
  return async function show(box, t) {
    const n = ++drawn;
    time = TIMES.includes(t) ? t : '';
    field = '';
    whole = false;
    if (list.length) draw(box);
    try {
      const l = (await app.get('jobs')).list;
      // work that is never over first, then what lies outside the game, then what its characters ask: the server has put the easy ones first
      list = [...l].sort((a, b) => !!b.door - !!a.door || /^task/.test(a.ref) - /^task/.test(b.ref));
    } catch (e) {
      /* no answer: what was known stays, and the row of times too */
    }
    if (n === drawn && box.isConnected) draw(box);
  };
}
export { asked, clock, likes, line, pick, sizes, timed, TIMES };

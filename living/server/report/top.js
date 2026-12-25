// The top of the page of the owner: how many people came and how long they stayed, how many AIs were at work and how long. counts() takes it out of the sums
// of days (stats.js), top() draws it. Nothing that was not counted yet is shown as nothing: it is a line, and beside it stands since when it is counted.
'use strict';
const { middle } = require('../stats/sums.js'),
  { big, many, long, date, bars, KIND } = require('./words.js');
const sum = (l, f) => l.reduce((a, r) => a + (f(r) || 0), 0),
  heap = (l, k) => {
    const out = [];
    for (const r of l) (r[k] || []).forEach((v, i) => (out[i] = (out[i] || 0) + v));
    return Array.from(out, (v) => v || 0);
  },
  all = (l) => l.reduce((a, b) => a + b, 0);

// l: the days of this span that are known, n: how many days it has, since: the first day with people, sites and AIs in its sums (null: there is none yet),
// from: the first day with guests and minutes, start: the first day of the span. null: nothing of it is known
function counts(l, n, { since, from, start }) {
  const know = l.filter((r) => r.who !== undefined),
    game = l.filter((r) => r.d >= from && !r.est),
    has = (f) => (know.length ? f() : null),
    played = (f) => (game.length ? f() : null),
    last = know[know.length - 1],
    late = (first) => (first && first >= start ? first : null),
    own = (i) => sum(know, (r) => r.own[i]);
  return {
    who: has(() => sum(know, (r) => r.who)),
    play: played(() => all(heap(game, 'hp')) + all(heap(game, 'hg'))),
    web: has(() => sum(know, (r) => r.web)),
    webMid: has(() => middle(heap(know, 'hs'))),
    game: played(() => sum(game, (r) => (r.page || 0) + (r.gsec || 0))),
    gameMid: played(() => middle(heap([...game.map((r) => ({ h: r.hp })), ...game.map((r) => ({ h: r.hg }))], 'h'))),
    // the two lines above it together, also while the game is known for longer than the site
    both: has(() => sum(know, (r) => r.web) + sum(game, (r) => (r.page || 0) + (r.gsec || 0))),
    bothMid: has(() => middle(heap(know, 'ht'))),
    own: has(() => [0, 1, 2, 3].map(own)),
    ais: has(() => (n === 1 ? last.ais : last['i' + n][0])),
    aip: has(() => (n === 1 ? last.aip : last['i' + n][1])),
    chat: played(() => sum(game, (r) => r.chat)),
    chatMid: has(() => middle(heap(know, 'hc'))),
    req: has(() => sum(know, (r) => r.req)),
    kinds: has(() =>
      know.reduce((o, r) => {
        for (const [k, v] of Object.entries(r.kinds)) o[k] = (o[k] || 0) + v;
        return o;
      }, {}),
    ),
    // null: all of it is known
    since: late(since),
    from: late(from),
  };
}

const NONE = '\u2013',
  num = (v) => (v === null ? NONE : big(v)),
  time = (sec) => (sec === null ? NONE : sec ? long(sec / 60) : '0'),
  mid = (min) => (min === null ? NONE : long(min)),
  row = (name, a, b) => `<tr><th scope="row">${name}</th><td>${a}</td><td>${b}</td></tr>`,
  table = (rows, usual) =>
    `<table class="time"><tr><td></td><th scope="col">Все вместе</th><th scope="col">${usual}</th></tr>${rows.join('')}</table>`,
  fact = (v, text) => `<p class="fact"><b>${v}</b><span>${text}</span></p>`,
  note = (l) => {
    const t = l.filter(Boolean).join(' ');
    return t ? `<p class="dim">${t}</p>` : '';
  };
const from = (what, d) => (d ? `${what} считаем с ${date(d)}.` : '');
// the owner himself: in no other number of the page
function self(own) {
  if (!own) return '';
  const l = [
    own[0] && `на сайте ${time(own[0])}`,
    own[1] && `в игре ${time(own[1])}`,
    own[3] && `твои ИИ работали ${time(own[2])}, ${many(own[3], 'запрос', 'запроса', 'запросов')}`,
  ].filter(Boolean);
  return `<p class="self"><strong>Ты сам, отдельно:</strong> ${l.length ? l.join(', ') : 'не заходил'}.</p>`;
}
function top(T, n) {
  const more = n > 1;
  return `<section class="group"><h2>Люди</h2><div class="facts">${fact(num(T.who), 'зашли на сайт или в игру')}${fact(num(T.play), 'были в игре')}</div>
${table([row('На сайте', time(T.web), mid(T.webMid)), row('В игре', time(T.game), mid(T.gameMid)), row('Всего', time(T.both), mid(T.bothMid))], 'Обычный человек за день')}
${self(T.own)}
${note([more && 'Кто заходил в разные дни, посчитан в каждом из них.', from('Время на сайте и всех, кто зашёл,', T.since), from('Время в игре', T.from)])}</section>
<section class="group"><h2>ИИ</h2><div class="facts">${fact(num(T.ais), 'разных ИИ работали')}${fact(num(T.aip), 'игроков, для которых они работали')}</div>
${table([row('Работали', time(T.chat), mid(T.chatMid))], 'У обычного игрока за день')}
${fact(num(T.req), 'запросов к игре')}
<h3>Какие ИИ работали</h3>${T.kinds ? bars(T.kinds, KIND) : `<p class="dim">${NONE}</p>`}
${note([more && 'ИИ, который работал в разные дни, стоит в этом списке за каждый день.', 'Время считаем от запроса до запроса, паузы дольше 5 минут не входят.', from('Число ИИ, запросы и виды', T.since), from('Время ИИ', T.from)])}</section>`;
}
module.exports = { counts, top };

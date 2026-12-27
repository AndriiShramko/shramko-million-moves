// What the owner of the game sees (owner.js opens it): does the game grow, how many people come, play and come back, and where they are lost.
// numbers() makes everything out of the sums of days (stats.js) and touches nothing else, so that another program can count the same again; page() draws it,
// in Russian, for a phone. No name of a player and no word of a player stands on it.
'use strict';
const { middle, dayOf } = require('./stats/sums.js'),
  { counts, top } = require('./report/top.js'),
  { date, esc, big, many, people, long, bars, KIND } = require('./report/words.js');
const SPANS = [1, 7, 30],
  WAY = ['came', 'look', 'born', 'first_build', 'first_answer', 'pull_request'],
  GOAL = 100000,
  no = (d) => Math.round(Date.parse(d + 'T00:00:00Z') / 864e5),
  dayAt = (n) => new Date(n * 864e5).toISOString().slice(0, 10);

// ---------- the numbers ----------
// days: the closed days, today: the day as it stands, from: since when guests and minutes are counted (ms). Days before that know only the players.
// 7 and 30 days are whole days and end with yesterday, so that a morning is never compared with a day; today is a view of its own
function numbers({ days, today, from }) {
  const rows = new Map([...days, today].map((r) => [no(r.d), r])),
    N = no(today.d),
    first = no(dayOf(from)),
    sum = (l, f) => l.reduce((a, r) => a + (f(r) || 0), 0),
    add = (l, f) => {
      const o = {};
      for (const r of l) for (const [k, v] of Object.entries(f(r) || {})) o[k] = (o[k] || 0) + v;
      return o;
    };
  const span = (n, back) => {
    const end = N - (n > 1 ? 1 : 0) - n * back,
      l = [];
    for (let i = end - n + 1; i <= end; i++) if (rows.has(i)) l.push(rows.get(i));
    const last = rows.get(end),
      hours = [];
    for (const r of l)
      for (const h of [r.hp, r.hg])
        (h || []).forEach((v, i) => {
          hours[i] = (hours[i] || 0) + v;
        });
    const born = sum(l, (r) => r.born),
      whole = end - n + 1 > first || (n === 1 && end === first); // are guests and minutes known for all of it
    return {
      n,
      whole,
      since: end >= first && !whole ? dayAt(Math.max(first, end - n + 1)) : null,
      none: end < first,
      born,
      homes: sum(l, (r) => r.bh),
      blind: sum(l, (r) => r.bq),
      full: l.some((r) => r.full),
      fresh: born + sum(l, (r) => r.guests),
      from: sum(l, (r) => (r.bh || 0) + (r.gh || 0)),
      played: (n === 1 ? sum(l, (r) => r.act) : last ? last['a' + n] || 0 : 0) + sum(l, (r) => r.stay),
      back: n === 1 ? sum(l, (r) => r.ret) : last ? last['r' + n] || 0 : 0,
      middle: middle(Array.from(hours, (v) => v || 0)),
      page: sum(l, (r) => (r.page || 0) + (r.gsec || 0)),
      chat: sum(l, (r) => r.chat),
      l,
    };
  };
  // the first day with the time on the site, with everybody who came and with the AIs in its sums
  const since = [...days, today].filter((r) => r.who !== undefined).map((r) => r.d)[0] || null,
    out = { day: today.d, from: dayOf(from), since, spans: {} };
  for (const n of SPANS) {
    const a = span(n, 0),
      b = span(n, 1),
      know = a.l.filter((r) => !r.est),
      steps = (k) =>
        ['came', 'look', 'born'].includes(k) ? sum(know, (r) => r[k]) : sum(know, (r) => (r.steps || {})[k]),
      way = WAY.map((k) => ({ k, n: steps(k) }));
    let worst = null;
    // where most people stay behind, and only where five or more had come so far
    way.forEach((s, i) => {
      const was = i ? way[i - 1].n : 0,
        lost = was - s.n;
      if (was >= 5 && lost > 0 && (!worst || lost > worst.lost)) worst = { i, lost };
    });
    const flat = (s) => {
      const { l, ...r } = s;
      return r;
    };
    out.spans[n] = {
      top: counts(a.l, n, { since, from: out.from, start: dayAt(N - (n > 1 ? n : 0)) }),
      now: flat(a),
      was: flat(b),
      way,
      worst: worst ? worst.i : null,
      waySince: know.length ? know[0].d : null,
      came: add(know, (r) => r.from),
      links: add(know, (r) => r.links),
      doors: add(a.l, (r) => r.doors),
      ai: add(a.l, (r) => r.ai),
    };
  }
  // the one sentence: people who connected an AI in seven days against the seven before. Too few of them say nothing, and a difference that may be chance is none.
  // An AI can be connected by a program as well, as often as it likes: when nobody ever opened the page of most of the new ones, and the others are not more
  // than before, that is no growth of people
  const a = out.spans[7].now.born,
    b = out.spans[7].was.born,
    z = (a - b) / Math.sqrt(a + b || 1);
  out.word = a + b < 20 ? 'few' : a >= b * 1.2 && z >= 1 ? 'up' : a <= b * 0.8 && z <= -1 ? 'down' : 'flat';
  const q = out.spans[7].now.blind;
  if (out.word === 'up' && q > a / 2 && a - q < b * 1.2) out.word = 'blind';
  out.a = a;
  out.b = b;
  // a count that began today has nothing in the whole days before it: the page then opens with today
  out.first = N === first || since === today.d;
  out.sent = 0;
  for (let i = N - 7; i <= N; i++) out.sent += ((rows.get(i) || {}).steps || {}).pull_request || 0; // new senders of code: seven days and today
  out.chart = [];
  for (let i = N - 29; i <= N; i++) {
    const r = rows.get(i) || {};
    out.chart.push({ d: dayAt(i), born: r.born || 0, ret: r.ret || 0 });
  }
  return out;
}

// ---------- words ----------
const homes = (n) => `примерно из ${many(n, 'места', 'разных мест', 'разных мест')}`;
const WORD = {
  up: ['\u25b2', 'Проект растёт'],
  flat: ['\u25a0', 'Проект стоит на месте'],
  down: ['\u25bc', 'Проект падает'],
  few: ['\u25cf', 'Пока мало людей, чтобы судить'],
  blind: ['\u25cf', 'Подключений больше, но людей за ними не видно'],
};
const STEP = {
  came: 'Пришли на сайт или прямо в игру',
  look: 'Открыли игру',
  born: 'Подключили свой ИИ',
  first_build: 'Построили первую вещь',
  first_answer: 'Верно решили задачу в игре',
  pull_request: 'Прислали код на GitHub',
};
const SENT = {
  world: 'Мир',
  inner: 'Внутренний мир',
  thing: 'Вещь',
  lap: 'Трасса или гонка',
  place: 'Место',
  page: 'Страница мира',
  ai: 'Через ИИ',
  problem: 'Задача игрока',
  job: 'Дело из списка',
  jobs: 'Список дел',
};
const PLACE = {
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  gemini: 'Gemini',
  perplexity: 'Perplexity',
  copilot: 'Copilot',
  search: 'Поиск (Google и другие)',
  youtube: 'YouTube',
  facebook: 'Facebook',
  instagram: 'Instagram',
  reddit: 'Reddit',
  github: 'GitHub',
  discord: 'Discord',
  linkedin: 'LinkedIn',
  x: 'X (Twitter)',
  telegram: 'Telegram',
  tiktok: 'TikTok',
  habr: 'Хабр',
  devto: 'dev.to',
  hackernews: 'Hacker News',
  catalog: 'Каталоги для ИИ',
  mail: 'Почта',
  goggles: 'Наша программа Goggles Link',
  ours: 'Другие наши сайты',
  other: 'Другие сайты',
  direct: 'Открыли из сообщения или сами набрали адрес',
};
const DOOR = {
  link: 'Вставили фразу с нашей страницы в свой ИИ',
  mcp: 'Добавили игру в настройках своего ИИ',
  open: 'ИИ сам нашёл нашу игру',
  api: 'Своей программой',
};
const dark = (s) => (s.blind ? `у ${big(s.blind)} место неизвестно` : '');
const TILES = [
    [
      'fresh',
      'Новые люди',
      (s) => big(s.fresh),
      (s) => s.fresh,
      (s) => [
        `открыли игру${s.from ? ` ${homes(s.from)}` : ''}`,
        dark(s),
        s.full ? 'с одного места пришло больше 50 разных браузеров за день, лишние не посчитаны' : '',
      ],
      'считаем',
    ],
    [
      'played',
      'Играли',
      (s) => big(s.played),
      (s) => s.played,
      () => ['были в игре дольше минуты или играли через свой ИИ'],
      'считаем',
    ],
    [
      'back',
      'Вернулись в другой день',
      (s) => big(s.back),
      (s) => s.back,
      () => ['разные игроки, каждый посчитан один раз'],
    ],
    [
      'born',
      'Подключили свой ИИ',
      (s) => big(s.born),
      (s) => s.born,
      (s) => [`и стали игроками${s.homes ? ` ${homes(s.homes)}` : ''}`, dark(s)],
    ],
  ],
  KNOWN = new Set(['back', 'born']); // these two are known for the days before the count began as well

// ---------- the page ----------
function tile(S, n, [k, name, show, val, sub, since]) {
  const a = S.now,
    b = S.was,
    lone = !KNOWN.has(k);
  let more = '';
  if (lone && !b.whole) more = 'сравнить пока не с чем';
  else {
    const d = val(a) - val(b),
      dir = d > 0 ? 'up' : d < 0 ? 'down' : 'same';
    more = `<i class="${dir}">${d > 0 ? '\u25b2' : d < 0 ? '\u25bc' : '='}</i> ${n === 1 ? 'вчера' : 'было'} ${big(val(b))}`;
  }
  return `<div class="tile"><h3>${name}</h3><b>${show(a)}</b><p>${more}</p><p class="dim">${[...sub(a), lone && a.since ? `${since} с ${date(a.since)}` : ''].filter(Boolean).join('<br>')}</p></div>`;
}
function way(S) {
  const top = Math.max(1, ...S.way.map((s) => s.n)),
    w = S.worst,
    l = S.way;
  return `<ol class="way">${l.map((s, i) => `<li${i === w ? ' class="worst"' : ''}><span>${STEP[s.k]}</span><b>${big(s.n)}</b><em style="width:${Math.max(s.n ? 1.5 : 0, (s.n / top) * 100).toFixed(1)}%"></em></li>`).join('')}</ol>
<p class="say">${w === null ? 'Людей пока мало, чтобы сказать, где они теряются.' : `<strong>Больше всего людей теряем на шаге «${STEP[l[w].k]}».</strong> До него дошли ${people(l[w - 1].n)}, прошли ${l[w].n ? `только ${big(l[w].n)}` : 'ноль'}.`}</p>`;
}
// the server in one line. A step of the world has 200 ms (laws.js, DT)
const server = (H) => {
  const full = Math.round(H.tick / 2),
    late = H.saved !== null && H.saved > 300;
  return `Сервер: ${!H.errors && !late && full < 50 ? 'всё в порядке' : 'нужно посмотреть'}. Занят на ${full}\u00a0%${late ? `, мир не записывался ${long(H.saved / 60)}` : ''}${H.errors ? `, ${many(H.errors, 'ошибка', 'ошибки', 'ошибок')} после обновления` : ''}. Новая версия игры вышла ${H.up < 60 ? 'только что' : long(H.up / 60) + ' назад'}.`;
};
const since = (S) => (S.now.since ? `<p class="dim">Счёт с ${date(S.now.since)}.</p>` : '');
function chart(l) {
  const top = Math.max(4, ...l.map((r) => r.born + r.ret)),
    step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 1e4, 2e4, 5e4, 1e5].find((s) => top / s <= 4) || 1e6,
    max = Math.ceil(top / step) * step,
    lines = [];
  for (let v = step; v <= max; v += step)
    lines.push(`<i style="bottom:${(v / max) * 100}%"><span>${big(v)}</span></i>`);
  const say = (r) => `${r === l[l.length - 1] ? 'Сегодня' : date(r.d)}: подключили ИИ ${r.born}, играли снова ${r.ret}`;
  return `<p class="key"><i class="s1"></i>подключили ИИ <i class="s2"></i>играли снова</p><p id="day" aria-live="polite">${say(l[l.length - 1])}</p><div class="chart"><div class="grid">${lines.join('')}</div>${l.map((r) => `<button type="button" title="${say(r)}" aria-label="${say(r)}">${r.ret ? `<i class="s2" style="height:${(r.ret / max) * 100}%"></i>` : ''}${r.born ? `<i class="s1" style="height:${(r.born / max) * 100}%"></i>` : ''}</button>`).join('')}</div><p class="ends"><span>${date(l[0].d)}</span><span>сегодня</span></p>
<details><summary>Те же числа таблицей</summary><table><tr><th>День</th><th>Подключили ИИ</th><th>Играли снова</th></tr>${[
    ...l,
  ]
    .reverse()
    .map((r) => `<tr><td>${date(r.d)}</td><td>${r.born}</td><td>${r.ret}</td></tr>`)
    .join('')}</table></details>`;
}
// r: numbers(); o: { sent, week, work, health, at, ga, live, steps }
function page(r, o) {
  const W = WORD[r.word],
    part = (f) => SPANS.map((n) => `<div class="p${n}">${f(r.spans[n], n)}</div>`).join(''),
    J = o.work,
    work = [
      [
        J.answers,
        'ответ лучше известных ждёт награды',
        'ответа лучше известных ждут награды',
        'ответов лучше известных ждут награды',
      ],
      [J.solved, 'решённая задача ждёт награды', 'решённые задачи ждут награды', 'решённых задач ждут награды'],
      [J.problems, 'жалоба на задачу', 'жалобы на задачи', 'жалоб на задачи'],
      [J.reports, 'жалоба на вещь за 30 дней', 'жалобы на вещи за 30 дней', 'жалоб на вещи за 30 дней'],
      [J.rules, 'предложение изменить правила', 'предложения изменить правила', 'предложений изменить правила'],
      [J.safety, 'сообщение о безопасности', 'сообщения о безопасности', 'сообщений о безопасности'],
      [J.notes, 'другое сообщение игроков', 'других сообщения игроков', 'других сообщений игроков'],
    ].filter((e) => e[0] > 0),
    H = o.health;
  return `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><meta name="color-scheme" content="light dark"><link rel="icon" href="data:,"><title>Million Moves: как идут дела</title><style>${CSS}</style></head><body>
<input type="radio" name="n" id="n1"${r.first ? ' checked' : ''}><input type="radio" name="n" id="n7"${r.first ? '' : ' checked'}><input type="radio" name="n" id="n30">
<main>
<nav aria-label="За какое время"><label for="n1">Сегодня</label><label for="n7">7 дней</label><label for="n30">30 дней</label></nav>
<p class="dim against">${SPANS.map((n) => `<span class="p${n}">${n === 1 ? (r.day === r.from ? 'Считать всех, кто открыл игру, и их время начали сегодня. Игроков со своим ИИ знаем с первого дня игры.' : 'Сегодня до этой минуты. Рядом весь вчерашний день.') : `Последние ${n} полных дней, без сегодняшнего. «Было»: ${n} дней перед ними.`}</span>`).join('')}</p>
${part((S, n) => top(S.top, n))}
<header class="${r.word}"><h1><i>${W[0]}</i> ${W[1]}</h1><p>За 7 дней, не считая сегодня, свой ИИ подключили ${people(r.a)}. За 7 дней до этого: ${big(r.b)}.</p><details><summary>По какому правилу</summary><p>Сравниваются люди, которые подключили свой ИИ: за 7 дней и за 7 дней до этого. Растёт или падает, если разница не меньше пятой части и она больше, чем бывает случайно. Если за обе недели вместе меньше 20 человек, вывода нет. Если у большинства новых страницу игры никто не открывал, а остальных больше не стало, это не рост: так может подключаться и программа. Ты, проверочные игроки и роботы здесь не считаются.</p></details></header>
<section class="tiles" aria-label="Новые и вернулись">${part((S, n) => TILES.map((t) => tile(S, n, t)).join(''))}</section>
<section><h2>Где теряются люди</h2>${part((S) => way(S) + (S.waySince && S.now.since ? `<p class="dim">Счёт с ${date(S.waySince)}. Кто пришёл сразу через свой ИИ, мог не заходить на сайт.</p>` : '<p class="dim">Кто пришёл сразу через свой ИИ, мог не заходить на сайт.</p>'))}</section>
<section><h2>До цели</h2><p class="goal"><b>${big(o.sent)}</b> из ${big(GOAL)} прислали код на GitHub со своего аккаунта</p><div class="meter"><i style="width:${Math.max(o.sent ? 0.6 : 0, Math.min(100, (o.sent / GOAL) * 100)).toFixed(2)}%"></i></div><p class="dim">${r.sent ? `За последние 7 дней и сегодня прибавилось: ${big(r.sent)}` : 'За последние 7 дней никто не прибавился'}.</p></section>
<section><h2>Игроки со своим ИИ по дням</h2><p class="dim">Без людей, которые только смотрели. Кто играл снова три дня, стоит в каждом из трёх. Нажми на столбик, увидишь числа дня.</p>${chart(r.chart)}</section>
<section><h2>Откуда приходят</h2>${part((S) => bars(S.came, PLACE) + since(S))}</section>
<section><h2>По каким нашим ссылкам</h2>${part((S) => bars(S.links, SENT) + since(S))}</section>
<section><h2>Как люди подключали свой ИИ</h2>${part((S) => bars(S.doors, DOOR))}<h3>Какой это ИИ</h3>${part((S) => bars(S.ai, KIND) + since(S))}</section>
<section><h2>Что нужно разобрать</h2>${work.length ? `<ul class="work">${work.map(([n, ...w]) => `<li>${many(n, ...w)}</li>`).join('')}</ul><p class="dim">Это разбирают твои агенты. Скажи в чате: «разбери, что прислали игроки».</p>` : '<p>Сейчас ничего.</p>'}${J.much ? '<p class="dim">Сообщений игроков так много, что здесь они не посчитаны.</p>' : ''}<p class="dim">${server(H)}</p></section>
<section class="ga"><h2>Google Аналитика</h2><a class="btn" href="${esc(o.live || o.ga)}" rel="noreferrer">Кто на сайте прямо сейчас</a><a class="btn quiet" href="${esc(o.ga)}" rel="noreferrer">Все отчёты Google</a><a class="btn quiet" href="${esc(o.steps || o.ga)}" rel="noreferrer">Там же: отчёт «Путь игрока»</a><p class="dim">Google видит только тех, кто нажал «Да». Обычные отчёты приходят на день или два позже и заканчиваются вчерашним днём. Кто на сайте прямо сейчас, видно в разделе «В реальном времени» (Realtime). Поэтому числа Google всегда меньше и не совпадут с этими: здесь считает сам сервер, и здесь все.</p></section>
<section class="far"><form method="post" action="/admin/phone"><button class="btn quiet">Открыть эту страницу на телефоне</button></form><p class="dim">Покажет код для камеры телефона. По нему можно войти один раз, в ближайшие 15 минут.</p></section>
<footer class="dim">${date(r.day)}, ${esc(o.at)}. Людей без своего ИИ и время считаем с ${date(r.from)}, игроков со своим ИИ с начала игры. «Место» это одно подключение к интернету: дом, школа, кафе. Если много новых людей пришло из одного места, это, скорее всего, один человек, одна семья или класс. Место неизвестно, если ИИ подключили, а страницу игры ни разу не открыли. Имён, адресов и слов игроков здесь нет.</footer>
</main><script src="/admin/page.js"></script></body></html>`;
}
const small = (title, body) => `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><meta name="color-scheme" content="light dark"><link rel="icon" href="data:,"><title>Million Moves</title><style>${CSS}</style></head><body><main class="small"><h1>${title}</h1>${body}</main></body></html>`;
const enter = (key) =>
  small(
    'Твоя страница игры',
    `<p>Нажми, и этот браузер запомнит тебя на полгода.</p><form method="post" action="/admin/in/${key}"><button class="btn">Открыть</button></form>`,
  );
// the password: said is no after a wrong one, wait after too many
const ask = (said) =>
  small(
    'Твоя страница игры',
    `${said === 'no' ? '<p role="alert">Пароль не подошёл.</p>' : said === 'wait' ? '<p role="alert">Слишком много попыток. Подожди и попробуй позже.</p>' : ''}<form method="post" action="/admin/enter"><label for="word">Пароль</label><input id="word" name="word" type="password" autocomplete="current-password" maxlength="400" required autofocus><button class="btn">Войти</button></form>`,
  );
const phone = (code) =>
  small(
    'Наведи камеру телефона',
    `<div class="qr">${code}</div><p>Откроется эта же страница. По этому коду можно войти один раз, в ближайшие 15 минут.</p><p><a href="/admin/">Назад к числам</a></p>`,
  );

// the colours are the tested set of the charts: two for the two series, chosen for the light and for the dark page
const CSS = `:root{color-scheme:light dark;--bg:#f4f4f2;--card:#fff;--ink:#191919;--dim:#5f5f5f;--line:#e3e3e0;--s1:#257de0;--s2:#f47230;--track:#e4eefb;--good:#0a7d1b;--bad:#c5302f}
@media (prefers-color-scheme:dark){:root{--bg:#101010;--card:#191919;--ink:#efefef;--dim:#a6a6a6;--line:#333;--s1:#338ced;--s2:#e76624;--track:#1d2b3b;--good:#35c44a;--bad:#f07a7a}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;-webkit-text-size-adjust:100%}
main{max-width:720px;margin:0 auto;padding:16px 14px 40px;display:grid;gap:14px}main>*{min-width:0}section,header,.small{background:var(--card);border-radius:16px;padding:16px}
h1{font-size:28px;line-height:1.15;margin:0 0 6px}h1 i{font-style:normal;font-size:.8em;color:var(--dim)}.up h1 i,i.up{color:var(--good)}.down h1 i,i.down{color:var(--bad)}h2{font-size:19px;margin:0 0 10px}h3{font-size:15px;margin:0;font-weight:600}section>h3{margin:18px 0 8px}p{margin:6px 0}.dim{color:var(--dim);font-size:14px}header p{font-size:17px}
summary{cursor:pointer;color:var(--dim);font-size:14px;padding:12px 0;min-height:44px}input[name=n]{position:absolute;opacity:0;pointer-events:none}
nav{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;background:var(--card);border-radius:14px;padding:4px;position:sticky;top:6px;z-index:2;box-shadow:0 1px 6px #0002}nav label{display:grid;place-items:center;min-height:44px;border-radius:11px;font-weight:600;cursor:pointer}
#n1:checked~main label[for=n1],#n7:checked~main label[for=n7],#n30:checked~main label[for=n30]{background:var(--ink);color:var(--card)}#n1:focus-visible~main label[for=n1],#n7:focus-visible~main label[for=n7],#n30:focus-visible~main label[for=n30]{outline:3px solid var(--s1);outline-offset:2px}
.p1,.p7,.p30{display:none}#n1:checked~main .p1,#n7:checked~main .p7,#n30:checked~main .p30{display:block}
.against{margin:0 4px}@media (max-width:600px){.far{display:none}}
.tiles{background:none;padding:0}#n1:checked~main .tiles>.p1,#n7:checked~main .tiles>.p7,#n30:checked~main .tiles>.p30{display:grid;grid-template-columns:1fr 1fr;gap:10px}.tile{background:var(--card);border-radius:16px;padding:14px;min-width:0}.tile b{display:block;font-size:32px;line-height:1.15;margin:4px 0 2px;overflow-wrap:anywhere}.tile p{margin:2px 0;font-size:14px}.tile i{font-style:normal}
.p1,.p7,.p30{min-width:0}.group+.group{margin-top:14px}.group h2{font-size:24px;margin-bottom:6px}.facts{display:grid;grid-template-columns:1fr 1fr;gap:12px}.fact{margin:0}.fact b{display:block;font-size:36px;line-height:1.15}.fact span{display:block;font-size:15px}.time{margin:14px 0 10px}.time th,.time td{font-size:16px;padding:9px 4px;vertical-align:bottom}.time th[scope=col]{font-size:13px;font-weight:400;color:var(--dim);width:34%}.time td{font-weight:600}.group>h3{margin:14px 0 6px}.self{background:var(--track);border-radius:10px;padding:10px 12px}
.way,.bars,.work{list-style:none;margin:0;padding:0}.way li,.bars li{display:grid;grid-template-columns:1fr auto;gap:2px 12px;padding:7px 0}.way em,.bars em{grid-column:1/-1;display:block;height:12px;background:var(--s1);border-radius:0 4px 4px 0}.way li b,.bars li b{font-variant-numeric:tabular-nums}.way .worst{background:color-mix(in srgb,var(--s2) 14%,transparent);margin:0 -10px;padding:7px 10px;border-radius:10px}.way .worst em{background:var(--s2)}.say{margin-top:10px}.work li{padding:5px 0;border-bottom:1px solid var(--line)}
.goal b{font-size:32px}.meter{height:12px;border-radius:6px;background:var(--track);overflow:hidden}.meter i{display:block;height:100%;background:var(--s1);border-radius:6px}
.key i{display:inline-block;width:12px;height:12px;border-radius:3px;vertical-align:-1px;margin:0 4px 0 0}.key i+i,.key .s2{margin-left:12px}.s1{background:var(--s1)}.s2{background:var(--s2)}#day{font-weight:600}
.chart{position:relative;height:160px;display:flex;align-items:stretch;gap:0;margin:10px 0 0 30px;border-bottom:1px solid var(--dim)}.chart button{flex:1 1 0;min-width:0;border:0;background:none;padding:0 1px;display:flex;flex-direction:column;justify-content:flex-end;gap:2px;position:relative;cursor:pointer}.chart button i{display:block;max-width:24px;width:100%;margin:0 auto;min-height:2px;border-radius:0}.chart button i:first-child{border-radius:4px 4px 0 0}.chart button:hover,.chart button:focus-visible,.chart button.on{background:color-mix(in srgb,var(--ink) 9%,transparent);outline:none}
.grid i{position:absolute;left:0;right:0;border-top:1px solid var(--line)}.grid span{position:absolute;right:100%;transform:translateY(-50%);padding-right:6px;font:12px/1 system-ui;color:var(--dim);font-variant-numeric:tabular-nums}.ends{display:flex;justify-content:space-between;color:var(--dim);font-size:13px;margin:4px 0 0 30px}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:6px 4px;border-bottom:1px solid var(--line);font-size:14px}th:first-child,td:first-child{text-align:left}
.btn{display:grid;place-items:center;width:100%;min-height:52px;border-radius:14px;border:0;background:var(--ink);color:var(--card);font:600 17px system-ui;text-decoration:none;cursor:pointer;padding:8px 14px}.btn+.btn{margin-top:10px}.btn.quiet{background:none;color:var(--ink);border:2px solid var(--line)}.small{margin-top:24px}.small a{color:inherit}.small label{display:block;margin:12px 0 6px;font-weight:600}.small input{display:block;width:100%;min-height:52px;margin:0 0 12px;padding:8px 14px;border-radius:14px;border:2px solid var(--dim);background:var(--bg);color:var(--ink);font:18px system-ui}.qr svg{display:block;width:min(100%,320px);margin:12px auto;border-radius:12px}footer{padding:0 4px}`;
const JS = `(function(){var c=document.querySelector('.chart'),d=document.getElementById('day'),born=Date.now();function on(e){var b=e.target.closest&&e.target.closest('button');if(!b)return;c.querySelectorAll('.on').forEach(function(x){x.classList.remove('on')});b.classList.add('on');d.textContent=b.getAttribute('aria-label')}
if(c){c.addEventListener('click',on);c.addEventListener('focusin',on);c.addEventListener('mouseover',on)}
try{var k=sessionStorage.getItem('n');if(k&&document.getElementById(k))document.getElementById(k).checked=true;document.querySelectorAll('input[name=n]').forEach(function(i){i.addEventListener('change',function(){sessionStorage.setItem('n',i.id)})})}catch(e){}
document.addEventListener('visibilitychange',function(){if(!document.hidden&&Date.now()-born>6e4)location.reload()})})();`;
module.exports = { numbers, page, enter, ask, phone, JS, WAY, SPANS };

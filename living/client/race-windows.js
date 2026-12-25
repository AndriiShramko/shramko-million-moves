// The windows of a race: the menu of the pause and the end with its table, the cup and one problem that waits for help.
import * as PROBLEMS from './problems.js';
import { hows, worth } from './race-hud.js';
import { again, clock } from './race-net.js';
import { nameOf } from './race-others.js';
import { crater, pl } from './race-places.js';
import { land, resume, toDrone } from './race-seat.js';
import { $, app, btn, el, kept, race, time, txt, ui } from './race-state.js';
import { WORDS as S } from './words.js';

let book = null,
  bookAt = -1e9;
const known = async () => {
  if (performance.now() - bookAt < 6e5) return;
  bookAt = performance.now();
  try {
    book = await app.get('problem?lang=' + encodeURIComponent(S.tongue || 'en'));
  } catch (e) {
    bookAt = -1e9;
  }
};
// the cup carries the name of a problem of people that was really solved here, and of those who solved it
const cup = () => {
  const l = (book && book.solved) || [];
  if (!l.length) return S.raCupNone;
  const P1 = PROBLEMS.cards(S),
    o = P1.local(l[Math.floor(Date.now() / 864e5) % l.length]),
    who = [...new Set([...(o.finder ? [o.finder.name] : []), ...(o.helpers || []).map((e) => e.name)])]
      .slice(0, 4)
      .join(', ');
  return who ? S.say('raCup', { what: o.title, who }) : S.say('raCupOf', { what: o.title });
};

// once a day, never while somebody drives: one problem that waits for help
function wait1() {
  const day = new Date().toDateString();
  if (kept('mmRaceDay') === day && !wait1.id) return null;
  const l = ((book && book.list) || []).filter((e) => !e.mine && ['new', 'open', 'sleeping'].includes(e.state)),
    o = l[0];
  if (!o) return null;
  if (wait1.id && wait1.id !== o.id) return null;
  kept('mmRaceDay', day);
  wait1.id = o.id;
  return PROBLEMS.cards(S).local(o);
}

function panel(f) {
  const p = $('rc-panel');
  p.textContent = '';
  p.hidden = !f;
  ui.classList.toggle('talk', !!f);
  if (f) f(p);
}

function rows(box) {
  box.textContent = '';
  if (!race.res) return;
  const t = clock() - race.heat.start;
  race.res.slice(0, 8).forEach((r, i) => {
    const mineR = race.me && r[1] === race.me.id,
      bot = r[1] < 0,
      li = el('li', mineR ? 'me' : bot ? 'bot' : '');
    li.append(
      el('b', '', String(i + 1)),
      el('span', '', bot ? S.say('raBot', { n: -r[1] }) : mineR ? S.raYou : nameOf(r[2], r[3])),
      el(
        'i',
        '',
        r[0] > t
          ? S.raOnWay
          : pl.win === 'coins'
            ? S.say('raGrab', { n: r[5] || 0 })
            : pl.limit
              ? S.say('flM', { n: Math.round(r[6] || 0) })
              : time(r[0]),
      ),
    );
    box.append(li);
  });
}

function table() {
  const o = $('rc-rows');
  if (o) {
    rows(o);
    const h = $('rc-rank'),
      n = race.res && race.me ? race.res.findIndex((r) => r[1] === race.me.id) + 1 : 0;
    if (h && n) txt(h, n === 1 ? S.raWon : S.say('raCame', { n }));
  }
}

function end() {
  panel((p) => {
    const h = el('h2', '', S.raFin),
      o = el('ol');
    h.id = 'rc-rank';
    o.id = 'rc-rows';
    const row = el('div', 'row');
    row.append(
      btn(S.raAgain, () => again(), 'big hot'),
      btn(S.raToDrone, () => toDrone(), 'big'),
      btn(
        S.raOther,
        () => {
          land();
          app.worlds(S.raBtn);
        },
        'big',
      ),
      btn(S.raLeave, () => land(), 'big'),
    );
    p.append(h);
    if (pl !== crater) p.append(el('p', 'fact', pl.name));
    if (race.times.some(Boolean) && !pl.limit)
      p.append(
        el(
          'p',
          'fact',
          race.times
            .map((t, i) => S.say(race.times.length > 1 ? 'raLapIs' : 'raTimeIs', { n: i + 1, time: t ? time(t) : '—' }))
            .join(' · '),
        ),
      );
    if (race.ranked) p.append(el('p', 'fact', S.say('raRank', { n: race.ranked })));
    if (worth() > race.had) p.append(el('p', 'fact', S.say('raPoints', { n: worth() - race.had })));
    p.append(o, row, el('p', 'cup', cup()));
    if (race.full) p.append(el('p', 'dim', S.raDay));
    const w = wait1();
    if (w) {
      const d = el('div', 'rc-help'),
        t = el('div');
      t.append(el('b', '', S.raHelp), el('span', '', w.title));
      d.append(
        t,
        btn(S.pOpen, () => {
          land();
          app.problem(w.id);
        }),
      );
      p.append(d);
    }
    p.append(el('p', 'dim', S.raOwn));
  });
  table();
}

function menu() {
  panel((p) => {
    const row = el('div', 'row'),
      r2 = el('div', 'row');
    row.append(
      btn(S.raOn, () => resume(), 'big hot'),
      btn(S.raToDrone, () => toDrone(), 'big'),
      btn(S.raLeave, () => land(), 'big'),
    );
    p.append(
      el('h2', '', S.flPaused),
      ...(race.by === 'touch'
        ? [hows().touch]
        : race.by === 'radio'
          ? [hows().radio, S.ggWalk]
          : [hows().keys, hows().pad, hows().radio]
      ).map((t) => el('p', '', t)),
      row,
    );
    r2.append(
      btn(S.raOther, () => {
        land();
        app.worlds(S.raBtn);
      }),
      btn(S.raSetup, () => {
        land();
        app.fly.state.set.by = 'radio';
        app.fly.open();
      }),
    );
    p.append(r2, el('p', 'dim', S.raOwn));
  });
}

export { end, known, menu, panel, table };

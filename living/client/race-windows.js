// The windows of a race: the menu of the pause and the end with its table, the cup and one problem that waits for help.
import * as PROBLEMS from './problems.js';
import { chips, kinds } from './race-guest.js';
import { hows, worth } from './race-hud.js';
import { again } from './race-net.js';
import { crater, pl } from './race-places.js';
import { rank } from './race-rank.js';
import { change, land, resume } from './race-seat.js';
import { $, app, btn, el, kept, race, time, txt, ui } from './race-state.js';
import * as SHARE from './share.js';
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

// the same track in another vehicle
const other = () => chips(el('div', 'rc-kinds'), kinds(pl.base.d), pl.d.ride, change);

// the board of the race stands in the window at the end too, until the last one has come
function table() {
  const o = $('rc-rows');
  if (!o) return;
  const { n } = rank(performance.now(), o, true),
    h = $('rc-rank');
  if (h && race.res) txt(h, n === 1 ? S.raWon : S.say('raCame', { n }));
}

function end() {
  panel((p) => {
    const h = el('h2', '', S.raFin),
      o = el('div');
    h.id = 'rc-rank';
    o.id = 'rc-rows';
    const row = el('div', 'row');
    row.append(
      btn(S.raAgain, () => again(), 'big hot'),
      btn(
        S.raOther,
        () => {
          land();
          app.worlds(S.raBtn);
        },
        'big',
      ),
      btn(
        S.share,
        () => {
          const best = Math.min(...race.times.filter(Boolean));
          SHARE.lap('race=' + pl.base.id, pl.name || S.raList, best < Infinity ? time(best) : '');
        },
        'big',
      ),
      btn(S.raLeave, () => land(), 'big'),
    );
    p.append(h);
    if (pl.base !== crater) p.append(el('p', 'fact', pl.name));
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
    p.append(o, row, other(), el('p', 'cup', cup()));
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
      other(),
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

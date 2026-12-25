// The board of the race of this page: who is where, how far behind the first one, and the last lap of everybody. What the judge has said at the end is final.
import { Board } from './board.js';
import { clock } from './race-net.js';
import { cars, nameOf } from './race-others.js';
import { K, L, pl } from './race-places.js';
import { race, time, touchy } from './race-state.js';
import { driver } from './robots.js';
import { gap, order, Trail } from './standing.js';
import { WORDS as S } from './words.js';

let heat = 0, // of which start the trails are
  trails = new Map(),
  seen = new Map(), // the people of this start, as they were heard of last
  last = [],
  board = null,
  kind = '',
  at = 0,
  mine = { n: 1, all: 1 };

// what counts here: laps, the way to the finish, the way up within a time, or coins
const kindOf = () => (pl.win === 'coins' ? 'coins' : pl.limit ? 'far' : K.line ? 'line' : 'laps');
// the columns behind the name. The first one is the one that a phone shows too
const cols = (k) =>
  ({
    laps: [S.bdGap, S.bdLap, S.bdLast],
    line: [S.bdGap, S.bdToGo],
    far: [S.bdGap, S.bdFar],
    coins: [S.bdCoins, K.line ? S.bdToGo : S.bdLap],
  })[k];

// a new start: nobody has driven anywhere yet
function anew() {
  if (heat === (race.heat && race.heat.id)) return;
  heat = race.heat && race.heat.id;
  trails = new Map();
  seen = new Map();
  last = [];
}
const trail = (key) => trails.get(key) || trails.set(key, new Trail()).get(key);

// everybody who takes part in this start
function rows(T) {
  const l = [],
    whole = L * race.laps,
    bot = (D, key, name, no) => {
      const ms = Math.round((D.whole ??= D.arrives(whole)) * 1000),
        over = !pl.limit && T * 1000 >= ms,
        s = Math.min(T, pl.limit ? pl.limit / 1000 : ms / 1000),
        far = Math.min(whole, D.at(s, {}).s),
        lap = Math.max(0, Math.floor(far / L));
      l.push({
        key,
        name,
        bot: no + 1,
        far,
        fin: over ? ms : pl.limit && T * 1000 >= pl.limit ? pl.limit : 0,
        coins: pl.win === 'coins' ? D.coins(s) : 0,
        lap,
        lastLap: K.line || !lap ? 0 : (D.arrives(lap * L) - (lap > 1 ? D.arrives((lap - 1) * L) : 0)) * 1000,
        when: (m) => D.arrives(m),
      });
    };
  const me = trail('me');
  if (race.st === 'race') me.put(race.g.top, T);
  l.push({
    key: 'me',
    name: S.raYou,
    me: true,
    far: race.st === 'grid' ? race.g.far : race.g.top,
    fin: race.st === 'end' ? pl.limit || race.times.reduce((a, b) => a + b, 0) : 0,
    coins: race.grabbed,
    lap: race.lapNo,
    lastLap: race.times[race.times.length - 1] || 0,
    when: (m) => me.when(m),
  });
  // robots come out of the numbers of the start, not out of the picture: whoever has finished drives away there and stays on the board
  for (const no of race.heat.robots) bot(driver(K, race.heat, no), `r${heat}:${no}`, S.say('raBot', { n: no + 1 }), no);
  for (const e of cars.values()) {
    if (!e.mate || e.far === null || e.robot) continue;
    const t = trail(e.id),
      [top, laps, ms, fin, coins] = e.score || [0, 0, 0, 0, 0],
      far = Math.max(top, e.far);
    if (race.st !== 'grid') t.put(far, T);
    seen.set(e.id, { key: e.id, name: e.who, far, fin, coins, lap: laps, lastLap: ms, when: (m) => t.when(m) });
  }
  // whoever has finished and gone, or has given up on the way, keeps the row; who goes away before the start has not taken part
  for (const [id, r] of seen) {
    const e = cars.get(id),
      here = e && e.mate;
    r.off = !here && !r.fin;
    if (!here && race.st === 'grid') seen.delete(id);
    else l.push(r);
  }
  return judged(l, T);
}

// the times of the judge count, also of those who have finished and gone away
function judged(l, T) {
  if (!race.res || race.st !== 'end') return l;
  for (const [ms, id, name, no, , coins, far] of race.res) {
    const key = id < 0 ? `r${heat}:${-1 - id}` : race.me && id === race.me.id ? 'me' : 'p' + id;
    let r = l.find((e) => e.key === key);
    if (!r) {
      if (id < 0) continue;
      r = { key, name: nameOf(name, no), off: true, far: L * race.laps, lap: race.laps, lastLap: 0, when: () => null };
      l.push(r);
    }
    if (ms > T * 1000) continue;
    r.fin = ms;
    if (coins !== undefined) r.coins = coins;
    if (far !== undefined && pl.limit) r.far = far;
  }
  return l;
}

const secs = (s) => (s === null ? '' : '+' + (s < 60 ? s.toFixed(1) : time(s * 1000).slice(0, -1)));

function cells(r, first, T, k) {
  const behind =
      race.st === 'grid' ? '' : r.fin && !pl.limit ? time(r.fin) : r === first ? S.bdFirst : secs(gap(r, first, T)),
    m = (v) => S.say('flM', { n: Math.max(0, Math.round(v)) }),
    lap = pl.limit ? String(r.lap + 1) : Math.min(race.laps, r.lap + 1) + '/' + race.laps;
  if (k === 'coins') return [String(r.coins || 0), K.line ? m(L - r.far) : lap];
  if (k === 'line') return [behind, r.fin ? '' : m(L - r.far)];
  if (k === 'far') return [behind, m(r.far)];
  return [behind, lap, r.lastLap ? time(r.lastLap) : ''];
}

// ten times a second: who has passed whom. big: into the window at the end, with room for more
function rank(now, box, big) {
  const how = kindOf() + (big ? '+' : small() ? '-' : ''),
    fresh = !board || kind !== how || !box.contains(board.el);
  if ((now - at < 100 && !fresh) || !race.heat || !K) return mine;
  at = now;
  anew();
  const T = Math.max(0, (clock() - race.heat.start) / 1000),
    k = kindOf(),
    l = order(rows(T), { by: k === 'coins' ? 'coins' : 'way', limit: pl.limit }, last);
  last = l.map((r) => r.key);
  mine = { n: last.indexOf('me') + 1, all: l.length };
  if (fresh) {
    if (board) board.el.remove();
    kind = how;
    board = new Board(box, { rows: big ? (small() ? 6 : 10) : small() ? 5 : 8, cols: cols(k), cls: big ? 'big' : '' });
  }
  board.title(mine.n + '/' + mine.all);
  board.show(
    l.map((r) => ({
      key: r.key,
      name: r.name,
      me: r.me,
      bot: r.bot,
      off: r.off,
      cells: cells(r, l[0], T, k),
    })),
  );
  return mine;
}
// a phone has room for fewer rows
const small = () => touchy || innerWidth <= 640 || innerHeight <= 460;

export { rank };

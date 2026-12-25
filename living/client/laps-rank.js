// The board for laps with a drone: whoever flies this track now, and the best times that wait to be beaten. The best lap decides the place; the lap that is being
// flown runs in the last column.
import { Board } from './board.js';
import { nameOf, seat, time } from './seat.js';
import { $ } from './state.js';
import { WORDS as S } from './words.js';

let board = null,
  told = null, // the last answer of the server: [move, those who fly, the table]
  toldAt = 0,
  drawn = 0;

function hear(l) {
  told = l;
  toldAt = performance.now();
}

// rows in their order: a best lap first, then who has none yet, by the gates of the lap that is being flown
const order = (l) => l.sort((a, b) => !a.best - !b.best || a.best - b.best || b.gates - a.gates);

// small: a phone shows one column only, there the first one has his time in it
function rows(now, small) {
  const [, here, table] = told,
    me = seat.me && seat.me.id,
    l = here.map(([id, name, no, best, last, laps, run, gates]) => ({
      key: 'p' + id,
      me: id === me,
      name: id === me ? S.raYou : nameOf(name, no),
      best,
      last,
      laps,
      gates,
      run: run < 0 ? 0 : id === me && seat.lap ? now - seat.lap.t0 : run + now - toldAt,
    }));
  table.forEach(([name, best], i) => l.push({ key: 't' + i + name, name, best, off: true, gates: 0 }));
  order(l);
  const top = l[0] && l[0].best;
  return l.map((r, i) => ({
    ...r,
    cells: [
      r.best && i ? '+' + ((r.best - top) / 1000).toFixed(2) : r.best && small ? time(r.best) : '',
      r.best ? time(r.best) : '',
      r.run ? time(r.run).slice(0, -1) : '',
    ],
  }));
}

// ten times a second
function paint(now) {
  const ok = told && now - toldAt < 4000;
  if (board) board.el.hidden = !ok;
  if (!ok || now - drawn < 100) return;
  drawn = now;
  const small = innerWidth <= 640 || innerHeight <= 460;
  if (!board || board.small !== small) {
    if (board) board.el.remove();
    board = new Board($('fly-ui'), { rows: small ? 5 : 8, cols: [S.bdGap, S.bdBest, S.bdNow], cls: 'laps' });
    board.small = small;
  }
  const l = rows(now, small),
    n = l.findIndex((r) => r.me) + 1;
  board.title(n + '/' + l.length);
  board.show(l);
}

export { hear, paint, order };

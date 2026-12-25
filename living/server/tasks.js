// Real problems that nobody on Earth has solved yet, and claims of AI that somebody has to check. They live in the worlds of the game as
// characters with a trouble; the characters are invented, the problems, their sources and their checks are real. An answer is numbers,
// never code: the judge is our own arithmetic in checks.js. A task judged outside the game is a door: the game shows the official place
// and sends nothing there itself. A new task is a new entry in TASKS with its source.
'use strict';
const { TASKS, has, proven, cellar } = require('./tasks/list.js'),
  { paid, Solve } = require('./tasks/solve.js'),
  { KIND, Page } = require('./tasks/page.js');

class Tasks {
  // lost: whose first place somebody took, got: the coins of each task, open: candidates that a person still reads,
  // sent: the marks of the last answers to each size and who sent them; led: what a first place has paid already (1 the coins for passing somebody, 2 those for a record);
  // over: for each size the answers above the table, { player: { s: the score that waits or was paid, no: the best one that a keeper has refused } }; home(a, b), given by the server: do two players live in one house
  constructor(saved) {
    for (const k of ['best', 'mine', 'tried', 'lost', 'got', 'open', 'sent', 'led', 'over'])
      this[k] = (saved && saved[k]) || {};
  }
  data() {
    const o = {};
    for (const k of ['best', 'mine', 'tried', 'lost', 'got', 'open', 'sent', 'led', 'over']) o[k] = this[k];
    return o;
  }
  // what this player has answered so far, for each task: the best share of all its sizes, a later and worse answer changes nothing.
  // lost: their answer was the best here, and somebody has a better one now
  answered(p) {
    const my = this.mine[p.id] || {},
      got = this.got[p.id] || {},
      lost = this.lost[p.id] || {},
      out = {};
    for (const [id, T] of Object.entries(TASKS)) {
      if (T.judge === 'door') {
        if (has(p.reported || {}, id)) out[id] = { door: 1 };
        continue;
      }
      let size = '',
        share = 0,
        sum = 0;
      for (const n of Object.keys(T.sizes)) {
        const s = my[id + n] || 0;
        sum += paid(s);
        if (s > share) {
          share = s;
          size = n;
        }
      }
      if (share > 0) {
        const b = this.best[id + size];
        out[id] = {
          share: +share.toFixed(6),
          size,
          proven: proven(T, size) ? 1 : undefined,
          more: Object.keys(T.sizes).some((n) => !((my[id + n] || 0) >= 0.9999)) ? 1 : undefined,
          top: b && b.p === p.id ? 1 : undefined,
          coins: has(got, id) ? got[id] : sum,
          lost: lost[id + size] && b && b.p !== p.id ? { by: b.by, share: +b.share.toFixed(6) } : undefined,
        };
      } else if ((this.open[p.id] || {})[id]) out[id] = { open: 1 };
    }
    return out;
  }
  // how good the best answer of a player is; the rows that a problem shows by itself are not theirs
  plain(id, size) {
    const T = TASKS[id],
      k = id + size;
    this.rows = this.rows || {};
    if (!T.start) return 0;
    if (this.rows[k] === undefined) {
      const r = T.check({ n: size, points: T.start(Number(size)) });
      this.rows[k] = r.error ? 0 : r.score / T.sizes[size];
    }
    return this.rows[k];
  }
  best1(pid) {
    const my = this.mine[pid] || {};
    let b = 0;
    for (const [id, T] of Object.entries(TASKS))
      for (const n of Object.keys(T.sizes || {})) {
        const s = my[id + n] || 0;
        if (s > b && s > this.plain(id, n) + 1e-9) b = s;
      }
    return b;
  }
  // put aside: not offered again by itself
  aside(pid, id) {
    const t = (this.tried[pid] = this.tried[pid] || []);
    if (!t.includes(id)) t.push(id);
  }
  idOf(k) {
    return Object.keys(TASKS).find((id) => k.startsWith(id) && has(TASKS[id].sizes || {}, k.slice(id.length))) || '';
  }
}
for (const o of [Solve, Page]) for (const k of Object.getOwnPropertyNames(o)) Tasks.prototype[k] = o[k];

module.exports = { Tasks, TASKS, cellar, KIND };

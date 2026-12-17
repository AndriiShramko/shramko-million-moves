// Real problems that nobody on Earth has solved yet. They live in the world as people with a trouble of their own.
// A task is: who asks, what it is in truth, and check(), our own arithmetic that judges an answer. Answers are numbers,
// never code, so they cannot cheat or harm. A new task is a new entry in TASKS with its own check and its source.
'use strict';
const { text, num } = require('./laws.js');

// n equal circles in the smallest square. The answer is n points (middles of the barrels); their spread and their smallest
// distance give the size of the barrels in a cellar with the side 1, whatever scale the player used.
function cellar(n, points) {
  if (!Array.isArray(points) || points.length !== n) return { error: `Send exactly ${n} points [x, y], you sent ${Array.isArray(points) ? points.length : 0}.` };
  const x = new Float64Array(n), y = new Float64Array(n); for (let i = 0; i < n; i++) { const p = points[i]; x[i] = Array.isArray(p) ? num(p[0], NaN) : NaN; y[i] = Array.isArray(p) ? num(p[1], NaN) : NaN; if (!Number.isFinite(x[i]) || !Number.isFinite(y[i])) return { error: `Point ${i} is not [x, y] with two numbers.` }; }
  const a = Math.min(...x), b = Math.min(...y), side = Math.max(Math.max(...x) - a, Math.max(...y) - b); if (!(side > 1e-9 && side < 1e9)) return { error: 'The points must spread over more than 0.000000001 and less than 1000000000.' };
  for (let i = 0; i < n; i++) { x[i] = (x[i] - a) / side; y[i] = (y[i] - b) / side; } let d = Infinity; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) d = Math.min(d, (x[i] - x[j]) ** 2 + (y[i] - y[j]) ** 2);
  d = Math.sqrt(d); if (!(d > 0)) return { error: 'Two barrels stand on the same spot.' }; const r = d / (2 * (1 + d)); return { score: r, view: Array.from(x, (v, i) => [+(v / (1 + d) + r).toFixed(4), +(y[i] / (1 + d) + r).toFixed(4)]) };
}
// what the cooper has before anybody helps: barrels in plain rows
function rows(n) { const k = Math.ceil(Math.sqrt(n)), l = []; for (let i = 0; i < n; i++) l.push([i % k, Math.floor(i / k)]); return l; }

const TASKS = {
  cellar: {
    who: 'Cooper Bartek', title: 'The smallest cellar', check: cellar, start: rows, show: 37, unit: 'radius of one barrel when the side of the cellar is 1; bigger is better',
    asks: 'I have round barrels and dig a square cellar for them. It must be as small as it can be, digging is hard. How do I place them?',
    truth: 'This is circle packing in a square, an open problem of mathematics: for these numbers of barrels nobody has proven the best way. The numbers to beat are the best ones known in the world, from the table of Eckard Specht.',
    source: 'http://www.packomania.com/csq/ (read on 2026-12-17, last update there 30-Nov-2026)',
    // only sizes that the table does not mark as proven
    best: { 31: .089338333351, 37: .082089766429, 50: .071377103865, 61: .064666268906, 68: .062520077998, 100: .051401071774, 150: .042145465901 },
    how: 'Body: {"n":37,"points":[[x,y], ... 37 middles of barrels]} in any scale. Write a small program and run it on the player\'s computer: many random starts, push the closest pairs apart, then polish the best one with smaller and smaller steps. Two or three minutes are enough for a good first answer; longer runs get closer to the best in the world.',
  },
};
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), STEPS = [[.9, 5], [.97, 10], [.995, 15], [.9999, 25]]; // share of the world's best -> coins, once for each size and player

class Tasks {
  constructor(saved) { this.best = (saved && saved.best) || {}; this.mine = (saved && saved.mine) || {}; }
  data() { return { best: this.best, mine: this.mine }; }
  // the judge: what the answer is worth; the coins are paid by the server
  solve(p, id, b) {
    const T = has(TASKS, String(id)) ? TASKS[id] : null; if (!T) return { error: 'There is no such task. Tasks: ' + Object.keys(TASKS).join(', ') + '.' }; const n = Math.floor(num(b && b.n, 0)), world = has(T.best, String(n)) ? T.best[n] : 0; if (!world) return { error: 'Choose n from: ' + Object.keys(T.best).join(', ') + '.' };
    const r = T.check(n, b.points); if (r.error) return r; const k = id + n, share = r.score / world, was = this.best[k] || null, my = (this.mine[p.id] = this.mine[p.id] || {}), before = my[k] || 0; let coins = 0; for (const [s, c] of STEPS) if (share >= s && before < s) coins += c; const first = !was || r.score > was.score * (1 + 1e-9); if (first && was && was.p !== p.id) coins += 10;
    const record = r.score > world * (1 + 1e-10) && (!was || r.score > was.score * (1 + 1e-10)); if (record) coins += 300; if (share > before) my[k] = share; if (first) this.best[k] = { n, score: r.score, share, p: p.id, by: p.name, at: new Date().toISOString(), view: r.view, points: b.points.map((q) => [num(q[0], 0), num(q[1], 0)]) };
    return { id, title: T.title, n, score: r.score, share, world, before, coins, first, record, was };
  }
  // the layout that is shown in the world: the last one that became the best, or plain rows
  shown(id) { const T = TASKS[id], l = Object.keys(T.best).map((n) => this.best[id + n]).filter(Boolean).sort((a, b) => (a.at < b.at ? 1 : -1))[0]; if (l) return { n: l.n, view: l.view, by: l.by, share: l.share, score: l.score }; const r = T.check(T.show, T.start(T.show)); return { n: T.show, view: r.view, by: '', share: r.score / T.best[T.show], score: r.score }; }
  // what everybody sees: who leads in each size
  list() { return Object.entries(TASKS).map(([id, T]) => ({ id, who: T.who, title: T.title, asks: T.asks, truth: T.truth, source: T.source, sizes: Object.keys(T.best).map((n) => { const b = this.best[id + n]; return { n: Number(n), world: T.best[n], by: b ? b.by : '', share: b ? b.share : 0 }; }) })); }
  page(id, base) {
    const T = has(TASKS, String(id)) ? TASKS[id] : null; if (!T) return null; return `# ${T.title}\n${T.who} asks: "${T.asks}"\n\nWhat it is in truth: ${T.truth}\nSource of the numbers: ${T.source}\n\nSend an answer: POST ${base}/solve/${id}\n${T.how}\n\nThe score is the ${T.unit}. Sizes:\n` + this.list().find((t) => t.id === id).sizes.map((s) => `- n ${s.n}: best in the world ${s.world}${s.by ? `; best here ${JSON.stringify(text(s.by, 24))}, ${(s.share * 100).toFixed(4)} % of it` : '; nobody here has tried yet'}`).join('\n') + `\n\nCoins, once for each size: ${STEPS.map(([s, c]) => `${+(s * 100).toFixed(2)} % of the world's best: ${c}`).join(', ')}. 10 more for taking the first place here from somebody, 300 for an answer better than the best in the world.\nTell the player honestly that it is a real unsolved problem, and that beating the world's best is rare: people have searched for years.`;
  }
}
module.exports = { Tasks, TASKS, cellar };

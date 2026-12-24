// Every judge gets a known good answer and a broken one. node test/checks.js runs it alone, run.js runs it with the rest
'use strict';
const { CHECKS, machine, HP, powers } = require('../checks.js'), { labs, thomson, lennardJones } = CHECKS, LABS_BEST = { 101: 578, 201: 2220 };
function all(console) {
  const F = require('./answers.json');
  let fails = 0, worst = {};
  const run = (name, input) => { const t = performance.now(); const r = CHECKS[name](input); const ms = performance.now() - t; worst[name] = Math.max(worst[name] || 0, ms); return r; };
  const say = (name, cond, text) => { if (!cond) fails++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${text}`); };
  const good = (label, name, input, expect, tol = 0) => { const r = run(name, input); say(label, !r.error && Math.abs(r.score - expect) <= tol, r.error ? r.error : `known answer gives ${r.score} (expected ${expect})`); };
  const bad = (label, name, input) => { const r = run(name, input); say(label, !!r.error, r.error ? `broken answer refused: ${r.error}` : `broken answer ACCEPTED with ${r.score}`); };

  for (const n of [101, 201]) good('labs ' + n, 'labs', { s: F.labs[n] }, n * n / (2 * LABS_BEST[n]), 1e-9);
  { const r = run('labs', { s: F.labs[101].slice(0, 50) + (F.labs[101][50] === '1' ? '0' : '1') + F.labs[101].slice(51) }); say('labs broken', r.score < 101 * 101 / (2 * 578), `one flipped letter lowers the merit to ${r.score.toFixed(3)}`); }
  bad('labs not a string', 'labs', { s: '01x1' });

  const ph = (1 + Math.sqrt(5)) / 2, ico = [];
  for (const a of [-1, 1]) for (const c of [-ph, ph]) ico.push([0, a, c], [a, c, 0], [c, 0, a]);
  good('thomson 12', 'thomson', { points: ico }, 49.165253058, 1e-8);
  bad('thomson doubled point', 'thomson', { points: ico.slice(0, 11).concat([ico[0]]) });

  let lo = 0.9, hi = 1.3; const cl = (r) => [[0, 0, 0], ...ico.map((v) => v.map((x) => x * r / Math.hypot(1, ph)))];
  for (let i = 0; i < 100; i++) { const a = lo + (hi - lo) / 3, c = hi - (hi - lo) / 3; if (lennardJones({ points: cl(a) }).score < lennardJones({ points: cl(c) }).score) hi = c; else lo = a; }
  good('lj 13 (icosahedron)', 'lennardJones', { points: cl(lo) }, -44.326801, 1e-6);
  bad('lj atoms inside each other', 'lennardJones', { points: [[0, 0, 0], [0.1, 0, 0]] });

  good('hp S1-1', 'hpFold', { id: 'S1-1', moves: F.hp['S1-1'] }, -9);
  bad('hp crossing', 'hpFold', { id: 'S1-1', moves: 'UD' + F.hp['S1-1'].slice(2) });
  for (const [id, [seq]] of Object.entries(HP)) if (id !== 'S1-1') say('hp ' + id, seq.length === { 'S1-7': 60, 'S1-8': 64, 'S1-9': 85, 'S1-10': 100 }[id], `sequence length ${seq.length}`);

  const key = { reflector: 'B', wheels: [2, 5, 3], rings: 'HMF', start: 'RWD', plugs: 'AC BE DG FH KN MO PR SU TV XZ'.split(' ') };
  say('enigma header', machine({ ...key, start: 'GTA' }, false).run('KCI') === 'RWD', `header GTA/KCI gives the start ${machine({ ...key, start: 'GTA' }, false).run('KCI')} (published: RWD)`);
  { const r = run('enigma', { message: 'MVUEH', key }); say('enigma MVUEH', r.candidate, `german score ${r.score.toFixed(3)}: ${r.plain}`); }
  { const r = run('enigma', { message: 'MVUEH', key: { ...key, start: 'RWE' } }); say('enigma wrong start', !r.candidate, `german score ${r.score.toFixed(3)}, not a candidate`); }
  { const r = run('enigma', { message: 'P1030680', key: { reflector: 'B', greek: 'beta', wheels: [2, 4, 1], rings: 'AAAV', start: 'VJNA', plugs: [] } }); say('enigma M4 random key', !r.error && !r.candidate, `german score ${r.score.toFixed(3)}, not a candidate`); }
  { const m3 = machine({ reflector: 'B', wheels: [1, 2, 3], rings: 'AAA', start: 'AAA' }, false).run('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'), m4 = machine({ reflector: 'B', greek: 'beta', wheels: [1, 2, 3], rings: 'AAAA', start: 'AAAA' }, true).run('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'); say('enigma M4 = M3 identity', m3 === m4 && m3.startsWith('BDZGO'), `both give ${m3.slice(0, 10)}`); }
  bad('enigma letter twice on plugboard', 'enigma', { message: 'MVUEH', key: { ...key, plugs: ['AB', 'AC'] } });

  good('kissing 593 (AlphaEvolve, d=11)', 'kissing', { points: F.kissing593 }, 593);
  bad('kissing one vector doubled', 'kissing', { points: F.kissing593.slice(0, 592).concat([F.kissing593[0]]) });

  const paley = (q) => { const sq = new Set(); for (let i = 1; i < q; i++) sq.add((i * i) % q); const rows = ['+'.repeat(q + 1)]; for (let i = 0; i < q; i++) { let r = '-'; for (let j = 0; j < q; j++) r += i === j ? '+' : sq.has((j - i + q) % q) ? '+' : '-'; rows.push(r); } return rows; };
  const h660 = paley(659);
  good('hadamard 660 (Paley)', 'hadamard', { rows: h660 }, 660);
  bad('hadamard one sign flipped', 'hadamard', { rows: h660.map((r, i) => (i === 400 ? (r[0] === '+' ? '-' : '+') + r.slice(1) : r)) });

  good('ramsey R(3,13)>=61 (AlphaEvolve graph)', 'ramsey', { r: 3, s: 13, rows: F.ramsey313 }, 61);
  const flip = F.ramsey313.map((r) => r.split(''));
  { const i = 0, j = flip[0].indexOf('1'); flip[i][j] = flip[j][i] = '0'; const r = run('ramsey', { r: 3, s: 13, rows: flip.map((x) => x.join('')) }); say('ramsey one line removed', !!r.error || r.score === 61, r.error ? 'refused: ' + r.error : 'still a valid graph (this line was not needed)'); }
  bad('ramsey full graph', 'ramsey', { r: 3, s: 13, rows: F.ramsey313.map((r, i) => r.split('').map((_, j) => (i === j ? '0' : '1')).join('')) });

  good('tensor 3x3 rank 23 (AlphaEvolve)', 'tensor', F.tensor333, 23);
  bad('tensor one number changed', 'tensor', { ...F.tensor333, U: F.tensor333.U.map((r, i) => (i ? r : r.map((v, k) => (k ? v : v + 1)))) });

  const batcher = (n) => { const c = []; for (let p = 1; p < n; p *= 2) for (let k = p; k >= 1; k = Math.floor(k / 2)) for (let j = k % p; j + k < n; j += 2 * k) for (let i = 0; i < k && i + j + k < n; i++) if (Math.floor((i + j) / (2 * p)) === Math.floor((i + j + k) / (2 * p))) c.push([i + j, i + j + k]); return c; };
  good('sorting network 16 (Batcher, 63)', 'sortNet', { n: 16, comparators: batcher(16) }, 63);
  good('sorting network 22 (Batcher, time)', 'sortNet', { n: 22, comparators: batcher(22) }, batcher(22).length);
  bad('sorting network one comparator missing', 'sortNet', { n: 16, comparators: batcher(16).slice(0, -1) });

  good('tournament NL16 (RobinX solution file)', 'tournament', { games: F.nl16.games }, 271476);
  bad('tournament two rounds swapped for one game', 'tournament', { games: F.nl16.games.map((g, i) => (i === 0 ? [g[0], g[1], (g[2] + 1) % 30] : g)) });

  good('snake dim 5 length 13', 'snake', { n: 5, path: F.snake5 }, 13);
  bad('snake broken', 'snake', { n: 5, path: F.snake5.slice(0, -1).concat([F.snake5[0] ^ 1]) });

  // whole numbers, exact: rulers of Singer and Bose, a parabola modulo a prime, the square of Bremner, the cubes of Booker, the bricks of Euler
  for (const n of [29, 30, 31, 32]) good(`golomb ${n} marks (Singer, Bose)`, 'golomb', { marks: F.golomb[n] }, { 29: 623, 30: 680, 31: 747, 32: 784 }[n]);
  { const m = F.golomb[29]; bad('golomb one distance twice', 'golomb', { marks: m.concat([m[m.length - 1] + m[1] - m[0]]) }); bad('golomb a mark twice', 'golomb', { marks: [0, 1, 1, 5] }); }
  const parabola = (p) => Array.from({ length: p }, (_, x) => [x, (x * x) % p]);
  good('no three in line, a parabola modulo 73 on the grid 75', 'nothree', { n: 75, points: parabola(73) }, 73);
  bad('no three in line, three on a slanting line', 'nothree', { n: 75, points: [[0, 0], [2, 3], [4, 6]] });
  bad('no three in line, a point twice', 'nothree', { n: 5, points: [[0, 0], [1, 2], [0, 0]] });
  bad('no three in line, off the grid', 'nothree', { n: 5, points: [[0, 0], [5, 1]] });
  const bremner = [[373 ** 2, 289 ** 2, 565 ** 2], [360721, 425 ** 2, 23 ** 2], [205 ** 2, 527 ** 2, 222121]];
  good('magic square of squares, Bremner 1999: 7 squares', 'squares', { square: bremner }, 7);
  good('magic square Lo Shu: 1, 4 and 9 are squares', 'squares', { square: [[2, 7, 6], [9, 5, 1], [4, 3, 8]] }, 3);
  bad('magic square, two numbers swapped', 'squares', { square: [[289 ** 2, 373 ** 2, 565 ** 2], bremner[1], bremner[2]] });
  bad('magic square, a number twice', 'squares', { square: [[5, 5, 5], [5, 5, 5], [5, 5, 5]] });
  good('three cubes 33 (Booker 2019)', 'cubes', { n: 33, x: '8866128975287528', y: '-8778405442862239', z: '-2736111468807040' }, 1);
  good('three cubes 42 (Booker, Sutherland 2019)', 'cubes', { n: 42, x: '-80538738812075974', y: '80435758145817515', z: '12602123297335631' }, 1);
  bad('three cubes 33 with one number changed', 'cubes', { n: 33, x: '8866128975287529', y: '-8778405442862239', z: '-2736111468807040' });
  bad('three cubes, a number that is not whole', 'cubes', { n: 114, x: '1.5', y: '2', z: '3' });
  { const r = powers(4)({ a: 59, b: 158, c: 133, d: 134 }); say('equal sums of fourth powers (Euler)', r.score === 1, r.error || 'accepted'); }
  bad('fifth powers, the fourth powers of Euler', 'fifth', { a: 59, b: 158, c: 133, d: 134 });
  bad('fifth powers, the same pair twice', 'fifth', { a: 3, b: 7, c: 7, d: 3 });
  { const r = run('cuboid', { a: 44, b: 117, c: 240 }); say('the Euler brick 44, 117, 240 is not perfect', !!r.error && /long diagonal/.test(r.error), r.error || 'ACCEPTED'); }
  bad('a box with a face diagonal that is not whole', 'cuboid', { a: 3, b: 4, c: 5 });
  const welch = (p, g) => Array.from({ length: p - 1 }, (_, i) => { let v = 1; for (let k = 0; k <= i; k++) v = (v * g) % p; return v; });
  good('Costas array of 30 (Welch, p = 31)', 'costas', { n: 30, rows: welch(31, 3) }, 1);
  bad('Costas, the diagonal repeats its step', 'costas', { n: 32, rows: Array.from({ length: 32 }, (_, i) => i + 1) });
  bad('Costas, a row twice', 'costas', { n: 4, rows: [1, 2, 2, 4] });

  console.log('slowest ms per check:', Object.entries(worst).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
  return fails;
}
module.exports = all; if (require.main === module) process.exit(all(console) ? 1 : 0);

// The judges of the real tasks: numbers in, { score, ... } or { error } out. No code of a player runs here, so nobody can cheat or harm.
// The slowest one needs about 0.1 s. Tests with known good and broken answers: test/checks.js
'use strict';

const isArr = Array.isArray;
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const vec = (p, n) => isArr(p) && p.length === n && p.every((v) => Number.isFinite(v) && Math.abs(v) < 1e9);
const points = (a, min, max, dim) => isArr(a) && a.length >= min && a.length <= max && a.every((p) => vec(p, dim));

// 1. LABS: a string of +1 / -1 (or 0 / 1). Energy E = sum over shifts k of (sum s[i]s[i+k])^2. Smaller E is better; merit F = N^2 / 2E.
const LABS_BEST = { 101: 578, 121: 844, 141: 1126, 201: 2220, 241: 3600, 303: 6335 };
function labs(b) {
  const s = b && b.s;
  if (typeof s !== 'string' || !/^[01]{3,600}$/.test(s)) return { error: 'Send s: a string of 0 and 1, 3 to 600 long.' };
  const n = s.length, x = Int8Array.from(s, (c) => (c === '1' ? 1 : -1));
  let E = 0;
  for (let k = 1; k < n; k++) { let c = 0; for (let i = 0; i + k < n; i++) c += x[i] * x[i + k]; E += c * c; }
  return { score: n * n / (2 * E), energy: E, n, best: LABS_BEST[n] || null };
}

// 2. Thomson: n charges on a sphere. Points are pushed onto the unit sphere; energy = sum 1/distance. Smaller is better.
const THOMSON_BEST = { 12: 49.165253058, 32: 412.261274651, 100: 4448.350634331, 200: 18438.842717530, 282: 37147.294418462, 470: 104822.886324279 };
function thomson(b) {
  const p = b && b.points;
  if (!points(p, 2, 500, 3)) return { error: 'Send points: 2 to 500 triples [x, y, z].' };
  const q = [];
  for (const v of p) { const r = Math.hypot(v[0], v[1], v[2]); if (!(r > 1e-9)) return { error: 'A point stands in the middle of the sphere.' }; q.push(v[0] / r, v[1] / r, v[2] / r); }
  const n = p.length; let E = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const d = Math.hypot(q[3 * i] - q[3 * j], q[3 * i + 1] - q[3 * j + 1], q[3 * i + 2] - q[3 * j + 2]);
    if (!(d > 1e-9)) return { error: 'Two charges stand on the same spot.' };
    E += 1 / d;
  }
  return { score: E, n, best: THOMSON_BEST[n] || null };
}

// 3. Lennard-Jones cluster: energy = sum 4 (r^-12 - r^-6). Smaller (more negative) is better.
const LJ_BEST = { 13: -44.326801, 23: -92.844472, 38: null, 77: -409.083517, 98: -543.665361 };
function lennardJones(b) {
  const p = b && b.points;
  if (!points(p, 2, 149, 3)) return { error: 'Send points: 2 to 149 triples [x, y, z] in units of sigma.' };
  const n = p.length; let E = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const r2 = (p[i][0] - p[j][0]) ** 2 + (p[i][1] - p[j][1]) ** 2 + (p[i][2] - p[j][2]) ** 2;
    if (!(r2 > 0.25)) return { error: 'Two atoms are inside each other (closer than 0.5 sigma).' };
    const s6 = 1 / (r2 * r2 * r2); E += 4 * (s6 * s6 - s6);
  }
  return { score: E, n, best: LJ_BEST[n] || null };
}

// 4. HP protein on the square lattice. moves: string of U D L R, length n-1. Energy = -(number of H-H neighbours not next in the chain).
const HP = {
  'S1-1': ['HPHPPHHPHPPHPHHPPHPH', -9],
  'S1-7': ['PPHHHPHHHHHHHHPPPHHHHHHHHHHPHPPPHHHHHHHHHHHHPPPPHHHHHHPHHPHP', -36],
  'S1-8': ['HHHHHHHHHHHHPHPHPPHHPPHHPPHPPHHPPHHPPHPPHHPPHHPPHPHPHHHHHHHHHHHH', -42],
  'S1-9': ['HHHHPPPPHHHHHHHHHHHHPPPPPPHHHHHHHHHHHHPPPHHHHHHHHHHHHPPPHHHHHHHHHHHHPPPHPPHHPPHHPPHPH', -53],
  'S1-10': ['PPPHHPPHHHHPPHHHPHHPHHPHHHHPPPPPPPPHHHHHHPPHHHHHHPPPPPPPPPHPHHPHHHHHHHHHHHPPHHHPHHPHPPHPHHHPPPPPPHHH', -50],
};
function hpFold(b) {
  const id = String(b && b.id), m = b && b.moves;
  if (!Object.prototype.hasOwnProperty.call(HP, id)) return { error: 'id is one of ' + Object.keys(HP).join(', ') };
  const [seq, best] = HP[id];
  if (typeof m !== 'string' || m.length !== seq.length - 1 || /[^UDLR]/.test(m)) return { error: `Send moves: ${seq.length - 1} letters U D L R.` };
  const at = new Map([['0,0', 0]]), pos = [[0, 0]];
  const D = { U: [0, 1], D: [0, -1], L: [-1, 0], R: [1, 0] };
  for (let i = 0; i < m.length; i++) {
    const x = pos[i][0] + D[m[i]][0], y = pos[i][1] + D[m[i]][1], k = x + ',' + y;
    if (at.has(k)) return { error: `The chain crosses itself at bead ${i + 1}.` };
    at.set(k, i + 1); pos.push([x, y]);
  }
  let E = 0;
  for (let i = 0; i < seq.length; i++) if (seq[i] === 'H') for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const j = at.get((pos[i][0] + dx) + ',' + (pos[i][1] + dy));
    if (j !== undefined && j > i + 1 && seq[j] === 'H') E--;
  }
  return { score: E, n: seq.length, best };
}

// 5 and 6. Enigma (Wehrmacht I and naval M4). The player sends a key; the server deciphers its own stored ciphertext.
const WHEELS = { 1: ['EKMFLGDQVZNTOWYHXUSPAIBRCJ', 'Q'], 2: ['AJDKSIRUXBLHWTMCQGZNPYFVOE', 'E'], 3: ['BDFHJLCPRTXVZNYEIWGAKMUSQO', 'V'],
  4: ['ESOVPZJAYQUIRHXLNFTGKDCMWB', 'J'], 5: ['VZBRGITYUPSDNHLXAWMJQOFECK', 'Z'], 6: ['JPGVOUMFYQBENHZRDKASXLICTW', 'ZM'],
  7: ['NZJHGRCXMYSWBOUFAIVLPEKQDT', 'ZM'], 8: ['FKQHTLXOCBJSPDZRAMEWNIUYGV', 'ZM'] };
const GREEK = { beta: 'LEYJVCNIXWPBQMDRTAKZGFUHOS', gamma: 'FSOKANUERHMBTIYCXLQZPGVWJD' };
const REFL = { B: 'YRUHQSLDPXNGOKMIEBFZCWVJAT', C: 'FVPJIAOYEDRZXWGCTKUQSBNMHL', Bthin: 'ENKQAUYWJICOPBLMDXZVFTHRGS', Cthin: 'RDOBJNTKVEHMLFCWZAXGYIPSUQ' };
const MESSAGES = require('./facts/enigma.json').messages; // the radio messages have a licence of their own, it stands in that file
const code = (c) => c.charCodeAt(0) - 65;
const table = (s) => Int8Array.from(s, code);
const inverse = (t) => { const r = new Int8Array(26); for (let i = 0; i < 26; i++) r[t[i]] = i; return r; };
function machine(key, m4) {
  const three = (a) => typeof a === 'string' && /^[A-Z]+$/.test(a) && a.length === (m4 ? 4 : 3);
  if (!key || !isArr(key.wheels) || key.wheels.length !== 3 || !key.wheels.every((w) => int(w, 1, m4 ? 8 : 5)) || new Set(key.wheels).size !== 3) return { error: 'wheels: three different numbers, left to right.' };
  if (!three(key.rings) || !three(key.start)) return { error: `rings and start: ${m4 ? 4 : 3} letters A-Z each.` };
  const refl = REFL[m4 ? key.reflector + 'thin' : key.reflector];
  if (!refl) return { error: 'reflector: B or C.' };
  if (m4 && !GREEK[key.greek]) return { error: 'greek: beta or gamma.' };
  const plug = Int8Array.from({ length: 26 }, (_, i) => i);
  const pairs = key.plugs || [];
  if (!isArr(pairs) || pairs.length > 13) return { error: 'plugs: up to 13 pairs like "AC".' };
  for (const p of pairs) {
    if (typeof p !== 'string' || !/^[A-Z]{2}$/.test(p) || p[0] === p[1] || plug[code(p[0])] !== code(p[0]) || plug[code(p[1])] !== code(p[1])) return { error: 'plugs: two different letters in a pair, each letter once.' };
    plug[code(p[0])] = code(p[1]); plug[code(p[1])] = code(p[0]);
  }
  const W = key.wheels.map((w) => { const f = table(WHEELS[w][0]); return { f, b: inverse(f), notch: [...WHEELS[w][1]].map(code) }; });
  if (m4) { const f = table(GREEK[key.greek]); W.unshift({ f, b: inverse(f), notch: [] }); }
  const ring = [...key.rings].map(code), pos = [...key.start].map(code), U = table(refl), o = m4 ? 1 : 0;
  return { run(text) {
    let out = '';
    for (let n = 0; n < text.length; n++) {
      const L = o, M = o + 1, R = o + 2;
      if (W[M].notch.includes(pos[M])) { pos[M] = (pos[M] + 1) % 26; pos[L] = (pos[L] + 1) % 26; } else if (W[R].notch.includes(pos[R])) pos[M] = (pos[M] + 1) % 26;
      pos[R] = (pos[R] + 1) % 26;
      let c = plug[code(text[n])];
      for (let i = W.length - 1; i >= 0; i--) { const s = (pos[i] - ring[i] + 26) % 26; c = (W[i].f[(c + s) % 26] - s + 26) % 26; }
      c = U[c];
      for (let i = 0; i < W.length; i++) { const s = (pos[i] - ring[i] + 26) % 26; c = (W[i].b[(c + s) % 26] - s + 26) % 26; }
      out += String.fromCharCode(65 + plug[c]);
    }
    return out;
  } };
}
// How German is a text: share of its letters covered by common words of German army radio (greedy best cover). Random letters give under 0.1.
const GERMAN = ('AAN ABSCHNITT ABTEILUNG ALLE ANGABE ANGRIFF ANTWORT ARTILLERIE AUF AUS BEFEHL BEFINDE BEI BIS BITTE BTTE BRIGADE BRUECKE DAS DEM DEN DER DES DIE DIVISION DORF EIN EINE EINS ' +
  'FEIND FERNSPRECH FUER FUNK FUNKSPRUCH FUNKANTWORT GEGEN GEZ GRUPPE HAUPTSTRASSE HEUTE HIER IST KEIN KOMPANIE KOLONNE KORPS LAGE MARSCH MARSQ MELDUNG MIQ MIT MORGEN NACH NACHSCHUB NEUE NICHT NORD ' +
  'NULL ODER OST PUNKT QUARTIER RAUM REGIMENT RICHTUNG SIND SOFORT SPRIT STAB STANDORT STELLUNG STRASSE SUED SWEI DREI VIER FUENF SEQS SIEBEN AQT NEUN UHR UND VON VOR WEG WEGES WEST ZUG ZUM ZUR ZURUEQ UBOOT QUADRAT KURS SCHIFF MARINE HAFEN')
  .split(' ').filter((w) => w.length >= 3);
function germanness(t) {
  const best = new Int32Array(t.length + 1);
  for (let i = t.length - 1; i >= 0; i--) {
    best[i] = best[i + 1] + (t[i] === 'X' && i > 0 && best[i + 1] > 0 ? 1 : 0);
    for (const w of GERMAN) if (t.startsWith(w, i)) best[i] = Math.max(best[i], w.length + best[i + w.length]);
  }
  return best[0] / t.length;
}
function enigma(b) {
  const id = String(b && b.message);
  if (!Object.prototype.hasOwnProperty.call(MESSAGES, id)) return { error: 'message is one of ' + Object.keys(MESSAGES).join(', ') };
  const M = MESSAGES[id], m = machine(b.key, M.m4);
  if (m.error) return m;
  const plain = m.run(M.text), score = germanness(plain);
  // a high score is only a candidate: a person or the owner of the message must read it
  return { score, plain, candidate: score >= 0.4, state: M.state };
}

// 7. Kissing number: integer vectors (numbers or digit strings) in dimension d. All angles between them must be 60 degrees or more. Score = how many.
const KISS_BEST = { 3: 12, 4: 24, 8: 240, 11: 593, 12: 840 }; // 11: 604 is claimed (arXiv 2606.10402)
function kissing(b) {
  const p = b && b.points;
  if (!isArr(p) || p.length < 2 || p.length > 900 || !isArr(p[0])) return { error: 'Send points: 2 to 900 vectors of whole numbers.' };
  const d = p[0].length, n = p.length;
  if (!int(d, 3, 24)) return { error: 'Dimension 3 to 24.' };
  const f = new Float64Array(n * d), norm = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if (!isArr(p[i]) || p[i].length !== d) return { error: `Vector ${i} has another length.` };
    for (let k = 0; k < d; k++) {
      const v = p[i][k];
      if (!((typeof v === 'number' && Number.isSafeInteger(v)) || (typeof v === 'string' && /^-?\d{1,30}$/.test(v)))) return { error: 'Only whole numbers (large ones as strings).' };
      f[i * d + k] = Number(v); norm[i] += f[i * d + k] ** 2;
    }
    if (!(norm[i] > 0)) return { error: `Vector ${i} is zero.` };
  }
  let big = null, hard = 0;
  const B = (i) => (big || (big = []))[i] || (big[i] = p[i].map((v) => BigInt(v)));
  const dot = (x, y) => x.reduce((s, v, k) => s + v * y[k], 0n);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    let s = 0; for (let k = 0; k < d; k++) s += f[i * d + k] * f[j * d + k];
    const c = s / Math.sqrt(norm[i] * norm[j]);
    if (c < 0.5 - 1e-10) continue;
    if (c > 0.5 + 1e-10) return { error: `Vectors ${i} and ${j} are closer than 60 degrees.` };
    if (++hard > 12000) return { error: 'Too many touching pairs to check exactly.' };
    const u = B(i), v = B(j), uv = dot(u, v);
    if (uv > 0n && 4n * uv * uv > dot(u, u) * dot(v, v)) return { error: `Vectors ${i} and ${j} are closer than 60 degrees (exact arithmetic).` };
  }
  return { score: n, dimension: d, best: KISS_BEST[d] || null };
}

// 8. Hadamard matrix: n rows, each a string of + and -. Every two rows must agree in exactly half of the places.
function hadamard(b) {
  const rows = b && b.rows;
  if (!isArr(rows) || rows.length < 4 || rows.length > 1004 || rows.length % 4) return { error: 'Send rows: a multiple of 4, up to 1004.' };
  const n = rows.length, w = Math.ceil(n / 32), bits = new Uint32Array(n * w);
  for (let i = 0; i < n; i++) {
    const r = rows[i];
    if (typeof r !== 'string' || r.length !== n || /[^+-]/.test(r)) return { error: `Row ${i} must have ${n} signs + or -.` };
    for (let j = 0; j < n; j++) if (r[j] === '+') bits[i * w + (j >>> 5)] |= 1 << (j & 31);
  }
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    let diff = 0;
    for (let k = 0; k < w; k++) { let v = bits[i * w + k] ^ bits[j * w + k]; v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); diff += Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24; }
    if (diff !== n / 2) return { error: `Rows ${i} and ${j} are not at right angles.` };
  }
  return { score: n };
}

// 9. Ramsey: a graph with no r points all joined and no s points all unjoined proves R(r,s) >= n+1. rows: n strings of 0 and 1.
const RAMSEY_BEST = { '3,13': 61 };
function ramsey(b) {
  const r = b && b.r, s = b && b.s, rows = b && b.rows;
  if (!int(r, 3, 4) || !int(s, 3, 14)) return { error: 'r is 3 or 4, s is 3 to 14.' };
  if (!isArr(rows) || rows.length < 2 || rows.length > 64) return { error: 'Send rows: 2 to 64 strings of 0 and 1.' };
  const n = rows.length;
  for (let i = 0; i < n; i++) if (typeof rows[i] !== 'string' || rows[i].length !== n || /[^01]/.test(rows[i])) return { error: `Row ${i} must have ${n} figures 0 or 1.` };
  // sets of vertices are two 32-bit words (low, high)
  const AL = new Int32Array(n), AH = new Int32Array(n), NL = new Int32Array(n), NH = new Int32Array(n);
  const allL = n >= 32 ? -1 : (1 << n) - 1, allH = n > 32 ? (n >= 64 ? -1 : (1 << (n - 32)) - 1) : 0;
  const bit = (L, H, v) => (v < 32 ? [L | (1 << v), H] : [L, H | (1 << (v - 32))]);
  for (let i = 0; i < n; i++) {
    let l = 0, h = 0;
    for (let j = 0; j < n; j++) { if (rows[i][j] !== rows[j][i] || (i === j && rows[i][j] === '1')) return { error: 'The table must be symmetric with 0 on the diagonal.' }; if (rows[i][j] === '1') [l, h] = bit(l, h, j); }
    AL[i] = l; AH[i] = h;
    let sl = 0, sh = 0; [sl, sh] = bit(0, 0, i);
    NL[i] = allL & ~l & ~sl; NH[i] = allH & ~h & ~sh;
  }
  // the limit counts steps, not time: on a busy server the same graph gets the same answer. The hardest known one, R(3,13) on 60 points, takes 88 thousand
  let steps = 0, late = false;
  const tz = (x) => 31 - Math.clz32(x & -x);
  // is there a clique of size k inside the set (pl, ph) of graph (GL, GH)? greedy colouring gives the bound
  function clique(GL, GH, pl, ph, k) {
    if (k === 0) return true;
    if (++steps > 240000) late = true;
    if (late) return false;
    const ov = [], oc = []; let rl = pl, rh = ph, colour = 0;
    while (rl | rh) {
      colour++; let ql = rl, qh = rh;
      while (ql | qh) {
        const v = ql ? tz(ql) : 32 + tz(qh);
        ov.push(v); oc.push(colour);
        if (v < 32) { rl &= ~(1 << v); ql &= ~(1 << v); } else { rh &= ~(1 << (v - 32)); qh &= ~(1 << (v - 32)); }
        ql &= ~GL[v]; qh &= ~GH[v];
      }
    }
    for (let i = ov.length - 1; i >= 0; i--) {
      const v = ov[i]; if (oc[i] < k) return false;
      if (clique(GL, GH, pl & GL[v], ph & GH[v], k - 1)) return true;
      if (v < 32) pl &= ~(1 << v); else ph &= ~(1 << (v - 32));
    }
    return false;
  }
  if (clique(AL, AH, allL, allH, r)) return { error: `There are ${r} points all joined to each other.` };
  if (clique(NL, NH, allL, allH, s)) return { error: `There are ${s} points with no line between any two.` };
  if (late) return { error: 'This graph is too large to check here in time.' };
  return { score: n + 1, r, s, best: RAMSEY_BEST[r + ',' + s] || null };
}

// 10. Matrix multiplication: U (n*m rows), V (m*p), W (p*n), each with R columns. sum_r U[a][r] V[b][r] W[c][r] must be 1 exactly when a=(i,j), b=(j,k), c=(k,i).
const TENSOR_BEST = { '2,2,2': 7, '3,3,3': 23, '2,4,5': 32, '3,4,6': 54 };
function tensor(b) {
  const { n, m, p, U, V, W } = b || {};
  if (![n, m, p].every((v) => int(v, 2, 8)) || n * m * p > 200) return { error: 'n, m, p: 2 to 8, n*m*p at most 200.' };
  const R = isArr(U) && isArr(U[0]) ? U[0].length : 0;
  if (!int(R, 1, 250)) return { error: 'Send U, V, W with 1 to 250 columns.' };
  const ok = (M, rows) => isArr(M) && M.length === rows && M.every((x) => vec(x, R) && x.every((v) => Number.isInteger(v * 16)));
  if (!ok(U, n * m) || !ok(V, m * p) || !ok(W, p * n)) return { error: 'U is (n*m) x R, V is (m*p) x R, W is (p*n) x R; numbers are multiples of 1/16.' };
  for (let a = 0; a < n * m; a++) for (let c = 0; c < m * p; c++) {
    const uv = U[a].map((v, r) => v * V[c][r]);
    for (let d = 0; d < p * n; d++) {
      let s = 0; for (let r = 0; r < R; r++) s += uv[r] * W[d][r];
      const want = (a % m === Math.floor(c / p) && c % p === Math.floor(d / n) && d % n === Math.floor(a / m)) ? 1 : 0;
      if (s !== want) return { error: `The recipe is wrong at entry (${a}, ${c}, ${d}): ${s} instead of ${want}.` };
    }
  }
  return { score: R, best: TENSOR_BEST[[n, m, p].join()] || null };
}

// 11. Sorting network: comparators [i, j] with i<j. It sorts everything if it sorts every string of 0 and 1. Smaller is better.
const SORT_BEST = { 17: 71, 18: 77, 19: 85, 20: 91, 21: 99, 22: 106 };
function sortNet(b) {
  const n = b && b.n, c = b && b.comparators;
  if (!int(n, 2, 22)) return { error: 'n is 2 to 22.' };
  if (!isArr(c) || c.length > 400 || !c.every((x) => isArr(x) && x.length === 2 && int(x[0], 0, n - 1) && int(x[1], 0, n - 1) && x[0] < x[1])) return { error: 'comparators: up to 400 pairs [i, j] with i < j.' };
  const LOW = [0xaaaaaaaa, 0xcccccccc, 0xf0f0f0f0, 0xff00ff00, 0xffff0000], words = n > 5 ? 2 ** (n - 5) : 1, w = new Int32Array(n);
  for (let k = 0; k < words; k++) {
    for (let i = 0; i < n; i++) w[i] = i < 5 ? LOW[i] | 0 : (k >>> (i - 5)) & 1 ? -1 : 0;
    for (let t = 0; t < c.length; t++) { const i = c[t][0], j = c[t][1], x = w[i], y = w[j]; w[i] = x & y; w[j] = x | y; }
    for (let i = 0; i + 1 < n; i++) if (w[i] & ~w[i + 1]) return { error: 'The network does not sort every input.' };
  }
  return { score: c.length, n, best: SORT_BEST[n] || null };
}

// 12. Travelling tournament NL16: 16 teams, 30 rounds, everybody meets everybody at home and away. games: [home, away, round].
// At most 3 home or 3 away games in a row, no return match in the next round. Score = all kilometres (miles) travelled. Smaller is better.
const NL16 = require('./facts/nl16.json').distance;
function tournament(b) {
  const g = b && b.games, n = 16, T = 30;
  if (!isArr(g) || g.length !== n * (n - 1)) return { error: `Send ${n * (n - 1)} games [home, away, round].` };
  const plan = Array.from({ length: n }, () => new Array(T).fill(null)), seen = new Set();
  for (const x of g) {
    if (!isArr(x) || !int(x[0], 0, n - 1) || !int(x[1], 0, n - 1) || !int(x[2], 0, T - 1) || x[0] === x[1]) return { error: 'A game is [home 0-15, away 0-15, round 0-29].' };
    const [h, a, s] = x;
    if (seen.has(h * n + a)) return { error: `The game ${h} - ${a} is there twice.` };
    seen.add(h * n + a);
    if (plan[h][s] || plan[a][s]) return { error: `A team plays twice in round ${s}.` };
    plan[h][s] = [a, true]; plan[a][s] = [h, false];
  }
  let total = 0;
  for (let t = 0; t < n; t++) {
    let where = t, run = 0, home = null, last = -1;
    for (let s = 0; s < T; s++) {
      const [o, isHome] = plan[t][s];
      run = isHome === home ? run + 1 : 1; home = isHome;
      if (run > 3) return { error: `Team ${t} plays more than 3 ${isHome ? 'home' : 'away'} games in a row.` };
      if (o === last) return { error: `Team ${t} meets ${o} twice in a row.` };
      last = o;
      const next = isHome ? t : o; total += NL16[where][next]; where = next;
    }
    total += NL16[where][t];
  }
  return { score: total, best: 271476, lowerBound: 249500 };
}

// 13. Snake in the box: a path on the corners of an n-dimensional cube that never comes near itself. path: corner numbers. Longer is better.
const SNAKE_BEST = { 5: 13, 9: 191, 10: 379, 11: 746, 12: 1476, 13: 2932 };
function snake(b) {
  const n = b && b.n, p = b && b.path;
  if (!int(n, 3, 14)) return { error: 'n is 3 to 14.' };
  if (!isArr(p) || p.length < 2 || p.length > 8000 || !p.every((v) => int(v, 0, 2 ** n - 1))) return { error: 'path: corner numbers from 0 to 2^n - 1.' };
  const at = new Int32Array(2 ** n).fill(-1);
  for (let i = 0; i < p.length; i++) { if (at[p[i]] >= 0) return { error: `Corner ${p[i]} is used twice.` }; at[p[i]] = i; }
  for (let i = 0; i + 1 < p.length; i++) { const d = p[i] ^ p[i + 1]; if (!d || d & (d - 1)) return { error: `Step ${i} does not go along an edge.` }; }
  for (let i = 0; i < p.length; i++) for (let k = 0; k < n; k++) { const j = at[p[i] ^ (1 << k)]; if (j >= 0 && Math.abs(i - j) > 1) return { error: `The snake touches itself near step ${i}.` }; }
  return { score: p.length - 1, n, best: SNAKE_BEST[n] || null };
}

// ---------- 14 to 20: whole numbers only, exact. Large numbers come as strings and are counted with BigInt ----------
const big = (v, d = 60) => (typeof v === 'number' && Number.isSafeInteger(v) ? BigInt(v) : typeof v === 'string' && v.length <= d + 1 && /^-?\d+$/.test(v) && v.replace('-', '').length <= d ? BigInt(v) : null);
// the whole part of a square root: Newton from above, so it ends after a few dozen steps for numbers of a hundred digits
function isqrt(n) { if (n < 2n) return n; let x = 1n << BigInt(Math.ceil(n.toString(2).length / 2)); for (;;) { const y = (x + n / x) >> 1n; if (y >= x) return x; x = y; } }
const square = (n) => n >= 0n && isqrt(n) ** 2n === n, said = (n) => (n.toString().length > 40 ? `a number of ${n.toString().length} digits` : n.toString());

// 14. Golomb ruler: marks on a ruler, every distance between two marks different. Shorter is better. Best known lengths from the table
// of James B. Shearer (constructions of 1984); proven shortest only up to 28 marks.
const GOLOMB_BEST = { 29: 623, 30: 680, 31: 747, 32: 784 };
function golomb(b) {
  const m = b && b.marks;
  if (!isArr(m) || m.length < 3 || m.length > 200 || !m.every((v) => int(v, 0, 1e6))) return { error: 'marks: 3 to 200 whole numbers from 0 to 1000000.' };
  const s = [...m].sort((x, y) => x - y), seen = new Set();
  for (let i = 0; i < s.length; i++) for (let j = 0; j < i; j++) { const d = s[i] - s[j]; if (!d) return { error: `The mark ${s[i]} stands twice.` }; if (seen.has(d)) return { error: `The distance ${d} is measured twice, ${s[j]} to ${s[i]} is one of them.` }; seen.add(d); }
  return { score: s[s.length - 1] - s[0], marks: s.length, best: GOLOMB_BEST[s.length] || null };
}

// 15. No three in line: points on an n by n grid, no three of them on one straight line in any direction. More is better, 2n is the most
// there can be. Up to 80 every size reaches 2n but 75, 77 and 79, where the best known is 2n - 2 (catalogue of Thomas Prellberg, December 2026).
const NOTHREE_BEST = { 75: 148, 77: 152, 79: 156 };
function nothree(b) {
  const n = b && b.n, p = b && b.points;
  if (!int(n, 2, 100)) return { error: 'n is 2 to 100.' };
  if (!isArr(p) || p.length < 1 || p.length > 2 * n || !p.every((q) => isArr(q) && q.length === 2 && int(q[0], 0, n - 1) && int(q[1], 0, n - 1))) return { error: `points: 1 to ${2 * n} pairs [x, y] of whole numbers from 0 to ${n - 1}.` };
  const g = (a, c) => { a = Math.abs(a); c = Math.abs(c); while (c) [a, c] = [c, a % c]; return a; };
  for (let i = 0; i < p.length; i++) {
    const seen = new Map();
    for (let j = 0; j < p.length; j++) {
      if (i === j) continue; let dx = p[j][0] - p[i][0], dy = p[j][1] - p[i][1]; if (!dx && !dy) return { error: `The point [${p[i]}] stands twice.` };
      const k = g(dx, dy); dx /= k; dy /= k; if (dx < 0 || (!dx && dy < 0)) { dx = -dx; dy = -dy; } const key = dx * 1000 + dy;
      if (seen.has(key)) return { error: `[${p[i]}], [${p[seen.get(key)]}] and [${p[j]}] lie on one line.` }; seen.set(key, j);
    }
  }
  return { score: p.length, n, best: NOTHREE_BEST[n] || null };
}

// 16. Magic square of squares: 3 by 3 different whole numbers, every row, column and both diagonals with the same sum. The score is how
// many of the nine are squares: 7 is the best known (Andrew Bremner, 1999), 9 would answer a question that is open since 1984.
function squares(b) {
  const s = b && b.square;
  if (!isArr(s) || s.length !== 3 || !s.every((r) => isArr(r) && r.length === 3)) return { error: 'square: three rows of three whole numbers.' };
  const v = s.flat().map((x) => big(x, 40)); if (v.some((x) => x === null || x < 1n)) return { error: 'Only whole numbers above 0, at most 40 digits, large ones as strings.' };
  if (new Set(v.map(String)).size !== 9) return { error: 'All nine numbers must be different.' };
  const L = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]], NAME = ['row 1', 'row 2', 'row 3', 'column 1', 'column 2', 'column 3', 'the diagonal from the top left', 'the diagonal from the top right'], sum = (l) => l.reduce((t, i) => t + v[i], 0n), m = sum(L[0]);
  for (let i = 1; i < L.length; i++) if (sum(L[i]) !== m) return { error: `Not magic: ${NAME[i]} sums to ${said(sum(L[i]))}, row 1 to ${said(m)}.` };
  return { score: v.filter(square).length, sum: m.toString() };
}

// 17. Sums of three cubes: x^3 + y^3 + z^3 = n. Below 1000 nobody on Earth has found x, y, z for 114, 390, 627, 633, 732, 921 and 975.
function cubes(b) {
  const n = big(b && b.n, 4), x = big(b && b.x), y = big(b && b.y), z = big(b && b.z);
  if (n === null || n < 1n || n > 1000n) return { error: 'n is 1 to 1000.' };
  if (x === null || y === null || z === null) return { error: 'x, y and z: whole numbers of at most 60 digits, negative allowed, large ones as strings.' };
  const s = x ** 3n + y ** 3n + z ** 3n; if (s !== n) return { error: `x^3 + y^3 + z^3 is ${said(s)}, not ${n}.` };
  return { score: 1, n: Number(n) };
}

// 18. Equal sums of two like powers: a^k + b^k = c^k + d^k with two different pairs. For k = 4 Euler found 59, 158, 133, 134; for k = 5 nobody
// on Earth has found one. powers(4) is there for the tests.
function powers(k) {
  const K = BigInt(k);
  return (b) => {
    const a = ['a', 'b', 'c', 'd'].map((x) => big(b && b[x], 40)); if (a.some((x) => x === null || x < 1n)) return { error: 'a, b, c, d: whole numbers above 0, at most 40 digits, large ones as strings.' };
    const [p, q, r, s] = a; if ((p === r && q === s) || (p === s && q === r)) return { error: 'The pair c, d must be another pair than a, b.' };
    const L = p ** K + q ** K, R = r ** K + s ** K; if (L !== R) return { error: `a^${k} + b^${k} is ${said(L)}, c^${k} + d^${k} is ${said(R)}: they differ by ${said(L > R ? L - R : R - L)}.` };
    return { score: 1, k };
  };
}
const fifth = powers(5);

// 19. The perfect cuboid: a box with whole edges a, b, c whose three face diagonals and the long diagonal through it are whole too. Nobody has
// found one; computer searches say that its smallest edge would be longer than 5 * 10^11.
function cuboid(b) {
  const e = ['a', 'b', 'c'].map((x) => big(b && b[x], 40)); if (e.some((x) => x === null || x < 1n)) return { error: 'a, b, c: whole numbers above 0, at most 40 digits, large ones as strings.' };
  const [a, c, d] = e.map((x) => x * x);
  for (const [w, v] of [['the face diagonal of a and b', a + c], ['the face diagonal of b and c', c + d], ['the face diagonal of a and c', a + d], ['the long diagonal', a + c + d]]) if (!square(v)) return { error: `${w[0].toUpperCase() + w.slice(1)} is not whole: its square, ${said(v)}, is not a square number.` };
  return { score: 1 };
}

// 20. Costas array: n dots, one in each row and each column, and no two pairs of dots with the same step between them. Known for every n
// below 32; for 32 and 33 nobody knows whether one exists.
function costas(b) {
  const n = b && b.n, p = b && b.rows;
  if (!int(n, 3, 40)) return { error: 'n is 3 to 40.' };
  if (!isArr(p) || p.length !== n || !p.every((v) => int(v, 1, n)) || new Set(p).size !== n) return { error: `rows: the numbers 1 to ${n}, each once; rows[i] is the row of the dot in column i + 1.` };
  const seen = new Map();
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const key = (j - i) * 100 + (p[j] - p[i]); if (seen.has(key)) { const [a, c] = seen.get(key); return { error: `The dots of columns ${a + 1} and ${c + 1} make the same step as those of columns ${i + 1} and ${j + 1}.` }; } seen.set(key, [i, j]); }
  return { score: 1, n };
}

const CHECKS = { labs, thomson, lennardJones, hpFold, enigma, kissing, hadamard, ramsey, tensor, sortNet, tournament, snake, golomb, nothree, squares, cubes, fifth, cuboid, costas };
module.exports = Object.assign({ CHECKS, machine, germanness, MESSAGES, HP, NL16, powers }, CHECKS);

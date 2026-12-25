// The word `splat` of a move: a real place, scanned as Gaussian splats and published on SuperSplat, stands in an inner world. The server keeps the number
// of the scene and how it lies, nothing else, and never opens it: the page of each visitor fetches and draws it (client/scan.js). What the server can not
// see is told by the page of the owner, once: a small grid of heights (client/heights.js). With it things stand on the street, people walk where one can
// walk, and an AI reads where streets and roofs are.
'use strict';
const zlib = require('zlib'),
  crypto = require('crypto');
const { text } = require('./laws.js'),
  H = require('../client/heights.js');
const LH = 12,
  ID = /^[0-9a-f]{6,32}$/i,
  FAR = 3900, // so far from the middle of the world its own middle may lie
  LINK = 300; // no link to a scene is that long
const STEPS =
    'The four steps for the person: 1. make a free account on superspl.at, 2. upload the splat there (a .ply, .sog or .splat of a scan), 3. publish it, 4. copy the link of the scene, it looks like https://superspl.at/scene/70b50d42, and give it to you',
  HOW = `splat: { url: 'https://superspl.at/scene/70b50d42', name: 'Old town', at: [0, 0], up: 0, turn: 0, size: 1, by: 'who made the scan', licence: 'CC BY 4.0' }`;
const clamp = (v, a, b, d) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.min(b, Math.max(a, +v)) : d);

// the number of the scene in a link, or ''. Only the site of SuperSplat counts, in the three forms in which it writes its links, and the bare number
function sceneOf(link) {
  const s = String(link === undefined || link === null ? '' : link).trim();
  if (s.length > LINK) return '';
  if (ID.test(s)) return s.toLowerCase();
  let u;
  try {
    u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s);
  } catch (e) {
    return '';
  }
  if (!['superspl.at', 'www.superspl.at'].includes(u.hostname) || u.port || u.username || u.password) return '';
  const m = /^\/scene\/([^/]+)\/?$/.exec(u.pathname),
    id = m ? m[1] : /^\/(?:s|view)\/?$/.test(u.pathname) ? u.searchParams.get('id') || '' : '';
  return ID.test(id) ? id.toLowerCase() : '';
}
// o: the word as the player wrote it, at: the middle from which its place counts. Gives { splat, notes }; splat is null when it can not stand
function read(o, at) {
  if (o === undefined || o === null || o === false) return { splat: null, notes: [] };
  const w = typeof o === 'object' ? o : { url: o },
    id = sceneOf(w.url);
  if (!id)
    return {
      splat: null,
      notes: [
        `the splat was left out: url has to be the link of a scene on SuperSplat, no other address is taken. ${STEPS}. Written: ${HOW}`,
      ],
    };
  const p = Array.isArray(w.at) ? w.at : [0, 0],
    s = {
      id,
      at: [0, 1].map((i) => +(at[i] + clamp(p[i], -FAR, FAR, 0)).toFixed(2)),
      up: +clamp(w.up, -200, 200, 0).toFixed(2),
      turn: +(((clamp(w.turn, -3600, 3600, 0) % 360) + 360) % 360).toFixed(1),
      size: +clamp(w.size, 0.02, 50, 1).toFixed(3),
    };
  // the sign changes only with what moves a wall: a new name does not ask for new heights
  s.sig = crypto.createHash('sha256').update(JSON.stringify(s)).digest('hex').slice(0, 16);
  return {
    splat: Object.assign(s, { name: text(w.name, 60), by: text(w.by, 60), licence: text(w.licence, 40) }),
    notes: [
      `a real place stands here now: the scene ${id} of SuperSplat. Only a scene of their own, or one whose author allows it, may be shown: ask your person when you do not know. Its author and licence stand under the picture (by, licence)${w.by ? '' : ', and by is still missing'}. The page of the owner measures how high the streets are as soon as it has opened this world; after that look tells you where streets and roofs are`,
    ],
  };
}

// ---------- which one stands ----------
// One world has one: the newest move that brings one counts. Called when a move comes or goes, and when heights arrive (make.js, build.js, below)
function settle(w) {
  let m = null;
  for (const e of w.moves.values()) if (e.splat && (!m || e.at > m.at || (e.at === m.at && e.ord > m.ord))) m = e;
  // one grid of heights for a world: with one for each move that ever stood here a player could fill the memory. An older place is measured again
  for (const e of w.moves.values()) if (e.earth && e !== m) e.earth = undefined;
  w.scan = m ? { m, s: m.splat, g: m.earth && m.earth.sig === m.splat.sig ? m.earth.g : null } : null;
}
// what the page has to know of it; the heights have an address of their own, with a sign that changes with them
const shown = (w) =>
  w.scan
    ? {
        m: w.scan.m.id,
        ...w.scan.s,
        maker: (w.players.get(w.scan.m.p) || {}).name,
        earth: w.scan.g && w.scan.m.earth.tag,
      }
    : undefined;

// ---------- the heights ----------
const pack = (sig, g) => {
  const raw = JSON.stringify(g);
  return {
    sig,
    g,
    tag: crypto.createHash('sha256').update(raw).digest('hex').slice(0, 12),
    zip: zlib.gzipSync(raw, { level: 9 }),
  };
};
// where people arrive in a world with a real place: where the scene itself begins, as its author has chosen (its camera), else in the middle.
// The person stands a little beside this point (hero, world.js)
const door = (w) => {
  const s = w.scan && w.scan.g && w.scan.g.start;
  return s ? [s[0] - 1.5, s[1] - 2] : null;
};
// whoever still stands where they came in before anybody knew that, goes there now
function greet(w) {
  const at = door(w);
  if (!at) return;
  for (const u of w.units.values()) {
    if (!u.hero || u.ride) continue;
    const h = w.home(w.players.get(u.p));
    if (Math.hypot(u.x - h[0] - 1.5, u.z - h[1] - 2) > 4) continue;
    Object.assign(u, { x: at[0] + 1.5, z: at[1] + 2, path: null });
    w.settle(u);
  }
}
// The page of the owner has measured. b: { m, sig, ...the grid }. '' when it was taken, otherwise a word that says why not
function measured(w, b) {
  if (!w.scan) return 'none';
  if (!b || b.m !== w.scan.m.id || b.sig !== w.scan.s.sig) return 'old';
  const [x, z] = w.home(w.players.get(w.id)),
    g = { x: b.x, z: b.z, step: b.step, n: b.n, k: b.k, h: b.h, open: b.open, start: b.start || null },
    bad = H.wrong(g, x - 4000, z - 4000, x + 4000, z + 4000);
  if (bad) return bad;
  w.scan.m.earth = pack(b.sig, g);
  settle(w);
  greet(w);
  w.dirty(w.scan.m);
  return '';
}
// as it lies in the save, and back. A row that somebody has spoiled is forgotten, the page measures again
const kept = (m) => (m.earth ? [m.earth.sig, m.earth.zip.toString('base64')] : undefined);
function back(row) {
  try {
    const raw = zlib.gunzipSync(Buffer.from(row[1], 'base64'), { maxOutputLength: 400000 }),
      g = JSON.parse(raw);
    return H.wrong(g, 0, 0, 1e6, 1e6) ? undefined : pack(String(row[0]), g);
  } catch (e) {
    return undefined;
  }
}

// ---------- where things stand ----------
// how high the ground is there; 0 where no real place lies, and on every other level
const rise = (w, x, z, lv = 0) => (w.scan && w.scan.g && !lv ? H.rise(w.scan.g, x, z) : 0);
// a wall, a roof or a tree of the real place: nobody walks there
const shut = (w, x, z) => !!w.scan && !!w.scan.g && !H.opens(w.scan.g, x, z);
// the level on which something at this height is, and how far above the floor of that level
function storey(w, x, y, z) {
  const up = rise(w, x, z),
    ground = Math.floor((y - up + 0.02) / LH) <= 0,
    lv = ground ? 0 : clamp(Math.floor((y + 0.02) / LH), 1, 8, 1);
  return [lv, y - lv * LH - (ground ? up : 0)];
}

// ---------- in words ----------
// where the open places and the roofs are, in few lines: the grid is cut into squares of about a twelfth of its side, and the biggest of each kind are named
function places(g, x, z) {
  const part = Math.max(3, Math.round(Math.max(g.n, g.k) / 12)),
    l = [];
  for (let j = 0; j + part <= g.k; j += part)
    for (let i = 0; i + part <= g.n; i += part) {
      let open = 0,
        sum = 0,
        lo = Infinity,
        hi = -Infinity;
      for (let b = 0; b < part; b++)
        for (let a = 0; a < part; a++) {
          const c = (j + b) * g.n + i + a;
          if (g.open[c] === '1') open++;
          sum += g.h[c];
          lo = Math.min(lo, g.h[c]);
          hi = Math.max(hi, g.h[c]);
        }
      l.push({
        at: [Math.round(g.x + (i + part / 2) * g.step - x), Math.round(g.z + (j + part / 2) * g.step - z)],
        open: open / part ** 2,
        high: sum / part ** 2 / 10,
        flat: (hi - lo) / 10,
      });
    }
  return { l, wide: Math.round(part * g.step) };
}
const line = (e) => `${e.at.join(',')} at height ${e.high.toFixed(1)}`;
function words(w) {
  if (!w.scan) return '';
  const { s, g } = w.scan,
    [x, z] = w.home(w.players.get(w.id)),
    name = JSON.stringify(s.name || s.id),
    head = `A REAL PLACE STANDS HERE: ${name}, the scene ${s.id} of SuperSplat, its own middle at ${s.at.map((v, i) => Math.round(v - [x, z][i])).join(',')}, turned ${s.turn} degrees, size ${s.size}, up ${s.up}.`;
  if (!g)
    return `${head} How high its streets are is not known yet: the page of the owner measures it when it opens this world. Until then everything stands at height 0.`;
  const { l, wide } = places(g, x, z),
    by = (f, how) => l.filter(f).sort(how).slice(0, 6).map(line),
    free = by(
      (e) => e.open > 0.95 && e.flat < 1.5,
      (a, b) => Math.hypot(...a.at) - Math.hypot(...b.at),
    ),
    roofs = by(
      (e) => e.open < 0.1 && e.flat < 3,
      (a, b) => a.flat - b.flat,
    ),
    lows = [...g.h].sort((a, b) => a - b),
    walk = Math.round((100 * [...g.open].filter((c) => c === '1').length) / g.open.length);
  return [
    head,
    `Its ground is known from ${Math.round(g.x - x)},${Math.round(g.z - z)} to ${Math.round(g.x + g.n * g.step - x)},${Math.round(g.z + g.k * g.step - z)} (steps from the middle of this world), heights from ${(lows[0] / 10).toFixed(1)} to ${(lows[lows.length - 1] / 10).toFixed(1)}; one can walk on ${walk} % of it.`,
    `Open and flat, about ${wide} steps wide, good to build on: ${free.join('; ') || 'nothing that big, look closer with around'}.`,
    `Roofs, walls and trees, nobody walks there, but a thing may stand on top: ${roofs.join('; ') || 'none that is flat'}.`,
    'A thing on the ground stands on the street or the roof by itself, and up counts from there. The gates of a track count their height from 0: add the height of the ground.',
  ].join(' ');
}
// one point, for around and photo
const spot = (w, x, z) =>
  w.scan && w.scan.g && H.over(w.scan.g, x, z) >= 0
    ? ` The ground of the real place is ${rise(w, x, z).toFixed(1)} high there${shut(w, x, z) ? ', a roof, a wall or a tree: nobody walks on it' : ''}.`
    : '';

module.exports = {
  read,
  sceneOf,
  settle,
  shown,
  door,
  measured,
  kept,
  back,
  rise,
  shut,
  storey,
  words,
  spot,
  STEPS,
  HOW,
};

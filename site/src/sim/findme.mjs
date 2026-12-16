// Find Me: the pure simulation of the toy search game. No DOM, no clock, no Math.random:
// the same case (UTC date) and the same move always give the same score, in the browser and in Node.

export const W = 6000;            // metres, x grows to the east
export const H = 4000;            // metres, y grows to the north
export const CELL = 50;           // height grid step, metres
export const COLS = W / CELL;     // 120
export const ROWS = H / CELL;     // 80
export const SPEED = 15;          // drone speed, m/s
export const BATTERY_S = 20 * 60; // 20 minutes
export const RANGE = SPEED * BATTERY_S; // 18 000 m, including the way home
export const DRONES = 5;
export const PEOPLE = 40;
export const STEP = 25;           // metres between two looks of the camera
export const DT = STEP / SPEED;   // seconds between two looks
export const MAX_POINTS = 100;
export const MAX_TEXT = 20000;
export const SEE = { open: { r: 70, p: 0.35 }, forest: { r: 40, p: 0.12 } };
export const TRAIL_IDS = ['A', 'B', 'C'];

// ---------- seeded numbers ----------

export function hashStr(s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
}

export function rng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** "YYYY-MM-DD" of a Date (or ms) in UTC: the case of the day is the same for everybody. */
export function utcDay(d) {
    return new Date(d).toISOString().slice(0, 10);
}

const gauss = (r) => {
    const u = Math.max(r(), 1e-9);
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---------- the map ----------

function valueNoise(r, n) {
    const g = new Float32Array((n + 1) * (n + 1));
    for (let i = 0; i < g.length; i++) g[i] = r();
    return (u, v) => {
        const x = u * n, y = v * n;
        const i = Math.min(Math.floor(x), n - 1), j = Math.min(Math.floor(y), n - 1);
        const fx = x - i, fy = y - j;
        const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
        const a = g[j * (n + 1) + i], b = g[j * (n + 1) + i + 1];
        const c = g[(j + 1) * (n + 1) + i], d = g[(j + 1) * (n + 1) + i + 1];
        return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
    };
}

/** Height in metres at (x, y), bilinear on the grid. */
export function heightAt(c, x, y) {
    const gx = clamp(x / CELL, 0, COLS), gy = clamp(y / CELL, 0, ROWS);
    const i = Math.min(Math.floor(gx), COLS - 1), j = Math.min(Math.floor(gy), ROWS - 1);
    const fx = gx - i, fy = gy - j, w = COLS + 1, h = c.heights;
    const a = h[j * w + i], b = h[j * w + i + 1], d = h[(j + 1) * w + i], e = h[(j + 1) * w + i + 1];
    return (a + (b - a) * fx) * (1 - fy) + (d + (e - d) * fx) * fy;
}

export function forestAt(c, x, y) {
    const i = clamp(Math.floor(x / CELL), 0, COLS - 1), j = clamp(Math.floor(y / CELL), 0, ROWS - 1);
    return c.forest[j * COLS + i] === 1;
}

/** The case of one day: terrain, forest, trails, base, last phone signal and 40 hidden people. */
export function makeCase(day) {
    const seed = hashStr('find-me:' + day);
    const r = rng(seed);
    const n1 = valueNoise(r, 4), n2 = valueNoise(r, 9), n3 = valueNoise(r, 21), nf = valueNoise(r, 12), nf2 = valueNoise(r, 30);
    const w = COLS + 1;
    const heights = new Float32Array(w * (ROWS + 1));
    let lo = Infinity, hi = -Infinity;
    for (let j = 0; j <= ROWS; j++) {
        for (let i = 0; i <= COLS; i++) {
            const u = i / COLS, v = j / ROWS;
            const ridge = 1 - Math.abs(n2(u, v) * 2 - 1);
            const h = 0.42 * n1(u, v) + 0.25 * ridge + 0.08 * n3(u, v) + 0.42 * v * v;
            heights[j * w + i] = h;
            if (h < lo) lo = h;
            if (h > hi) hi = h;
        }
    }
    for (let k = 0; k < heights.length; k++) heights[k] = 700 + ((heights[k] - lo) / (hi - lo)) * 1700;
    const c = { day, seed, heights, forest: new Uint8Array(COLS * ROWS) };
    let forestCells = 0;
    for (let j = 0; j < ROWS; j++) {
        for (let i = 0; i < COLS; i++) {
            const x = (i + 0.5) * CELL, y = (j + 0.5) * CELL;
            const hn = (heightAt(c, x, y) - 700) / 1700;
            const f = 0.7 * nf(x / W, y / H) + 0.3 * nf2(x / W, y / H);
            const isF = hn < 0.68 && f > 0.38 + hn * 0.25 ? 1 : 0;
            c.forest[j * COLS + i] = isF;
            forestCells += isF;
        }
    }
    c.forestShare = forestCells / (COLS * ROWS);

    c.base = [Math.round(1800 + r() * 2400), 150];
    const targets = [
        [400 + r() * 1000, 2600 + r() * 1100],
        [2400 + r() * 1200, 3300 + r() * 500],
        [4600 + r() * 1000, 2400 + r() * 1300]
    ];
    c.trails = targets.map((t, k) => ({ id: TRAIL_IDS[k], pts: walkTrail(c, r, c.base, t) }));

    const tr = c.trails[Math.floor(r() * 3)];
    const at = tr.pts[Math.floor(tr.pts.length * (0.5 + r() * 0.3))];
    const sx = clamp(at[0] + gauss(r) * 180, 300, W - 300), sy = clamp(at[1] + gauss(r) * 180, 600, H - 300);
    c.signal = { x: Math.round(sx), y: Math.round(sy), r: 400 };

    c.people = [];
    for (let k = 0; k < PEOPLE; k++) {
        const kind = r();
        let x, y;
        if (kind < 0.45) {           // near the last signal
            x = sx + gauss(r) * 550; y = sy + gauss(r) * 550;
        } else if (kind < 0.75) {    // near a trail
            const t = c.trails[Math.floor(r() * 3)].pts;
            const p = t[Math.floor(r() * t.length)];
            x = p[0] + gauss(r) * 160; y = p[1] + gauss(r) * 160;
        } else {                      // went downhill from the signal
            x = sx; y = sy;
            for (let s = 0; s < 30; s++) {
                const [gx, gy] = slope(c, x, y);
                const ang = Math.atan2(-gy, -gx) + gauss(r) * 0.9;
                x = clamp(x + Math.cos(ang) * 70, 50, W - 50);
                y = clamp(y + Math.sin(ang) * 70, 50, H - 50);
            }
        }
        x = Math.round(clamp(x, 50, W - 50)); y = Math.round(clamp(y, 50, H - 50));
        c.people.push({ x, y, forest: forestAt(c, x, y), u: 0.05 + r() * 0.9 });
    }
    return c;
}

function slope(c, x, y) {
    const e = 40;
    return [(heightAt(c, x + e, y) - heightAt(c, x - e, y)) / (2 * e), (heightAt(c, x, y + e) - heightAt(c, x, y - e)) / (2 * e)];
}

function walkTrail(c, r, from, to) {
    const pts = [from.slice()];
    let [x, y] = from, ang = Math.atan2(to[1] - y, to[0] - x);
    for (let s = 0; s < 110; s++) {
        const want = Math.atan2(to[1] - y, to[0] - x);
        let best = ang, bestCost = Infinity;
        for (let k = -3; k <= 3; k++) {
            const a = ang + k * 0.22;
            const nx = x + Math.cos(a) * 80, ny = y + Math.sin(a) * 80;
            if (nx < 60 || ny < 60 || nx > W - 60 || ny > H - 60) continue;
            const climb = Math.abs(heightAt(c, nx, ny) - heightAt(c, x, y));
            let turn = Math.abs(((want - a + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
            const cost = climb * 0.03 + turn * 3 + r() * 0.6;
            if (cost < bestCost) { bestCost = cost; best = a; }
        }
        ang = best;
        x += Math.cos(ang) * 80; y += Math.sin(ang) * 80;
        pts.push([Math.round(x), Math.round(y)]);
        if (Math.hypot(to[0] - x, to[1] - y) < 120) break;
    }
    return pts;
}

/** A coarse text map for the agent: 24 x 16 characters, 250 m each, top row = north. */
export function asciiMap(c) {
    const cs = 250, cols = W / cs, rows = H / cs;
    const g = [];
    const hs = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) hs.push(heightAt(c, (i + 0.5) * cs, (j + 0.5) * cs));
    const ridge = [...hs].sort((a, b) => a - b)[Math.floor(hs.length * 0.85)];
    for (let j = 0; j < rows; j++) {
        const row = [];
        for (let i = 0; i < cols; i++) {
            const x = (i + 0.5) * cs, y = (j + 0.5) * cs;
            let n = 0;
            for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) n += forestAt(c, i * cs + a * 50 + 25, j * cs + b * 50 + 25) ? 1 : 0;
            row.push(heightAt(c, x, y) >= ridge ? '^' : n >= 13 ? '#' : '.');
        }
        g.push(row);
    }
    const put = (x, y, ch) => { g[clamp(Math.floor(y / cs), 0, rows - 1)][clamp(Math.floor(x / cs), 0, cols - 1)] = ch; };
    for (const t of c.trails) for (const p of t.pts) put(p[0], p[1], t.id.toLowerCase());
    for (const t of c.trails) { const e = t.pts[t.pts.length - 1]; put(e[0], e[1], t.id); }
    put(c.signal.x, c.signal.y, 'S');
    put(c.base[0], c.base[1], 'H');
    return g.reverse().map((r) => r.join('')).join('\n');
}

/** The values the agent prompt needs, as strings. */
export function caseFacts(c) {
    const ends = c.trails.map((t) => { const e = t.pts[t.pts.length - 1]; return `${t.id} ends at (${e[0]}, ${e[1]})`; }).join(', ');
    return {
        date: c.day, sx: String(c.signal.x), sy: String(c.signal.y), sr: String(c.signal.r),
        bx: String(c.base[0]), by: String(c.base[1]), map: asciiMap(c), trails: ends,
        forest: String(Math.round(c.forestShare * 100))
    };
}

export function fillPrompt(template, c) {
    const f = caseFacts(c);
    return template.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in f ? f[k] : m));
}

// ---------- reading a move out of messy text ----------

const QUOTES = [[/[“”„‟«»″]/g, '"'], [/[‘’‚‛′]/g, "'"], [/ /g, ' ']];

function cleanJson(s) {
    let out = '', i = 0, inStr = false;
    while (i < s.length) {
        const ch = s[i];
        if (inStr) {
            out += ch;
            if (ch === '\\') { out += s[i + 1] ?? ''; i += 2; continue; }
            if (ch === '"') inStr = false;
            i++; continue;
        }
        if (ch === '"') { inStr = true; out += ch; i++; continue; }
        if (ch === '/' && s[i + 1] === '/') { while (i < s.length && s[i] !== '\n') i++; continue; }
        if (ch === '/' && s[i + 1] === '*') { const e = s.indexOf('*/', i + 2); i = e < 0 ? s.length : e + 2; continue; }
        out += ch; i++;
    }
    return out.replace(/,\s*([}\]])/g, '$1');
}

function blockAt(s, start) {
    const open = s[start], close = open === '{' ? '}' : ']';
    let depth = 0, inStr = false;
    for (let i = start; i < s.length; i++) {
        const ch = s[i];
        if (inStr) { if (ch === '\\') i++; else if (ch === '"') inStr = false; continue; }
        if (ch === '"') inStr = true;
        else if (ch === '{' || ch === '[') depth++;
        else if (ch === '}' || ch === ']') { depth--; if (depth === 0) return ch === close ? s.slice(start, i + 1) : null; }
    }
    return null;
}

function tryParse(txt) {
    const tries = [txt, cleanJson(txt)];
    tries.push(cleanJson(tries[1].replace(/'([^'"\\\n]*)'/g, '"$1"').replace(/([{,]\s*)([A-Za-z_][\w-]*)\s*:/g, '$1"$2":')));
    for (const t of tries) {
        try { return { ok: true, value: JSON.parse(t) }; } catch { /* next */ }
    }
    return { ok: false };
}

const looksLikeMove = (v) => Array.isArray(v) || (v && typeof v === 'object' && ('drones' in v || 'plan' in v || 'move' in v));

/** Finds the move JSON inside any pasted text. {ok, value} or {ok:false, error:{code, hint}}. */
export function extractJson(text) {
    if (typeof text !== 'string' || !text.trim()) return { ok: false, error: 'empty' };
    if (text.length > MAX_TEXT) return { ok: false, error: 'too_long' };
    let s = text;
    for (const [re, to] of QUOTES) s = s.replace(re, to);
    s = s.replace(/```[a-zA-Z]*\n?/g, '\n');
    let firstObject = null;
    for (let i = 0; i < s.length; i++) {
        if (s[i] !== '{' && s[i] !== '[') continue;
        const b = blockAt(s, i);
        if (!b) continue;
        const p = tryParse(b);
        if (p.ok && looksLikeMove(p.value)) return { ok: true, value: p.value };
        if (p.ok && firstObject === null && typeof p.value === 'object') firstObject = p.value;
        if (p.ok) i += b.length - 1;
    }
    if (firstObject) return { ok: false, error: 'no_drones' };
    return { ok: false, error: s.includes('{') ? 'broken' : 'no_json' };
}

// ---------- checking a move ----------

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const num = (v) => (typeof v === 'string' && v.trim() !== '' && Number.isFinite(+v) ? +v : v);

function point(v, c) {
    if (v === 'signal' && c) return [c.signal.x, c.signal.y];
    if (v === 'base' && c) return c.base.slice();
    if (v && typeof v === 'object' && !Array.isArray(v) && 'x' in v && 'y' in v) v = [v.x, v.y];
    if (!Array.isArray(v) || v.length !== 2) return null;
    const x = num(v[0]), y = num(v[1]);
    if (!isNum(x) || !isNum(y) || x < 0 || x > W || y < 0 || y > H) return null;
    return [x, y];
}

/**
 * Checks a move and returns {ok, move, errors[], notes[]}. An error is one plain sentence a person can
 * pass to the agent as it is. The normalised move has exactly the fields the simulation reads.
 */
export function validateMove(raw, c) {
    const errors = [], notes = [], out = [];
    let list = raw;
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        if (raw.move && typeof raw.move === 'object') return validateMove(raw.move, c);
        list = 'drones' in raw ? raw.drones : 'plan' in raw ? [raw] : undefined;
    }
    if (!Array.isArray(list)) return { ok: false, errors: ['The move needs a list called "drones", like {"drones":[ ... ]}.'], notes, move: null };
    if (list.length === 0) return { ok: false, errors: ['The list "drones" is empty: give a plan to at least one drone.'], notes, move: null };
    if (list.length > DRONES) errors.push(`There are only ${DRONES} drones, the move gives plans to ${list.length}.`);
    list.slice(0, DRONES).forEach((d, k) => {
        const n = `Drone ${k + 1}`;
        if (!d || typeof d !== 'object' || Array.isArray(d)) { errors.push(`${n}: each plan must be an object such as {"plan":"spiral", ...}.`); return; }
        const plan = String(d.plan ?? d.type ?? d.pattern ?? '').toLowerCase().trim();
        if (plan === 'trail') {
            const t = String(d.trail ?? '').toUpperCase().trim();
            const off = d.offset === undefined ? 0 : num(d.offset);
            if (!TRAIL_IDS.includes(t)) errors.push(`${n}: "trail" must be "A", "B" or "C".`);
            else if (!isNum(off) || off < -400 || off > 400) errors.push(`${n}: "offset" must be a number from -400 to 400 metres.`);
            else out.push({ plan, trail: t, offset: Math.round(off) });
        } else if (plan === 'spiral') {
            const p = point(d.center ?? d.centre, c), gap = num(d.gap ?? 200), turn = num(d.turn ?? 0);
            if (!p) errors.push(`${n}: "center" must be [x, y] inside the map (x 0 to ${W}, y 0 to ${H}) or "signal".`);
            else if (!isNum(gap) || gap < 50 || gap > 1000) errors.push(`${n}: "gap" must be a number from 50 to 1000 metres.`);
            else if (!isNum(turn)) errors.push(`${n}: "turn" must be a number of degrees.`);
            else out.push({ plan, center: p, gap, turn: ((turn % 360) + 360) % 360 });
        } else if (plan === 'rows') {
            const a = d.area;
            const p1 = Array.isArray(a) && a.length === 4 ? point([a[0], a[1]], c) : null, p2 = Array.isArray(a) && a.length === 4 ? point([a[2], a[3]], c) : null;
            const gap = num(d.gap ?? 150), dir = String(d.dir ?? 'ns').toLowerCase();
            if (!p1 || !p2) errors.push(`${n}: "area" must be [x1, y1, x2, y2] inside the map (x 0 to ${W}, y 0 to ${H}).`);
            else if (Math.abs(p1[0] - p2[0]) < 50 || Math.abs(p1[1] - p2[1]) < 50) errors.push(`${n}: the "area" is too thin, make it at least 50 metres each way.`);
            else if (!isNum(gap) || gap < 50 || gap > 1000) errors.push(`${n}: "gap" must be a number from 50 to 1000 metres.`);
            else if (dir !== 'ns' && dir !== 'ew') errors.push(`${n}: "dir" must be "ns" (north-south rows) or "ew" (east-west rows).`);
            else out.push({ plan, area: [Math.min(p1[0], p2[0]), Math.min(p1[1], p2[1]), Math.max(p1[0], p2[0]), Math.max(p1[1], p2[1])], gap, dir });
        } else if (plan === 'points') {
            const ps = d.points;
            if (!Array.isArray(ps) || ps.length === 0) errors.push(`${n}: "points" must be a list like [[x, y], [x, y]].`);
            else if (ps.length > MAX_POINTS) errors.push(`${n}: at most ${MAX_POINTS} points, the move has ${ps.length}.`);
            else {
                const pp = ps.map((p) => point(p, c));
                const bad = pp.findIndex((p) => !p);
                if (bad >= 0) errors.push(`${n}: point ${bad + 1} must be [x, y] inside the map (x 0 to ${W}, y 0 to ${H}).`);
                else out.push({ plan, points: pp });
            }
        } else if (plan === 'stay' || plan === 'none') {
            out.push({ plan: 'stay' });
        } else {
            errors.push(`${n}: unknown plan "${String(d.plan ?? d.type ?? '').slice(0, 30)}". Use "trail", "spiral", "rows" or "points".`);
        }
    });
    if (list.length < DRONES && !errors.length) notes.push(`Only ${list.length} of ${DRONES} drones have a plan; the others stay at the base.`);
    return errors.length ? { ok: false, errors, notes, move: null } : { ok: true, errors, notes, move: { drones: out } };
}

/** "2 along trails, 3 spirals": the move in a few words for the page. */
export function summarize(move) {
    const names = { trail: ['along a trail', 'along trails'], spiral: ['spiral', 'spirals'], rows: ['in rows', 'in rows'], points: ['by points', 'by points'], stay: ['stays at base', 'stay at base'] };
    const n = {};
    for (const d of move.drones) n[d.plan] = (n[d.plan] || 0) + 1;
    return Object.entries(n).map(([p, k]) => `${k} ${names[p][k > 1 ? 1 : 0]}`).join(', ');
}

/** Reads text, then checks: one call for the paste box. */
export function readMove(text, c) {
    const x = extractJson(text);
    if (!x.ok) return { ok: false, stage: 'read', code: x.error, errors: [], notes: [] };
    const v = validateMove(x.value, c);
    return { ...v, stage: 'check' };
}

// ---------- flying ----------

function trailRoute(c, d) {
    const t = c.trails.find((q) => q.id === d.trail).pts;
    return t.map((p, i) => {
        const a = t[Math.max(0, i - 1)], b = t[Math.min(t.length - 1, i + 1)];
        const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
        return [clamp(p[0] - (dy / L) * d.offset, 0, W), clamp(p[1] + (dx / L) * d.offset, 0, H)];
    });
}

function spiralRoute(d) {
    const pts = [];
    let th = 0, len = 0, last = d.center;
    const tr = (d.turn * Math.PI) / 180;
    while (len < RANGE * 1.2 && pts.length < 6000) {
        const r = (d.gap * th) / (2 * Math.PI);
        const p = [clamp(d.center[0] + r * Math.cos(th + tr), 0, W), clamp(d.center[1] + r * Math.sin(th + tr), 0, H)];
        len += Math.hypot(p[0] - last[0], p[1] - last[1]);
        pts.push(p); last = p;
        th += 40 / Math.max(r, 40);
    }
    return pts;
}

function rowsRoute(d) {
    const [x1, y1, x2, y2] = d.area, pts = [];
    const along = d.dir === 'ns';
    const from = along ? x1 : y1, to = along ? x2 : y2;
    let k = 0;
    for (let v = from + d.gap / 2; v <= to && k < 400; v += d.gap, k++) {
        const a = along ? [v, y1] : [x1, v], b = along ? [v, y2] : [x2, v];
        if (k % 2) pts.push(b, a); else pts.push(a, b);
    }
    if (!pts.length) pts.push(along ? [(x1 + x2) / 2, y1] : [x1, (y1 + y2) / 2], along ? [(x1 + x2) / 2, y2] : [x2, (y1 + y2) / 2]);
    return pts;
}

export function route(c, d) {
    if (d.plan === 'trail') return trailRoute(c, d);
    if (d.plan === 'spiral') return spiralRoute(d);
    if (d.plan === 'rows') return rowsRoute(d);
    if (d.plan === 'points') return d.points;
    return [];
}

/** Flies one drone: the planned route while the battery allows, then straight home. */
export function fly(c, d) {
    const wp = route(c, d);
    const [bx, by] = c.base;
    const xs = [bx], ys = [by], ts = [0];
    let x = bx, y = by, used = 0, home = false, done = wp.length === 0;
    let w = 0;
    while (!done) {
        const tx = wp[w][0], ty = wp[w][1];
        const seg = Math.hypot(tx - x, ty - y);
        if (seg < 1e-6) { w++; if (w >= wp.length) break; continue; }
        const s = Math.min(STEP, seg);
        const nx = x + ((tx - x) / seg) * s, ny = y + ((ty - y) / seg) * s;
        if (used + s + Math.hypot(nx - bx, ny - by) > RANGE) { home = true; break; }
        x = nx; y = ny; used += s;
        xs.push(x); ys.push(y); ts.push(used / SPEED);
        if (s === seg) { w++; if (w >= wp.length) break; }
    }
    const routeDone = !home;
    let back = Math.hypot(x - bx, y - by);
    while (back > 1e-6) {
        const s = Math.min(STEP, back);
        x += ((bx - x) / back) * s; y += ((by - y) / back) * s; used += s;
        xs.push(x); ys.push(y); ts.push(used / SPEED);
        back = Math.hypot(x - bx, y - by);
    }
    return { xs: Float32Array.from(xs), ys: Float32Array.from(ys), ts: Float32Array.from(ts), length: used, routeDone };
}

/** Plays a move on a case. Same case + same move = same result, always. */
export function simulate(c, move) {
    const tracks = move.drones.map((d) => fly(c, d));
    while (tracks.length < DRONES) tracks.push(fly(c, { plan: 'stay' }));
    const steps = Math.max(...tracks.map((t) => t.xs.length));
    const people = c.people.map((p) => {
        const see = p.forest ? SEE.forest : SEE.open, far = see.r * 3, far2 = far * far, r2 = see.r * see.r;
        let miss = 1;
        for (let k = 0; k < steps; k++) {
            for (let i = 0; i < tracks.length; i++) {
                const t = tracks[i];
                if (k >= t.xs.length) continue;
                const dx = t.xs[k] - p.x, dy = t.ys[k] - p.y, d2 = dx * dx + dy * dy;
                if (d2 > far2) continue;
                miss *= 1 - see.p * Math.exp(-d2 / r2);
                if (1 - miss >= p.u) return { found: true, t: t.ts[k], by: i };
            }
        }
        return { found: false, t: null, by: -1 };
    });
    const times = people.filter((p) => p.found).map((p) => p.t).sort((a, b) => a - b);
    const m = times.length;
    const median = m === 0 ? null : m % 2 ? times[(m - 1) / 2] : (times[m / 2 - 1] + times[m / 2]) / 2;
    return { found: m, total: c.people.length, median, people, tracks, steps, duration: Math.max(...tracks.map((t) => t.ts[t.ts.length - 1])) };
}

export function clock(s) {
    if (s === null || s === undefined) return '-';
    const t = Math.round(s);
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

// ---------- the three ready-made moves ----------

export function presets(c) {
    const sig = [c.signal.x, c.signal.y];
    return {
        trails: { drones: [
            { plan: 'trail', trail: 'A', offset: 0 }, { plan: 'trail', trail: 'B', offset: 0 }, { plan: 'trail', trail: 'C', offset: 0 },
            { plan: 'trail', trail: 'B', offset: 160 }, { plan: 'trail', trail: 'B', offset: -160 }
        ] },
        spiral: { drones: [0, 72, 144, 216, 288].map((turn) => ({ plan: 'spiral', center: sig, gap: 650, turn })) },
        rows: { drones: [0, 1, 2, 3, 4].map((k) => ({ plan: 'rows', area: [k * 1200, 0, (k + 1) * 1200, H], gap: 300, dir: 'ns' })) }
    };
}

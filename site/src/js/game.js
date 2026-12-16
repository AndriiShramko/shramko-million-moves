// Find Me on the page: draws today's case, plays moves, reads the paste box.
import { makeCase, presets, simulate, validateMove, readMove, fillPrompt, summarize, caseFacts, clock, utcDay, W, H, COLS, ROWS, CELL } from '../sim/findme.mjs';

const $ = (id) => document.getElementById(id);
const SPEEDUP = 100;                       // 20 minutes in 12 seconds
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
const PASTE_KEY = 'mm.paste';

export function initGame(data, { track, copyText }) {
    const G = data.game;
    const canvas = $('fm-map');
    const ctx = canvas.getContext('2d');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const day = utcDay(Date.now());
    const c = makeCase(day);
    const P = presets(c);
    const scores = {};
    for (const k of Object.keys(P)) scores[k] = simulate(c, validateMove(P[k], c).move);
    const bestPreset = Math.max(...Object.values(scores).map((r) => r.found));
    const facts = caseFacts(c);

    $('fm-case').textContent = fill(G.case, { date: day });
    $('fm-text').textContent = fill(G.textAlt, facts);
    const prompt = fillPrompt(data.findPrompt, c);
    $('fm-prompt').textContent = prompt;
    $('fm-chatgpt').href = data.links.chatgpt + encodeURIComponent(prompt);
    $('fm-claude').href = data.links.claude + encodeURIComponent(prompt);

    // ---------- drawing ----------
    let base = null, cw = 0, ch = 0, dpr = 1;
    const sx = (x) => (x / W) * cw, sy = (y) => (1 - y / H) * ch;

    function terrain() {
        const img = new ImageData(COLS, ROWS);
        const w = COLS + 1;
        for (let j = 0; j < ROWS; j++) {
            for (let i = 0; i < COLS; i++) {
                const h = c.heights[j * w + i], hx = c.heights[j * w + i + 1], hy = c.heights[(j + 1) * w + i];
                const shade = Math.max(-1, Math.min(1, ((h - hx) - (hy - h)) / 60));
                const t = (h - 700) / 1700;
                const forest = c.forest[j * COLS + i];
                let r = 14 + t * 18, g = 20 + t * 20, b = 17 + t * 16;
                if (forest) { r = 22; g = 46 + t * 10; b = 31; }
                const k = 1 + shade * 0.35;
                const o = ((ROWS - 1 - j) * COLS + i) * 4;
                img.data[o] = r * k; img.data[o + 1] = g * k; img.data[o + 2] = b * k; img.data[o + 3] = 255;
            }
        }
        return img;
    }
    const terrainImg = terrain();

    function contours(g) {
        const w = COLS + 1;
        const hAt = (i, j) => c.heights[j * w + i];
        const px = (i) => (i * CELL / W) * cw, py = (j) => (1 - (j * CELL) / H) * ch;
        for (let L = 800; L < 2400; L += 100) {
            const major = L % 500 === 0;
            g.strokeStyle = major ? 'rgba(150,180,160,.42)' : 'rgba(120,150,130,.2)';
            g.lineWidth = (major ? 1.3 : .8) * dpr;
            g.beginPath();
            for (let j = 0; j < ROWS; j++) {
                for (let i = 0; i < COLS; i++) {
                    const a = hAt(i, j), b = hAt(i + 1, j), d = hAt(i, j + 1), e = hAt(i + 1, j + 1);
                    const pts = [];
                    const edge = (h1, h2, x1, y1, x2, y2) => {
                        if ((h1 < L) !== (h2 < L)) { const t = (L - h1) / (h2 - h1); pts.push([px(x1 + (x2 - x1) * t), py(y1 + (y2 - y1) * t)]); }
                    };
                    edge(a, b, i, j, i + 1, j); edge(b, e, i + 1, j, i + 1, j + 1); edge(d, e, i, j + 1, i + 1, j + 1); edge(a, d, i, j, i, j + 1);
                    if (pts.length >= 2) { g.moveTo(pts[0][0], pts[0][1]); g.lineTo(pts[1][0], pts[1][1]); }
                    if (pts.length === 4) { g.moveTo(pts[2][0], pts[2][1]); g.lineTo(pts[3][0], pts[3][1]); }
                }
            }
            g.stroke();
        }
    }

    function drawBase() {
        const off = document.createElement('canvas');
        off.width = cw; off.height = ch;
        const g = off.getContext('2d');
        const tmp = document.createElement('canvas');
        tmp.width = COLS; tmp.height = ROWS;
        tmp.getContext('2d').putImageData(terrainImg, 0, 0);
        g.imageSmoothingEnabled = true;
        g.drawImage(tmp, 0, 0, cw, ch);
        contours(g);
        // grid ticks every km
        g.fillStyle = 'rgba(200,210,190,.45)';
        g.font = `${10 * dpr}px ui-monospace, Consolas, monospace`;
        for (let k = 1; k < 6; k++) g.fillRect(sx(k * 1000), ch - 6 * dpr, 1 * dpr, 6 * dpr);
        for (let k = 1; k < 4; k++) g.fillRect(0, sy(k * 1000), 6 * dpr, 1 * dpr);
        g.fillText('1 km', sx(1000) + 3 * dpr, ch - 8 * dpr);
        // trails
        g.setLineDash([5 * dpr, 4 * dpr]);
        g.strokeStyle = 'rgba(232,214,170,.8)';
        g.lineWidth = 1.6 * dpr;
        for (const t of c.trails) {
            g.beginPath();
            t.pts.forEach((p, i) => (i ? g.lineTo(sx(p[0]), sy(p[1])) : g.moveTo(sx(p[0]), sy(p[1]))));
            g.stroke();
        }
        g.setLineDash([]);
        g.font = `600 ${12 * dpr}px 'IBM Plex Sans', system-ui, sans-serif`;
        for (const t of c.trails) {
            const e = t.pts[t.pts.length - 1];
            g.fillStyle = 'rgba(10,14,12,.85)';
            g.fillRect(sx(e[0]) - 8 * dpr, sy(e[1]) - 9 * dpr, 16 * dpr, 18 * dpr);
            g.fillStyle = '#e8d6aa';
            g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillText(t.id, sx(e[0]), sy(e[1]) + dpr);
        }
        // signal
        const r = (c.signal.r / W) * cw;
        g.fillStyle = 'rgba(255,91,31,.08)';
        g.beginPath(); g.arc(sx(c.signal.x), sy(c.signal.y), r, 0, Math.PI * 2); g.fill();
        g.setLineDash([4 * dpr, 4 * dpr]); g.strokeStyle = '#ff5b1f'; g.lineWidth = 1.5 * dpr; g.stroke(); g.setLineDash([]);
        g.fillStyle = '#ff5b1f';
        g.beginPath(); g.arc(sx(c.signal.x), sy(c.signal.y), 3 * dpr, 0, Math.PI * 2); g.fill();
        // base
        g.fillStyle = '#ece6d6';
        g.fillRect(sx(c.base[0]) - 5 * dpr, sy(c.base[1]) - 5 * dpr, 10 * dpr, 10 * dpr);
        base = off;
    }

    function resize() {
        const rect = canvas.getBoundingClientRect();
        dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = Math.max(1, Math.round(rect.width * dpr)), h = Math.max(1, Math.round(rect.height * dpr));
        if (w === cw && h === ch) return;
        canvas.width = cw = w; canvas.height = ch = h;
        drawBase();
        frame(state.t);
    }

    // ---------- playback ----------
    const state = { res: null, name: '', own: false, t: 0, start: 0, raf: 0, playing: false, finished: false };

    function frame(t) {
        if (!base) return;
        ctx.drawImage(base, 0, 0);
        const res = state.res;
        if (!res) return;
        let found = 0;
        res.tracks.forEach((tr) => {
            let n = 0;
            while (n < tr.ts.length && tr.ts[n] <= t) n++;
            if (n < 1) return;
            ctx.strokeStyle = 'rgba(143,215,255,.55)';
            ctx.lineWidth = 1.4 * dpr;
            ctx.beginPath();
            for (let k = 0; k < n; k++) (k ? ctx.lineTo(sx(tr.xs[k]), sy(tr.ys[k])) : ctx.moveTo(sx(tr.xs[k]), sy(tr.ys[k])));
            ctx.stroke();
            if (n < tr.ts.length) {
                const x = sx(tr.xs[n - 1]), y = sy(tr.ys[n - 1]);
                ctx.fillStyle = 'rgba(143,215,255,.16)';
                ctx.beginPath(); ctx.arc(x, y, (70 / W) * cw * 1.4, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#bfe9ff';
                ctx.beginPath(); ctx.arc(x, y, 3.4 * dpr, 0, Math.PI * 2); ctx.fill();
            }
        });
        const done = state.finished;
        res.people.forEach((p, i) => {
            const q = c.people[i];
            const x = sx(q.x), y = sy(q.y);
            if (p.found && p.t <= t) {
                found++;
                ctx.strokeStyle = '#ff5b1f'; ctx.lineWidth = 2 * dpr;
                ctx.beginPath(); ctx.arc(x, y, 6 * dpr, 0, Math.PI * 2); ctx.stroke();
                ctx.fillStyle = '#ff5b1f';
                ctx.beginPath(); ctx.arc(x, y, 2.2 * dpr, 0, Math.PI * 2); ctx.fill();
            } else if (done) {
                ctx.strokeStyle = 'rgba(236,230,214,.55)'; ctx.lineWidth = 1 * dpr;
                ctx.beginPath(); ctx.arc(x, y, 3.5 * dpr, 0, Math.PI * 2); ctx.stroke();
            }
        });
        $('fm-clock').textContent = fill(G.clock, { t: clock(Math.min(t, 1200)) });
        $('fm-found').textContent = fill(G.liveFound, { n: found });
        $('fm-progress').style.width = `${Math.min(100, (t / Math.max(1, res.duration)) * 100)}%`;
    }

    function tick(now) {
        if (!state.playing) return;
        state.t = ((now - state.start) / 1000) * SPEEDUP;
        if (state.t >= state.res.duration) { finish(); return; }
        frame(state.t);
        state.raf = requestAnimationFrame(tick);
    }

    function play(res, name, own) {
        cancelAnimationFrame(state.raf);
        Object.assign(state, { res, name, own, t: 0, finished: false, playing: true });
        $('fm-flying').textContent = fill(G.flying, { name });
        $('fm-result').hidden = true;
        $('fm-play').hidden = true;
        $('fm-skip').disabled = false;
        $('fm-replay').disabled = false;
        if (reduce.matches) { finish(); return; }
        state.start = performance.now();
        state.raf = requestAnimationFrame(tick);
    }

    function finish() {
        cancelAnimationFrame(state.raf);
        state.playing = false;
        state.finished = true;
        state.t = state.res.duration;
        frame(state.t);
        $('fm-skip').disabled = true;
        showResult();
    }

    const presetName = (k) => G.presets[k].name;
    function showResult() {
        const r = state.res;
        const med = r.median === null ? G.none : clock(r.median);
        $('fm-r-found').textContent = String(r.found);
        $('fm-r-median').textContent = med;
        document.querySelectorAll('[data-score]').forEach((el) => { el.textContent = String(scores[el.dataset.score].found); });
        const list = Object.keys(scores).map((k) => `${presetName(k)}: ${scores[k].found}`).join(' · ');
        let line;
        if (!state.own) line = fill(G.isPreset, { n: bestPreset });
        else {
            const beat = Object.values(scores).filter((s) => r.found > s.found).length;
            const bestK = Object.keys(scores).find((k) => scores[k].found === bestPreset);
            line = beat === 3 ? G.beatAll : beat > 0 ? fill(G.beatSome, { k: beat }) : fill(G.beatNone, { best: presetName(bestK), n: bestPreset });
        }
        $('fm-r-compare').textContent = `${G.compareHead} ${list}. ${line}`;
        $('fm-result').hidden = false;
        $('fm-live').textContent = fill(G.doneLive, { found: r.found, median: med });
        canvas.setAttribute('aria-label', fill(G.mapLabel, { found: r.found }));
    }

    $('fm-skip').addEventListener('click', () => { if (state.playing) finish(); });
    $('fm-replay').addEventListener('click', () => { if (state.res) play(state.res, state.name, state.own); });

    const pressed = (k) => document.querySelectorAll('.preset').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.preset === k)));
    document.querySelectorAll('.preset').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.preset;
        pressed(k);
        track('demo_play', 'find-me');
        play(scores[k], presetName(k), false);
    }));
    $('fm-play').addEventListener('click', () => {
        pressed('spiral');
        track('demo_play', 'find-me');
        const res = scores.spiral;
        cancelAnimationFrame(state.raf);
        Object.assign(state, { res, name: presetName('spiral'), own: false, t: 0, finished: false, playing: true, start: performance.now() });
        $('fm-play').hidden = true;
        $('fm-flying').textContent = fill(G.flying, { name: state.name });
        $('fm-skip').disabled = false; $('fm-replay').disabled = false;
        state.raf = requestAnimationFrame(tick);   // the visitor asked for motion
    });

    // ---------- own AI ----------
    const own = $('fm-own'), panel = $('fm-own-panel');
    own.addEventListener('click', () => {
        const open = panel.hidden;
        panel.hidden = !open;
        own.setAttribute('aria-expanded', String(open));
    });
    $('fm-copy').addEventListener('click', async (e) => {
        const b = e.currentTarget;
        const ok = await copyText(prompt);
        track('prompt_copy', 'find-me');
        const old = b.textContent;
        b.textContent = ok ? G.copied : old;
        if (!ok) { status([[G.copyFail, 'bad']]); $('fm-prompt').closest('details').open = true; }
        setTimeout(() => { b.textContent = old; }, 1800);
    });
    const paste = $('fm-paste');
    try { paste.value = localStorage.getItem(PASTE_KEY) ?? ''; } catch { /* storage off */ }
    if (paste.value) { panel.hidden = false; own.setAttribute('aria-expanded', 'true'); }
    let saveT = 0;
    paste.addEventListener('input', () => {
        clearTimeout(saveT);
        saveT = setTimeout(() => { try { localStorage.setItem(PASTE_KEY, paste.value.slice(0, 20000)); } catch { /* full or off */ } }, 300);
    });

    function status(lines, list) {
        const box = $('fm-status');
        box.replaceChildren();
        for (const [text, cls] of lines) { const p = document.createElement('p'); p.textContent = text; p.className = cls; p.style.margin = '0 0 4px'; box.append(p); }
        if (list && list.length) {
            const ul = document.createElement('ul');
            for (const e of list) { const li = document.createElement('li'); li.textContent = e; ul.append(li); }
            box.append(ul);
        }
    }

    $('fm-run').addEventListener('click', () => {
        try { localStorage.setItem(PASTE_KEY, paste.value.slice(0, 20000)); } catch { /* ignore */ }
        const r = readMove(paste.value, c);
        if (r.stage === 'read') { status([[G.errors[r.code] ?? G.errors.no_json, 'bad']]); return; }
        if (!r.ok) { status([[G.fixIntro, 'bad']], r.errors); return; }
        const res = simulate(c, r.move);
        const lines = [[fill(G.understood, { summary: summarize(r.move) }), 'ok']];
        for (const n of r.notes) lines.push([n, 'small']);
        res.tracks.forEach((t, i) => { if (!t.routeDone && i < r.move.drones.length && r.move.drones[i].plan !== 'stay') lines.push([fill(G.battery, { n: i + 1 }), 'small']); });
        status(lines);
        pressed(null);
        track('demo_play', 'find-me');
        play(res, G.yourMove, true);
        if (!reduce.matches) $('fm-map').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });

    $('fm-copy-result').addEventListener('click', async (e) => {
        const b = e.currentTarget, r = state.res;
        if (!r) return;
        const text = fill(G.resultText, { date: day, found: r.found, median: r.median === null ? '-' : clock(r.median), best: bestPreset, url: `${data.site}/${data.lang}/` });
        const ok = await copyText(text);
        const old = b.textContent;
        b.textContent = ok ? G.copied : G.copyFail;
        setTimeout(() => { b.textContent = old; }, 1800);
    });

    // ---------- start ----------
    new ResizeObserver(resize).observe(canvas);
    resize();
    if (reduce.matches) {
        $('fm-play').hidden = false;
        $('fm-flying').textContent = G.stillNote;
    } else {
        setTimeout(() => { if (!state.res) { pressed('spiral'); play(scores.spiral, presetName('spiral'), false); } }, 400);
    }
}

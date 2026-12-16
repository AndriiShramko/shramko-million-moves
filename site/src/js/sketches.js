// Small looping sketches of the eight ideas. Own canvas code, no library.
// They run only while visible; with reduced motion they show a still frame until "Play".
const HOT = '#ff5b1f', INK = '#ece6d6', MUTED = '#8f998c', TOPO = 'rgba(120,150,130,.35)', SKY = '#8fd7ff';
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
function rnd(seed) { let a = seed; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }

const S = {};

S['find-me'] = {
    draw(g, w, h, t) {
        const cx = w * 0.52, cy = h * 0.5;
        g.strokeStyle = TOPO; g.lineWidth = 1;
        for (let k = 1; k < 9; k++) {
            g.beginPath();
            for (let a = 0; a <= TAU + 0.01; a += 0.1) {
                const r = k * 17 + Math.sin(a * 3 + k) * 6 + Math.cos(a * 2 - k * .5) * 5;
                const x = w * 0.35 + Math.cos(a) * r * 1.4, y = h * 0.42 + Math.sin(a) * r;
                a ? g.lineTo(x, y) : g.moveTo(x, y);
            }
            g.stroke();
        }
        const T = (t % 9) / 7.5, th = Math.min(T, 1) * 6 * Math.PI;
        g.strokeStyle = 'rgba(143,215,255,.6)'; g.lineWidth = 1.5; g.beginPath();
        let px = cx, py = cy;
        for (let a = 0; a <= th; a += 0.05) { px = cx + Math.cos(a) * a * 6; py = cy + Math.sin(a) * a * 6 * 0.8; a ? g.lineTo(px, py) : g.moveTo(px, py); }
        g.stroke();
        g.fillStyle = 'rgba(143,215,255,.15)'; g.beginPath(); g.arc(px, py, 16, 0, TAU); g.fill();
        g.fillStyle = '#bfe9ff'; g.beginPath(); g.arc(px, py, 4, 0, TAU); g.fill();
        g.setLineDash([4, 4]); g.strokeStyle = HOT; g.beginPath(); g.arc(cx, cy, 50, 0, TAU); g.stroke(); g.setLineDash([]);
        const people = [[0.9, 30], [2.6, 70], [4.4, 105], [5.6, 25]];
        for (const [a, r] of people) {
            const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.8;
            const seen = th > a + 2 * Math.PI * Math.floor(r / 38);
            g.strokeStyle = seen ? HOT : 'rgba(236,230,214,.25)'; g.lineWidth = 2;
            g.beginPath(); g.arc(x, y, seen ? 7 : 3, 0, TAU); g.stroke();
        }
        g.fillStyle = INK; g.fillRect(cx - 4, h - 22, 8, 8);
    }
};

S['where-was-this'] = {
    draw(g, w, h, t) {
        const T = t % 10;
        // board
        g.fillStyle = '#1a1712'; g.fillRect(14, 14, w * 0.5, h - 28);
        // a drawn "old photo": hills, a tram, a sign (no real photograph)
        const px = 34, py = 34, pw = w * 0.5 - 40, ph = h * 0.48;
        g.fillStyle = '#c9b48d'; g.fillRect(px - 6, py - 6, pw + 12, ph + 12);
        g.fillStyle = '#6d5a3e'; g.fillRect(px, py, pw, ph);
        g.fillStyle = '#86704f'; g.beginPath(); g.moveTo(px, py + ph * .55);
        for (let x = 0; x <= pw; x += 8) g.lineTo(px + x, py + ph * .55 - Math.sin(x / 30) * 14 - Math.sin(x / 11) * 4);
        g.lineTo(px + pw, py + ph); g.lineTo(px, py + ph); g.fill();
        g.fillStyle = '#3e3223'; g.fillRect(px + pw * .1, py + ph * .2, pw * .32, ph * .62);
        g.fillStyle = '#d8c7a2'; g.fillRect(px + pw * .13, py + ph * .25, pw * .26, ph * .1);
        g.fillStyle = '#4d3f2c'; g.fillRect(px + pw * .5, py + ph * .62, pw * .42, ph * .22);
        g.fillStyle = '#d8c7a2'; for (let k = 0; k < 4; k++) g.fillRect(px + pw * (.53 + k * .095), py + ph * .66, pw * .06, ph * .07);
        // clues get pinned
        const clues = [[px + pw * .26, py + ph * .3, 30, h - 70], [px + pw * .7, py + ph * .72, 110, h - 54], [px + pw * .85, py + ph * .4, 190, h - 74]];
        clues.forEach(([x, y, cx2, cy2], i) => {
            const on = ease((T - 1 - i * 1.6) / 0.6);
            if (on <= 0) return;
            g.strokeStyle = `rgba(255,91,31,${0.8 * on})`; g.lineWidth = 1.5;
            g.beginPath(); g.moveTo(x, y); g.lineTo(lerp(x, cx2 + 30, on), lerp(y, cy2, on)); g.stroke();
            g.fillStyle = '#e9dfc8'; g.globalAlpha = on; g.fillRect(cx2, cy2 - 10, 60, 30); g.globalAlpha = 1;
            g.fillStyle = HOT; g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill();
            g.fillStyle = '#6d5a3e'; for (let l = 0; l < 3; l++) g.fillRect(cx2 + 6, cy2 - 4 + l * 7, 40 - l * 9, 3);
        });
        // map with a shrinking circle
        const mx = w * 0.56, my = 14, mw = w * 0.44 - 14, mh = h - 28;
        g.fillStyle = '#101814'; g.fillRect(mx, my, mw, mh);
        g.strokeStyle = TOPO; g.lineWidth = 1;
        g.beginPath(); g.moveTo(mx, my + mh * .3);
        for (let x = 0; x <= mw; x += 6) g.lineTo(mx + x, my + mh * .3 + Math.sin(x / 17) * 9 + Math.sin(x / 5) * 2);
        g.stroke();
        g.strokeStyle = 'rgba(232,214,170,.35)';
        g.beginPath(); g.moveTo(mx + mw * .1, my + mh); g.lineTo(mx + mw * .55, my + mh * .45); g.lineTo(mx + mw, my + mh * .6); g.stroke();
        const ax = mx + mw * .58, ay = my + mh * .55;
        const shrink = ease((T - 1) / 6.5);
        const r = lerp(mw * .48, 10, shrink);
        const ox = lerp(mx + mw * .4, ax, shrink), oy = lerp(my + mh * .4, ay, shrink);
        g.setLineDash([5, 4]); g.strokeStyle = HOT; g.lineWidth = 2; g.beginPath(); g.arc(ox, oy, r, 0, TAU); g.stroke(); g.setLineDash([]);
        if (T > 8) {
            g.fillStyle = HOT; g.beginPath(); g.arc(ax, ay, 4, 0, TAU); g.fill();
            g.font = "600 14px 'IBM Plex Sans', system-ui, sans-serif"; g.fillStyle = INK; g.textAlign = 'center';
            g.fillText('41 km', ax, ay - 16);
        }
    }
};

S['fly-my-city'] = {
    draw(g, w, h, t) {
        const r = rnd(7);
        g.fillStyle = '#121a16';
        for (let x = 0; x < w; x += 26 + r() * 20) { const bh = 50 + r() * 150; g.fillRect(x, h - bh, 22 + r() * 18, bh); }
        g.fillStyle = 'rgba(255,214,150,.18)';
        const r2 = rnd(3);
        for (let k = 0; k < 70; k++) g.fillRect(r2() * w, h - r2() * 180, 3, 4);
        const pts = [[20, h - 40], [120, h - 120], [220, h - 70], [320, h - 150], [440, h - 90]];
        const gates = pts.slice(1);
        const T = (t % 6) / 5;
        const at = (u) => { const s = u * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(s)), f = s - i; const a = pts[i], b = pts[i + 1]; return [lerp(a[0], b[0], ease(f)), lerp(a[1], b[1], f) - Math.sin(f * Math.PI) * 18]; };
        gates.forEach(([x, y], i) => {
            const passed = T * (pts.length - 1) >= i + 1;
            g.strokeStyle = passed ? HOT : 'rgba(255,91,31,.45)'; g.lineWidth = 3;
            g.strokeRect(x - 16, y - 20, 32, 40);
        });
        g.strokeStyle = 'rgba(143,215,255,.5)'; g.lineWidth = 2; g.beginPath();
        for (let u = 0; u <= Math.min(T, 1); u += 0.01) { const [x, y] = at(u); u ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.stroke();
        const [dx, dy] = at(Math.min(T, 1));
        g.fillStyle = '#bfe9ff'; g.beginPath(); g.arc(dx, dy, 5, 0, TAU); g.fill();
    }
};

S['no-steps'] = {
    draw(g, w, h, t) {
        const tile = 120, off = (t * 60) % tile, ground = h * 0.72;
        g.font = "600 12px ui-monospace, Consolas, monospace";
        for (let k = -1; k < w / tile + 2; k++) {
            const x = k * tile - off, n = Math.floor((t * 60) / tile) + k + 1;
            const ramp = n % 3 === 0;
            g.fillStyle = n % 2 ? '#18211c' : '#141c18';
            g.fillRect(x, ground, tile, h - ground);
            g.strokeStyle = 'rgba(236,230,214,.18)'; g.strokeRect(x, ground, tile, h - ground);
            g.fillStyle = MUTED; g.fillText('#' + n, x + 8, h - 12);
            if (ramp) {
                g.fillStyle = '#2b3a31'; g.fillRect(x + tile * .55, ground - 30, tile * .45, 30);
                g.fillStyle = HOT; g.beginPath(); g.moveTo(x + tile * .1, ground); g.lineTo(x + tile * .55, ground - 30); g.lineTo(x + tile * .55, ground); g.fill();
            }
        }
        // the wheel stays in place, the street moves
        const wx = w * 0.4;
        let y = ground;
        for (let k = -1; k < w / tile + 2; k++) {
            const x = k * tile - off, n = Math.floor((t * 60) / tile) + k + 1;
            if (n % 3 !== 0) continue;
            const a = x + tile * .1, b = x + tile * .55, c = x + tile;
            if (wx >= a && wx <= b) y = ground - ((wx - a) / (b - a)) * 30;
            else if (wx > b && wx <= c) y = ground - 30;
        }
        const R = 22;
        g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.arc(wx, y - R, R, 0, TAU); g.stroke();
        g.lineWidth = 2;
        for (let k = 0; k < 4; k++) { const a = t * 2.7 + k * Math.PI / 2; g.beginPath(); g.moveTo(wx, y - R); g.lineTo(wx + Math.cos(a) * R, y - R + Math.sin(a) * R); g.stroke(); }
    }
};

S['one-button'] = {
    init() { return { pad: 0.5, dir: 1, speed: 0.45, frogX: 0.15, jump: -1, from: 0.15, to: 0.15, ok: 0, miss: 0, splash: -1, last: 0 }; },
    press(s, t) {
        if (s.jump >= 0) return;
        s.jump = t; s.from = s.frogX; s.to = 0.72;
    },
    draw(g, w, h, t, s) {
        const dt = Math.min(0.05, t - (s.last || t)); s.last = t;
        s.pad += s.dir * s.speed * dt * 0.6;
        if (s.pad > 0.9) { s.pad = 0.9; s.dir = -1; }
        if (s.pad < 0.45) { s.pad = 0.45; s.dir = 1; }
        g.fillStyle = '#0d1c1a'; g.fillRect(0, 0, w, h);
        g.strokeStyle = 'rgba(143,215,255,.12)';
        for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(w * (.2 + k * .15), h * (.3 + (k % 3) * .2), 20 + ((t * 20 + k * 13) % 40), 0, TAU); g.stroke(); }
        const py = h * 0.62;
        g.fillStyle = '#2f6b40'; g.beginPath(); g.ellipse(w * 0.15, py, 46, 18, 0, 0, TAU); g.fill();
        g.fillStyle = '#3f8a52'; g.beginPath(); g.ellipse(w * s.pad, py, 52, 20, 0, 0, TAU); g.fill();
        let fx = s.frogX, fy = py - 14;
        if (s.jump >= 0) {
            const u = (t - s.jump) / 0.55;
            if (u >= 1) {
                const hit = Math.abs(w * s.pad - w * s.to) < 52;
                if (hit) { s.ok++; } else { s.miss++; s.speed = Math.max(0.12, s.speed * 0.8); s.splash = t; }
                s.jump = -1; s.frogX = 0.15;
            } else { fx = lerp(s.from, s.to, u); fy = py - 14 - Math.sin(u * Math.PI) * 70; }
        }
        if (s.splash >= 0 && t - s.splash < 0.6) {
            g.strokeStyle = 'rgba(191,233,255,.7)'; g.lineWidth = 2;
            g.beginPath(); g.arc(w * 0.72, py, (t - s.splash) * 80, 0, TAU); g.stroke();
        }
        g.fillStyle = '#a7d65a'; g.beginPath(); g.ellipse(w * fx, fy, 16, 12, 0, 0, TAU); g.fill();
        g.fillStyle = '#10140f'; g.beginPath(); g.arc(w * fx - 6, fy - 8, 3, 0, TAU); g.arc(w * fx + 6, fy - 8, 3, 0, TAU); g.fill();
        g.font = "700 18px 'Unbounded', system-ui, sans-serif"; g.textAlign = 'right';
        g.fillStyle = HOT; g.fillText(`✓ ${s.ok}`, w - 70, 34);
        g.fillStyle = MUTED; g.fillText(`✗ ${s.miss}`, w - 16, 34);
        g.textAlign = 'left';
    }
};

S['everyone-home'] = {
    init() {
        const r = rnd(11), dots = [];
        for (let k = 0; k < 320; k++) dots.push({ x: 120 + r() * 240, y: 70 + r() * 160, v: 0.6 + r() * 0.6 });
        return { dots, r, t0: 0 };
    },
    draw(g, w, h, t, s) {
        const doors = [[100, 110], [100, 190], [380, 110], [380, 190]];
        g.strokeStyle = 'rgba(236,230,214,.5)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(100, 50); g.lineTo(380, 50); g.lineTo(380, 95); g.moveTo(380, 125); g.lineTo(380, 175); g.moveTo(380, 205); g.lineTo(380, 250); g.lineTo(100, 250); g.lineTo(100, 205); g.moveTo(100, 175); g.lineTo(100, 125); g.moveTo(100, 95); g.lineTo(100, 50); g.stroke();
        g.fillStyle = HOT; for (const [x, y] of doors) g.fillRect(x - 2, y - 14, 4, 28);
        let out = 0;
        for (const d of s.dots) {
            let best = doors[0], bd = 1e9;
            for (const p of doors) { const q = Math.hypot(p[0] - d.x, p[1] - d.y); if (q < bd) { bd = q; best = p; } }
            const inside = d.x > 100 && d.x < 380;
            const tx = inside ? best[0] : (d.x < 240 ? -40 : w + 40), ty = best[1];
            const dx = tx - d.x, dy = ty - d.y, L = Math.hypot(dx, dy) || 1;
            const crowd = bd < 40 ? 0.35 : 1;
            d.x += (dx / L) * d.v * crowd * 1.2; d.y += (dy / L) * d.v * crowd * 1.2 + (Math.sin(t * 3 + d.v * 9) * 0.3);
            if (inside) d.y = Math.max(56, Math.min(244, d.y));
            if (d.x < -20 || d.x > w + 20) out++;
            g.fillStyle = bd < 30 ? HOT : 'rgba(236,230,214,.75)';
            g.fillRect(d.x - 1.5, d.y - 1.5, 3, 3);
        }
        if (out >= s.dots.length - 2) Object.assign(s, S['everyone-home'].init());
    }
};

S['beat-the-record'] = {
    init() { return {}; },
    draw(g, w, h, t) {
        const sz = 190, x0 = (w - sz) / 2 - 60, y0 = h - sz - 26;
        g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(x0, y0, sz, sz);
        const r = rnd(5), n = 26, rad = 18;
        let k = 0;
        for (let row = 0; row < 6 && k < n; row++) {
            for (let col = 0; col < 5 && k < n; col++, k++) {
                const jx = Math.sin(t * 4 + k * 1.7) * 1.6, jy = Math.cos(t * 3.3 + k) * 1.6;
                const cx = x0 + rad + col * (sz - 2 * rad) / 4.4 + (row % 2) * 17 + jx, cy = y0 + rad + row * 31 + jy;
                g.strokeStyle = k === Math.floor(t * 2) % n ? HOT : 'rgba(143,215,255,.6)';
                g.beginPath(); g.arc(Math.min(cx, x0 + sz - rad), cy, rad - 3 + r() * 0.5, 0, TAU); g.stroke();
            }
        }
        // the boss and its health: the gap to the best known result
        const bx = x0 + sz + 40, by = y0;
        g.fillStyle = '#20140f'; g.fillRect(bx, by, 150, 130);
        g.fillStyle = HOT;
        g.beginPath(); g.moveTo(bx + 30, by + 110); g.lineTo(bx + 75, by + 20); g.lineTo(bx + 120, by + 110); g.closePath(); g.fill();
        g.fillStyle = '#20140f'; g.fillRect(bx + 58, by + 70, 8, 8); g.fillRect(bx + 84, by + 70, 8, 8);
        const hp = 0.62 - ((t % 8) / 8) * 0.04;
        g.strokeStyle = MUTED; g.strokeRect(bx, by + 150, 150, 12);
        g.fillStyle = HOT; g.fillRect(bx + 1, by + 151, 148 * hp, 10);
        if ((t % 2) < 0.15) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(bx - 3, by - 3, 156, 136); }
    }
};

S['does-it-add-up'] = {
    draw(g, w, h, t) {
        const cyc = Math.floor(t / 6) % 2, T = (t % 6) / 4;
        const L = 60, R = w - 60, theirs = 0.68, yours = cyc === 0 ? 0.67 : 0.49;
        const v = lerp(0.15, yours, ease(T));
        const bar = (y, val, fillIt) => {
            g.fillStyle = '#18211c'; g.fillRect(L, y, R - L, 34);
            if (fillIt) { g.fillStyle = 'rgba(143,215,255,.7)'; g.fillRect(L, y, (R - L) * val, 34); }
            else { g.strokeStyle = HOT; g.lineWidth = 3; g.strokeRect(L, y, (R - L) * val, 34); }
        };
        bar(h * 0.28, theirs, false);
        bar(h * 0.55, v, true);
        g.setLineDash([4, 4]); g.strokeStyle = 'rgba(236,230,214,.5)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(L + (R - L) * theirs, h * 0.2); g.lineTo(L + (R - L) * theirs, h * 0.8); g.stroke(); g.setLineDash([]);
        // allowed error, written down before the start
        g.fillStyle = 'rgba(255,91,31,.12)'; g.fillRect(L + (R - L) * (theirs - 0.03), h * 0.2, (R - L) * 0.06, h * 0.6);
        if (T >= 1) {
            const match = Math.abs(yours - theirs) <= 0.03;
            g.font = "700 26px 'Unbounded', system-ui, sans-serif"; g.textAlign = 'center';
            g.fillStyle = match ? '#9fd3a8' : MUTED;
            g.fillText(match ? '=' : '≠', w / 2, h * 0.92);
        }
    }
};

export function initSketches({ onPlay, labels }) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const items = [];
    document.querySelectorAll('[data-sketch]').forEach((el) => {
        const id = el.dataset.sketch, def = S[id];
        if (!def) return;
        const canvas = el.querySelector('canvas');
        const g = canvas.getContext('2d');
        const toggle = document.querySelector(`.sketch-toggle[data-for="${id}"]`);
        const it = { id, el, canvas, g, def, s: def.init ? def.init() : {}, visible: false, running: !reduce, t: reduce ? 3 : 0, last: 0, played: false, toggle };
        items.push(it);
        const size = () => {
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            const r = canvas.getBoundingClientRect();
            canvas.width = Math.max(1, Math.round(r.width * dpr)); canvas.height = Math.max(1, Math.round(r.height * dpr));
            draw(it);
        };
        new ResizeObserver(size).observe(canvas);
        const label = () => { toggle.textContent = it.running ? labels.pause : labels.play; };
        label();
        toggle.addEventListener('click', () => {
            it.running = !it.running; label();
            if (it.running && !it.played) { it.played = true; onPlay(id); }
            loop();
        });
        if (def.press) {
            el.addEventListener('click', () => {
                if (!it.running) { it.running = true; label(); }
                if (!it.played) { it.played = true; onPlay(id); }
                def.press(it.s, it.t);
                loop();
            });
        }
    });
    function draw(it) {
        const { g, canvas } = it;
        const sx = canvas.width / 480, sy = canvas.height / 300;
        g.setTransform(sx, 0, 0, sy, 0, 0);
        g.clearRect(0, 0, 480, 300);
        g.fillStyle = '#0a0f0c'; g.fillRect(0, 0, 480, 300);
        it.def.draw(g, 480, 300, it.t, it.s);
    }
    let raf = 0;
    function frame(now) {
        raf = 0;
        let any = false;
        for (const it of items) {
            if (!it.visible || !it.running) { it.last = 0; continue; }
            any = true;
            const dt = it.last ? Math.min(0.05, (now - it.last) / 1000) : 0;
            it.last = now; it.t += dt;
            draw(it);
        }
        if (any) raf = requestAnimationFrame(frame);
    }
    function loop() { if (!raf) raf = requestAnimationFrame(frame); }
    const io = new IntersectionObserver((es) => {
        for (const e of es) { const it = items.find((x) => x.el === e.target); if (it) it.visible = e.isIntersecting; }
        loop();
    }, { rootMargin: '80px' });
    items.forEach((it) => io.observe(it.el));
}

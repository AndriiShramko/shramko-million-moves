// How the race of a player looks: the road, the channel with its buoys or the tunnel of rings, the start with its name, the coins, and what one rides there. What the course is,
// course.js builds from the data of the move; how one drives there, race.js says. Everything of one course hangs in one group that is counted in the size of its vehicles.
(function () {
  'use strict';
  window.MMStage = function (app, tools) {
    const { T, scene, body } = app, W = window.MMRibbon, Course = window.MMCourse, { GAP, LEFT, RIGHT, CROSS } = W, { heap, quad, block, round, geo, col, lit, bright, tyre, PAINT, safe } = tools, LH = 12, FAR = 170, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), list = new Map(), at = (R, s, lat, up) => { const o = {}; R.at(s, lat, o); return [o.x, o.y + (up || 0), o.z]; };

    // ---------- what one rides. The nose looks to the north ----------
    const lift = (l, y, z = 0) => l.map((b) => [b[0], b[1] + y, b[2] + z, ...b.slice(3)]);
    const HULL = {
      offroad: (c, c2) => [[0, .58, 0, 1.2, .24, 2.1, c], [0, .42, 0, .8, .2, 1.8, '#23262e'], [0, .8, -.78, 1.02, .2, .6, c2], [0, .5, -1.12, 1.1, .2, .16, '#23262e'], ...[-.5, .5].flatMap((x) => [[x, .8, .8, .07, .95, .07, '#23262e'], [x, .8, -.32, .07, .95, .07, '#23262e'], [x * .7, 1.79, -.3, .2, .13, .1, '#fff3c0', 'glow']]), [0, 1.74, .24, 1.08, .06, 1.2, '#23262e'], [0, .72, 1.08, .62, .62, .16, '#17191e'], [0, .9, 1.17, .24, .24, .04, '#c9d3dd']],
      boat: (c, c2) => [[0, -.04, .2, 1.36, .5, 2.2, c], [0, .02, -1.1, 1, .46, .5, c], [0, .1, -1.5, .56, .4, .4, c], [0, .46, .2, 1.48, .1, 2.24, c2], [0, .48, -1.12, 1.1, .1, .52, c2], [0, .5, -1.56, .62, .1, .4, c2], [0, .56, -.6, 1.04, .36, .07, '#9fd8f5'], [0, .5, .62, .7, .34, .2, '#5b6673'], [0, .22, 1.42, .4, .7, .34, '#23262e'], [0, .9, 1.42, .5, .16, .44, c2]],
      ship: (c, c2) => [[0, .08, .1, .72, .56, 2.4, c], [0, .16, -1.36, .5, .4, .6, c], [0, .24, -1.8, .26, .22, .36, c2], [0, .62, -.35, .5, .28, .9, '#9fe3ff'], ...[-1, 1].flatMap((q) => [[q * .92, .22, .55, 1.14, .1, 1, c2], [q * 1.5, .06, .5, .12, .46, 1.3, c], [q * .26, .16, 1.36, .34, .36, .3, '#23262e']]), [0, .6, 1, .1, .66, .56, c2]],
      submarine: (c, c2) => [[0, -.1, 0, 1.12, 1, 2.2, c], [0, .02, -1.32, .8, .76, .5, c], [0, .06, 1.32, .7, .68, .5, c], [0, .9, -.1, .56, .44, .8, c2], [0, 1.3, -.3, .08, .5, .08, '#8b93a1'], [0, 1.74, -.4, .1, .1, .3, '#8b93a1'], ...[-.6, 0, .6].flatMap((z) => [-1, 1].map((q) => [q * .56, .26, z, .05, .28, .28, '#fff3c0', 'glow'])), [0, .5, -1.58, .34, .2, .05, '#fff3c0', 'glow'], [0, -.05, 1.62, .1, .9, .24, c2], [0, .36, 1.62, .94, .1, .24, c2]],
    }, SEAT = { offroad: [.52, .1], boat: [.12, -.14], ship: null, submarine: null }, SPACE = { ship: 1, submarine: 1 };
    // the boxes of a player, turned into something of the size of the usual vehicle
    function fit(look, space) { let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const q of look) { a = [Math.min(a[0], q[0] - q[3] / 2), Math.min(a[1], q[1]), Math.min(a[2], q[2] - q[5] / 2)]; b = [Math.max(b[0], q[0] + q[3] / 2), Math.max(b[1], q[1] + q[4]), Math.max(b[2], q[2] + q[5] / 2)]; } const k = Math.min(1.9 / Math.max(.05, b[0] - a[0]), 3.2 / Math.max(.05, b[2] - a[2]), 2.3 / Math.max(.05, b[1] - a[1])), h = (b[1] - a[1]) * k; return { k, x: -(a[0] + b[0]) / 2 * k, y: -a[1] * k + (space ? .35 - h / 2 : 0), z: -(a[2] + b[2]) / 2 * k, top: h + (space ? .35 - h / 2 : 0), back: (b[2] - a[2]) / 2 * k }; }
    const flame = () => flame.g || (flame.g = (() => { const h = heap(); for (const x of [-.26, .26]) { block(h, x, .22, .5, .2, .22, 1, 0, col('#ffb02e')); block(h, x, .27, .3, .11, .12, .7, 0, col('#fff3c0')); } return geo(h); })()), screw = () => screw.g || (screw.g = (() => { const h = heap(); block(h, 0, -.42, 0, .16, .84, .06, 0, col('#e9ecf1')); block(h, 0, -.08, 0, .84, .16, .06, 0, col('#c9d3dd')); return geo(h); })()), wake = () => wake.g || (wake.g = (() => { const h = heap(), c = col('#f4fdff'); for (const q of [-1, 1]) { quad(h, [q * .3, .05, 1.2], [q * .62, .05, 1.1], [q * 1.7, .05, 4.4], [q * 1.2, .05, 4.4], c); } quad(h, [-.24, .06, 1.5], [.24, .06, 1.5], [.42, .06, 3.2], [-.42, .06, 3.2], c); return geo(h); })());
    // no: the number of a virtual driver, undefined for a person, null: nobody sits in it. d: the race, its vehicle may have a look and a colour of its own
    function craft(d, color, no) {
      const robot = no !== null && no >= 0, who = robot ? PAINT[no % 8] : safe(color), space = SPACE[d.ride]; if (d.ride === 'car' && !d.look) return tools.kart(d.color && no !== undefined && !robot ? d.color : who, no);
      const g = new T.Group(), u = { ws: [], roll: 0, ride: d.ride }; let b = null; const paint = robot || !d.color ? who : d.color;
      if (d.look) { const f = fit(d.look, space), i = body(d.look, robot ? '#aeb8c4' : undefined); i.scale.setScalar(f.k); i.position.set(f.x, f.y, f.z); b = new T.Group(); b.add(i); if (no !== null) b.add(body([[0, f.top - .05, f.back - .2, .05, .8, .05, '#e9ecf1'], robot ? [0, f.top + .74, f.back - .2, .16, .16, .16, '#3fe0ff', 'glow'] : [.27, f.top + .42, f.back - .2, .5, .3, .04, who]])); } // a pennant says who it is
      else { const seat = SEAT[d.ride]; b = body([...HULL[d.ride](paint, robot ? '#3a4048' : '#fffdf7'), ...(no === null ? [] : seat ? lift(robot ? tools.robot : tools.person(who), ...seat) : robot ? [[0, .95, .3, .04, .3, .04, '#5b6673'], [0, 1.24, .3, .13, .13, .13, '#3fe0ff', 'glow']] : lift(tools.person(who).slice(3), -.06, -.4))]); }
      g.add(b); u.b = b; if (d.ride === 'offroad' && !d.look) u.ws = [[-.72, -.76], [.72, -.76], [-.72, .74], [.72, .74]].map(([x, z]) => { const m = new T.Mesh(tyre(), lit), t = new T.Group(); m.scale.set(.34, .42, .42); t.position.set(x, .42, z); t.add(m); g.add(t); return { t, m }; });
      if (d.ride === 'ship') { u.flame = new T.Mesh(flame(), bright); u.flame.position.set(0, 0, 1.3); g.add(u.flame); } if (d.ride === 'submarine') { u.screw = new T.Mesh(screw(), lit); u.screw.position.set(0, .4, 1.8); g.add(u.screw); } if (d.ride === 'boat') { u.wake = new T.Mesh(wake(), bright); g.add(u.wake); u.wake.visible = false; }
      g.userData = u; if (no !== null) { g.traverse((o) => { o.castShadow = false; }); if (!space && d.ride !== 'boat') g.add(u.sh = tools.spot().clone()); } return g;
    }
    // where it is and how it leans: a boat lifts its bow, what flies or dives leans into the bend
    function pose(g, x, y, z, yaw, sl, v, steer, slide, dt) {
      const u = g.userData; if (!u.ride || u.ws.length) { tools.pose(g, x, y, z, yaw, sl, v, steer, slide, dt); return; } g.position.set(x, y, z); g.rotation.order = 'YXZ'; g.rotation.set(Math.atan(sl || 0), -yaw - (slide || 0) * .34, 0); const k = Math.min(1, v / 14), t = performance.now() / 1000; u.lean = (u.lean || 0) + (-(steer || 0) * k - (u.lean || 0)) * Math.min(1, dt * 7);
      if (u.ride === 'boat') { u.b.position.y = Math.sin(t * 2.3 + x * .3) * .05; u.b.rotation.x = k * .09 + Math.sin(t * 1.7 + z * .3) * .02; u.b.rotation.z = u.lean * .16; u.wake.visible = v > 2; u.wake.scale.set(.6 + k * .5, 1, .4 + k * .8); } else if (u.ride === 'offroad') u.b.rotation.z = u.lean * .07; else { u.b.rotation.z = u.lean * (u.ride === 'ship' ? .7 : .25); if (u.flame) u.flame.scale.set(1, 1, .15 + k * (.9 + Math.sin(t * 40) * .12)); if (u.screw) u.screw.rotation.z += dt * (2 + v); }
    }
    // the best lap: the same vehicle, one can see through it
    function shadow(d) { const g = craft(d, '#bfe6ff'), u = g.userData; if (u.sh) { g.remove(u.sh); u.sh = null; } const m = new T.MeshBasicMaterial({ color: new T.Color('#c9ecff').convertSRGBToLinear(), transparent: true, opacity: .34, depthWrite: false }); g.traverse((o) => { if (o.isMesh) { o.material = m; o.castShadow = o.receiveShadow = false; o.renderOrder = 2; } }); g.visible = false; return g; }

    // ---------- the ways ----------
    // is there room for something of the height h over this place: another floor of the same road may lie above
    const over = (R, x, y, z, r) => { let m = 99; for (let i = 0; i < R.n; i++) { const h = R.y[i] - y; if (h > 1.5 && h < m && Math.hypot(R.x[i] - x, R.z[i] - z) < R.hw[i] + r) m = h; } return m; };
    function ground(z, h) {
      const R = z.K.main, base = z.level * LH / z.frame.s, A = {}, B = {}, tone = z.d.color || '#d8412f', side = z.d.color ? '#23262e' : '#2f7dd1';
      for (let s = 0; s < R.len - .01; s += 2) {
        const e = Math.min(s + 2, R.len - (R.closed ? 0 : .01)), n = Math.round(s / 2); R.at(s, 0, A); R.at(e, 0, B); const fl = A.fl, h0 = A.hw, h1 = B.hw; if (fl & GAP) continue; const p = (S, l, up) => at(R, S, l, up), strip = (l0, l1, m0, m1, up, c) => quad(h, p(s, l0, up), p(s, l1, up), p(e, m1, up), p(e, m0, up), c), high = A.y - base > 1.2;
        strip(-h0 + .5, h0 - .5, -h1 + .5, h1 - .5, 0, col(n % 2 ? '#50545e' : '#4b4f59')); const kerb = col(n % 2 ? '#f4f1ea' : tone); strip(-h0, -h0 + .5, -h1, -h1 + .5, .02, kerb); strip(h0 - .5, h0, h1 - .5, h1, .02, kerb); if (n % 4 < 2) strip(-.09, .09, -.09, .09, .03, col('#e9e6df'));
        if (high) { quad(h, p(s, -h0, 0), p(s, -h0, -.5), p(e, -h1, -.5), p(e, -h1, 0), col('#c9ccd3')); quad(h, p(s, h0, -.5), p(s, h0, 0), p(e, h1, 0), p(e, h1, -.5), col('#c9ccd3')); quad(h, p(s, -h0, -.5), p(s, h0, -.5), p(e, h1, -.5), p(e, -h1, -.5), col('#8f949e')); } else for (const q of [-1, 1]) quad(h, p(s, h0 * q, 0), p(e, h1 * q, 0), p(e, (h1 + .3) * q, base - B.y), p(s, (h0 + .3) * q, base - A.y), col('#8f949e'));
        for (const q of [-1, 1]) { if (fl & (CROSS | (q < 0 ? LEFT : RIGHT))) continue; const c = col(Math.floor(n / 2) % 2 ? '#f6f3ec' : side), k = (l, S, hw, up) => p(S, (hw + l) * q, up); quad(h, k(0, s, h0, 0), k(0, e, h1, 0), k(0, e, h1, .7), k(0, s, h0, .7), c); quad(h, k(0, s, h0, .7), k(0, e, h1, .7), k(.28, e, h1, .7), k(.28, s, h0, .7), c); quad(h, k(.28, s, h0, high ? -.5 : base - A.y), k(.28, e, h1, high ? -.5 : base - B.y), k(.28, e, h1, .7), k(.28, s, h0, .7), c.map((v) => v * .85)); }
        if (n % 4 === 0 && Math.abs(A.k) > .055 && !(fl & (LEFT | RIGHT | CROSS))) { const q = A.k > 0 ? -1 : 1, D = q * (h0 + .5), x = -q * .75, f = (l, y, w = 0) => { const o = p(s, D + l, .95 + y); return [o[0] - Math.sin(A.yaw) * w, o[1], o[2] + Math.cos(A.yaw) * w]; }; quad(h, f(-.8, 0), f(.8, 0), f(.8, 1), f(-.8, 1), col('#ffd23f')); quad(h, f(-x * .5, .08, .04), f(-x * .05, .08, .04), f(x * .6, .5, .04), f(x * .15, .5, .04), col('#23262e')); quad(h, f(x * .15, .5, .04), f(x * .6, .5, .04), f(-x * .05, .92, .04), f(-x * .5, .92, .04), col('#23262e')); }
        pillar(z, R, A, h0, n, h);
      }
      ends(z, R, h, tone); for (const q of [0, 1]) for (let i = 0; i < 8; i++) { const w = R.hw[Math.min(R.n - 1, Math.round(z.K.s0 / R.step))] / 4; quad(h, at(R, z.K.s0 + q * .8, (i - 4) * w, .05), at(R, z.K.s0 + q * .8, (i - 3) * w, .05), at(R, z.K.s0 + q * .8 + .8, (i - 3) * w, .05), at(R, z.K.s0 + q * .8 + .8, (i - 4) * w, .05), col((i + q) % 2 ? '#17191e' : '#ffffff')); }
    }
    // a road over the ground stands on pillars, where no other part of it is in the way
    function pillar(z, R, A, hw, n, h) { const low = z.level * LH / z.frame.s; if (z.level > 0 || A.y - low < 2.5 || n % 7) return; for (let i = 0; i < R.n; i += 2) if (R.y[i] < A.y - 2.4 && Math.hypot(R.x[i] - A.x, R.z[i] - A.z) < R.hw[i] + 1.2) return; block(h, A.x, low, A.z, .8, A.y - .5 - low, .8, A.yaw, col('#b9bdc6')); block(h, A.x, A.y - 1, A.z, hw * 1.4, .5, 1.1, A.yaw, col('#a4a9b3')); }
    // a way from here to there is closed at both ends
    function ends(z, R, h, tone) { if (R.closed) return; const o = {}; for (const s of [.2, R.len - .2]) { R.at(s, 0, o); for (let i = 0; i < 6; i++) { const w = o.hw / 3, p = {}; R.at(s, (i - 2.5) * w, p); block(h, p.x, p.y, p.z, w, .8, .3, o.yaw, col(i % 2 ? '#ffffff' : tone)); } } }
    function water(z, h) {
      const R = z.K.main, base = z.level * LH / z.frame.s, A = {}, B = {}, rim = z.d.color || '#d9c48a';
      for (let s = 0; s < R.len - .01; s += 2) {
        const e = Math.min(s + 2, R.len - (R.closed ? 0 : .01)), n = Math.round(s / 2); R.at(s, 0, A); R.at(e, 0, B); const h0 = A.hw, h1 = B.hw, p = (S, l, up) => at(R, S, l, up), strip = (l0, l1, m0, m1, up, c) => quad(h, p(s, l0, up), p(s, l1, up), p(e, m1, up), p(e, m0, up), c), high = A.y - base > 1.2;
        strip(-h0, h0, -h1, h1, 0, col(n % 2 ? '#1f9fd0' : '#2ba9d9')); if (n % 3 === 0) strip(-h0 * .5, -h0 * .1, -h1 * .5, -h1 * .1, .03, col('#7fd3ee')); if (n % 3 === 1) strip(h0 * .2, h0 * .6, h1 * .2, h1 * .6, .03, col('#7fd3ee'));
        for (const q of [-1, 1]) { if (A.fl & CROSS) continue; const k = (l, S, hw, up) => p(S, (hw + l) * q, up); quad(h, k(-.18, s, h0, .03), k(0, s, h0, .03), k(0, e, h1, .03), k(-.18, e, h1, .03), col('#eafaff')); quad(h, k(0, s, h0, 0), k(0, e, h1, 0), k(.2, e, h1, .3), k(.2, s, h0, .3), col(rim)); quad(h, k(.2, s, h0, .3), k(.2, e, h1, .3), k(.5, e, h1, .3), k(.5, s, h0, .3), col(rim, n % 2 ? 1 : .93)); quad(h, k(.5, s, h0, .3), k(.5, e, h1, .3), k(.7, e, h1, high ? -.7 : base - B.y), k(.7, s, h0, high ? -.7 : base - A.y), col(rim, .8)); }
        if (high) quad(h, p(s, -h0 - .7, -.7), p(s, h0 + .7, -.7), p(e, h1 + .7, -.7), p(e, -h1 - .7, -.7), col('#8b7b52'));
        if (n % 3 === 0 && !(A.fl & CROSS)) for (const q of [-1, 1]) { const o = p(s, (h0 - .35) * q, 0); round(h, o[0], o[2], [[0, o[1] - .1], [.24, o[1] - .1], [.28, o[1] + .16], [.15, o[1] + .5], [0, o[1] + .58]], 7, (i) => col(i === 2 ? '#ffffff' : q < 0 ? '#e4572e' : '#2a9d6f')); }
        pillar(z, R, A, h0, n, h);
      }
      ends(z, R, h, '#e4572e');
    }
    // rings of light with thin lines between them: one sees the bend before one is there
    function space(z, h) {
      const R = z.K.main, TONE = z.d.color ? [z.d.color, '#fffdf7'] : ['#6fe3ff', '#a98bff', '#ff8bd0', '#ffd36b'], A = {}, N = 14, spot = (s, a, r) => { const o = {}; R.at(s, Math.cos(a) * r, o); return [o.x, o.y + Math.sin(a) * r, o.z]; }, tone = (s) => { const k = s / R.len * TONE.length * (R.closed ? 1 : .99), i = Math.floor(k) % TONE.length, a = col(TONE[i]), b = col(TONE[(i + 1) % TONE.length]), f = k - Math.floor(k); return a.map((v, q) => v + (b[q] - v) * f); };
      const ring = (s, w, c, r1) => { R.at(s, 0, A); const r = A.hw + (r1 || 0); for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2; quad(h, spot(s, a, r), spot(s, b, r), spot(s + w, b, r), spot(s + w, a, r), c); quad(h, spot(s, a, r), spot(s, b, r), spot(s, b, r + .22), spot(s, a, r + .22), c.map((v) => v * .8)); } };
      const last = R.closed ? R.len - 4 : R.len; for (let s = 0; s < last; s += 8) { const c = tone(s); ring(s, .45, c); } for (let s = 0; s < R.len - .01; s += 2) { if (Math.round(s / 2) % 4 === 3) continue; const e = Math.min(s + 2, R.len - (R.closed ? 0 : .01)), c = tone(s).map((v) => v * .55); for (const a of [-Math.PI / 2, Math.PI / 6, Math.PI * 5 / 6]) { R.at(s, 0, A); const r = A.hw + .1; quad(h, spot(s, a - .03, r), spot(s, a + .03, r), spot(e, a + .03, r), spot(e, a - .03, r), c); } }
      ring(z.K.s0, 1.2, col('#ffe14d'), .3); if (z.K.line) ring(z.K.s0 + z.K.goal, 1.2, col('#ffffff'), .3);
    }
    // the arch over the start, with the name of the race. Where another floor lies close above there is no room for it, then only its feet stand there
    function arch(z, s, name) {
      const R = z.K.main, o = R.at(s, 0, {}), w = o.hw + .7, tone = z.d.color || '#d8412f', g = new T.Group(), free = over(R, o.x, o.y, o.z, 1.5), sky = z.V.way === 'space', H = sky ? o.hw + .5 : 4.6, look = []; if (!sky) for (const q of [-1, 1]) look.push([q * w, z.level > 0 || o.y - z.level * LH / z.frame.s > 1.2 ? -.5 : z.level * LH / z.frame.s - o.y, 0, .5, H + .5 + (o.y - z.level * LH / z.frame.s > 1.2 ? 0 : o.y - z.level * LH / z.frame.s), .5, '#23262e']);
      if (free > H + 2) { look.push([0, H, 0, 2 * w + .9, 1.5, .6, name ? tone : '#23262e']); if (name) look.push([0, H + .12, 0, 2 * w + .3, 1.26, .68, '#fff3c0', 'words', name]); if (!sky) for (let i = 0; i < 10; i++) look.push([-w + (i + .5) * w / 5, H - .36, 0, w / 5, .36, .62, i % 2 ? '#17191e' : '#ffffff']); }
      if (!look.length) return; const b = body(look); g.add(b); g.position.set(o.x, o.y, o.z); g.rotation.y = -o.yaw; z.root.add(g);
    }

    // ---------- one course ----------
    function put(m) { // what the page knows before it is near: where the road lies
      const d = m.race, l = d.road, X = l.map((p) => p[0]), Y = l.map((p) => p[1]), Z = l.map((p) => p[2]), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), y0 = Math.min(...Y);
      return { id: d.id, m: m.id, ver: d.ver, sig: d.sig, d, V: d.V, laps: d.laps, name: d.name, limit: (d.time || 0) * 1000, win: d.win, robots: d.robots, air: m.track, level: Math.floor((y0 + .02) / LH), mid: [(x0 + x1) / 2, (y0 + Math.max(...Y)) / 2, (z0 + z1) / 2], r: Math.max(x1 - x0, z1 - z0) / 2 + 2, gone: new Map(), yard: [], built: false, near: false, busy: 0, root: null, hoops: null };
    }
    function draw(z) {
      z.built = true; const d = z.d, K = (z.K = Course.build(d)), R = K.main, f = (z.frame = K.frame), g = (z.root = new T.Group()), h = heap(), way = z.V.way; z.deep = K.deep; g.position.set(f.x, 0, f.z); g.scale.setScalar(f.s); (way === 'ground' ? ground : way === 'water' ? water : space)(z, h);
      const m = new T.Mesh(geo(h), way === 'space' ? bright : lit); m.castShadow = way !== 'space'; m.receiveShadow = way !== 'space'; g.add(m); arch(z, K.s0, d.name); if (K.line) arch(z, K.s0 + K.goal, '');
      const c = new T.CylinderGeometry(.5, .5, .12, 16); c.rotateX(Math.PI / 2); const k = new T.Color('#e39a4f').convertSRGBToLinear(); z.coins = new T.InstancedMesh(c, new T.MeshLambertMaterial({ color: k, emissive: k.clone().multiplyScalar(.45) }), Math.max(1, K.coins.length)); z.coins.count = 0; z.coins.frustumCulled = false; g.add(z.coins);
      const S = {}; for (const i of [0, 1, 2]) { const q = K.slots[i], v = craft(d, ['#d8412f', '#ffd23f', '#2f7dd1'][i], null); R.at(K.s0 - q.back, q.lat, S); pose(v, S.x, S.y, S.z, S.yaw, S.sl, 0, 0, 0, 0); g.add(v); z.yard.push(v); }
      R.at(K.s0, 0, S); z.door = out(z, [S.x, S.y + (way === 'space' ? S.hw + 3 : 7), S.z]); const x0 = Math.min(...R.x), x1 = Math.max(...R.x), z0 = Math.min(...R.z), z1 = Math.max(...R.z), size = Math.max(x1 - x0, z1 - z0); z.box = [x0, z0, size]; z.eye = [(x0 + x1) / 2 + size * .3, Math.max(...R.y) + size * .55 + 8, (z0 + z1) / 2 + size * .75 + 8]; z.look = [(x0 + x1) / 2, (Math.min(...R.y) + Math.max(...R.y)) / 2, (z0 + z1) / 2];
      if (z.air) { z.hoops = tools.frames(z.air.gates); scene.add(z.hoops); } z.root.visible = false; scene.add(g); return z;
    }
    const out = (z, p) => [z.frame.x + p[0] * z.frame.s, p[1] * z.frame.s, z.frame.z + p[2] * z.frame.s];
    function drop(z) { list.delete(z.id); z.near = false; if (!z.built) return; scene.remove(z.root); if (z.hoops) { scene.remove(z.hoops); z.hoops.geometry.dispose(); } for (const m of z.root.children) if (m.isMesh) m.geometry.dispose(); }
    // the races on the land that the page has loaded. keep: somebody drives there, it stays until that one gets out
    let syncAt = 0; function sync(now, keep) { if (now < syncAt) return; syncAt = now + 400; const here = new Map(); for (const c of app.CH.values()) for (const m of (c.d && c.d.moves) || []) if (m.race) here.set(m.race.id, m); for (const z of [...list.values()]) { const m = here.get(z.id); if (z === keep ? m && m.race.ver !== z.ver : !m || m.race.ver !== z.ver) drop(z); } for (const m of here.values()) if (!list.has(m.race.id)) list.set(m.race.id, put(m)); }

    const m4 = new T.Matrix4(), q4 = new T.Quaternion(), v4 = new T.Vector3(), one = new T.Vector3(1, 1, 1), up = new T.Vector3(0, 1, 0); let aim = null;
    // before every picture. eye: who looks, flying: with the gates of the drones, goal: the gate a drone has to pass next, keep: the course where this page drives
    function frame(now, seen, eye, flying, goal, keep) {
      sync(now, keep); let fresh = false, next = null; for (const z of [...list.values(), ...(keep && keep.root && list.get(keep.id) !== keep ? [keep] : [])]) {
        const near = z === keep || (seen(z.level) && Math.hypot(eye.x - z.mid[0], eye.z - z.mid[2]) < FAR + z.r); if (near && !z.built && !fresh) { fresh = true; draw(z); } z.near = near && z.built; if (!z.built) continue; z.root.visible = z.near; if (z.hoops) z.hoops.visible = z.near && !!flying; if (!z.near) continue;
        for (const v of z.yard) v.visible = now > z.busy; const a = now / 620, e = [(eye.x - z.frame.x) / z.frame.s, eye.y / z.frame.s, (eye.z - z.frame.z) / z.frame.s]; let n = 0; z.K.coins.forEach((c, i) => { if ((z.gone.get(i) || 0) > now || (Math.abs(c[0] - e[0]) < 3.2 && Math.abs(c[2] - e[2]) < 3.2 && Math.abs(c[1] - e[1]) < 3)) return; q4.setFromAxisAngle(up, a + i * .4); z.coins.setMatrixAt(n++, m4.compose(v4.set(c[0], c[1] + Math.sin(a * 1.6 + i) * .08, c[2]), q4, one)); }); z.coins.count = n; z.coins.instanceMatrix.needsUpdate = true;
        if (flying && goal && z.air && z.air.gates.some((q) => q.x === goal.x && q.y === goal.y && q.z === goal.z)) next = goal;
      }
      if (next && !aim) scene.add(aim = tools.next1()); if (aim && (aim.visible = !!next)) { const k = next.size * (1.03 + .03 * Math.sin(now / 160)); aim.position.set(next.x, next.y, next.z); aim.rotation.y = -next.turn * Math.PI / 180; aim.scale.set(k, k, 1); }
    }
    return { list, frame, draw, craft, pose, shadow, out };
  };
})();

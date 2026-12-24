// The radio or the gamepad of a pilot: it is found, set up once and then read for every step of the flight. All of it is the work of
// ShramkoGSFPV (gsfpv.js): this file only shows its setup wizard inside the window of the flight and asks its gate whether the motors may run.
(function () {
  'use strict';
  // env: sim(), paused(), ground(), changed(): the device or its state is another one now
  window.MMRadio = function ({ S, G, el, set, keep, env }) {
    const lang = (document.documentElement.lang || 'en').split('-')[0], W = Object.assign({}, G.words.en, G.words[lang]), w = (k, o) => String(W[k] || '').replace(/\{(\w+)\}/g, (m, n) => (o && o[n] !== undefined ? o[n] : m));
    const ch = new Float32Array([0, 0, -1, 0, -1, -1, 0, 0]), out = new Float32Array(8), latch = new G.ArmLatch(), rest = new G.RestWatch(); let gate = new G.ArmGate({ keepArmedAfterCrash: true }), dev = null, wiz = null, at = -1e9, tick0 = 0, now0 = null, ear = null;
    const axes = () => (dev && dev.prof ? (now0 && now0.p === dev.prof && now0.s === set.sticks ? now0.v : (now0 = { p: dev.prof, s: set.sticks, v: G.profileInMode(dev.prof, set.sticks) }).v) : null);
    const mode = () => { const p = axes(); return p && G.radioSetsMode(p) ? G.modeFromChannel(ch[5]) : set.mode; };
    // a throttle that springs back to the middle (gamepads, the DJI remote) flies with the height held by itself
    const centre = new G.CentrePilot({ sim: () => env.sim(), paused: () => env.paused(), ground: () => env.ground(), mode, speed: () => set.speed, toggleArm: () => { const a = dev && dev.prof && dev.prof.arm; return !!a && (a.kind === 'key' || (a.kind === 'button' && !!a.toggle)); } });
    // where the stick rests is watched only until the motors run for the first time, and the style never changes in the air
    let style = 'zero', flown = false; const centred = () => !!axes() && style === 'centred';
    function settle(p) { if (gate.armed) { flown = true; return; } const s = G.profileStyle(p, rest.rest).style; if (s === style) return; style = s; centre.reset(); gate = new G.ArmGate({ keepArmedAfterCrash: true }); }

    // ---------- the sticks in flight ----------
    function push(t, age) {
      const sim = env.sim(), p = axes(); if (!sim || !p) return; settle(p); out.set(ch); if (!G.radioSetsMode(p)) out[5] = G.MODE_CHANNEL[set.mode]; const c = centred(); if (c) centre.apply(ch, out, t);
      out[4] = gate.update(p, c ? out : ch, age, document.visibilityState === 'visible', sim.crashed); const a = p.arm; if (latch.on && a && (a.kind === 'key' || (a.kind === 'button' && a.toggle)) && (gate.block === 'stale' || (gate.block !== 'crashed' && !gate.armed))) { latch.reset(); ch[4] = -1; } sim.setChannels(out);
    }
    function heard(f) {
      at = performance.now(); if (wiz) { wiz.feed(f); return; } const p = axes(); if (!p) return; G.mapFrame(p, f, ch); if (!flown) rest.update(ch[2], f.t, dev.kind === 'gamepad'); ch[4] = G.profileArmLevel(p, f, latch) ? 1 : -1; push(f.t, 0);
    }
    // before every picture: the pad is read once more, and a radio that is silent for a tenth of a second stops the motors
    function step(now) { if (!dev) return; if (dev.kind === 'gamepad') dev.src.pollNow(); const late = now - tick0 > 80; tick0 = now; const age = late ? 0 : now - at; if (age > 100) push(now, age); }
    function reset() { latch.reset(); ch[4] = -1; gate = new G.ArmGate({ keepArmedAfterCrash: true }); centre.reset(); }
    const armKey = () => { const p = axes(); return !!(p && p.arm && p.arm.kind === 'key'); };
    function toggle() { if (!armKey()) return; latch.toggle(); ch[4] = latch.on ? 1 : -1; push(performance.now(), 0); }

    // ---------- finding it ----------
    function drop() { if (!dev) return; dev.src.onFrame = null; if (dev.kind === 'hid') dev.src.close(); else dev.src.stop(); dev = null; reset(); rest.reset(); flown = false; }
    function use(kind, src, name, prof) { if (dev && dev.src !== src) drop(); dev = { kind, src, name, prof, key: src.key }; src.onFrame = heard; at = performance.now(); reset(); rest.reset(); flown = false; env.changed(); }
    const lookup = (key) => (set.profiles || {})[key] || null; let looking = null;
    // a radio that was set up here before flies again without a question
    const again = () => looking || (looking = (async () => { try { if (dev && dev.prof) return true; const r = (await G.findSavedHid(lookup, set.last || null, 900)) || (await G.findSavedGamepad(lookup, 1200)); if (!r) return false; use(r.kind, r.hid || r.gamepad, r.profile.deviceName, r.profile); return true; } catch (e) { return false; } finally { looking = null; } })());
    const first = (src, ms) => new Promise((ok) => { const t = ms ? setTimeout(() => { src.onFrame = null; ok(false); }, ms) : 0; src.onFrame = () => { clearTimeout(t); src.onFrame = null; ok(true); }; });
    async function cable(note) { const src = new G.HidSource(); let d; try { d = await src.request(); } catch (e) { note(String(e.message || e)); return; } if (!d) return; note(w('say.connect')); try { await src.open(d); } catch (e) { note(String(e.message || e)); return; } if (!(await first(src, 6000))) note(w('hint.noData')); const m = G.recogniseSource('hid', src); setup('hid', src, m && m.device.mapping ? m.device.name : G.hidDisplayName(d), m); }
    let pad = null; async function gamepad(note) { note(S.flPadWait); if (pad) pad.stop(); const src = pad = new G.GamepadSource(); src.start(); await first(src); if (pad !== src) return; pad = null; const m = G.recogniseSource('gamepad', src); setup('gamepad', src, m && m.device.mapping ? m.device.name : src.id || 'gamepad', m); }

    // ---------- the wizard ----------
    let box = null, done = null, foundIn = 2, shown = '', timer = 0, match = null;
    function setup(kind, src, name, m, fresh) {
      use(kind, src, name, null); match = m; const own = fresh ? null : lookup(src.key), known = m ? G.knownProfile(m, src.key, name) : null, p = own ? G.profileInMode(own, set.sticks) : fresh ? null : known; foundIn = set.sticks;
      wiz = p ? G.CalibrationWizard.resume(p) : new G.CalibrationWizard(src.key, name, known && known.channels ? { channels: known.channels, known: known.known } : m ? { known: m.device.id } : {}); wiz.auto = true; if (!p) wiz.start(performance.now()); shown = ''; clearInterval(timer); timer = setInterval(() => { if (wiz) wiz.tick(performance.now()); }, 250); draw(); env.changed();
    }
    function check() { if (dev) setup(dev.kind, dev.src, dev.name, match); }
    function anew() { if (dev) setup(dev.kind, dev.src, dev.name, match, true); }
    function finish(save) { const p = wiz && wiz.state.profile; wiz = null; clearInterval(timer); if (save && p) { const q = G.profileToSave(p, foundIn, set.sticks); set.profiles = Object.assign({}, set.profiles, { [q.deviceKey]: q }); set.last = q.deviceKey; keep(); dev.prof = q; reset(); } else if (dev) { dev.prof = lookup(dev.key); if (!dev.prof) drop(); } env.changed(); if (done) done(!!(save && dev && dev.prof)); }
    const FN = ['throttle', 'yaw', 'pitch', 'roll'], pct = (v) => Math.max(0, Math.min(100, (v + 1) * 50));
    function sub(s) {
      const md = foundIn; if (s.id === 'connect') return w('hint.noData'); if (s.id === 'stir' || s.id === 'centre' || s.id === 'check') return w('sub.' + s.id); if (s.id === 'arm') return s.stage === 'ready' ? w('sub.arm.ready') : s.stage === 'active' ? w(s.armFlip && s.armFlip.phase === 'off' ? 'sub.arm.back' : 'sub.arm.on') : w(s.armSource && s.armSource.kind === 'key' ? 'sub.arm.key' : 'sub.arm.off');
      const side = G.sideOf(s.id, md), go = w(`sub.${side}.${s.id === 'throttle' || s.id === 'pitch' ? 'up' : 'right'}`); return s.stage === 'active' ? go : s.stage === 'done' ? w(`sub.${side}.${s.id === 'throttle' ? 'down' : 'let'}`) : s.target && s.target.dir === 'down' ? w(`sub.${side}.down`) : w('sub.afterStart', { move: go });
    }
    // two sticks: the white dot is where the stick is, the ring is where it should go
    function sticks() { const o = el('div', 'fl-art'); for (const k of ['L', 'R']) { const b = el('div', 'fl-gim'); b.append(el('i', 'ring'), el('i', 'dot')); b.dataset.side = k; o.append(b); } return o; }
    function draw() {
      if (!wiz || !box) return; const s = wiz.state, sig = [s.id, s.stage, s.result && s.result.kind, JSON.stringify(s.can), s.armSource && JSON.stringify(s.armSource), s.armFlip && s.armFlip.phase, set.sticks, s.channels.length].join();
      if (sig !== shown) {
        shown = sig; const act = (t, f, hot, off) => { const b = el('button', hot ? 'big hot' : '', t); b.type = 'button'; b.disabled = !!off; b.onclick = () => { f(); draw(); }; return b; }, row = el('div', 'row'), t = () => performance.now();
        if (s.id === 'check') row.append(act(S.flSave, () => finish(true), true, !s.can.fly)); else if (s.can.begin) row.append(act(w('btn.start'), () => wiz.begin(t()), true)); if (s.can.next && s.id !== 'check') row.append(act(w('btn.next'), () => wiz.next(t()), true)); if (s.can.skipArm) row.append(act(w('btn.skipArm'), () => wiz.skipArm(t()))); if (s.can.measureAnyway) row.append(act(w('btn.measureAnyway'), () => wiz.begin(t()))); if (s.id !== 'check' && s.can.back) row.append(act(w('btn.back'), () => wiz.back())); if (s.id === 'check') row.append(act(w('btn.redo'), anew)); row.append(act(w('btn.close'), () => finish(false)));
        const bars = el('div', 'fl-bars'), line = (name, fn) => { const r = el('div', 'fl-bar'); r.dataset.fn = fn; const g = el('span', 'g'); g.append(el('i')); r.append(el('span', 'n', name), g); if (s.id === 'check' && s.can.reverse) r.append(act(w('btn.reverse'), () => wiz.reverse(fn))); bars.append(r); };
        if (s.id === 'check') { for (const f of FN) line(w('axis.' + f), f); line(w('axis.arm'), 'arm'); } else s.channels.forEach((c, i) => { const r = el('div', 'fl-bar'); r.dataset.ch = i; const g = el('span', 'g'); g.append(el('i')); r.append(el('span', 'n', 'CH' + (i + 1)), g); if (s.can.pick && s.id === 'arm') r.append(act(w('btn.pick'), () => wiz.pick(i, t()))); bars.append(r); });
        const pick = el('select'); pick.setAttribute('aria-label', w('mode.change')); for (const n of [1, 2, 3, 4]) { const o = el('option', '', w('mode.' + n)); o.value = n; o.selected = set.sticks === n; pick.append(o); } pick.onchange = () => { set.sticks = +pick.value; keep(); if (s.id !== 'check') foundIn = set.sticks; shown = ''; draw(); };
        box.replaceChildren(el('h3', '', dev ? dev.name : ''), pick, el('p', 'fl-say', w(s.message.replace(/^wizard\./, '')) || w('say.' + s.id)), el('p', '', sub(s)), sticks(), el('p', 'fl-hint err'), bars, row);
      }
      const h = box.querySelector('.fl-hint'); if (h) { const t = s.hint ? w(s.hint.key.replace(/^wizard\./, ''), Object.assign({}, s.hint.params, s.hint.params && s.hint.params.fn ? { fn: w('axis.' + s.hint.params.fn) } : {})) : ''; if (h.textContent !== t) h.textContent = t; }
      const v = s.mapped, k = G.knobsFrom({ roll: v.roll, pitch: v.pitch, throttle: v.throttle, yaw: v.yaw }, foundIn === set.sticks || s.id !== 'check' ? foundIn : set.sticks), T = s.target, lay = G.STICK_LAYOUT[foundIn], beat = .5 + .5 * Math.sin(performance.now() / 260);
      for (const g of box.querySelectorAll('.fl-gim')) {
        const side = g.dataset.side, [x, y] = k[side], dot = g.lastChild, ring = g.firstChild; dot.style.left = pct(Number.isFinite(x) ? x : 0) + '%'; dot.style.top = pct(Number.isFinite(y) ? -y : 0) + '%'; let X = null, Y = 0;
        if (T && T.dir === 'stir') { X = Math.cos(performance.now() / 300) * .9; Y = Math.sin(performance.now() / 300) * .9; } else if (T && T.dir === 'centre') { X = 0; Y = lay[side].y === 'throttle' ? 1 : 0; } else if (T && (T.what === lay[side].x || T.what === lay[side].y) && s.stage !== 'done') { X = T.dir === 'right' ? beat * .95 : 0; Y = T.dir === 'up' ? -beat * .95 : T.dir === 'down' ? .95 : 0; }
        ring.hidden = X === null; if (X !== null) { ring.style.left = pct(X) + '%'; ring.style.top = pct(Y) + '%'; } g.classList.toggle('on', X !== null);
      }
      for (const r of box.querySelectorAll('.fl-bar')) { const i = r.querySelector('.g i'); if (r.dataset.ch !== undefined) { const c = s.channels[+r.dataset.ch]; if (c) { i.style.width = pct(c.v) + '%'; r.classList.toggle('ok', !!c.fn || (s.id === 'stir' && c.cover >= .8)); } } else { const f = r.dataset.fn; i.style.width = (f === 'arm' ? (v.arm ? 100 : 0) : pct(v[f])) + '%'; r.classList.toggle('ok', f === 'arm' && !!v.arm); } }
      if (s.gauge && s.gauge.held > 0 || s.armFlip) { const q = s.gauge ? s.gauge.held : s.armFlip.held; box.style.setProperty('--held', Math.round(Math.min(1, q) * 100) + '%'); } else box.style.setProperty('--held', '0%');
    }
    const loop = () => { if (wiz && box && box.isConnected) draw(); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    return { w, step, reset, toggle, armKey, again, cable, gamepad, check, anew, drop, finish, mode, centred, flight: () => centre.resetFlight(), show: (b, f) => { box = b; done = f; shown = ''; draw(); }, get dev() { return dev; }, get busy() { return !!wiz; }, get wiz() { return wiz; }, get block() { return gate.block; }, get silent() { return performance.now() - at > 400; }, get ch() { return ch; }, set ear(f) { ear = f; }, get ear() { return ear; } };
  };
})();

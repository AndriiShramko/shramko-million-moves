// The radio or the gamepad of a pilot: it is found, set up once and then read for every step of the flight. All of it is the work of
// ShramkoGSFPV (gsfpv.js): this file only shows its setup wizard inside the window of the flight and asks its gate whether the motors may run.
//
// ONE PILOT, ONE SET OF STICKS. Whoever drives something here (a drone, a car, a boat) takes the same shared input and asks the pilot to set up
// his radio only once:  const R = await F.radio();   F is what MMFly gave the page; gsfpv.js is loaded by this call, so make it when a radio is chosen.
//   R.again()           -> Promise<true|false>  a radio that was set up here before is found again, without a question
//   R.cable(note), R.gamepad(note), R.dji(note) look for a new one (after a click of the person; note(text) shows how it goes), then R.show(box, done): the setup is drawn into box
//   R.dev               null, or { kind: 'hid' | 'gamepad', name, prof }
//   R.step(now)         call it before every picture: gamepads are read here
//   a radio that was gone for half a second and is back: the motors stand (reset()), whoever drives asks for the arm switch or the first move of a stick again
//   R.sticks()          -> { roll, pitch, yaw, throttle, arm, live, centred, kind }  calibrated, in the pilot's own stick mode, order and dead band; every stick -1..1,
//                       pitch and throttle +1 is away from the body; centred: this throttle springs back to the middle (0 is rest), else its rest is -1; live: false when nothing was heard for .4 s
//   R.on(name, f)       -> a function that ends it.  A named action, from a switch or a button of the radio or from the key the pilot chose: ACTIONS below
//   R.key(name)         -> the code of the key the pilot chose for it, as KeyboardEvent.code. Names: KEYS in pilot.js (fwd back left right up down tl tr home view pause sound)
//   R.act(name)         says that an action has happened (whoever reads the keys calls it) -> true when somebody listened
(function () {
  'use strict';
  // the names of the actions: back (to the last good place), start (to the beginning), pause, hud (the instruments on or off), view, sound. On a switch of the radio: the first four
  const ACTIONS = { 'respawn.rewind': 'back', 'respawn.start': 'start', 'pause.toggle': 'pause', 'hud.toggle': 'hud' };
  // a radio that said nothing for so long while the page kept running was gone, not late: when it is back the motors do not start by themselves
  const GONE = 500,
    LETGO = 0.15;
  // env: sim(), or null when no drone is in the air; paused(), ground(), send(channels), changed(): the device or its state is another one now. P: the settings of the pilot (pilot.js)
  window.MMRadio = function ({ S, G, P, el, set, keep, env }) {
    const lang = (document.documentElement.lang || 'en').split('-')[0],
      W = Object.assign({}, G.words.en, G.words[lang]),
      w = (k, o) => String(W[k] || '').replace(/\{(\w+)\}/g, (m, n) => (o && o[n] !== undefined ? o[n] : m));
    const ch = new Float32Array([0, 0, -1, 0, -1, -1, 0, 0]),
      out = new Float32Array(8),
      latch = new G.ArmLatch(),
      rest = new G.RestWatch();
    let gate = new G.ArmGate({ keepArmedAfterCrash: true }),
      dev = null,
      wiz = null,
      at = -1e9,
      tick0 = 0,
      gone = 0,
      held = false,
      now0 = null,
      raw = null,
      flips = null;
    const watch = new G.SwitchActionWatch(),
      ears = new Map();
    function on(name, f) {
      if (!ears.has(name)) ears.set(name, new Set());
      ears.get(name).add(f);
      return () => ears.get(name).delete(f);
    }
    function act(name) {
      let heard1 = false;
      for (const f of ears.get(name) || []) if (f(name) !== false) heard1 = true;
      return heard1;
    }
    // the setup of this device as it is flown now: in the stick mode of the pilot, with his dead band and his kind of throttle
    function axes() {
      const q = dev && dev.prof;
      if (!q) return null;
      if (now0 && now0.p === q && now0.s === set.sticks) return now0.v;
      const v = Object.assign({}, G.profileInMode(q, set.sticks)),
        how = P.get('input.throttleStyle');
      if (P.changed('input.deadband')) v.deadband = P.get('input.deadband') / 100;
      if (how !== 'auto') v.throttleStyle = how;
      now0 = { p: q, s: set.sticks, v };
      return v;
    }
    const mode = () => {
      const p = axes();
      return p && G.radioSetsMode(p) ? G.modeFromChannel(ch[5]) : set.mode;
    };
    // a throttle that springs back to the middle (gamepads, the DJI remote) flies with the height held by itself
    const centre = new G.CentrePilot({
      sim: () => env.sim(),
      paused: () => env.paused(),
      ground: () => env.ground(),
      mode,
      speed: () => set.speed,
      toggleArm: () => {
        const a = dev && dev.prof && dev.prof.arm;
        return !!a && (a.kind === 'key' || (a.kind === 'button' && !!a.toggle));
      },
    });
    // where the stick rests is watched only until the motors run for the first time, and the style never changes in the air
    let style = 'zero',
      flown = false;
    const centred = () => !!axes() && style === 'centred';
    function settle(p) {
      if (gate.armed) {
        flown = true;
        return;
      }
      const s = G.profileStyle(p, rest.rest).style;
      if (s === style) return;
      style = s;
      centre.reset();
      gate = new G.ArmGate({ keepArmedAfterCrash: true });
    }

    // ---------- the sticks in flight ----------
    // the delay of the pilot's own radio link (camera.linkControlMs, 0 at first): the drone hears what the sticks said that many milliseconds ago
    const past = [];
    function told() {
      const lag = env.lag ? env.lag() : 0,
        now = performance.now();
      if (!lag) {
        past.length = 0;
        return ch;
      }
      past.push([now, ch.slice()]);
      while (past.length > 1 && past[1][0] <= now - lag) past.shift();
      return past[0][1];
    }
    function push(t, age) {
      const sim = env.sim(),
        p = axes();
      if (!p) return;
      settle(p);
      if (!sim) return;
      const said = told();
      out.set(said);
      if (!G.radioSetsMode(p)) out[5] = G.MODE_CHANNEL[set.mode];
      const c = centred();
      if (c) {
        if (held && [0, 1, 2, 3].every((i) => Math.abs(said[i]) < LETGO)) held = false;
        centre.apply(held ? rested(said) : said, out, t);
      }
      out[4] = gate.update(p, c ? out : said, age, document.visibilityState === 'visible', sim.crashed);
      const a = p.arm;
      if (
        latch.on &&
        a &&
        (a.kind === 'key' || (a.kind === 'button' && a.toggle)) &&
        (gate.block === 'stale' || (gate.block !== 'crashed' && !gate.armed))
      ) {
        latch.reset();
        ch[4] = -1;
      }
      env.send(out);
    }
    function heard(f) {
      at = performance.now();
      raw = f;
      const back = gone >= GONE;
      gone = 0;
      if (back && !wiz) back0();
      if (wiz) {
        wiz.feed(f);
        return;
      }
      const p = axes();
      if (!p) return;
      if (flips) {
        flips.f = f;
        flipped(flips.det.feed(f));
      }
      G.mapFrame(p, f, ch);
      if (!flown) rest.update(ch[2], f.t, dev.kind === 'gamepad');
      ch[4] = G.profileArmLevel(p, f, latch) ? 1 : -1;
      push(f.t, 0);
      if (flips) watch.reset();
      else for (const a of watch.update(p.switches, f)) if (ACTIONS[a]) act(ACTIONS[a]);
    }
    // the next switch that somebody flips: f(input, from, to in microseconds). A stick is never a switch, and a flip that is asked for here does not act
    function flip(f) {
      if (flips) clearInterval(flips.timer);
      flips = null;
      const p = axes();
      if (!f || !p) return;
      const det = new G.ModeSwitchDetector();
      det.exclude(
        Object.values(p.axes).map((a) => a.index),
        [],
      );
      det.pairs(G.tablePairs(p.channels));
      flips = {
        det,
        done: f,
        f: null,
        timer: setInterval(() => {
          if (flips) flipped(flips.det.tick(performance.now()));
        }, 100),
      };
    }
    function flipped(e) {
      if (!e || !flips) return;
      const { done: f, f: last } = flips,
        us = last ? G.channelUs(e.input, last) : null,
        [lo, hi] = G.bandOf(e.input, us === null ? 2099 : us);
      flip(null);
      f(e.input, lo, hi);
    }
    const sticks4 = () => {
      const p = axes();
      return {
        roll: p ? ch[0] : 0,
        pitch: p ? ch[1] : 0,
        yaw: p ? ch[3] : 0,
        throttle: p ? ch[2] : 0,
        arm: !!p && ch[4] > 0,
        live: !!p && performance.now() - at < 400,
        centred: centred(),
        kind: dev ? dev.kind : '',
      };
    };
    // the setup changed by hand (order of the channels, switches): kept for this device, and the motors wait for the arm switch again
    function setProfile(q) {
      if (!dev || !dev.prof || !q) return;
      const p = Object.assign({}, q, { deadband: dev.prof.deadband, mode: set.sticks });
      if (dev.prof.throttleStyle === undefined) delete p.throttleStyle;
      else p.throttleStyle = dev.prof.throttleStyle;
      set.profiles = Object.assign({}, set.profiles, { [dev.key]: p });
      dev.prof = p;
      now0 = null;
      watch.reset();
      keep();
      reset();
    }
    // before every picture: the pad is read once more, and a radio that is silent for a tenth of a second stops the motors
    function step(now) {
      if (!dev) return;
      if (dev.kind === 'gamepad') dev.src.pollNow();
      const dt = now - tick0,
        late = dt > 80;
      tick0 = now;
      const age = late ? 0 : now - at;
      if (age > 100) gone += dt;
      if (age > 100 || past.length > 1) push(now, age);
    }
    // back after a silence: a stick that is still held over is not a wish to start. The motors wait until all sticks were let go once
    const quiet = new Float32Array(8),
      rested = (a) => {
        quiet.set(a);
        quiet.fill(0, 0, 4);
        return quiet;
      };
    function back0() {
      reset();
      held = true;
    }
    function reset() {
      held = false;
      latch.reset();
      past.length = 0;
      ch[4] = -1;
      gate = new G.ArmGate({ keepArmedAfterCrash: true });
      centre.reset();
    }
    const armKey = () => {
      const p = axes();
      return !!(p && p.arm && p.arm.kind === 'key');
    };
    function toggle() {
      if (!armKey()) return;
      latch.toggle();
      ch[4] = latch.on ? 1 : -1;
      push(performance.now(), 0);
    }

    // ---------- finding it ----------
    function drop() {
      dji.leave();
      if (!dev) return;
      dev.src.onFrame = null;
      if (dev.kind === 'hid') dev.src.close();
      else dev.src.stop();
      dev = null;
      raw = null;
      flip(null);
      watch.reset();
      reset();
      rest.reset();
      flown = false;
    }
    function use(kind, src, name, prof) {
      if (dev && dev.src !== src) drop();
      dev = { kind, src, name, prof, key: src.key };
      src.onFrame = heard;
      at = performance.now();
      raw = null;
      watch.reset();
      reset();
      rest.reset();
      flown = false;
      env.changed();
    }
    const lookup = (key) => (set.profiles || {})[key] || null;
    let looking = null;
    // a radio that was set up here before flies again without a question
    const again = () =>
      looking ||
      (looking = (async () => {
        try {
          if (dev && dev.prof) return true;
          const r =
            (await G.findSavedHid(lookup, set.last || null, 900)) ||
            (G.namesRc2(Object.keys(set.profiles || {})) && (await G.findSavedRc2(lookup))) ||
            (await G.findSavedGamepad(lookup, 1200));
          if (!r) {
            dji.resume();
            return false;
          }
          use(r.kind, r.hid || r.gamepad, r.profile.deviceName, r.profile);
          return true;
        } catch (e) {
          return false;
        } finally {
          looking = null;
        }
      })());
    const first = (src, ms) =>
      new Promise((ok) => {
        const t = ms
          ? setTimeout(() => {
              src.onFrame = null;
              ok(false);
            }, ms)
          : 0;
        src.onFrame = () => {
          clearTimeout(t);
          src.onFrame = null;
          ok(true);
        };
      });
    async function cable(note) {
      const src = new G.HidSource();
      let d;
      try {
        d = await src.request();
      } catch (e) {
        note(String(e.message || e));
        return;
      }
      if (!d) return;
      note(w('say.connect'));
      try {
        await src.open(d);
      } catch (e) {
        note(String(e.message || e));
        return;
      }
      if (!(await first(src, 6000))) note(w('hint.noData'));
      const m = G.recogniseSource('hid', src);
      setup('hid', src, m && m.device.mapping ? m.device.name : G.hidDisplayName(d), m);
    }
    let pad = null;
    async function gamepad(note) {
      note(S.flPadWait);
      if (pad) pad.stop();
      const src = (pad = new G.GamepadSource());
      src.start();
      await first(src);
      if (pad !== src) return;
      pad = null;
      const m = G.recogniseSource('gamepad', src);
      setup('gamepad', src, m && m.device.mapping ? m.device.name : src.id || 'gamepad', m);
    }

    // ---------- a DJI controller with a screen: radio-dji.js ----------
    // its sticks come: from here on it is a radio like any other. One that was set up here before flies without a question
    function djiOpened(src, shownAs) {
      const m = G.recogniseSource('hid', src),
        own = lookup(src.key),
        name = m && m.device.mapping ? m.device.name : shownAs;
      if (!own) {
        setup('hid', src, name, m);
        return;
      }
      set.last = src.key;
      keep();
      use('hid', src, own.deviceName || name, own);
      if (done) {
        const f = done;
        done = null;
        f(false);
      }
    }
    function djiBack(isBack, device) {
      if (!dev || dev.src.device !== device) return;
      if (isBack) back0();
      if (env.lost) env.lost(isBack);
    }
    const dji = window.MMRadioDji({
      S,
      G,
      el,
      box: () => box,
      changed: () => env.changed(),
      close: () => finish(false),
      opened: djiOpened,
      back: djiBack,
    });
    const isDji = () => !!dev && dev.kind === 'hid' && dji.owns(dev.src.device);

    // ---------- the wizard ----------
    // the name without the numbers that some browsers add to it
    const title = () => (dev ? String(dev.name || '').replace(/\s*\([^()]*Vendor:[^()]*\)/i, '') : '');
    const CALM_MS = 9000;
    let stepId = '',
      stepAt = 0; // nobody is told off for sticks that had no time to move yet
    let box = null,
      done = null,
      foundIn = 2,
      shown = '',
      timer = 0,
      match = null;
    function setup(kind, src, name, m, fresh) {
      use(kind, src, name, null);
      match = m;
      const own = fresh ? null : lookup(src.key),
        known = m ? G.knownProfile(m, src.key, name) : null,
        p = own ? G.profileInMode(own, set.sticks) : fresh ? null : known;
      foundIn = set.sticks;
      wiz = p
        ? G.CalibrationWizard.resume(p)
        : new G.CalibrationWizard(
            src.key,
            name,
            known && known.channels
              ? { channels: known.channels, known: known.known }
              : m
                ? { known: m.device.id }
                : {},
          );
      wiz.auto = true;
      if (!p) wiz.start(performance.now());
      shown = '';
      clearInterval(timer);
      timer = setInterval(() => {
        if (wiz) wiz.tick(performance.now());
      }, 250);
      draw();
      env.changed();
    }
    function check() {
      if (dev) setup(dev.kind, dev.src, dev.name, match);
    }
    function anew() {
      if (dev) setup(dev.kind, dev.src, dev.name, match, true);
    }
    function finish(save) {
      dji.leave();
      const p = wiz && wiz.state.profile;
      wiz = null;
      clearInterval(timer);
      if (save && p) {
        const q = G.profileToSave(p, foundIn, set.sticks);
        set.profiles = Object.assign({}, set.profiles, { [q.deviceKey]: q });
        set.last = q.deviceKey;
        keep();
        dev.prof = q;
        reset();
      } else if (dev) {
        dev.prof = lookup(dev.key);
        if (!dev.prof) drop();
      }
      env.changed();
      if (done) done(!!(save && dev && dev.prof));
    }
    const FN = ['throttle', 'yaw', 'pitch', 'roll'],
      pct = (v) => Math.max(0, Math.min(100, (v + 1) * 50));
    function sub(s) {
      const md = foundIn;
      if (s.id === 'connect') return w('hint.noData');
      if (s.id === 'stir' || s.id === 'centre' || s.id === 'check') return w('sub.' + s.id);
      if (s.id === 'arm')
        return s.stage === 'ready'
          ? w('sub.arm.ready')
          : s.stage === 'active'
            ? w(s.armFlip && s.armFlip.phase === 'off' ? 'sub.arm.back' : 'sub.arm.on')
            : w(s.armSource && s.armSource.kind === 'key' ? 'sub.arm.key' : 'sub.arm.off');
      const side = G.sideOf(s.id, md),
        go = w(`sub.${side}.${s.id === 'throttle' || s.id === 'pitch' ? 'up' : 'right'}`);
      return s.stage === 'active'
        ? go
        : s.stage === 'done'
          ? w(`sub.${side}.${s.id === 'throttle' ? 'down' : 'let'}`)
          : s.target && s.target.dir === 'down'
            ? w(`sub.${side}.down`)
            : w('sub.afterStart', { move: go });
    }
    // two sticks: the white dot is where the stick is, the ring is where it should go
    function sticks() {
      const o = el('div', 'fl-art');
      for (const k of ['L', 'R']) {
        const b = el('div', 'fl-gim');
        b.append(el('i', 'ring'), el('i', 'dot'));
        b.dataset.side = k;
        o.append(b);
      }
      return o;
    }
    function draw() {
      if (dji.busy && !wiz) {
        dji.draw();
        return;
      }
      if (!wiz || !box) return;
      const s = wiz.state,
        sig = [
          s.id,
          s.stage,
          s.result && s.result.kind,
          JSON.stringify(s.can),
          s.armSource && JSON.stringify(s.armSource),
          s.armFlip && s.armFlip.phase,
          set.sticks,
          s.channels.length,
        ].join();
      if (sig !== shown) {
        shown = sig;
        if (s.id !== stepId) {
          stepId = s.id;
          stepAt = performance.now();
          box.dataset.step = s.id;
        }
        const act = (t, f, hot, off) => {
            const b = el('button', hot ? 'big hot' : '', t);
            b.type = 'button';
            b.disabled = !!off;
            b.onclick = () => {
              f();
              draw();
            };
            return b;
          },
          row = el('div', 'row'),
          t = () => performance.now();
        if (s.id === 'check') row.append(act(S.flSave, () => finish(true), true, !s.can.fly));
        else if (s.can.begin) row.append(act(w('btn.start'), () => wiz.begin(t()), true));
        if (s.can.next && s.id !== 'check') row.append(act(w('btn.next'), () => wiz.next(t()), true));
        if (s.can.reverse && s.id !== 'check') row.append(act(w('btn.reverse'), () => wiz.reverse(s.id)));
        if (s.can.skipArm) row.append(act(w('btn.skipArm'), () => wiz.skipArm(t())));
        if (s.can.measureAnyway) row.append(act(w('btn.measureAnyway'), () => wiz.begin(t())));
        if (s.id !== 'check' && s.can.back) row.append(act(w('btn.back'), () => wiz.back()));
        if (s.id === 'check') row.append(act(w('btn.redo'), anew));
        row.append(act(w('btn.close'), () => finish(false)));
        const bars = el('div', 'fl-bars'),
          line = (name, fn) => {
            const r = el('div', 'fl-bar');
            r.dataset.fn = fn;
            const g = el('span', 'g');
            g.append(el('i'));
            r.append(el('span', 'n', name), g);
            if (s.id === 'check' && s.can.reverse) r.append(act(w('btn.reverse'), () => wiz.reverse(fn)));
            bars.append(r);
          };
        if (s.id === 'check') {
          for (const f of FN) line(w('axis.' + f), f);
          line(w('axis.arm'), 'arm');
        } else
          s.channels.forEach((c, i) => {
            const r = el('div', 'fl-bar');
            r.dataset.ch = i;
            const g = el('span', 'g');
            g.append(el('i'));
            r.append(el('span', 'n', 'CH' + (i + 1)), g);
            if (s.can.pick && s.id === 'arm') r.append(act(w('btn.pick'), () => wiz.pick(i, t())));
            bars.append(r);
          });
        const pick = el('select');
        pick.setAttribute('aria-label', w('mode.change'));
        for (const n of [1, 2, 3, 4]) {
          const o = el('option', '', w('mode.' + n));
          o.value = n;
          o.selected = set.sticks === n;
          pick.append(o);
        }
        pick.onchange = () => {
          set.sticks = +pick.value;
          keep();
          if (s.id !== 'check') foundIn = set.sticks;
          shown = '';
          draw();
        };
        box.replaceChildren(
          el('h3', '', title()),
          pick,
          el('p', 'fl-say', w(s.message.replace(/^wizard\./, '')) || w('say.' + s.id)),
          el('p', 'fl-sub', sub(s)),
          sticks(),
          el('p', 'fl-hint err'),
          bars,
          row,
        );
      }
      const h = box.querySelector('.fl-hint');
      if (h) {
        const t =
          s.hint && !(s.id === 'stir' && performance.now() - stepAt < CALM_MS)
            ? w(
                s.hint.key.replace(/^wizard\./, ''),
                Object.assign(
                  {},
                  s.hint.params,
                  s.hint.params && s.hint.params.fn ? { fn: w('axis.' + s.hint.params.fn) } : {},
                ),
              )
            : '';
        if (h.textContent !== t) h.textContent = t;
      }
      const v = s.mapped,
        k = G.knobsFrom(
          { roll: v.roll, pitch: v.pitch, throttle: v.throttle, yaw: v.yaw },
          foundIn === set.sticks || s.id !== 'check' ? foundIn : set.sticks,
        ),
        T = s.target,
        lay = G.STICK_LAYOUT[foundIn],
        beat = 0.5 + 0.5 * Math.sin(performance.now() / 260);
      for (const g of box.querySelectorAll('.fl-gim')) {
        const side = g.dataset.side,
          [x, y] = k[side],
          dot = g.lastChild,
          ring = g.firstChild;
        dot.style.left = pct(Number.isFinite(x) ? x : 0) + '%';
        dot.style.top = pct(Number.isFinite(y) ? -y : 0) + '%';
        let X = null,
          Y = 0;
        if (T && T.dir === 'stir') {
          X = Math.cos(performance.now() / 300) * 0.9;
          Y = Math.sin(performance.now() / 300) * 0.9;
        } else if (T && T.dir === 'centre') {
          X = 0;
          Y = lay[side].y === 'throttle' ? 1 : 0;
        } else if (T && (T.what === lay[side].x || T.what === lay[side].y) && s.stage !== 'done') {
          X = T.dir === 'right' ? beat * 0.95 : 0;
          Y = T.dir === 'up' ? -beat * 0.95 : T.dir === 'down' ? 0.95 : 0;
        }
        ring.hidden = X === null;
        if (X !== null) {
          ring.style.left = pct(X) + '%';
          ring.style.top = pct(Y) + '%';
        }
        g.classList.toggle('on', X !== null);
      }
      for (const r of box.querySelectorAll('.fl-bar')) {
        const i = r.querySelector('.g i');
        if (r.dataset.ch !== undefined) {
          const c = s.channels[+r.dataset.ch];
          if (c) {
            i.style.width = pct(c.v) + '%';
            r.classList.toggle('ok', !!c.fn || (s.id === 'stir' && c.cover >= 0.8));
          }
        } else {
          const f = r.dataset.fn;
          i.style.width = (f === 'arm' ? (v.arm ? 100 : 0) : pct(v[f])) + '%';
          r.classList.toggle('ok', f === 'arm' && !!v.arm);
        }
      }
      if ((s.gauge && s.gauge.held > 0) || s.armFlip) {
        const q = s.gauge ? s.gauge.held : s.armFlip.held;
        box.style.setProperty('--held', Math.round(Math.min(1, q) * 100) + '%');
      } else box.style.setProperty('--held', '0%');
    }
    const loop = () => {
      if (wiz && box && box.isConnected) draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    return {
      w,
      on,
      act,
      title,
      key: P.key,
      sticks: sticks4,
      flip,
      setProfile,
      profile: axes,
      channels: () => (raw ? raw.axes.length : 0),
      tuned: () => {
        now0 = null;
      },
      step,
      reset,
      toggle,
      armKey,
      again,
      cable,
      gamepad,
      dji: dji.connect,
      isDji,
      check,
      anew,
      drop,
      finish,
      mode,
      centred,
      flight: () => centre.resetFlight(),
      show: (b, f) => {
        box = b;
        done = f;
        shown = '';
        draw();
      },
      get dev() {
        return dev;
      },
      get busy() {
        return !!wiz || dji.busy;
      },
      get wiz() {
        return wiz;
      },
      /* the simulator knows where every stick of this radio is */ get known() {
        return !!(match && match.device.mapping);
      },
      get block() {
        return gate.block;
      },
      get silent() {
        return performance.now() - at > 400;
      },
      get ch() {
        return ch;
      },
      get raw() {
        return raw;
      },
    };
  };
})();

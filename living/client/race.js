// Racing: a car on the Crater Ring, or whatever a player has made a course for: a boat, a ship between the stars. It drives here (ribbon.js: the road and the model; karting.js and
// arena.js: the Crater; course.js and stage.js: the courses of players). `pl` is the place where this page drives, everything is counted in its own size. The server is told what was
// pressed, drives the same car once more, judges laps and coins and says where the others are (../server/race.js). Virtual drivers follow from the clock alone, on every page alike.
// Racing changes nothing in anybody's world. The page looks from here while `on`.
(function () {
  'use strict';
  window.MMRace = function (app) {
    const { S, T, $, scene, gl, target, toast, post } = app,
      W = window.MMRibbon,
      KART = window.MMKarting,
      M = window.MMSolid,
      STARTS = window.MMStarts,
      TAU = Math.PI * 2,
      clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
      mix = (a, b, k) => a + (b - a) * k,
      hyp = Math.hypot,
      turnOf = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
    const el = (tag, cls, text) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text !== undefined) e.textContent = text;
        return e;
      },
      btn = (text, f, cls) => {
        const b = el('button', cls || '', text);
        b.type = 'button';
        b.onclick = f;
        return b;
      },
      txt = (e, t) => {
        if (e.textContent !== t) e.textContent = t;
      };
    const time = (ms) => {
        const c = Math.round(ms / 10);
        return (
          Math.floor(c / 6000) +
          ':' +
          String(Math.floor(c / 100) % 60).padStart(2, '0') +
          '.' +
          String(c % 100).padStart(2, '0')
        );
      },
      kept = (k, v) => {
        try {
          if (v !== undefined) localStorage.setItem(k, v);
          return localStorage.getItem(k) || '';
        } catch (e) {
          return '';
        }
      };
    const arena = window.MMArena({ T, scene, gl, body: app.body, say: (k) => S[k] }),
      ui = $('race-ui'),
      names = $('race-names'),
      touchy = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    arena.open(app.far);
    const stage = window.MMStage(app, arena.tools),
      crater = {
        id: 'karting',
        ver: '',
        sig: '',
        d: { ride: 'car' },
        K: arena.K,
        V: W.CAR,
        deep: KART.deep,
        frame: { x: 0, z: 0, s: 1 },
        laps: 2,
        name: S.raPlace,
        limit: 0,
        win: 'time',
        robots: 5,
        level: 0,
        root: scene,
        yard: arena.yard,
        gone: arena.gone,
        near: false,
        busy: 0,
        mid: [KART.CX, 0, KART.CZ],
        r: 66,
        door: [KART.CX - 43.5, 3.4, KART.CZ + 9],
        eye: [KART.CX - 26, 26, KART.CZ + 62],
        look: [KART.CX - 40, 0, KART.CZ],
        box: [KART.CX - 66, KART.CZ - 66, 132],
        get air() {
          return KART.track();
        },
      };
    let pl = crater,
      K = pl.K,
      R = K.main,
      L = W.round(K);
    const enter = (z) => {
        if (z === pl) return;
        pl = z;
        K = z.K;
        R = K.main;
        L = W.round(K);
        plan = null;
        best = record(z);
        if (mine) {
          mine.parent.remove(mine);
          mine = null;
        }
        if (ghost) {
          ghost.parent.remove(ghost);
          ghost = null;
        }
      },
      find = (id) => (id === 'karting' ? crater : stage.list.get(id)),
      places = () => [crater, ...stage.list.values()],
      world = (p, z = pl) => stage.out(z, p),
      craft = (z, color, no) => (z === crater ? arena.kart(color, no) : stage.craft(z.d, color, no)),
      pose = (z, ...a) => (z === crater ? arena.pose(...a) : stage.pose(...a));

    // ---------- the state of a race ----------
    let on = false,
      st = '',
      paused = false,
      me = null,
      heat = null,
      slot = 0,
      laps = 2,
      c = null,
      g = null,
      prev = [0, 0, 0],
      acc = 0,
      by = touchy ? 'touch' : 'keys',
      undo = null,
      home = null,
      going = false,
      sum = [0, 0, 0],
      full = false,
      times = [],
      res = null,
      lapNo = 0,
      lapAt = 0,
      finAt = 0,
      gasAt = 0,
      wrongT = 0,
      stuck = 0,
      idle = 0,
      had = 0,
      grabbed = 0,
      gate = -1,
      usual = 1,
      said = 0,
      tips = 0;
    const eye = new T.PerspectiveCamera(66, 1, 0.15, 420),
      record = (z) => {
        try {
          const o = JSON.parse(kept(z.sig ? 'mmRace:' + z.sig : 'mmRace') || 'null');
          return o && (z.sig || o.sig === 1) && o.ms > 0 && Array.isArray(o.p) ? o : { ms: 0, p: [] };
        } catch (e) {
          return { ms: 0, p: [] };
        }
      };
    // the best laps of the last few courses stay in this browser
    const keepBest = () => {
      if (!pl.sig) {
        kept('mmRace', JSON.stringify({ sig: 1, ms: best.ms, p: best.p }));
        return;
      }
      const l = [pl.sig, ...(kept('mmRaces') || '').split(' ').filter((e) => e && e !== pl.sig)];
      for (const e of l.splice(8))
        try {
          localStorage.removeItem('mmRace:' + e);
        } catch (x) {
          /* no storage */
        }
      kept('mmRaces', l.join(' '));
      kept('mmRace:' + pl.sig, JSON.stringify({ ms: best.ms, p: best.p }));
    };
    let best = record(crater);

    // ---------- one clock for everybody: the time of the server, from the answer that was the quickest ----------
    let off = null,
      quick = 1e9,
      offAt = 0;
    const sync = (t, sent, got) => {
        const rtt = got - sent;
        if (off !== null && rtt > quick + 4 && got - offAt < 30000) return;
        quick = rtt;
        offAt = got;
        off = t + rtt / 2 - got;
      },
      clock = () => performance.now() + (off || 0);

    // ---------- sitting down, a new start, getting out ----------
    async function take(id = 'karting') {
      const z = find(id);
      if (on || going || !z) return;
      if (!z.K) stage.draw(z);
      going = true;
      const t0 = performance.now();
      let r = null;
      try {
        r = await post('race', { go: 1, c: id, b: record(z).ms || undefined });
      } catch (e) {
        r = null;
      }
      going = false;
      if (!r || !r.k) {
        toast(r && r.error === 'full' ? S.raFull : r && r.error === 'closed' ? S.raClosed : S.lost, 3000);
        return;
      }
      enter(z);
      sync(r.t, t0, performance.now());
      if (app.fly.on) app.fly.land();
      $('toast').classList.remove('on');
      me = r;
      sum = r.sum.slice();
      on = true;
      home = app.place();
      undo = app.hold(z.mid[0], z.mid[2], Math.min(0, z.level));
      usual = gl.getPixelRatio();
      settled = calmAt = performance.now() + 2500;
      bad = 0;
      quality(looks);
      document.body.classList.add('racing');
      ui.hidden = false;
      panel(null);
      $('rc-sit').hidden = true;
      radio();
      full = false;
      tips = 0;
      known();
      ui.classList.toggle('coins', pl.win === 'coins');
      ui.classList.toggle('sub', pl.d.ride === 'submarine');
      fresh(r.heat, r.slot);
      counts();
      app.near();
    }
    function fresh(h, s) {
      heat = told(h);
      laps = heat.laps;
      slot = s;
      sim = W.stand(K, slot);
      c = sim.c;
      g = sim.g;
      prev = W.spot(c);
      acc = 0;
      log = [];
      base = 0;
      away = false;
      ackAt = performance.now();
      times = [];
      ranked = 0;
      res = null;
      lapNo = 0;
      lapAt = 0;
      finAt = 0;
      gate = -1;
      st = 'grid';
      swoop = performance.now();
      camYaw = c.yaw;
      camY = null;
      run = null;
      grabbed = 0;
      had = worth();
      panel(null);
      said = 9;
      own(true);
      for (const e of cars.values()) e.far = null;
      big('');
    }
    const told = (h) => ({
      id: h[0],
      start: h[1],
      seed: h[2],
      level: h[3],
      laps: h[4],
      robots: h[5],
      c: h[6] || 'karting',
      ver: h[7] || '',
      big: !!h[8],
    });
    function land(stay) {
      if (!on) return;
      const k = me && me.k;
      on = false;
      st = '';
      paused = false;
      document.body.classList.remove('racing');
      ui.hidden = true;
      panel(null);
      own(false);
      if (ghost) ghost.visible = false;
      const at = world(W.spot(c));
      shade1.hidden = true;
      dear();
      hum(0);
      down.clear();
      wheel.free();
      if (k) post('race', { k, bye: 1 }).catch(() => {});
      me = null;
      heats = heat && clock() < heat.start + 1000 * 300 ? [] : heats;
      undo(stay ? at[0] : home.x, stay ? at[2] : home.z);
    }
    addEventListener('pagehide', () => {
      if (me)
        try {
          navigator.sendBeacon(
            app.API + 'race',
            new Blob([JSON.stringify({ k: me.k, bye: 1 })], { type: 'application/json' }),
          );
        } catch (e) {
          /* it leaves by itself after some seconds */
        }
    });
    // from the car into the air: a drone starts before the start gate of the same track, so that its lap counts from the first gate on
    function toDrone() {
      const q = pl.air && pl.air.gates[0];
      if (!q) return;
      land(true);
      toast(S.flWait, 2500);
      app.fly.take({ x: q.x, y: q.y, z: q.z, m: pl.m || pl.id, gate: q });
      setTimeout(() => {
        if (app.fly.on) toast(by === 'touch' ? S.raBackT : S.raBack, 6000);
      }, 9000);
    }
    const pause = () => {
        if (!on || paused || st === 'end') return;
        paused = true;
        hum(0);
        down.clear();
        wheel.free();
        menu();
      },
      resume = () => {
        paused = away = false;
        panel(null);
      };

    // ---------- keys, a radio or a gamepad, two thumbs ----------
    const down = new Set(),
      has = (...l) => l.some((k) => down.has(k)),
      u = { gas: 0, brake: 0, steer: 0, slide: 0, lift: 0 };
    let rad = null,
      padAt = 0,
      held = 0,
      hot = '';
    function radio() {
      const F = app.fly,
        set = F.state.set,
        pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
      if (
        rad ||
        !F.radio ||
        !(set.by === 'radio' || pads.some((p) => p.mapping !== 'standard' && Object.keys(set.profiles || {}).length))
      )
        return;
      F.radio()
        .then((r) =>
          r.again().then((ok) => {
            if (!ok) return;
            if (!rad) wire(r);
            rad = r;
            if (on) by = 'radio';
          }),
        )
        .catch(() => {});
    }
    // the switches of the radio do here what they do in the air; false: it is not our turn, somebody else is driving or flying
    function wire(r) {
      const mine = (f) => () => {
          if (!on) return false;
          f();
          return true;
        },
        home = mine(() => {
          if (st === 'end') again();
          else if (!paused) reset();
        });
      r.on('back', home);
      r.on('start', home);
      r.on(
        'pause',
        mine(() => {
          if (paused) resume();
          else pause();
        }),
      );
      r.on(
        'sound',
        mine(() => $('snd').click()),
      );
    }
    // the windows of a race with the sticks of the radio, as in the flight (sticks-menu.js): up, down, right is yes, left is back
    const stickMenu = window.MMSticksMenu({
      sticks: () => {
        const s = on && by === 'radio' && rad && rad.dev && !rad.busy ? rad.sticks() : null;
        return s && s.live ? s : null;
      },
      box: () => ($('rc-panel').hidden ? null : $('rc-panel')),
      back: () => {
        if (paused) resume();
      },
      idle: () => false,
      open: () => {},
    });
    setInterval(stickMenu.step, 45);
    // the keys a pilot chose for the drone drive the car as well; the arrows always do
    const his = app.fly.state.set,
      mykey = (name, code) => (rad ? rad.key(name) : (his.keys || {})[name]) || code;
    const pad = () => {
        const l = navigator.getGamepads ? navigator.getGamepads() : [];
        for (const p of l) if (p && p.connected && p.mapping === 'standard') return p;
        return null;
      },
      dead = (v, d = 0.08) => (Math.abs(v) < d ? 0 : (Math.sign(v) * (Math.abs(v) - d)) / (1 - d));
    function wish(now, dt) {
      // what flies or dives goes on by itself: up, down, left and right are for the hands, the gas is not
      const rise = !!pl.V.rise,
        k = rise
          ? {
              gas: 0,
              lift: (has('ArrowUp', mykey('fwd', 'KeyW')) ? 1 : 0) - (has('ArrowDown', mykey('back', 'KeyS')) ? 1 : 0),
              brake: has('ShiftLeft', 'ShiftRight') ? 1 : 0,
              steer:
                (has('ArrowRight', mykey('right', 'KeyD')) ? 1 : 0) - (has('ArrowLeft', mykey('left', 'KeyA')) ? 1 : 0),
              slide: has('Space') ? 1 : 0,
            }
          : {
              lift: 0,
              gas: has('ArrowUp', mykey('fwd', 'KeyW')) ? 1 : 0,
              brake: has('ArrowDown', mykey('back', 'KeyS')) ? 1 : 0,
              steer:
                (has('ArrowRight', mykey('right', 'KeyD')) ? 1 : 0) - (has('ArrowLeft', mykey('left', 'KeyA')) ? 1 : 0),
              slide: has('Space', 'ShiftLeft', 'ShiftRight') ? 1 : 0,
            };
      let soft = true;
      if (k.gas || k.brake || k.steer || k.lift) by = 'keys';
      const p = pad();
      if (p) {
        const b = (i) => (p.buttons[i] ? p.buttons[i].value : 0),
          s = dead(p.axes[0], 0.1) || b(15) - b(14),
          gas = Math.max(b(7), b(0)),
          brake = b(6);
        if (Math.abs(s) > 0.2 || gas > 0.2 || brake > 0.2) by = 'pad';
        if (by === 'pad') {
          Object.assign(k, {
            gas,
            brake,
            steer: Math.sign(s) * Math.pow(Math.abs(s), 1.3),
            slide: b(1) > 0.5 || b(5) > 0.5 ? 1 : 0,
            lift: rise ? -dead(p.axes[1], 0.1) || b(12) - b(13) : 0,
          });
          soft = false;
        }
        if (now > padAt && (b(3) > 0.5 || b(8) > 0.5)) {
          padAt = now + 600;
          reset();
        }
        if (now > padAt && b(9) > 0.5) {
          padAt = now + 600;
          if (paused) resume();
          else pause();
        }
        if (now > padAt && st === 'end' && now - finAt > 1500 && b(0) > 0.5) {
          padAt = now + 900;
          again();
        }
      }
      // the radio of a drone: the right stick steers and gives gas, the throttle is gas as well. Whatever the hands know works
      if (rad && rad.dev) {
        rad.step(now);
        const h = rad.sticks(),
          w = W.sticks(h);
        if (h.live && (Math.abs(w.steer) > 0.25 || w.gas > 0.3 || w.brake > 0.3)) by = 'radio';
        if (by === 'radio' && h.live) {
          Object.assign(k, w);
          if (rise) {
            k.lift = -dead(h.pitch);
            k.brake = 0;
          }
          soft = false;
        }
      }
      if (by === 'touch') {
        k.brake = hot === 'brake' ? 1 : 0;
        k.gas = k.brake ? 0 : 1;
        k.slide = hot === 'slide' ? 1 : 0;
        k.steer = Math.sign(wheel.x) * Math.pow(Math.abs(wheel.x), 1.25);
        k.lift = rise ? -wheel.y : 0;
        soft = false;
      }
      if (rise) k.gas = k.brake ? 0 : 1;
      u.lift = soft ? clamp(u.lift + clamp(k.lift - u.lift, -dt * 8, dt * 8), -1, 1) : k.lift;
      held = soft
        ? clamp(
            held +
              clamp(
                k.steer - held,
                -dt * (k.steer * held > 0 || !held ? 6 : 11),
                dt * (k.steer * held > 0 || !held ? 6 : 11),
              ),
            -1,
            1,
          )
        : k.steer;
      if (k.gas > 0.5 && !gasAt && !rise) gasAt = now;
      if (k.gas <= 0.5) gasAt = 0;
      u.gas = k.gas;
      u.brake = k.brake;
      u.slide = k.slide;
      u.steer = held;
      ui.classList.toggle('touch', by === 'touch');
    }
    addEventListener(
      'keydown',
      (e) => {
        if (!on || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
        const inside = $('rc-panel').contains(document.activeElement) && document.activeElement !== document.body;
        if (inside && /^(Enter|Tab|Space)$/.test(e.code)) {
          e.stopImmediatePropagation();
          return;
        }
        if (e.code === 'Tab') return;
        e.stopImmediatePropagation();
        if (/^(Key|Arrow|Space|Shift|Escape|Enter)/.test(e.code)) e.preventDefault();
        if (e.repeat) return;
        if (e.code === 'Escape' || e.code === mykey('pause', 'KeyP')) {
          if (st === 'end') land();
          else if (paused) resume();
          else pause();
          return;
        }
        if (st === 'end' && e.code === 'Enter') {
          again();
          return;
        }
        if (paused) {
          if (e.code === 'Enter') resume();
          return;
        }
        down.add(e.code);
        if (e.code === mykey('home', 'KeyR')) reset();
        else if (e.code === 'KeyF') toDrone();
        else if (e.code === mykey('sound', 'KeyM')) $('snd').click();
      },
      true,
    );
    addEventListener(
      'keyup',
      (e) => {
        if (!on) return;
        down.delete(e.code);
        if (!$('rc-panel').contains(document.activeElement)) e.stopImmediatePropagation();
      },
      true,
    );
    addEventListener('blur', () => down.clear());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pause();
    });
    // the left thumb steers from wherever it came down; the right one has the brake and the drift
    const wheel = (() => {
      const b = el('div', 'fl-stick');
      b.id = 'rc-l';
      b.append(el('i'));
      const s = {
        b,
        id: null,
        x: 0,
        y: 0,
        x0: 0,
        y0: 0,
        take(e) {
          s.id = e.pointerId;
          s.x0 = e.clientX;
          s.y0 = e.clientY;
          b.style.left = e.clientX + 'px';
          b.style.top = e.clientY + 'px';
          b.classList.add('on');
          s.move(e);
        },
        move(e) {
          const r = 52,
            d = e.clientX - s.x0;
          if (Math.abs(d) > r) s.x0 = e.clientX - Math.sign(d) * r;
          s.x = clamp(d / r, -1, 1);
          if (pl.V.rise) {
            const h = e.clientY - s.y0;
            if (Math.abs(h) > r) s.y0 = e.clientY - Math.sign(h) * r;
            s.y = clamp(h / r, -1, 1);
          }
          b.firstChild.style.transform = `translate(${s.x * 40}px,${s.y * 40}px)`;
        },
        free() {
          s.id = null;
          s.x = s.y = 0;
          b.classList.remove('on');
          b.style.left = b.style.top = '';
          b.firstChild.style.transform = '';
        },
      };
      return s;
    })();
    ui.addEventListener('contextmenu', (e) => e.preventDefault());
    ui.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, #rc-panel')) return;
      if (e.pointerType === 'mouse') return;
      e.preventDefault();
      by = 'touch';
      if (wheel.id === null && e.clientX < innerWidth * 0.6) {
        ui.setPointerCapture(e.pointerId);
        wheel.take(e);
      }
    });
    ui.addEventListener('pointermove', (e) => {
      if (wheel.id === e.pointerId) wheel.move(e);
    });
    for (const t of ['pointerup', 'pointercancel'])
      ui.addEventListener(t, (e) => {
        if (wheel.id === e.pointerId) wheel.free();
      });
    const pedal = (id, what, text) => {
      const b = btn(text, null, 'rc-pedal');
      b.id = id;
      let who = null;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        by = 'touch';
        who = e.pointerId;
        hot = what;
        b.classList.add('on');
        try {
          b.setPointerCapture(who);
        } catch (x) {
          /* the finger is gone already */
        }
      });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'])
        b.addEventListener(t, (e) => {
          if (e.pointerId === who) {
            who = null;
            if (hot === what) hot = '';
            b.classList.remove('on');
          }
        });
      return b;
    };

    // ---------- driving ----------
    // sim: the car and how far it is; log: what was pressed and the server has not driven yet, base: the number of its first entry; every entry knows when and where it ended
    const STEP = W.STEP;
    let sim = null,
      log = [],
      base = 0,
      ackAt = 0,
      mends = 0;
    const note = (p, now) => {
      let e = log[log.length - 1];
      if (p[0] && e && !e.shut && e.u[0] && e.u[0] < 100 && p.every((v, i) => !i || v === e.u[i])) e.u[0] += p[0];
      else log.push((e = { u: p, shut: !p[0] }));
      e.t = now + (off || 0) - heat.start - Math.max(0, acc) * 1000;
      e.at = W.spot(c);
    };
    // the server has got the car somewhere else (another browser counts a little differently): its car it is, and what was pressed since then once more
    function mend(a, now) {
      mends++;
      sim = W.unpack(K, slot, a);
      for (const e of log) {
        if (!e.u[0]) {
          if (e.u[1]) sim.c.boost = 0.8;
          else W.back(K, sim);
        } else for (let i = 0, k = W.keys(e.u.slice(1)); i < e.u[0]; i++) W.step(K, sim, k, pl.V, pl.deep);
        e.at = W.spot(sim.c);
      }
      c = sim.c;
      g = sim.g;
      prev = W.spot(c);
      const n = Math.floor(g.top / L);
      if (st === 'race' && n > lapNo) line(now, n);
    }
    function reset() {
      if (!on || st !== 'race' || !c) return;
      W.back(K, sim);
      settle();
      note([0], performance.now());
    }
    // the car stands somewhere else all at once
    function settle() {
      c = sim.c;
      prev = W.spot(c);
      camYaw = c.yaw;
      camY = null;
      held = 0;
      wrongT = 0;
      app.tune('g4 c5', 700, 'triangle', 0.06);
    }
    // after the finish the car rolls out by itself, each to a place of its own
    const roll = { gas: 0, brake: 0, steer: 0, slide: 0, lift: 0 };
    function coast() {
      const o = {};
      (c.on || R).at(c.s + 7, slot % 2 ? 2.2 : -2.2, o);
      const stop = K.line ? L + 1 : pl.limit ? 0 : L * laps + Math.min(52, L * 0.4) - slot * 5;
      roll.steer = clamp(turnOf(Math.atan2(o.x - c.x, -(o.z - c.z)), c.yaw) * 2.2, -1, 1);
      const v = W.speed(c);
      roll.gas = v < 7 && g.top < stop - 6 ? 0.5 : 0;
      roll.brake = v > 9 || g.top > stop ? (v > 0.8 ? 0.35 : 0) : 0;
      return roll;
    }
    function drive(now, dt) {
      if (st === 'grid') {
        u.steer = 0;
        if (clock() < heat.start) return;
        st = 'race';
        lapAt = now;
        run = { t0: now, at: 0, p: [] };
        big(S.raGo, 900);
        app.tune('c6:3', 260, 'square', 0.07);
        if (gasAt && now - gasAt < 420) {
          c.boost = 0.8;
          note([0, 1], now);
          tip(S.raGood, 1600);
        }
      }
      if (pl.limit && st === 'race' && clock() >= heat.start + pl.limit) {
        st = 'end';
        finAt = now;
        app.tune('c5 e5 g5 c6:3', 600, 'square', 0.07);
        big(S.raTime, 1800);
        end();
      }
      prev = W.spot(c);
      if (st !== 'race' && now - finAt > 20000) return;
      const was = g.top,
        w = W.press(st === 'race' ? u : coast(), pl.V),
        k = W.keys(w);
      acc += Math.min(dt, 0.1);
      let n1 = 0,
        fell = false;
      for (; acc >= STEP; acc -= STEP) {
        n1++;
        if (W.step(K, sim, k, pl.V, pl.deep)) {
          fell = true;
          c = sim.c;
          continue;
        }
        if (c.hit > 5 && now > said) {
          said = now + 220;
          app.tune('c2', 900, 'square', Math.min(0.12, c.hit * 0.012));
          shake = Math.min(1, c.hit * 0.06);
        }
        if (c.land > 5) {
          shake = Math.min(1, c.land * 0.07);
          app.tune('e2', 900, 'triangle', 0.1);
        }
      }
      if (n1) note([n1, ...w], now);
      const n = Math.floor(g.top / L),
        q = W.passed(K, g.top).n;
      if (g.top >= 0 && q !== gate) gate = q;
      if (g.top >= 0 && (was < 0 || n > Math.floor(was / L))) line(now, n);
      if (run && st === 'race' && now - run.at >= 100) {
        run.at = now;
        run.p.push([
          Math.round(now - run.t0),
          Math.round(c.x * 20),
          Math.round((c.y + c.up) * 20),
          Math.round(c.z * 20),
          Math.round(c.yaw * 100),
        ]);
        if (run.p.length > 2400) run = null;
      }
      if (fell) {
        if (st === 'race') tip(S.raFell, 1800);
        settle();
      }
      coins1(now);
      const way = c.vx * c.tx + c.vz * c.tz;
      wrongT = st === 'race' && way < -3 && !c.air ? wrongT + dt : 0;
      if (wrongT > 1.2) tip(by === 'touch' ? S.raWrongT : S.raWrong, 1200);
      stuck = st === 'race' && u.gas > 0.4 && !c.air && W.speed(c) < 2 ? stuck + dt : 0;
      if (stuck > 1.4) tip(by === 'touch' ? S.raStuckT : S.raStuck, 1200);
      idle = st === 'race' && W.speed(c) < 1 && u.gas < 0.1 ? idle + dt : 0;
      if (idle > 5) {
        idle = 0;
        tip(how(), 6000);
      }
    }
    // the line: one lap is over, the next begins
    function line(now, n) {
      if (st !== 'race') return;
      if (n > 0) {
        times.push(now - lapAt);
        const ms = times[times.length - 1];
        big(time(ms), 1800);
        app.tune(n >= laps ? 'c5 e5 g5 c6:3' : 'g5 c6', 600, 'square', 0.07);
        if (run) run.ms = ms;
        done = run;
        lapAt = now;
        run = n < laps ? { t0: now, at: 0, p: [] } : null;
      }
      lapNo = n;
      if (n >= laps) {
        st = 'end';
        finAt = now;
        end();
      }
    }
    // the way of the lap that was just driven becomes the ghost, when the server says that the lap is good and it was the best
    let run = null,
      done = null,
      ranked = 0;
    /* the place in the table of all, for the window at the end */ function judged(d) {
      const [n, ms, , rank] = d;
      if (ms) times[n - 1] = ms;
      else if (n) toast(S.raVoid, 2600);
      if (rank) ranked = rank;
      if (ms && done && (!best.ms || ms < best.ms)) {
        const first = !best.ms;
        best.ms = ms;
        best.p = done.p;
        keepBest();
        if (!first) tip(S.say('raBest', { time: time(ms) }), 4000);
      }
      if (st === 'end') end();
      else if (rank) tip(S.say('raRank', { n: rank }), 3000);
    }
    function coins1(now) {
      if (st !== 'race') return;
      const a = prev,
        b = W.spot(c);
      if (Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < 0.01) return;
      for (let i = 0; i < K.coins.length; i++) {
        const q = K.coins[i];
        if (
          Math.abs(q[0] - b[0]) > 5 ||
          Math.abs(q[2] - b[2]) > 5 ||
          (pl.gone.get(i) || 0) > now ||
          M.passed(a, b, q) > 1.65
        )
          continue;
        pl.gone.set(i, now + 40000);
        grabbed++;
        if (!full) {
          sum[q[3]]++;
          counts();
          if (!kept('mmRaceCoin')) {
            kept('mmRaceCoin', '1');
            tip(S.raCoin, 6000);
          }
        }
        app.burst(...world(q), q[3] ? ['#ffffff', '#e3e9f0'] : ['#ffd23f', '#e39a4f'], 7, 2, 2, 12, 0);
        app.tune(q[3] ? 'e6 b6' : 'b5 e6', 900, 'square', 0.045);
      }
    }

    // ---------- the others: people from the server, virtual drivers from the clock ----------
    const cars = new Map(),
      O = {},
      P = {};
    let heats = [],
      shown = 0;
    function car1(z, id, color, no, who) {
      const e = { id, z, g: craft(z, color, no), tag: el('div', 'fl-tag'), at: null, far: null, keep: 0 };
      e.g.userData.air = 1;
      e.tag.append(el('b', '', who), el('span'));
      if (no !== undefined) e.tag.classList.add('rc-bot');
      z.root.add(e.g);
      names.append(e.tag);
      cars.set(id, e);
      return e;
    }
    function gone(e) {
      e.z.root.remove(e.g);
      e.tag.remove();
      cars.delete(e.id);
    }
    const nameOf = (name, no) => name || S.say('raGuest', { n: no });
    // the course of a heat, when the page knows it as it is now
    const spotOf = (h) => {
      const z = find(h.c);
      return z && z.ver === h.ver ? z : null;
    };
    function crowd(l, now, ago) {
      for (const r of l || []) {
        const id = 'p' + r[0];
        if (me && r[0] === me.id) continue;
        let e = cars.get(id);
        const h = heats.find((q) => q.id === r[11]),
          z = on ? pl : h && spotOf(h);
        if (e && e.z !== z) {
          gone(e);
          e = null;
        }
        if (!z || !z.root) continue;
        if (!e) e = car1(z, id, r[3], undefined, nameOf(r[1], r[2]));
        Object.assign(e, {
          p: r.slice(4, 7),
          yaw: r[7],
          v: r.slice(8, 11),
          heat: r[11],
          seen: now - (r[12] === undefined ? ago : r[12]),
          keep: now + 2500,
          mate: !!(heat && on && r[11] === heat.id),
        });
      }
    }
    // where nobody races some virtual drivers go round, so that one sees from afar what this place is for
    const calm = (z, t) => {
      const h = {
        id: 0,
        start: Math.floor(t / 36e5) * 36e5 - 6e4,
        seed: 7,
        level: 0.8,
        laps: 1e6,
        robots: [0, 2, 5, 6],
      };
      return z === crater
        ? h
        : z.K.line || z.limit || !z.robots
          ? null
          : Object.assign(h, { id: z.id + z.ver, robots: [0, 1, 2].slice(0, z.robots) });
    };
    function others(now, dt) {
      const t = off === null ? Date.now() : clock(),
        eyeAt = on ? eye.position : app.cam.position,
        at0 = app.fly.on ? eyeAt : target,
        seen = new Set();
      let calmest = null,
        cd = 60;
      shown = 0;
      if (!on)
        for (const z of stage.list.values())
          if (z.near) {
            const d = hyp(at0.x - z.mid[0], at0.z - z.mid[2]) - z.r;
            if (d < cd) {
              cd = d;
              calmest = z;
            }
          }
      for (const z of places()) {
        if (on ? z !== pl : !z.near) continue;
        let l = on ? (heat ? [heat] : []) : heats.filter((h) => spotOf(h) === z);
        if (!on && !l.some((h) => t < h.start + 150000)) {
          const h = z === crater || z === calmest ? calm(z, t) : null;
          l = h && !(z === crater && off === null) ? [h] : [];
        }
        z.busy = l.length ? now + 500 : 0;
        const Q = z.K,
          Rz = Q.main,
          s0 = Q.s0 || 0,
          Lz = W.round(Q);
        for (const h of l)
          for (const no of h.robots) {
            const sl = Q.slots[no],
              T0 = (t - h.start) / 1000,
              T1 = z.limit ? Math.min(T0, z.limit / 1000) : T0;
            W.robot(Rz, Q.pace, h.level, h.seed, no, sl.back, T1, O);
            if (O.s > Lz * h.laps + 60) continue;
            const id = 'r' + h.id + ':' + no,
              k = clamp(T1 / 3, 0, 1);
            let e = cars.get(id);
            if (!e) e = car1(z, id, '', no, S.say('raBot', { n: no + 1 }));
            Rz.at(O.s + s0, mix(sl.lat, O.lat, k * k * (3 - 2 * k)), P);
            const o = e.at,
              v = T1 > 0 && T1 === T0 ? O.v : 0;
            let yaw = P.yaw;
            if (o && v > 2 && dt > 0) {
              const dx = P.x - o[0],
                dz = P.z - o[2];
              if (hyp(dx, dz) > 0.02 && hyp(dx, dz) < 6) yaw = Math.atan2(dx, -dz);
            }
            e.yaw = e.yaw === undefined ? yaw : e.yaw + turnOf(yaw, e.yaw) * Math.min(1, dt * 12);
            e.at = [P.x, P.y, P.z];
            e.far = O.s;
            e.mate = on;
            e.keep = now + 400;
            e.v = [Math.sin(yaw) * v, 0, -Math.cos(yaw) * v];
            pose(z, e.g, P.x, P.y, P.z, e.yaw, P.sl, v, clamp(P.k * 11, -1, 1), 0, dt);
            seen.add(e);
          }
      }
      for (const e of [...cars.values()]) {
        const z = e.z;
        if (now > e.keep || (!z.near && !on) || (!seen.has(e) && !e.p)) {
          gone(e);
          continue;
        }
        if (!seen.has(e)) {
          const q = Math.min(0.7, (now - e.seen) / 1000),
            x = e.p[0] + e.v[0] * q,
            y = e.p[1] + e.v[1] * q,
            w = e.p[2] + e.v[2] * q;
          if (!e.at || hyp(x - e.at[0], y - e.at[1], w - e.at[2]) > 14) {
            e.at = [x, y, w];
            e.turn = e.yaw;
          } else {
            const k = 1 - Math.exp(-dt * 9),
              s = [e.v[0] * dt, e.v[1] * dt, e.v[2] * dt];
            e.at[0] += s[0] + (x - e.at[0] - s[0]) * k;
            e.at[1] += s[1] + (y - e.at[1] - s[1]) * k;
            e.at[2] += s[2] + (w - e.at[2] - s[2]) * k;
          }
          e.turn += turnOf(e.yaw, e.turn) * (1 - Math.exp(-dt * 10));
          const Rz = z.K.main,
            n = Rz.len,
            s0 = z.K.s0 || 0;
          Rz.find(e.at[0], e.at[1], e.at[2], -1, 0, O);
          const v = hyp(e.v[0], e.v[2]);
          if (e.far === null) {
            e.far = z.K.line ? O.s - s0 : O.s > n / 2 ? O.s - n : O.s;
            e.s = O.s;
          } else {
            let d = O.s - e.s;
            if (!z.K.line) {
              d %= n;
              if (d > n / 2) d -= n;
              if (d < -n / 2) d += n;
            }
            if (Math.abs(d) < 60) e.far += d;
            e.s = O.s;
          }
          pose(z, e.g, e.at[0], e.at[1], e.at[2], e.turn, Math.abs(O.y - e.at[1]) < 0.5 ? O.sl : 0, v, 0, 0, dt);
        }
        const s = z.frame.s,
          w = world([e.at[0], e.at[1] + 1.9, e.at[2]], z),
          far = hyp(w[0] - eyeAt.x, w[1] - eyeAt.y, w[2] - eyeAt.z) / s,
          there = on || app.fly.on || (z === crater ? app.level() >= 0 : app.vis(z.level));
        e.g.visible = there && !(on && far < 2.6);
        /* cars go through each other, so nobody can stand in the way of somebody else; the other one is see-through then */ arena.thin(
          e.g,
          on &&
            far < 12 &&
            (far < 4.6 || (hyp(e.at[0] - c.x, e.at[2] - c.z) < 2.5 && Math.abs(e.at[1] - c.y - c.up) < 2)),
        );
        e.g.scale.setScalar(on ? 1.12 : app.fly.on ? 1.2 : 1.5);
        shown++;
        const d = e.tag.lastChild,
          note = on && e.mate && far < 60 && st === 'race' ? S.say('flM', { n: Math.round(far) }) : '';
        txt(d, note);
        mark(
          e.tag,
          w[0],
          w[1],
          w[2],
          on ? far < 45 && far > 3 && Math.abs(e.at[1] - c.y) < 5 : there && far * s < (z === crater ? 130 : 45),
        );
      }
    }
    const V = new T.Vector3();
    function mark(e, x, y, z, ok) {
      const cm = on ? eye : app.cam;
      V.set(x, y, z).applyMatrix4(cm.matrixWorldInverse);
      if (!ok || V.z > -1) {
        e.hidden = true;
        return;
      }
      V.applyMatrix4(cm.projectionMatrix);
      if (Math.abs(V.x) > 0.96 || Math.abs(V.y) > 0.94) {
        e.hidden = true;
        return;
      }
      e.hidden = false;
      e.style.transform = `translate(${(((V.x + 1) / 2) * innerWidth).toFixed(1)}px,${(((1 - V.y) / 2) * innerHeight).toFixed(1)}px)`;
    }
    // from the poll of the page, while this page does not race itself
    function live(r) {
      if (on) return;
      if (!r) {
        heats = [];
        return;
      }
      const now = performance.now();
      if (off === null || now - offAt > 20000) {
        off = r.t + 60 - now;
        quick = 1e8;
        offAt = now;
      }
      heats = r.h.map(told);
      crowd(r.d, now, 250);
    }

    // ---------- talking to the server ----------
    let sending = false,
      sentAt = 0,
      fails = 0,
      away = false; // away: the server has given the seat to others while this driver rested
    async function send(now, next) {
      sending = true;
      sentAt = now;
      const mine0 = me,
        b = { k: me.k };
      if (next) b.next = 1;
      else if (log.length) {
        let n = 0,
          i = 0;
        while (i < log.length && i < 380 && n + log[i].u[0] <= 1200) n += log[i++].u[0];
        const e = log[i - 1];
        e.shut = true;
        Object.assign(b, {
          h: heat.id,
          i: base,
          u: log.slice(0, i).map((q) => q.u),
          t: +e.t.toFixed(1),
          e: e.at.map((v) => +v.toFixed(3)),
        });
      }
      const t0 = performance.now();
      try {
        const r = await post('race', b);
        fails = 0;
        if (me !== mine0 || !on) return;
        if (r.error === 'gone' && !next && (paused || st === 'end')) {
          away = true;
          return;
        }
        if (r.error === 'gone') {
          const t1 = performance.now(),
            n = await post('race', { go: 1, c: pl.id, b: best.ms || undefined });
          if (on && !n.k && n.error !== 'full') {
            land();
            toast(S.raGone, 5000);
            return;
          }
          if (on && n.k) {
            me = n;
            sync(n.t, t1, performance.now());
            fresh(n.heat, n.slot);
            toast(S.raAnew, 2600);
          }
        } else hear(r, t0, next);
      } catch (e) {
        if (++fails === 12) toast(S.lost, 3000);
      } finally {
        sending = false;
      }
    }
    function hear(r, t0, next) {
      const now = performance.now();
      sync(r.t, t0, now);
      {
        const h = told(r.heat);
        if (h.ver !== pl.ver) {
          /* the maker has just changed the course: as soon as the page has the new one, a new start on it */ const z =
            spotOf(h);
          if (st !== 'wait') {
            st = 'wait';
            log = [];
            big(S.raNew);
          }
          if (!z) return;
          if (!z.K) stage.draw(z);
          big('');
          enter(z);
          fresh(r.heat, r.slot);
          counts();
          return;
        }
      }
      if (!heat || r.heat[0] !== heat.id) {
        if (!next && st !== 'end' && st !== 'grid') return;
        fresh(r.heat, r.slot);
      } else {
        heat = told(r.heat);
        if (st === 'grid' && r.slot !== slot) fresh(r.heat, r.slot);
        if (r.ack > base) {
          log.splice(0, r.ack - base);
          base = r.ack;
          ackAt = now;
        } else if (!log.length) ackAt = now;
        if (r.fix) mend(r.fix, now);
        if (r.early && acc > -0.05) acc -= r.early / 1000;
        if (now - ackAt > 9000) {
          ackAt = now;
          setTimeout(() => {
            if (on && me) {
              st = 'wait';
              send(performance.now(), true);
              toast(S.raAnew, 2600);
            }
          }, 60);
        }
      }
      crowd(r.o, now, 0);
      app.fly.live(r.fly);
      for (const [i, k] of r.got) {
        if ((pl.gone.get(i) || 0) < now) pl.gone.set(i, now + 40000);
        if (k < 0 && !full) {
          full = true;
          toast(S.raDay, 4200);
        }
      }
      if (r.full && !full) {
        full = true;
        toast(S.raDay, 4200);
      }
      sum = r.sum.slice();
      counts();
      if (r.res) {
        res = r.res;
        if (st === 'end') table();
      }
      if (r.done) judged(r.done);
    }
    function again() {
      if (!on || st !== 'end') return;
      panel(null);
      st = 'wait';
      away = false;
      big(S.flWait);
      const go = () => {
        if (on && st === 'wait') {
          if (sending) setTimeout(go, 60);
          else
            send(performance.now(), true).then(() => {
              if (on && st === 'wait') {
                st = 'end';
                big('');
                end();
              }
            });
        }
      };
      go();
    }

    // ---------- the picture ----------
    const LOOKS = [
      [1.6, 2, 2048, 300],
      [1.25, 3, 1024, 260],
      [1, 4, 1024, 220],
      [0.9, 8, 1024, 180],
      [0.75, 20, 1024, 150],
    ];
    let looks = touchy ? 1 : 0,
      count = 0,
      slowN = 0,
      slowAt = 0,
      slowLast = 0,
      settled = 0,
      bad = 0,
      calmAt = 0,
      upAt = -1e9,
      hold = 9000,
      camYaw = 0,
      camY = null,
      swoop = 0,
      shake = 0,
      fov = 66;
    const sun = scene.children.find((o) => o.isDirectionalLight);
    function shade(m) {
      if (sun.shadow.mapSize.x !== m) {
        sun.shadow.mapSize.set(m, m);
        if (sun.shadow.map) {
          sun.shadow.map.dispose();
          sun.shadow.map = null;
        }
      }
      gl.shadowMap.needsUpdate = true;
    }
    function quality(n) {
      looks = n;
      slowN = 0;
      gl.shadowMap.autoUpdate = false;
      gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, LOOKS[n][0]));
      shade(LOOKS[n][2]);
    }
    function dear() {
      gl.shadowMap.autoUpdate = true;
      gl.setPixelRatio(usual);
      shade(2048);
    }
    function pace(now) {
      if (++count % LOOKS[looks][1] === 0) gl.shadowMap.needsUpdate = true;
      const gap = now - slowLast;
      slowLast = now;
      if (paused || gap > 600 || now < settled) {
        slowN = 0;
        return;
      }
      if (!slowN++) {
        slowAt = now;
        return;
      }
      const span = now - slowAt,
        one = span / (slowN - 1);
      if (span < 900) return;
      slowN = 0;
      // two slow seconds in a row: a simpler picture. Smooth for a while: a better one again, and when that was too much, the next try comes much later
      if (one > 21) {
        if (++bad < 2 && one < 40) return;
        bad = 0;
        if (looks < LOOKS.length - 1) {
          if (now - upAt < 6000) hold = Math.min(6e5, hold * 3);
          quality(looks + 1);
        }
        calmAt = now;
      } else {
        bad = 0;
        if (one > 17.6) calmAt = now;
        else if (looks > 0 && now - calmAt > hold) {
          upAt = calmAt = now;
          quality(looks - 1);
        }
      }
    }
    const A = new T.Vector3(),
      B = new T.Vector3(),
      ease = (k) => k * k * (3 - 2 * k);
    function camera(now, dt) {
      const tall = innerWidth < innerHeight,
        v = W.speed(c),
        cy = c.y + c.up,
        d = tall ? 6.6 : 5.7,
        way = v > 4 && !c.air ? Math.atan2(c.vx, -c.vz) : c.yaw,
        back = Math.abs(turnOf(way, c.yaw)) > 1.6,
        aim = back ? c.yaw : c.yaw + turnOf(way, c.yaw) * 0.55;
      camYaw += turnOf(aim, camYaw) * (1 - Math.exp(-dt * 7));
      fov += ((tall ? 80 : 62) + Math.min(15, v * 0.5) + (c.boost > 0 ? 7 : 0) - fov) * Math.min(1, dt * 4);
      eye.aspect = innerWidth / innerHeight;
      eye.fov = fov;
      eye.near = 0.15 * pl.frame.s;
      eye.far = LOOKS[looks][3] + 60;
      const sx = Math.sin(camYaw),
        cz = -Math.cos(camYaw),
        hill = c.sl * (sx * c.tx + cz * c.tz),
        y = cy + 2.15 + Math.max(0, -hill * d) * 0.85;
      camY = camY === null ? y : camY + (y - camY) * (1 - Math.exp(-dt * 11));
      A.set(c.x - sx * d, camY, c.z - cz * d);
      if (!c.air) {
        const w = c.on || R,
          l = w.find(A.x, c.y, A.z, c.i, 14, O).lat,
          m = Math.max(0.5, O.hw - 0.9);
        if (Math.abs(l) > m) {
          const s = O.s;
          w.at(s, l, O);
          const x = O.x,
            z = O.z;
          w.at(s, Math.sign(l) * m, O);
          A.x += O.x - x;
          A.z += O.z - z;
        }
      }
      /* the eye stays over the road: behind the walls stand the arrows */ B.set(
        c.x + sx * 6,
        cy + 1.05 + hill * 4,
        c.z + cz * 6,
      );
      if (st === 'end' || st === 'wait') {
        const a = camYaw + Math.PI + ((now - finAt) / 1000) * 0.22,
          k = ease(clamp((now - finAt) / 1600, 0, 1));
        A.lerp(V.set(c.x + Math.sin(a) * 6.4, cy + 2.6, c.z - Math.cos(a) * 6.4), k);
        B.lerp(V.set(c.x, cy - (tall ? 2.2 : 1.7), c.z), k);
      }
      const k = clamp((now - swoop) / 2300, 0, 1);
      if (k < 1) {
        const e = ease(k);
        A.lerp(V.set(...pl.eye), 1 - e);
        B.lerp(V.set(...pl.look), 1 - e);
      }
      if (shake > 0.01) {
        A.y += (Math.random() - 0.5) * shake * 0.22;
        A.x += (Math.random() - 0.5) * shake * 0.16;
        shake *= Math.exp(-dt * 9);
      }
      eye.position.set(...world([A.x, A.y, A.z]));
      eye.lookAt(...world([B.x, B.y, B.z]));
      eye.updateProjectionMatrix();
      eye.updateMatrixWorld();
    }
    // the own car, and the best lap as a car one can see through
    let mine = null,
      paint = '';
    let ghost = null;
    const shade1 = el('div', 'fl-tag');
    shade1.append(el('b', '', S.raGhost));
    names.append(shade1);
    shade1.hidden = true;
    function own(b) {
      const col = me && me.color ? me.color : '#ffd23f';
      if (b && (!mine || paint !== col)) {
        if (mine) mine.parent.remove(mine);
        mine = craft(pl, col);
        paint = col;
        pl.root.add(mine);
      }
      if (mine) mine.visible = b;
      if (b && !ghost) {
        ghost = pl === crater ? arena.shadow() : stage.shadow(pl.d);
        pl.root.add(ghost);
      }
    }
    function spirit(now, dt) {
      const p = best.p,
        t = now - lapAt;
      ghost.visible = false;
      shade1.hidden = true;
      if (st !== 'race' || !lapAt || p.length < 20 || lapNo >= laps) return;
      let i = Math.min(p.length - 2, Math.max(0, Math.floor(t / 100)));
      while (i > 0 && p[i][0] > t) i--;
      while (i < p.length - 2 && p[i + 1][0] <= t) i++;
      if (t > p[p.length - 1][0]) return;
      const a = p[i],
        b = p[i + 1],
        k = clamp((t - a[0]) / Math.max(1, b[0] - a[0]), 0, 1),
        x = mix(a[1], b[1], k) / 20,
        y = mix(a[2], b[2], k) / 20,
        z = mix(a[3], b[3], k) / 20;
      if (Math.hypot(x - c.x, y - c.y - c.up, z - c.z) < 2.2 || Math.hypot(x - A.x, z - A.z) < 4) return;
      ghost.visible = true;
      mark(shade1, ...world([x, y + 1.9, z]), Math.hypot(x - c.x, z - c.z) < 45 && Math.abs(y - c.y) < 5);
      pose(pl, ghost, x, y, z, a[4] / 100 + turnOf(b[4] / 100, a[4] / 100) * k, 0, 20, 0, 0, dt);
    }

    // called by the page for every picture, before it is drawn. seen: the ground is in sight
    function frame(now, dt, seen) {
      if (on) {
        wish(now, dt);
        if (!paused && c) {
          drive(now, dt);
          const w = world([c.x, 0, c.z]);
          target.set(clamp(w[0], 4, app.EDGE - 4), 0, clamp(w[2], 4, app.EDGE - 4));
          pose(
            pl,
            mine,
            c.x,
            c.y + c.up,
            c.z,
            c.yaw,
            c.air
              ? clamp(c.vy * 0.03, -0.3, 0.3)
              : c.sl * Math.sign(Math.sin(c.yaw) * c.tx - Math.cos(c.yaw) * c.tz || 1) + c.vu / Math.max(8, W.speed(c)),
            c.vx * Math.sin(c.yaw) - c.vz * Math.cos(c.yaw),
            u.steer,
            c.slide,
            dt,
          );
          if (mine.userData.sh) mine.userData.sh.visible = !c.air;
        }
        camera(now, dt);
        pace(now);
        const f = LOOKS[looks][3];
        scene.fog.near = f * 0.35;
        scene.fog.far = f;
        if (!sending && !away && now - sentAt >= (paused ? 1000 : 100)) send(now);
        hum(paused || st === 'wait' ? 0 : 1);
      }
      const e = on ? eye.position : app.fly.on ? app.fly.eye.position : app.cam.position,
        own1 = on && pl !== crater ? pl : null;
      crater.near = arena.frame(now, on || seen, e, app.fly.on, app.fly.goal);
      stage.frame(now, (lv) => (on || app.fly.on ? lv >= 0 : app.vis(lv)), e, app.fly.on, app.fly.goal, own1);
      others(now, dt);
      if (on) {
        spirit(now, dt);
        hud(now);
      } else sit(now);
    }

    // ---------- the instruments ----------
    ui.insertAdjacentHTML(
      'afterbegin',
      '<div id="rc-coins"><b class="k1">0</b><b class="k0">0</b></div><div id="rc-lap"><b></b><span></span></div><div id="rc-place"><b></b><span></span></div><div id="rc-big" role="status"></div><p id="rc-tip" role="status"></p><div id="rc-speed"><b></b><span></span></div><canvas id="rc-map" width="264" height="264" aria-hidden="true"></canvas><section id="rc-panel" hidden></section>',
    );
    ui.append(wheel.b, pedal('rc-brake', 'brake', S.raBrake), pedal('rc-slide', 'slide', S.raDrift));
    const tools = el('div');
    tools.id = 'rc-tools';
    const tool = (t, title, f) => {
      const b = btn(t, f);
      b.title = title;
      b.setAttribute('aria-label', title);
      tools.append(b);
      return b;
    };
    tool('II', S.raMenu, () => (st === 'end' ? land() : pause()));
    tool('↺', S.raReset, () => reset());
    tool('✈', S.raToDrone, () => toDrone());
    const lamp = btn('', () => {
      if (news) see();
    });
    lamp.id = 'rc-ai';
    lamp.hidden = true;
    ui.append(tools, lamp);
    let bigT = 0,
      tipT = 0;
    function big(t, ms) {
      txt($('rc-big'), t || '');
      clearTimeout(bigT);
      if (t && ms) bigT = setTimeout(() => txt($('rc-big'), ''), ms);
    }
    function tip(t, ms) {
      txt($('rc-tip'), t || '');
      clearTimeout(tipT);
      if (t && ms) tipT = setTimeout(() => txt($('rc-tip'), ''), ms);
    }
    const worth = () => sum[0] + sum[1] * 3; // a bronze coin is one point, a silver one three
    function counts() {
      txt(ui.querySelector('#rc-coins .k0'), String(sum[0]));
      txt(ui.querySelector('#rc-coins .k1'), String(sum[1]));
    }
    let hudAt = 0,
      count3 = 9;
    const placeNow = () => {
      let n = 1,
        all = 1;
      for (const e of cars.values())
        if (e.mate) {
          all++;
          if (e.far > g.far) n++;
        }
      return [n, all];
    };
    function hud(now) {
      if (st === 'grid') {
        const left = Math.ceil((heat.start - clock()) / 1000),
          n = Math.max(0, left);
        if (n !== count3) {
          count3 = n;
          if (n > 0 && n <= 3) {
            big(String(n), 950);
            app.tune('c5:2', 300, 'square', 0.06);
          } else if (n > 10)
            big(
              S.say('raIn', { time: Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0') }).replace(/^./, (a) =>
                a.toUpperCase(),
              ),
            );
          else if (n > 3) big(S.raReady);
        }
        if (tips < 1) {
          tips = 1;
          tip(how(), 9000);
        }
      } else count3 = 9;
      if (now - hudAt < 60) return;
      hudAt = now;
      const b = $('rc-lap');
      if (pl.limit) {
        txt(b.firstChild, time(clamp(heat.start + pl.limit - clock(), 0, pl.limit)));
        txt(
          b.lastChild,
          pl.win === 'coins' ? S.say('raGrab', { n: grabbed }) : S.say('flM', { n: Math.max(0, Math.round(g.top)) }),
        );
      } else {
        txt(
          b.firstChild,
          st === 'race' && lapAt
            ? time(now - lapAt)
            : st === 'end' && times.length
              ? time(times[times.length - 1])
              : '0:00.00',
        );
        txt(
          b.lastChild,
          (K.line
            ? S.say('raToGo', { n: Math.max(0, Math.round(L - g.top)) })
            : S.say('raLap', { n: Math.min(laps, lapNo + 1), of: laps })) +
            (best.ms ? ' · ' + S.say('raBestIs', { time: time(best.ms) }) : ''),
        );
      }
      if (st === 'race' || st === 'grid') {
        const [n, all] = placeNow();
        txt($('rc-place').firstChild, String(n));
        txt($('rc-place').lastChild, '/' + all);
      }
      txt($('rc-speed').firstChild, String(Math.round(W.speed(c) * 5)));
      txt($('rc-speed').lastChild, S.raKmh);
      ui.classList.toggle('boost', c.boost > 0);
      ui.classList.toggle('dark', !!(c.fl & W.TUNNEL));
      map();
      ai(now);
    }
    const hows = () =>
        pl.V.rise
          ? { touch: S.raUpT, pad: S.raUpP, radio: S.raUpR, keys: S.raUp }
          : { touch: S.raHowT, pad: S.raHowP, radio: S.raHowR, keys: S.raHow },
      how = () => hows()[by] + (pl.win === 'coins' ? ' ' + S.raWinC : '');
    // the track from above: the deeper, the darker; the higher, the lighter
    let plan = null;
    function map() {
      const cv = $('rc-map'),
        x = cv.getContext('2d'),
        N = 264,
        [bx, bz, bs] = pl.box,
        sc = (N - 40) / bs,
        X = (v) => (v - bx) * sc + 20,
        Z = (v) => (v - bz) * sc + 20;
      if (!plan) {
        plan = document.createElement('canvas');
        plan.width = plan.height = N;
        const p = plan.getContext('2d');
        p.lineCap = 'round';
        const low = pl === crater ? 0 : (pl.level * 12) / pl.frame.s,
          step = clamp(Math.round(R.n / 260), 1, 6),
          l = [...Array(Math.floor(R.n / step)).keys()].map((i) => i * step).sort((a, b) => R.y[a] - R.y[b]);
        for (const w of [9, 5])
          for (const i of l) {
            if (K.line && i + step >= R.n) continue;
            const j = (i + step) % R.n,
              y = R.y[i] - low;
            p.lineWidth = w;
            p.strokeStyle =
              w === 9
                ? '#14171dcc'
                : y < -14
                  ? '#7a5cc9'
                  : y < -0.5
                    ? '#c07be0'
                    : y < 1
                      ? '#ffffff'
                      : y < 13
                        ? '#8fd0ff'
                        : '#ffe14d';
            p.beginPath();
            p.moveTo(X(R.x[i]), Z(R.z[i]));
            p.lineTo(X(R.x[j]), Z(R.z[j]));
            p.stroke();
          }
      }
      x.clearRect(0, 0, N, N);
      x.drawImage(plan, 0, 0);
      const dot = (a, b, r, f) => {
        x.beginPath();
        x.arc(X(a), Z(b), r, 0, TAU);
        x.fillStyle = f;
        x.fill();
        x.lineWidth = 2;
        x.strokeStyle = '#14171d';
        x.stroke();
      };
      for (const e of cars.values()) if (e.at) dot(e.at[0], e.at[2], 6, e.id[0] === 'r' ? '#b8c2cf' : '#ffd23f');
      x.save();
      x.translate(X(c.x), Z(c.z));
      x.rotate(c.yaw);
      x.beginPath();
      x.moveTo(0, -15);
      x.lineTo(11, 12);
      x.lineTo(0, 6);
      x.lineTo(-11, 12);
      x.closePath();
      x.fillStyle = '#e4572e';
      x.fill();
      x.lineWidth = 3;
      x.strokeStyle = '#fffdf7';
      x.stroke();
      x.restore();
    }

    // ---------- the AI of the player works meanwhile: a small lamp, and one line when it is ready ----------
    let news = null,
      wasBusy = false;
    const busy = () => {
      const m = app.me;
      if (!m || m.guest || !m.busy) return false;
      if (!m.busyTill) m.busyTill = performance.now() + m.busy;
      return m.busyTill > performance.now();
    };
    function ai() {
      const b = busy();
      if (b) wasBusy = true;
      else if (wasBusy && !news) {
        wasBusy = false;
      }
      lamp.hidden = !b && !news;
      lamp.classList.toggle('done', !!news);
      if (!lamp.hidden) txt(lamp, news ? (news.what ? S.say('raAiWhat', { what: news.what }) : S.raAiDone) : S.raAiOn);
    }
    // something the AI has built stands in the world. While somebody drives it waits here; true: it was kept
    function ready(e) {
      if (!on) return false;
      news = e;
      wasBusy = false;
      app.tune('e5 g5 b5', 500, 'triangle', 0.06);
      return true;
    }
    function see() {
      const e = news;
      news = null;
      land();
      app.show(e);
    }
    let rideN = 0,
      rideAt = 0;
    const ride = $('ride');
    ride.textContent = S.raRide;
    ride.onclick = () => take();
    setInterval(() => {
      const b = !on && !app.fly.on && busy();
      if (!b) {
        rideAt = 0;
        ride.hidden = true;
        return;
      }
      if (!rideAt) {
        rideAt = performance.now();
        const day = new Date().toDateString(),
          o = (kept('mmRide') || '').split('|');
        rideN = o[0] === day ? Number(o[1]) || 0 : 0;
        if (rideN < 4) kept('mmRide', day + '|' + (rideN + 1));
      }
      ride.hidden = rideN >= 4 || performance.now() - rideAt < 5000;
    }, 1000);

    // ---------- the window after a race and in a pause ----------
    let book = null,
      bookAt = -1e9;
    const known = async () => {
      if (performance.now() - bookAt < 6e5) return;
      bookAt = performance.now();
      try {
        book = await app.get('problem?lang=' + encodeURIComponent(S.tongue || 'en'));
      } catch (e) {
        bookAt = -1e9;
      }
    };
    // the cup carries the name of a problem of people that was really solved here, and of those who solved it
    const cup = () => {
      const l = (book && book.solved) || [];
      if (!l.length) return S.raCupNone;
      const P1 = window.PROBLEMS.cards(S),
        o = P1.local(l[Math.floor(Date.now() / 864e5) % l.length]),
        who = [...new Set([...(o.finder ? [o.finder.name] : []), ...(o.helpers || []).map((e) => e.name)])]
          .slice(0, 4)
          .join(', ');
      return who ? S.say('raCup', { what: o.title, who }) : S.say('raCupOf', { what: o.title });
    };
    // once a day, never while somebody drives: one problem that waits for help
    function wait1() {
      const day = new Date().toDateString();
      if (kept('mmRaceDay') === day && !wait1.id) return null;
      const l = ((book && book.list) || []).filter((e) => !e.mine && ['new', 'open', 'sleeping'].includes(e.state)),
        o = l[0];
      if (!o) return null;
      if (wait1.id && wait1.id !== o.id) return null;
      kept('mmRaceDay', day);
      wait1.id = o.id;
      return window.PROBLEMS.cards(S).local(o);
    }
    function panel(f) {
      const p = $('rc-panel');
      p.textContent = '';
      p.hidden = !f;
      ui.classList.toggle('talk', !!f);
      if (f) f(p);
    }
    function rows(box) {
      box.textContent = '';
      if (!res) return;
      const t = clock() - heat.start;
      res.slice(0, 8).forEach((r, i) => {
        const mineR = me && r[1] === me.id,
          bot = r[1] < 0,
          li = el('li', mineR ? 'me' : bot ? 'bot' : '');
        li.append(
          el('b', '', String(i + 1)),
          el('span', '', bot ? S.say('raBot', { n: -r[1] }) : mineR ? S.raYou : nameOf(r[2], r[3])),
          el(
            'i',
            '',
            r[0] > t
              ? S.raOnWay
              : pl.win === 'coins'
                ? S.say('raGrab', { n: r[5] || 0 })
                : pl.limit
                  ? S.say('flM', { n: Math.round(r[6] || 0) })
                  : time(r[0]),
          ),
        );
        box.append(li);
      });
    }
    function table() {
      const o = $('rc-rows');
      if (o) {
        rows(o);
        const h = $('rc-rank'),
          n = res && me ? res.findIndex((r) => r[1] === me.id) + 1 : 0;
        if (h && n) txt(h, n === 1 ? S.raWon : S.say('raCame', { n }));
      }
    }
    function end() {
      panel((p) => {
        const h = el('h2', '', S.raFin),
          o = el('ol');
        h.id = 'rc-rank';
        o.id = 'rc-rows';
        const row = el('div', 'row');
        row.append(
          btn(S.raAgain, () => again(), 'big hot'),
          btn(S.raToDrone, () => toDrone(), 'big'),
          btn(
            S.raOther,
            () => {
              land();
              app.worlds(S.raBtn);
            },
            'big',
          ),
          btn(S.raLeave, () => land(), 'big'),
        );
        p.append(h);
        if (pl !== crater) p.append(el('p', 'fact', pl.name));
        if (times.some(Boolean) && !pl.limit)
          p.append(
            el(
              'p',
              'fact',
              times
                .map((t, i) => S.say(times.length > 1 ? 'raLapIs' : 'raTimeIs', { n: i + 1, time: t ? time(t) : '—' }))
                .join(' · '),
            ),
          );
        if (ranked) p.append(el('p', 'fact', S.say('raRank', { n: ranked })));
        if (worth() > had) p.append(el('p', 'fact', S.say('raPoints', { n: worth() - had })));
        p.append(o, row, el('p', 'cup', cup()));
        if (full) p.append(el('p', 'dim', S.raDay));
        const w = wait1();
        if (w) {
          const d = el('div', 'rc-help'),
            t = el('div');
          t.append(el('b', '', S.raHelp), el('span', '', w.title));
          d.append(
            t,
            btn(S.pOpen, () => {
              land();
              app.problem(w.id);
            }),
          );
          p.append(d);
        }
        p.append(el('p', 'dim', S.raOwn));
      });
      table();
    }
    function menu() {
      panel((p) => {
        const row = el('div', 'row'),
          r2 = el('div', 'row');
        row.append(
          btn(S.raOn, () => resume(), 'big hot'),
          btn(S.raToDrone, () => toDrone(), 'big'),
          btn(S.raLeave, () => land(), 'big'),
        );
        p.append(
          el('h2', '', S.flPaused),
          ...(by === 'touch'
            ? [hows().touch]
            : by === 'radio'
              ? [hows().radio, S.ggWalk]
              : [hows().keys, hows().pad, hows().radio]
          ).map((t) => el('p', '', t)),
          row,
        );
        r2.append(
          btn(S.raOther, () => {
            land();
            app.worlds(S.raBtn);
          }),
          btn(S.raSetup, () => {
            land();
            app.fly.state.set.by = 'radio';
            app.fly.open();
          }),
        );
        p.append(r2, el('p', 'dim', S.raOwn));
      });
    }

    // ---------- the start as others see it: a button over the cars that wait there ----------
    const sitB = $('rc-sit');
    let door = null;
    sitB.textContent = S.raSit;
    sitB.onclick = () => {
      if (door) take(door.id);
    };
    // the next start for everybody together, when the maker has set one: in how many ms
    const soon = (z, t) => {
      const n = STARTS.next(z.d, t);
      return n > t ? n - t : 0;
    };
    // the words and buttons at the foot of the page stay free: the button over a start never comes lower than they are
    let foot = 1e9,
      footAt = 0;
    function sit(now) {
      door = null;
      if (!app.fly.on && !going && !app.covered()) {
        let bd = 1e9;
        const cm = app.cam;
        for (const z of places()) {
          if (!z.near || !(z === crater ? app.level() === 0 : app.vis(z.level))) continue;
          const d = hyp(z.mid[0] - target.x, z.mid[2] - target.z);
          if (d >= bd) continue;
          V.set(...z.door).applyMatrix4(cm.matrixWorldInverse);
          const far = -V.z;
          V.applyMatrix4(cm.projectionMatrix);
          if (far < 1 || far > (z === crater ? 190 : 110) || Math.abs(V.x) > 0.8 || V.y > 0.72 || V.y < -0.62) continue;
          bd = d;
          door = z;
          door.sx = ((V.x + 1) / 2) * innerWidth;
          door.sy = ((1 - V.y) / 2) * innerHeight;
        }
      }
      sitB.hidden = !door;
      if (!door) return;
      if (now - footAt > 300) {
        footAt = now;
        const r = $('bar').getBoundingClientRect();
        foot = r.height ? r.top - 8 : 1e9;
      }
      door.sy = Math.min(door.sy, foot);
      const n = door === crater ? 0 : soon(door, off === null ? Date.now() : clock()),
        k = Math.ceil(n / 1000);
      txt(
        sitB,
        door === crater
          ? S.raSit
          : door.name +
              ': ' +
              S['raSit_' + door.d.ride] +
              (n && n < 36e5
                ? ' · ' + S.say('raIn', { time: Math.floor(k / 60) + ':' + String(k % 60).padStart(2, '0') })
                : ''),
      );
      sitB.style.transform = `translate(-50%,-100%) translate(${door.sx.toFixed(1)}px,${door.sy.toFixed(1)}px)`;
    }
    // a tap on one of the waiting cars: true, somebody sits down
    function tap(x, y) {
      if (on) return false;
      for (const z of places()) {
        if (!z.near || !(z === crater ? app.level() === 0 : app.vis(z.level))) continue;
        for (const k of z.yard) {
          if (!k.visible) continue;
          k.getWorldPosition(V);
          V.y += 0.6 * z.frame.s;
          V.project(app.cam);
          if (V.z < 1 && hyp(((V.x + 1) / 2) * innerWidth - x, ((1 - V.y) / 2) * innerHeight - y) < 34) {
            take(z.id);
            return true;
          }
        }
      }
      return false;
    }

    // ---------- the sound of the engine ----------
    let snd = null;
    function hum(k) {
      const AC = k ? app.AC : null;
      if (!AC) {
        if (snd) {
          snd.g.gain.setTargetAtTime(0, snd.ac.currentTime, 0.06);
          snd.n.gain.setTargetAtTime(0, snd.ac.currentTime, 0.06);
        }
        return;
      }
      if (!snd || snd.ac !== AC) {
        const a = AC.createOscillator(),
          b = AC.createOscillator(),
          f = AC.createBiquadFilter(),
          g1 = AC.createGain(),
          n = AC.createGain(),
          buf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate),
          s = AC.createBufferSource(),
          q = AC.createBiquadFilter(),
          d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        a.type = 'sawtooth';
        b.type = 'square';
        f.type = 'lowpass';
        f.frequency.value = 500;
        g1.gain.value = n.gain.value = 0;
        s.buffer = buf;
        s.loop = true;
        q.type = 'bandpass';
        q.frequency.value = 1500;
        q.Q.value = 1.4;
        a.connect(f);
        b.connect(f);
        f.connect(g1);
        g1.connect(AC.destination);
        s.connect(q);
        q.connect(n);
        n.connect(AC.destination);
        a.start();
        b.start();
        s.start();
        snd = { ac: AC, a, b, f, g: g1, n };
      }
      const v = c ? W.speed(c) : 0,
        gear = (v % 8.5) / 8.5,
        hz =
          (52 + v * 3.1 + gear * 34 + (c.boost > 0 ? 30 : 0)) *
          ({ boat: 0.7, ship: 1.5, submarine: 0.45, offroad: 0.85 }[pl.d.ride] || 1),
        t = AC.currentTime;
      snd.a.frequency.setTargetAtTime(hz, t, 0.05);
      snd.b.frequency.setTargetAtTime(hz * 0.5, t, 0.05);
      snd.f.frequency.setTargetAtTime(380 + v * 38 + u.gas * 260, t, 0.06);
      snd.g.gain.setTargetAtTime(0.022 + u.gas * 0.018, t, 0.08);
      snd.n.gain.setTargetAtTime(c.slide && !c.air ? 0.03 : 0, t, 0.05);
    }

    const B1 = $('race');
    B1.textContent = S.raBtn;
    B1.title = S.raBtnP;
    B1.onclick = async () => {
      let l = [];
      try {
        l = (await app.get('race?l=1')).list;
      } catch (e) {
        /* the Crater is always there */
      }
      if (l.length) app.worlds(S.raBtn);
      else take();
    }; // one tap as long as there is one track, a list as soon as players have races of their own
    // the course over which somebody is, or the nearest one beside it: its number, '' when there is none
    function near(x, z) {
      let id = Math.abs(x - KART.CX) < 90 && Math.abs(z - KART.CZ) < 90 ? 'karting' : '',
        bd = 1e9;
      for (const p of stage.list.values()) {
        const d = hyp(p.mid[0] - x, p.mid[2] - z);
        if (d < p.r + 10 && d < bd) {
          bd = d;
          id = p.id;
        }
      }
      return id;
    }
    // a link that leads straight to the start: /world/?race, or /world/?race=<move> for the race of a player
    const link = new URLSearchParams(location.search).get('race'),
      led =
        link && link !== 'karting'
          ? app.get('race?c=' + encodeURIComponent(link)).then(
              (r) => r,
              () => null,
            )
          : Promise.resolve(null);
    function invited() {
      if (link === null) return false;
      if (!link || link === 'karting') take();
      else go1(link);
      return true;
    }
    async function go1(id) {
      const r = await led;
      if (r && r.at) go({ id, at: r.at });
      else toast(r && r.closed ? S.raClosed : S.raGone, 7000);
    }
    // to the race of a player: its land has to come first, then one sits down there. at: its start, [x, z] or [x, height, z]
    function go({ id, at }) {
      const r = { at: at.length === 2 ? [at[0], 0, at[1]] : at };
      app.look(r.at[0], r.at[2], 34, Math.min(0, Math.floor((r.at[1] + 0.02) / 12)));
      const t0 = performance.now(),
        wait = () => {
          if (on) return;
          if (stage.list.has(id)) take(id);
          else if (performance.now() - t0 < 20000) setTimeout(wait, 200);
        };
      wait();
    }
    return {
      get on() {
        return on;
      },
      go,
      led,
      eye,
      frame,
      live,
      take,
      land,
      tap,
      ready,
      invited,
      near,
      get state() {
        return {
          st,
          c,
          g,
          heat,
          slot,
          cars,
          arena,
          stage,
          pl,
          best,
          times,
          res,
          looks,
          sum,
          by,
          u,
          me,
          paused,
          shown,
          clock,
          full,
          mends,
          grabbed,
          unsaid: log.length,
        };
      },
      reset,
      again,
      pause,
      resume,
    };
  };
})();

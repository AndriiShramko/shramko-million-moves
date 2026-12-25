// People fly drones over the whole world: the button Fly, the window before the flight, the flight itself, coins, laps and the others in the air.
// How a drone flies comes from the simulator ShramkoGSFPV (gsfpv.js, loaded only when somebody flies), what it can hit from solid.js, radios from
// radio.js, what a pilot sets for himself from pilot.js and settings.js. The server judges coins and laps (server/fly.js); this page shows them at once and corrects itself when the server says otherwise.
(function () {
  'use strict';
  window.MMFly = function (app) {
    const { S, T, $, esc, scene, gl, CH, EDGE, body, burst, get, post, target, toast } = app,
      M = window.MMSolid,
      KART = window.MMKarting,
      RAD = Math.PI / 180,
      clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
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
      };
    const DRONES = ['whoop', 'cine', 'five', 'race'],
      VALUE = [1, 3, 10],
      touchy = window.matchMedia && matchMedia('(pointer: coarse)').matches,
      set = {
        drone: 'five',
        by: touchy ? 'touch' : 'keys',
        speed: 'normal',
        mode: 'angle',
        sticks: 2,
        profiles: {},
        last: '',
      };
    const kept = window.MMKept({
        set,
        me: () => app.me,
        get,
        post,
        other: () => {
          if (P) P.whole();
          if (on) return;
          dress();
          if (!$('hangar').hidden && !$('fl-set') && !(R && R.busy)) draw();
        },
      }),
      keep = kept.keep;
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
      nameOf = (name, no) => name || S.say('flGuest', { n: no }),
      points = (s) => s[0] * VALUE[0] + s[1] * VALUE[1] + s[2] * VALUE[2];
    let G = null,
      loading = null,
      R = null,
      P = null,
      X = null;
    const load = () =>
      loading ||
      (loading = Promise.race([kept.join(), new Promise((go) => setTimeout(go, 1500))]).then(
        () =>
          new Promise((ok, no) => {
            const s = document.createElement('script');
            s.src = 'gsfpv.js';
            s.onload = () => {
              G = window.GSFPV;
              P = window.MMPilot({ G, S, set, keep });
              R = window.MMRadio({
                S,
                G,
                P,
                el,
                set,
                keep,
                env: {
                  sim: () => (st === 'fly' ? sim : null),
                  paused: () => paused,
                  ground: () => low(),
                  lag: () => cfg.lag.control,
                  send: (c) => sim.setChannels(c),
                  lost: (back) => {
                    if (on && set.by === 'radio') big(back ? S.rcBackOn : S.rcLost, 5000);
                  },
                  changed: () => {
                    if (!$('hangar').hidden) {
                      how();
                      if (X && $('fl-set')) X.refresh();
                    }
                  },
                },
              });
              wire();
              dress();
              ok();
            };
            s.onerror = () => {
              loading = null;
              no(new Error('gsfpv.js'));
            };
            document.head.append(s);
          }),
      ));

    // ---------- the state of a flight ----------
    let on = false,
      st = '',
      paused = false,
      sim = null,
      par = null,
      easy = null,
      arm = null,
      gc = null,
      was = false,
      acc = 0,
      me = null,
      group = '',
      undo = null,
      from = null,
      waitTill = 0,
      crashAt = 0,
      jump = true,
      behind = false,
      startAt = 0,
      stuckAt = 0,
      wedgeAt = 0,
      home = null,
      bare = false,
      stamp = '',
      view1 = null,
      risen = 0,
      wallAt = 0,
      roofAt = 0,
      said = '',
      saidAt = -1e9,
      hitAt = -1e9,
      top = 8;
    // what the settings of the pilot say, made ready for every picture; dress() reads them anew after a change
    let cfg = {
      brake: true,
      lag: { video: 0, control: 0 },
      fov: 0,
      tilt: null,
      noise: 0,
      drain: false,
      own: false,
      feet: false,
      tips: true,
      mouse: 1,
      flip: false,
      auto: true,
      wait: 1500,
      back: 2,
      start: false,
      unstuck: true,
      hum: 1,
    };
    const horizon = window.MMHorizon(T, scene, app.EDGE); // the line between the ground and the sky (horizon.js)
    const eye = new T.PerspectiveCamera(75, 1, 0.05, 520),
      pos = [0, 0, 0],
      prev = [0, 0, 0],
      trail = [],
      ch8 = new Float32Array(8);
    let trailAt = 0,
      sum = [0, 0, 0];
    const low = () => (sim && gc ? gc.ask(performance.now(), () => G.groundClearance(space, sim.s, par)) : null);

    // ---------- walls: the boxes of the plots around, the nearest first and a few at a time ----------
    const space = new M.Space(),
      had = new Map(),
      sign = (c) => (KART.kept(c.i, c.j) ? 'race' : (c.d ? 'd' + c.d.cv : '') + (c.trees ? 't' : '')),
      known = (c) => c.wild || KART.kept(c.i, c.j) || c.trees || (c.d && (c.want === -1 || c.want === c.mv));
    let solidAt = 0;
    function solid(now, ms) {
      if (now < solidAt) return;
      const t0 = performance.now(),
        x = target.x,
        z = target.z;
      for (const k of [...had.keys()])
        if (!CH.has(k)) {
          space.drop(k);
          had.delete(k);
        }
      const l = [...CH.values()]
        .filter((c) => had.get(c.k) !== sign(c) && Math.abs(c.x - x) < 128 && Math.abs(c.z - z) < 128)
        .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
      for (const c of l) {
        space.put(
          c.k,
          KART.kept(c.i, c.j)
            ? KART.boxes(c.k, 1024)
            : M.plot(c.ox, c.oz, c.d, app.def, c.trees ? M.woods(c.i, c.j, c.wild) : []),
        );
        had.set(c.k, sign(c));
        if (performance.now() - t0 > ms) return;
      }
      solidAt = now + 120;
    }
    const ready = (x, z) => {
      const l = [...CH.values()].filter((c) => Math.abs(c.x - x) < 50 && Math.abs(c.z - z) < 50);
      return l.length > 3 && l.every((c) => known(c) && had.get(c.k) === sign(c));
    };

    // ---------- where to begin ----------
    // the way with the longest view, a little sooner the way one came from
    function view(x, y, z, like) {
      let best = 0,
        far = -1;
      for (let a = 0; a < 360; a += 30) {
        const t = a * RAD,
          d =
            space.ray(x, y, z, Math.sin(t), 0, -Math.cos(t), 0.5, 40) +
            (like === undefined ? 0 : Math.cos((a - like) * RAD) * 12);
        if (d > far) {
          far = d;
          best = a;
        }
      }
      return best;
    }
    function free(x, z, like) {
      for (let r = 0; r < 19; r += 1.5)
        for (let a = 0; a < (r ? 10 : 1); a++) {
          const X = x + Math.cos(a * 0.628) * r,
            Z = z + Math.sin(a * 0.628) * r;
          if (space.clear(X, 1.3, Z, 1.1) && space.open(X, 1.3, Z))
            return { x: X, y: 1.3, z: Z, turn: view(X, 1.3, Z, like) };
        }
      for (let y = 4; y < 150; y += 3)
        if (space.clear(x, y, z, 1.8) && space.open(x, y, z)) return { x, y, z, turn: view(x, y, z, like) };
      return { x, y: 150, z, turn: 0 };
    }
    function gateFront(g) {
      const t = g.turn * RAD,
        nx = Math.sin(t),
        nz = -Math.cos(t);
      for (const d of [8, 6.5, 5, 3.5, 2.5, 1.5]) {
        const x = g.x - nx * d,
          z = g.z - nz * d;
        if (space.clear(x, g.y, z, 0.6) && space.ray(x, g.y, z, nx, 0, nz, 0.3, d) >= d - 0.1)
          return { x, y: g.y, z, turn: g.turn };
      }
      return { x: g.x, y: g.y, z: g.z, turn: g.turn };
    }
    function place(p) {
      sim.respawn(p.x, p.y, p.z, p.turn, { soc: 1, platform: true, platformR: 0.8, keepArmed: true });
      sim.events.length = 0;
      easy.reset();
      arm.reset();
      gc.reset();
      was = false;
      wallAt = roofAt = 0;
      saidAt = -1e9;
      if (set.by === 'radio') R.flight();
      else arm.request();
      crashAt = 0;
      jump = true;
      acc = 0;
      stuckAt = wedgeAt = 0;
      if (view1) view1.reset();
      pos[0] = prev[0] = p.x;
      pos[1] = prev[1] = p.y;
      pos[2] = prev[2] = p.z;
      trail.length = 0;
      trail.push(p);
      smooth = null;
    }
    // back after a crash: to the last gate of the lap, or some seconds back to a place with room around, or to the start when the pilot wants that
    function restart() {
      if (st !== 'fly' || !home) return;
      if (lap) {
        lap = null;
        lead();
      }
      place(home);
    }
    function back() {
      if (cfg.start) return restart();
      const g = lap && lap.t.gates[(lap.i || lap.t.gates.length) - 1];
      if (g && space.clear(g.x, g.y, g.z, 0.5)) return place({ x: g.x, y: g.y, z: g.z, turn: g.turn });
      const old = trail[Math.max(0, trail.length - Math.round(cfg.back * 2))];
      if (old && space.clear(old.x, old.y, old.z, 0.8)) return place(old);
      place(free(pos[0], pos[2]));
    }

    // ---------- taking off, moving to another place, landing ----------
    // where the pilot came from: one word of a list that the server knows, only counted
    const cameFrom = new URLSearchParams(location.search).get('from') || undefined;
    const physics = () => {
      const o = P.overrides();
      delete o.fovDeg;
      delete o.uptiltDeg;
      return set.drone + JSON.stringify(o);
    };
    const compile = () => {
      par = G.compileParams(G.drones[set.drone] || G.drones.five, P.overrides());
      stamp = physics();
      cfg.own = P.own();
      view1 = new G.PoseDelay();
      sim = new G.Sim(par, space);
      easy = new G.GameAssist();
      arm = new G.AutoArm();
      gc = new G.GroundCache();
    };
    async function take(p) {
      if (loading === null || !G) {
        status(S.flWait);
      }
      try {
        await load();
      } catch (e) {
        status(S.lost);
        return;
      }
      if (set.by === 'radio' && !(R.dev && R.dev.prof) && !(await R.again())) {
        how();
        status(S.flNone);
        const h = $('fl-how');
        if (h) h.scrollIntoView({ block: 'center' });
        return;
      }
      if (on) {
        goTo(p);
        resume();
        return;
      }
      let r;
      try {
        r = await post('fly', { go: 1, d: set.drone, u: P.own() ? 1 : 0, g: group || undefined, from: cameFrom });
      } catch (e) {
        status(S.lost);
        return;
      }
      if (!r.k) {
        status(S.lost);
        return;
      }
      me = r;
      group = r.g;
      sum = r.sum.slice();
      if (!p) {
        const m = r.air.find((e) => e.mate);
        p = m ? { x: m.x, z: m.z } : (mateLink && mateAt) || app.place();
      }
      status('');
      on = true;
      undo = app.hold(p.x, p.z);
      usual = gl.getPixelRatio();
      best = 0;
      quality(looks);
      document.body.classList.add('flying');
      $('fly-ui').hidden = false;
      $('hangar').hidden = true;
      mateLink = false;
      compile();
      dress();
      pts.length = 0;
      startAt = performance.now();
      behind = false;
      goTo(p);
      resume();
      counts();
      chosen = p.gate ? p.m : '';
    }
    function goTo(p) {
      from = p;
      st = 'wait';
      waitTill = performance.now() + 9000;
      target.set(clamp(p.x, 4, EDGE - 4), 0, clamp(p.z, 4, EDGE - 4));
      lap = null;
      chosen = p.gate ? p.m : '';
      big(S.flWait);
      eye.position.set(p.x, 60, p.z + 60);
      eye.lookAt(p.x, 0, p.z);
      app.near();
    }
    function begin() {
      big('');
      home = null;
      const g = from.gate;
      if (g) place(gateFront(g));
      else if (from.y > 6 && space.clear(from.x + 2, from.y, from.z, 1))
        place({ x: from.x + 2, y: from.y, z: from.z, turn: view(from.x + 2, from.y, from.z) });
      else place(free(from.x, from.z, from.turn));
      home = trail[0];
      st = 'fly';
      startAt = performance.now();
      risen = g ? startAt : 0;
    }
    function land() {
      if (!on) return;
      const k = me && me.k;
      on = false;
      st = '';
      paused = false;
      $('hangar').hidden = true;
      unlock();
      document.body.classList.remove('flying');
      $('fly-ui').hidden = true;
      if (R && !R.busy) R.reset();
      hum(false);
      dear();
      horizon.step(eye, 0);
      undo(pos[0] || from.x, pos[2] || from.z);
      for (const k2 of [...had.keys()]) {
        space.drop(k2);
        had.delete(k2);
      }
      coins.clear();
      for (const m of heap) m.count = 0;
      glowGate.visible = false;
      for (const o of others.values()) o.keep = 0;
      if (k) post('fly', { k, bye: 1 }).catch(() => {});
      me = null;
    }
    addEventListener('pagehide', () => {
      if (me)
        try {
          navigator.sendBeacon(
            app.API + 'fly',
            new Blob([JSON.stringify({ k: me.k, bye: 1 })], { type: 'application/json' }),
          );
        } catch (e) {
          /* it leaves by itself after some seconds */
        }
    });
    function pause() {
      if (!on || paused) return;
      paused = true;
      hum(false);
      unlock();
      open();
    }
    let lapOff = false; // the lap ended while the window of the pause lay over the sky: it is said afterwards
    function resume() {
      if (paused && st === 'fly' && stamp !== physics()) {
        const p = trail[trail.length - 1] || home;
        compile();
        place(p);
      }
      dress();
      paused = false;
      if (lapOff) {
        lapOff = false;
        big(S.flLapOff, 2600);
      }
      ui.classList.toggle('touch', set.by === 'touch');
      $('hangar').hidden = true;
      down.clear();
      for (const s of [stickL, stickR]) s.free();
      if (set.by === 'keys') lock();
      if (R) {
        R.show(null);
        if (R.busy) R.finish(false);
        if (set.by === 'radio') R.reset();
      }
    }

    // ---------- keys, mouse, fingers ----------
    const down = new Set(),
      has = (...l) => l.some((c) => down.has(c)),
      ax = (a, b) => (a ? 1 : 0) - (b ? 1 : 0),
      ui = $('fly-ui');
    let locked = false,
      held = null;
    const lock = () => {
        try {
          const p = ui.requestPointerLock && ui.requestPointerLock();
          if (p && p.catch) p.catch(() => {});
        } catch (e) {
          /* then the mouse looks around while a button is held */
        }
      },
      unlock = () => {
        if (document.pointerLockElement) document.exitPointerLock();
      };
    document.addEventListener('pointerlockchange', () => {
      const l = document.pointerLockElement === ui;
      if (locked && !l && on && !paused) pause();
      locked = l;
    });
    const look = (dx, dy) => {
      if (easy && !paused && st === 'fly') {
        const a = G.mouseToAim(dx, dy, cfg.mouse, cfg.flip);
        easy.look(a.yaw, a.pitch);
      }
    };
    ui.addEventListener('mousemove', (e) => {
      if (locked) look(e.movementX, e.movementY);
    });
    ui.addEventListener('contextmenu', (e) => e.preventDefault());
    ui.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      if (e.pointerType === 'touch') {
        const s = e.clientX < innerWidth / 2 ? stickL : stickR;
        if (set.by === 'touch' && s.id === null) {
          ui.setPointerCapture(e.pointerId);
          s.take(e);
        } else if (set.by !== 'touch') {
          set.by = 'touch';
          keep();
          ui.classList.add('touch');
        }
        return;
      }
      if (set.by === 'keys' && !locked) {
        lock();
        held = [e.clientX, e.clientY];
        ui.setPointerCapture(e.pointerId);
      }
    });
    ui.addEventListener('pointermove', (e) => {
      for (const s of [stickL, stickR]) if (s.id === e.pointerId) s.move(e);
      if (held && !locked) {
        look(e.clientX - held[0], e.clientY - held[1]);
        held = [e.clientX, e.clientY];
      }
    });
    for (const t of ['pointerup', 'pointercancel'])
      ui.addEventListener(t, (e) => {
        held = null;
        for (const s of [stickL, stickR]) if (s.id === e.pointerId) s.free();
      });
    // a stick for a thumb: it stands where the thumb came down
    function thumb(id) {
      const b = el('div', 'fl-stick');
      b.append(el('i'));
      b.id = id;
      ui.append(b);
      const s = {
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
          const r = 58,
            dx = (e.clientX - s.x0) / r,
            dy = (e.clientY - s.y0) / r,
            l = Math.max(1, Math.hypot(dx, dy));
          s.x = dx / l;
          s.y = dy / l;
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
    }
    const soft = (v) => {
      const a = Math.abs(v);
      return a < 0.12 ? 0 : Math.sign(v) * Math.pow((a - 0.12) / 0.88, 1.4);
    };
    const thumbs = () => (cfg.swap ? [stickR, stickL] : [stickL, stickR]); // which finger climbs and turns, which one flies
    const byThumbs = () => {
      const [a, b] = thumbs();
      return { forward: -soft(b.y), strafe: soft(b.x), turn: soft(a.x), lift: -soft(a.y) };
    };
    // how many metres a second a whole wish means: the simulator is asked, its numbers stay there
    const pace = () => {
      const g = new G.GameAssist();
      g.speed = set.speed;
      g.update({ forward: 1, strafe: 0, turn: 0, lift: 0 }, { p: par, s: sim.s, groundM: null }, 0);
      return g.goal.forward;
    };
    // who flies with keys or fingers does not run into a wall (brake.js); after a moment before it the picture says how one gets over it
    function careful(k, s, v, now) {
      const aim = easy.aimYawDeg === null ? heading() : easy.aimYawDeg,
        r = MMBrake.careful(space, pos, [s[3], s[4], s[5]], k, aim, top, par.boundRadius);
      wallAt = r.near && (k.forward || k.strafe) && v < 1.2 ? wallAt || now : 0;
      roofAt = r.roof ? roofAt || now : 0;
      return r;
    }
    const wish = () =>
      set.by === 'touch'
        ? byThumbs()
        : {
            forward: ax(has(P.key('fwd'), 'ArrowUp'), has(P.key('back'), 'ArrowDown')),
            strafe: ax(has(P.key('right')), has(P.key('left'))),
            turn: ax(has(P.key('tr'), 'ArrowRight'), has(P.key('tl'), 'ArrowLeft')),
            lift: ax(has(P.key('up')), has(P.key('down'), P.key('down') === 'ShiftLeft' ? 'ShiftRight' : '')),
          };
    // the same actions from a switch of the radio (radio.js) and from a key
    function wire() {
      const fl = (f) => () => {
        if (!on) return false;
        if (!paused) f();
      };
      R.on(
        'back',
        fl(() => {
          if (st === 'fly') back();
        }),
      );
      R.on('start', fl(restart));
      R.on(
        'hud',
        fl(() => {
          bare = !bare;
          dress();
        }),
      );
      R.on(
        'view',
        fl(() => {
          behind = !behind;
        }),
      );
      R.on(
        'sound',
        fl(() => $('snd').click()),
      );
      R.on('pause', () => {
        if (!on) return false;
        if (paused) {
          if (!R.busy) resume();
        } else pause();
      });
    }
    addEventListener(
      'keydown',
      (e) => {
        if (!on || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
        e.stopImmediatePropagation();
        if (paused) {
          if (e.code === 'Escape') {
            e.preventDefault();
            resume();
          }
          return;
        }
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const act = P.action(e.code);
        if (act || /^(Key|Arrow|Space|Shift|Escape|Tab)/.test(e.code)) e.preventDefault();
        if (e.repeat) return;
        down.add(e.code);
        if (e.code === 'Escape') pause();
        else if (act === 'home') R.act('back');
        else if (act === 'pause' || act === 'view' || act === 'sound') R.act(act);
        else if (e.code === 'KeyF') {
          if (!accept()) drive();
        } else if (e.code === 'KeyG') callNear();
        else if (!act && e.code === 'KeyC') drive();
        else if (e.code === 'Space' && set.by === 'radio') R.toggle();
      },
      true,
    );
    addEventListener(
      'keyup',
      (e) => {
        if (!on) return;
        down.delete(e.code);
        e.stopImmediatePropagation();
      },
      true,
    );
    addEventListener('blur', () => down.clear());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pause();
    });

    // ---------- the picture has to be quick: shadows are drawn anew only now and then, and a slow computer gets fewer dots ----------
    const sun = scene.children.find((o) => o.isDirectionalLight),
      small = new Map(),
      S0 = new T.Vector3();
    // dots of the screen, how often the shadows are drawn, their size, how far one sees, and how small a far thing may look before it is left out
    const LOOKS = [
      [1.5, 3, 2048, 116, 0.005],
      [1.1, 5, 1024, 116, 0.007],
      [0.85, 8, 1024, 104, 0.01],
      [0.65, 14, 1024, 84, 0.014],
    ];
    let looks = 1,
      count = 0,
      slowN = 0,
      slowAt = 0,
      slowLast = 0,
      best = 0,
      usual = 1;
    function quality(n) {
      looks = n;
      slowN = 0;
      const [r, , m] = LOOKS[n];
      gl.shadowMap.autoUpdate = false;
      gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, r));
      shade(m);
    }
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
    function quick(now) {
      if (++count % LOOKS[looks][1] === 0) gl.shadowMap.needsUpdate = true;
      if (count % 9 === 0) trim();
      const gap = now - slowLast;
      slowLast = now;
      if (st !== 'fly' || paused || gap > 600) {
        slowN = 0;
        return;
      }
      if (!slowN++) {
        slowAt = now;
        return;
      }
      const span = now - slowAt,
        one = span / (slowN - 1);
      if (span < 800) return;
      if (one > 22.5) {
        if (looks < LOOKS.length - 1) {
          best = looks + 1;
          quality(looks + 1);
        }
        slowN = 0;
      } else if (span > 4000) {
        if (one < 13 && looks > best) quality(looks - 1);
        slowN = 0;
      }
    }
    // hundreds of things far away are a dot or two on the screen: they are not drawn while somebody flies
    function trim() {
      const lim = LOOKS[looks][4];
      for (const root of scene.children) {
        if (root.userData.air || !root.visible) continue;
        root.traverseVisible((o) => {
          if (!o.isMesh || o.isInstancedMesh || !o.geometry) return;
          if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          const b = o.geometry.boundingSphere,
            was = small.has(o),
            d = S0.copy(b.center).applyMatrix4(o.matrixWorld).distanceTo(eye.position),
            k = lim * (o.geometry.type === 'PlaneGeometry' ? 2.5 : 1) * (was ? 1.1 : 1),
            tiny = b.radius * o.matrixWorld.getMaxScaleOnAxis() < (d - 1) * k;
          if (tiny && !was) {
            small.set(o, o.layers.mask);
            o.layers.mask = 0;
          } else if (!tiny && was) {
            o.layers.mask = small.get(o);
            small.delete(o);
          }
        });
      }
      for (const o of small.keys()) {
        let p = o;
        while (p.parent) p = p.parent;
        if (p !== scene) small.delete(o);
      }
    }
    function dear() {
      for (const [o, m] of small) o.layers.mask = m;
      small.clear();
      gl.shadowMap.autoUpdate = true;
      gl.setPixelRatio(usual);
      shade(2048);
    }

    // ---------- one picture of the flight ----------
    let smooth = null;
    const Q0 = new T.Quaternion(),
      Q1 = new T.Quaternion(),
      V0 = new T.Vector3(),
      E0 = new T.Euler(0, 0, 0, 'YXZ'),
      X1 = new T.Vector3(1, 0, 0);
    function fly(now, dt) {
      const s = sim.s;
      prev[0] = pos[0];
      prev[1] = pos[1];
      prev[2] = pos[2];
      easy.speed = set.speed;
      if (!cfg.drain) s[G.S.soc] = 1; // the battery gets empty only for those who want that
      if (set.by === 'radio') R.step(now);
      else {
        let k = wish();
        if (k.lift > 0 || k.forward || k.strafe) arm.request();
        if (cfg.brake && was) k = careful(k, s, Math.hypot(s[3], s[4], s[5]), now);
        if (!risen && s[1] > 6) risen = now;
        const a = arm.step({ simArmed: sim.armed, crashed: sim.crashed, paused: false, now }),
          go = !a.holdLow && !sim.crashed,
          sense = { p: par, s, groundM: low() };
        if (go && !was) easy.liftoff(sense);
        was = go;
        const o = easy.update(k, sense, dt, go);
        if (easy.landed) arm.stop();
        ch8[0] = o.roll;
        ch8[1] = o.pitch;
        ch8[2] = (go ? o.throttle : 0) * 2 - 1;
        ch8[3] = o.yaw;
        ch8[4] = a.arm;
        ch8[5] = 1;
        sim.setChannels(ch8);
      }
      // the sky has a soft lid and the land a soft edge
      if (s[1] > 160) s[4] -= (s[1] - 160) * dt * 3;
      for (const [i, v] of [
        [0, 3],
        [2, 5],
      ]) {
        if (s[i] < 4) s[v] += (4 - s[i]) * dt * 12;
        if (s[i] > EDGE - 4) s[v] -= (s[i] - EDGE + 4) * dt * 12;
      }
      // whatever somebody sets, nobody gets faster here than the server believes a drone to be
      const v = Math.hypot(s[3], s[4], s[5]);
      if (v > 66) {
        const k = 1 - (1 - 66 / v) * Math.min(1, dt * 8);
        s[3] *= k;
        s[4] *= k;
        s[5] *= k;
      }
      const late = cfg.lag.video > 0 && set.by === 'radio';
      acc += Math.min(dt, 0.06) * 1000;
      for (; acc >= 1; acc--) {
        sim.step();
        if (late) view1.record(sim);
      }
      pos[0] = s[0];
      pos[1] = s[1];
      pos[2] = s[2];
      for (const e of sim.events)
        if (e.type === 'crash' && !crashAt) {
          crashAt = hitAt = now;
          burst(pos[0], pos[1], pos[2], ['#ffd23f', '#e4572e', '#5b6673'], 26, 3, 3, 12, 0);
          app.tune('c2:2', 300, 'sawtooth', 0.12);
          big(S.flCrash, 1500);
        }
      sim.events.length = 0;
      if (cfg.unstuck && !crashAt) stuck(now, v);
      if (now > trailAt && !sim.crashed && space.clear(pos[0], pos[1], pos[2], 0.9)) {
        trailAt = now + 500;
        trail.push({ x: pos[0], y: pos[1], z: pos[2], turn: heading() });
        if (trail.length > 64) trail.shift();
      }
      if (crashAt && cfg.auto && now - crashAt > cfg.wait) back();
      take1(now);
      gates(prev, pos, now - dt * 1000, dt * 1000);
    }
    // lying on its back without moving, or pressed against something with the motors on: it goes back by itself
    function stuck(now, v) {
      const s = sim.s,
        up = 1 - 2 * (s[7] * s[7] + s[9] * s[9]),
        still = v < 0.2 && Math.hypot(s[10], s[11], s[12]) < 1;
      stuckAt = up < 0.3 && still ? stuckAt || now : 0;
      wedgeAt =
        sim.armed && v < 0.1 && sim.ch[2] * 0.5 + 0.5 > Math.sqrt(par.gravity / 9.81 / par.twr) + 0.15
          ? wedgeAt || now
          : 0;
      if ((stuckAt && now - stuckAt > 1500) || (wedgeAt && now - wedgeAt > 3000)) back();
    }
    const heading = () => G.attitude(sim.s).yaw;
    function camera(dt) {
      eye.aspect = innerWidth / innerHeight;
      const wide = cfg.fov || (set.by === 'radio' && par ? par.cameraFovDeg : 104);
      eye.fov = clamp(
        (2 * Math.atan(Math.tan((wide * RAD) / 2) / eye.aspect)) / RAD,
        cfg.fov ? 30 : 50,
        cfg.fov ? 125 : 98,
      );
      if (st !== 'fly') {
        eye.updateProjectionMatrix();
        return;
      }
      const s = sim.s,
        old = cfg.lag.video && set.by === 'radio' ? view1.poseAt((sim.tick - cfg.lag.video) * 1000) : null,
        at = old ? old.pos : pos;
      if (old) Q0.set(old.quat[1], old.quat[2], old.quat[3], old.quat[0]);
      else Q0.set(s[7], s[8], s[9], s[6]);
      if (set.by === 'radio')
        eye.quaternion
          .copy(Q0)
          .multiply(
            Q1.setFromAxisAngle(
              X1,
              (cfg.tilt !== null ? cfg.tilt : par.cameraUptiltDeg * (R.centred() || R.mode() !== 'acro' ? 0.4 : 1)) *
                RAD,
            ),
          );
      else {
        const yaw = easy.aimYawDeg === null ? heading() : easy.aimYawDeg,
          roll = sim.crashed ? G.attitude(s).roll : G.attitude(s).roll * 0.3;
        E0.set(easy.gimbalDeg * RAD, -yaw * RAD, -roll * RAD);
        eye.quaternion.setFromEuler(E0);
      }
      eye.position.set(at[0], at[1] + 0.05, at[2]);
      mine.visible = behind;
      if (behind) {
        V0.set(0, 0, 1).applyQuaternion(eye.quaternion);
        V0.y = 0;
        V0.normalize();
        const d = Math.max(0.5, space.ray(at[0], at[1] + 0.3, at[2], V0.x, 0.3, V0.z, 0.15, 2.6) - 0.1);
        eye.position.set(at[0] + V0.x * d, at[1] + 0.3 + d * 0.3, at[2] + V0.z * d);
        mine.position.set(at[0], at[1], at[2]);
        mine.quaternion.copy(Q0);
        eye.lookAt(at[0] - V0.x * 3, at[1] + 0.2 + easy.gimbalDeg * 0.05, at[2] - V0.z * 3);
        spin(mine, sim.armed);
      }
      if (crashAt) {
        eye.position.x += (Math.random() - 0.5) * 0.04;
        eye.position.y = Math.max(0.1, eye.position.y);
      }
      eye.updateProjectionMatrix();
      eye.updateMatrixWorld();
    }
    // called by the page for every picture, before it is drawn. The page looks from F.eye while F.on
    function frame(now, dt) {
      if (on) {
        solid(now, st === 'wait' ? 12 : 3);
        if (st === 'wait' && now - waitTill > -8300 && ((app.settled() && ready(from.x, from.z)) || now > waitTill))
          begin();
        if (st === 'fly') {
          if (!paused) fly(now, dt);
          target.set(clamp(pos[0], 4, EDGE - 4), 0, clamp(pos[2], 4, EDGE - 4));
        }
        camera(dt);
        quick(now);
        const h = Math.max(0, pos[1]),
          far = Math.hypot(LOOKS[looks][3], h) + 6;
        horizon.step(eye, far, h);
        net(now);
        paint(now);
        hud(now);
        hum(!paused && st === 'fly' && sim.armed);
      }
      fleet(now, dt);
    }

    // ---------- talking to the server ----------
    const pts = [];
    let ptAt = 0,
      sending = false,
      sentAt = 0,
      fails = 0,
      ask = null,
      silentLap = 0;
    function net(now) {
      if (!me) return;
      /* in a pause the drone stands still; in the middle of a lap it goes on saying so, else the server takes the silence for the end of the lap */ if (
        st === 'fly' &&
        (!paused || (lap && now - ptAt >= 400)) &&
        (jump || now - ptAt >= 33)
      ) {
        ptAt = now;
        const p = [Math.round(now), +pos[0].toFixed(2), +pos[1].toFixed(2), +pos[2].toFixed(2)];
        if (jump) {
          p.push(1);
          jump = false;
        }
        pts.push(p);
        if (pts.length > 80) pts.splice(0, pts.length - 80);
      }
      if (!sending && now - sentAt >= (st !== 'fly' || (paused && !lap) ? 1500 : paused ? 800 : 100)) send(now);
    }
    async function send(now) {
      sending = true;
      sentAt = now;
      const s = sim.s,
        b = { k: me.k, d: set.drone, u: cfg.own ? 1 : 0, g: group, a: sim.armed ? 1 : 0, p: pts.splice(0, 40) },
        mine0 = me;
      if (st === 'fly') {
        b.q = [s[6], s[7], s[8], s[9]].map((n) => +n.toFixed(3));
        b.v = [s[3], s[4], s[5]].map((n) => +n.toFixed(2));
      }
      if (ask) {
        b.ask = ask;
        ask = null;
      }
      try {
        const r = await post('fly', b);
        fails = 0;
        if (me !== mine0) return;
        if (r.error === 'gone') {
          me = null;
          const n = await post('fly', { go: 1, d: set.drone, u: cfg.own ? 1 : 0, g: group });
          if (on && n.k) {
            me = n;
            group = n.g;
            sum = n.sum.slice();
            jump = true;
            coins.clear();
            counts();
          }
        } else hear(r);
      } catch (e) {
        if (++fails === 12) toast(S.lost, 3000);
        if (!me) me = mine0;
      } finally {
        sending = false;
      }
    }
    function hear(r) {
      const now = performance.now();
      if (app.race) app.race.live(r.race);
      if (r.o)
        crowd(
          r.o.map((o) => ({
            id: o[0],
            name: o[1],
            no: o[2],
            color: o[3],
            drone: o[4],
            p: o.slice(5, 8),
            q: o.slice(8, 12),
            v: o.slice(12, 15),
            mate: o[15],
            ago: o[16],
            armed: o[17],
            pts: o[18],
          })),
          now,
        );
      for (const [k, l] of r.c || []) {
        const old = coins.get(k) || [];
        coins.set(
          k,
          l.map((c) => {
            const o = old.find((e) => e.s === c[0] && e.x === c[2] && e.z === c[4]);
            return o || { s: c[0], kind: c[1], x: c[2], y: c[3], z: c[4], off: 0 };
          }),
        );
      }
      for (const [k, s] of r.got || []) {
        const c = (coins.get(k) || []).find((e) => e.s === s);
        if (c) {
          if (!c.off) pick(c);
          c.off = Infinity;
        }
      }
      if (r.sum) {
        sum = r.sum.slice();
        counts();
      }
      if (r.ask) {
        const [id, name, no, g] = r.ask[r.ask.length - 1];
        called = { id, g, who: nameOf(name, no), till: now + 20000 };
        app.tune('g5 c6', 300, 'triangle', 0.08);
      }
      if (r.done) {
        const [, ms, best, rank, own] = r.done;
        last = { ms, best, rank };
        big(
          S.say(best === ms ? 'flBest' : 'flDone', { time: time(ms) }) +
            (rank ? ' ' + S.say(own ? 'flRankOwn' : 'flRank', { n: rank }) : ''),
          4000,
        );
      }
      // the server lost the lap (a jump, a long silence): so does the page
      if (lap && !r.lap && now - lap.t0 > 1500) {
        if (++silentLap > 5) {
          lap = null;
          silentLap = 0;
          lead();
          if (paused) lapOff = true;
          else big(S.flLapOff, 2600);
        }
      } else silentLap = 0;
    }

    // ---------- coins ----------
    const coins = new Map(),
      lin = (c) => new T.Color(c).convertSRGBToLinear(),
      flat = (r) => {
        const g = new T.CylinderGeometry(r, r, r * 0.22, 22);
        g.rotateX(Math.PI / 2);
        return g;
      },
      m4 = new T.Matrix4(),
      one = new T.Vector3(1, 1, 1),
      up = new T.Vector3(0, 1, 0),
      P3 = new T.Vector3();
    const heap = [
      [0.42, '#c4763a'],
      [0.5, '#e3e9f0'],
      [0.72, '#ffcc22'],
    ].map(([r, c]) => {
      const m = new T.InstancedMesh(
        flat(r),
        new T.MeshLambertMaterial({ color: lin(c), emissive: lin(c).multiplyScalar(0.45) }),
        420,
      );
      m.count = 0;
      m.frustumCulled = false;
      scene.add(m);
      return m;
    });
    function pick(c) {
      burst(
        c.x,
        c.y,
        c.z,
        [
          ['#c4763a', '#ffe0b8'],
          ['#e3e9f0', '#ffffff'],
          ['#ffcc22', '#fff6c8', '#ff9f1c'],
        ][c.kind],
        c.kind === 2 ? 30 : 12,
        2.4,
        2,
        8,
        0,
      );
      app.tune(['e6 a6', 'e6 b6', 'c6 e6 g6 c7:2'][c.kind], 900, 'triangle', 0.09);
    }
    // a coin near the way is gone at once; when the server does not agree it comes back after some seconds
    function take1(now) {
      if (sim.crashed) return;
      const r = 1.35;
      for (const l of coins.values())
        for (const c of l) {
          if (c.off > now || Math.abs(c.x - pos[0]) > 6 || Math.abs(c.z - pos[2]) > 6) continue;
          if (M.passed(prev, pos, [c.x, c.y, c.z]) <= r) {
            c.off = now + 3000;
            sum[c.kind]++;
            pick(c);
            counts();
          }
        }
    }
    function paint(now) {
      const n = [0, 0, 0],
        a = now / 620;
      for (const [k, l] of coins) {
        if (
          typeof k === 'number' &&
          Math.hypot((k % 1024) * 32 + 16 - pos[0], Math.floor(k / 1024) * 32 + 16 - pos[2]) > 190
        ) {
          coins.delete(k);
          continue;
        }
        for (const c of l) {
          if (c.off > now || n[c.kind] >= 420) continue;
          Q1.setFromAxisAngle(up, a + c.x);
          heap[c.kind].setMatrixAt(
            n[c.kind]++,
            m4.compose(P3.set(c.x, c.y + Math.sin(a * 1.6 + c.z) * 0.1, c.z), Q1, one),
          );
        }
      }
      heap.forEach((m, i) => {
        m.count = n[i];
        m.instanceMatrix.needsUpdate = true;
      });
      const g = next();
      glowGate.visible = !!g;
      if (g) {
        glowGate.position.set(g.x, g.y, g.z);
        glowGate.rotation.y = -g.turn * RAD;
        glowGate.scale.set(g.size, g.size, 1);
        glowGate.material.opacity = 0.16 + 0.1 * Math.sin(now / 180);
      }
    }

    // ---------- tracks and laps ----------
    const glowGate = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        color: lin('#ffe14d'),
        transparent: true,
        opacity: 0.2,
        side: T.DoubleSide,
        depthWrite: false,
        fog: false,
      }),
    );
    glowGate.visible = false;
    scene.add(glowGate);
    let lap = null,
      last = null,
      chosen = '',
      near = [],
      nearAt = 0;
    const tracks = () => {
      const now = performance.now();
      if (now > nearAt) {
        nearAt = now + 400;
        near = [...CH.values()]
          .flatMap((c) => (c.d ? c.d.moves : []))
          .filter((m) => m.track)
          .map((m) => ({ m: m.id, name: m.track.name, line: m.track.line, gates: m.track.gates, sig: m.track.sig }));
        if (Math.abs(target.x - KART.CX) < 90 && Math.abs(target.z - KART.CZ) < 90)
          near.push({ m: 'karting', ...KART.track() });
        if (lap) {
          const t = near.find((e) => e.m === lap.t.m);
          if (!t || t.sig !== lap.t.sig) lap = null;
        }
      }
      return near;
    };
    function next() {
      if (st !== 'fly') return null;
      if (lap) return lap.t.gates[lap.i % lap.t.gates.length];
      const l = tracks(),
        t =
          l.find((e) => e.m === chosen) ||
          l
            .map((e) => [Math.hypot(e.gates[0].x - pos[0], e.gates[0].z - pos[2]), e])
            .filter((e) => e[0] < 45)
            .sort((a, b) => a[0] - b[0])
            .map((e) => e[1])[0];
      return t ? t.gates[0] : null;
    }
    // the same rule as on the server: the start gate begins a lap at any time, the others count only in their order
    function gates(a, b, ms, dt) {
      const l = tracks();
      for (let n = 0, past = -1; n < 5; n++) {
        let k = 2,
          t = null,
          i = -1;
        const see = (e, j) => {
            const h = M.through(e.gates[j], a, b, 0.15);
            if (h >= 0 && h > past && h < k) {
              k = h;
              t = e;
              i = j;
            }
          },
          own = lap && l.find((e) => e.m === lap.t.m);
        if (own && lap.i < own.gates.length) see(own, lap.i);
        for (const e of l) see(e, 0);
        if (!t) return;
        past = k;
        const at = ms + dt * k,
          all = t.gates.length;
        if (own === t && lap && i === lap.i) {
          lap.i++;
          app.tune('e5 b5', 700, 'square', 0.05);
          if (t.line && lap.i === all) {
            last = { ms: at - lap.t0 };
            big(S.say('flDone', { time: time(last.ms) }), 3000);
            lap = null;
          }
          continue;
        }
        if (own === t && lap && lap.i === all) {
          last = { ms: at - lap.t0 };
          big(S.say('flDone', { time: time(last.ms) }), 3000);
          app.tune('c5 e5 g5 c6:2', 600, 'square', 0.06);
        } else app.tune('g5 g5', 500, 'square', 0.05);
        lap = { t, i: 1, t0: at };
        silentLap = 0;
        chosen = t.m;
      }
    }

    // ---------- the others in the air: also for those who only look at the world ----------
    const others = new Map(),
      names = $('fly-names'),
      RED = '#ff5a4d',
      drone = (color) =>
        body([
          [0, 0, 0, 0.16, 0.07, 0.32, '#23262e'],
          [0, 0.07, 0, 0.12, 0.05, 0.2, color],
          [-0.19, 0.015, 0, 0.045, 0.03, 0.46, '#3a3f4a'],
          [0.19, 0.015, 0, 0.045, 0.03, 0.46, '#3a3f4a'],
          [0, 0.015, 0, 0.4, 0.03, 0.05, '#3a3f4a'],
          [0, 0.02, -0.17, 0.07, 0.05, 0.03, '#dff2ff', 'glow'],
          [0, 0.02, 0.17, 0.09, 0.04, 0.02, RED, 'glow'],
          ...[
            [-0.19, -0.2],
            [0.19, -0.2],
            [-0.19, 0.2],
            [0.19, 0.2],
          ].flatMap(([x, z]) => [
            [x, 0.04, z, 0.05, 0.05, 0.05, color],
            [x, 0.095, z, 0.3, 0.012, 0.035, '#d5dbe4', 'spin'],
          ]),
        ]),
      mine = drone('#ffd23f');
    mine.visible = false;
    mine.scale.setScalar(1.3);
    scene.add(mine);
    const spin = (g, run) => {
      if (run) for (const m of g.userData.mv) m.rotation.y += 0.9;
    };
    function crowd(l, now) {
      const here = new Set();
      for (const o of l) {
        here.add(o.id);
        let e = others.get(o.id);
        if (!e) {
          e = { g: drone(/^#[0-9a-f]{6}$/i.test(o.color) ? o.color : '#ffd23f'), tag: el('div', 'fl-tag'), at: null };
          e.g.scale.setScalar(2.2);
          e.g.userData.air = 1;
          e.tag.append(el('b'), el('span'));
          scene.add(e.g);
          names.append(e.tag);
          others.set(o.id, e);
        }
        Object.assign(e, o, { who: nameOf(o.name, o.no), seen: now - (o.ago || 0), keep: now + 3500 });
      }
      for (const [id, e] of others) if (!here.has(id)) e.keep = Math.min(e.keep, now + 700);
    }
    const eyes = new T.Vector3(),
      dist = (m) => S.say(cfg.feet ? 'flFeet' : 'flM', { n: Math.round(m * (cfg.feet ? 3.28084 : 1)) });
    // a mark on the screen over a place in the world; outside the picture it stays at the edge and becomes an arrow
    // an arrow at the edge stays clear of the lap above and of the speed below, also on a low window
    function mark(e, x, y, z, edge) {
      const c = on ? eye : app.cam,
        w = innerWidth,
        h = innerHeight,
        lim = clamp(1 - 176 / h, 0.4, 0.8);
      eyes.set(x, y, z).applyMatrix4(c.matrixWorldInverse);
      const behind1 = eyes.z > 0;
      eyes.applyMatrix4(c.projectionMatrix);
      let X = eyes.x,
        Y = eyes.y;
      if (behind1) {
        X = -X;
        Y = -Math.abs(Y) - 1;
      }
      const out = behind1 || Math.abs(X) > 0.94 || Math.abs(Y) > (edge ? lim + 0.05 : 0.88);
      if (out && !edge) {
        e.hidden = true;
        return;
      }
      if (out) {
        const k = Math.max(Math.abs(X) / 0.9, Math.abs(Y) / lim, 1e-3);
        X /= k;
        Y /= k;
      }
      e.hidden = false;
      e.classList.toggle('out', out);
      e.style.transform = `translate(${(((X + 1) / 2) * w).toFixed(1)}px,${(((1 - Y) / 2) * h).toFixed(1)}px)`;
      if (out) e.style.setProperty('--turn', Math.atan2(X * w, Y * h).toFixed(2) + 'rad');
    }
    function fleet(now, dt) {
      for (const [id, e] of others) {
        if (now > e.keep) {
          scene.remove(e.g);
          e.tag.remove();
          others.delete(id);
          continue;
        }
        const t = Math.min(0.8, (now - e.seen) / 1000),
          x = e.p[0] + e.v[0] * t,
          y = Math.max(KART.inside(e.p[0], e.p[2]) ? -32 : 0.05, e.p[1] + e.v[1] * t),
          z = e.p[2] + e.v[2] * t;
        if (!e.at || Math.hypot(x - e.at[0], y - e.at[1], z - e.at[2]) > 14) e.at = [x, y, z];
        else {
          const k = 1 - Math.exp(-dt * 9),
            s = [e.v[0] * dt, e.v[1] * dt, e.v[2] * dt];
          e.at[0] += s[0] + (x - e.at[0] - s[0]) * k;
          e.at[1] += s[1] + (y - e.at[1] - s[1]) * k;
          e.at[2] += s[2] + (z - e.at[2] - s[2]) * k;
        }
        const [X, Y, Z] = e.at,
          c = on ? eye.position : app.cam.position,
          far = Math.hypot(X - c.x, Y - c.y, Z - c.z);
        e.g.visible = on ? far > 0.7 : app.level() >= 0;
        e.g.scale.setScalar(on || (app.race && app.race.on) ? 1.9 : 3.4);
        e.g.position.set(X, Y, Z);
        Q1.set(e.q[1], e.q[2], e.q[3], e.q[0]).normalize();
        e.g.quaternion.slerp(Q1, 1 - Math.exp(-dt * 10));
        spin(e.g, e.armed !== 0);
        const b = e.tag.firstChild,
          d = e.tag.lastChild;
        if (b.textContent !== e.who) b.textContent = e.who;
        const note = on ? dist(far) : '';
        if (d.textContent !== note) d.textContent = note;
        e.tag.classList.toggle('mate', !!e.mate);
        mark(e.tag, X, Y + (on ? 0.5 : 1.2), Z, on && !!e.mate);
        if (!on && app.level() < 0) e.tag.hidden = true;
      }
    }
    // from the poll of the page, when this page does not fly itself
    function live(l) {
      if (on) return;
      crowd(
        (l || []).map((o) => ({
          id: o[0],
          name: o[1],
          no: o[2],
          color: o[3],
          drone: o[4],
          p: o.slice(5, 8),
          q: o.slice(8, 12),
          v: o.slice(12, 15),
          mate: 0,
          ago: 200,
        })),
        performance.now(),
      );
    }

    // ---------- calling somebody to fly together ----------
    let called = null,
      asked = new Map();
    const nearest = () => {
      let b = null,
        d = 30;
      for (const e of others.values())
        if (!e.mate && e.at) {
          const f = Math.hypot(e.at[0] - pos[0], e.at[1] - pos[1], e.at[2] - pos[2]);
          if (f < d) {
            d = f;
            b = e;
          }
        }
      return b;
    };
    function call(id) {
      ask = id;
      asked.set(id, performance.now());
      toast(S.flCalled, 1800);
    }
    const fresh = (id) => performance.now() - (asked.get(id) || -1e9) > 20000;
    const hinted = new Map();
    function callNear() {
      const e = nearest();
      if (e && fresh(e.id)) call(e.id);
    }
    function accept() {
      if (!called || performance.now() > called.till) return false;
      group = called.g;
      if (me) me.g = group;
      called = null;
      toast(S.flJoined, 2500);
      return true;
    }

    // ---------- the instruments ----------
    ui.insertAdjacentHTML(
      'afterbegin',
      '<div id="fl-noise" aria-hidden="true"><i></i><i></i></div><svg id="fl-dot" viewBox="-60 -60 120 120" aria-hidden="true"></svg><div id="fl-coins"><b class="k2">0</b><b class="k1">0</b><b class="k0">0</b><span></span></div><div id="fl-lap"><b></b><span></span></div><div id="fl-goal" hidden><i></i><span></span></div><div id="fl-big" role="status"></div><p id="fl-tip" role="status"></p><div id="fl-air"></div>',
    );
    const pauseB = btn('II', () => pause()),
      viewB = btn('◉', () => {
        behind = !behind;
      }),
      backB = btn('↺', () => {
        if (st === 'fly') back();
      }),
      yesB = btn('', () => accept(), 'hot');
    pauseB.id = 'fl-pause';
    pauseB.title = S.flMenu;
    pauseB.setAttribute('aria-label', S.flMenu);
    viewB.title = S.flBehind;
    viewB.setAttribute('aria-label', S.flBehind);
    backB.title = S.flBack;
    backB.setAttribute('aria-label', S.flBack);
    yesB.id = 'fl-yes';
    yesB.hidden = true;
    const carB = btn(S.raCar, () => drive());
    carB.hidden = true;
    carB.title = S.raSit;
    carB.setAttribute('aria-label', S.raSit);
    function drive() {
      const id = app.race && app.race.near(pos[0], pos[2]);
      if (id) app.race.take(id);
    }
    const tools = el('div');
    tools.id = 'fl-tools';
    tools.append(pauseB, viewB, backB, carB);
    ui.append(tools, yesB);
    const stickL = thumb('fl-l'),
      stickR = thumb('fl-r');
    const txt = (e, t) => {
      if (e.textContent !== t) e.textContent = t;
    };
    let bigT = 0;
    function big(t, ms) {
      txt($('fl-big'), t || '');
      clearTimeout(bigT);
      if (t && ms) bigT = setTimeout(() => txt($('fl-big'), ''), ms);
    }
    function counts() {
      for (const i of [0, 1, 2]) txt(ui.querySelector('#fl-coins .k' + i), String(sum[i]));
      txt(ui.querySelector('#fl-coins span'), S.say('flPts', { n: points(sum) }));
    }
    // what of the instruments is seen, the mark in the middle, and everything else the pilot set. A switch of the radio hides them all at once
    const AIM = {
        dot: '<circle r="28" class="f"/>',
        cross: '<path d="M-48 0H48M0-48V48"/>',
        circle: '<circle r="44"/>',
        ringDot: '<circle r="44"/><circle r="12" class="f"/>',
      },
      INK = {
        green: '#4be37a',
        white: '#fff',
        yellow: '#ffe14d',
        red: '#ff5a4d',
        cyan: '#45e0ea',
        magenta: '#ff5ce0',
        black: '#14171d',
      };
    function dress() {
      if (!P) return;
      const g = P.get,
        shape = g('crosshair.shape'),
        dot = $('fl-dot'),
        c = P.changed;
      if (sim) top = pace();
      cfg = {
        brake: g('crash.brake'),
        lag: P.delay(),
        fov: c('camera.fovDeg') ? g('camera.fovDeg') : 0,
        tilt: c('camera.uptiltDeg') ? g('camera.uptiltDeg') : null,
        noise: g('screen.noise') / 100,
        drain: g('battery.drain'),
        own: cfg.own,
        feet: g('screen.units') === 'imperial',
        tips: g('screen.tips'),
        swap: g('input.thumbs'),
        mouse: g('input.mouseSensitivity'),
        flip: g('input.mouseInvertY'),
        auto: g('respawn.auto'),
        wait: g('respawn.delayS') * 1000,
        back: g('respawn.rewindS'),
        start: g('respawn.target') === 'start',
        unstuck: g('respawn.unstuck'),
        hum: g('sound.motors') ? g('sound.volume') / 50 : 0,
      };
      ui.classList.toggle('large', g('screen.big'));
      for (const k of ['speed', 'coins', 'lap', 'goal']) ui.classList.toggle('no-' + k, bare || !g('screen.' + k));
      names.classList.toggle('off', bare || !g('screen.names'));
      const px = Math.max(5, (g('crosshair.size') / 100) * Math.min(innerWidth, innerHeight));
      dot.innerHTML = bare || !AIM[shape] ? '' : AIM[shape];
      dot.style.width = dot.style.height = px * 1.2 + 'px';
      dot.style.margin = `${-px * 0.6}px`;
      dot.style.color = INK[g('crosshair.color')] || '#fff';
      dot.style.opacity = c('crosshair.opacity') ? g('crosshair.opacity') : 0.92;
      $('fl-noise').hidden = !cfg.noise;
      if (R) R.tuned();
    }
    // the snow of an analogue picture: a little at the start, more the farther one flies from the place of the take-off
    let grain = '',
      snowAt = 0;
    function snow(now) {
      if (!cfg.noise || now < snowAt) return;
      snowAt = now + 45;
      const [a, b] = $('fl-noise').children,
        far = home ? Math.hypot(pos[0] - home.x, pos[1] - home.y, pos[2] - home.z) : 0,
        k = cfg.noise * (0.12 + 0.5 * Math.min(1, far / 260));
      if (!grain) {
        const c = document.createElement('canvas'),
          n = (c.width = c.height = 160),
          x = c.getContext('2d'),
          d = x.createImageData(n, n);
        for (let i = 0; i < n * n; i++) {
          const v = Math.random() < 0.5 ? 0 : 255;
          d.data.set([v, v, v, Math.random() * 235], i * 4);
        }
        x.putImageData(d, 0, 0);
        grain = `url(${c.toDataURL()})`;
        a.style.backgroundImage = grain;
      }
      a.style.backgroundPosition = `${(Math.random() * 320) | 0}px ${(Math.random() * 320) | 0}px`;
      a.style.opacity = k.toFixed(2);
      b.style.opacity = (k > 0.2 ? k * 0.7 : 0).toFixed(2);
      b.style.transform = `translateY(${(((now / 14) % 130) - 20).toFixed(1)}vh)`;
    }
    const kn = (a) => (P ? P.keyName(P.key(a)) : ''),
      keysHelp = () =>
        P && P.keysChanged()
          ? ['fwd', 'back', 'left', 'right', 'up', 'down', 'tl', 'tr', 'home', 'view', 'pause']
              .map((a) => `${kn(a)}: ${S['fk_' + a]}`)
              .join('. ') + '.'
          : S.flKeysHelp;
    function tip(now) {
      if (paused || st !== 'fly') return '';
      if (called && now < called.till) return S.say(set.by === 'touch' ? 'flAskT' : 'flAsk', { name: called.who });
      if (crashAt && !cfg.auto && now - crashAt > 1200)
        return set.by === 'touch' ? S.flDownT : S.say('flDown', { key: kn('home') });
      if (cfg.drain && sim.s[G.S.soc] < 0.12) return S.say('flLow', { key: set.by === 'touch' ? '↺' : kn('home') });
      if (set.by === 'radio') {
        if (!R.dev) return S.flNone;
        if (R.silent) return R.isDji() ? S.rcLost : S.flStale;
        if (!sim.armed && !crashAt) {
          if (R.centred()) return S.flPush;
          const b = R.block;
          return b === 'center'
            ? S.flCen
            : b === 'throttle'
              ? S.flThr
              : b === 'switch' && R.ch[4] > 0
                ? S.flSw
                : R.ch[2] > -0.9
                  ? S.flThr
                  : R.armKey()
                    ? S.flArmKey
                    : S.flArm;
        }
      } else if (!sim.armed && !crashAt && now - startAt > 1500)
        return set.by === 'touch'
          ? cfg.swap
            ? S.flUpTR
            : S.flUpT
          : P.keysChanged()
            ? S.say('flUpK', { key: kn('up') })
            : S.flUp;
      if (!cfg.tips) return '';
      if (set.by !== 'radio') {
        const by = set.by === 'touch' ? (cfg.swap ? 'TR' : 'T') : '';
        const held = wallAt && now - wallAt > 500;
        let word = '';
        if ((roofAt && now - roofAt > 500) || (held && MMBrake.above(space, pos, par.boundRadius) < 14))
          word = S.say('flRoof' + by, { key: kn('back') });
        else if (held) word = S.say('flWall' + by, { key: kn('up') });
        if (word) {
          said = word;
          saidAt = now;
        }
        if (now - saidAt < 4000) return said;
        /* it stays a little: one lets go of the key to read it */ if (crashAt || now - hitAt < 7000)
          return S.say('flHit' + by, { key: kn('up') });
        if (!risen && now - startAt < 25000) return S.say('flRise' + by, { key: kn('up') });
      }
      if (set.by === 'keys' && !locked && now - (risen || startAt) < 15000) return S.flMouse;
      const n = nearest();
      if (n && fresh(n.id) && set.by !== 'touch') {
        let t = hinted.get(n.id);
        if (!t || now - t > 90000) hinted.set(n.id, (t = now));
        if (now - t < 7000) return S.say('flCallNear', { name: n.who });
      }
      if (now - (risen || startAt) < 14000)
        return set.by === 'touch' ? (cfg.swap ? S.flTouchTipR : S.flTouchTip) : set.by === 'keys' ? keysHelp() : '';
      return '';
    }
    let hudAt = 0;
    function hud(now) {
      const g = next(),
        goal = $('fl-goal');
      if (g && !paused) {
        mark(goal, g.x, g.y + (Math.hypot(g.x - pos[0], g.z - pos[2]) > 14 ? g.size * 0.5 + 1 : 0), g.z, true);
        if (!goal.classList.contains('out') && Math.hypot(g.x - pos[0], g.y - pos[1], g.z - pos[2]) < 14)
          goal.hidden = true;
      } else goal.hidden = true;
      snow(now);
      if (now < hudAt) return;
      hudAt = now + 60;
      if (g) txt(goal.lastChild, dist(Math.hypot(g.x - pos[0], g.y - pos[1], g.z - pos[2])));
      const L = $('fl-lap');
      L.hidden = !lap && !last && !g;
      txt(L.firstChild, lap ? time(now - lap.t0) : last ? time(last.ms) : '');
      txt(L.lastChild, lap ? S.say('flGate', { i: lap.i, n: lap.t.gates.length }) : g ? S.flToStart : '');
      if (st === 'fly') {
        const s = sim.s;
        txt(
          $('fl-air'),
          S.say(cfg.feet ? 'flAirFeet' : 'flAirNow', {
            v: Math.round(Math.hypot(s[3], s[4], s[5]) * (cfg.feet ? 2.23694 : 3.6)),
            h: Math.max(0, Math.round(pos[1] * (cfg.feet ? 3.28084 : 1))),
          }) + (cfg.drain ? ' · ' + S.say('flBat', { n: Math.ceil(s[G.S.soc] * 100) }) : ''),
        );
      }
      txt($('fl-tip'), tip(now));
      carB.hidden = !(app.race && app.race.near(pos[0], pos[2]));
      yesB.hidden = !(called && now < called.till && set.by === 'touch');
      if (!yesB.hidden) txt(yesB, S.flYes);
    }
    // the motors: two voices that go up with the turns
    let voice = null;
    function hum(run) {
      const A = app.AC;
      if (!A || !run || !cfg.hum) {
        if (voice) {
          voice.g.gain.setTargetAtTime(0, voice.A.currentTime, 0.05);
          const v = voice;
          voice = null;
          setTimeout(() => {
            try {
              v.o.stop();
              v.o2.stop();
            } catch (e) {
              /* already silent */
            }
          }, 400);
        }
        return;
      }
      if (!voice) {
        const g = A.createGain(),
          f = A.createBiquadFilter(),
          o = A.createOscillator(),
          o2 = A.createOscillator();
        o.type = 'sawtooth';
        o2.type = 'triangle';
        f.type = 'lowpass';
        f.frequency.value = 1500;
        g.gain.value = 0;
        o.connect(f);
        o2.connect(f);
        f.connect(g);
        g.connect(A.destination);
        o.start();
        o2.start();
        voice = { A, g, o, o2 };
      }
      const s = sim.s,
        r = (s[13] + s[14] + s[15] + s[16]) / 4,
        base =
          {
            whoop: 420,
            cine: 300,
            five: 190,
            race: 220,
            air65: 430,
            air65champ: 440,
            air65iichamp: 440,
            pavopico: 370,
            pavo20pro2: 320,
            pavo20pro24s: 330,
            taurusx8: 95,
          }[set.drone] || 200;
      voice.o.frequency.setTargetAtTime(base * (0.35 + r * 1.9), A.currentTime, 0.03);
      voice.o2.frequency.setTargetAtTime(base * 2.02 * (0.35 + r * 1.9), A.currentTime, 0.03);
      voice.g.gain.setTargetAtTime((0.012 + r * 0.035) * cfg.hum, A.currentTime, 0.05);
    }

    // ---------- the window: before the flight, and as the pause of a flight ----------
    let list = null;
    const status = (t) => {
        const e = $('fl-status');
        if (e) e.textContent = t || '';
      },
      link = () => {
        const p = on ? { x: pos[0], z: pos[2] } : app.place();
        return `${location.origin}${location.pathname}?fly=${group}&at=${Math.round(p.x)}-${Math.round(p.z)}`;
      };
    let fromTrack = null;
    const chips = (name, all, cur, f, note) => {
      const d = el('div', 'fl-pick');
      d.append(el('h3', '', name));
      const r = el('div', 'fl-chips');
      r.setAttribute('role', 'group');
      r.setAttribute('aria-label', name);
      for (const [v, t] of all) {
        const b = btn(t, () => {
          f(v);
          keep();
        });
        b.setAttribute('aria-pressed', String(v === cur));
        r.append(b);
      }
      d.append(r);
      if (note) d.append(el('p', 'dim', note));
      return d;
    };
    function how() {
      const box = $('fl-how');
      if (!box) return;
      box.textContent = '';
      const redo = () => {
        how();
      };
      if (R && R.busy) {
        const w = el('div', 'fl-wiz');
        box.append(w);
        R.show(w, (saved) => {
          if (!saved) how();
          else if (on) resume();
          else take(null);
        });
        return;
      }
      if (!(way && set.by === 'radio' && R && R.dev && R.dev.prof))
        box.append(
          chips(
            S.flHow,
            [
              ['keys', S.flKeys],
              ['radio', S.flRadio],
              ['touch', S.flTouch],
            ].filter((e) => e[0] !== 'touch' || touchy || set.by === 'touch'),
            set.by,
            (v) => {
              set.by = v;
              if (v === 'radio')
                load()
                  .then(() => R.again())
                  .then(redo, () => {});
              redo();
            },
            set.by === 'keys'
              ? keysHelp()
              : set.by === 'touch'
                ? P && P.get('input.thumbs')
                  ? S.flTouchHelpR
                  : S.flTouchHelp
                : '',
          ),
        );
      if (set.by === 'radio') {
        if (!R) {
          load().then(redo, () => status(S.lost));
          return;
        }
        const d = R.dev && R.dev.prof ? R.dev : null,
          box2 = el('div', 'fl-dev'),
          note = el('p', 'dim'),
          say = (t) => {
            note.textContent = t;
          };
        if (d) {
          box2.append(
            el('p', 'fact', S.say('flDev', { name: R.title() })),
            (() => {
              const r = el('div', 'row');
              r.append(
                btn(S.flCheckIt, () => R.check()),
                btn(S.flAgain, () => R.anew()),
                btn(S.flOther, () => {
                  R.drop();
                  how();
                }),
              );
              return r;
            })(),
          );
        } else {
          const r = el('div', 'row');
          if (G.HidSource.supported()) r.append(btn(S.flHid, () => R.cable(say), 'big'));
          r.append(btn(S.flPad, () => R.gamepad(say), 'big'));
          if (G.usbApi()) r.append(btn(S.rcBtn, () => R.dji(say), 'big'));
          box2.append(el('p', '', G.HidSource.supported() ? S.flHidHelp : S.flHidNo), r);
          if (G.usbApi()) box2.append(el('p', 'dim', S.rcHint));
        }
        if (d && !way) box2.append(el('p', 'dim', S.ggMenu));
        box2.append(note);
        box.append(
          box2,
          chips(
            S.flMode,
            [
              ['angle', S.flAngle],
              ['horizon', S.flHorizon],
              ['acro', S.flAcro],
            ],
            set.mode,
            (v) => {
              set.mode = v;
              redo();
            },
          ),
        );
      }
      strong();
    }
    // how strong: for keys, fingers and a remote with a springing throttle how fast it goes, for a radio how hard the motors pull
    function strong() {
      const box = $('fl-strong');
      if (!box) return;
      box.textContent = '';
      if (set.by !== 'radio' || (R && R.centred()))
        box.append(
          chips(
            S.flSpeed,
            [
              ['slow', S.flSlow],
              ['normal', S.flNormal],
              ['fast', S.flFast],
            ],
            set.speed,
            (v) => {
              set.speed = v;
              strong();
            },
          ),
        );
      else if (P) {
        const now = P.power();
        box.append(
          chips(
            S.fsPower,
            [
              ['soft', S.fsSoft],
              ['plain', S.fsPlain],
              ['strong', S.fsStrong],
              ...(now === 'own' ? [['own', S.fsOwnPower]] : []),
            ],
            now,
            (v) => {
              P.setPower(v);
              strong();
            },
            now === 'plain' ? '' : S.fsBuild,
          ),
        );
      }
    }
    // everything a pilot can set (settings.js)
    const other = () => {
        if (on && st === 'fly') {
          const p = trail[trail.length - 1] || home;
          compile();
          place(p);
        }
      },
      model = (d) => S['fl_' + d] || (G ? G.drones[d].name.replace(/ class,.*/, '') : d);
    async function all() {
      status(S.flWait);
      try {
        await load();
      } catch (e) {
        status(S.lost);
        return;
      }
      if ($('hangar').hidden) return;
      if (!X)
        X = window.MMSettings({
          S,
          G,
          P,
          set,
          el,
          btn,
          copy: app.copy,
          radio: () => (R.dev && R.dev.prof ? R : null),
          back: draw,
          live: () => dress(),
          drone: other,
        });
      const d = el('div');
      d.id = 'fl-set';
      $('hangar-in').replaceChildren(d);
      X.show(d);
      $('hangar').scrollTop = 0;
    }
    // from the menu, where nobody sees the drone jump: it is said where it stands now, and who stood there already goes to the start
    function toSafe() {
      const [x, y, z] = pos;
      back();
      const here = Math.hypot(pos[0] - x, pos[1] - y, pos[2] - z) < 2;
      if (here) restart();
      resume();
      big(here ? S.flAtStart : S.flAtSafe, 3200);
    }
    const sound = () => {
      const b = btn(S.snd, () => {
        $('snd').click();
        b.setAttribute('aria-pressed', $('snd').getAttribute('aria-pressed'));
      });
      b.setAttribute('aria-pressed', $('snd').getAttribute('aria-pressed'));
      return b;
    };
    function draw() {
      const box = $('hangar-in');
      box.textContent = '';
      const row = el('div', 'row'),
        H = (t) => el('h3', 'w-head', t);
      box.append(el('h2', '', on ? S.flPaused : S.flHead));
      const first = el('p');
      first.id = 'fl-lead';
      box.append(first);
      lead();
      const stat = el('p', 'fl-status');
      stat.id = 'fl-status';
      stat.setAttribute('role', 'status');
      row.append(btn(on ? S.flOn : S.flTake, () => (on ? resume() : take(null)), 'big hot'));
      if (on) {
        row.append(btn(S.flBack, toSafe), sound(), btn(S.flLand, land));
        if (app.race && app.race.near(pos[0], pos[2])) row.append(btn(S.raSit, drive));
      }
      box.append(row, stat);
      box.append(
        chips(
          S.flDrone,
          (DRONES.includes(set.drone) ? DRONES : [...DRONES, set.drone]).map((d) => [d, model(d)]),
          set.drone,
          (v) => {
            set.drone = v;
            other();
            draw();
          },
          S['fl_' + set.drone + 'P'],
        ),
      );
      const sg = el('div'),
        hw = el('div');
      sg.id = 'fl-strong';
      hw.id = 'fl-how';
      box.append(sg, hw, btn(S.fsAll, all, 'fs-all'), el('p', 'dim', S.fsAllP));
      const inv = el('div', 'fl-inv');
      inv.append(H(S.flInvite), el('p', '', S.flInviteP));
      const cb = btn(S.flLink, async () => {
        if (!group)
          group = [...crypto.getRandomValues(new Uint8Array(4))].map((n) => n.toString(16).padStart(2, '0')).join('');
        app.copy(link(), cb, S.flLink);
      });
      inv.append(cb);
      box.append(inv);
      const lists = el('div');
      lists.id = 'fl-lists';
      box.append(lists);
      how();
      tell();
    }
    // the first sentence says what is true now: whoever sent the link may have landed since then, and a lap waits for nobody
    function lead() {
      const e = $('fl-lead');
      if (!e) return;
      const t = on
        ? lap
          ? S.flLapOn
          : ''
        : !mateLink || !list
          ? S.flLead
          : list.air.some((a) => a.mate)
            ? S.flInvited
            : S.flGone + (mateAt ? ' ' + S.flGoneAt : '');
      if (e.textContent !== t) e.textContent = t;
      e.hidden = !t;
    }
    const line = (h, p, dim, ...b) => {
      const d = el('div', 'w'),
        t = el('div');
      t.append(el('h3', '', h));
      if (p) t.append(el('p', '', p));
      if (dim) t.append(el('p', 'dim', dim));
      d.append(t);
      if (b.length) {
        const r = el('div', 'fl-two');
        r.append(...b);
        d.append(r);
      }
      return d;
    };
    function tell() {
      const box = $('fl-lists');
      if (!box) return;
      box.textContent = '';
      const H = (t) => box.append(el('h3', 'w-head', t));
      if (!list) return;
      H(S.flAir);
      const air = list.air.filter((e) => !me || e.id !== me.id);
      if (!air.length) box.append(el('p', 'dim', on ? S.flAlone : S.flNobody));
      for (const e of air.slice(0, 12)) {
        const b = [btn(S.flNear, () => take({ x: e.x, z: e.z, y: e.y }))];
        const o = others.get(e.id);
        if (on && !(o && o.mate))
          b.push(
            btn(S.flCall, () => {
              call(e.id);
            }),
          );
        box.append(line(nameOf(e.name, e.no), o && o.mate ? S.flMate : '', '', ...b));
      }
      H(S.flTracks);
      if (!list.tracks.length) box.append(el('p', 'dim', S.flNoTracks));
      for (const t of list.tracks)
        box.append(
          line(
            t.name,
            S.say(t.by ? 'flTrack' : 'flTrackAll', { by: t.by, n: t.gates, m: t.way }),
            [
              t.best.length
                ? S.say('flBestOf', { name: t.best[0][0], time: time(t.best[0][1]) }) +
                  (t.best[0][2] ? ' · ' + model(t.best[0][2]) : '')
                : '',
              t.own && t.own.length ? S.say('flBestOwn', { name: t.own[0][0], time: time(t.own[0][1]) }) : '',
            ]
              .filter(Boolean)
              .join('. '),
            btn(S.flGo, () =>
              take({ x: t.x, z: t.z, m: t.m, gate: { x: t.x, y: t.y, z: t.z, turn: t.turn, size: 3 } }),
            ),
          ),
        );
      if (list.top.length) {
        H(S.flTop);
        const o = el('ol', 'fl-top');
        for (const [n, p] of list.top) o.append(el('li', '', n + ': ' + S.say('flPts', { n: p })));
        box.append(o);
      }
      box.append(el('p', 'dim fl-more', S.flCoins));
      if (!app.me || app.me.guest) box.append(el('p', 'dim fl-more', S.flGuestNote));
    }
    async function open() {
      app.alone('hangar');
      draw();
      $('hangar').hidden = false;
      $('hangar').scrollTop = 0;
      kept.join();
      const p = on ? { x: pos[0], z: pos[2] } : app.place();
      if (set.by === 'radio' && !on)
        load()
          .then(() => R.again())
          .then(
            () => how(),
            () => {},
          );
      try {
        list = await get('fly?x=' + Math.round(p.x) + '&z=' + Math.round(p.z) + (mateLink ? '&g=' + group : ''));
        lead();
        tell();
      } catch (e) {
        /* the window works without the lists */
      }
    }
    // while the window of an invitation is open: has the friend taken off or landed?
    async function mates() {
      if (!mateLink || on || $('hangar').hidden || document.hidden || !list) return;
      const p = app.place();
      try {
        const l = await get('fly?x=' + Math.round(p.x) + '&z=' + Math.round(p.z) + '&g=' + group),
          sig = (q) => q.air.map((e) => e.id + (e.mate ? '+' : '')).join();
        if (on || !list) return;
        const same = sig(l) === sig(list);
        list = l;
        lead();
        if (!same) tell();
      } catch (e) {
        /* the next time */
      }
    }
    let mateLink = false,
      mateAt = null;
    function start() {
      setInterval(mates, 4000);
      const b = $('fly');
      b.textContent = S.flBtn;
      b.onclick = () => (on ? pause() : open());
      const x = $('hangar').querySelector('.x');
      x.onclick = () => {
        if (on) resume();
        else {
          $('hangar').hidden = true;
          if (R && R.busy) R.finish(false);
        }
      };
    }
    let way = null; // the way in for goggles (goggles.js), when the page was opened from them
    // the link of a friend: /world/?fly=code&at=x-z, the place where the friend was then
    function invited() {
      const c = new URLSearchParams(location.search).get('fly');
      if (c === null) return false;
      way = window.MMGoggles({ S, F: api, el, aiButton: () => S.ai });
      if (way) {
        way.start();
        return true;
      }
      if (/^[a-z0-9]{6,12}$/.test(c)) {
        group = c;
        mateLink = true;
        const a = /^(\d{1,5})-(\d{1,5})$/.exec(new URLSearchParams(location.search).get('at') || '');
        if (a) mateAt = { x: clamp(+a[1], 4, EDGE - 4), z: clamp(+a[2], 4, EDGE - 4) };
      }
      open();
      return true;
    }
    // the window with the sticks of the radio (sticks-menu.js): a pilot in goggles has no mouse in the hand
    const stickMenu = window.MMSticksMenu({
      sticks: () => {
        const s = R && R.dev && R.dev.prof && !R.busy && set.by === 'radio' ? R.sticks() : null;
        return s && s.live ? s : null;
      },
      box: () => ($('hangar').hidden ? way && way.box() : $('hangar-in')),
      back: () => {
        if ($('fl-set')) draw();
        else if (on) resume();
        else $('hangar').hidden = true;
      },
      idle: () => on && !paused && st === 'fly' && set.by === 'radio' && !sim.armed,
      open: () => pause(),
    });
    setInterval(stickMenu.step, 45);
    start();
    addEventListener('resize', () => {
      if (on) dress();
    });
    const api = {
      get on() {
        return on;
      },
      get goal() {
        return on && !paused ? next() : null;
      },
      eye,
      radio: () => load().then(() => R),
      get fresh() {
        return !kept.any;
      },
      all,
      frame,
      live,
      open,
      invited,
      get state() {
        return {
          gl,
          st,
          P,
          cfg,
          par,
          home,
          easy,
          looks,
          paused,
          pos,
          sum,
          lap,
          coins,
          others,
          sim,
          space,
          group,
          R,
          G,
          set,
          list,
          locked,
          near: tracks(),
          arm,
          trail,
        };
      },
      take,
      land,
      pause,
      resume,
      back: () => back(),
      down,
    };
    return api;
  };
})();

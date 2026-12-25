// The way in for a pilot who sees the picture of the computer in the goggles: /world/?fly=1&from=goggles (docs/flying.md).
// The page is ready to fly: whole screen, big words, nothing over the picture. The first moved stick finds the radio, a radio that was here before
// flies at once. No AI, no account. Everything after that goes by the sticks too: with the motors off a line says how to open the menu, and after the
// flight stands a window with "fly again" and one sentence about what one's own AI could do here.
//
//   const V = window.MMGoggles({ S, F, el, aiButton })   null when the page was opened in another way
//   F: the flight (fly.js)      aiButton(): the words on the button that connects an AI
//   V.start()      V.box()   the window that the sticks may walk through now, or null
(function () {
  'use strict';
  const LOOK_MS = 300,
    HOLD_MS = 1200,
    AWAKE_MS = 8000,
    LANDED_MS = 1500,
    SAY_MS = 12000;
  const FIRST = 'cine'; // the calm drone for whoever has never chosen one: the first push of the throttle must not end in the haze

  window.MMGoggles = function ({ S, F, el, aiButton }) {
    if (new URLSearchParams(location.search).get('from') !== 'goggles') return null;
    let R = null,
      looking = false,
      heldAt = 0,
      before = 0,
      airMs = 0,
      stoodAt = 0,
      told = false,
      flew = false,
      closed = false;
    const hangar = document.getElementById('hangar');
    const button = (text, press, cls) => {
      const b = el('button', cls || '', text);
      b.type = 'button';
      b.onclick = press;
      return b;
    };

    // before the flight: the words, and the setup of a radio that nobody has seen yet
    const panel = el('div'),
      words = el('div'),
      wizard = el('div', 'fl-wiz'),
      end = el('div', 'gg-end'),
      note = el('p', 'gg-note');
    panel.id = 'gg';
    note.setAttribute('role', 'status');
    words.append(
      el('h1', '', S.ggHead),
      el('p', '', S.ggLead),
      el('p', 'gg-more', S.ggKeys),
      el('p', 'gg-more', S.ggUsb),
    );
    panel.append(words, wizard, end, note);
    // during the flight, over the picture: one sentence after the first landing, and how to open the menu while the motors stand
    const line = el('div'),
      after = el('p'),
      menu = el('p', 'gg-menu', S.ggOpen);
    line.id = 'gg-say';
    line.setAttribute('role', 'status');
    line.append(after, menu);
    after.hidden = menu.hidden = true;

    const say = (t) => {
      note.textContent = t;
    };
    const only = (part) => {
      for (const e of [words, wizard, end]) e.hidden = e !== part;
    };
    const ai = () => S.say('ggAfter', { button: aiButton() });

    // a browser gives the whole screen only after a key or a press; the button in the other program opens the window that way at once
    function whole() {
      if (document.fullscreenElement || !document.documentElement.requestFullscreen) return;
      document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    }
    function key(e) {
      whole();
      if (F.on || panel.hidden || !R || R.busy) return;
      if (e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        fly(flew ? F.state.set.by : 'keys');
      }
      if (flew) return;
      if (e.code === 'Enter' || e.code === 'KeyU') {
        e.preventDefault();
        R.cable(say);
      }
      if (e.code === 'KeyD') {
        e.preventDefault();
        R.dji(say);
      }
    }
    async function fly(by) {
      F.state.set.by = by;
      say(S.flWait);
      await F.take(null);
      say(F.on ? '' : S.lost);
      panel.hidden = F.on;
    }

    const pads = () => (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter(Boolean);
    const moved = () => pads().some((p) => p.axes.some((v) => Math.abs(v) > 0.5) || p.buttons.some((b) => b.pressed));
    // before the first flight: is there a radio, does it have to be set up, may it fly
    async function find() {
      if (looking || flew || F.on || panel.hidden) return;
      looking = true;
      try {
        if (R.busy) return ask();
        only(words);
        if (R.dev && R.dev.prof) await fly('radio');
        else if (!(await R.again()) && !R.busy && moved()) await R.gamepad(say);
      } finally {
        looking = false;
      }
    }
    // the setup goes on by the sticks alone, and roll held to the right is the yes at its end
    function ask() {
      if (wizard.hidden || !wizard.isConnected) {
        only(wizard);
        say('');
        R.show(wizard, () => {});
      }
      const w = R.wiz && R.wiz.state;
      if (!w || w.id !== 'check' || !w.can.fly) {
        heldAt = 0;
        return;
      }
      if (R.known) {
        R.finish(true);
        return;
      }
      if (!wizard.querySelector('.gg-hold')) wizard.prepend(el('p', 'gg-hold', S.ggHold));
      if (!(w.mapped.roll > 0.8)) heldAt = 0;
      else if (!heldAt) heldAt = performance.now();
      else if (performance.now() - heldAt > HOLD_MS) {
        heldAt = 0;
        R.finish(true);
      }
    }

    // during the flight
    function watch() {
      const now = performance.now(),
        dt = Math.min(500, now - before),
        { sim, st, paused, set } = F.state;
      before = now;
      if (!F.on) return;
      if (!flew || closed) {
        flew = true;
        closed = false;
      }
      menu.hidden = !(st === 'fly' && !paused && set.by === 'radio' && sim && !sim.armed);
      if (st !== 'fly' || !sim) return;
      if (sim.armed) {
        airMs += dt;
        stoodAt = 0;
        return;
      }
      if (told || airMs < AWAKE_MS || sim.crashed) {
        stoodAt = 0;
        return;
      }
      if (!stoodAt) {
        stoodAt = now;
        return;
      }
      if (now - stoodAt < LANDED_MS) return;
      told = true;
      after.textContent = ai();
      after.hidden = false;
      setTimeout(() => {
        after.hidden = true;
      }, SAY_MS);
    }

    // after the flight: nobody is left before a page that waits for a mouse
    function over() {
      if (!flew || F.on || closed) return;
      if (!hangar.hidden) {
        panel.hidden = true;
        return;
      }
      if (!panel.hidden && !end.hidden) return;
      const s = Math.round(airMs / 1000),
        time = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      const row = el('div', 'row');
      row.append(
        button(S.ggMore, () => fly(F.state.set.by), 'big hot'),
        button(S.ggSet, () => F.open()),
        button(S.ggOut, () => {
          closed = true;
          panel.hidden = true;
        }),
      );
      end.replaceChildren(
        el('h1', '', S.ggEnd),
        el('p', '', S.say('ggTime', { time })),
        row,
        el('p', 'gg-more', S.ggWalk),
        el('p', 'gg-ai', ai()),
      );
      airMs = 0;
      told = true;
      after.hidden = true;
      say('');
      only(end);
      panel.hidden = false;
    }

    async function start() {
      document.body.classList.add('goggles');
      document.body.append(panel);
      document.getElementById('fly-ui').append(line);
      document.getElementById('hangar-in').dataset.walk = S.ggWalk;
      only(words);
      addEventListener('keydown', key, true);
      addEventListener('pointerdown', whole, true);
      try {
        R = await F.radio();
      } catch (e) {
        say(S.lost);
        return;
      }
      if (F.fresh) F.state.set.drone = FIRST;
      setInterval(() => {
        find();
        watch();
        over();
      }, LOOK_MS);
    }
    return { start, box: () => (!panel.hidden && !end.hidden ? end : null) };
  };
})();

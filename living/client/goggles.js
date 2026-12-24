// The way in for a pilot who sees the picture of the computer in the goggles: /world/?fly=1&from=goggles (docs/flying.md).
// The page is ready to fly: whole screen, big words, nothing over the picture. The first moved stick finds the radio, a radio that was here before
// flies at once. No AI, no account. After the first landing one sentence says what one's own AI could do here.
//
//   const V = window.MMGoggles({ S, F, el, aiButton })   null when the page was opened in another way.     V.start()
//   F: the flight (fly.js)      aiButton(): the words on the button that connects an AI
(function () {
  'use strict';
  const LOOK_MS = 300, HOLD_MS = 1200, AWAKE_MS = 8000, LANDED_MS = 1500, SAY_MS = 12000;

  window.MMGoggles = function ({ S, F, el, aiButton }) {
    if (new URLSearchParams(location.search).get('from') !== 'goggles') return null;
    let R = null, looking = false, heldAt = 0, airMs = 0, stoodAt = 0, told = false, before = 0;
    const panel = el('div'), wizard = el('div', 'fl-wiz'), words = el('div'), note = el('p', 'gg-note'), after = el('p');
    panel.id = 'gg'; after.id = 'gg-say'; after.hidden = true; after.setAttribute('role', 'status'); note.setAttribute('role', 'status');
    words.append(el('h1', '', S.ggHead), el('p', '', S.ggLead), el('p', 'gg-more', S.ggKeys), el('p', 'gg-more', S.ggUsb), note);
    panel.append(words, wizard);
    const say = (t) => { note.textContent = t; };

    // a browser gives the whole screen only after a key or a press; the button in the other program opens the window that way at once
    function whole() {
      if (document.fullscreenElement || !document.documentElement.requestFullscreen) return;
      document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    }
    function key(e) {
      whole();
      if (F.on || panel.hidden || !R || R.busy) return;
      if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); fly('keys'); }
      if (e.code === 'Enter' || e.code === 'KeyU') { e.preventDefault(); R.cable(say); }
      if (e.code === 'KeyD') { e.preventDefault(); R.dji(say); }
    }
    async function fly(by) {
      const { set } = F.state;
      set.by = by; say(S.flWait); await F.take(null);
      panel.hidden = F.on;
    }

    const pads = () => (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter(Boolean);
    const moved = () => pads().some((p) => p.axes.some((v) => Math.abs(v) > .5) || p.buttons.some((b) => b.pressed));
    // before the flight: is there a radio, does it have to be set up, may it fly
    async function find() {
      if (looking || F.on || panel.hidden) return;
      looking = true;
      try {
        if (R.busy) return ask();
        wizard.hidden = true; words.hidden = false;
        if (R.dev && R.dev.prof) await fly('radio');
        else if (!(await R.again()) && !R.busy && moved()) await R.gamepad(say);
      } finally { looking = false; }
    }
    // the setup of a radio nobody has seen yet: it goes on by the sticks alone, and roll held to the right is the yes at its end
    function ask() {
      if (wizard.hidden || !wizard.isConnected) { wizard.hidden = false; words.hidden = true; R.show(wizard, () => {}); }
      const w = R.wiz && R.wiz.state;
      if (!w || w.id !== 'check' || !w.can.fly) { heldAt = 0; return; }
      if (R.known) { R.finish(true); return; }
      if (!wizard.querySelector('.gg-hold')) wizard.prepend(el('p', 'gg-hold', S.ggHold));
      if (!(w.mapped.roll > .8)) heldAt = 0; else if (!heldAt) heldAt = performance.now(); else if (performance.now() - heldAt > HOLD_MS) { heldAt = 0; R.finish(true); }
    }
    // after the first flight that was one: the drone stands, the motors are off
    function landed() {
      const { sim, st } = F.state, now = performance.now(), dt = Math.min(500, now - before);
      before = now;
      if (told || !F.on || st !== 'fly' || !sim) return;
      if (sim.armed) { airMs += dt; stoodAt = 0; return; }
      if (airMs < AWAKE_MS || sim.crashed) { stoodAt = 0; return; }
      if (!stoodAt) { stoodAt = now; return; }
      if (now - stoodAt < LANDED_MS) return;
      told = true; after.textContent = S.say('ggAfter', { button: aiButton() }); after.hidden = false;
      setTimeout(() => { after.hidden = true; }, SAY_MS);
    }

    async function start() {
      document.body.classList.add('goggles'); document.body.append(panel, after);
      addEventListener('keydown', key, true); addEventListener('pointerdown', whole, true);
      try { R = await F.radio(); } catch (e) { say(S.lost); return; }
      setInterval(() => { find(); landed(); }, LOOK_MS);
    }
    return { start };
  };
})();

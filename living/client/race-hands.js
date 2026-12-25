// The hands: keys, a gamepad, the radio of a drone, two thumbs. All of them end in the same few numbers, u.
import { reset } from './race-drive.js';
import { again } from './race-net.js';
import { pl } from './race-places.js';
import { land, pause, resume, toDrone } from './race-seat.js';
import { $, app, btn, clamp, el, race, ui } from './race-state.js';
import * as W from './ribbon.js';
import { MMSticksMenu } from './sticks-menu.js';

const down = new Set(),
  has = (...l) => l.some((k) => down.has(k)),
  u = { gas: 0, brake: 0, steer: 0, slide: 0, lift: 0 };
let rad = null;
let padAt = 0;
let hot = '';
let wheel;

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
        if (race.on) race.by = 'radio';
      }),
    )
    .catch(() => {});
}

// the switches of the radio do here what they do in the air; false: it is not our turn, somebody else is driving or flying
function wire(r) {
  const mine = (f) => () => {
      if (!race.on) return false;
      f();
      return true;
    },
    home = mine(() => {
      if (race.st === 'end') again();
      else if (!race.paused) reset();
    });
  r.on('back', home);
  r.on('start', home);
  r.on(
    'pause',
    mine(() => {
      if (race.paused) resume();
      else pause();
    }),
  );
  r.on(
    'sound',
    mine(() => $('snd').click()),
  );
}
// the windows of a race with the sticks of the radio, as in the flight (sticks-menu.js): up, down, right is yes, left is back
let stickMenu;
// the keys a pilot chose for the drone drive the car as well; the arrows always do
let his;
const mykey = (name, code) => (rad ? rad.key(name) : (his.keys || {})[name]) || code;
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
  if (k.gas || k.brake || k.steer || k.lift) race.by = 'keys';
  const p = pad();
  if (p) {
    const b = (i) => (p.buttons[i] ? p.buttons[i].value : 0),
      s = dead(p.axes[0], 0.1) || b(15) - b(14),
      gas = Math.max(b(7), b(0)),
      brake = b(6);
    if (Math.abs(s) > 0.2 || gas > 0.2 || brake > 0.2) race.by = 'pad';
    if (race.by === 'pad') {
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
      if (race.paused) resume();
      else pause();
    }
    if (now > padAt && race.st === 'end' && now - race.finAt > 1500 && b(0) > 0.5) {
      padAt = now + 900;
      again();
    }
  }
  // the radio of a drone: the right stick steers and gives gas, the throttle is gas as well. Whatever the hands know works
  if (rad && rad.dev) {
    rad.step(now);
    const h = rad.sticks(),
      w = W.sticks(h);
    if (h.live && (Math.abs(w.steer) > 0.25 || w.gas > 0.3 || w.brake > 0.3)) race.by = 'radio';
    if (race.by === 'radio' && h.live) {
      Object.assign(k, w);
      if (rise) {
        k.lift = -dead(h.pitch);
        k.brake = 0;
      }
      soft = false;
    }
  }
  if (race.by === 'touch') {
    k.brake = hot === 'brake' ? 1 : 0;
    k.gas = k.brake ? 0 : 1;
    k.slide = hot === 'slide' ? 1 : 0;
    k.steer = Math.sign(wheel.x) * Math.pow(Math.abs(wheel.x), 1.25);
    k.lift = rise ? -wheel.y : 0;
    soft = false;
  }
  if (rise) k.gas = k.brake ? 0 : 1;
  u.lift = soft ? clamp(u.lift + clamp(k.lift - u.lift, -dt * 8, dt * 8), -1, 1) : k.lift;
  race.held = soft
    ? clamp(
        race.held +
          clamp(
            k.steer - race.held,
            -dt * (k.steer * race.held > 0 || !race.held ? 6 : 11),
            dt * (k.steer * race.held > 0 || !race.held ? 6 : 11),
          ),
        -1,
        1,
      )
    : k.steer;
  if (k.gas > 0.5 && !race.gasAt && !rise) race.gasAt = now;
  if (k.gas <= 0.5) race.gasAt = 0;
  u.gas = k.gas;
  u.brake = k.brake;
  u.slide = k.slide;
  u.steer = race.held;
  ui.classList.toggle('touch', race.by === 'touch');
}
// the left thumb steers from wherever it came down; the right one has the brake and the drift
function thumb() {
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
}
const pedal = (id, what, text) => {
  const b = btn(text, null, 'rc-pedal');
  b.id = id;
  let who = null;
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    race.by = 'touch';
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

function readyHands() {
  stickMenu = MMSticksMenu({
    sticks: () => {
      const s = race.on && race.by === 'radio' && rad && rad.dev && !rad.busy ? rad.sticks() : null;
      return s && s.live ? s : null;
    },
    box: () => ($('rc-panel').hidden ? null : $('rc-panel')),
    back: () => {
      if (race.paused) resume();
    },
    idle: () => false,
    open: () => {},
  });
  setInterval(stickMenu.step, 45);
  his = app.fly.state.set;
  addEventListener(
    'keydown',
    (e) => {
      if (!race.on || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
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
        if (race.st === 'end') land();
        else if (race.paused) resume();
        else pause();
        return;
      }
      if (race.st === 'end' && e.code === 'Enter') {
        again();
        return;
      }
      if (race.paused) {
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
      if (!race.on) return;
      down.delete(e.code);
      if (!$('rc-panel').contains(document.activeElement)) e.stopImmediatePropagation();
    },
    true,
  );
  addEventListener('blur', () => down.clear());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  wheel = thumb();
  ui.addEventListener('contextmenu', (e) => e.preventDefault());
  ui.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, #rc-panel')) return;
    if (e.pointerType === 'mouse') return;
    e.preventDefault();
    race.by = 'touch';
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
}

export { down, pedal, radio, readyHands, u, wheel, wish };

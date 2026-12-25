// The hands of the pilot: keys, mouse and fingers become wishes (forward, strafe, turn, lift); keys and switches of the radio become actions.
import { back, on, pause, paused, restart, resume, st } from './cockpit.js';
import { P, R, keep } from './engine.js';
import { big, cfg, dress, drive, stickL, stickR } from './instruments.js';
import { nod, turn } from './mark.js';
import { offered, steer } from './padoffer.js';
import { accept, callNear } from './pilots.js';
import { sticks as wheel } from './ribbon.js';
import { down, el, seat, set, ui } from './seat.js';
import { $ } from './state.js';
import { WORDS as S } from './words.js';

const has = (...l) => l.some((c) => down.has(c)),
  ax = (a, b) => (a ? 1 : 0) - (b ? 1 : 0);

const acts = new Set(), // the free actions of the vehicle that a finger holds down
  taps = new Set(); // and those pressed since the last picture: a click may be over before the next one

let locked = false,
  refused = false, // some pages may not catch the mouse: one inside another page, a small browser of an app
  held = null;

const lock = () => {
    try {
      const p = ui.requestPointerLock && ui.requestPointerLock();
      if (p && p.catch) p.catch(() => (refused = true));
    } catch (e) {
      refused = true; // then the mouse looks around while a button is held
    }
  },
  unlock = () => {
    if (document.pointerLockElement) document.exitPointerLock();
  };
document.addEventListener('pointerlockchange', () => {
  const l = document.pointerLockElement === ui;
  if (locked && !l && on && !paused) pause();
  locked = l;
  if (l) refused = false;
});

const look = (dx, dy) => {
  const r = seat.ride;
  if (r && r.aim && !paused && st === 'fly') r.aim(dx, dy);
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
    held = [e.clientX, e.clientY];
    ui.setPointerCapture(e.pointerId);
    lock();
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

const wish = () =>
  set.by === 'touch'
    ? byThumbs()
    : {
        forward: ax(has(P.key('fwd'), 'ArrowUp'), has(P.key('back'), 'ArrowDown')),
        strafe: ax(has(P.key('right')), has(P.key('left'))),
        turn: ax(has(P.key('tr'), 'ArrowRight'), has(P.key('tl'), 'ArrowLeft')),
        lift: ax(has(P.key('up')), has(P.key('down'), P.key('down') === 'ShiftLeft' ? 'ShiftRight' : '')),
      };

const dead = (v, d) => (Math.abs(v) < d ? 0 : (Math.sign(v) * (Math.abs(v) - d)) / (1 - d));

// a radio in what is no drone (the table in docs/cockpit.md, section 2). On wheels and on water it is the same function as in a race, so that
// a car answers alike there and here
function bySticks(h, kind) {
  if (!h.live) return { forward: 0, strafe: 0, turn: 0, lift: 0 };
  if (kind === 'space')
    return {
      forward: dead(h.pitch, 0.08),
      strafe: dead(h.roll, 0.08),
      turn: dead(h.yaw, 0.08),
      lift: dead(h.throttle, 0.15),
    };
  const { gas, brake, steer, slide } = wheel(h);
  return { forward: gas - brake, strafe: 0, turn: steer, lift: 0, slide };
}

// what the vehicle is told for this picture (docs/cockpit.md, section 2). On wheels and on water the key that climbs is the hand brake
function hands(now, ride) {
  let k;
  if (set.by === 'radio') {
    R.step(now);
    k = bySticks(R.sticks(ride.kind), ride.sim ? 'space' : ride.kind);
    if (ride.sim) k.raw = R.forDrone(ride);
  } else k = wish();
  k.hold = seat.hold ? 1 : 0; // its own program holds it where it is: an anchor
  const by = set.by === 'radio',
    slide = k.slide || k.lift > 0 || (by && R.held('slide'));
  k.slide = (ride.kind === 'ground' || ride.kind === 'water') && slide ? 1 : 0;
  k.a = has('Digit1') || acts.has(0) || taps.has(0) || (by && R.held('act.a')) ? 1 : 0;
  k.b = has('Digit2') || acts.has(1) || taps.has(1) || (by && R.held('act.b')) ? 1 : 0;
  taps.clear();
  return k;
}

// Does the throttle stick spring back to the middle, or is its lowest place no throttle? The game finds out by itself, and this key is for the pilot
// who knows better. It holds for the next start: in the air the stick never changes its work
function spring() {
  if (set.by !== 'radio' || !seat.ride.sim) return;
  if (R.armed) return big(S.flThrAir, 4000);
  const zero = R.centred();
  P.put('input.throttleStyle', zero ? 'zero' : 'centred');
  R.tuned();
  keep();
  big(zero ? S.flThrZero : S.flThrMid, 4000);
}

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
      seat.bare = !seat.bare;
      dress();
    }),
  );
  R.on(
    'view',
    fl(() => {
      seat.behind = !seat.behind;
    }),
  );
  R.on(
    'sound',
    fl(() => $('snd').click()),
  );
  R.on('mode.next', fl(turn));
  R.on('throttle', fl(spring));
  for (const n of ['tilt.up', 'tilt.down']) R.on(n, fl(nod.bind(null, n)));
  R.on('pause', () => {
    if (!on) return false;
    if (paused) {
      if (!R.busy) resume();
    } else pause();
  });
}

// what a key of the pilot does, by its name in the settings. With a radio nobody flies with the arrows: there they tilt the camera
const DEED = {
    home: 'back',
    start: 'start',
    view: 'view',
    hud: 'hud',
    mode: 'mode.next',
    camUp: 'tilt.up',
    camDown: 'tilt.down',
    throttle: 'throttle',
    sound: 'sound',
  },
  ARROW = { ArrowUp: 'tilt.up', ArrowDown: 'tilt.down' };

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
    const act = P.action(e.code),
      deed = DEED[act] || (set.by === 'radio' && ARROW[e.code]);
    if (act || /^(Key|Arrow|Space|Shift|Escape|Tab)/.test(e.code)) e.preventDefault();
    if (e.repeat) return;
    down.add(e.code);
    if (e.code === 'Digit1' || e.code === 'Digit2') taps.add(+e.code.slice(5) - 1);
    if (e.code === 'Escape') pause();
    else if (act === 'pause') R.act('pause');
    else if (deed) R.act(deed);
    else if (e.code === 'KeyF') {
      if (!accept()) drive();
    } else if (e.code === 'Enter' && offered(performance.now())) steer();
    else if (e.code === 'KeyG') callNear();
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

export { acts, hands, lock, locked, refused, taps, thumb, unlock, wire };

// The hands of the pilot: keys, mouse and fingers become wishes (forward, strafe, turn, lift); keys and switches of the radio become actions.
import { back, on, pause, paused, restart, resume, st } from './cockpit.js';
import { easy } from './drone.js';
import { G, P, R, keep } from './engine.js';
import { cfg, dress, drive, stickL, stickR } from './instruments.js';
import { accept, callNear } from './pilots.js';
import { down, el, seat, set, ui } from './seat.js';
import { $ } from './state.js';

const has = (...l) => l.some((c) => down.has(c)),
  ax = (a, b) => (a ? 1 : 0) - (b ? 1 : 0);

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

export { lock, locked, thumb, unlock, wire, wish };

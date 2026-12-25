// Walking and flying. On foot: W A S D or the arrows, the mouse (click first), one finger to walk and one to look. In the air (key F, or the first button of
// a gamepad): the two sticks of a drone, left up and down and turn, right to the sides and ahead.
const keys = new Set(),
  look = { yaw: 1.72, pitch: 0.06 }, // the first look: along the houses and over the water
  v = [0, 0, 0],
  EYE = 1.6;
let flying = false,
  pressed = false,
  hand = null; // a finger that walks: where it began and where it is
const fingers = new Map();

export const isFlying = () => flying;
export const toggle = () => (flying = !flying);

export function listen(canvas) {
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyF' && !e.repeat) toggle();
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  const turn = (dx, dy, k) => {
    look.yaw -= dx * k;
    look.pitch = Math.max(-1.5, Math.min(1.5, look.pitch - dy * k));
  };
  canvas.addEventListener('click', () => canvas.requestPointerLock && canvas.requestPointerLock()?.catch?.(() => {}));
  addEventListener('mousemove', (e) => document.pointerLockElement === canvas && turn(e.movementX, e.movementY, 0.0022));
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (e.clientX < innerWidth / 2 && !hand) hand = { id: e.pointerId, from: [e.clientX, e.clientY], to: [0, 0] };
  });
  addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    if (hand && hand.id === e.pointerId) hand.to = [e.clientX - hand.from[0], e.clientY - hand.from[1]];
    else turn(e.clientX - f[0], e.clientY - f[1], 0.005);
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
  });
  for (const k of ['pointerup', 'pointercancel'])
    addEventListener(k, (e) => {
      fingers.delete(e.pointerId);
      if (hand && hand.id === e.pointerId) hand = null;
    });
}
const down = (...l) => (l.some((k) => keys.has(k)) ? 1 : 0),
  dead = (n) => (Math.abs(n || 0) < 0.12 ? 0 : n);

// what the hands say now: ahead, to the right, up, turn to the right, from -1 to 1
function hands(dt) {
  const h = {
    ahead: down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown'),
    side: down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'),
    up: down('Space', 'KeyE') - down('ShiftLeft', 'KeyQ'),
    turn: 0,
  };
  if (hand) {
    h.side += Math.max(-1, Math.min(1, hand.to[0] / 60));
    h.ahead -= Math.max(-1, Math.min(1, hand.to[1] / 60));
  }
  const pad = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find((p) => p && p.mapping === 'standard');
  if (pad) {
    const on = pad.buttons[0].pressed;
    if (on && !pressed) toggle();
    pressed = on;
    const [lx, ly, rx, ry] = pad.axes.map(dead);
    if (flying) {
      h.turn += lx;
      h.up -= ly;
      h.side += rx;
      h.ahead -= ry;
    } else {
      h.side += lx;
      h.ahead -= ly;
      h.turn += rx;
      look.pitch = Math.max(-1.5, Math.min(1.5, look.pitch - ry * dt * 1.6));
    }
  }
  return h;
}
// at: [x, y, z] of the eye, changed in place. free(x, z, y): may somebody be there?
export function step(dt, at, free) {
  const h = hands(dt),
    top = flying ? 14 : keys.has('ShiftLeft') ? 6 : 3.4,
    long = Math.max(1, Math.hypot(h.ahead, h.side)),
    s = Math.sin(look.yaw),
    c = Math.cos(look.yaw),
    want = [((h.side * c - h.ahead * s) / long) * top, flying ? h.up * 6 : 0, ((-h.side * s - h.ahead * c) / long) * top],
    soft = 1 - Math.exp(-dt * (flying ? 2.2 : 12)); // a drone glides, a person stops
  look.yaw -= h.turn * dt * 2;
  for (let i = 0; i < 3; i++) v[i] += (want[i] - v[i]) * soft;
  if (free(at[0] + v[0] * dt, at[2], at[1])) at[0] += v[0] * dt;
  else v[0] = 0;
  if (free(at[0], at[2] + v[2] * dt, at[1])) at[2] += v[2] * dt;
  else v[2] = 0;
  if (flying) at[1] = Math.max(0.4, Math.min(120, at[1] + v[1] * dt));
  else at[1] += (EYE - at[1]) * Math.min(1, dt * 6);
  // a drone leans into its way
  return { yaw: look.yaw, pitch: look.pitch, roll: flying ? (v[0] * c - v[2] * s) * -0.018 : 0 };
}

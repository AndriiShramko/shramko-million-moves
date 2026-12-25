// What the buttons of a driven thing show at once (`ride.show`, server/vehicle.js): shots, an explosion, smoke. The program of the thing hears the button a
// moment later and says what was hit; nobody has to wait for the server to see their own shot. And the nose of a drone, as its pilot sees it.
import { blast, hit, smoke } from './fumes.js';
import { scene } from './scene.js';
import { eye, pos, seat } from './seat.js';
import { body } from './shapes.js';
import { burst } from './show.js';
import { AC, sndOn } from './sound.js';
import { A } from './state.js';
import { styled } from './style.js';
import { THREE as T } from './three.js';

const EVERY = 75, // milliseconds between two shots
  FAST = 260, // metres in a second
  REACH = 240,
  MOST = 48;
const shots = Array.from({ length: MOST }, () => ({ l: 0, p: new T.Vector3(), v: new T.Vector3() })),
  O = new T.Object3D(),
  W = new T.Vector3(),
  U = new T.Vector3();
let lines = null,
  next = 0,
  shotAt = 0,
  was = [0, 0],
  lastAt = 0;

// noise that dies away: a shot, an explosion
let hiss = null;
function bang(l, from, to, loud) {
  if (!sndOn || !AC) return;
  if (!hiss) {
    hiss = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = AC.createBufferSource(),
    f = AC.createBiquadFilter(),
    g = AC.createGain(),
    t = AC.currentTime;
  s.buffer = hiss;
  f.type = 'lowpass';
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + l);
  g.gain.setValueAtTime(loud, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + l);
  s.connect(f);
  f.connect(g);
  g.connect(AC.destination);
  s.start(t, Math.random());
  s.stop(t + l);
}
// how far a shot goes: to a wall, or to a thing that moves
function reach(p, v) {
  let d = seat.place.solid.ray(p.x, p.y, p.z, v.x, v.y, v.z, 0.05, REACH);
  for (const a of A.values()) {
    if (!a.g.visible || hidden(a) || (seat.like && a.id === seat.like.thing)) continue;
    U.copy(a.g.position).sub(p);
    U.y += a.tall * a.size * 0.4;
    const t = U.dot(v);
    if (t > 0 && t < d && U.addScaledVector(v, -t).length() < Math.max(0.6, a.r * 0.6)) d = t;
  }
  return d;
}
function shoot() {
  if (!lines) {
    lines = new T.InstancedMesh(
      new T.CylinderGeometry(0.035, 0.035, 7, 5).rotateX(Math.PI / 2),
      new T.MeshBasicMaterial({ color: new T.Color(6, 3.2, 1) }),
      MOST,
    );
    lines.frustumCulled = false;
    lines.userData.air = lines.userData.thin = true;
    scene.add(lines);
  }
  const s = shots[next++ % MOST];
  eye.getWorldDirection(s.v);
  s.v.x += (Math.random() - 0.5) * 0.005;
  s.v.y += (Math.random() - 0.5) * 0.005;
  s.v.z += (Math.random() - 0.5) * 0.005;
  s.v.normalize();
  s.p.copy(eye.position).add(W.set(next % 2 ? 0.3 : -0.3, -0.3, 0).applyQuaternion(eye.quaternion));
  s.far = reach(s.p, s.v);
  s.p.addScaledVector(s.v, 4);
  s.l = Math.max(0.01, (s.far - 4) / FAST);
  bang(0.09, 5200, 700, 0.18);
}
function fly(dt) {
  if (!lines) return;
  shots.forEach((s, i) => {
    const on = s.l > 0;
    if (on) {
      s.l -= dt;
      s.p.addScaledVector(s.v, FAST * dt);
      if (s.l <= 0 && s.far < REACH - 1) {
        W.copy(s.p).addScaledVector(s.v, FAST * s.l - 0.3);
        if (styled()) hit(W.x, W.y, W.z);
        else burst(W.x, W.y, W.z, '#ffd080', 3, 2, 2);
      }
    }
    O.position.copy(s.p);
    if (s.l <= 0) O.position.y = -99;
    else O.lookAt(U.copy(s.p).add(s.v));
    O.updateMatrix();
    lines.setMatrixAt(i, O.matrix);
  });
  lines.instanceMatrix.needsUpdate = true;
}
const boom = () => {
  if (styled()) blast(pos[0], pos[1], pos[2], 1.2);
  else burst(pos[0], pos[1], pos[2], ['#ffb13d', '#ff6b35', '#5b5b63'], 40, 6, 6);
  bang(1.6, 900, 45, 0.5);
};
// a pose that lies wholly under the ground: the thing is not there now
const hidden = (a) => !!a.d.poses[a.pose] && a.d.poses[a.pose].every((b) => b[1] + b[4] < 0);
// what flies and carries `boom` goes off by itself when it touches a thing that moves
function touches() {
  for (const a of A.values()) {
    if (!a.d.walks || !a.g.visible || hidden(a) || a.id === seat.like.thing) continue;
    U.copy(a.g.position);
    U.y += a.tall * 0.5;
    if (Math.abs(U.y - pos[1]) < a.tall * 0.5 + 0.6 && Math.hypot(U.x - pos[0], U.z - pos[2]) < a.r * 0.5 + 0.5)
      return true;
  }
  return false;
}
// once for every picture of a drive. show: the words of the two buttons, h: the hands. True: it went off
function shown(show, h, now) {
  fly(Math.min(0.1, (now - lastAt) / 1000));
  lastAt = now;
  let gone = false;
  if (seat.like && show.includes('boom') && touches()) {
    seat.press[show.indexOf('boom')] = 1; // its program hears it as the button
    boom();
    gone = true;
  }
  const down = [h.a, h.b];
  show.forEach((k, i) => {
    const pressed = down[i] && !was[i];
    if (k === 'shots' && down[i] && now - shotAt > EVERY) {
      shotAt = now;
      shoot();
    } else if (k === 'boom' && pressed && !gone) {
      boom();
      gone = true;
    } else if (k === 'smoke' && pressed && styled()) smoke(pos[0], pos[1], pos[2], 3);
  });
  was = down;
  return gone;
}

// the pose `inside` of a thing is what its pilot sees of it. It is fixed to the lens, as on a real drone
let front = null,
  of = 0;
const BACK = new T.Quaternion(0, 1, 0, 0);
function nose(id) {
  if (!id !== !of || id !== of) {
    if (front) scene.remove(front);
    front = null;
    of = id || 0;
    const a = id && A.get(id);
    if (id && !a) of = 0;
    if (a && a.d.poses.inside) scene.add((front = body(a.d.poses.inside)));
  }
  if (!front) return;
  front.position.copy(eye.position);
  front.quaternion.copy(eye.quaternion).multiply(BACK);
  for (const m of front.userData.mv)
    if (m.userData.k === 'roll') m.rotation.z += 1.9;
    else if (m.userData.k === 'spin') m.rotation.y += 1.9;
}

export { nose, shown };

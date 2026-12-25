// The page of splat-page.js: one real place, some solid things of ours in it, and a drone that hits the walls. Read there how to open it.
import { One } from './scan-one.js';
import { Space } from './solid.js';
import { THREE as T } from './three.js';

const Q = new URLSearchParams(location.search),
  num = (k, v) => (Q.has(k) ? Number(Q.get(k)) : v),
  canvas = document.getElementById('c'),
  gl = new T.WebGLRenderer({ canvas, antialias: false }),
  scene = new T.Scene(),
  eye = new T.PerspectiveCamera(num('fov', 75), 1, 0.1, 900),
  keys = new Set(),
  space = new Space(),
  marks = new T.Group();
scene.background = new T.Color(0x203040);
scene.add(marks, new T.HemisphereLight(0xffffff, 0x888888, 1));
let turn = 0,
  tip = 0,
  why = '',
  last = 0,
  drag = null;
const at = {
  x: num('x', 100),
  y: num('y', 0),
  z: num('z', 50),
  turn: (num('turn', 40) * Math.PI) / 180,
  scale: num('size', 1),
};

// red posts on the ground, 3 to 24 steps ahead: a wall of the scan must hide what is behind it, and the ground must meet their feet
function posts() {
  const [x, z, deg] = one.grid.start,
    a = (deg * Math.PI) / 180;
  for (const far of [3, 6, 12, 24]) {
    const X = x + Math.sin(a) * far + Math.cos(a),
      Z = z - Math.cos(a) * far + Math.sin(a),
      m = new T.Mesh(new T.BoxGeometry(0.5, 2, 0.5), new T.MeshLambertMaterial({ color: 0xff2020 }));
    m.position.set(X, one.low(X, Z) + 0.3 + 1, Z);
    marks.add(m);
  }
  eye.position.set(x, one.low(x, z) + 2, z);
  turn = -a;
  if (Q.has('high')) {
    eye.position.y += num('high', 40);
    tip = -0.7;
  }
}
// the boxes that a drone feels, drawn as lines
function cages() {
  const l = [];
  one.walls.each(eye.position.x, eye.position.y, eye.position.z, 14, (b) => l.push(b));
  const g = new T.InstancedMesh(
      new T.BoxGeometry(1, 1, 1),
      new T.MeshBasicMaterial({ color: 0x00ff66, wireframe: true }),
      l.length,
    ),
    m = new T.Matrix4();
  l.forEach((b, i) => {
    m.makeRotationY(Math.atan2(b.s, b.c))
      .scale(new T.Vector3(b.w * 2, b.h * 2, b.d * 2))
      .setPosition(b.x, b.y, b.z);
    g.setMatrixAt(i, m);
  });
  marks.add(g);
}
const one = (window.one = new One({
  gl,
  id: Q.get('id') || '0230d903',
  at,
  most: num('most', 500000),
  mb: num('mb', 250),
  told: (what, w, more) => {
    if (what === 'shut') why = w + ' ' + (more || '');
    if (what === 'open') scene.add(one.splats.root);
    if (what === 'walls' && one.grid) {
      space.rock = one.walls;
      space.ground = one.low;
      posts();
      if (Q.has('cages')) cages();
    }
  },
}));
addEventListener('keydown', (e) => keys.add(e.code));
addEventListener('keyup', (e) => keys.delete(e.code));
canvas.onpointerdown = (e) => (drag = [e.clientX, e.clientY]);
addEventListener('pointerup', () => (drag = null));
addEventListener('pointermove', (e) => {
  if (!drag) return;
  turn += (e.clientX - drag[0]) / 300;
  tip = Math.max(-1.5, Math.min(1.5, tip + (e.clientY - drag[1]) / 300));
  drag = [e.clientX, e.clientY];
});
// a ball of 25 centimetres that stops at walls: what the drones of the game ask of the same space
function fly(dt) {
  const k = (a, b) => (keys.has(a) ? 1 : 0) - (keys.has(b) ? 1 : 0),
    v = new T.Vector3(k('KeyD', 'KeyA'), k('KeyE', 'KeyQ'), k('KeyS', 'KeyW')).applyQuaternion(eye.quaternion);
  if (!v.lengthSq()) return;
  v.multiplyScalar((dt * (keys.has('ShiftLeft') ? 25 : 6)) / Math.max(1, v.length()));
  for (let i = 0; i < 4; i++) {
    const p = eye.position.clone().addScaledVector(v, 0.25);
    if (
      space.dist(p.x, p.y, p.z) > 0.25 ||
      space.dist(p.x, p.y, p.z) > space.dist(eye.position.x, eye.position.y, eye.position.z)
    )
      eye.position.copy(p);
  }
}
function picture(now) {
  requestAnimationFrame(picture);
  const w = innerWidth,
    h = innerHeight,
    dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (canvas.width !== w || canvas.height !== h) {
    gl.setSize(w, h, false);
    eye.aspect = w / h;
    eye.updateProjectionMatrix();
  }
  eye.rotation.set(tip, turn, 0, 'YXZ');
  fly(dt);
  eye.updateMatrixWorld();
  one.draw(eye, now, num('film', 0), Q.has('still'));
  gl.render(scene, eye);
  const near = one.walls ? space.dist(eye.position.x, eye.position.y, eye.position.z).toFixed(2) : '-';
  window.facts = {
    state: one.state,
    why,
    shown: one.shown || 0,
    budget: one.budget,
    mb: +one.mb.toFixed(1),
    lost: one.lost,
    walls: !!one.walls,
    near,
  };
  document.getElementById('say').textContent = `${Object.entries(window.facts)
    .map((e) => e.join(' '))
    .join('  ')}  ${one.gap.toFixed(0)} ms\nW A S D Q E and the mouse fly, Shift is quick`;
}
requestAnimationFrame(picture);

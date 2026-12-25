// The beginning: a picture, a person in it, and the game around it.
import * as THREE from 'three';
import { loaded, ready } from './game.js';
import { isFlying, listen, step as move } from './move.js';
import { meet, step as people } from './people.js';
import { build, free } from './scene.js';

const gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }),
  scene = new THREE.Scene(),
  eye = new THREE.PerspectiveCamera(70, 1, 0.05, 6000),
  hint = document.getElementById('hint'),
  at = [27, 1.6, 8];
gl.toneMapping = THREE.ACESFilmicToneMapping;
gl.toneMappingExposure = 0.55;
gl.shadowMap.enabled = true;
document.body.prepend(gl.domElement);
eye.rotation.order = 'YXZ';
let sharp = Math.min(devicePixelRatio || 1, 1.75);
const size = () => {
  gl.setPixelRatio(sharp);
  gl.setSize(innerWidth, innerHeight);
  eye.aspect = innerWidth / innerHeight;
  eye.updateProjectionMatrix();
};
addEventListener('resize', size);
size();
loaded(0.3);
const live = build(scene, gl);
loaded(0.9);
listen(gl.domElement);

let last = performance.now(),
  slow = 0;
gl.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  // a weak graphics card gets a picture with fewer dots instead of one that stands still
  slow = slow * 0.97 + (dt > 0.028 ? 0.03 : 0);
  if (slow > 0.7 && sharp > 0.7) {
    sharp *= 0.8;
    slow = 0;
    size();
  }
  const l = move(dt, at, free);
  eye.position.set(...at);
  eye.rotation.set(l.pitch, l.yaw, l.roll);
  live(now / 1000);
  people(now, dt, [at[0], at[1] - 0.8, at[2], l.yaw]);
  gl.render(scene, eye);
});
loaded(1);
const hello = await ready();
meet(hello, scene);
const say = () => {
  hint.textContent = isFlying()
    ? 'In the air: W A S D, space up, Q down, F lands. Gamepad: two sticks'
    : `${hello ? `Welcome, ${hello.you.name}. ` : ''}W A S D and the mouse (click first). F: fly`;
};
say();
addEventListener('keyup', say);

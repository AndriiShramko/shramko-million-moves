// The others in this world, through a small server of yours (../server). Without its address in settings.js nothing here runs.
import * as THREE from 'three';
import { pass } from './game.js';
import { settings } from './settings.js';

const BODY = new THREE.CapsuleGeometry(0.3, 1, 6, 16),
  around = new Map(); // id -> { body, to }
let line = null,
  last = 0,
  tries = 0;

// a name is what somebody has typed: it is painted as a picture and never put into the page as HTML
function label(name) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  g.font = '600 34px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillStyle = '#fff';
  g.shadowColor = '#000';
  g.shadowBlur = 8;
  g.fillText(name, 128, 42, 240);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false }));
  s.scale.set(2, 0.5, 1);
  s.position.y = 1.2;
  return s;
}
function hear(m, scene) {
  if (m.t !== 'around') return;
  const now = new Set();
  for (const [id, name, x, y, z, turn] of m.l) {
    now.add(id);
    let p = around.get(id);
    if (!p) {
      let n = 0;
      for (const c of id) n = (n * 31 + c.charCodeAt(0)) % 360;
      p = { body: new THREE.Mesh(BODY, new THREE.MeshStandardMaterial({ color: `hsl(${n} 60% 55%)`, roughness: 0.6 })) };
      p.body.castShadow = true;
      p.body.add(label(name));
      p.body.position.set(x, y, z);
      scene.add(p.body);
      around.set(id, p);
    }
    p.to = [x, y, z, turn];
  }
  for (const [id, p] of around)
    if (!now.has(id)) {
      scene.remove(p.body);
      around.delete(id);
    }
}
export function meet(hello, scene) {
  if (!settings.server || !hello) return;
  let ticket = hello.pass;
  const go = async () => {
    const p = ticket || (await pass());
    ticket = null; // the second time a new one is asked for
    if (!p) return again();
    line = new WebSocket(settings.server);
    line.onopen = () => line.send(JSON.stringify({ pass: p }));
    line.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t === 'in') tries = 0;
      hear(m, scene);
    };
    line.onclose = again;
  };
  // the line broke: once more, each time a little later, and never more often than the game gives a pass
  const again = () => {
    line = null;
    hear({ t: 'around', l: [] }, scene);
    setTimeout(go, Math.min(300, 61 * ++tries) * 1000);
  };
  go();
}
// once a picture: where I am goes out ten times a second, the others glide to where they were last seen
export function step(now, dt, at) {
  if (line && line.readyState === 1 && now - last > 100) {
    last = now;
    line.send(JSON.stringify({ at }));
  }
  for (const { body, to } of around.values()) {
    const k = Math.min(1, dt * 10);
    body.position.x += (to[0] - body.position.x) * k;
    body.position.y += (to[1] - body.position.y) * k;
    body.position.z += (to[2] - body.position.z) * k;
    body.rotation.y = to[3];
  }
}

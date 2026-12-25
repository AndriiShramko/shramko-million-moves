// What stands here: a small harbour at the end of a warm day. Everything is made from numbers, no picture is loaded: this is the file you and your AI change.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

const rnd = (() => {
  let s = 7;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
})();
const solid = []; // [x0, z0, x1, z1, height]: what nobody walks or flies through
export const free = (x, z, y) =>
  z < 13.2 && Math.abs(x) < 60 && z > -60 && !solid.some((b) => x > b[0] && z > b[1] && x < b[2] && z < b[3] && y < b[4]);

// stuff: noise painted once into a small picture, for the colour and for how rough and uneven it is
function stuff(size, paint) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  paint(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const cobbles = (g, n) => {
  g.fillStyle = '#555';
  g.fillRect(0, 0, n, n);
  const k = 16,
    w = n / k;
  for (let j = 0; j < k; j++)
    for (let i = 0; i <= k; i++) {
      const v = 125 + rnd() * 70,
        x = (i - (j % 2) / 2) * w;
      g.fillStyle = `rgb(${v},${v * 0.97},${v * 0.92})`;
      g.beginPath();
      g.roundRect(x + 2, j * w + 2, w - 4, w - 4, 9);
      g.fill();
    }
};
const plaster = (g, n) => {
  g.fillStyle = '#ddd';
  g.fillRect(0, 0, n, n);
  for (let i = 0; i < 9000; i++) {
    const v = 190 + rnd() * 60;
    g.fillStyle = `rgba(${v},${v},${v},.35)`;
    g.fillRect(rnd() * n, rnd() * n, 1 + rnd() * 5, 1 + rnd() * 3);
  }
};
const tiled = (t, x, y) => {
  const c = t.clone();
  c.repeat.set(x, y);
  return c;
};

function light(scene, gl) {
  const sun = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(82), THREE.MathUtils.degToRad(-62)),
    sky = new Sky(),
    lamp = new THREE.DirectionalLight('#ffb878', 4.2);
  sky.scale.setScalar(4000);
  sky.material.uniforms.sunPosition.value.copy(sun);
  sky.material.uniforms.rayleigh.value = 1.6;
  // the sky itself lights everything that lies in the shade, without the disc of the sun: that one has a lamp of its own
  const p = new THREE.PMREMGenerator(gl),
    around = new THREE.Scene();
  around.add(sky);
  sky.material.uniforms.showSunDisc.value = 0;
  scene.environment = p.fromScene(around, 0, 1, 5000).texture;
  sky.material.uniforms.showSunDisc.value = 1;
  scene.add(sky);
  scene.environmentIntensity = 0.55;
  scene.fog = new THREE.Fog('#d9a988', 60, 420);
  lamp.position.copy(sun).multiplyScalar(90);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  Object.assign(lamp.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 10, far: 200 });
  lamp.shadow.normalBias = 0.05;
  scene.add(lamp, lamp.target);
}

function house(scene, wall, x, z, w, d, floors, tone) {
  const h = floors * 3.2 + 0.6,
    box = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ map: tiled(wall, w / 5, h / 5), bumpMap: wall, bumpScale: 0.6, color: tone, roughness: 0.95 }),
    ),
    roof = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 1, 2.6, 4, 1).rotateY(Math.PI / 4),
      new THREE.MeshStandardMaterial({ color: '#9c4a32', roughness: 0.9, flatShading: true }),
    );
  box.position.set(x, h / 2, z);
  roof.position.set(x, h + 1.3, z);
  roof.scale.set(w * 0.76, 1, d * 0.76);
  for (const m of [box, roof]) m.castShadow = m.receiveShadow = true;
  scene.add(box, roof);
  solid.push([x - w / 2 - 0.3, z - d / 2 - 0.3, x + w / 2 + 0.3, z + d / 2 + 0.3, h + 2.6]);
  // windows of all houses go into two lists, and each list is drawn in one go
  for (let f = 0; f < floors; f++)
    for (let k = 1; k < w / 2.2; k++) {
      const X = x - w / 2 + k * 2.2 - 0.2;
      if (f || k % 3 !== 1) windows.push([X, 2 + f * 3.2, z + d / 2 + 0.02, rnd() < 0.45 ? 1 : 0]);
      else doors.push([X, 1.1, z + d / 2 + 0.03]);
    }
}
const windows = [],
  doors = [];
function openings(scene) {
  const M = new THREE.Matrix4(),
    many = (g, m, l) => {
      const o = new THREE.InstancedMesh(g, m, l.length);
      l.forEach((p, i) => o.setMatrixAt(i, M.makeTranslation(p[0], p[1], p[2])));
      scene.add(o);
      return o;
    },
    pane = new THREE.BoxGeometry(1.1, 1.5, 0.06);
  many(new THREE.BoxGeometry(1.35, 1.75, 0.04), new THREE.MeshStandardMaterial({ color: '#f2ead8', roughness: 0.8 }), windows);
  many(pane, new THREE.MeshStandardMaterial({ color: '#26333f', roughness: 0.08, metalness: 0.6 }), windows.filter((w) => !w[3]));
  many(pane, new THREE.MeshStandardMaterial({ color: '#ffcf87', emissive: '#ff9c3a', emissiveIntensity: 1.6 }), windows.filter((w) => w[3]));
  many(new THREE.BoxGeometry(1.2, 2.2, 0.08), new THREE.MeshStandardMaterial({ color: '#3b5a55', roughness: 0.6 }), doors);
}
function lamp(scene, x, z) {
  const iron = new THREE.MeshStandardMaterial({ color: '#23262b', roughness: 0.5, metalness: 0.8 }),
    pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 3.4, 10), iron),
    ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 16, 12),
      new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffb25e', emissiveIntensity: 4 }),
    );
  pole.position.set(x, 1.7, z);
  ball.position.set(x, 3.5, z);
  pole.castShadow = true;
  scene.add(pole, ball);
  solid.push([x - 0.3, z - 0.3, x + 0.3, z + 0.3, 3.8]);
}
function boat(scene, x, z, tone) {
  const g = new THREE.Group(),
    s = new THREE.Shape();
  s.moveTo(-0.8, -2);
  s.lineTo(0.8, -2);
  s.quadraticCurveTo(1.1, 0.8, 0, 2.6);
  s.quadraticCurveTo(-1.1, 0.8, -0.8, -2);
  const hull = new THREE.Mesh(
      new THREE.ExtrudeGeometry(s, { depth: 0.7, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 3 }).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: tone, roughness: 0.45 }),
    ),
    mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 5, 8), new THREE.MeshStandardMaterial({ color: '#7a5a3a' }));
  hull.position.y = 0.55;
  mast.position.y = 2.8;
  for (const m of [hull, mast]) m.castShadow = true;
  g.add(hull, mast);
  g.position.set(x, -0.7, z);
  g.rotation.y = Math.PI / 2;
  scene.add(g);
  return g;
}

// puts everything into the scene and gives back what has to move: a function of the time
export function build(scene, gl) {
  light(scene, gl);
  const stones = stuff(1024, cobbles),
    wall = stuff(512, plaster),
    quay = new THREE.Mesh(
      new THREE.BoxGeometry(140, 3, 80),
      new THREE.MeshStandardMaterial({ map: tiled(stones, 28, 16), bumpMap: tiled(stones, 28, 16), bumpScale: 2, roughness: 0.75, color: '#b9aa98' }),
    );
  quay.position.set(0, -1.5, -26);
  quay.receiveShadow = true;
  scene.add(quay);
  const tones = ['#e3b98a', '#d98f6c', '#e8d3a8', '#b9c4b0', '#d7a5a0', '#c9b7d0'];
  for (let i = 0, x = -44; x < 40; i++) {
    const w = 8 + Math.floor(rnd() * 3) * 2.2;
    house(scene, wall, x + w / 2, -8 - rnd() * 2, w, 9, 2 + Math.floor(rnd() * 3), tones[i % tones.length]);
    x += w + (i % 3 === 2 ? 4 : 0.2);
  }
  openings(scene);
  for (let x = -36; x <= 36; x += 12) lamp(scene, x, 9);

  // the water mirrors the sky; two layers of small waves go over it
  const waves = stuff(512, (g, n) => {
    const d = g.createImageData(n, n),
      T = (Math.PI * 2) / n;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const a = Math.cos((x * 3 + y * 5) * T) + Math.cos((x * 7 - y * 4) * T) * 0.6 + Math.cos((x * 11 + y * 13) * T) * 0.3,
          b = Math.sin((x * 4 - y * 7) * T) + Math.sin((x * 9 + y * 5) * T) * 0.5 + Math.sin((y * 17 - x * 6) * T) * 0.3;
        d.data.set([128 + a * 26, 128 + b * 26, 255, 255], (y * n + x) * 4);
      }
    g.putImageData(d, 0, 0);
  });
  waves.repeat.set(160, 100);
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(1600, 1000).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#0c2a33', roughness: 0.12, metalness: 0.35, normalMap: waves, normalScale: new THREE.Vector2(0.5, 0.5) }),
  );
  sea.position.set(0, -0.8, 514);
  scene.add(sea);
  const boats = [boat(scene, -14, 19, '#b33a2e'), boat(scene, 2, 21, '#f0ece0'), boat(scene, 17, 18.5, '#2c5f7c')];
  return (t) => {
    waves.offset.set(t * 0.012, t * 0.02);
    boats.forEach((b, i) => {
      b.position.y = -0.7 + Math.sin(t * 0.9 + i * 2) * 0.06;
      b.rotation.z = Math.sin(t * 0.7 + i) * 0.03;
    });
  };
}
